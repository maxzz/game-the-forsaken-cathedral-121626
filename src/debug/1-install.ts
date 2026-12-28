// Public entry for debug mode. GameApp calls installDebug once, before its first
// route. This module owns the chord listener, the saved flag and scene, the
// boot restore, and periodic snapshot saves.

import { type Store } from "../game/store";
import { beginCampaign, type AppState } from "../modules/app";
import { ChordBuffer, isChordPress } from "./chord";
import { clearScene, browserStorage, readActionArtVisible, readClassicCards, readFlag, readIntentVisible, readSceneRaw, readSlowdown, writeActionArtVisible, writeClassicCards, writeFlag, writeIntentVisible, writeSceneRaw, writeSlowdown, type KeyValue } from "./8-1-storage";
import { captureSnapshot, parseSnapshot } from "./8-2-snapshot";
import { clampSlowdown, defeatBoss, jumpToChest, jumpToFinale, jumpToRoom, jumpToRoster, reloadScene, restoreSnapshot, setBossHp, setHeroHp } from "./apply";
import { type CampaignState } from "../modules/campaign";
import { setActionArtVisible as applyActionArtVisible } from "../game/action-art";
import { setClassicActionCards as applyClassicActionCards } from "../game/action-style";
import { setIntentPanelVisible } from "../game/intent-panel";
import { setAttackSlowdown } from "../game/motion";
import { DebugOverlay } from "./0-overlay";

//---------------------------------------------------------------------------

export interface DebugHost {
    store: Store;
    /** Re-route the current screen after the state was changed outside a scene. */
    reroute(): void;
    /** Run the game's victory path for the current encounter (chest, or finale on the last room). */
    sceneVictory(): void;
}

export interface DebugOptions {
    storage?: KeyValue | null;
    doc?: Document;
    win?: Window;
}

const SAVE_INTERVAL_MS = 500;

//---------------------------------------------------------------------------

export function installDebug(host: DebugHost, options: DebugOptions = {}): void {
    const kv = options.storage !== undefined ? options.storage : browserStorage();
    const doc = options.doc ?? document;
    const win = options.win ?? window;
    const { store } = host;

    let enabled = readFlag(kv);
    let lastRaw: string | null = null;

    // Saved debug options apply only while debug mode is on. Outside debug, the
    // parchment cards, visible action images, and the other defaults stay in force.
    let slowdown = clampSlowdown(readSlowdown(kv));
    let intentVisible = readIntentVisible(kv);
    let actionArtVisible = readActionArtVisible(kv);
    let classicCards = readClassicCards(kv);
    setAttackSlowdown(enabled ? slowdown : 1);
    setIntentPanelVisible(enabled ? intentVisible : true);
    applyActionArtVisible(enabled ? actionArtVisible : true);
    applyClassicActionCards(enabled ? classicCards : false);

    const state = (): AppState => store.state;

    const save = (): void => {
        if (!enabled) {
            return;
        }
        const raw = JSON.stringify(captureSnapshot(state()));
        if (raw === lastRaw) {
            return;
        }
        lastRaw = raw;
        writeSceneRaw(kv, raw);
    };

    // Boot: if debug mode was left on, restore the saved scene before routing.
    if (enabled) {
        const raw = readSceneRaw(kv);
        const snap = parseSnapshot(raw);
        if (snap) {
            try {
                store.state = restoreSnapshot(snap);
                lastRaw = JSON.stringify(captureSnapshot(store.state));
            } catch {
                clearScene(kv);
            }
        } else if (raw !== null) {
            clearScene(kv);
        }
    }

    // The campaign as it was when the current chest opened, so Reload can undo
    // the upgrades picked there. Taken once per chest, when the chest screen is
    // entered (the key is screen plus room, so upgrades do not refresh it).
    let chestStart: CampaignState | null = null;
    let lastKey = '';
    const trackChestStart = (): void => {
        const s = state();
        const key = s.campaign ? `${s.screen}:${s.campaign.sceneIndex}` : '';
        if (key === lastKey) {
            return;
        }
        lastKey = key;
        if (s.screen === 'chest' && s.campaign) {
            chestStart = JSON.parse(JSON.stringify(s.campaign)) as CampaignState;
        }
    };
    trackChestStart();
    store.subscribe(trackChestStart);

    /** Scene jumps from the start screen begin a campaign with the roster's party. */
    const ensureCampaign = (): boolean => state().campaign !== null || beginCampaign(state());

    const overlay = new DebugOverlay(doc, state, {
        reloadScene() {
            if (reloadScene(state(), chestStart)) {
                host.reroute();
                save();
            }
        },
        setRoom(room) {
            if (ensureCampaign() && jumpToRoom(state(), room)) {
                host.reroute();
                save();
            }
        },
        setRoster() {
            if (jumpToRoster(state())) {
                host.reroute();
                save();
            }
        },
        setChest(afterRoom) {
            if (ensureCampaign() && jumpToChest(state(), afterRoom)) {
                host.reroute();
                save();
            }
        },
        setFinale() {
            if (ensureCampaign() && jumpToFinale(state())) {
                host.reroute();
                save();
            }
        },
        defeatBoss() {
            if (defeatBoss(state())) {
                host.sceneVictory();
                save();
            }
        },
        setHeroHp(heroId, hp) {
            setHeroHp(state(), heroId, hp);
            store.notify();
            save();
        },
        setBossHp(hp) {
            setBossHp(state(), hp);
            store.notify();
            save();
        },
        getSlowdown: () => slowdown,
        setSlowdown(factor) {
            slowdown = clampSlowdown(factor);
            writeSlowdown(kv, slowdown);
            setAttackSlowdown(slowdown);
        },
        getIntentVisible: () => intentVisible,
        setIntentVisible(visible) {
            intentVisible = visible;
            writeIntentVisible(kv, visible);
            setIntentPanelVisible(visible);
            store.notify();
        },
        getActionArtVisible: () => actionArtVisible,
        setActionArtVisible(visible) {
            actionArtVisible = visible;
            writeActionArtVisible(kv, visible);
            applyActionArtVisible(visible);
            store.notify();
        },
        getClassicCards: () => classicCards,
        setClassicCards(classic) {
            classicCards = classic;
            writeClassicCards(kv, classic);
            applyClassicActionCards(classic);
            store.notify();
        },
    });
    overlay.setVisible(enabled);

    const setEnabled = (on: boolean): void => {
        enabled = on;
        writeFlag(kv, on);
        lastRaw = null;
        if (on) save();
        else clearScene(kv);
        setAttackSlowdown(on ? slowdown : 1);
        setIntentPanelVisible(on ? intentVisible : true);
        applyActionArtVisible(on ? actionArtVisible : true);
        applyClassicActionCards(on ? classicCards : false);
        overlay.setVisible(on);
        store.notify();
    };

    // Secret chord: Ctrl+Alt+H three times within 60 seconds. Runs in the capture
    // phase so it sees the press before other handlers; it does not stop propagation.
    const chord = new ChordBuffer();
    win.addEventListener('keydown', (e) => {
        if (!isChordPress(e)) {
            return;
        }
        e.preventDefault();
        if (chord.press(Date.now())) {
            setEnabled(!enabled);
        }
    }, true);

    // Keep the saved scene current during normal play, and keep the popup's values fresh.
    win.setInterval(() => {
        save();
        overlay.tick();
    }, SAVE_INTERVAL_MS);
    win.addEventListener('pagehide', save);
}
