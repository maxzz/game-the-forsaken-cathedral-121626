// Secret chord that toggles debug mode: Ctrl+Alt+H, three times within 60 seconds.
// Pure: no DOM access, so the timing rules can be tested directly.

export const CHORD_KEY = 'h';
export const CHORD_PRESSES = 3;
export const CHORD_WINDOW_MS = 60_000;

export interface KeyLike {
    key: string;
    ctrlKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
    metaKey: boolean;
    repeat: boolean;
}

/** A press counts only with Ctrl and Alt held, no Shift or Windows key, and no auto-repeat. */
export function isChordPress(e: KeyLike): boolean {
    return (
        e.key.toLowerCase() === CHORD_KEY &&
        e.ctrlKey &&
        e.altKey &&
        !e.shiftKey &&
        !e.metaKey &&
        !e.repeat
    );
}

/** Tracks the most recent counted presses. Returns true when the chord completes. */
export class ChordBuffer {
    private times: number[] = [];

    press(now: number): boolean {
        this.times = [...this.times, now].slice(-CHORD_PRESSES);
        const complete =
            this.times.length === CHORD_PRESSES &&
            now - this.times[0] <= CHORD_WINDOW_MS;
        if (complete) {
            this.times = [];
        }
        return complete;
    }

    reset(): void {
        this.times = [];
    }
}
