// Small transient message at the top-center of the stage.
import { Container, Graphics, Text } from 'pixi.js';
import gsap from 'gsap';
import { COLORS, FONT_BODY } from '../game/theme';
import { killDeep } from '../game/motion';

export class Toast extends Container {
    private text: Text;
    private bg: Graphics;
    private tween: gsap.core.Tween | null = null;

    constructor() {
        super();
        this.bg = new Graphics();
        this.addChild(this.bg);
        this.text = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 28, fill: COLORS.parchment },
        });
        this.text.anchor.set(0.5);
        this.addChild(this.text);
        this.alpha = 0;
        this.position.set(960, 92);
    }

    show(message: string): void {
        this.text.text = message;
        const w = Math.min(1500, Math.max(320, this.text.width + 72));
        const g = this.bg;
        g.clear();
        g.roundRect(-w / 2, -34, w, 68, 34);
        g.fill({ color: 0x14100c, alpha: 0.9 });
        g.stroke({ color: COLORS.gold, width: 2, alpha: 0.9 });
        this.tween?.kill();
        gsap.killTweensOf(this);
        this.alpha = 0;
        this.tween = gsap.timeline()
            .to(this, { alpha: 1, duration: 0.18 })
            .to(this, { alpha: 0, duration: 0.4, delay: 2.1 }) as unknown as gsap.core.Tween;
    }

    dispose(): void {
        this.tween?.kill();
        killDeep(this);
    }
}
