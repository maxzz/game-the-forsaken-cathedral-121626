// Encounter results banner shown after the last blow, before moving on.
import { Container, Text } from "pixi.js";
import gsap from "gsap";
import { Panel } from "../../../ui/Panel";
import { Button } from "../../../ui/Button";
import { type GameAssets } from "../../../game/assets";
import { COLORS, FONT_BODY, FONT_TITLE } from "../../../game/theme";

export class ResultsOverlay extends Container {
    private title: Text;
    private message: Text;
    private btn: Button;
    private onContinue: (() => void) | null = null;

    constructor(assets: GameAssets) {
        super();
        const panel = new Panel(assets, 980, 380, '');
        panel.position.set(960, 500);
        this.addChild(panel);
        this.title = new Text({
            text: '',
            style: { fontFamily: FONT_TITLE, fontSize: 76, fill: COLORS.goldBright, fontWeight: 'bold', stroke: { color: 0x000000, width: 7, alpha: 0.5 } },
        });
        this.title.anchor.set(0.5);
        this.title.position.set(0, -120);
        panel.addChild(this.title);
        this.message = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 30, fill: COLORS.parchment, align: 'center', wordWrap: true, wordWrapWidth: 860, lineHeight: 40 },
        });
        this.message.anchor.set(0.5, 0);
        this.message.position.set(0, -40);
        panel.addChild(this.message);
        this.btn = new Button(assets, 'Continue', 420, 76, { gold: true, fontSize: 30 });
        this.btn.position.set(0, 128);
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
        this.onContinue = onContinue;
        this.visible = true;
        this.alpha = 0;
        this.scale.set(0.92);
        gsap.to(this, { alpha: 1, duration: 0.3 });
        gsap.to(this.scale, { x: 1, y: 1, duration: 0.45, ease: 'back.out(1.6)' });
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
