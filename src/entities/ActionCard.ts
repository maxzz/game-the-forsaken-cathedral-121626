// One hero card: generated frame, a glyph chosen from its effects, a short
// name, its effect ranges (the range the queued or previewed die lands in is
// highlighted), a question-mark tooltip with the description, and a die badge
// once a die is queued onto it.
import { Container, Graphics, Sprite, Text } from 'pixi.js';
import type { GameAssets } from '../game/assets';
import type { Card, EffectLevels, ItemEffects } from './8-cards-definitions';
import { rangeIndexFor, rangesOf } from '../modules/effects';
import { COLORS, FONT_BODY } from '../game/theme';
import { killDeep } from '../game/motion';

export const CARD_W = 164;
export const CARD_H = 216;

type Glyph = 'sword' | 'cross' | 'star' | 'flame' | 'shield';

/** Pick a glyph from the card's primary effect. */
function glyphFor(fx: ItemEffects | undefined): Glyph {
  if (!fx) return 'shield';
  if (fx.damage) return 'sword';
  if (fx.heal) return 'cross';
  if (fx.treat) return 'star';
  if (fx.bleeding || fx.weaken) return 'flame';
  return 'shield';
}

function drawIcon(g: Graphics, glyph: Glyph, color: number): void {
  g.clear();
  g.stroke({ color, width: 5, alpha: 1 });
  g.fill({ color, alpha: 1 });
  switch (glyph) {
    case 'sword':
      g.moveTo(-16, 20); g.lineTo(14, -22);
      g.moveTo(6, 14); g.lineTo(18, 2);
      g.moveTo(-20, 12); g.lineTo(-8, 24);
      break;
    case 'shield':
      g.moveTo(-20, -20); g.lineTo(20, -20); g.lineTo(20, 4);
      g.quadraticCurveTo(20, 20, 0, 28);
      g.quadraticCurveTo(-20, 20, -20, 4);
      g.closePath();
      break;
    case 'cross':
      g.rect(-6, -24, 12, 48);
      g.rect(-22, -8, 44, 12);
      break;
    case 'flame':
      g.moveTo(0, -26);
      g.lineTo(14, -2); g.lineTo(24, 4); g.lineTo(8, 10); g.lineTo(14, 26);
      g.lineTo(-10, 18); g.lineTo(-20, 2); g.lineTo(-8, -6);
      g.closePath();
      break;
    case 'star':
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i - Math.PI / 2;
        const r1 = i % 2 === 0 ? 26 : 11;
        const x = Math.cos(a) * r1, y = Math.sin(a) * r1;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
      break;
  }
}

const EFFECT_KEYS = [
  ['damage', 'DMG'], ['heal', 'HEAL'], ['treat', 'CURE'], ['bleeding', 'BLEED'], ['weaken', 'WEAK'],
] as const;

/** Effect rows to show: [label, levels] for each effect present on the card. */
function effectRows(fx: ItemEffects | undefined): { label: string; levels: EffectLevels[] }[] {
  if (!fx) return [];
  const rows: { label: string; levels: EffectLevels[] }[] = [];
  for (const [key, label] of EFFECT_KEYS) {
    const levels = fx[key];
    if (levels && levels.length) rows.push({ label, levels });
  }
  return rows;
}

export class ActionCard extends Container {
  onPress: (() => void) | null = null;
  private frame: Sprite;
  private icon: Graphics;
  private nameText: Text;
  private rangeRows = new Container();
  private rangeCells: { text: Text; levels: EffectLevels[]; index: number }[] = [];
  private badge: Graphics;
  private badgeText: Text;
  private helpIcon: Container;
  private tooltip: Container;
  private isSelected = false;
  private isQueued = false;
  private isDisabled = false;
  private previewValue: number | null = null;

  constructor(assets: GameAssets, readonly card: Card, readonly index: number, accent: number) {
    super();
    this.eventMode = 'static';
    this.cursor = 'pointer';
    const tex = assets.tex('card_frame');
    this.frame = new Sprite(tex);
    this.frame.anchor.set(0.5);
    this.frame.width = CARD_W * 1.18;
    this.frame.height = CARD_H * 1.1;
    this.addChild(this.frame);

    this.icon = new Graphics();
    this.icon.position.set(0, -34);
    this.icon.scale.set(1.35);
    // Bright gold glyphs read on the dark card centre at any scale.
    drawIcon(this.icon, glyphFor(card.effects), COLORS.goldBright);
    void accent;
    this.addChild(this.icon);

    this.nameText = new Text({
      text: card.name,
      style: {
        fontFamily: FONT_BODY, fontSize: 20, fill: COLORS.parchment, fontWeight: 'bold',
        align: 'center', wordWrap: true, wordWrapWidth: CARD_W - 34,
      },
    });
    this.nameText.anchor.set(0.5, 0);
    this.nameText.position.set(0, 34);
    this.addChild(this.nameText);

    this.rangeRows.position.set(-CARD_W / 2 + 12, 72);
    this.addChild(this.rangeRows);
    this.buildRangeRows();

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

    this.tooltip = this.buildTooltip(card.description);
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

  /** Rows of effect ranges; each range is its own text so it can be highlighted. */
  private buildRangeRows(): void {
    this.rangeRows.removeChildren().forEach((c) => c.destroy());
    this.rangeCells = [];
    effectRows(this.card.effects).forEach((row, r) => {
      const y = r * 16;
      const label = new Text({
        text: row.label,
        style: { fontFamily: FONT_BODY, fontSize: 11, fill: COLORS.parchmentDim, fontWeight: 'bold' },
      });
      label.position.set(0, y);
      this.rangeRows.addChild(label);
      let x = 36;
      rangesOf(row.levels).forEach((range, index) => {
        const text = new Text({
          text: `${range.lo}-${range.hi}:${range.amount}`,
          style: { fontFamily: FONT_BODY, fontSize: 11, fill: COLORS.parchment },
        });
        text.position.set(x, y);
        this.rangeRows.addChild(text);
        this.rangeCells.push({ text, levels: row.levels, index });
        x += text.width + 6;
      });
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
    // Above the card, centred.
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

  /** Highlight the range the die value lands in; dim the others. */
  private refreshRangeHighlight(): void {
    for (const cell of this.rangeCells) {
      if (this.previewValue === null) {
        cell.text.style.fill = COLORS.parchment;
        cell.text.alpha = 1;
        continue;
      }
      const active = rangeIndexFor(cell.levels, this.previewValue) === cell.index;
      cell.text.style.fill = active ? COLORS.goldBright : COLORS.parchment;
      cell.text.alpha = active ? 1 : 0.4;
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
