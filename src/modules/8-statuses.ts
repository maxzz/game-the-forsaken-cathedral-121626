// Status effects on any combatant (hero or boss). To add a status: give it an
// id here, add a STATUS_DEFS entry, and use its key in an action's actionAbilities.
import { type EncounterState } from "./9-state";
import { type Combatant } from "./combat";
import { hitUnit, isStanding, unitName } from "./combat";

//---------------------------------------------------------------------------

export type StatusId = 'bleeding' | 'weaken';

export interface StatusState {
    id: StatusId;
    amount: number; // strength (set by the effect's die value)
    rounds: number; // rounds left before it expires
}

//---------------------------------------------------------------------------

export interface StatusDef {
    name: string;
    /** Rounds it lasts once inflicted. */
    rounds: number;
    /** Change to damage the holder deals (negative reduces it). */
    outgoingDamage?: (status: StatusState) => number;
    /** Runs at the start of each round for the holder. Returns a log line. */
    roundStart?: (enc: EncounterState, unit: Combatant, status: StatusState) => string | null;
}

export const STATUS_DEFS: Record<StatusId, StatusDef> = {
    bleeding: {
        name: 'Bleeding',
        rounds: 2,
        roundStart: (enc, unit, status) => {
            if (!isStanding(enc, unit)) {
                return null;
            }
            const hit = hitUnit(enc, unit, status.amount);
            return `${unitName(enc, unit)} bleeds for ${hit.dealt}${hit.blocked ? ` (${hit.blocked} blocked)` : ''}.`;
        },
    },
    weaken: {
        name: 'Weakened',
        rounds: 2,
        outgoingDamage: (status) => -status.amount,
    },
};

export function statusName(id: StatusId): string {
    return STATUS_DEFS[id].name;
}

//---------------------------------------------------------------------------

/** Inflict a status. Re-inflicting refreshes duration and keeps the stronger amount. */
export function inflictStatus(unit: Combatant, id: StatusId, amount: number): void {
    const existing = unit.statuses.find((s) => s.id === id);
    const rounds = STATUS_DEFS[id].rounds;
    if (existing) {
        existing.amount = Math.max(existing.amount, amount);
        existing.rounds = rounds;
    } else {
        unit.statuses.push({ id, amount, rounds });
    }
}

/** Remove one status whose strength is at most `strength`. Returns the removed id, if any. */
export function cureStatus(unit: Combatant, strength: number): StatusId | null {
    const idx = unit.statuses.findIndex((s) => s.amount <= strength);
    if (idx < 0) {
        return null;
    }
    const [removed] = unit.statuses.splice(idx, 1);
    return removed.id;
}

/** Sum of modifiers to the damage this unit deals. */
export function outgoingDamageMod(unit: Combatant): number {
    let total = 0;
    for (const s of unit.statuses) {
        total += STATUS_DEFS[s.id].outgoingDamage?.(s) ?? 0;
    }
    return total;
}

/** Start-of-round upkeep: run each status, then count it down and drop expired ones. */
export function tickStatuses(enc: EncounterState, units: Combatant[]): string[] {
    const lines: string[] = [];
    for (const unit of units) {
        for (const status of unit.statuses) {
            const line = STATUS_DEFS[status.id].roundStart?.(enc, unit, status);
            if (line) {
                lines.push(line);
            }
            status.rounds -= 1;
        }
        unit.statuses = unit.statuses.filter((s) => s.rounds > 0);
    }
    return lines;
}
