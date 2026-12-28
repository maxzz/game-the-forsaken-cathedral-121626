// localStorage access for debug mode. Every call is guarded: private mode or a
// disabled storage must never break the game. The KeyValue interface lets tests
// pass an in-memory store.

//---------------------------------------------------------------------------

export const FLAG_KEY = 'forsaken-cathedral-debug';
export const SCENE_KEY = 'forsaken-cathedral-debug-scene';
export const SLOWDOWN_KEY = 'forsaken-cathedral-debug-slowdown';
export const INTENT_KEY = 'forsaken-cathedral-debug-intent';
export const ACTION_ART_KEY = 'forsaken-cathedral-debug-action-art';
export const CLASSIC_CARDS_KEY = 'forsaken-cathedral-debug-classic-cards';

export interface KeyValue {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}

//---------------------------------------------------------------------------

/** The browser's localStorage, or null when it is unavailable. */
export function browserStorage(): KeyValue | null {
    try {
        return globalThis.localStorage ?? null;
    } catch {
        return null;
    }
}

//---------------------------------------------------------------------------

export function readFlag(kv: KeyValue | null): boolean {
    try {
        return kv?.getItem(FLAG_KEY) === '1';
    } catch {
        return false;
    }
}

export function writeFlag(kv: KeyValue | null, on: boolean): void {
    try {
        if (on) kv?.setItem(FLAG_KEY, '1');
        else kv?.removeItem(FLAG_KEY);
    } catch {
        /* ignore */
    }
}

//---------------------------------------------------------------------------

export function readSceneRaw(kv: KeyValue | null): string | null {
    try {
        return kv?.getItem(SCENE_KEY) ?? null;
    } catch {
        return null;
    }
}

export function writeSceneRaw(kv: KeyValue | null, raw: string): void {
    try {
        kv?.setItem(SCENE_KEY, raw);
    } catch {
        /* ignore */
    }
}

//---------------------------------------------------------------------------

/** The saved attack slowdown as typed, or NaN when none is saved. */
export function readSlowdown(kv: KeyValue | null): number {
    try {
        const raw = kv?.getItem(SLOWDOWN_KEY);
        return raw ? Number(raw) : Number.NaN;
    } catch {
        return Number.NaN;
    }
}

export function writeSlowdown(kv: KeyValue | null, factor: number): void {
    try {
        if (factor === 1) kv?.removeItem(SLOWDOWN_KEY);
        else kv?.setItem(SLOWDOWN_KEY, String(factor));
    } catch {
        /* ignore */
    }
}

//---------------------------------------------------------------------------

/** True only when the saved intent-panel checkbox is on. Default is hidden. */
export function readIntentVisible(kv: KeyValue | null): boolean {
    try {
        return kv?.getItem(INTENT_KEY) === '1';
    } catch {
        return false;
    }
}

export function writeIntentVisible(kv: KeyValue | null, on: boolean): void {
    try {
        if (on) kv?.setItem(INTENT_KEY, '1');
        else kv?.removeItem(INTENT_KEY);
    } catch {
        /* ignore */
    }
}

//---------------------------------------------------------------------------

/** False only when the saved action-image checkbox is off. Default is shown. */
export function readActionArtVisible(kv: KeyValue | null): boolean {
    try {
        return kv?.getItem(ACTION_ART_KEY) !== '0';
    } catch {
        return true;
    }
}

export function writeActionArtVisible(kv: KeyValue | null, on: boolean): void {
    try {
        if (on) kv?.removeItem(ACTION_ART_KEY);
        else kv?.setItem(ACTION_ART_KEY, '0');
    } catch {
        /* ignore */
    }
}

//---------------------------------------------------------------------------

/** True only when the saved classic-cards checkbox is on. Default is parchment. */
export function readClassicCards(kv: KeyValue | null): boolean {
    try {
        return kv?.getItem(CLASSIC_CARDS_KEY) === '1';
    } catch {
        return false;
    }
}

export function writeClassicCards(kv: KeyValue | null, on: boolean): void {
    try {
        if (on) kv?.setItem(CLASSIC_CARDS_KEY, '1');
        else kv?.removeItem(CLASSIC_CARDS_KEY);
    } catch {
        /* ignore */
    }
}

//---------------------------------------------------------------------------

export function clearScene(kv: KeyValue | null): void {
    try {
        kv?.removeItem(SCENE_KEY);
    } catch {
        /* ignore */
    }
}
