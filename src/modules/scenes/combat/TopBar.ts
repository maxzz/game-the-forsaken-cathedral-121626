// Top bar: scene title, round, boss name + wide HP bar, mute/chronicle buttons.
import { Container, Graphics, Text } from 'pixi.js';
import { IconButton } from '../../../ui/Button';
import { COLORS, FONT_BODY } from '../../../game/theme';
import type { EncounterState } from '../../9-state';

export class TopBar extends Container {
    private titleText: Text;
    private roundText: Text;
    private bossName: Text;
    private bossBar: Graphics;
    readonly muteBtn: IconButton;
    readonly logBtn: IconButton;

    constructor() {
        super();
        const bg = new Graphics();
        bg.rect(0, 0, 1920, 74);
        bg.fill({ color: 0x0d0906, alpha: 0.72 });
        bg.rect(0, 74, 1920, 2);
        bg.fill({ color: COLORS.gold, alpha: 0.55 });
        this.addChild(bg);

        this.titleText = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 30, fill: COLORS.parchment, fontWeight: 'bold' },
        });
        this.titleText.position.set(28, 20);
        this.addChild(this.titleText);

        this.roundText = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 26, fill: COLORS.goldBright, fontWeight: 'bold' },
        });
        this.roundText.anchor.set(0, 0);
        this.roundText.position.set(28, 52);
        this.addChild(this.roundText);

        this.bossName = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 24, fill: COLORS.parchment, fontWeight: 'bold' },
        });
        this.bossName.anchor.set(0.5, 0);
        this.bossName.position.set(960, 8);
        this.addChild(this.bossName);

        this.bossBar = new Graphics();
        this.bossBar.position.set(960 - 270, 36);
        this.addChild(this.bossBar);

        this.muteBtn = new IconButton('♪', 50);
        this.muteBtn.position.set(1818, 37);
        this.addChild(this.muteBtn);
        this.logBtn = new IconButton('≡', 50);
        this.logBtn.position.set(1750, 37);
        this.addChild(this.logBtn);
    }

    update(enc: EncounterState, muted: boolean): void {
        this.titleText.text = enc.scene.title;
        this.roundText.text = enc.round > 0 ? `Round ${enc.round}` : '';
        this.bossName.text = `${enc.boss.def.name} · ${Math.max(0, enc.boss.hp)} / ${enc.boss.maxHp}${enc.boss.block > 0 ? ` · Block ${enc.boss.block}` : ''}`;
        const g = this.bossBar;
        g.clear();
        const w = 540;
        g.roundRect(0, 0, w, 17, 8);
        g.fill({ color: 0x0d0a07, alpha: 0.85 });
        g.stroke({ color: COLORS.gold, width: 1.5, alpha: 0.85 });
        const frac = Math.max(0, enc.boss.hp / enc.boss.maxHp);
        if (frac > 0) {
            g.roundRect(2, 2, (w - 4) * frac, 13, 6);
            g.fill({ color: frac > 0.35 ? 0xe5484d : 0xff7a5c, alpha: 0.95 });
        }
        this.muteBtn.setLabel(muted ? '✕' : '♪');
    }
}
