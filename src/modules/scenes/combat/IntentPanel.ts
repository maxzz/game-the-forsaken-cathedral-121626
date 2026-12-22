// The boss's visible preparation: rolled dice and named intentions,
// shown before anyone locks so the party can answer it.
import { Container, Graphics, Text } from "pixi.js";
import { Panel } from "../../../ui/Panel";
import { type GameAssets } from "../../../game/assets";
import { COLORS, FONT_BODY } from "../../../game/theme";
import { type EncounterState } from "../../9-state";
import { getHero } from "../../9-state";

export class IntentPanel extends Container {
    private diceRow = new Container();
    private rowsText: Text;

    constructor(assets: GameAssets) {
        super();
        const panel = new Panel(assets, 640, 252, '');
        panel.position.set(360, 204);
        this.addChild(panel);
        this.diceRow.position.set(66, 56);
        panel.body.addChild(this.diceRow);
        this.rowsText = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 24, fill: COLORS.parchment, lineHeight: 32, wordWrap: true, wordWrapWidth: 520 },
        });
        this.rowsText.position.set(66, 118);
        panel.body.addChild(this.rowsText);
    }

    update(enc: EncounterState, resolvedBossDice: Set<number>): void {
        // Title via first child panel
        const panel = this.children[0] as Panel;
        panel.setTitle(`${enc.boss.def.name} prepares…`);
        this.diceRow.removeChildren().forEach((c) => c.destroy());
        enc.boss.dice.forEach(
            (v, i) => {
                const g = new Graphics();
                g.circle(26, 26, 25);
                g.fill({ color: resolvedBossDice.has(i) ? 0x4a4238 : 0x241a2e, alpha: 0.95 });
                g.stroke({ color: resolvedBossDice.has(i) ? 0x8a7a5a : 0xb9a8d8, width: 2.5 });
                const t = new Text({
                    text: String(v),
                    style: { fontFamily: FONT_BODY, fontSize: 28, fill: resolvedBossDice.has(i) ? 0x9a8a72 : 0xe8ddff, fontWeight: 'bold' },
                });
                t.anchor.set(0.5);
                t.position.set(26, 27);
                const wrap = new Container();
                wrap.position.set(i * 60, 0);
                wrap.addChild(g, t);
                this.diceRow.addChild(wrap);
            }
        );
        const lines = enc.boss.prepared.map(
            (a) => {
                const done = resolvedBossDice.has(a.dieIndex) ? ' ✓' : '';
                const target = a.targetHeroId ? getHero(enc, a.targetHeroId)?.name ?? '?' : 'self';
                return `${a.label} (${a.die}) at ${target}${done}`;
            }
        );
        const idleText =
            enc.scene.id === 'lakeside'
                ? 'The Guardian stirs in the shallows…'
                : enc.scene.id === 'cave2'
                    ? 'Crystal light gathers in the deep…'
                    : 'The warden broods in the dark…';
        this.rowsText.text = lines.length ? lines.join('\n') : idleText;
    }
}
