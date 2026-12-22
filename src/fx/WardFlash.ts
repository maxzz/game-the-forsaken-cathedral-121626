// Hexagonal ward flash when a guard raises a shield of light.
import { Container, Graphics } from 'pixi.js';
import gsap from 'gsap';
import { REDUCED } from '../game/motion';
import { burst, flashSprite } from './particles';

export function wardFlash(layer: Container, x: number, y: number, radius = 120, color = 0x9fd8ff): Promise<void> {
    if (REDUCED) {
        return Promise.resolve();
    }

    const hex = new Graphics();
    
    for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + Math.PI / 6;
        const px = Math.cos(a) * radius, py = Math.sin(a) * radius * 1.15;
        if (i === 0) {
            hex.moveTo(px, py);
        } else {
            hex.lineTo(px, py);
        }
    }

    hex.closePath();
    hex.stroke({ color, width: 5, alpha: 0.95 });
    hex.position.set(x, y);
    hex.blendMode = 'add';
    layer.addChild(hex);
    void flashSprite(layer, x, y, color, radius * 1.5, 0.32);
    void burst(layer, x, y, { color, count: 12, speed: 190, size: 24, gravity: 60 });
    gsap.fromTo(hex.scale, { x: 0.7, y: 0.7 }, { x: 1.12, y: 1.12, duration: 0.4, ease: 'power2.out' });

    return new Promise((resolve) => {
        gsap.to(hex, {
            alpha: 0, duration: 0.5, delay: 0.12, ease: 'power1.in',
            onComplete: () => { hex.destroy(); resolve(); },
        });
    });
}
