// One hero card: subtle border, title, illustration, range groups (the group
// the queued or previewed die lands in is highlighted), and a question-mark
// tooltip with the description. A die badge appears once a die is queued.
import { Container, Graphics, Sprite, Text } from 'pixi.js';
import type { GameAssets } from '../game/assets';
import {
    abilityDefs, type Abilities, type CardAbilities, type HeroCard,
} from './8-cards-definitions';
import { rangeIndexFor, rangesOf } from '../modules/8-effects';
import { COLORS, FONT_BODY } from '../game/theme';
import { killDeep } from '../game/motion';

export const CARD_W = 176;
export const CARD_H = 236;

const ABILITY_ORDER: Abilities[] = ['damage', 'heal', 'treat', 'bleeding', 'weaken', 'augury'];

export class ActionCard extends Container {
    onPress: (() => void) | null = null;
    private frame: Sprite | Graphics;
    private art: Sprite | Graphics;
    private nameText: Text;
    private rangeRows = new Container();
    private rangeGroups: { root: Container; index: number; }[] = [];
    private badge: Graphics;
    private badgeText: Text;
    private helpIcon: Container;
    private tooltip: Container;
    private isSelected = false;
    private isQueued = false;
    private isDisabled = false;
    private previewValue: number | null = null;

    constructor(assets: GameAssets, readonly card: HeroCard, readonly index: number, accent: number) {
        super();
        this.eventMode = 'static';
        this.cursor = 'pointer';
        void accent;

        const g = new Graphics();
        g.roundRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 10);
        g.fill({ color: 0x1a120c, alpha: 0.92 });
        g.stroke({ color: 0xd8c49a, width: 1.5, alpha: 0.72 });
        this.frame = g;
        this.addChild(this.frame);

        const artTex = assets.tex(card.cardImage);
        if (artTex) {
            const sprite = new Sprite(artTex);
            sprite.anchor.set(0.5);
            sprite.width = CARD_W - 28;
            sprite.height = 78;
            sprite.position.set(0, -42);
            this.art = sprite;
        } else {
            const g = new Graphics();
            g.roundRect(-(CARD_W - 28) / 2, -81, CARD_W - 28, 78, 6);
            g.fill({ color: 0x2a1c12, alpha: 0.95 });
            this.art = g;
        }
        this.addChild(this.art);

        this.nameText = new Text({
            text: card.cardName,
            style: {
                fontFamily: FONT_BODY, fontSize: 18, fill: COLORS.parchment, fontWeight: 'bold',
                align: 'center', wordWrap: true, wordWrapWidth: CARD_W - 28,
            },
        });
        this.nameText.anchor.set(0.5, 0);
        this.nameText.position.set(0, -CARD_H / 2 + 10);
        this.addChild(this.nameText);

        this.rangeRows.position.set(-CARD_W / 2 + 12, 8);
        this.addChild(this.rangeRows);
        this.buildRangeGroups(card.cardAbilities);

        this.badge = new Graphics();
        this.badge.position.set(CARD_W / 2 - 14, -CARD_H / 2 + 16);
        this.addChild(this.badge);
        this.badgeText = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 24, fill: 0x2a1a05, fontWeight: 'bold' },
        });
        this.badgeText.anchor.set(0.5);
        this.badgeText.position.copyFrom(this.badge.position);
        this.addChild(this.badgeText);

        this.tooltip = this.buildTooltip(card.cardDescription);
        this.tooltip.visible = false;

        this.helpIcon = this.buildHelpIcon();
        this.addChild(this.helpIcon);
        this.addChild(this.tooltip);

        this.hitArea = { contains: (x: number, y: number) => Math.abs(x) <= CARD_W / 2 && Math.abs(y) <= CARD_H / 2 } as never;
        this.on('pointerdown', () => {
            if (this.isDisabled) return;
            this.onPress?.();
        });
        this.on('pointerover', () => { if (!this.isDisabled && !this.isQueued) this.frame.tint = 0xffe0a0; });
        this.on('pointerout', () => this.refreshTint());
        this.refreshTint();
        this.refreshRangeHighlight();
    }

    /** One group per die range: a heading, then each ability that fires in that range. */
    private buildRangeGroups(cardAbilities: CardAbilities): void {
        this.rangeRows.removeChildren().forEach((c) => c.destroy());
        this.rangeGroups = [];
        let y = 0;
        rangesOf(cardAbilities).forEach((range, index) => {
            const root = new Container();
            root.position.set(0, y);
            const heading = new Text({
                text: `${range.lo}-${range.hi}`,
                style: { fontFamily: FONT_BODY, fontSize: 11, fill: COLORS.goldBright, fontWeight: 'bold' },
            });
            root.addChild(heading);
            y += 12;
            for (const key of ABILITY_ORDER) {
                const amount = range.values[key];
                if (amount === undefined) continue;
                const line = new Text({
                    text: `${abilityDefs[key].name} ${amount}`,
                    style: { fontFamily: FONT_BODY, fontSize: 11, fill: COLORS.parchment },
                });
                line.position.set(0, y - root.position.y);
                root.addChild(line);
                y += 12;
            }
            y += 2;
            this.rangeRows.addChild(root);
            this.rangeGroups.push({ root, index });
        });
    }

    private buildHelpIcon(): Container {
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
        wrap.position.set(-CARD_W / 2 + 18, CARD_H / 2 - 18);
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
        wrap.position.set(-width / 2, -CARD_H / 2 - text.height - 26);
        return wrap;
    }

    private refreshTint(): void {
        this.frame.tint = this.isQueued ? 0xffd27a : this.isSelected ? 0xffe9a8 : this.isDisabled ? 0x6a6258 : 0xffffff;
        this.alpha = this.isDisabled ? 0.62 : 1;
        this.cursor = this.isDisabled ? 'default' : 'pointer';
        const bg = this.badge;
        bg.clear();
        if (this.isQueued) {
            bg.circle(0, 0, 21);
            bg.fill({ color: COLORS.goldBright, alpha: 1 });
            bg.stroke({ color: 0x2a1a05, width: 2.5 });
        }
    }

    /** Highlight the range group the die value lands in; dim the others. */
    private refreshRangeHighlight(): void {
        for (const group of this.rangeGroups) {
            if (this.previewValue === null) {
                group.root.alpha = 1;
                continue;
            }
            const active = rangeIndexFor(this.card.cardAbilities, this.previewValue) === group.index;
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

    setQueuedDie(value: number | null): void {
        this.isQueued = value !== null;
        this.badgeText.text = value !== null ? String(value) : '';
        this.refreshTint();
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
