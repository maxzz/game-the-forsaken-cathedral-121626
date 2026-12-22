// Planning dock: pick a die (tray or chip), click a card to queue it.
// Queues lock permanently; the planner may reorder their own queue first.
import { Container, Graphics, Text } from "pixi.js";
import { ActionCard, CARD_H, CARD_W } from "../../../entities/ActionCard";
import { Button } from "../../../ui/Button";
import { type GameAssets } from "../../../game/assets";
import { CLASS_DEFS } from "../../0-config";
import { type EncounterState, type HeroState } from "../../9-state";
import { getHero } from "../../9-state";
import { handFor } from "../../encounter";
import { COLORS, FONT_BODY } from "../../../game/theme";
import { killDeep } from "../../../game/motion";

export interface PlanCallbacks {
    onPlanDie(dieIndex: number, cardIndex: number): void;
    onUnplanDie(dieIndex: number): void;
    onReorder(dieIndices: number[]): void;
    onLock(): void;
    onHint(msg: string): void;
}

const CHIP_Y = 1024;
const chipX = (i: number) => 88 + i * 84;
const CARD_Y = 958;
const cardX = (i: number) => 528 + i * 184;

//---------------------------------------------------------------------------

export class PlanPanel extends Container {
    private cards = new Map<number, ActionCard>();
    private chips = new Container();
    private queueList = new Container();
    private plannerLabel: Text;
    private lockBtn: Button;
    selectedDie: number | null = null;

    constructor(private assets: GameAssets, private cb: PlanCallbacks) {
        super();
        this.plannerLabel = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 30, fill: COLORS.goldBright, fontWeight: 'bold' },
        });
        this.plannerLabel.position.set(40, 884);
        this.addChild(this.plannerLabel);
        this.addChild(this.chips);
        this.addChild(this.queueList);
        this.lockBtn = new Button(assets, 'LOCK QUEUE', 300, 72, { gold: true, fontSize: 28 });
        this.lockBtn.position.set(1728, 1006);
        this.lockBtn.onPress = () => cb.onLock();
        this.addChild(this.lockBtn);
    }

    getChipDesignPos(dieIndex: number): { x: number; y: number; } {
        return { x: chipX(dieIndex), y: CHIP_Y };
    }

    /** Where a die lands when queued onto a card. */
    getCardDesignPos(cardIndex: number): { x: number; y: number; } {
        return { x: cardX(cardIndex), y: CARD_Y };
    }

    selectDie(dieIndex: number | null): void {
        this.selectedDie = dieIndex;
    }

    pressCard(index: number): void {
        this.cards.get(index)?.onPress?.();
    }

    refresh(enc: EncounterState): void {
        const hero = enc.plannerId ? getHero(enc, enc.plannerId) : undefined;
        this.plannerLabel.text = hero
            ? `${hero.name} plans · HP ${hero.hp}/${hero.maxHp}${hero.block ? ` · Block ${hero.block}` : ''}`
            : '';
        this.chips.removeChildren().forEach((c) => c.destroy());
        // Rebuild action cards for the planner's class.
        for (const [, card] of this.cards) {
            this.removeChild(card);
            card.destroy({ children: true });
        }
        this.cards.clear();
        if (!hero) return;
        if (this.selectedDie === null || hero.planned[this.selectedDie] || hero.dice[this.selectedDie] === undefined) {
            const firstFree = hero.dice.findIndex((_, i) => !hero.planned[i]);
            this.selectedDie = firstFree >= 0 ? firstFree : null;
        }
        const def = CLASS_DEFS[hero.classId];
        const hand = handFor(hero.classId);
        hand.forEach(
            (cardDef, i) => {
                const card = new ActionCard(this.assets, cardDef, i, def.rimColor);
                card.position.set(cardX(i), CARD_Y);
                card.onPress = () => {
                    if (this.selectedDie === null) {
                        this.cb.onHint('Pick one of your dice first (in the tray or below).');
                        return;
                    }
                    this.cb.onPlanDie(this.selectedDie, i);
                };
                const queuedIdx = hero.planned.findIndex((p) => p?.cardIndex === i);
                const queuedValue = queuedIdx >= 0 ? hero.dice[queuedIdx] : null;
                // A queued die previews its own range; otherwise the selected die previews.
                const previewValue = queuedValue ?? (this.selectedDie !== null ? hero.dice[this.selectedDie] ?? null : null);
                card.setSelected(false);
                card.setQueuedDie(queuedValue);
                card.setPreviewValue(previewValue);
                this.cards.set(i, card);
                this.addChild(card);
            }
        );
        // Dice chips
        hero.dice.forEach((v, i) => {
            const chip = this.makeChip(hero, i, v);
            chip.position.set(chipX(i), CHIP_Y);
            this.chips.addChild(chip);
        });
        this.refreshQueueList(enc, hero);
    }

    private makeChip(hero: HeroState, i: number, value: number): Container {
        const wrap = new Container();
        const g = new Graphics();
        const queued = !!hero.planned[i];
        const selected = this.selectedDie === i;
        g.circle(0, 0, 31);
        g.fill({ color: queued ? 0x8a6a2a : selected ? 0xd9a83f : 0x2a2018, alpha: 0.96 });
        g.stroke({ color: queued ? COLORS.goldBright : selected ? 0xffe9a8 : COLORS.gold, width: selected ? 4 : 2.5 });
        wrap.addChild(g);
        const t = new Text({
            text: String(value),
            style: { fontFamily: FONT_BODY, fontSize: 30, fill: queued ? 0x2a1a05 : COLORS.parchment, fontWeight: 'bold' },
        });
        t.anchor.set(0.5);
        wrap.addChild(t);

        if (queued) {
            const cardName = hero.planned[i] ? handFor(hero.classId)[hero.planned[i]!.cardIndex]?.cardName ?? '' : '';
            const small = new Text({
                text: cardName.split(' ')[0],
                style: { fontFamily: FONT_BODY, fontSize: 16, fill: COLORS.goldBright },
            });
            small.anchor.set(0.5, 0);
            small.position.set(0, 34);
            wrap.addChild(small);
        }
        wrap.eventMode = 'static';
        wrap.cursor = 'pointer';
        wrap.hitArea = { contains: (x: number, y: number) => Math.hypot(x, y) <= 34 } as never;
        wrap.on('pointerdown', () => {
            if (hero.planned[i]) {
                this.cb.onUnplanDie(i);
            } else {
                this.selectedDie = i;
                this.cb.onHint('');
            }
        });

        return wrap;
    }

    private displayOrder(hero: HeroState): number[] {
        const plannedIdx = hero.planned.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
        const order = (hero as HeroState & { order?: number[]; }).order;
        if (order && order.length === plannedIdx.length && plannedIdx.every((i) => order.includes(i))) {
            return [...order];
        }
        return plannedIdx;
    }

    private refreshQueueList(enc: EncounterState, hero: HeroState): void {
        void enc;
        this.queueList.removeChildren().forEach((c) => c.destroy());
        const title = new Text({
            text: 'Queue — resolves in this order',
            style: { fontFamily: FONT_BODY, fontSize: 24, fill: COLORS.goldBright, fontWeight: 'bold' },
        });
        title.position.set(1408, 884);
        this.queueList.addChild(title);
        
        const order = this.displayOrder(hero);
        order.forEach(
            (dieIdx, pos) => {
                const cardDef = handFor(hero.classId)[hero.planned[dieIdx]!.cardIndex];
                const row = new Text({
                    text: `${pos + 1}. ${cardDef.cardName} (${hero.dice[dieIdx]})`,
                    style: { fontFamily: FONT_BODY, fontSize: 24, fill: COLORS.parchment },
                });
                row.position.set(1408, 922 + pos * 36);
                this.queueList.addChild(row);
                const up = new Button(this.assets, '↑', 44, 36, { fontSize: 20 });
                up.position.set(1810, 934 + pos * 36);
                up.visible = pos > 0;
                up.onPress = () => this.swap(hero, order, pos, pos - 1);
                this.queueList.addChild(up);
                const down = new Button(this.assets, '↓', 44, 36, { fontSize: 20 });
                down.position.set(1862, 934 + pos * 36);
                down.visible = pos < order.length - 1;
                down.onPress = () => this.swap(hero, order, pos, pos + 1);
                this.queueList.addChild(down);
            }
        );
        
        const unused = hero.dice.length - order.length;
        if (unused > 0) {
            const note = new Text({
                text: `${unused} unspent ${unused === 1 ? 'die' : 'dice'} will be lost.`,
                style: { fontFamily: FONT_BODY, fontSize: 22, fill: COLORS.parchmentDim },
            });
            note.position.set(1408, 922 + order.length * 36);
            this.queueList.addChild(note);
        }
    }

    private swap(_hero: HeroState, order: number[], a: number, b: number): void {
        const next = [...order];
        [next[a], next[b]] = [next[b], next[a]];
        this.cb.onReorder(next);
    }

    dispose(): void {
        killDeep(this);
    }
}
