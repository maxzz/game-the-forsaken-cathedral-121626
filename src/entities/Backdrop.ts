// Full-bleed scene backdrop (cover-fit to the design space) plus an
// optional transparent foreground frame for cave scenes. Subtle drift on the
// foreground sells depth; disabled under reduced motion.
import { Container, Graphics, Sprite } from "pixi.js";
import gsap from "gsap";
import { type GameAssets } from "../game/assets";
import { DESIGN_W, DESIGN_H } from "../game/theme";
import { REDUCED } from "../game/motion";

export class Backdrop extends Container {
    constructor(assets: GameAssets, texKey: string, opts: { foreground?: boolean; dim?: number; } = {}) {
        super();
        const tex = assets.tex(texKey);
        if (tex) {
            const s = new Sprite(tex);
            const scale = Math.max(DESIGN_W / tex.width, DESIGN_H / tex.height);
            s.scale.set(scale);
            s.position.set(DESIGN_W / 2, DESIGN_H / 2);
            s.anchor.set(0.5);
            this.addChild(s);
        }
        if (opts.dim) {
            const dimmer = new Graphics();
            dimmer.rect(0, 0, DESIGN_W, DESIGN_H);
            dimmer.fill({ color: 0x000000, alpha: opts.dim });
            this.addChild(dimmer);
        }
        if (opts.foreground) {
            const fgTex = assets.tex('foreground_frame');
            if (fgTex) {
                const fg = new Sprite(fgTex);
                const scale = Math.max(DESIGN_W / fgTex.width, DESIGN_H / fgTex.height) * 1.04;
                fg.scale.set(scale);
                fg.position.set(DESIGN_W / 2, DESIGN_H / 2);
                fg.anchor.set(0.5);
                this.addChild(fg);
                if (!REDUCED) {
                    gsap.to(fg.position, { x: DESIGN_W / 2 + 10, duration: 6, yoyo: true, repeat: -1, ease: 'sine.inOut' });
                }
            }
        }
    }
}
