// Dialogue banner: advanced by hand, skippable by the host, shown before results.
import { Container, Text } from "pixi.js";
import { Panel, PANEL_INSET } from "../../../ui/Panel";
import { Button } from "../../../ui/Button";
import { type GameAssets } from "../../../game/assets";
import { type DialogueLine } from "../../0-config";
import { COLORS, FONT_BODY } from "../../../game/theme";

const PANEL_W = 1420;
const PANEL_H = 220;
const LEFT = -PANEL_W / 2 + PANEL_INSET;
const BUTTON_Y = PANEL_H / 2 - PANEL_INSET - 24;

export class DialogueOverlay extends Container {
    private speaker: Text;
    private body: Text;
    private nextBtn: Button;
    private lines: DialogueLine[] = [];
    private index = 0;
    private onDone: (() => void) | null = null;
    private doneFired = false;

    constructor(assets: GameAssets) {
        super();
        const panel = new Panel(assets, PANEL_W, PANEL_H, '');
        panel.position.set(960, 1068 - PANEL_H / 2);
        this.addChild(panel);
        this.speaker = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 27, fill: COLORS.goldBright, fontWeight: 'bold' },
        });
        this.speaker.position.set(LEFT, -PANEL_H / 2 + 30);
        panel.addChild(this.speaker);
        this.body = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 29, fill: COLORS.parchment, wordWrap: true, wordWrapWidth: PANEL_W - PANEL_INSET * 2, lineHeight: 38 },
        });
        this.body.position.set(LEFT, -PANEL_H / 2 + 68);
        panel.addChild(this.body);
        this.nextBtn = new Button(assets, 'Next ▸', 200, 58, { gold: true, fontSize: 26 });
        this.nextBtn.position.set(-LEFT - 100, BUTTON_Y);
        this.nextBtn.onPress = () => this.advance();
        panel.addChild(this.nextBtn);
        const skip = new Button(assets, 'Skip (host)', 190, 58, { fontSize: 24 });
        skip.position.set(-LEFT - 325, BUTTON_Y);
        skip.onPress = () => this.finish();
        panel.addChild(skip);
        this.visible = false;
    }

    show(lines: DialogueLine[], onDone: () => void): void {
        this.lines = lines;
        this.index = 0;
        this.onDone = onDone;
        this.doneFired = false;
        this.visible = true;
        this.applyLine();
    }

    private applyLine(): void {
        const line = this.lines[this.index];
        if (!line) {
            this.finish();
            return;
        }
        this.speaker.text = line.who;
        this.body.text = line.text;
        this.nextBtn.setText(this.index >= this.lines.length - 1 ? 'Begin ▸' : 'Next ▸');
    }

    advance(): void {
        this.index += 1;
        if (this.index >= this.lines.length) {
            this.finish();
        }
        else {
            this.applyLine();
        }
    }

    finish(): void {
        if (this.doneFired) {
            return;
        }
        this.doneFired = true;
        this.visible = false;
        const cb = this.onDone;
        this.onDone = null;
        cb?.();
    }

    get primaryAction(): () => void {
        return () => this.advance();
    }
}
