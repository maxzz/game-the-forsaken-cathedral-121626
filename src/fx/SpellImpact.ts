// Spell bolt streak + nova burst. The bolt flies from caster to target and
// detonates exactly on arrival (point-blank casts make a very short flight).
import { Container, Graphics, Sprite } from "pixi.js";
import gsap from "gsap";
import { REDUCED } from "../game/motion";
import { burst, flashSprite, glowTexture } from "./particles";

export function spellImpact(layer: Container, fromX: number, fromY: number, toX: number, toY: number, color = 0x6fd3ff): Promise<void> {
    if (REDUCED) {
        return flashSprite(layer, toX, toY, color, 130, 0.18);
    }

    const bolt = new Sprite(glowTexture());
    bolt.anchor.set(0.5);
    bolt.tint = color;
    bolt.blendMode = 'add';
    bolt.width = 90; bolt.height = 44;
    bolt.position.set(fromX, fromY);
    bolt.rotation = Math.atan2(toY - fromY, toX - fromX);
    layer.addChild(bolt);

    const dist = Math.hypot(toX - fromX, toY - fromY);
    const travel = Math.max(0.09, Math.min(0.3, dist / 1600));
    
    return new Promise((resolve) => {
        gsap.to(bolt.position, {
            x: toX, y: toY, duration: travel, ease: 'power2.in',
            onComplete: () => {
                bolt.destroy();
                void burst(layer, toX, toY, { color, count: 24, speed: 340, size: 34 });
                void flashSprite(layer, toX, toY, color, 240, 0.34);
                // Expanding nova ring
                const ring = new Graphics();
                ring.circle(0, 0, 46);
                ring.stroke({ color, width: 7, alpha: 0.95 });
                ring.position.set(toX, toY);
                ring.blendMode = 'add';
                layer.addChild(ring);
                gsap.to(ring.scale, { x: 3.4, y: 3.4, duration: 0.42, ease: 'power2.out' });
                gsap.to(ring, { alpha: 0, duration: 0.42, ease: 'power1.in', onComplete: () => ring.destroy() });
                resolve();
            },
        });
    });
}
