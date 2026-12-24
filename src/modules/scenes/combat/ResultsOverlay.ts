// Encounter results banner shown after the last blow, before moving on.
import { Container, Text } from "pixi.js";
import gsap from "gsap";
import { Panel, PANEL_INSET } from "../../../ui/Panel";
import { Button } from "../../../ui/Button";
import { type GameAssets } from "../../../game/assets";
import { COLORS, FONT_BODY, FONT_TITLE } from "../../../game/theme";

const PANEL_W = 980;
const BUTTON_H = 76;
const GAP = 26;

export class ResultsOverlay extends Container {
    private panel: Panel;
    private title: Text;
    private message: Text;
    private btn: Button;
    private onContinue: (() => void) | null = null;

    constructor(assets: GameAssets) {
        super();
        const panel = this.panel = new Panel(assets, PANEL_W, 410, '');
        panel.position.set(960, 500);
        this.addChild(panel);
        this.title = new Text({
            text: '',
            style: { fontFamily: FONT_TITLE, fontSize: 76, fill: COLORS.goldBright, fontWeight: 'bold', stroke: { color: 0x000000, width: 7, alpha: 0.5 } },
        });
        this.title.anchor.set(0.5);
        panel.addChild(this.title);
        this.message = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 30, fill: COLORS.parchment, align: 'center', wordWrap: true, wordWrapWidth: 860, lineHeight: 40 },
        });
        this.message.anchor.set(0.5, 0);
        panel.addChild(this.message);
        this.btn = new Button(assets, 'Continue', 420, BUTTON_H, { gold: true, fontSize: 30 });
        this.btn.onPress = () => {
            const cb = this.onContinue;
            this.hide();
            cb?.();
        };
        panel.addChild(this.btn);
        this.visible = false;
    }

    show(victory: boolean, message: string, buttonLabel: string, onContinue: () => void): void {
        this.title.text = victory ? 'VICTORY' : 'DEFEAT';
        this.title.style.fill = victory ? COLORS.goldBright : 0xe5484d;
        this.message.text = message;
        this.btn.setText(buttonLabel);
        this.layout();
        this.onContinue = onContinue;
        this.visible = true;
        this.alpha = 0;
        this.scale.set(0.92);
        gsap.to(this, { alpha: 1, duration: 0.3 });
        gsap.to(this.scale, { x: 1, y: 1, duration: 0.45, ease: 'back.out(1.6)' });
    }

    /** Stack title, message and button, and fit the window around them. */
    private layout(): void {
        const titleH = this.title.height;
        const messageH = this.message.height;
        const h = Math.ceil(PANEL_INSET * 2 + titleH + GAP / 2 + messageH + GAP + BUTTON_H);
        this.panel.resize(PANEL_W, h);
        let y = -h / 2 + PANEL_INSET;
        this.title.position.set(0, y + titleH / 2);
        y += titleH + GAP / 2;
        this.message.position.set(0, y);
        y += messageH + GAP;
        this.btn.position.set(0, y + BUTTON_H / 2);
    }

    hide(): void {
        this.visible = false;
        this.onContinue = null;
        gsap.killTweensOf(this);
        gsap.killTweensOf(this.scale);
    }

    get primaryAction(): () => void {
        return () => this.btn.onPress?.();
        // note: Button.onPress is the handler; invoke through stored callback instead below
    }

    pressPrimary(): void {
        this.btn.onPress?.();
    }
}
