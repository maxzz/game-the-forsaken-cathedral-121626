// Final scene (non-combat): heroes stand in the treasure hall before the
// gold throne while the closing dialogue plays.
import { Container, Text } from "pixi.js";
import gsap from "gsap";
import { Scene } from "./1-0-scene";
import { Backdrop } from "../../entities/Backdrop";
import { TreasureHall } from "../../entities/TreasureHall";
import { createHero } from "../../entities/1-0-factory";
import { DialogueOverlay } from "./combat/DialogueOverlay";
import { Button } from "../../ui/Button";
import { burst } from "../../fx/particles";
import { FINALE_DIALOGUE } from "../0-config";
import { COLORS, FONT_TITLE } from "../../game/theme";
import { REDUCED, killDeep } from "../../game/motion";

export class CathedralFinaleScene extends Scene {
    private fxLayer = new Container();
    private dialogue!: DialogueOverlay;
    private alive = true;

    override enter(): void {
        const { assets, audio } = this.ctx;
        const campaign = this.ctx.store.state.campaign;
        this.addChild(new Backdrop(assets, 'backdrop_cathedral', { dim: 0.12 }));
        this.addChild(new TreasureHall(assets));
        const groundY = 946;
        const heroes = campaign?.heroes ?? [];
        const n = heroes.length;
        heroes.forEach((h, i) => {
            const f = createHero(assets, h.classId);
            f.position.set(960 + (i - (n - 1) / 2) * 190, groundY);
            this.addChild(f);
        });
        this.addChild(this.fxLayer);
        audio.playAmbient('ambient_cathedral');

        const title = new Text({
            text: 'THE FORSAKEN CATHEDRAL',
            style: { fontFamily: FONT_TITLE, fontSize: 54, fill: COLORS.goldBright, fontWeight: 'bold', stroke: { color: 0x000000, width: 6, alpha: 0.5 } },
        });
        title.anchor.set(0.5, 0);
        title.position.set(960, 96);
        this.addChild(title);

        // Occasional gold sparkles over the piles and throne.
        const sparkle = () => {
            if (!this.alive || REDUCED) {
                return;
            }
            const spots = [
                { x: 360, y: 900 }, { x: 1560, y: 900 }, { x: 960, y: 620 }, { x: 700, y: 940 }, { x: 1220, y: 940 },
            ];
            const s = spots[Math.floor(Math.random() * spots.length)];
            void burst(this.fxLayer, s.x, s.y, { color: 0xffd27a, count: 10, speed: 150, size: 26, upBias: 180, gravity: 180 });
            gsap.delayedCall(1.6 + Math.random() * 2.2, sparkle);
        };
        void sparkle();

        this.dialogue = new DialogueOverlay(assets);
        this.addChild(this.dialogue);
        this.dialogue.show(FINALE_DIALOGUE, () => this.showClaimButton());
        this.ctx.setPrimary(() => this.dialogue.advance());
    }

    private showClaimButton(): void {
        const btn = new Button(this.ctx.assets, 'CLAIM THE CATHEDRAL', 560, 88, { gold: true, fontSize: 34 });
        btn.position.set(960, 1010);
        btn.onPress = () => this.ctx.onFinaleDone();
        this.addChild(btn);
        this.ctx.setPrimary(() => this.ctx.onFinaleDone());
    }

    override exit(): void {
        this.alive = false;
        this.ctx.setPrimary(null);
        killDeep(this);
        this.destroy({ children: true });
    }
}
