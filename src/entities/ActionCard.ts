// One action card: generated frame, vector icon, name, tier requirement,
// and a die-value badge once queued onto a die.
import { Container, Graphics, Sprite, Text } from 'pixi.js';
import type { GameAssets } from '../game/assets';
import type { ActionKind } from '../modules/config';
import { COLORS, FONT_BODY } from '../game/theme';
import { killDeep } from '../game/motion';

export const CARD_W = 164;
export const CARD_H = 216;

function drawIcon(g: Graphics, kind: ActionKind, color: number): void {
  g.clear();
  g.stroke({ color, width: 5, alpha: 1 });
  g.fill({ color, alpha: 1 });
  switch (kind) {
    case 'strike': // sword: blade + crossguard
      g.moveTo(-16, 20); g.lineTo(14, -22);
      g.moveTo(6, 14); g.lineTo(18, 2);
      g.moveTo(-20, 12); g.lineTo(-8, 24);
      break;
    case 'guard': // shield
      g.moveTo(-20, -20); g.lineTo(20, -20); g.lineTo(20, 4);
      g.quadraticCurveTo(20, 20, 0, 28);
      g.quadraticCurveTo(-20, 20, -20, 4);
      g.closePath();
      break;
    case 'hymn': // cross / plus
      g.rect(-6, -24, 12, 48);
      g.rect(-22, -8, 44, 12);
      break;
    case 'reckless': // flame-ish triangle burst
      g.moveTo(0, -26);
      g.lineTo(14, -2); g.lineTo(24, 4); g.lineTo(8, 10); g.lineTo(14, 26);
      g.lineTo(-10, 18); g.lineTo(-20, 2); g.lineTo(-8, -6);
      g.closePath();
      break;
    case 'judgment': // star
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

export class ActionCard extends Container {
  onPress: (() => void) | null = null;
  private frame: Sprite;
  private icon: Graphics;
  private nameText: Text;
  private tierText: Text;
  private badge: Graphics;
  private badgeText: Text;
  private kind: ActionKind;
  private isSelected = false;
  private isQueued = false;
  private isDisabled = false;

  constructor(assets: GameAssets, kind: ActionKind, name: string, minTier: number, accent: number) {
    super();
    this.kind = kind;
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
    drawIcon(this.icon, kind, COLORS.goldBright);
    void accent;
    this.addChild(this.icon);

    this.nameText = new Text({
      text: name,
      style: {
        fontFamily: FONT_BODY, fontSize: 20, fill: COLORS.parchment, fontWeight: 'bold',
        align: 'center', wordWrap: true, wordWrapWidth: CARD_W - 34,
      },
    });
    this.nameText.anchor.set(0.5, 0);
    this.nameText.position.set(0, 34);
    this.addChild(this.nameText);

    this.tierText = new Text({
      text: minTier > 0 ? `${minTier}+` : '',
      style: { fontFamily: FONT_BODY, fontSize: 19, fill: COLORS.goldBright, fontWeight: 'bold' },
    });
    this.tierText.anchor.set(0.5);
    this.tierText.position.set(0, 82);
    this.addChild(this.tierText);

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

    this.hitArea = { contains: (x: number, y: number) => Math.abs(x) <= CARD_W / 2 && Math.abs(y) <= CARD_H / 2 } as never;
    this.on('pointerdown', () => {
      if (this.isDisabled) return;
      this.onPress?.();
    });
    this.on('pointerover', () => { if (!this.isDisabled && !this.isQueued) this.frame.tint = 0xffe0a0; });
    this.on('pointerout', () => this.refreshTint());
    this.refreshTint();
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

  get actionKind(): ActionKind {
    return this.kind;
  }

  dispose(): void {
    killDeep(this);
  }
}
