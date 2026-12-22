// Resolves card abilities. Heroes, bosses, and combat cards share this
// lookup: the die value picks the range whose key is its upper bound, then
// those ability amounts are applied.

import { type AbilityValues, type CardAbilities } from "../entities/8-cards-definitions";
import { type EncounterState } from "./9-state";
import { type Combatant } from "./combat";
import { healUnit, hitUnit, isStanding, unitId } from "./combat";
import { cureStatus, inflictStatus, outgoingDamageMod, statusName, type StatusId } from "./8-statuses";

export interface AbilityRange {
    lo: number;
    hi: number;
    values: AbilityValues;
}

/**
 * Flatten cardAbilities into inclusive ranges, sorted ascending.
 * Each key is the upper bound of its range; the range starts just above the
 * previous key. A lone key of 12 covers 1..12.
 */
export function rangesOf(cardAbilities: CardAbilities | undefined): AbilityRange[] {
    if (!cardAbilities) {
        return [];
    }
    const keys = Object.keys(cardAbilities).map(Number).sort((a, b) => a - b);
    let lo = 1;
    return keys.map((hi) => {
        const values = cardAbilities[hi as keyof CardAbilities] ?? {};
        const range = { lo, hi, values };
        lo = hi + 1;
        return range;
    });
}

/** Ability amounts for a die value; values above the top range use the top range. */
export function abilitiesFor(cardAbilities: CardAbilities | undefined, die: number): AbilityValues {
    const ranges = rangesOf(cardAbilities);
    if (ranges.length === 0) {
        return {};
    }
    const hit = ranges.find((r) => die <= r.hi) ?? ranges[ranges.length - 1];
    return hit.values;
}

/** Index of the range the die value falls into (for highlighting on cards). */
export function rangeIndexFor(cardAbilities: CardAbilities, die: number): number {
    const ranges = rangesOf(cardAbilities);
    const idx = ranges.findIndex((r) => die <= r.hi);
    return idx < 0 ? ranges.length - 1 : idx;
}

const STATUS_KEYS: StatusId[] = ['bleeding', 'weaken'];

/** True when the card does anything to an opponent (so it needs a target). */
export function isOffensive(cardAbilities: CardAbilities | undefined): boolean {
    if (!cardAbilities) {
        return false;
    }
    return rangesOf(cardAbilities).some((range) =>
        !!(range.values.damage || range.values.bleeding || range.values.weaken),
    );
}

/** True when the card's looked-up abilities include Augury. */
export function isAugury(cardAbilities: CardAbilities | undefined, die: number): boolean {
    return (abilitiesFor(cardAbilities, die).augury ?? 0) > 0;
}

//---------------------------------------------------------------------------

export type AppliedKind = 'damage' | 'heal' | 'treat' | 'status' | 'augury';

export interface AppliedEffect {
    kind: AppliedKind;
    targetId: string; // 'boss' or hero id
    amount: number; // damage dealt, healed, treat strength, status strength, or preview damage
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
 * Apply a card's abilities. `source` is the unit using it, `foe` the opponent
 * for offensive effects (null when there is nobody to hit), and `self` the
 * unit that heals and treats (normally the source).
 */
export function applyEffects(
    enc: EncounterState,
    source: Combatant,
    cardAbilities: CardAbilities,
    die: number,
    targets: { foe: Combatant | null; self: Combatant; },
    bonus: EffectBonus,
): AppliedEffect[] {
    const applied: AppliedEffect[] = [];
    const { foe, self } = targets;
    const values = abilitiesFor(cardAbilities, die);

    const treat = values.treat;
    if (treat !== undefined) {
        const removed = cureStatus(self, treat);
        applied.push({
            kind: 'treat', targetId: unitId(enc, self), amount: treat,
            status: removed ?? undefined, removed: removed !== null,
        });
    }

    const heal = values.heal;
    if (heal !== undefined) {
        const healed = healUnit(enc, self, heal + bonus.heal);
        applied.push({ kind: 'heal', targetId: unitId(enc, self), amount: healed });
    }

    const dmg = values.damage;
    if (dmg !== undefined && foe && isStanding(enc, foe)) {
        const outgoing = Math.max(0, dmg + bonus.damage + outgoingDamageMod(source));
        const hit = hitUnit(enc, foe, outgoing);
        applied.push({
            kind: 'damage', targetId: unitId(enc, foe), amount: hit.dealt,
            blocked: hit.blocked, died: hit.died,
        });
    }

    for (const id of STATUS_KEYS) {
        const strength = values[id];
        if (strength === undefined || !foe || !isStanding(enc, foe)) {
            continue;
        }
        inflictStatus(foe, id, strength);
        applied.push({ kind: 'status', targetId: unitId(enc, foe), amount: strength, status: id });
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
            case 'augury':
                parts.push(`reveals ${who}'s combat card (${a.amount} damage coming)`);
                break;
        }
    }

    return parts.length ? parts.join('; ') + '.' : 'has no effect.';
}
