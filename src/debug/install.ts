// Public entry for debug mode. GameApp calls installDebug once, before its first
// route. This module owns the chord listener, the saved flag and scene, the
// boot restore, and periodic snapshot saves.
import type { Store } from '../game/store';
import type { AppState } from '../modules/app';
import { ChordBuffer, isChordPress } from './chord';
import { clearScene, browserStorage, readFlag, readSceneRaw, writeFlag, writeSceneRaw, type KeyValue } from './storage';
import { captureSnapshot, parseSnapshot } from './snapshot';
import { defeatBoss, jumpToChest, jumpToFinale, jumpToRoom, restoreSnapshot, setBossHp, setHeroHp } from './apply';
import { DebugOverlay } from './overlay';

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

export function installDebug(host: DebugHost, options: DebugOptions = {}): void {
  const kv = options.storage !== undefined ? options.storage : browserStorage();
  const doc = options.doc ?? document;
  const win = options.win ?? window;
  const { store } = host;

  let enabled = readFlag(kv);
  let lastRaw: string | null = null;

  const state = (): AppState => store.state;

  const save = (): void => {
    if (!enabled) return;
    const raw = JSON.stringify(captureSnapshot(state()));
    if (raw === lastRaw) return;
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

  const overlay = new DebugOverlay(doc, state, {
    setRoom(room) {
      if (jumpToRoom(state(), room)) {
        host.reroute();
        save();
      }
    },
    setChest(afterRoom) {
      if (jumpToChest(state(), afterRoom)) {
        host.reroute();
        save();
      }
    },
    setFinale() {
      if (jumpToFinale(state())) {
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
  });
  overlay.setVisible(enabled);

  const setEnabled = (on: boolean): void => {
    enabled = on;
    writeFlag(kv, on);
    lastRaw = null;
    if (on) save();
    else clearScene(kv);
    overlay.setVisible(on);
  };

  // Secret chord: Ctrl+Alt+H three times within 60 seconds. Runs in the capture
  // phase so it sees the press before other handlers; it does not stop propagation.
  const chord = new ChordBuffer();
  win.addEventListener('keydown', (e) => {
    if (!isChordPress(e)) return;
    e.preventDefault();
    if (chord.press(Date.now())) setEnabled(!enabled);
  }, true);

  // Keep the saved scene current during normal play, and keep the popup's values fresh.
  win.setInterval(() => {
    save();
    overlay.tick();
  }, SAVE_INTERVAL_MS);
  win.addEventListener('pagehide', save);
}
