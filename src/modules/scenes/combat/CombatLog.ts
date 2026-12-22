// The chronicle: combat log panel toggled with L or the ≡ button.
import { Container, Text } from "pixi.js";
import { Panel } from "../../../ui/Panel";
import { type GameAssets } from "../../../game/assets";
import { COLORS, FONT_BODY } from "../../../game/theme";

export class CombatLog extends Container {
    private body: Text;
    private panel: Panel;
    visibleLog = false;

    constructor(assets: GameAssets) {
        super();
        this.panel = new Panel(assets, 620, 330, 'Chronicle (L)');
        this.panel.position.set(1585, 505);
        this.addChild(this.panel);
        this.body = new Text({
            text: '',
            style: {
                fontFamily: FONT_BODY, fontSize: 20, fill: COLORS.parchment,
                wordWrap: true, wordWrapWidth: 560, lineHeight: 27,
            },
        });
        this.body.position.set(58, 52);
        this.panel.body.addChild(this.body);
        this.visible = false;
    }

    toggle(): boolean {
        this.visibleLog = !this.visibleLog;
        this.visible = this.visibleLog;
        return this.visibleLog;
    }

    update(lines: string[]): void {
        const tail = lines.slice(-10);
        this.body.text = tail.join('\n');
    }
}
