// Plate button with label; gold variant for the primary action of a panel.
import gsap from "gsap";
import { Container, Graphics, Sprite, Text, type DestroyOptions } from "pixi.js";
import { type GameAssets } from "../game/assets";
import { COLORS, FONT_BODY } from "../game/theme";
import { killDeep } from "../game/motion";

/** Scale of a button while it is held down. */
const PRESSED_SCALE = 0.96;

/**
 * Shrink the button while it is held and run the action on release. Acting on
 * pointerdown would often hide the button before the shrink is ever drawn.
 */
function addPressFeedback(button: Container, isEnabled: () => boolean, action: () => void): void {
    const release = () => {
        if (button.scale.x === 1) return;
        gsap.to(button.scale, { x: 1, y: 1, duration: 0.12, ease: 'power2.out', overwrite: true });
    };
    button.on('pointerdown', () => {
        if (!isEnabled()) return;
        gsap.killTweensOf(button.scale);
        button.scale.set(PRESSED_SCALE);
    });
    button.on('pointerup', release);
    button.on('pointerupoutside', release);
    button.on('pointerout', release);
    button.on('pointertap', () => { if (isEnabled()) action(); });
}

/** Hit area that keeps its full size while the button is shrunk, so edge clicks still register. */
function setButtonHitArea(button: Container, w: number, h: number): void {
    button.hitArea = {
        contains: (x: number, y: number) => Math.abs(x * button.scale.x) <= w / 2 && Math.abs(y * button.scale.y) <= h / 2,
    } as never;
}

export class Button extends Container {
    private labelText: Text;
    private plate: Sprite;
    private glow: Graphics;
    private goldBg: Graphics;
    private btnW = 320;
    private btnH = 74;
    onPress: (() => void) | null = null;
    private isGold = false;
    private isDisabled = false;

    constructor(assets: GameAssets, text: string, w = 320, h = 74, opts: { gold?: boolean; fontSize?: number; } = {}) {
        super();
        this.eventMode = 'static';
        this.cursor = 'pointer';
        this.isGold = !!opts.gold;
        const tex = assets.tex('button_plate');
        this.btnW = w;
        this.btnH = h;
        this.plate = new Sprite(tex);
        this.plate.anchor.set(0.5);
        this.plate.width = w * 1.35;
        this.plate.height = h * 2.1;
        this.addChild(this.plate);
        this.goldBg = new Graphics();
        this.addChild(this.goldBg);
        this.glow = new Graphics();
        this.addChild(this.glow);
        this.labelText = new Text({
            text,
            style: { fontFamily: FONT_BODY, fontSize: opts.fontSize ?? 30, fill: this.isGold ? 0x2a1a05 : COLORS.parchment, fontWeight: 'bold' },
        });
        this.labelText.anchor.set(0.5);
        this.addChild(this.labelText);
        setButtonHitArea(this, w, h);
        addPressFeedback(this, () => !this.isDisabled, () => this.onPress?.());
        this.on('pointerover', () => { if (!this.isDisabled) this.plate.tint = this.isGold ? 0xffe9a8 : 0xd8c9a8; });
        this.on('pointerout', () => { this.plate.tint = this.isGold ? 0xffd27a : 0xffffff; });
        this.setGold(this.isGold);
    }

    setWidth(w: number, h: number): void {
        this.btnW = w;
        this.btnH = h;
        this.plate.width = w * 1.35;
        this.plate.height = h * 2.1;
        this.drawGold();
        setButtonHitArea(this, w, h);
    }

    private drawGold(): void {
        const g = this.goldBg;
        g.clear();
        this.plate.visible = !this.isGold;
        g.visible = this.isGold;
        if (!this.isGold) return;
        const w = this.btnW, h = this.btnH;
        g.roundRect(-w / 2, -h / 2, w, h, 14);
        g.fill({ color: 0xd9a83f, alpha: 1 });
        g.roundRect(-w / 2 + 3, -h / 2 + 3, w - 6, h * 0.42, 10);
        g.fill({ color: 0xffe9a8, alpha: 0.55 });
        g.roundRect(-w / 2, -h / 2, w, h, 14);
        g.stroke({ color: 0x7a5410, width: 3 });
    }

    setText(t: string): void {
        this.labelText.text = t;
    }

    setGold(gold: boolean): void {
        this.isGold = gold;
        this.plate.tint = gold ? 0xffd27a : 0xffffff;
        this.labelText.style.fill = gold ? 0x2a1a05 : COLORS.parchment;
        this.drawGold();
    }

    setDisabled(disabled: boolean): void {
        this.isDisabled = disabled;
        this.alpha = disabled ? 0.45 : 1;
        this.cursor = disabled ? 'default' : 'pointer';
    }

    get disabled(): boolean {
        return this.isDisabled;
    }

    dispose(): void {
        killDeep(this);
    }

    override destroy(options?: DestroyOptions): void {
        gsap.killTweensOf(this.scale);
        super.destroy(options);
    }
}

/** Small square icon button (mute, chronicle). */
export class IconButton extends Container {
    private glyph: Text;
    onPress: (() => void) | null = null;

    constructor(label: string, size = 52) {
        super();
        this.eventMode = 'static';
        this.cursor = 'pointer';
        const bg = new Graphics();
        bg.roundRect(-size / 2, -size / 2, size, size, 10);
        bg.fill({ color: 0x1a140d, alpha: 0.82 });
        bg.stroke({ color: COLORS.gold, width: 2, alpha: 0.9 });
        this.addChild(bg);
        this.glyph = new Text({
            text: label,
            style: { fontFamily: FONT_BODY, fontSize: 26, fill: COLORS.parchment },
        });
        this.glyph.anchor.set(0.5);
        this.addChild(this.glyph);
        setButtonHitArea(this, size, size);
        addPressFeedback(this, () => true, () => this.onPress?.());
        this.on('pointerover', () => { bg.tint = 0xffe0a0; });
        this.on('pointerout', () => { bg.tint = 0xffffff; });
    }

    setLabel(t: string): void {
        this.glyph.text = t;
    }

    dispose(): void {
        killDeep(this);
    }

    override destroy(options?: DestroyOptions): void {
        gsap.killTweensOf(this.scale);
        super.destroy(options);
    }
}
