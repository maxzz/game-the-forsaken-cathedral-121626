// Rising damage/heal numbers.
import { Text } from 'pixi.js';
import gsap from 'gsap';
import { FONT_BODY } from '../game/theme';
import { REDUCED } from '../game/motion';

export function floatText(
    parent: { addChild: (c: Text) => void; },
    text: string,
    x: number,
    y: number,
    color: number,
    size = 44,
): void {
    const t = new Text({
        text,
        style: {
            fontFamily: FONT_BODY, fontSize: size, fill: color, fontWeight: 'bold',
            stroke: { color: 0x000000, width: 6, alpha: 0.65 },
        },
    });
    t.anchor.set(0.5);
    t.position.set(x + (Math.random() - 0.5) * 40, y);
    parent.addChild(t);
    const rise = REDUCED ? 24 : 110;
    gsap.to(t.position, { y: y - rise, duration: REDUCED ? 0.5 : 1.05, ease: 'power1.out' });
    gsap.to(t, {
        alpha: 0,
        delay: REDUCED ? 0.35 : 0.65,
        duration: REDUCED ? 0.2 : 0.45,
        ease: 'power1.in',
        onComplete: () => t.destroy(),
    });
    gsap.fromTo(t.scale, { x: 1.35, y: 1.35 }, { x: 1, y: 1, duration: 0.18, ease: 'back.out(2)' });
}
