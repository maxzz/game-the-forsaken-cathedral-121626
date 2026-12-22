// Rising motes of mending light around a healed ally.
import { Container, Sprite } from 'pixi.js';
import gsap from 'gsap';
import { REDUCED } from '../game/motion';
import { flashSprite, glowTexture } from './particles';

export function healMotes(layer: Container, x: number, groundY: number, color = 0x9fe88f): Promise<void> {
    if (REDUCED) {
        return flashSprite(layer, x, groundY - 140, color, 160, 0.25);
    }

    void flashSprite(layer, x, groundY - 150, color, 220, 0.4);

    const motes: Sprite[] = [];
    for (let i = 0; i < 18; i++) {
        const s = new Sprite(glowTexture());
        s.anchor.set(0.5);
        s.tint = color;
        s.blendMode = 'add';
        const sz = 16 + Math.random() * 22;
        s.width = sz; s.height = sz;
        const startX = x + (Math.random() - 0.5) * 170;
        const startY = groundY - 20 - Math.random() * 240;
        s.position.set(startX, startY);
        s.alpha = 0;
        layer.addChild(s);
        motes.push(s);
        const rise = 90 + Math.random() * 150;
        const sway = (Math.random() - 0.5) * 70;
        const tl = gsap.timeline({ delay: Math.random() * 0.25 });
        tl.to(s, { alpha: 0.95, duration: 0.25 }, 0);
        tl.to(s.position, { x: startX + sway, y: startY - rise, duration: 0.95, ease: 'power1.out' }, 0);
        tl.to(s, { alpha: 0, duration: 0.4 }, 0.55);
        tl.call(() => s.destroy());
    }
    
    void motes;
    return new Promise((resolve) => gsap.delayedCall(1.15, resolve));
}
