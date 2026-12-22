// Single owner of app state. While an animation plays, the store is "held":
// commands queue and flush when the holder releases, so a click can never
// get ahead of what is on screen.
import { createAppState, type AppState } from "../modules/app";

type Listener = () => void;

export class Store {
    state: AppState = createAppState();
    animating = false;
    private listeners = new Set<Listener>();
    private pending: Array<() => void> = [];

    subscribe(fn: Listener): void {
        this.listeners.add(fn);
    }

    notify(): void {
        for (const fn of this.listeners) {
            fn();
        }
    }

    /** Run a command now, or queue it while an animation holds the store. */
    dispatch(fn: () => void): void {
        if (this.animating) {
            this.pending.push(fn);
            return;
        }

        fn();
        this.notify();
    }

    setAnimating(animating: boolean): void {
        this.animating = animating;
        if (!animating && this.pending.length) {
            const queued = this.pending;
            this.pending = [];
            for (const fn of queued) {
                fn();
            }
            this.notify();
        }
    }
}
