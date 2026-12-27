// One hero action: subtle border, title, illustration, range groups (the group
// the queued or previewed die lands in is highlighted), and a question-mark
// tooltip with the description. A queued die sits in the illustration's top-left corner.
import { Container, Graphics, Sprite, Text, type FederatedPointerEvent } from "pixi.js";
import { type GameAssets } from "../game/assets";
import {
    abilityDefs, type Abilities, type AbilityTable, type HeroAction,
} from "./8-actions-definitions";
import { rangeIndexFor, rangesOf } from "../modules/8-effects";
import { isActionArtVisible } from "../game/action-art";
import { COLORS, FONT_BODY } from "../game/theme";
import { makeDieFace } from "../ui/DieFace";
import { fitText } from "../ui/fit-text";
import { killDeep } from "../game/motion";

export const ACTION_W = 216;
export const ACTION_H = 472;

// The illustrations are 3:4, so the art box keeps that ratio.
const ART_W = 196;
const ART_H = ART_W * (4 / 3);
const NAME_BLOCK = 46;
const ART_GAP = 11;
/** Radius of a queued die's face. */
export const QUEUED_DIE_R = 32;
/** Smaller face used when the illustration is hidden, so the die fits in the title row. */
const COMPACT_DIE_R = 16;
const QUEUED_DIE_INSET = 8;
const RANGE_FONT = 19;
const RANGE_LINE = 21;
const RANGE_GAP = 5;
const RANGE_VALUE_X = 60;
const HELP_INSET = 18;

const ABILITY_ORDER: Abilities[] = ['damage', 'heal', 'treat', 'bleeding', 'weaken', 'augury'];

interface ActionLayout {
    h: number;
    showArt: boolean;
    artTop: number;
    artCenterY: number;
    rangesTop: number;
    diePos: { x: number; y: number; };
    dieR: number;
    helpPos: { x: number; y: number; };
}

/** Illustrated height, or the shorter height used when illustrations are hidden. */
export function actionHeight(): number {
    return isActionArtVisible() ? ACTION_H : ACTION_H - ART_H;
}

function actionLayout(): ActionLayout {
    const showArt = isActionArtVisible();
    const h = actionHeight();
    const artTop = -h / 2 + NAME_BLOCK;
    const artCenterY = artTop + ART_H / 2;
    const rangesTop = showArt ? artTop + ART_H + ART_GAP : -h / 2 + NAME_BLOCK + ART_GAP;
    const dieR = showArt ? QUEUED_DIE_R : COMPACT_DIE_R;
    const diePos = showArt
        ? {
            x: -ART_W / 2 + QUEUED_DIE_INSET + QUEUED_DIE_R,
            y: artTop + QUEUED_DIE_INSET + QUEUED_DIE_R,
        }
        : {
            x: -ACTION_W / 2 + QUEUED_DIE_INSET + COMPACT_DIE_R,
            y: -h / 2 + 10 + 12,
        };
    const helpPos = showArt
        ? { x: ART_W / 2 - HELP_INSET, y: artTop + ART_H - HELP_INSET }
        : { x: ACTION_W / 2 - HELP_INSET, y: h / 2 - HELP_INSET };
    return { h, showArt, artTop, artCenterY, rangesTop, diePos, dieR, helpPos };
}

/** Where a queued die sits relative to the action. */
export function queuedDiePos(): { x: number; y: number; } {
    return actionLayout().diePos;
}

/** Face radius of a queued die, smaller when illustrations are hidden. */
export function queuedDieRadius(): number {
    return actionLayout().dieR;
}

export class Action extends Container {
    onPress: (() => void) | null = null;
    /** Pointer pressed on the queued die: the start of a drag to another action. */
    onDieGrab: ((e: FederatedPointerEvent) => void) | null = null;
    private frame: Sprite | Graphics;
    private art: Sprite | Graphics | null = null;
    private nameText: Text;
    private rangeRows = new Container();
    private rangeGroups: { root: Container; index: number; }[] = [];
    private badge = new Container();
    private helpIcon: Container;
    private tooltip: Container;
    private isSelected = false;
    private isQueued = false;
    private isDisabled = false;
    private previewValue: number | null = null;
    private readonly layout: ActionLayout;

    constructor(assets: GameAssets, readonly action: HeroAction, readonly index: number, private accent: number) {
        super();
        this.eventMode = 'static';
        this.cursor = 'pointer';
        this.layout = actionLayout();
        const { h, showArt, artTop, artCenterY, rangesTop, diePos, dieR, helpPos } = this.layout;

        const g = new Graphics();
        g.roundRect(-ACTION_W / 2, -h / 2, ACTION_W, h, 10);
        g.fill({ color: 0x1a120c, alpha: 0.92 });
        g.stroke({ color: 0xd8c49a, width: 1.5, alpha: 0.72 });
        this.frame = g;
        this.addChild(this.frame);

        if (showArt) {
            const artTex = assets.tex(action.actionImage);
            if (artTex) {
                const sprite = new Sprite(artTex);
                sprite.anchor.set(0.5);
                sprite.width = ART_W;
                sprite.height = ART_H;
                sprite.position.set(0, artCenterY);
                this.art = sprite;
            } else {
                const fallback = new Graphics();
                fallback.roundRect(-ART_W / 2, artTop, ART_W, ART_H, 6);
                fallback.fill({ color: 0x2a1c12, alpha: 0.95 });
                this.art = fallback;
            }
            this.addChild(this.art);
        }

        this.nameText = new Text({
            text: action.actionName,
            style: {
                fontFamily: FONT_BODY, fontSize: 25, fill: COLORS.parchment, fontWeight: 'bold',
                align: 'center',
            },
        });
        this.nameText.anchor.set(0.5, 0);
        this.nameText.position.set(0, -h / 2 + 10);
        fitText(this.nameText, ACTION_W - 16);
        this.addChild(this.nameText);

        this.rangeRows.position.set(-ACTION_W / 2 + 14, rangesTop);
        this.addChild(this.rangeRows);
        this.buildRangeGroups(action.actionAbilities);

        this.badge.position.set(diePos.x, diePos.y);
        this.badge.eventMode = 'none';
        this.badge.cursor = 'grab';
        this.badge.hitArea = { contains: (x: number, y: number) => Math.hypot(x, y) <= dieR + 6 } as never;
        this.badge.on('pointerdown', (e) => {
            e.stopPropagation();
            this.onDieGrab?.(e);
        });
        this.addChild(this.badge);

        this.tooltip = this.buildTooltip(action.actionDescription);
        this.tooltip.visible = false;

        this.helpIcon = this.buildHelpIcon(helpPos);
        this.addChild(this.helpIcon);
        this.addChild(this.tooltip);

        this.hitArea = { contains: (x: number, y: number) => Math.abs(x) <= ACTION_W / 2 && Math.abs(y) <= h / 2 } as never;
        this.on('pointerdown', () => {
            if (this.isDisabled) return;
            this.onPress?.();
        });
        this.on('pointerover', () => { if (!this.isDisabled && !this.isQueued) this.frame.tint = 0xffe0a0; });
        this.on('pointerout', () => this.refreshTint());
        this.refreshTint();
        this.refreshRangeHighlight();
    }

    /** One group per die range: the range on the left, its abilities stacked beside it. */
    private buildRangeGroups(actionAbilities: AbilityTable): void {
        this.rangeRows.removeChildren().forEach((c) => c.destroy());
        this.rangeGroups = [];
        let y = 0;
        rangesOf(actionAbilities).forEach((range, index) => {
            const root = new Container();
            root.position.set(0, y);
            const heading = new Text({
                text: `${range.lo}-${range.hi}`,
                style: { fontFamily: FONT_BODY, fontSize: RANGE_FONT, fill: COLORS.goldBright, fontWeight: 'bold' },
            });
            root.addChild(heading);
            for (const key of ABILITY_ORDER) {
                const amount = range.values[key];
                if (amount === undefined) continue;
                const line = new Text({
                    text: `${abilityDefs[key].name} ${amount}`,
                    style: { fontFamily: FONT_BODY, fontSize: RANGE_FONT, fill: COLORS.parchment },
                });
                line.position.set(RANGE_VALUE_X, y - root.position.y);
                root.addChild(line);
                y += RANGE_LINE;
            }
            y += RANGE_GAP;
            this.rangeRows.addChild(root);
            this.rangeGroups.push({ root, index });
        });
    }

    private buildHelpIcon(pos: { x: number; y: number; }): Container {
        const wrap = new Container();
        const g = new Graphics();
        g.circle(0, 0, 12);
        g.fill({ color: 0x2a1a05, alpha: 0.9 });
        g.stroke({ color: COLORS.gold, width: 2 });
        wrap.addChild(g);
        const q = new Text({
            text: '?',
            style: { fontFamily: FONT_BODY, fontSize: 18, fill: COLORS.goldBright, fontWeight: 'bold' },
        });
        q.anchor.set(0.5);
        wrap.addChild(q);
        wrap.position.set(pos.x, pos.y);
        wrap.eventMode = 'static';
        wrap.cursor = 'help';
        wrap.hitArea = { contains: (x: number, y: number) => Math.hypot(x, y) <= 16 } as never;
        wrap.on('pointerdown', (e) => e.stopPropagation());
        wrap.on('pointerover', () => { this.tooltip.visible = true; });
        wrap.on('pointerout', () => { this.tooltip.visible = false; });
        return wrap;
    }

    private buildTooltip(description: string): Container {
        const wrap = new Container();
        wrap.eventMode = 'none';
        const width = 220;
        const text = new Text({
            text: description,
            style: { fontFamily: FONT_BODY, fontSize: 18, fill: COLORS.parchment, wordWrap: true, wordWrapWidth: width - 20 },
        });
        text.position.set(10, 8);
        const bg = new Graphics();
        bg.roundRect(0, 0, width, text.height + 16, 8);
        bg.fill({ color: 0x140e08, alpha: 0.96 });
        bg.stroke({ color: COLORS.gold, width: 2 });
        wrap.addChild(bg, text);
        wrap.position.set(-width / 2, -this.layout.h / 2 - text.height - 26);
        return wrap;
    }

    private refreshTint(): void {
        this.frame.tint = this.isQueued ? 0xffd27a : this.isSelected ? 0xffe9a8 : this.isDisabled ? 0x6a6258 : 0xffffff;
        this.alpha = this.isDisabled ? 0.62 : 1;
        this.cursor = this.isDisabled ? 'default' : 'pointer';
    }

    /** Highlight the range group the die value lands in; dim the others. */
    private refreshRangeHighlight(): void {
        for (const group of this.rangeGroups) {
            if (this.previewValue === null) {
                group.root.alpha = 1;
                continue;
            }
            const active = rangeIndexFor(this.action.actionAbilities, this.previewValue) === group.index;
            group.root.alpha = active ? 1 : 0.4;
        }
    }

    setSelected(v: boolean): void {
        this.isSelected = v;
        this.refreshTint();
    }

    setDisabled(v: boolean): void {
        this.isDisabled = v;
        this.refreshTint();
    }

    /** Mark a die as queued here. Its face stays hidden while the 3D die is still flying in. */
    setQueuedDie(value: number | null, isInFlight = false): void {
        this.isQueued = value !== null;
        this.badge.removeChildren().forEach((c) => c.destroy({ children: true }));
        const isShown = value !== null && !isInFlight;
        this.badge.eventMode = isShown ? 'static' : 'none';
        if (isShown) {
            this.badge.addChild(makeDieFace(value, this.layout.dieR, { rimColor: this.accent, glowColor: COLORS.goldBright }));
        }
        this.fitName(isShown);
        this.refreshTint();
    }

    /** Keep the title clear of a queued die when the illustration is hidden. */
    private fitName(dieShown: boolean): void {
        const maxW = !this.layout.showArt && dieShown
            ? ACTION_W - 16 - this.layout.dieR * 2 - QUEUED_DIE_INSET
            : ACTION_W - 16;
        fitText(this.nameText, maxW);
        this.nameText.position.x = !this.layout.showArt && dieShown ? this.layout.dieR : 0;
    }

    /** Die value to preview: the selected die (or the queued die). Null clears the highlight. */
    setPreviewValue(value: number | null): void {
        this.previewValue = value;
        this.refreshRangeHighlight();
    }

    dispose(): void {
        killDeep(this);
    }
}
