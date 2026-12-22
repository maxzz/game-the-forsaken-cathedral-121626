// Walk transition: heroes stride across the next scene's backdrop into
// their formation slots, then the destination scene takes over.
import { Container, Graphics } from "pixi.js";
import gsap from "gsap";
import { Scene } from "./1-0-scene";
import { Backdrop } from "../../entities/Backdrop";
import { Pools } from "../../entities/Pools";
import { createHero } from "../../entities/1-0-factory";
import { REDUCED, killDeep } from "../../game/motion";
import { type ClassId } from "../0-config";

export interface TransitionOpts {
    backdropKey: string;
    foreground: boolean;
    pools?: { x: number; y: number; w: number; }[];
    poolColor?: number;
    groundY: number;
    heroes: { id: string; classId: ClassId; }[];
    mode: 'combat' | 'finale';
    onDone: () => void;
}

export class TransitionScene extends Scene {
    constructor(ctx: import('./1-0-scene').SceneCtx, private opts: TransitionOpts) {
        super(ctx);
    }

    override enter(): void {
        const { assets } = this.ctx;
        this.addChild(new Backdrop(assets, this.opts.backdropKey, { foreground: this.opts.foreground }));
        if (this.opts.pools?.length) {
            this.addChild(new Pools(this.opts.pools, this.opts.poolColor ?? 0x2fd8c8));
        }
        const fade = new Graphics();
        fade.rect(0, 0, 1920, 1080);
        fade.fill({ color: 0x000000, alpha: 1 });
        const fadeBox = new Container();
        fadeBox.addChild(fade);
        fadeBox.zIndex = 50;
        this.addChild(fadeBox);
        gsap.to(fade, { alpha: 0, duration: REDUCED ? 0.1 : 0.5, ease: 'power1.out' });

        const heroes = this.opts.heroes;
        const slots = this.targetSlots();
        heroes.forEach(
            (h, i) => {
                const f = createHero(assets, h.classId);
                f.position.set(-160 - i * 60, this.opts.groundY);
                f.playWalk();
                this.addChild(f);
                const slot = slots[i];
                const travel = REDUCED ? 0.15 : 1.7 + i * 0.12;
                gsap.to(f.position, { x: slot.x, duration: travel, delay: i * 0.16, ease: 'power1.inOut' });
                gsap.delayedCall(travel + i * 0.16 + 0.05, () => {
                    f.playIdle();
                    if (i === heroes.length - 1) {
                        gsap.delayedCall(REDUCED ? 0.05 : 0.45, () => this.opts.onDone());
                    }
                });
            }
        );
        if (!heroes.length) {
            gsap.delayedCall(0.3, () => this.opts.onDone());
        }
    }

    private targetSlots(): { x: number; y: number; }[] {
        const n = this.opts.heroes.length;
        if (this.opts.mode === 'finale') {
            const cx = 960;
            return this.opts.heroes.map((_, i) => ({ x: cx + (i - (n - 1) / 2) * 190, y: this.opts.groundY }));
        }
        const startX = 400 - (n - 1) * 90;
        return this.opts.heroes.map((_, i) => ({ x: startX + i * 180, y: this.opts.groundY }));
    }

    override exit(): void {
        killDeep(this);
        this.destroy({ children: true });
    }
}
