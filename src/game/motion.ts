// GSAP motion helpers. Containers that are replaced are disposed through
// killDeep so a tween never runs on a destroyed Pixi object.
import gsap from "gsap";
import { Ticker, type Container } from "pixi.js";

//---------------------------------------------------------------------------

export function prefersReducedMotion(): boolean {
    try {
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
        return false;
    }
}

export const REDUCED = prefersReducedMotion();

//---------------------------------------------------------------------------

/** Kill every tween targeting a container and its descendants. */
export function killDeep(target: Container): void {
    const walk = (o: Container) => {
        gsap.killTweensOf(o);
        const anyO = o as unknown as Record<string, unknown>;
        if (anyO.position) {
            gsap.killTweensOf(anyO.position);
        }
        if (anyO.scale) {
            gsap.killTweensOf(anyO.scale);
        }
        for (const child of o.children) {
            walk(child as Container);
        }
    };
    walk(target);
}

/** Duration scale: reduced motion shortens travel and disables flourish. */
export function dur(seconds: number): number {
    return REDUCED ? Math.min(seconds, 0.15) : seconds;
}

export function tweenPromise<T extends object>(target: T, vars: gsap.TweenVars): Promise<void> {
    return new Promise(
        (resolve) => {
            gsap.to(target, { ...vars, onComplete: () => { vars.onComplete?.(); resolve(); } });
        }
    );
}

export function delay(seconds: number): Promise<void> {
    return new Promise(
        (resolve) => { gsap.delayedCall(dur(seconds), resolve); }
    );
}

//---------------------------------------------------------------------------

// Attack slowdown: while an attack sequence runs, GSAP's global timeline and
// Pixi's shared ticker (which advances AnimatedSprite frames) both run at
// 1 / slowdown. The app ticker that renders the stage is a separate Ticker.

let attackSlowdown = 1;
let attackTimeActive = false;

function applyAttackTime(): void {
    const scale = attackTimeActive ? 1 / attackSlowdown : 1;
    gsap.globalTimeline.timeScale(scale);
    Ticker.shared.speed = scale;
}

/** 1 is normal speed; 2 makes attacks take twice as long. Values below 1 or invalid become 1. */
export function setAttackSlowdown(factor: number): void {
    attackSlowdown = Number.isFinite(factor) && factor >= 1 ? factor : 1;
    applyAttackTime();
}

export function getAttackSlowdown(): number {
    return attackSlowdown;
}

export function setAttackTimeActive(active: boolean): void {
    attackTimeActive = active;
    applyAttackTime();
}

//---------------------------------------------------------------------------

/** Screen shake (disabled under reduced motion). */
export function shake(container: Container, magnitude = 10, duration = 0.32): void {
    if (REDUCED) {
        return;
    }

    const st = container.position;
    const ox = st.x, oy = st.y;
    const tl = gsap.timeline();
    const steps = 6;

    for (let i = 0; i < steps; i++) {
        const m = magnitude * (1 - i / steps);
        tl.to(st, { x: ox + (Math.random() - 0.5) * 2 * m, y: oy + (Math.random() - 0.5) * 2 * m, duration: duration / steps, ease: 'none' });
    }

    tl.to(st, { x: ox, y: oy, duration: 0.06, ease: 'none' });
}
