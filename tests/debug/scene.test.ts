import { describe, expect, it } from 'vitest';
import { beginCampaign, createAppState, type AppState } from '../../src/modules/app';
import { addPlayer } from '../../src/modules/session';
import {
  clampHp, defeatBoss, isNegativeZeroEntry, isValidChest, isValidRoom, jumpToChest, jumpToFinale, jumpToRoom,
  restoreSnapshot, setBossHp, setHeroHp,
} from '../../src/debug/apply';
import { captureSnapshot, parseSnapshot } from '../../src/debug/snapshot';

function startedCampaign(): AppState {
  const state = createAppState();
  addPlayer(state.session, 'Ann', 'knight', 'p1');
  addPlayer(state.session, 'Ben', 'cleric', 'p2');
  beginCampaign(state);
  return state;
}

describe('HP edits', () => {
  it('clamps typed values into 0..max', () => {
    expect(clampHp(-5, 10)).toBe(0);
    expect(clampHp(99, 10)).toBe(10);
    expect(clampHp(4.6, 10)).toBe(5);
    expect(clampHp(Number.NaN, 10)).toBeNull();
  });

  it('sets hero alive from hp and leaves max HP alone', () => {
    const state = startedCampaign();
    const hero = state.encounter!.heroes[0];
    const max = hero.maxHp;
    expect(setHeroHp(state, hero.id, 0)).toBe(true);
    expect(hero.hp).toBe(0);
    expect(hero.alive).toBe(false);
    expect(setHeroHp(state, hero.id, max + 50)).toBe(true);
    expect(hero.hp).toBe(max);
    expect(hero.alive).toBe(true);
    expect(hero.maxHp).toBe(max);
  });

  it('clamps boss HP and rejects unknown targets', () => {
    const state = startedCampaign();
    expect(setBossHp(state, -1)).toBe(true);
    expect(state.encounter!.boss.hp).toBe(0);
    expect(setHeroHp(state, 'nobody', 3)).toBe(false);
  });
});

describe('room jump', () => {
  it('accepts only the campaign room numbers', () => {
    expect(isValidRoom(1)).toBe(true);
    expect(isValidRoom(3)).toBe(true);
    expect(isValidRoom(0)).toBe(false);
    expect(isValidRoom(4)).toBe(false);
    expect(isValidRoom(1.5)).toBe(false);
  });

  it('moves to the chosen room and keeps the party HP', () => {
    const state = startedCampaign();
    const ann = state.encounter!.heroes[0];
    setHeroHp(state, ann.id, 3);
    expect(jumpToRoom(state, 2)).toBe(true);
    expect(state.campaign!.sceneIndex).toBe(1);
    expect(state.screen).toBe('intro');
    expect(state.encounter!.heroes.find((h) => h.id === ann.id)!.hp).toBe(3);
  });

  it('does nothing without a campaign or with a bad room', () => {
    const state = createAppState();
    expect(jumpToRoom(state, 1)).toBe(false);
    const started = startedCampaign();
    expect(jumpToRoom(started, 9)).toBe(false);
    expect(started.campaign!.sceneIndex).toBe(0);
  });
});

describe('negative zero enemy entry', () => {
  it('recognises a typed -0 and ignores plain zero', () => {
    expect(isNegativeZeroEntry(-0, '-0')).toBe(true);
    expect(isNegativeZeroEntry(-0, '')).toBe(true);
    expect(isNegativeZeroEntry(0, '0')).toBe(false);
    expect(isNegativeZeroEntry(0, '')).toBe(false);
    expect(isNegativeZeroEntry(-3, '-3')).toBe(false);
  });

  it('defeats the current boss and records a victory', () => {
    const state = startedCampaign();
    expect(defeatBoss(state)).toBe(true);
    expect(state.encounter!.boss.hp).toBe(0);
    expect(state.encounter!.outcome).toBe('victory');
    expect(state.encounter!.phase).toBe('done');
  });

  it('does nothing without an encounter', () => {
    expect(defeatBoss(createAppState())).toBe(false);
  });
});

describe('chest jump', () => {
  it('accepts only the chests between rooms', () => {
    expect(isValidChest(1)).toBe(true);
    expect(isValidChest(2)).toBe(true);
    expect(isValidChest(0)).toBe(false);
    expect(isValidChest(3)).toBe(false);
  });

  it('opens the chest screen after the chosen room, without advancing the campaign', () => {
    const state = startedCampaign();
    expect(jumpToChest(state, 2)).toBe(true);
    expect(state.screen).toBe('chest');
    expect(state.campaign!.sceneIndex).toBe(1);
    expect(state.encounter!.scene.id).toBe('cave2');
    expect(state.campaign!.bossesSlain).toHaveLength(0);
  });

  it('does nothing without a campaign or with a bad chest number', () => {
    expect(jumpToChest(createAppState(), 1)).toBe(false);
    expect(jumpToChest(startedCampaign(), 3)).toBe(false);
  });

  it('survives a snapshot round-trip', () => {
    const state = startedCampaign();
    jumpToChest(state, 1);
    const snap = parseSnapshot(JSON.stringify(captureSnapshot(state)));
    const restored = restoreSnapshot(snap!);
    expect(restored.screen).toBe('chest');
    expect(restored.campaign!.sceneIndex).toBe(0);
  });
});

describe('finale jump', () => {
  it('opens the finale from any room and marks the last boss slain', () => {
    const state = startedCampaign();
    expect(jumpToFinale(state)).toBe(true);
    expect(state.screen).toBe('finale');
    expect(state.ending).toBeNull();
    expect(state.campaign!.sceneIndex).toBe(2);
    expect(state.campaign!.bossesSlain).toHaveLength(1);
  });

  it('does nothing without a campaign', () => {
    const state = createAppState();
    expect(jumpToFinale(state)).toBe(false);
    expect(state.screen).toBe('roster');
  });

  it('survives a snapshot round-trip', () => {
    const state = startedCampaign();
    jumpToFinale(state);
    const snap = parseSnapshot(JSON.stringify(captureSnapshot(state)));
    expect(restoreSnapshot(snap!).screen).toBe('finale');
  });
});

describe('scene snapshot', () => {
  it('round-trips room, screen, party, and health through JSON', () => {
    const state = startedCampaign();
    jumpToRoom(state, 2);
    setHeroHp(state, state.encounter!.heroes[0].id, 2);
    setBossHp(state, 7);
    state.screen = 'combat';

    const raw = JSON.stringify(captureSnapshot(state));
    const snap = parseSnapshot(raw);
    expect(snap).not.toBeNull();

    const restored = restoreSnapshot(snap!);
    expect(restored.screen).toBe('combat');
    expect(restored.campaign!.sceneIndex).toBe(1);
    expect(restored.session.players.map((p) => p.name)).toEqual(['Ann', 'Ben']);
    expect(restored.encounter!.heroes[0].hp).toBe(2);
    expect(restored.encounter!.boss.hp).toBe(7);
  });

  it('restores the roster without a campaign', () => {
    const state = createAppState();
    addPlayer(state.session, 'Ann', 'knight', 'p1');
    const snap = parseSnapshot(JSON.stringify(captureSnapshot(state)));
    const restored = restoreSnapshot(snap!);
    expect(restored.screen).toBe('roster');
    expect(restored.campaign).toBeNull();
    expect(restored.session.players).toHaveLength(1);
  });

  it('rejects corrupt or inconsistent saved data', () => {
    expect(parseSnapshot(null)).toBeNull();
    expect(parseSnapshot('{not json')).toBeNull();
    expect(parseSnapshot('{"version":1,"screen":"nope"}')).toBeNull();

    const good = captureSnapshot(startedCampaign());
    expect(parseSnapshot(JSON.stringify({ ...good, screen: 'roster' }))).toBeNull();
    expect(parseSnapshot(JSON.stringify({ ...good, campaign: null }))).toBeNull();
  });
});
