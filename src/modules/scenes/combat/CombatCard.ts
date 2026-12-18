import { Container, Graphics, Text } from 'pixi.js';
import gsap from 'gsap';
import type { CombatCardDef } from '../../config';
import { COLORS, FONT_BODY } from '../../../game/theme';

export class CombatCard extends Container {
  private back: Graphics;
  private front: Container;
  private nameText: Text;
  private revealed = false;

  constructor() {
    super();
    this.back = new Graphics();
    this.back.roundRect(-52, -70, 104, 140, 10);
    this.back.fill({ color: 0x261b2d });
    this.back.stroke({ color: COLORS.gold, width: 3 });
    this.back.moveTo(-27, -45); this.back.lineTo(27, 45);
    this.back.moveTo(27, -45); this.back.lineTo(-27, 45);
    this.back.stroke({ color: 0x8f5a87, width: 3, alpha: 0.8 });
    this.addChild(this.back);

    this.front = new Container();
    const frame = new Graphics();
    frame.roundRect(-52, -70, 104, 140, 10);
    frame.fill({ color: 0x4d201d });
    frame.stroke({ color: COLORS.goldBright, width: 3 });
    this.front.addChild(frame);
    this.nameText = new Text({
      text: '',
      style: { fontFamily: FONT_BODY, fontSize: 16, fill: COLORS.parchment, fontWeight: 'bold', align: 'center', wordWrap: true, wordWrapWidth: 84 },
    });
    this.nameText.anchor.set(0.5);
    this.nameText.position.set(0, -8);
    this.front.addChild(this.nameText);
    const damage = new Text({ text: '−3', style: { fontFamily: FONT_BODY, fontSize: 25, fill: 0xff9b8c, fontWeight: 'bold' } });
    damage.anchor.set(0.5);
    damage.position.set(0, 34);
    this.front.addChild(damage);
    this.front.visible = false;
    this.addChild(this.front);
  }

  setCard(def: CombatCardDef, revealed: boolean): void {
    this.nameText.text = def.name;
    if (revealed && !this.revealed) this.reveal();
    else if (!revealed) {
      this.revealed = false;
      this.back.visible = true;
      this.front.visible = false;
      this.scale.x = 1;
    }
  }

  reveal(): void {
    if (this.revealed) return;
    this.revealed = true;
    gsap.to(this.scale, {
      x: 0,
      duration: 0.16,
      onComplete: () => {
        this.back.visible = false;
        this.front.visible = true;
        gsap.to(this.scale, { x: 1, duration: 0.16 });
      },
    });
  }
}
