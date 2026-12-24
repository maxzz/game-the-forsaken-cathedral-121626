// The boss's visible preparation: rolled dice and named intentions,
// shown before anyone locks so the party can answer it.
import { Container, Text } from "pixi.js";
import { makeDieFace } from "../../../ui/DieFace";
import { Panel, PANEL_INSET } from "../../../ui/Panel";
import { type GameAssets } from "../../../game/assets";
import { COLORS, FONT_BODY } from "../../../game/theme";
import { type EncounterState } from "../../9-state";
import { getHero } from "../../9-state";

const PANEL_W = 640;
const PANEL_X = 360;
const PANEL_TOP = 82;
const DICE_Y = 72;
const ROWS_Y = 138;

export class IntentPanel extends Container {
    private panel: Panel;
    private diceRow = new Container();
    private rowsText: Text;

    constructor(assets: GameAssets) {
        super();
        this.panel = new Panel(assets, PANEL_W, 252, '');
        this.addChild(this.panel);
        this.diceRow.position.set(PANEL_INSET, DICE_Y);
        this.panel.body.addChild(this.diceRow);
        this.rowsText = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 24, fill: COLORS.parchment, lineHeight: 32, wordWrap: true, wordWrapWidth: PANEL_W - PANEL_INSET * 2 },
        });
        this.rowsText.position.set(PANEL_INSET, ROWS_Y);
        this.panel.body.addChild(this.rowsText);
    }

    update(enc: EncounterState, resolvedBossDice: Set<number>): void {
        this.panel.setTitle(`${enc.boss.def.name} prepares…`);
        this.diceRow.removeChildren().forEach((c) => c.destroy());
        enc.boss.dice.forEach(
            (v, i) => {
                const die = makeDieFace(v, 27, { stone: 'obsidian', rimColor: 0xb9a8d8 });
                die.position.set(27 + i * 62, 27);
                die.alpha = resolvedBossDice.has(i) ? 0.45 : 1;
                this.diceRow.addChild(die);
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
        // The window grows with the number of intentions.
        const h = Math.ceil(ROWS_Y + this.rowsText.height + PANEL_INSET - 6);
        this.panel.resize(PANEL_W, h);
        this.panel.position.set(PANEL_X, PANEL_TOP + h / 2);
    }
}
