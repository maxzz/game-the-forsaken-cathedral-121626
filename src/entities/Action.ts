// One hero action. The default look is a parchment card: title, flavor text,
// and die outcomes separated by "N+" badges. Debug mode can restore the classic
// illustrated cards. A queued die sits in a corner of the card.
import { Container, Graphics, Sprite, Text, type FederatedPointerEvent } from "pixi.js";
import { type GameAssets } from "../game/assets";
import {
    abilityDefs, type Abilities, type AbilityTable, type HeroAction,
} from "./8-actions-definitions";
import { rangeIndexFor, rangesOf } from "../modules/8-effects";
import { isActionArtVisible } from "../game/action-art";
import { isClassicActionCards } from "../game/action-style";
import { COLORS, FONT_BODY } from "../game/theme";
import { makeDieFace } from "../ui/DieFace";
import { fitText } from "../ui/fit-text";
import { killDeep } from "../game/motion";
import {
    PARCHMENT_DIVIDER_H, PARCHMENT_INK, describeRange, drawBodyGlow, drawParchmentFrame,
    drawParchmentHeader, drawThresholdRule, setParchmentFrameSelected,
} from "../ui/parchment-card";
import {
    PARCHMENT_FLAVOR_SIZE, PARCHMENT_OUTCOME_SIZE, PARCHMENT_TITLE_SIZE,
    PARCHMENT_TITLE_TOP, parchmentCardSize, parchmentTextWidth,
} from "../ui/parchment-size";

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
const PARCHMENT_DIE_R = 22;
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
    parchment: boolean;
    artTop: number;
    artCenterY: number;
    rangesTop: number;
    diePos: { x: number; y: number; };
    dieR: number;
    helpPos: { x: number; y: number; };
}

/** Classic width, or the shared parchment width derived from the tallest hero card. */
export function actionWidth(): number {
    return isClassicActionCards() ? ACTION_W : parchmentCardSize().w;
}

/** Illustrated height, parchment height from the tallest hero card, or the shorter classic height when illustrations are hidden. */
export function actionHeight(): number {
    if (!isClassicActionCards()) {
        return parchmentCardSize().h;
    }
    return isActionArtVisible() ? ACTION_H : ACTION_H - ART_H;
}

function parchmentTextW(): number {
    return parchmentTextWidth(parchmentCardSize().w);
}

function actionLayout(): ActionLayout {
    const parchment = !isClassicActionCards();
    const showArt = !parchment && isActionArtVisible();
    const h = actionHeight();
    const artTop = -h / 2 + NAME_BLOCK;
    const artCenterY = artTop + ART_H / 2;
    const rangesTop = showArt ? artTop + ART_H + ART_GAP : -h / 2 + NAME_BLOCK + ART_GAP;
    const dieR = parchment ? PARCHMENT_DIE_R : showArt ? QUEUED_DIE_R : COMPACT_DIE_R;
    const diePos = parchment
        ? {
            x: -actionWidth() / 2 + QUEUED_DIE_INSET + PARCHMENT_DIE_R,
            y: h / 2 - QUEUED_DIE_INSET - PARCHMENT_DIE_R,
        }
        : showArt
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
    return { h, showArt, parchment, artTop, artCenterY, rangesTop, diePos, dieR, helpPos };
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
    private frame: Container;
    private art: Sprite | Graphics | null = null;
    private nameText: Text;
    private rangeRows = new Container();
    private rangeGroups: { root: Container; index: number; }[] = [];
    private badge = new Container();
    private helpIcon: Container | null = null;
    private tooltip: Container | null = null;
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
        const { h, parchment } = this.layout;

        const w = actionWidth();
        if (parchment) {
            this.frame = drawParchmentFrame(w, h);
            this.addChild(this.frame);
            this.nameText = this.buildParchmentBody();
        } else {
            this.frame = this.buildClassicFrame(assets);
            this.nameText = this.buildClassicBody();
        }

        const { diePos, dieR } = this.layout;
        this.badge.position.set(diePos.x, diePos.y);
        this.badge.eventMode = 'none';
        this.badge.cursor = 'grab';
        this.badge.hitArea = { contains: (x: number, y: number) => Math.hypot(x, y) <= dieR + 6 } as never;
        this.badge.on('pointerdown', (e) => {
            e.stopPropagation();
            this.onDieGrab?.(e);
        });
        this.addChild(this.badge);

        this.hitArea = { contains: (x: number, y: number) => Math.abs(x) <= w / 2 && Math.abs(y) <= h / 2 } as never;
        this.on('pointerdown', () => {
            if (this.isDisabled) return;
            this.onPress?.();
        });
        this.on('pointerover', () => { if (!this.isDisabled && !this.isQueued) this.frame.tint = 0xffe0a0; });
        this.on('pointerout', () => this.refreshTint());
        this.refreshTint();
        this.refreshRangeHighlight();
    }

    private buildClassicFrame(assets: GameAssets): Graphics {
        const { h, showArt, artTop, artCenterY, rangesTop, helpPos } = this.layout;
        const g = new Graphics();
        g.roundRect(-ACTION_W / 2, -h / 2, ACTION_W, h, 10);
        g.fill({ color: 0x1a120c, alpha: 0.92 });
        g.stroke({ color: 0xd8c49a, width: 1.5, alpha: 0.72 });
        this.addChild(g);

        if (showArt) {
            const artTex = assets.tex(this.action.actionImage);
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

        this.rangeRows.position.set(-ACTION_W / 2 + 14, rangesTop);
        this.addChild(this.rangeRows);
        this.buildClassicRangeGroups(this.action.actionAbilities);

        this.tooltip = this.buildTooltip(this.action.actionDescription);
        this.tooltip.visible = false;
        this.helpIcon = this.buildHelpIcon(helpPos);
        this.addChild(this.helpIcon);
        this.addChild(this.tooltip);
        return g;
    }

    private buildClassicBody(): Text {
        const { h } = this.layout;
        const nameText = new Text({
            text: this.action.actionName,
            style: {
                fontFamily: FONT_BODY, fontSize: 25, fill: COLORS.parchment, fontWeight: 'bold',
                align: 'center',
            },
        });
        nameText.anchor.set(0.5, 0);
        nameText.position.set(0, -h / 2 + 10);
        fitText(nameText, ACTION_W - 16);
        this.addChild(nameText);
        return nameText;
    }

    /** Title, italic flavor, then outcomes from the highest die range down. */
    private buildParchmentBody(): Text {
        const { h } = this.layout;
        const textW = parchmentTextW();
        const nameText = new Text({
            text: this.action.actionName.toUpperCase(),
            style: {
                fontFamily: FONT_BODY, fontSize: PARCHMENT_TITLE_SIZE, fill: PARCHMENT_INK, fontWeight: 'bold',
                align: 'center',
            },
        });
        nameText.anchor.set(0.5, 0);
        nameText.position.set(0, -h / 2 + PARCHMENT_TITLE_TOP);
        fitText(nameText, textW);
        this.addChild(nameText);

        const flavor = new Text({
            text: this.action.actionDescription,
            style: {
                fontFamily: FONT_BODY, fontSize: PARCHMENT_FLAVOR_SIZE, fill: 0x3a2a18, fontStyle: 'italic',
                align: 'center', wordWrap: true, wordWrapWidth: textW,
            },
        });
        flavor.anchor.set(0.5, 0);
        flavor.position.set(0, nameText.position.y + nameText.height + 5);
        this.addChild(flavor);

        const headerBottom = flavor.position.y + flavor.height + 10;
        this.addChildAt(drawParchmentHeader(actionWidth(), h, headerBottom), 1);
        this.addChildAt(drawBodyGlow(actionWidth(), h, headerBottom), 2);

        this.rangeRows.position.set(0, headerBottom + 14);
        this.addChild(this.rangeRows);
        this.buildParchmentRangeGroups(this.action.actionAbilities);
        return nameText;
    }

    /** One group per die range: the range on the left, its abilities stacked beside it. */
    private buildClassicRangeGroups(actionAbilities: AbilityTable): void {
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

    /**
     * Highest range first. A "N+" badge sits under an outcome and names the
     * lowest roll that still earns the text above it.
     */
    private buildParchmentRangeGroups(actionAbilities: AbilityTable): void {
        this.rangeRows.removeChildren().forEach((c) => c.destroy());
        this.rangeGroups = [];
        const ranges = rangesOf(actionAbilities);
        let y = 0;
        for (let i = ranges.length - 1; i >= 0; i--) {
            const range = ranges[i];
            const root = new Container();
            root.position.set(0, y);
            const line = new Text({
                text: describeRange(range.values),
                style: {
                    fontFamily: FONT_BODY, fontSize: PARCHMENT_OUTCOME_SIZE, fill: PARCHMENT_INK, fontWeight: 'bold',
                    align: 'center', wordWrap: true, wordWrapWidth: parchmentTextW(),
                },
            });
            line.anchor.set(0.5, 0);
            root.addChild(line);
            y += line.height + 12;
            this.rangeRows.addChild(root);
            this.rangeGroups.push({ root, index: i });

            if (i > 0) {
                const rule = drawThresholdRule(actionWidth() - 28, `${range.lo}+`);
                rule.position.set(0, y + PARCHMENT_DIVIDER_H / 2);
                this.rangeRows.addChild(rule);
                y += PARCHMENT_DIVIDER_H;
            }
        }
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
        wrap.on('pointerover', () => { if (this.tooltip) this.tooltip.visible = true; });
        wrap.on('pointerout', () => { if (this.tooltip) this.tooltip.visible = false; });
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
        if (this.layout.parchment) {
            setParchmentFrameSelected(this.frame, this.isSelected || this.isQueued);
            this.frame.tint = this.isDisabled ? 0x6a6258 : 0xffffff;
        } else {
            this.frame.tint = this.isQueued ? 0xffd27a : this.isSelected ? 0xffe9a8 : this.isDisabled ? 0x6a6258 : 0xffffff;
        }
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
        if (this.layout.parchment) {
            fitText(this.nameText, parchmentTextW());
            this.nameText.position.x = 0;
            return;
        }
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
