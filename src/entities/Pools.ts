// Animated water pools on the cave floors: baked pools in the backdrop get
// living ripple rings and drifting glints on top.
import { Container, Graphics, Sprite } from 'pixi.js';
import gsap from 'gsap';
import { glowTexture } from '../fx/particles';
import { REDUCED, killDeep } from '../game/motion';

export interface PoolAnchor { x: number; y: number; w: number; }

export class Pools extends Container {
    constructor(anchors: PoolAnchor[], color = 0x2fd8c8) {
        super();
        for (const a of anchors) {
            const pool = new Container();
            pool.position.set(a.x, a.y);
            this.addChild(pool);
            // Soft water sheen
            const sheen = new Graphics();
            sheen.ellipse(0, 0, a.w / 2, a.w * 0.055);
            sheen.fill({ color, alpha: 0.13 });
            pool.addChild(sheen);
            // Ripple rings
            for (let i = 0; i < 3; i++) {
                const ring = new Graphics();
                ring.ellipse(0, 0, a.w * 0.16, a.w * 0.028);
                ring.stroke({ color: 0xbdf5ec, width: 2.5, alpha: 0.7 });
                ring.position.set((Math.random() - 0.5) * a.w * 0.6, (Math.random() - 0.5) * 10);
                pool.addChild(ring);
                if (!REDUCED) {
                    gsap.fromTo(ring.scale, { x: 0.4, y: 0.4 }, {
                        x: 2.6, y: 2.6,
                        duration: 2.4 + i * 0.7,
                        repeat: -1,
                        delay: i * 0.8,
                        ease: 'sine.out',
                        onRepeat: () => { ring.alpha = 0.7; },
                    });
                    gsap.to(ring, { alpha: 0, duration: 2.4 + i * 0.7, repeat: -1, delay: i * 0.8, ease: 'sine.in' });
                }
            }
            // Drifting glints
            for (let i = 0; i < 5; i++) {
                const glint = new Sprite(glowTexture());
                glint.anchor.set(0.5);
                glint.tint = color;
                glint.blendMode = 'add';
                glint.width = 42 + Math.random() * 50;
                glint.height = 10 + Math.random() * 12;
                glint.position.set((Math.random() - 0.5) * a.w * 0.8, (Math.random() - 0.5) * 14);
                glint.alpha = 0.25 + Math.random() * 0.4;
                pool.addChild(glint);
                if (!REDUCED) {
                    gsap.to(glint.position, {
                        x: glint.position.x + (Math.random() - 0.5) * 160,
                        duration: 3 + Math.random() * 3,
                        yoyo: true,
                        repeat: -1,
                        ease: 'sine.inOut',
                    });
                    gsap.to(glint, { alpha: 0.08, duration: 1.6 + i * 0.3, yoyo: true, repeat: -1, ease: 'sine.inOut' });
                }
            }
        }
    }

    dispose(): void {
        killDeep(this);
    }
}
