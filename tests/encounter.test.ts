import { describe, expect, it } from "vitest";
import { BOSS_DEFS, SCENES } from "../src/modules/0-config";
import { seededRng } from "../src/modules/dice-random";
import {
    confirmOrder, createEncounterWithBoss, finishIntro, lockQueue,
    movePlannedDie, planDie, resolveNext, rollRound,
} from "../src/modules/encounter";
import { abilitiesFor, rangesOf } from "../src/modules/8-effects";
import { type AbilityTable } from "../src/entities/8-actions-definitions";
import { combatCardById, combatCardDefs } from "../src/entities/8-cards-definitions";
import { createSession, addPlayer, removePlayer, hostId } from "../src/modules/session";
import { type EncounterState } from "../src/modules/9-state";

// Hero action indices (knight): 0 Strike, 1 Heal, 2 Heal Strike, 3 Treat, 4 Special Strike.

function makeEncounter(players: { id: string; name: string; classId: 'knight' | 'battle_mage' | 'duelist' | 'cleric'; }[]) {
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

describe('action abilities', () => {
    it('maps die values to the range their key bounds', () => {
        // Witch Strike: {12: damage 7}, {5: damage 3}. Six lies in the 12..5 range, so it gets 7.
        const witchStrike: AbilityTable = { 12: { damage: 7 }, 5: { damage: 3 } };
        expect(abilitiesFor(witchStrike, 12).damage).toBe(7);
        expect(abilitiesFor(witchStrike, 6).damage).toBe(7);
        expect(abilitiesFor(witchStrike, 5).damage).toBe(3);
        expect(abilitiesFor(witchStrike, 1).damage).toBe(3);
        expect(abilitiesFor(undefined, 5)).toEqual({});
    });

    it('splits a three-level table into contiguous ranges', () => {
        const knightStrike: AbilityTable = { 12: { damage: 7 }, 7: { damage: 5 }, 5: { damage: 3 } };
        expect(rangesOf(knightStrike).map((r) => [r.lo, r.hi, r.values.damage])).toEqual([
            [1, 5, 3],
            [6, 7, 5],
            [8, 12, 7],
        ]);
    });

    it('lets a lone key of 12 cover the whole die', () => {
        const special: AbilityTable = { 12: { damage: 7 } };
        expect(abilitiesFor(special, 1).damage).toBe(7);
        expect(abilitiesFor(special, 12).damage).toBe(7);
    });
});

describe('round flow', () => {
    it('deals facedown cards and reveals the assigned card at end of turn', () => {
        expect(combatCardDefs).toHaveLength(4);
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
        const expected = abilitiesFor(combatCardById(enc.combatCards[0].id)!.cardAbilities, enc.combatCards[0].die).damage ?? 0;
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
        expect(enc.boss.dice).toHaveLength(1);
        expect(enc.boss.prepared).toHaveLength(1);
        expect(enc.boss.prepared[0].kind).toBe('action');
        expect(enc.combatCards[0].die).toBeGreaterThanOrEqual(1);
        expect(enc.combatCards[0].die).toBeLessThanOrEqual(12);

        enc.heroes[0].dice = [11, 3];
        enc.heroes[0].planned = [null, null];
        enc.boss.block = 0;
        expect(planDie(enc, 'h1', 0, 0)).toBeNull();
        // Each action takes one die.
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

    it('moves a queued die to a free action and rejects an occupied one', () => {
        const enc = makeEncounter([{ id: 'h1', name: 'A', classId: 'knight' }]);
        finishIntro(enc);
        rollRound(enc, seededRng(42));
        enc.heroes[0].dice = [11, 3];
        enc.heroes[0].planned = [null, null];
        expect(movePlannedDie(enc, 'h1', 0, 2)).toContain('not queued');
        planDie(enc, 'h1', 0, 0);
        planDie(enc, 'h1', 1, 1);
        expect(movePlannedDie(enc, 'h1', 0, 1)).toContain('already has a die');
        expect(enc.heroes[0].planned[0]?.actionIndex).toBe(0);
        expect(movePlannedDie(enc, 'h1', 0, 2)).toBeNull();
        expect(lockQueue(enc, 'h1')).toBeNull();
        expect(enc.heroes[0].queue).toEqual([
            { dieIndex: 0, actionIndex: 2, die: 11 },
            { dieIndex: 1, actionIndex: 1, die: 3 },
        ]);
        expect(movePlannedDie(enc, 'h1', 0, 3)).not.toBeNull();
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

    it('lets Augury preview the combat card without applying its damage', () => {
        const enc = makeEncounter([{ id: 'h1', name: 'A', classId: 'battle_mage' }]);
        finishIntro(enc);
        rollRound(enc, seededRng(21));
        enc.heroes[0].dice = [8, 3];
        enc.heroes[0].planned = [null, null];
        expect(planDie(enc, 'h1', 0, 4)).toBeNull();
        expect(lockQueue(enc, 'h1')).toBeNull();
        toResolve(enc);
        const before = enc.heroes[0].hp;
        const preview = resolveNext(enc, seededRng(1))!;
        expect(preview.itemName).toBe('Augury');
        expect(preview.applied[0]?.kind).toBe('augury');
        expect(enc.combatCards[0].revealed).toBe(true);
        expect(enc.heroes[0].hp).toBe(before);
        const card = resolveNext(enc, seededRng(1))!;
        expect(card.mode).toBe('combat');
        expect(enc.heroes[0].hp).toBe(before - card.damage);
    });

    it('retargets a boss strike whose mark died, and fallen queued actions do nothing', () => {
        const enc = makeEncounter([
            { id: 'h1', name: 'A', classId: 'knight' },
            { id: 'h2', name: 'B', classId: 'cleric' },
        ]);
        finishIntro(enc);
        rollRound(enc, seededRng(99));
        // Boss has one damaging action, marked at h2.
        enc.boss.prepared = [{ dieIndex: 0, die: 6, kind: 'action', actionIndex: 0, targetHeroId: 'h2', label: 'Crush' }];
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
        expect(fallen.mode).toBe('idle'); // fallen actor's action does nothing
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
