import { describe, expect, it } from 'vitest';
import { BOSS_DEFS, COMBAT_CARDS, SCENES } from '../src/modules/config';
import { seededRng } from '../src/modules/dice';
import {
  confirmOrder, createEncounterWithBoss, finishIntro, lockQueue,
  planDie, resolveNext, rollRound,
} from '../src/modules/encounter';
import { levelFor, rangesOf } from '../src/modules/effects';
import type { EffectLevels } from '../src/entities/8-cards-definitions';
import { createSession, addPlayer, removePlayer, hostId } from '../src/modules/session';
import type { EncounterState } from '../src/modules/state';

// Hero card indices (knight hand): 0 Strike, 1 Heal, 2 Heal Strike, 3 Treat, 4 Special Strike.

function makeEncounter(players: { id: string; name: string; classId: 'knight' | 'battle_mage' | 'duelist' | 'cleric' }[]) {
  return createEncounterWithBoss(SCENES[0], BOSS_DEFS.boss_cave, players);
}

function toResolve(enc: EncounterState) {
  const err = confirmOrder(enc);
  expect(err).toBeNull();
  expect(enc.phase).toBe('resolve');
}

describe('session roster', () => {
  it('caps at four players and rejects duplicate classes', () => {
    const s = createSession();
    expect(addPlayer(s, 'A', 'knight', 'p1')).toBeNull();
    expect(addPlayer(s, 'B', 'knight', 'p2')).toContain('taken');
    expect(addPlayer(s, 'B', 'battle_mage', 'p2')).toBeNull();
    expect(addPlayer(s, 'C', 'duelist', 'p3')).toBeNull();
    expect(addPlayer(s, 'D', 'cleric', 'p4')).toBeNull();
    expect(addPlayer(s, 'E', 'knight', 'p5')).toContain('full');
  });

  it('promotes the next player to host when the first is removed', () => {
    const s = createSession();
    addPlayer(s, 'A', 'knight', 'p1');
    addPlayer(s, 'B', 'battle_mage', 'p2');
    expect(hostId(s)).toBe('p1');
    removePlayer(s, 'p1');
    expect(hostId(s)).toBe('p2');
  });
});

describe('effect levels', () => {
  it('maps die values to the range their key bounds', () => {
    // Witch Strike: {12: 7}, {5: 3}. Six lies in the 12..5 range, so it gets 7.
    const witchStrike: EffectLevels[] = [{ 12: 7 }, { 5: 3 }];
    expect(levelFor(witchStrike, 12)).toBe(7);
    expect(levelFor(witchStrike, 6)).toBe(7);
    expect(levelFor(witchStrike, 5)).toBe(3);
    expect(levelFor(witchStrike, 1)).toBe(3);
    expect(levelFor(undefined, 5)).toBeNull();
  });

  it('splits a three-level table into contiguous ranges', () => {
    const knightStrike: EffectLevels[] = [{ 12: 7 }, { 7: 5 }, { 5: 3 }];
    expect(rangesOf(knightStrike).map((r) => [r.lo, r.hi, r.amount])).toEqual([
      [1, 5, 3],
      [6, 7, 5],
      [8, 12, 7],
    ]);
  });
});

describe('round flow', () => {
  it('deals facedown cards and reveals the assigned card at end of turn', () => {
    expect(COMBAT_CARDS).toHaveLength(4);
    const enc = makeEncounter([{ id: 'h1', name: 'A', classId: 'knight' }]);
    expect(enc.combatCards).toHaveLength(1);
    expect(enc.combatCards[0].revealed).toBe(false);

    finishIntro(enc);
    rollRound(enc, seededRng(42));
    expect(enc.combatCards[0].revealed).toBe(false);
    enc.heroes[0].dice = [5, 2];
    enc.heroes[0].planned = [null, null];
    expect(planDie(enc, 'h1', 0, 0)).toBeNull();
    expect(lockQueue(enc, 'h1')).toBeNull();
    toResolve(enc);

    const strike = resolveNext(enc, seededRng(1))!;
    expect(strike.mode).toBe('attack');
    expect(strike.itemName).toBe('Strike');
    const beforeCard = enc.heroes[0].hp;
    const expected = COMBAT_CARDS.find((c) => c.id === enc.combatCards[0].id)!.damage;
    const card = resolveNext(enc, seededRng(1))!;
    expect(card.mode).toBe('combat');
    expect(card.damage).toBe(expected);
    expect(enc.heroes[0].hp).toBe(beforeCard - expected);
    expect(enc.combatCards[0].revealed).toBe(true);
  });

  it('rolls openly, prepares the boss, locks, confirms and resolves', () => {
    const enc = makeEncounter([{ id: 'h1', name: 'A', classId: 'knight' }]);
    finishIntro(enc);
    rollRound(enc, seededRng(42));
    expect(enc.phase).toBe('plan');
    expect(enc.plannerId).toBe('h1');
    expect(enc.heroes[0].dice).toHaveLength(2);
    expect(enc.boss.prepared.length).toBeGreaterThanOrEqual(1);
    expect(enc.boss.prepared.length).toBeLessThanOrEqual(3);
    for (const a of enc.boss.prepared) {
      expect(['item', 'guard']).toContain(a.kind);
    }
    if (enc.boss.prepared.length >= 2) {
      expect(enc.boss.prepared[enc.boss.prepared.length - 1].kind).toBe('guard');
    }

    enc.heroes[0].dice = [11, 3];
    enc.heroes[0].planned = [null, null];
    enc.boss.block = 0;
    expect(planDie(enc, 'h1', 0, 0)).toBeNull();
    // Each card takes one die.
    expect(planDie(enc, 'h1', 1, 0)).toContain('already has a die');
    expect(planDie(enc, 'h1', 1, 1)).toBeNull();
    expect(lockQueue(enc, 'h1')).toBeNull();
    expect(enc.phase).toBe('confirm');

    toResolve(enc);
    const rng = seededRng(7);
    const e1 = resolveNext(enc, rng)!;
    expect(e1.itemName).toBe('Strike');
    expect(e1.damage).toBeGreaterThan(0);
    const e2 = resolveNext(enc, rng)!;
    expect(e2.itemName).toBe('Heal');
    expect(e2.mode).toBe('support');
  });

  it('victory cuts off the warden’s answer', () => {
    const enc = makeEncounter([{ id: 'h1', name: 'A', classId: 'knight' }]);
    finishIntro(enc);
    rollRound(enc, seededRng(3));
    enc.boss.hp = 1;
    enc.boss.block = 0;
    enc.heroes[0].dice = [5, 2];
    enc.heroes[0].planned = [null, null];
    planDie(enc, 'h1', 0, 0);
    lockQueue(enc, 'h1');
    toResolve(enc);
    const ev = resolveNext(enc, seededRng(1))!;
    expect(ev.outcome).toBe('victory');
    expect(enc.phase).toBe('done');
  });

  it('weaken reduces the damage the weakened hero deals', () => {
    const enc = makeEncounter([{ id: 'h1', name: 'A', classId: 'knight' }]);
    finishIntro(enc);
    rollRound(enc, seededRng(11));
    enc.boss.block = 0;
    enc.heroes[0].dice = [11, 2];
    enc.heroes[0].planned = [null, null];
    enc.heroes[0].statuses = [{ id: 'weaken', amount: 2, rounds: 2 }];
    planDie(enc, 'h1', 0, 0);
    lockQueue(enc, 'h1');
    toResolve(enc);
    // Strike on 11 deals 7; weakened by 2 deals 5.
    const ev = resolveNext(enc, seededRng(2))!;
    expect(ev.damage).toBe(5);
  });

  it('bleeding ticks at the start of the next round and counts down', () => {
    const enc = makeEncounter([{ id: 'h1', name: 'A', classId: 'knight' }]);
    finishIntro(enc);
    enc.heroes[0].statuses = [{ id: 'bleeding', amount: 2, rounds: 2 }];
    const before = enc.heroes[0].hp;
    rollRound(enc, seededRng(42));
    expect(enc.heroes[0].hp).toBe(before - 2);
    expect(enc.heroes[0].statuses[0].rounds).toBe(1);
  });

  it('retargets a boss strike whose mark died, and fallen queued actions do nothing', () => {
    const enc = makeEncounter([
      { id: 'h1', name: 'A', classId: 'knight' },
      { id: 'h2', name: 'B', classId: 'cleric' },
    ]);
    finishIntro(enc);
    rollRound(enc, seededRng(99));
    // Boss has one damaging item, marked at h2.
    enc.boss.prepared = [{ dieIndex: 0, die: 6, kind: 'item', itemIndex: 0, targetHeroId: 'h2', label: 'Crush' }];
    enc.heroes[1].dice = [6, 6];
    enc.heroes[1].planned = [null, null];
    enc.heroes[0].dice = [6, 6];
    enc.heroes[0].planned = [null, null];
    enc.plannerId = 'h1';
    planDie(enc, 'h1', 0, 0);
    lockQueue(enc, 'h1');
    enc.plannerId = 'h2';
    planDie(enc, 'h2', 0, 0);
    lockQueue(enc, 'h2');
    enc.turnOrder = ['h2', 'h1'];
    toResolve(enc);
    enc.heroes[1].hp = 0;
    enc.heroes[1].alive = false;
    const rng = seededRng(5);
    const fallen = resolveNext(enc, rng)!;
    expect(fallen.mode).toBe('idle'); // fallen actor's card does nothing
    let bossAttackSeen = false;
    for (let i = 0; i < 12 && enc.phase === 'resolve'; i++) {
      const ev = resolveNext(enc, rng);
      if (!ev) break;
      if (ev.actor === 'boss' && ev.mode === 'attack') {
        bossAttackSeen = true;
        expect(ev.targetId).toBe('h1');
      }
    }
    expect(bossAttackSeen).toBe(true);
  });
});
