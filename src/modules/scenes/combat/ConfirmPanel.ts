// Host confirms the turn order before resolution.
import { Container, Text } from "pixi.js";
import { Button } from "../../../ui/Button";
import { type GameAssets } from "../../../game/assets";
import { CLASS_DEFS } from "../../0-config";
import { type EncounterState } from "../../9-state";
import { getHero, livingHeroes } from "../../9-state";
import { COLORS, FONT_BODY } from "../../../game/theme";
import { fitText } from "../../../ui/fit-text";

// The order list on the left, its arrows beside it, the button on the right.
const LIST_X = 450;
const LIST_W = 520;
const ARROW_X = 1006;
const CONFIRM_X = 1260;
const ROW_Y = 944;
const ROW_H = 34;

export class ConfirmPanel extends Container {
    private list = new Container();
    private confirmBtn: Button;
    order: string[] = [];
    onConfirm: (() => void) | null = null;
    onReorder: ((order: string[]) => void) | null = null;

    constructor(private assets: GameAssets) {
        super();
        const label = new Text({
            text: 'All queues locked. Host — confirm who acts first.',
            style: { fontFamily: FONT_BODY, fontSize: 29, fill: COLORS.goldBright, fontWeight: 'bold' },
        });
        label.anchor.set(0.5, 0);
        label.position.set(960, 884);
        this.addChild(label);
        this.addChild(this.list);
        this.confirmBtn = new Button(assets, 'CONFIRM ORDER', 420, 80, { gold: true, fontSize: 32 });
        this.confirmBtn.position.set(CONFIRM_X, ROW_Y + ROW_H * 1.5);
        this.confirmBtn.onPress = () => this.onConfirm?.();
        this.addChild(this.confirmBtn);
    }

    resetOrder(enc: EncounterState): void {
        this.order = livingHeroes(enc).map((h) => h.id);
        this.rebuild(enc);
    }

    refresh(enc: EncounterState): void {
        if (!this.order.length) {
            this.resetOrder(enc);
        }
        else {
            this.rebuild(enc);
        }
    }

    private rebuild(enc: EncounterState): void {
        this.list.removeChildren().forEach((c) => c.destroy());
        this.order.forEach(
            (heroId, i) => {
                const hero = getHero(enc, heroId);
                if (!hero) {
                    return;
                }

                const def = CLASS_DEFS[hero.classId];
                const row = new Text({
                    text: `${i + 1}. ${hero.name} — ${def.name} (${hero.queue.length} queued)`,
                    style: { fontFamily: FONT_BODY, fontSize: 27, fill: COLORS.parchment },
                });
                fitText(row, LIST_W);
                row.anchor.set(0, 0.5);
                row.position.set(LIST_X, ROW_Y + i * ROW_H);
                this.list.addChild(row);
                
                if (i > 0) {
                    const up = new Button(this.assets, '↑', 46, 26, { fontSize: 18 });
                    up.position.set(ARROW_X, ROW_Y + i * ROW_H);
                    up.onPress = () => {
                        [this.order[i - 1], this.order[i]] = [this.order[i], this.order[i - 1]];
                        this.onReorder?.(this.order);
                        this.rebuild(enc);
                    };
                    this.list.addChild(up);
                }
            }
        );
    }

}
