// Vertical pillar of holy light striking a target, with ground ring burst.
import { Container, Graphics, Sprite } from "pixi.js";
import gsap from "gsap";
import { REDUCED } from "../game/motion";
import { burst, glowTexture } from "./particles";

export function holyBeam(layer: Container, x: number, groundY: number, color = 0xffd98a, big = false): Promise<void> {
    if (REDUCED) {
        return Promise.resolve();
    }

    const beam = new Sprite(glowTexture());
    beam.anchor.set(0.5, 0);
    beam.tint = color;
    beam.blendMode = 'add';
    beam.position.set(x, groundY - (big ? 980 : 760));
    beam.width = big ? 300 : 170;
    beam.height = big ? 980 : 760;
    beam.alpha = 0;
    layer.addChild(beam);

    const ring = new Graphics();
    ring.ellipse(0, 0, 60, 18);
    ring.stroke({ color, width: 6, alpha: 0.95 });
    ring.position.set(x, groundY - 4);
    ring.blendMode = 'add';
    layer.addChild(ring);

    const tl = gsap.timeline();
    tl.to(beam, { alpha: 0.95, duration: 0.09, ease: 'power2.out' }, 0);
    tl.to(ring.scale, { x: big ? 3.6 : 2.6, y: big ? 3.6 : 2.6, duration: 0.5, ease: 'power2.out' }, 0);
    tl.to(ring, { alpha: 0, duration: 0.45, ease: 'power1.in' }, 0.08);
    tl.to(beam, { alpha: 0, duration: 0.38, ease: 'power1.in' }, 0.22);
    tl.call(() => { beam.destroy(); ring.destroy(); });
    void burst(layer, x, groundY - 90, { color, count: big ? 30 : 20, speed: 300, size: 34, upBias: 340 });

    return new Promise((resolve) => tl.eventCallback('onComplete', resolve));
}
