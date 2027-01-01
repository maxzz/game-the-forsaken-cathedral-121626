// Audio director: ambient loops per scene, one-shot SFX pool, mute memory.
// Browsers require a first gesture before playback; unlock() is wired to it.
import { assetUrl } from "./asset-url";

export type SfxName =
    | 'sword' | 'duelist' | 'spell' | 'holy' | 'heal' | 'guard' | 'block'
    | 'boss_slam' | 'boss_hurt' | 'hero_hurt'
    | 'dice_shake' | 'dice_clack' | 'ui_click' | 'lock' | 'chest' | 'upgrade';

const MUTE_KEY = 'forsaken-cathedral-muted';

/** Resolve an ambient argument to its shipped URL. Callers pass either a
 *  bare name ('ambient_cave1', as in GameApp) or a full public path
 *  ('/assets/audio/ambient_cave1.mp3', as stored in config scene defs);
 *  both must land on the same file instead of a doubled path. */
/*for-test-only*/export function ambientSrc(name: string): string {
    if (name.startsWith('/')) {
        return name;
    }
    return `/assets/audio/${name.endsWith('.mp3') ? name : `${name}.mp3`}`;
}

//---------------------------------------------------------------------------

export class AudioDirector {
    muted = false;
    private unlocked = false;
    private ambientEl: HTMLAudioElement | null = null;
    private ambientName: string | null = null;
    private pool = new Map<string, HTMLAudioElement[]>();

    constructor() {
        try {
            this.muted = localStorage.getItem(MUTE_KEY) === '1';
        } catch {
            /* private mode */
        }
    }

    unlock(): void {
        this.unlocked = true;
        if (this.ambientName) {
            this.playAmbient(this.ambientName, true);
        }
    }

    setMuted(m: boolean): void {
        this.muted = m;
        try { localStorage.setItem(MUTE_KEY, m ? '1' : '0'); } catch { /* ignore */ }
        if (this.ambientEl) {
            this.ambientEl.muted = m;
        }
    }

    toggleMuted(): boolean {
        this.setMuted(!this.muted);
        return this.muted;
    }

    playAmbient(name: string, force = false): void {
        const src = ambientSrc(name);
        if (this.ambientName === src && this.ambientEl) {
            return;
        }
        this.ambientName = src;
        const el = new Audio(assetUrl(src));
        el.loop = true;
        el.volume = 0.55;
        el.muted = this.muted;
        if (this.ambientEl) {
            const old = this.ambientEl;
            old.pause();
            this.ambientEl = el;
        } else {
            this.ambientEl = el;
        }
        if (this.unlocked || force) void el.play().catch(() => undefined);
    }

    playSfx(name: SfxName, volume = 0.9): void {
        if (this.muted || !this.unlocked) {
            return;
        }
        let arr = this.pool.get(name);
        if (!arr) {
            arr = []; this.pool.set(name, arr);
        }
        let el = arr.find((a) => a.ended || a.paused);
        if (!el) {
            el = new Audio(assetUrl(`/assets/audio/sfx_${name}.mp3`));
            arr.push(el);
        }
        el.volume = Math.max(0, Math.min(1, volume));
        el.muted = false;
        try { el.currentTime = 0; } catch { /* not loaded yet */ }
        void el.play().catch(() => undefined);
    }

    playFile(src: string, volume = 0.9): void {
        if (this.muted || !this.unlocked) {
            return;
        }
        const el = new Audio(assetUrl(src));
        el.volume = volume;
        void el.play().catch(() => undefined);
    }
}
