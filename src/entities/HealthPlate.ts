// Name + HP bar + block pips floating over a fighter.
import { Container, Graphics, Text } from "pixi.js";
import { COLORS, FONT_BODY } from "../game/theme";
import { fitText } from "../ui/fit-text";

/** Draw a hero or boss health bar with its top-left corner at the origin. */
export function drawHealthBar(g: Graphics, w: number, hp: number, maxHp: number): void {
    const frac = maxHp > 0 ? Math.max(0, hp / maxHp) : 0;
    g.roundRect(0, 0, w, 17, 8);
    g.fill({ color: 0x0d0a07, alpha: 0.82 });
    g.stroke({ color: COLORS.gold, width: 1.5, alpha: 0.8 });
    if (frac > 0) {
        const col = frac > 0.5 ? 0x7dd87d : frac > 0.25 ? 0xe8b13f : 0xe5484d;
        g.roundRect(2, 2, (w - 4) * frac, 13, 6);
        g.fill({ color: col, alpha: 0.95 });
    }
}

export class HealthPlate extends Container {
    private nameText: Text;
    private bar: Graphics;
    private blockText: Text;
    private w: number;

    constructor(name: string, w = 250, big = false) {
        super();
        this.w = w;
        this.nameText = new Text({
            text: name,
            style: {
                fontFamily: FONT_BODY,
                fontSize: big ? 34 : 27,
                fill: COLORS.parchment,
                fontWeight: 'bold',
                stroke: { color: 0x000000, width: 5, alpha: 0.7 },
            },
        });
        // Heroes stand side by side: a long name must not run into the next one.
        fitText(this.nameText, w);
        this.nameText.anchor.set(0.5, 1);
        this.nameText.position.set(0, -26);
        this.addChild(this.nameText);
        this.bar = new Graphics();
        this.bar.position.set(-w / 2, 0);
        this.addChild(this.bar);
        this.blockText = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 22, fill: 0x9fd8ff, fontWeight: 'bold', stroke: { color: 0x000000, width: 4, alpha: 0.7 } },
        });
        this.blockText.anchor.set(0.5, 0);
        this.blockText.position.set(0, 24);
        this.addChild(this.blockText);
    }

    update(hp: number, maxHp: number, block: number, alive: boolean): void {
        this.bar.clear();
        drawHealthBar(this.bar, this.w, hp, maxHp);
        this.blockText.text = alive && block > 0 ? `Block ${block}` : '';
        this.alpha = alive ? 1 : 0.55;
    }
}
