// The round: dialogue, roll, plan, confirm, resolve. One action resolves
// at a time; resolveNext returns a ResolutionEvent for the presentation
// layer to animate before the next command is accepted.

import { CLASS_DEFS, type ClassId, type SceneDef } from "./0-config";
import { rollDie, type Rng } from "./dice-random";
import { assignSecretCombatDice, prepareBoss } from "./opponent";
import { damageHeroUnblocked, noteFall } from "./combat";
import { abilitiesFor, applyEffects, describeApplied, isAugury, isOffensive, type AppliedEffect } from "./8-effects";
import { tickStatuses } from "./8-statuses";
import { type CombatCardState, type EncounterState, type HeroState, type ResolutionItem } from "./9-state";
import { getHero, livingHeroes, pushLog } from "./9-state";
import { bossActionDefs, heroActionDefs, type HeroAction, type HeroType } from "../entities/8-actions-definitions";
import { combatCardById, combatCardDefs } from "../entities/8-cards-definitions";

export interface HeroSetup {
    id: string;
    name: string;
    classId: ClassId;
    weaponDamage?: number;
    weaponBlock?: number;
    weaponHeal?: number;
}

//---------------------------------------------------------------------------

/** How a resolved item looks on screen: an attack, a heal/cure, a guard, or an enemy-dealt card. */
export type ResolutionMode = 'attack' | 'support' | 'combat' | 'idle';

export interface ResolutionEvent {
    actor: 'hero' | 'boss';
    heroId?: string;
    classId?: ClassId;
    mode: ResolutionMode;
    itemName: string;
    die: number;
    dieIndex: number;
    targetId: string | null; // 'boss' or hero id: the primary target for the animation
    damage: number; // total damage dealt (after block)
    blocked: number;
    heal: number;
    applied: AppliedEffect[]; // every effect applied, for floating text and FX
    targetDied: boolean;
    message: string;
    outcome: EncounterState['outcome'];
    cardId?: string;
}

//---------------------------------------------------------------------------

// Hero class -> action list. The action file names the witch "witch".
const HERO_TYPE: Record<ClassId, HeroType> = {
    knight: 'knight',
    battle_mage: 'witch',
    duelist: 'duelist',
    cleric: 'cleric',
};

/** The five actions a hero of this class can play. */
export function actionsFor(classId: ClassId): HeroAction[] {
    return heroActionDefs[HERO_TYPE[classId]];
}

//---------------------------------------------------------------------------

function dealCombatCards(enc: EncounterState, rng?: Rng): void {
    enc.combatCards = livingHeroes(enc).map((hero, index): CombatCardState => {
        const cardIndex = rng ? Math.floor(rng() * combatCardDefs.length) : index % combatCardDefs.length;
        return { id: combatCardDefs[cardIndex].id, heroId: hero.id, revealed: false, die: 0 };
    });
}

function combatDamageFor(cardId: string, die: number): number {
    const def = combatCardById(cardId);
    return abilitiesFor(def?.cardAbilities, die).damage ?? 0;
}

//---------------------------------------------------------------------------

export function createEncounterWithBoss(
    scene: SceneDef,
    bossDef: EncounterState['boss']['def'],
    heroes: HeroSetup[],
): EncounterState {
    const hs: HeroState[] = heroes.map((h) => {
        const def = CLASS_DEFS[h.classId];
        return {
            id: h.id, name: h.name, classId: h.classId,
            hp: def.hp, maxHp: def.hp, block: 0, alive: true,
            dice: [], queue: [], planned: [], locked: false,
            statuses: [],
            weaponDamage: h.weaponDamage ?? 0,
            weaponBlock: h.weaponBlock ?? 0,
            weaponHeal: h.weaponHeal ?? 0,
        };
    });
    const bossHp = bossDef.hpBase + bossDef.hpPerExtraPlayer * Math.max(0, hs.length - 1);
    const enc: EncounterState = {
        scene,
        heroes: hs,
        boss: { def: bossDef, hp: bossHp, maxHp: bossHp, block: 0, dice: [], prepared: [], statuses: [] },
        phase: 'intro',
        outcome: null,
        round: 0,
        hostId: hs[0]?.id ?? '',
        plannerId: null,
        turnOrder: [],
        resolution: [],
        combatCards: [],
        log: [],
    };
    dealCombatCards(enc);
    pushLog(enc, `${bossDef.name} — ${bossDef.title} (${bossHp} HP) bars the way.`);
    return enc;
}

export function finishIntro(enc: EncounterState): void {
    if (enc.phase === 'intro') {
        enc.phase = 'roll';
    }
}

/** Roll every hero's dice and the boss's pool; preparation is visible before locking. */
export function rollRound(enc: EncounterState, rng: Rng): void {
    if (enc.phase !== 'roll' && enc.phase !== 'resolve') {
        return;
    }
    enc.round += 1;

    // Upkeep first: statuses such as bleeding act before anyone rolls.
    const wasAlive = new Map(enc.heroes.map((h) => [h.id, h.alive]));
    const upkeep = tickStatuses(enc, [...livingHeroes(enc), enc.boss]);
    for (const line of upkeep) {
        pushLog(enc, line);
    }
    for (const h of enc.heroes) {
        if (wasAlive.get(h.id) && !h.alive) {
            noteFall(enc, h.id);
        }
    }
    if (enc.boss.hp <= 0) {
        noteFall(enc, 'boss');
    }
    checkOutcome(enc);
    if (enc.outcome) {
        return;
    }

    // Deal a fresh facedown card to every living hero, then roll secret dice.
    dealCombatCards(enc, rng);
    assignSecretCombatDice(enc, rng);

    for (const h of enc.heroes) {
        h.block = 0;
        h.queue = [];
        h.locked = false;
        const def = CLASS_DEFS[h.classId];
        h.dice = h.alive ? Array.from({ length: def.dice }, () => rollDie(rng)) : [];
        h.planned = h.dice.map(() => null);
    }
    enc.boss.block = 0;
    enc.boss.prepared = [];
    prepareBoss(enc, rng);
    const living = livingHeroes(enc);
    enc.plannerId = living[0]?.id ?? null;
    enc.phase = 'plan';
    pushLog(enc, `Round ${enc.round} — ${enc.plannerId ? getHero(enc, enc.plannerId)?.name : ''} plans first.`);
}

/** Assign a hero action to an unused die of the planning hero. Each action takes one die. */
export function planDie(enc: EncounterState, heroId: string, dieIndex: number, actionIndex: number): string | null {
    if (enc.phase !== 'plan') return 'Not planning right now.';
    if (enc.plannerId !== heroId) return 'It is not this acolyte’s moment to plan.';
    const hero = getHero(enc, heroId);
    if (!hero || !hero.alive) return 'That acolyte cannot act.';
    const die = hero.dice[dieIndex];
    if (die === undefined) return 'No such die.';
    if (hero.planned[dieIndex]) return 'That die is already queued.';
    const action = actionsFor(hero.classId)[actionIndex];
    if (!action) return 'No such action.';
    if (hero.planned.some((p) => p?.actionIndex === actionIndex)) return `${action.actionName} already has a die.`;
    hero.planned[dieIndex] = { dieIndex, actionIndex };
    return null;
}

/** Move an already queued die to another action that has no die. Its place in the queue is kept. */
export function movePlannedDie(enc: EncounterState, heroId: string, dieIndex: number, actionIndex: number): string | null {
    if (enc.phase !== 'plan') return 'Not planning right now.';
    if (enc.plannerId !== heroId) return 'It is not this acolyte’s moment to plan.';
    const hero = getHero(enc, heroId);
    if (!hero || !hero.alive) return 'That acolyte cannot act.';
    if (!hero.planned[dieIndex]) return 'That die is not queued.';
    const action = actionsFor(hero.classId)[actionIndex];
    if (!action) return 'No such action.';
    if (hero.planned.some((p, i) => i !== dieIndex && p?.actionIndex === actionIndex)) return `${action.actionName} already has a die.`;
    hero.planned[dieIndex] = { dieIndex, actionIndex };
    return null;
}

export function unplanDie(enc: EncounterState, heroId: string, dieIndex: number): void {
    const hero = getHero(enc, heroId);
    if (!hero || enc.plannerId !== heroId || enc.phase !== 'plan') {
        return;
    }
    hero.planned[dieIndex] = null;
}

/** Reorder the planning hero's own queue (by dieIndex order list). */
export function reorderQueue(enc: EncounterState, heroId: string, dieIndices: number[]): void {
    if (enc.phase !== 'plan' || enc.plannerId !== heroId) {
        return;
    }
    const hero = getHero(enc, heroId);
    if (!hero) {
        return;
    }
    // planned is indexed by die; reorder is expressed as the order dice will resolve,
    // stored on a parallel array the resolution builder reads.
    (hero as HeroState & { order?: number[]; }).order = dieIndices;
}

/** Lock the planner's queue permanently; pass planning to the next living acolyte. */
export function lockQueue(enc: EncounterState, heroId: string): string | null {
    if (enc.phase !== 'plan') return 'Not planning right now.';
    if (enc.plannerId !== heroId) return 'Only the planning acolyte can lock.';
    const hero = getHero(enc, heroId);
    if (!hero) return 'No such acolyte.';
    const order = (hero as HeroState & { order?: number[]; }).order;
    const plannedIdx = hero.planned.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
    const seq = order && order.length === plannedIdx.length && plannedIdx.every((i) => order.includes(i)) ? order : plannedIdx;
    hero.queue = seq.map((i) => ({ dieIndex: i, actionIndex: hero.planned[i]!.actionIndex, die: hero.dice[i] }));
    hero.planned = hero.dice.map(() => null);
    hero.locked = true;
    delete (hero as HeroState & { order?: number[]; }).order;
    const actions = actionsFor(hero.classId);
    pushLog(enc, `${hero.name} locks the queue: ${hero.queue.map((q) => actions[q.actionIndex].actionName).join(' → ') || '(nothing — dice lost)'}.`);
    // Next planner = first living hero (roster order) whose queue is not locked.
    const remaining = livingHeroes(enc).filter((h) => !h.locked);
    if (remaining.length === 0) {
        enc.plannerId = null;
        enc.turnOrder = livingHeroes(enc).map((h) => h.id);
        enc.phase = 'confirm';
        pushLog(enc, 'All queues locked. The host confirms the order.');
    } else {
        enc.plannerId = remaining[0].id;
    }
    return null;
}

export function setTurnOrder(enc: EncounterState, order: string[]): string | null {
    if (enc.phase !== 'confirm') return 'Order can only be set at confirmation.';
    if (enc.hostId !== enc.heroes[0]?.id) return 'Only the host confirms the order.';
    const living = livingHeroes(enc).map((h) => h.id);
    const clean = order.filter((id) => living.includes(id));
    for (const id of living) if (!clean.includes(id)) clean.push(id);
    enc.turnOrder = clean;
    return null;
}

/** Host confirmation: build the resolution list (heroes in confirmed order, boss primary first). */
export function confirmOrder(enc: EncounterState): string | null {
    if (enc.phase !== 'confirm') {
        return 'Nothing to confirm.';
    }
    const items: ResolutionItem[] = [];

    for (const heroId of enc.turnOrder) {
        const hero = getHero(enc, heroId);
        if (!hero) continue;
        for (const q of hero.queue) {
            items.push({ actor: 'hero', heroId, kind: 'action', dieIndex: q.dieIndex, die: q.die, actionIndex: q.actionIndex });
        }
        const card = enc.combatCards.find((c) => c.heroId === heroId);
        if (card && hero.alive && hero.hp > 0) {
            items.push({ actor: 'hero', heroId, kind: 'combat', dieIndex: -1, die: card.die, cardId: card.id });
        }
    }

    // Boss acts after the party.
    for (const p of [...enc.boss.prepared].sort((a, b) => a.dieIndex - b.dieIndex)) {
        items.push({
            actor: 'boss',
            kind: 'action',
            dieIndex: p.dieIndex, die: p.die, bossActionIndex: p.dieIndex,
        });
    }

    enc.resolution = items;
    enc.phase = 'resolve';
    return null;
}

function checkOutcome(enc: EncounterState): void {
    // Encounter victory is "all": the only opponent must fall. A shared fall
    // (boss and last hero drop together) is still a victory.
    if (enc.boss.hp <= 0) {
        enc.outcome = 'victory';
        enc.phase = 'done';
        enc.resolution = [];
        return;
    }
    if (livingHeroes(enc).length === 0) {
        enc.outcome = 'defeat';
        enc.phase = 'done';
        enc.resolution = [];
    }
}

export function resolveNext(enc: EncounterState, rng: Rng): ResolutionEvent | null {
    if (enc.phase !== 'resolve') {
        return null;
    }
    const item = enc.resolution.shift();
    if (!item) {
        // Round complete: unused dice were lost; blocks expire at next roll.
        enc.phase = 'roll';
        pushLog(enc, `Round ${enc.round} ends.`);
        return null;
    }
    if (item.actor === 'hero') {
        return resolveHero(enc, item);
    }
    return resolveBoss(enc, item, rng);
}

/** True when the hero who just attacked attacks again with the next item, so they can stay at the enemy. */
export function heroAttacksAgain(enc: EncounterState, ev: ResolutionEvent): boolean {
    const next = enc.resolution[0];
    if (enc.phase !== 'resolve' || ev.actor !== 'hero' || ev.mode !== 'attack' || !next) {
        return false;
    }
    if (next.actor !== 'hero' || next.kind !== 'action' || next.heroId !== ev.heroId) {
        return false;
    }
    const hero = getHero(enc, next.heroId!);
    if (!hero || !hero.alive || hero.hp <= 0) {
        return false;
    }
    const action = actionsFor(hero.classId)[next.actionIndex!];
    return !isAugury(action.actionAbilities, next.die) && isOffensive(action.actionAbilities);
}

function baseEvent(actor: 'hero' | 'boss', die: number, dieIndex: number): ResolutionEvent {
    return {
        actor, mode: 'idle', itemName: '', die, dieIndex,
        targetId: null, damage: 0, blocked: 0, heal: 0, applied: [],
        targetDied: false, message: '', outcome: null,
    };
}

/** Fold applied effects into the event and log them. */
function finishEvent(enc: EncounterState, ev: ResolutionEvent, applied: AppliedEffect[], actorName: string): void {
    ev.applied = applied;
    for (const a of applied) {
        if (a.kind === 'damage') {
            ev.damage += a.amount;
            ev.blocked += a.blocked ?? 0;
            if (a.died) {
                ev.targetDied = true;
                noteFall(enc, a.targetId);
            }
        } else if (a.kind === 'heal') {
            ev.heal += a.amount;
        }
    }
    ev.message = `${actorName} ${ev.itemName ? `${ev.itemName}: ` : ''}${describeApplied(enc, applied)}`;
    pushLog(enc, ev.message);
    checkOutcome(enc);
    ev.outcome = enc.outcome;
}

function resolveHero(enc: EncounterState, item: ResolutionItem): ResolutionEvent {
    const hero = getHero(enc, item.heroId!)!;
    const ev = baseEvent('hero', item.die, item.dieIndex);
    ev.heroId = hero.id;
    ev.classId = hero.classId;

    if (item.kind === 'combat') {
        const cardState = enc.combatCards.find((card) => card.heroId === hero.id && card.id === item.cardId);
        const cardDef = combatCardById(item.cardId ?? '');
        ev.cardId = item.cardId;
        ev.mode = 'combat';
        ev.targetId = hero.id;
        if (!cardState || !cardDef) {
            ev.message = `${hero.name}'s card cannot be found.`;
            ev.outcome = enc.outcome;
            return ev;
        }
        if (!hero.alive || hero.hp <= 0) {
            ev.mode = 'idle';
            ev.message = `${hero.name} has already fallen; the combat card is skipped.`;
            pushLog(enc, ev.message);
            ev.outcome = enc.outcome;
            return ev;
        }
        cardState.revealed = true;
        const amount = combatDamageFor(cardDef.id, cardState.die);
        const hit = damageHeroUnblocked(hero, amount);
        ev.applied = [{ kind: 'damage', targetId: hero.id, amount: hit.dealt, blocked: 0, died: hit.died }];
        ev.damage = hit.dealt;
        ev.targetDied = hit.died;
        if (hit.died) {
            noteFall(enc, hero.id);
        }
        ev.message = `${hero.name} reveals ${cardDef.cardName} and suffers ${hit.dealt}.`;
        pushLog(enc, ev.message);
        checkOutcome(enc);
        ev.outcome = enc.outcome;
        return ev;
    }

    // A hero action from the class list.
    const action = actionsFor(hero.classId)[item.actionIndex!];
    ev.itemName = action.actionName;
    if (!hero.alive || hero.hp <= 0) {
        ev.message = `${hero.name} cannot answer.`;
        pushLog(enc, ev.message);
        ev.outcome = enc.outcome;
        return ev;
    }

    if (isAugury(action.actionAbilities, item.die)) {
        const cardState = enc.combatCards.find((c) => c.heroId === hero.id);
        const cardDef = cardState ? combatCardById(cardState.id) : undefined;
        ev.mode = 'support';
        ev.targetId = hero.id;
        if (cardState && cardDef) {
            cardState.revealed = true;
            const coming = combatDamageFor(cardDef.id, cardState.die);
            ev.applied = [{ kind: 'augury', targetId: hero.id, amount: coming }];
            ev.message = `${hero.name} ${action.actionName}: reveals ${cardDef.cardName} (${coming} damage coming).`;
        } else {
            ev.message = `${hero.name} ${action.actionName}: finds no combat card to read.`;
        }
        pushLog(enc, ev.message);
        ev.outcome = enc.outcome;
        return ev;
    }

    const offensive = isOffensive(action.actionAbilities);
    ev.mode = offensive ? 'attack' : 'support';
    ev.targetId = offensive ? 'boss' : hero.id;

    const foe = enc.boss.hp > 0 ? enc.boss : null;
    const applied = applyEffects(
        enc, hero, action.actionAbilities, item.die,
        { foe, self: hero },
        { damage: hero.weaponDamage, heal: hero.weaponHeal },
    );
    finishEvent(enc, ev, applied, hero.name);
    return ev;
}

function resolveBoss(enc: EncounterState, item: ResolutionItem, rng: Rng): ResolutionEvent {
    const def = enc.boss.def;
    const ev = baseEvent('boss', item.die, item.dieIndex);
    const prepared = enc.boss.prepared[item.bossActionIndex ?? item.dieIndex];
    if (!prepared) {
        ev.mode = 'idle';
        ev.message = `${def.name} falters.`;
        pushLog(enc, ev.message);
        return ev;
    }

    const fx = (bossActionDefs[def.id as keyof typeof bossActionDefs] ?? [])[prepared.actionIndex ?? -1];
    ev.itemName = prepared.label;
    const offensive = isOffensive(fx?.actionAbilities);

    // Invalidated targets fall back: a dead mark is retargeted.
    let target = prepared.targetHeroId ? getHero(enc, prepared.targetHeroId) : undefined;
    if (offensive && (!target || !target.alive || target.hp <= 0)) {
        const living = livingHeroes(enc);
        target = living.length ? living[Math.floor(rng() * living.length)] : undefined;
        if (target) pushLog(enc, `${target.name} is marked instead.`);
    }
    if (offensive && !target) {
        ev.mode = 'idle';
        ev.message = `${def.name} has no one left to strike.`;
        pushLog(enc, ev.message);
        ev.outcome = enc.outcome;
        return ev;
    }
    if (!fx) {
        ev.mode = 'idle';
        ev.message = `${def.name} falters.`;
        pushLog(enc, ev.message);
        ev.outcome = enc.outcome;
        return ev;
    }

    ev.mode = offensive ? 'attack' : 'support';
    ev.targetId = offensive && target ? target.id : 'boss';
    const applied = applyEffects(
        enc, enc.boss, fx.actionAbilities, item.die,
        { foe: offensive ? target ?? null : null, self: enc.boss },
        { damage: 0, heal: 0 },
    );
    finishEvent(enc, ev, applied, def.name);
    return ev;
}
