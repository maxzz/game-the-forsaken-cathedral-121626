// Framed dark panel: a nine-slice border (stone or slim gold) over a dark fill.
// w x h is the outer size, border included. Keep content PANEL_INSET away from
// the edges to clear the border and its corner brackets.
import { Container, Graphics, Text } from "pixi.js";
import { type GameAssets } from "../game/assets";
import { COLORS, FONT_BODY } from "../game/theme";
import { killDeep } from "../game/motion";
import { WindowFrame, type FrameStyle } from "./WindowFrame";

/** Distance from the panel's outer edge to its content (design px). */
export const PANEL_INSET = 40;

export class Panel extends Container {
    /** Content holder; its origin is the panel's top-left corner. */
    readonly body = new Container();
    private frame: WindowFrame;
    private fill: Graphics;
    private titleText: Text;
    w: number;
    h: number;

    constructor(assets: GameAssets, w: number, h: number, title?: string, frameStyle: FrameStyle = 'stone') {
        super();
        this.w = w;
        this.h = h;
        this.fill = new Graphics();
        this.frame = new WindowFrame(assets, w, h, frameStyle);
        this.titleText = new Text({
            text: title ?? '',
            style: { fontFamily: FONT_BODY, fontSize: 26, fill: COLORS.goldBright, fontWeight: 'bold' },
        });
        this.addChild(this.fill, this.frame, this.body, this.titleText);
        this.resize(w, h);
    }

    setTitle(t: string): void {
        this.titleText.text = t;
    }

    resize(w: number, h: number): void {
        this.w = w;
        this.h = h;
        // The fill ends under the border.
        const inset = this.frame.fillInset;
        this.fill.clear();
        this.fill.rect(-w / 2 + inset, -h / 2 + inset, w - inset * 2, h - inset * 2);
        this.fill.fill({ color: 0x120d08, alpha: 0.78 });
        this.frame.resize(w, h);
        this.titleText.position.set(-w / 2 + PANEL_INSET, -h / 2 + 30);
        this.body.position.set(-w / 2, -h / 2);
    }

    dispose(): void {
        killDeep(this);
    }
}
