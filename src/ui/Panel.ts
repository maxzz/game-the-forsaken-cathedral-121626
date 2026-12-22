// Framed dark panel: generated stone-and-gold frame over a dark fill.
import { Container, Graphics, Sprite, Text } from "pixi.js";
import { type GameAssets } from "../game/assets";
import { COLORS, FONT_BODY } from "../game/theme";
import { killDeep } from "../game/motion";

export class Panel extends Container {
    readonly body = new Container();
    private frame: Sprite;
    private fill: Graphics;
    private titleText: Text;
    w: number;
    h: number;

    constructor(assets: GameAssets, w: number, h: number, title?: string) {
        super();
        this.w = w;
        this.h = h;
        this.fill = new Graphics();
        this.redrawFill();
        this.addChild(this.fill);
        this.addChild(this.body);
        const tex = assets.tex('panel_frame');
        this.frame = new Sprite(tex);
        // The generated frame is a full panel background (dark centre + ornate
        // border); stretch it to the panel size with a slight overshoot.
        this.frame.anchor.set(0.5, 0.5);
        this.frame.width = w * 1.05;
        this.frame.height = h * 1.08;
        this.frame.position.set(0, 0);
        this.addChild(this.frame);
        this.titleText = new Text({
            text: title ?? '',
            style: { fontFamily: FONT_BODY, fontSize: 26, fill: COLORS.goldBright, fontWeight: 'bold' },
        });
        this.titleText.position.set(-w / 2 + 22, -h / 2 + 14);
        this.addChild(this.titleText);
        this.body.position.set(-w / 2, -h / 2);
    }

    private redrawFill(): void {
        const g = this.fill;
        g.clear();
        g.roundRect(-this.w / 2, -this.h / 2, this.w, this.h, 14);
        g.fill({ color: 0x120d08, alpha: 0.78 });
        g.stroke({ color: COLORS.gold, width: 1.5, alpha: 0.35 });
    }

    setTitle(t: string): void {
        this.titleText.text = t;
    }

    resize(w: number, h: number): void {
        this.w = w;
        this.h = h;
        this.sliceChildrenLayout();
        this.redrawFill();
        this.frame.width = w * 1.05;
        this.frame.height = h * 1.08;
        this.titleText.position.set(-w / 2 + 22, -h / 2 + 14);
        this.body.position.set(-w / 2, -h / 2);
    }

    private sliceChildrenLayout(): void {
        // Body children use body-local coords from top-left; nothing to recompute.
    }

    dispose(): void {
        killDeep(this);
    }
}
