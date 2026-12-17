// Debug edits and restore. These mutate AppState directly; the caller decides
// when to notify the store. Campaign and encounter rules are reused from the
// game modules, so no game file needs to know about debug mode.
import { SCENES } from '../modules/config';
import { createAppState, startScene, type AppState } from '../modules/app';
import { advanceScene } from '../modules/campaign';
import type { DebugSnapshot } from './snapshot';

/** Clamp a typed value into 0..max. Non-numbers and NaN become null. */
export function clampHp(value: number, max: number): number | null {
  if (!Number.isFinite(value)) return null;
  return Math.max(0, Math.min(max, Math.round(value)));
}

export function setHeroHp(state: AppState, heroId: string, hp: number): boolean {
  const hero = state.encounter?.heroes.find((h) => h.id === heroId);
  const next = hero ? clampHp(hp, hero.maxHp) : null;
  if (!hero || next === null) return false;
  hero.hp = next;
  hero.alive = next > 0;
  return true;
}

export function setBossHp(state: AppState, hp: number): boolean {
  const boss = state.encounter?.boss;
  const next = boss ? clampHp(hp, boss.maxHp) : null;
  if (!boss || next === null) return false;
  boss.hp = next;
  return true;
}

/** Valid room numbers are the campaign scene numbers, 1 through SCENES.length. */
export function isValidRoom(room: number): boolean {
  return Number.isInteger(room) && room >= 1 && room <= SCENES.length;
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
