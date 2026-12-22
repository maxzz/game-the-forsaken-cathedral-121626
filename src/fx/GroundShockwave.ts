// Expanding ground rings + rock dust when a boss slam lands.
import { Container, Graphics } from 'pixi.js';
import gsap from 'gsap';
import { REDUCED } from '../game/motion';
import { burst } from './particles';

export function groundShockwave(layer: Container, x: number, groundY: number, color = 0xd8b083): Promise<void> {
    if (REDUCED) {
        return Promise.resolve();
    }
    
    void burst(layer, x, groundY - 12, { color, count: 26, speed: 300, size: 40, upBias: 120, gravity: 520, life: 0.7 });

    const rings: Graphics[] = [];
    for (let i = 0; i < 3; i++) {
        const r = new Graphics();
        r.ellipse(0, 0, 70, 22);
        r.stroke({ color, width: 6 - i, alpha: 0.95 - i * 0.22 });
        r.position.set(x, groundY - 6);
        r.blendMode = 'add';
        layer.addChild(r);
        rings.push(r);
        gsap.to(r.scale, { x: 3.4 + i * 0.7, y: 3.4 + i * 0.7, duration: 0.55 + i * 0.09, delay: i * 0.07, ease: 'power2.out' });
        gsap.to(r, { alpha: 0, duration: 0.5 + i * 0.09, delay: i * 0.07, ease: 'power1.in', onComplete: () => r.destroy() });
    }
    
    return new Promise((resolve) => gsap.delayedCall(0.85, resolve));
}
