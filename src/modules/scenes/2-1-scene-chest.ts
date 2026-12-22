// Chest interlude between scenes: the chest opens and each hero in turn
// chooses one of three weapon boons. HP is restored for the next scene.
import { Container, Text } from 'pixi.js';
import gsap from 'gsap';
import { Scene } from './1-0-scene';
import { Backdrop } from '../../entities/Backdrop';
import { Chest } from '../../entities/Chest';
import { createHero } from '../../entities/1-0-factory';
import { HealthPlate } from '../../entities/HealthPlate';
import { Button } from '../../ui/Button';
import { CLASS_DEFS } from '../0-config';
import { applyUpgrade, chestOptions } from '../campaign';
import { COLORS, FONT_BODY } from '../../game/theme';
import { killDeep } from '../../game/motion';

const BACKDROP_KEY: Record<string, string> = { cave1: 'backdrop_cave1', cave2: 'backdrop_cave2', lakeside: 'backdrop_lakeside' };

export class ChestScene extends Scene {
    private chest!: Chest;
    private fxLayer = new Container();
    private panel = new Container();
    private heroIndex = 0;
    private fighters = new Map<string, import('../../entities/0-fighter').Fighter>();
    private doneBtn: Button | null = null;

    override enter(): void {
        const { assets } = this.ctx;
        const campaign = this.ctx.store.state.campaign;
        if (!campaign) {
            return;
        }
        const scene = this.ctx.store.state.encounter?.scene ?? undefined;
        const groundY = (scene?.groundY ?? 802) + 60;
        this.addChild(new Backdrop(assets, BACKDROP_KEY[scene?.id ?? 'cave1'], { foreground: !!scene && scene.id !== 'lakeside', dim: 0.28 }));

        const heroes = campaign.heroes;
        const n = heroes.length;
        // Formation slots flank the chest (centre x=960 stays clear so no hero
        // is hidden behind the chest sprite): fill left, right, left, right…
        const leftSlots = [640, 460, 300];
        const rightSlots = [1280, 1460, 1620];
        const slots: number[] = [];
        for (let i = 0; i < n; i++) slots.push(i % 2 === 0 ? leftSlots[i >> 1] : rightSlots[i >> 1]);
        slots.sort((a, b) => a - b);
        heroes.forEach(
            (h, i) => {
                const f = createHero(assets, h.classId);
                const x = slots[i] ?? 640;
                f.position.set(x - 340, groundY);
                this.fighters.set(h.id, f);
                this.addChild(f);
                gsap.to(f.position, { x, duration: 1.1, delay: i * 0.18, ease: 'power2.out' });
                f.playWalk();
                gsap.delayedCall(1.15 + i * 0.18, () => f.playIdle());
                const plate = new HealthPlate(h.name, 220);
                plate.position.set(x, groundY - f.displayHeight - 30);
                this.addChild(plate);
            }
        );

        this.chest = new Chest(assets, 380);
        this.chest.position.set(960, groundY + 16);
        this.addChild(this.chest);
        this.addChild(this.fxLayer);

        const title = new Text({
            text: 'Spoils of the Deep',
            style: { fontFamily: FONT_BODY, fontSize: 44, fill: COLORS.goldBright, fontWeight: 'bold' },
        });
        title.anchor.set(0.5, 0);
        title.position.set(960, 128);
        this.addChild(title);

        this.addChild(this.panel);
        this.showPicker();
    }

    private currentHero() {
        const campaign = this.ctx.store.state.campaign!;
        return campaign.heroes[this.heroIndex];
    }

    private showPicker(): void {
        const { assets, audio } = this.ctx;
        const campaign = this.ctx.store.state.campaign!;
        this.panel.removeChildren().forEach((c) => c.destroy());
        if (this.doneBtn) {
            this.doneBtn = null;
        }
        const hero = this.currentHero();
        if (!hero) {
            this.showDone();
            return;
        }
        const def = CLASS_DEFS[hero.classId];
        const label = new Text({
            text: `${hero.name} — choose a boon for the ${def.weapon}:`,
            style: { fontFamily: FONT_BODY, fontSize: 32, fill: COLORS.parchment, fontWeight: 'bold' },
        });
        label.anchor.set(0.5, 0);
        label.position.set(960, 884);
        // Label is added after the option buttons below so their tall plates
        // cannot draw over it.
        const options = chestOptions(campaign, hero.id);
        options.forEach(
            (opt, i) => {
                const btn = new Button(assets, `${opt.name} — ${opt.desc}`, 760, 64, { fontSize: 26 });
                btn.position.set(960, 936 + i * 46 - 46);
                btn.position.y = 928 + i * 52;
                btn.onPress = () => {
                    audio.playSfx('chest', 0.85);
                    void this.chest.open(this.fxLayer).then(() => {
                        if (applyUpgrade(campaign, hero.id, opt.id)) {
                            audio.playSfx('upgrade', 0.9);
                            const f = this.fighters.get(hero.id);
                            if (f) {
                                f.setWeaponTint(0xffe2b0);
                                gsap.fromTo(f.scale, { x: 1.06, y: 1.06 }, { x: 1, y: 1, duration: 0.5, ease: 'elastic.out(1,0.5)' });
                            }
                        }
                        this.heroIndex += 1;
                        this.showPicker();
                    });
                };
                this.panel.addChild(btn);
            }
        );
        this.panel.addChild(label);
        this.ctx.setPrimary(null);
    }

    private showDone(): void {
        const { assets } = this.ctx;
        const text = new Text({
            text: 'Wounds mend in the lantern-light. The way deeper — or out — is open.',
            style: { fontFamily: FONT_BODY, fontSize: 30, fill: COLORS.parchment },
        });
        text.anchor.set(0.5, 0);
        text.position.set(960, 896);
        this.panel.addChild(text);
        this.doneBtn = new Button(assets, 'PRESS ONWARD', 460, 84, { gold: true, fontSize: 34 });
        this.doneBtn.position.set(960, 992);
        this.doneBtn.onPress = () => this.ctx.onChestDone();
        this.panel.addChild(this.doneBtn);
        this.ctx.setPrimary(() => this.ctx.onChestDone());
    }

    override exit(): void {
        this.ctx.setPrimary(null);
        killDeep(this);
        this.destroy({ children: true });
    }
}
