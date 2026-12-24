// The chronicle: combat log panel toggled with L or the ≡ button.
import { Container, Text } from "pixi.js";
import { Panel, PANEL_INSET } from "../../../ui/Panel";
import { type GameAssets } from "../../../game/assets";
import { COLORS, FONT_BODY } from "../../../game/theme";

const PANEL_W = 620;
const PANEL_H = 400;
const TEXT_Y = 70;

export class CombatLog extends Container {
    private body: Text;
    private panel: Panel;
    visibleLog = false;

    constructor(assets: GameAssets) {
        super();
        this.panel = new Panel(assets, PANEL_W, PANEL_H, 'Chronicle (L)');
        this.panel.position.set(1585, 505);
        this.addChild(this.panel);
        this.body = new Text({
            text: '',
            style: {
                fontFamily: FONT_BODY, fontSize: 20, fill: COLORS.parchment,
                wordWrap: true, wordWrapWidth: PANEL_W - PANEL_INSET * 2, lineHeight: 27,
            },
        });
        this.body.position.set(PANEL_INSET, TEXT_Y);
        this.panel.body.addChild(this.body);
        this.visible = false;
    }

    toggle(): boolean {
        this.visibleLog = !this.visibleLog;
        this.visible = this.visibleLog;
        return this.visibleLog;
    }

    update(lines: string[]): void {
        // Long lines wrap, so drop the oldest until the rest fits the window.
        const tail = lines.slice(-10);
        this.body.text = tail.join('\n');
        while (tail.length > 1 && this.body.height > PANEL_H - TEXT_Y - PANEL_INSET + 8) {
            tail.shift();
            this.body.text = tail.join('\n');
        }
    }
}
