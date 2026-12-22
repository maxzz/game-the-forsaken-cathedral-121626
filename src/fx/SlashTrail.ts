// Weapon swing trail: a bright crescent ribbon swept across the impact
// point, additive-blended so the swing reads as speed.
import { Container, Graphics } from 'pixi.js';
import gsap from 'gsap';
import { REDUCED } from '../game/motion';

function crescent(radius: number, width: number, sweep: number): Graphics {
    const g = new Graphics();
    const inner = radius - width;
    const steps = 22;
    const pts: [number, number][] = [];

    for (let i = 0; i <= steps; i++) {
        const a = -sweep / 2 + (sweep * i) / steps;
        pts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
    }

    for (let i = steps; i >= 0; i--) {
        const a = -sweep / 2 + (sweep * i) / steps;
        pts.push([Math.cos(a) * inner, Math.sin(a) * inner]);
    }

    g.poly(pts.flat());
    g.fill({ color: 0xffffff, alpha: 0.9 });
    return g;
}

export function slashTrail(
    layer: Container,
    x: number,
    y: number,
    opts: { dir: 1 | -1; color: number; size?: number; double?: boolean; } = { dir: 1, color: 0xbfe6ff },
): Promise<void> {
    if (REDUCED) {
        return Promise.resolve();
    }

    const size = opts.size ?? 150;
    const make = (delay: number, rot0: number, color: number) => {
        const g = crescent(size, size * 0.34, 2.1);
        g.tint = color;
        g.blendMode = 'add';
        g.position.set(x, y);
        g.rotation = rot0 + (opts.dir === 1 ? -0.5 : Math.PI + 0.5);
        g.alpha = 0;
        g.scale.set(0.55);
        layer.addChild(g);
        const tl = gsap.timeline({ delay });
        tl.to(g, { alpha: 0.95, duration: 0.07, ease: 'power1.out' }, 0);
        tl.to(g.scale, { x: 1.25, y: 1.25, duration: 0.3, ease: 'power2.out' }, 0);
        tl.to(g, { rotation: g.rotation + opts.dir * 0.85, duration: 0.3, ease: 'power2.out' }, 0);
        tl.to(g, { alpha: 0, duration: 0.22, ease: 'power1.in' }, 0.14);
        tl.call(() => g.destroy());
        return 0.36 + delay;
    };

    const d1 = make(0, -0.35, opts.color);
    if (opts.double) {
        make(0.11, 0.3, opts.color);
    }
    
    return new Promise((resolve) => gsap.delayedCall(Math.max(d1, opts.double ? 0.47 : 0.36), resolve));
}
