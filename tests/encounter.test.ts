import { describe, expect, it } from 'vitest';
import { BOSS_DEFS, COMBAT_CARDS, SCENES } from '../src/modules/config';
import { seededRng } from '../src/modules/dice';
import {
  confirmOrder, createEncounterWithBoss, finishIntro, lockQueue,
  planDie, resolveNext, rollRound,
} from '../src/modules/encounter';
import { createSession, addPlayer, removePlayer, hostId } from '../src/modules/session';
import type { EncounterState } from '../src/modules/state';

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
    expect(planDie(enc, 'h1', 0, 'strike')).toBeNull();
    expect(lockQueue(enc, 'h1')).toBeNull();
    toResolve(enc);

    const strike = resolveNext(enc, seededRng(1))!;
    expect(strike.kind).toBe('strike');
    const beforeCard = enc.heroes[0].hp;
    const card = resolveNext(enc, seededRng(1))!;
    expect(card.kind).toBe('card');
    expect(card.damage).toBe(3);
    expect(enc.heroes[0].hp).toBe(beforeCard - 3);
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
    const primary = enc.boss.prepared[0];
    if (primary.die >= 7) expect(primary.kind).toBe('crush');
    else expect(primary.kind).toBe('smite');
    if (enc.boss.prepared.length >= 2) {
      expect(enc.boss.prepared[enc.boss.prepared.length - 1].kind).toBe('guard');
    }

    enc.heroes[0].dice = [11, 3];
    enc.heroes[0].planned = [null, null];
    expect(planDie(enc, 'h1', 1, 'hymn')).toContain('needs');
    expect(planDie(enc, 'h1', 0, 'judgment')).toBeNull();
    expect(planDie(enc, 'h1', 1, 'guard')).toBeNull();
    expect(lockQueue(enc, 'h1')).toBeNull();
    expect(enc.phase).toBe('confirm');

    toResolve(enc);
    const rng = seededRng(7);
    const e1 = resolveNext(enc, rng)!;
    expect(e1.kind).toBe('judgment');
    expect(e1.damage).toBeGreaterThan(0);
    const e2 = resolveNext(enc, rng)!;
    expect(e2.kind).toBe('guard');
    expect(enc.heroes[0].block).toBeGreaterThanOrEqual(0);
  });

  it('victory cuts off the warden’s answer', () => {
    const enc = makeEncounter([{ id: 'h1', name: 'A', classId: 'knight' }]);
    finishIntro(enc);
    rollRound(enc, seededRng(3));
    enc.boss.hp = 1;
    enc.boss.block = 0;
    enc.heroes[0].dice = [5, 2];
    enc.heroes[0].planned = [null, null];
    planDie(enc, 'h1', 0, 'strike');
    lockQueue(enc, 'h1');
    toResolve(enc);
    const ev = resolveNext(enc, seededRng(1))!;
    expect(ev.outcome).toBe('victory');
    expect(enc.phase).toBe('done');
  });

  it('a reckless blow that drops both sides is still a victory', () => {
    const enc = makeEncounter([{ id: 'h1', name: 'A', classId: 'knight' }]);
    finishIntro(enc);
    rollRound(enc, seededRng(11));
    enc.boss.hp = 5;
    enc.boss.block = 0;
    enc.heroes[0].hp = 5;
    enc.heroes[0].dice = [9, 2];
    enc.heroes[0].planned = [null, null];
    planDie(enc, 'h1', 0, 'reckless');
    lockQueue(enc, 'h1');
    toResolve(enc);
    const ev = resolveNext(enc, seededRng(2))!;
    expect(ev.actorDied).toBe(true);
    expect(ev.outcome).toBe('victory');
  });

  it('retargets a boss action whose mark died, and fallen queued actions brace', () => {
    const enc = makeEncounter([
      { id: 'h1', name: 'A', classId: 'knight' },
      { id: 'h2', name: 'B', classId: 'cleric' },
    ]);
    finishIntro(enc);
    rollRound(enc, seededRng(99));
    // h2 falls before their queued strike would resolve; boss marked h2.
    enc.heroes[1].dice = [6, 6];
    enc.heroes[1].planned = [null, null];
    enc.heroes[0].dice = [6, 6];
    enc.heroes[0].planned = [null, null];
    enc.plannerId = 'h1';
    planDie(enc, 'h1', 0, 'strike');
    lockQueue(enc, 'h1');
    enc.plannerId = 'h2';
    planDie(enc, 'h2', 0, 'strike');
    lockQueue(enc, 'h2');
    enc.turnOrder = ['h2', 'h1'];
    toResolve(enc);
    enc.heroes[1].hp = 0;
    enc.heroes[1].alive = false;
    // Re-aim any boss action at the fallen hero to prove retargeting.
    for (const p of enc.boss.prepared) if (p.kind !== 'guard') p.targetHeroId = 'h2';
    const rng = seededRng(5);
    let ev = resolveNext(enc, rng)!;
    expect(ev.kind).toBe('brace'); // fallen actor's action braces
    let bossEventSeen = false;
    for (let i = 0; i < 12 && enc.phase === 'resolve'; i++) {
      ev = resolveNext(enc, rng)!;
      if (!ev) break;
      if (ev.actor === 'boss' && ev.kind !== 'guard-hold') {
        bossEventSeen = true;
        expect(ev.targetId).toBe('h1');
      }
    }
    expect(bossEventSeen).toBe(true);
  });
});
