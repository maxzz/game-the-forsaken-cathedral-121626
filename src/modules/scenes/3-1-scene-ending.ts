// Campaign ending: victory stats or defeat with retry.
import { Text } from "pixi.js";
import { Scene } from "./1-0-scene";
import { Backdrop } from "../../entities/Backdrop";
import { TreasureHall } from "../../entities/TreasureHall";
import { Button } from "../../ui/Button";
import { BOSS_DEFS } from "../0-config";
import { COLORS, FONT_BODY, FONT_TITLE } from "../../game/theme";
import { killDeep } from "../../game/motion";

export class EndingScene extends Scene {
    override enter(): void {
        const { assets } = this.ctx;
        const state = this.ctx.store.state;
        const victory = state.ending === 'victory';
        const campaign = state.campaign;
        this.addChild(new Backdrop(assets, victory ? 'backdrop_cathedral' : 'backdrop_cave2', { dim: 0.45 }));
        if (victory) {
            this.addChild(new TreasureHall(assets));
        }

        const title = new Text({
            text: victory ? 'THE CATHEDRAL IS YOURS' : 'THE CAVE KEEPS ITS PRIZE',
            style: { fontFamily: FONT_TITLE, fontSize: 72, fill: victory ? COLORS.goldBright : 0xe5484d, fontWeight: 'bold', stroke: { color: 0x000000, width: 8, alpha: 0.55 } },
        });
        title.anchor.set(0.5, 0);
        title.position.set(960, 210);
        this.addChild(title);

        const lines: string[] = [];
        if (campaign) {
            lines.push(`Rounds fought: ${campaign.roundsPlayed}`);
            const slain = campaign.bossesSlain.map((id) => BOSS_DEFS[id]?.name ?? id).join(', ');
            lines.push(slain ? `Bosses slain: ${slain}` : 'No boss was slain.');
            for (const h of campaign.heroes) {
                lines.push(`${h.name} — ${h.chosen.length ? h.chosen.join(' · ') : 'no boons claimed'}`);
            }
        }
        const stats = new Text({
            text: lines.join('\n'),
            style: { fontFamily: FONT_BODY, fontSize: 30, fill: COLORS.parchment, align: 'center', lineHeight: 44 },
        });
        stats.anchor.set(0.5, 0);
        stats.position.set(960, 360);
        this.addChild(stats);

        if (!victory) {
            const retry = new Button(assets, 'RETRY THIS SCENE', 460, 80, { gold: true, fontSize: 30 });
            retry.position.set(960, 760);
            retry.onPress = () => this.ctx.onRetryScene();
            this.addChild(retry);
            this.ctx.setPrimary(() => this.ctx.onRetryScene());
        } else {
            this.ctx.setPrimary(null);
        }
        const again = new Button(assets, victory ? 'NEW CAMPAIGN' : 'BACK TO ROSTER', 460, 80, { gold: victory, fontSize: 30 });
        again.position.set(960, victory ? 760 : 866);
        again.onPress = () => this.ctx.onNewCampaign();
        this.addChild(again);
        if (victory) {
            this.ctx.setPrimary(() => this.ctx.onNewCampaign());
        }
    }

    override exit(): void {
        this.ctx.setPrimary(null);
        killDeep(this);
        this.destroy({ children: true });
    }
}
