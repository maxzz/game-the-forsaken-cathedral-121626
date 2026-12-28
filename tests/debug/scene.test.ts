import { describe, expect, it } from "vitest";
import { beginCampaign, createAppState, type AppState } from "../../src/modules/app";
import { addPlayer } from "../../src/modules/session";
import {
    clampHp, clampSlowdown, defeatBoss, isDefeatEntry, isValidChest, isValidRoom, jumpToChest, jumpToFinale, jumpToRoom,
    jumpToRoster, reloadScene, restoreSnapshot, setBossHp, setHeroHp,
} from "../../src/debug/apply";
import { applyUpgrade, chestOptions, type CampaignState } from "../../src/modules/campaign";
import { captureSnapshot, parseSnapshot } from "../../src/debug/8-2-snapshot";
import { ACTION_ART_KEY, CLASSIC_CARDS_KEY, INTENT_KEY, SLOWDOWN_KEY, readActionArtVisible, readClassicCards, readIntentVisible, readSlowdown, writeActionArtVisible, writeClassicCards, writeIntentVisible, writeSlowdown } from "../../src/debug/8-1-storage";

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

describe('attack slowdown', () => {
    it('clamps typed values into 1..20 and treats invalid input as 1', () => {
        expect(clampSlowdown(1)).toBe(1);
        expect(clampSlowdown(0.3)).toBe(1);
        expect(clampSlowdown(2.5)).toBe(2.5);
        expect(clampSlowdown(99)).toBe(20);
        expect(clampSlowdown(Number.NaN)).toBe(1);
    });

    it('saves non-default factors and drops the key at 1', () => {
        const map = new Map<string, string>();
        const kv = {
            getItem: (k: string) => map.get(k) ?? null,
            setItem: (k: string, v: string) => void map.set(k, v),
            removeItem: (k: string) => void map.delete(k),
        };
        expect(readSlowdown(kv)).toBeNaN();
        writeSlowdown(kv, 4);
        expect(readSlowdown(kv)).toBe(4);
        writeSlowdown(kv, 1);
        expect(map.has(SLOWDOWN_KEY)).toBe(false);
    });
});

describe('intent panel visibility', () => {
    it('defaults to hidden and saves only the shown state', () => {
        const map = new Map<string, string>();
        const kv = {
            getItem: (k: string) => map.get(k) ?? null,
            setItem: (k: string, v: string) => void map.set(k, v),
            removeItem: (k: string) => void map.delete(k),
        };
        expect(readIntentVisible(kv)).toBe(false);
        writeIntentVisible(kv, true);
        expect(readIntentVisible(kv)).toBe(true);
        writeIntentVisible(kv, false);
        expect(map.has(INTENT_KEY)).toBe(false);
        expect(readIntentVisible(kv)).toBe(false);
    });
});

describe('action image visibility', () => {
    it('defaults to shown and saves only the hidden state', () => {
        const map = new Map<string, string>();
        const kv = {
            getItem: (k: string) => map.get(k) ?? null,
            setItem: (k: string, v: string) => void map.set(k, v),
            removeItem: (k: string) => void map.delete(k),
        };
        expect(readActionArtVisible(kv)).toBe(true);
        writeActionArtVisible(kv, false);
        expect(readActionArtVisible(kv)).toBe(false);
        expect(map.get(ACTION_ART_KEY)).toBe('0');
        writeActionArtVisible(kv, true);
        expect(map.has(ACTION_ART_KEY)).toBe(false);
        expect(readActionArtVisible(kv)).toBe(true);
    });
});

describe('classic action cards', () => {
    it('defaults to parchment and saves only the classic state', () => {
        const map = new Map<string, string>();
        const kv = {
            getItem: (k: string) => map.get(k) ?? null,
            setItem: (k: string, v: string) => void map.set(k, v),
            removeItem: (k: string) => void map.delete(k),
        };
        expect(readClassicCards(kv)).toBe(false);
        writeClassicCards(kv, true);
        expect(readClassicCards(kv)).toBe(true);
        expect(map.get(CLASSIC_CARDS_KEY)).toBe('1');
        writeClassicCards(kv, false);
        expect(map.has(CLASSIC_CARDS_KEY)).toBe(false);
        expect(readClassicCards(kv)).toBe(false);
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

describe('enemy defeat entry', () => {
    it('treats 0 or less as a defeat, and positive or cleared values as not', () => {
        expect(isDefeatEntry(0)).toBe(true);
        expect(isDefeatEntry(-0)).toBe(true);
        expect(isDefeatEntry(-5)).toBe(true);
        expect(isDefeatEntry(1)).toBe(false);
        expect(isDefeatEntry(Number.NaN)).toBe(false);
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

describe('reload scene', () => {
    it('restarts a room at full HP and keeps the campaign', () => {
        const state = startedCampaign();
        setBossHp(state, 5);
        setHeroHp(state, state.encounter!.heroes[0].id, 2);
        state.screen = 'combat';
        expect(reloadScene(state, null)).toBe(true);
        expect(state.screen).toBe('intro');
        expect(state.campaign!.sceneIndex).toBe(0);
        expect(state.encounter!.boss.hp).toBe(state.encounter!.boss.maxHp);
        expect(state.encounter!.heroes[0].hp).toBe(state.encounter!.heroes[0].maxHp);
    });

    it('restarts the chest by undoing the upgrades picked there', () => {
        const state = startedCampaign();
        jumpToChest(state, 1);
        const start: CampaignState = JSON.parse(JSON.stringify(state.campaign));
        const heroId = state.campaign!.heroes[0].id;
        expect(applyUpgrade(state.campaign!, heroId, chestOptions(state.campaign!, heroId)[0].id)).toBe(true);
        expect(state.campaign!.heroes[0].weaponTier).toBe(1);

        expect(reloadScene(state, start)).toBe(true);
        expect(state.screen).toBe('chest');
        expect(state.campaign!.sceneIndex).toBe(0);
        expect(state.campaign!.heroes[0].weaponTier).toBe(0);
    });

    it('refuses a chest reload without a matching start copy', () => {
        const state = startedCampaign();
        jumpToChest(state, 1);
        expect(reloadScene(state, null)).toBe(false);
        const other = JSON.parse(JSON.stringify(state.campaign));
        other.sceneIndex = 1;
        expect(reloadScene(state, other)).toBe(false);
    });

    it('re-renders the finale and does nothing without a campaign', () => {
        const state = startedCampaign();
        jumpToFinale(state);
        expect(reloadScene(state, null)).toBe(true);
        expect(state.screen).toBe('finale');
        expect(reloadScene(createAppState(), null)).toBe(false);
    });
});

describe('roster jump', () => {
    it('a scene jump from the start screen works once a campaign begins with the party', () => {
        const state = createAppState();
        addPlayer(state.session, 'Ann', 'knight', 'p1');
        expect(beginCampaign(state)).toBe(true);
        expect(jumpToChest(state, 2)).toBe(true);
        expect(state.screen).toBe('chest');
        expect(state.campaign!.sceneIndex).toBe(1);
    });

    it('returns to the start screen, keeps the party, and drops the campaign', () => {
        const state = startedCampaign();
        expect(jumpToRoster(state)).toBe(true);
        expect(state.screen).toBe('roster');
        expect(state.campaign).toBeNull();
        expect(state.encounter).toBeNull();
        expect(state.session.players.map((p) => p.name)).toEqual(['Ann', 'Ben']);
    });

    it('survives a snapshot round-trip', () => {
        const state = startedCampaign();
        jumpToRoster(state);
        const restored = restoreSnapshot(parseSnapshot(JSON.stringify(captureSnapshot(state)))!);
        expect(restored.screen).toBe('roster');
        expect(restored.campaign).toBeNull();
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
