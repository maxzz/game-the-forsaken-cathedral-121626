// The round: dialogue, roll, plan, confirm, resolve. One action resolves
// at a time; resolveNext returns a ResolutionEvent for the presentation
// layer to animate before the next command is accepted.
import { CLASS_DEFS, COMBAT_CARDS, NUMBERS, type ActionKind, type ClassId, type SceneDef } from './config';
import { rollDie, type Rng } from './dice';
import { prepareBoss } from './opponent';
import { damageBoss, damageHero, healHero, weakestAlly, noteFall } from './combat';
import type { CombatCardState, EncounterState, HeroState, ResolutionItem } from './state';
import { getHero, livingHeroes, pushLog } from './state';

export interface HeroSetup {
  id: string;
  name: string;
  classId: ClassId;
  weaponDamage?: number;
  weaponBlock?: number;
  weaponHeal?: number;
}

export interface ResolutionEvent {
  actor: 'hero' | 'boss';
  heroId?: string;
  classId?: ClassId;
  kind: ActionKind | 'crush' | 'smite' | 'brace' | 'guard-hold' | 'card';
  die: number;
  dieIndex: number;
  targetId: string | null; // 'boss' or hero id
  damage: number;
  blocked: number;
  heal: number;
  selfDamage: number;
  actorDied: boolean;
  targetDied: boolean;
  fallback?: string;
  message: string;
  outcome: EncounterState['outcome'];
  cardId?: string;
}

function dealCombatCards(enc: EncounterState, rng?: Rng): void {
  enc.combatCards = enc.heroes.map((hero, index): CombatCardState => {
    const cardIndex = rng ? Math.floor(rng() * COMBAT_CARDS.length) : index % COMBAT_CARDS.length;
    return { id: COMBAT_CARDS[cardIndex].id, heroId: hero.id, revealed: false };
  });
}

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
      weaponDamage: h.weaponDamage ?? 0,
      weaponBlock: h.weaponBlock ?? 0,
      weaponHeal: h.weaponHeal ?? 0,
    };
  });
  const bossHp = bossDef.hpBase + bossDef.hpPerExtraPlayer * Math.max(0, hs.length - 1);
  const enc: EncounterState = {
    scene,
    heroes: hs,
    boss: { def: bossDef, hp: bossHp, maxHp: bossHp, block: 0, dice: [], prepared: [] },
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
  if (enc.phase === 'intro') enc.phase = 'roll';
}

/** Roll every hero's dice and the boss's pool; preparation is visible before locking. */
export function rollRound(enc: EncounterState, rng: Rng): void {
  if (enc.phase !== 'roll' && enc.phase !== 'resolve') return;
  enc.round += 1;
  // Deal a fresh facedown card to every hero at the start of each round.
  dealCombatCards(enc, rng);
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

function actionDef(hero: HeroState, kind: ActionKind) {
  return CLASS_DEFS[hero.classId].actions.find((a) => a.kind === kind)!;
}

/** Assign an action card to an unused die of the planning hero. */
export function planDie(enc: EncounterState, heroId: string, dieIndex: number, kind: ActionKind): string | null {
  if (enc.phase !== 'plan') return 'Not planning right now.';
  if (enc.plannerId !== heroId) return 'It is not this acolyte’s moment to plan.';
  const hero = getHero(enc, heroId);
  if (!hero || !hero.alive) return 'That acolyte cannot act.';
  const die = hero.dice[dieIndex];
  if (die === undefined) return 'No such die.';
  if (hero.planned[dieIndex]) return 'That die is already queued.';
  const def = actionDef(hero, kind);
  if (die < def.minTier) return `${def.name} needs a die of ${def.minTier}+ (rolled ${die}).`;
  hero.planned[dieIndex] = { dieIndex, kind };
  return null;
}

export function unplanDie(enc: EncounterState, heroId: string, dieIndex: number): void {
  const hero = getHero(enc, heroId);
  if (!hero || enc.plannerId !== heroId || enc.phase !== 'plan') return;
  hero.planned[dieIndex] = null;
}

/** Reorder the planning hero's own queue (by dieIndex order list). */
export function reorderQueue(enc: EncounterState, heroId: string, dieIndices: number[]): void {
  if (enc.phase !== 'plan' || enc.plannerId !== heroId) return;
  const hero = getHero(enc, heroId);
  if (!hero) return;
  // planned is indexed by die; reorder is expressed as the order dice will resolve,
  // stored on a parallel array the resolution builder reads.
  (hero as HeroState & { order?: number[] }).order = dieIndices;
}

/** Lock the planner's queue permanently; pass planning to the next living acolyte. */
export function lockQueue(enc: EncounterState, heroId: string): string | null {
  if (enc.phase !== 'plan') return 'Not planning right now.';
  if (enc.plannerId !== heroId) return 'Only the planning acolyte can lock.';
  const hero = getHero(enc, heroId);
  if (!hero) return 'No such acolyte.';
  const order = (hero as HeroState & { order?: number[] }).order;
  const plannedIdx = hero.planned.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
  const seq = order && order.length === plannedIdx.length && plannedIdx.every((i) => order.includes(i)) ? order : plannedIdx;
  hero.queue = seq.map((i) => ({ dieIndex: i, kind: hero.planned[i]!.kind, die: hero.dice[i] }));
  hero.planned = hero.dice.map(() => null);
  hero.locked = true;
  delete (hero as HeroState & { order?: number[] }).order;
  pushLog(enc, `${hero.name} locks the queue: ${hero.queue.map((q) => actionDef(hero, q.kind).name).join(' → ') || '(nothing — dice lost)'}.`);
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
  if (enc.phase !== 'confirm') return 'Nothing to confirm.';
  const items: ResolutionItem[] = [];
  for (const heroId of enc.turnOrder) {
    const hero = getHero(enc, heroId);
    if (!hero) continue;
    for (const q of hero.queue) {
      items.push({ actor: 'hero', heroId, kind: q.kind, dieIndex: q.dieIndex, die: q.die });
    }
    const card = enc.combatCards.find((c) => c.heroId === heroId);
    if (card) {
      items.push({ actor: 'hero', heroId, kind: 'card', dieIndex: -1, die: 0, cardId: card.id });
    }
  }
  // Boss acts after the party; primary die first among its actions. The
  // prepared guard is already raised, so it resolves as a logged hold.
  const prepared = [...enc.boss.prepared].sort((a, b) => {
    const rank = (k: string) => (k === 'guard' ? 1 : 0);
    if (a.dieIndex === 0 || b.dieIndex === 0) return a.dieIndex - b.dieIndex;
    return rank(a.kind) - rank(b.kind) || a.dieIndex - b.dieIndex;
  });
  for (const p of prepared) {
    if (p.kind === 'guard') {
      items.push({ actor: 'boss', kind: 'guard' as never, dieIndex: p.dieIndex, die: p.die, bossActionIndex: p.dieIndex });
    } else {
      items.push({ actor: 'boss', kind: p.kind, dieIndex: p.dieIndex, die: p.die, bossActionIndex: p.dieIndex });
    }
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
  if (enc.phase !== 'resolve') return null;
  const item = enc.resolution.shift();
  if (!item) {
    // Round complete: unused dice were lost; blocks expire at next roll.
    enc.phase = 'roll';
    pushLog(enc, `Round ${enc.round} ends.`);
    return null;
  }
  if (item.actor === 'hero') return resolveHero(enc, item);
  return resolveBoss(enc, item, rng);
}

function resolveHero(enc: EncounterState, item: ResolutionItem): ResolutionEvent {
  const hero = getHero(enc, item.heroId!)!;
  const def = CLASS_DEFS[hero.classId];
  const aDef = actionDef(hero, item.kind as ActionKind);
  const ev: ResolutionEvent = {
    actor: 'hero', heroId: hero.id, classId: hero.classId,
    kind: item.kind as ActionKind, die: item.die, dieIndex: item.dieIndex,
    targetId: 'boss', damage: 0, blocked: 0, heal: 0, selfDamage: 0,
    actorDied: false, targetDied: false, outcome: null,
    message: '',
    cardId: item.cardId,
  };

  if (item.kind === 'card') {
    const cardState = enc.combatCards.find((card) => card.heroId === hero.id && card.id === item.cardId);
    const cardDef = COMBAT_CARDS.find((card) => card.id === item.cardId);
    if (!cardState || !cardDef) {
      ev.message = `${hero.name}'s card cannot be found.`;
      ev.outcome = enc.outcome;
      return ev;
    }
    cardState.revealed = true;
    ev.targetId = hero.id;
    if (hero.alive && hero.hp > 0) {
      const hit = damageHero(enc, hero, cardDef.damage);
      ev.damage = hit.dealt;
      ev.blocked = hit.blocked;
      ev.targetDied = hit.died;
      ev.message = `${hero.name} reveals ${cardDef.name} and suffers ${hit.dealt}${hit.blocked ? ` (${hit.blocked} blocked)` : ''}.`;
      if (hit.died) noteFall(enc, hero.id);
    } else {
      ev.message = `${hero.name} reveals ${cardDef.name}, but the fallen acolyte suffers no further harm.`;
    }
    pushLog(enc, ev.message);
    checkOutcome(enc);
    ev.outcome = enc.outcome;
    return ev;
  }
  pushLog(enc, `${hero.name} — ${aDef.name} (${item.die})`);

  // A dead actor's queued actions fall back to Brace (they cannot act).
  if (!hero.alive || hero.hp <= 0) {
    const amt = NUMBERS.braceBlock + hero.weaponBlock;
    hero.block += amt;
    ev.kind = 'brace';
    ev.fallback = 'Fallen acolyte cannot act — Brace.';
    ev.message = `${hero.name} cannot answer. Brace (+${amt} block).`;
    pushLog(enc, ev.message);
    ev.outcome = enc.outcome;
    return ev;
  }

  switch (item.kind) {
    case 'strike': {
      if (enc.boss.hp <= 0) {
        const amt = NUMBERS.braceBlock + hero.weaponBlock;
        hero.block += amt;
        ev.kind = 'brace'; ev.targetId = hero.id;
        ev.fallback = 'Nothing left to hit — Brace.';
        ev.message = `${hero.name} finds nothing to strike. Brace (+${amt}).`;
        break;
      }
      const dmg = item.die + def.strikeBonus + hero.weaponDamage;
      const hit = damageBoss(enc, dmg);
      ev.damage = hit.dealt; ev.blocked = hit.blocked; ev.targetDied = hit.died;
      ev.message = `${hero.name} strikes for ${hit.dealt}${hit.blocked ? ` (${hit.blocked} blocked)` : ''}.`;
      break;
    }
    case 'guard': {
      const amt = item.die + hero.weaponBlock;
      hero.block += amt;
      ev.targetId = hero.id;
      ev.message = `${hero.name} guards (+${amt} block).`;
      break;
    }
    case 'hymn': {
      const target = weakestAlly(enc);
      const amt = NUMBERS.hymnHeal + def.healBonus + hero.weaponHeal;
      const healed = target ? healHero(enc, target, amt) : 0;
      ev.heal = healed; ev.targetId = target?.id ?? hero.id;
      ev.message = `${hero.name} mends ${target?.name ?? ''} (+${healed} HP).`;
      break;
    }
    case 'reckless': {
      if (enc.boss.hp <= 0) {
        const amt = NUMBERS.braceBlock + hero.weaponBlock;
        hero.block += amt;
        ev.kind = 'brace'; ev.targetId = hero.id;
        ev.fallback = 'Nothing left to hit — Brace.';
        ev.message = `${hero.name} holds the reckless charge. Brace (+${amt}).`;
        break;
      }
      const dmg = item.die + NUMBERS.recklessBonus + def.strikeBonus + hero.weaponDamage;
      const hit = damageBoss(enc, dmg);
      ev.damage = hit.dealt; ev.blocked = hit.blocked; ev.targetDied = hit.died;
      const self = damageHero(enc, hero, NUMBERS.recklessSelf);
      ev.selfDamage = self.dealt; ev.actorDied = self.died;
      ev.message = `${hero.name} recklessly deals ${hit.dealt} and takes ${self.dealt}.`;
      if (self.died) noteFall(enc, hero.id);
      break;
    }
    case 'judgment': {
      if (enc.boss.hp <= 0) {
        const amt = NUMBERS.braceBlock + hero.weaponBlock;
        hero.block += amt;
        ev.kind = 'brace'; ev.targetId = hero.id;
        ev.fallback = 'Nothing left to judge — Brace.';
        ev.message = `${hero.name} lowers the verdict. Brace (+${amt}).`;
        break;
      }
      const dmg = NUMBERS.judgment + def.judgmentBonus;
      const hit = damageBoss(enc, dmg);
      ev.damage = hit.dealt; ev.blocked = hit.blocked; ev.targetDied = hit.died;
      ev.message = `${hero.name} judges for ${hit.dealt}${hit.blocked ? ` (${hit.blocked} blocked)` : ''}.`;
      break;
    }
    default:
      ev.message = `${hero.name} hesitates.`;
  }
  pushLog(enc, ev.message);
  if (ev.targetDied) noteFall(enc, 'boss');
  checkOutcome(enc);
  ev.outcome = enc.outcome;
  return ev;
}

function resolveBoss(enc: EncounterState, item: ResolutionItem, rng: Rng): ResolutionEvent {
  const def = enc.boss.def;
  const prepared = enc.boss.prepared[item.bossActionIndex ?? item.dieIndex];
  if (!prepared || prepared.kind === 'guard') {
    const ev: ResolutionEvent = {
      actor: 'boss', kind: 'guard-hold', die: item.die, dieIndex: item.dieIndex, targetId: 'boss',
      damage: 0, blocked: 0, heal: 0, selfDamage: 0, actorDied: false, targetDied: false,
      outcome: enc.outcome,
      message: `${def.name} holds ${prepared?.label ?? def.attacks.guard} (+${item.die} block).`,
    };
    pushLog(enc, ev.message);
    return ev;
  }
  // Invalidated actions fall back: a dead mark is retargeted.
  let target = prepared.targetHeroId ? getHero(enc, prepared.targetHeroId) : undefined;
  if (!target || !target.alive || target.hp <= 0) {
    const living = livingHeroes(enc);
    target = living.length ? living[Math.floor(rng() * living.length)] : undefined;
    if (target) pushLog(enc, `${target.name} is marked instead.`);
  }
  const ev: ResolutionEvent = {
    actor: 'boss', kind: prepared.kind, die: item.die, dieIndex: item.dieIndex,
    targetId: target?.id ?? null,
    damage: 0, blocked: 0, heal: 0, selfDamage: 0,
    actorDied: false, targetDied: false, outcome: null, message: '',
  };
  if (!target) {
    ev.message = `${def.name} has no one left to strike.`;
    pushLog(enc, ev.message);
    ev.outcome = enc.outcome;
    return ev;
  }
  const dmg = prepared.kind === 'crush' ? item.die + def.crushBonus : item.die;
  const hit = damageHero(enc, target, dmg);
  ev.damage = hit.dealt; ev.blocked = hit.blocked; ev.targetDied = hit.died;
  ev.message = `${def.name} ${prepared.label} hits ${target.name} for ${hit.dealt}${hit.blocked ? ` (${hit.blocked} blocked)` : ''}.`;
  pushLog(enc, ev.message);
  if (hit.died) noteFall(enc, target.id);
  checkOutcome(enc);
  ev.outcome = enc.outcome;
  return ev;
}
