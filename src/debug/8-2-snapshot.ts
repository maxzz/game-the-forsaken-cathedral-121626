// Scene snapshot: the parameters that define the current scene. Dice, plans,
// and in-flight animations are not saved. The encounter itself is rebuilt on
// restore from the campaign, and only the saved health values are applied.
import { type AppState, type Screen } from "../modules/app";
import { type CampaignState } from "../modules/campaign";
import { type PlayerSlot } from "../modules/session";

//---------------------------------------------------------------------------

export const SNAPSHOT_VERSION = 1;
const SCREENS: readonly Screen[] = ['roster', 'intro', 'combat', 'chest', 'finale', 'ending'];

export interface CombatantSnapshot {
    heroes: { id: string; hp: number; }[];
    boss: { id: string; hp: number; } | null;
}

export interface DebugSnapshot {
    version: typeof SNAPSHOT_VERSION;
    screen: Screen;
    session: { players: PlayerSlot[]; };
    campaign: CampaignState | null;
    chestQueue: string[];
    ending: AppState['ending'];
    combatants: CombatantSnapshot | null;
}

//---------------------------------------------------------------------------

export function captureSnapshot(state: AppState): DebugSnapshot {
    const enc = state.encounter;
    return {
        version: SNAPSHOT_VERSION,
        screen: state.screen,
        session: { players: state.session.players.map((p) => ({ ...p })) },
        campaign: state.campaign ? JSON.parse(JSON.stringify(state.campaign)) : null,
        chestQueue: [...state.chestQueue],
        ending: state.ending,
        combatants: enc
            ? {
                heroes: enc.heroes.map((h) => ({ id: h.id, hp: h.hp })),
                boss: { id: enc.boss.def.id, hp: enc.boss.hp },
            }
            : null,
    };
}

//---------------------------------------------------------------------------

/** Parses and validates saved JSON. Returns null for anything unusable. */
export function parseSnapshot(raw: string | null): DebugSnapshot | null {
    if (!raw) return null;
    let v: unknown;
    try {
        v = JSON.parse(raw);
    } catch {
        return null;
    }
    if (!isObject(v) || v.version !== SNAPSHOT_VERSION) return null;
    if (!SCREENS.includes(v.screen as Screen)) return null;
    if (!isObject(v.session) || !Array.isArray(v.session.players)) return null;
    if (!Array.isArray(v.chestQueue)) return null;
    if (v.ending !== null && v.ending !== 'victory' && v.ending !== 'defeat') return null;

    // The roster has no campaign; every other screen needs one.
    const isRoster = v.screen === 'roster';
    if (v.campaign === null) {
        if (!isRoster) return null;
    } else if (!isCampaign(v.campaign) || isRoster) {
        return null;
    }

    if (v.combatants !== null) {
        if (!isObject(v.combatants) || !Array.isArray(v.combatants.heroes)) return null;
    }

    return v as unknown as DebugSnapshot;
}

function isCampaign(v: unknown): v is CampaignState {
    return (
        isObject(v) &&
        Array.isArray(v.heroes) &&
        typeof v.sceneIndex === 'number' &&
        typeof v.roundsPlayed === 'number' &&
        Array.isArray(v.bossesSlain)
    );
}

function isObject(v: unknown): v is Record<string, unknown> {
    return typeof v === 'object' && v !== null && !Array.isArray(v);
}

//---------------------------------------------------------------------------
