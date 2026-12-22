// Shared glow-sprite particle bursts.
import { Container, Sprite, Texture } from "pixi.js";
import gsap from "gsap";
import { REDUCED } from "../game/motion";

let glowTex: Texture | null = null;

export function glowTexture(): Texture {
    if (glowTex) {
        return glowTex;
    }

    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.65)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    glowTex = Texture.from(c);
    
    return glowTex;
}

export interface BurstOpts {
    color: number;
    count?: number;
    speed?: number;
    size?: number;
    life?: number;
    dirX?: number; // bias direction (1 = right, -1 = left)
    upBias?: number;
    gravity?: number;
}

export function burst(layer: Container, x: number, y: number, opts: BurstOpts): Promise<void> {
    if (REDUCED) {
        return Promise.resolve();
    }
    const count = opts.count ?? 16;
    const speed = opts.speed ?? 260;
    const life = opts.life ?? 0.55;
    const parts: Sprite[] = [];

    for (let i = 0; i < count; i++) {
        const s = new Sprite(glowTexture());
        const sz = (opts.size ?? 26) * (0.6 + Math.random() * 0.9);
        s.anchor.set(0.5);
        s.width = sz; s.height = sz;
        s.tint = opts.color;
        s.position.set(x, y);
        s.blendMode = 'add';
        layer.addChild(s);
        parts.push(s);

        const ang = Math.random() * Math.PI * 2;
        const sp = speed * (0.3 + Math.random() * 0.9);
        const vx = Math.cos(ang) * sp + (opts.dirX ?? 0) * speed * 0.45;
        const vy = Math.sin(ang) * sp - (opts.upBias ?? speed * 0.25);
        const el = { t: 0 };

        gsap.to(el, {
            t: 1,
            duration: life * (0.7 + Math.random() * 0.6),
            ease: 'power1.out',
            onUpdate: () => {
                s.position.x += vx * 0.016;
                s.position.y += vy * 0.016 + (opts.gravity ?? 320) * 0.016 * el.t;
                s.alpha = 1 - el.t;
                const sc = 1 - el.t * 0.6;
                s.scale.set(sc);
            },
            onComplete: () => s.destroy(),
        });
    }
    return new Promise((resolve) => gsap.delayedCall(life * 1.35, resolve));
}

export function flashSprite(layer: Container, x: number, y: number, color: number, size: number, life = 0.3): Promise<void> {
    if (REDUCED) {
        return Promise.resolve();
    }

    const s = new Sprite(glowTexture());
    s.anchor.set(0.5);
    s.tint = color;
    s.blendMode = 'add';
    s.position.set(x, y);
    s.width = size * 0.25; s.height = size * 0.25;
    s.alpha = 0.95;
    layer.addChild(s);
    
    return new Promise((resolve) => {
        gsap.to(s, {
            width: size, height: size, alpha: 0,
            duration: life, ease: 'power2.out',
            onComplete: () => { s.destroy(); resolve(); },
        });
    });
}
