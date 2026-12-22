// Debug edits and restore. These mutate AppState directly; the caller decides
// when to notify the store. Campaign and encounter rules are reused from the
// game modules, so no game file needs to know about debug mode.
import { SCENES } from "../modules/0-config";
import { createAppState, startScene, type AppState } from "../modules/app";
import { advanceScene, type CampaignState } from "../modules/campaign";
import { type DebugSnapshot } from "./8-2-snapshot";

//---------------------------------------------------------------------------

/** Clamp a typed value into 0..max. Non-numbers and NaN become null. */
/*for-test-only*/export function clampHp(value: number, max: number): number | null {
    if (!Number.isFinite(value)) {
        return null;
    }
    return Math.max(0, Math.min(max, Math.round(value)));
}

export const MIN_SLOWDOWN = 1;
export const MAX_SLOWDOWN = 20;

/** Clamp a typed attack slowdown into 1..20, to two decimals. Non-numbers and NaN become 1. */
export function clampSlowdown(value: number): number {
    if (!Number.isFinite(value)) {
        return MIN_SLOWDOWN;
    }
    const clamped = Math.max(MIN_SLOWDOWN, Math.min(MAX_SLOWDOWN, value));
    return Math.round(clamped * 100) / 100;
}

//---------------------------------------------------------------------------

export function setHeroHp(state: AppState, heroId: string, hp: number): boolean {
    const hero = state.encounter?.heroes.find((h) => h.id === heroId);
    const next = hero ? clampHp(hp, hero.maxHp) : null;
    if (!hero || next === null) {
        return false;
    }
    hero.hp = next;
    hero.alive = next > 0;
    return true;
}

export function setBossHp(state: AppState, hp: number): boolean {
    const boss = state.encounter?.boss;
    const next = boss ? clampHp(hp, boss.maxHp) : null;
    if (!boss || next === null) {
        return false;
    }
    boss.hp = next;
    return true;
}

//---------------------------------------------------------------------------

/**
 * True when the enemy field was committed with 0 or less. Entering such a value
 * ends the fight now and opens the chest (or finale on the last room).
 * NaN (cleared field) is not a defeat.
 */
export function isDefeatEntry(value: number): boolean {
    return Number.isFinite(value) && value <= 0;
}

/**
 * Drop the current enemy to 0 as a real win does: the encounter records the
 * victory. The caller then runs the game's victory path (chest or finale).
 */
export function defeatBoss(state: AppState): boolean {
    const enc = state.encounter;
    if (!enc) return false;
    enc.boss.hp = 0;
    enc.outcome = 'victory';
    enc.phase = 'done';
    return true;
}

/** Valid room numbers are the campaign scene numbers, 1 through SCENES.length. */
export function isValidRoom(room: number): boolean {
    return Number.isInteger(room) && room >= 1 && room <= SCENES.length;
}

/**
 * Valid chest numbers name the chest that follows a room: 1 through
 * SCENES.length - 1. There is no chest after the last room; the finale follows it.
 */
export function isValidChest(afterRoom: number): boolean {
    return Number.isInteger(afterRoom) && afterRoom >= 1 && afterRoom < SCENES.length;
}

//---------------------------------------------------------------------------

/**
 * Restart the current screen from its beginning.
 * - Room intro or combat: a fresh encounter for the room, full HP, as a retry.
 * - Chest: the campaign as it was when the chest opened (the upgrades picked
 *   here are undone), then the chest screen again. `chestStart` is that copy.
 * - Finale or ending: nothing to rebuild; the caller re-routes the screen.
 * Returns false when there is nothing to reload.
 */
export function reloadScene(state: AppState, chestStart: CampaignState | null): boolean {
    if (!state.campaign) return false;
    switch (state.screen) {
        case 'intro':
        case 'combat':
            startScene(state);
            return true;
        case 'chest':
            if (!chestStart || chestStart.sceneIndex !== state.campaign.sceneIndex) return false;
            state.campaign = JSON.parse(JSON.stringify(chestStart)) as CampaignState;
            startScene(state);
            state.screen = 'chest';
            return true;
        case 'finale':
        case 'ending':
            return true;
        default:
            return false;
    }
}

//---------------------------------------------------------------------------

/**
 * Open the treasure chest that follows a room. Same state a real win leaves:
 * the chest screen on that room's encounter. The boss is recorded as slain only
 * when the chest's Onward is pressed, as in the real flow.
 */
export function jumpToChest(state: AppState, afterRoom: number): boolean {
    if (!state.campaign || !isValidChest(afterRoom)) return false;
    state.campaign.sceneIndex = afterRoom - 1;
    startScene(state);
    state.screen = 'chest';
    return true;
}

/**
 * Jump the running campaign to a room. The room's intro starts with a fresh
 * boss at full HP. The party keeps its current HP, clamped to max.
 */
export function jumpToRoom(state: AppState, room: number): boolean {
    if (!state.campaign || !isValidRoom(room)) return false;
    const savedHeroes = state.encounter?.heroes.map((h) => ({ id: h.id, hp: h.hp })) ?? null;

    state.campaign.sceneIndex = room - 1;
    startScene(state);

    if (savedHeroes && state.encounter) {
        for (const saved of savedHeroes) setHeroHp(state, saved.id, saved.hp);
    }
    return true;
}

/**
 * Return to the start screen (the roster). The campaign and its encounter are
 * dropped; the session's players stay, so the next campaign can begin at once.
 */
export function jumpToRoster(state: AppState): boolean {
    if (!state.campaign && state.screen === 'roster') return false;
    state.campaign = null;
    state.encounter = null;
    state.ending = null;
    state.screen = 'roster';
    return true;
}

/**
 * Jump the running campaign to the cathedral finale. Same progress as a real
 * win over the last boss: that boss is recorded as slain and the campaign stays
 * on the last scene. The finale screen does not use the encounter.
 */
export function jumpToFinale(state: AppState): boolean {
    if (!state.campaign) return false;
    state.campaign.sceneIndex = SCENES.length - 1;
    advanceScene(state.campaign);
    startScene(state);
    state.screen = 'finale';
    state.ending = null;
    return true;
}

//---------------------------------------------------------------------------

/**
 * Build a fresh AppState from a validated snapshot. Campaign screens rebuild the
 * encounter through startScene, then apply the saved HP. Throws if the saved
 * data does not fit the rebuilt encounter; the caller then drops the snapshot.
 */
export function restoreSnapshot(snap: DebugSnapshot): AppState {
    const state = createAppState();
    state.session = { players: snap.session.players.map((p) => ({ ...p })) };
    state.ending = snap.ending;
    state.chestQueue = [...snap.chestQueue];

    if (!snap.campaign) {
        state.screen = 'roster';
        return state;
    }

    state.campaign = snap.campaign;
    startScene(state);
    if (!state.encounter) throw new Error('encounter did not rebuild');

    if (snap.combatants) {
        for (const h of snap.combatants.heroes) setHeroHp(state, h.id, h.hp);
        if (snap.combatants.boss && state.encounter.boss.def.id === snap.combatants.boss.id) {
            setBossHp(state, snap.combatants.boss.hp);
        }
    }
    state.screen = snap.screen;
    return state;
}
