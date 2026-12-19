// Resolves card and item effects. Heroes and enemies share this one resolver:
// the die value picks an amount from each effect's level table, then the
// amount is applied to the offensive target (damage and statuses) or to the
// user (heal and treat).
import type { EffectLevels, ItemEffects, SimpleEffects } from '../entities/8-cards-definitions';
import type { EncounterState } from './state';
import type { Combatant } from './combat';
import { healUnit, hitUnit, isStanding, unitId } from './combat';
import { cureStatus, inflictStatus, outgoingDamageMod, statusName, type StatusId } from './statuses';

export interface LevelRange {
  lo: number;
  hi: number;
  amount: number;
}

/**
 * Flatten an effect's level table into inclusive ranges, sorted ascending.
 * Each key is the upper bound of its range; the range starts just above the
 * previous key. So `[{12: 7}, {5: 3}]` covers 1..5 -> 3 and 6..12 -> 7.
 */
export function rangesOf(levels: EffectLevels[]): LevelRange[] {
  const pairs: { hi: number; amount: number }[] = [];
  for (const level of levels) {
    for (const [key, amount] of Object.entries(level)) {
      pairs.push({ hi: Number(key), amount });
    }
  }
  pairs.sort((a, b) => a.hi - b.hi);
  let lo = 1;
  return pairs.map((p) => {
    const range = { lo, hi: p.hi, amount: p.amount };
    lo = p.hi + 1;
    return range;
  });
}

/** Amount for a die value; values above the top range use the top range. */
export function levelFor(levels: EffectLevels[] | undefined, die: number): number | null {
  if (!levels || levels.length === 0) return null;
  const ranges = rangesOf(levels);
  const hit = ranges.find((r) => die <= r.hi) ?? ranges[ranges.length - 1];
  return hit.amount;
}

/** Index of the range the die value falls into (for highlighting on cards). */
export function rangeIndexFor(levels: EffectLevels[], die: number): number {
  const ranges = rangesOf(levels);
  const idx = ranges.findIndex((r) => die <= r.hi);
  return idx < 0 ? ranges.length - 1 : idx;
}

const STATUS_KEYS: StatusId[] = ['bleeding', 'weaken'];

/** Layers to read: an item's own effects, then its `special` effects. */
function layers(fx: ItemEffects): SimpleEffects[] {
  return [fx, fx.special ?? {}];
}

/** True when the item does anything to an opponent (so it needs a target). */
export function isOffensive(fx: ItemEffects | undefined): boolean {
  if (!fx) return false;
  return layers(fx).some((l) => !!(l.damage || l.bleeding || l.weaken));
}

export type AppliedKind = 'damage' | 'heal' | 'treat' | 'status';

export interface AppliedEffect {
  kind: AppliedKind;
  targetId: string; // 'boss' or hero id
  amount: number; // damage dealt, healed, treat strength, or status strength
  blocked?: number;
  died?: boolean;
  status?: StatusId; // inflicted, or removed by treat
  removed?: boolean; // treat: a status was actually removed
}

export interface EffectBonus {
  damage: number; // added to damage from the source's weapon
  heal: number; // added to heals from the source's weapon
}

/**
 * Apply an item's effects. `source` is the unit using it, `foe` the opponent
 * for offensive effects (null when there is nobody to hit), and `self` the
 * unit that heals and treats (normally the source).
 */
export function applyEffects(
  enc: EncounterState,
  source: Combatant,
  fx: ItemEffects,
  die: number,
  targets: { foe: Combatant | null; self: Combatant },
  bonus: EffectBonus,
): AppliedEffect[] {
  const applied: AppliedEffect[] = [];
  const { foe, self } = targets;
  for (const layer of layers(fx)) {
    // Order: cure, heal, damage, then statuses inflicted on the foe.
    const treat = levelFor(layer.treat, die);
    if (treat !== null) {
      const removed = cureStatus(self, treat);
      applied.push({
        kind: 'treat', targetId: unitId(enc, self), amount: treat,
        status: removed ?? undefined, removed: removed !== null,
      });
    }

    const heal = levelFor(layer.heal, die);
    if (heal !== null) {
      const healed = healUnit(enc, self, heal + bonus.heal);
      applied.push({ kind: 'heal', targetId: unitId(enc, self), amount: healed });
    }

    const dmg = levelFor(layer.damage, die);
    if (dmg !== null && foe && isStanding(enc, foe)) {
      const outgoing = Math.max(0, dmg + bonus.damage + outgoingDamageMod(source));
      const hit = hitUnit(enc, foe, outgoing);
      applied.push({
        kind: 'damage', targetId: unitId(enc, foe), amount: hit.dealt,
        blocked: hit.blocked, died: hit.died,
      });
    }

    for (const id of STATUS_KEYS) {
      const strength = levelFor(layer[id], die);
      if (strength === null || !foe || !isStanding(enc, foe)) continue;
      inflictStatus(foe, id, strength);
      applied.push({ kind: 'status', targetId: unitId(enc, foe), amount: strength, status: id });
    }
  }
  return applied;
}

/** Short, readable summary of applied effects for the combat log. */
export function describeApplied(enc: EncounterState, applied: AppliedEffect[]): string {
  const parts: string[] = [];
  for (const a of applied) {
    const who = a.targetId === 'boss' ? enc.boss.def.name : enc.heroes.find((h) => h.id === a.targetId)?.name ?? '???';
    switch (a.kind) {
      case 'damage':
        parts.push(`hits ${who} for ${a.amount}${a.blocked ? ` (${a.blocked} blocked)` : ''}`);
        break;
      case 'heal':
        if (a.amount > 0) parts.push(`restores ${a.amount} to ${who}`);
        break;
      case 'treat':
        parts.push(a.removed && a.status ? `cures ${statusName(a.status)} on ${who}` : `finds nothing to cure on ${who}`);
        break;
      case 'status':
        parts.push(`inflicts ${statusName(a.status!)} on ${who}`);
        break;
    }
  }
  return parts.length ? parts.join('; ') + '.' : 'has no effect.';
}
