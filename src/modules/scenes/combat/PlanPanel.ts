// Planning dock: pick a die (tray or chip), click a card to queue it.
// Queues lock permanently; the planner may reorder their own queue first.
import { Container, Text } from "pixi.js";
import { ActionCard, ART_CENTER_Y, CARD_H, CARD_W } from "../../../entities/ActionCard";
import { Button } from "../../../ui/Button";
import { makeDieFace } from "../../../ui/DieFace";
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

// Left column: planner and dice above the tray. Right column: the queue.
export const PLAN_LEFT = { x: 14, y: 760, w: 480, h: 308 };
export const PLAN_RIGHT = { x: 1642, y: 760, w: 264, h: 308 };

const CHIP_R = 34;
const CHIP_Y = 868;
const chipX = (i: number) => 76 + i * 92;
const CARD_Y = 1068 - CARD_H / 2;
const cardX = (i: number) => 508 + CARD_W / 2 + i * (CARD_W + 10);
const QUEUE_X = PLAN_RIGHT.x + 16;
const QUEUE_Y = 874;
const QUEUE_ROW = 54;

//---------------------------------------------------------------------------

export class PlanPanel extends Container {
    private cards = new Map<number, ActionCard>();
    private chips = new Container();
    private queueList = new Container();
    private plannerLabel: Text;
    private lockBtn: Button;
    selectedDie: number | null = null;
    private inFlight = new Set<string>();

    constructor(private assets: GameAssets, private cb: PlanCallbacks) {
        super();
        this.plannerLabel = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 27, fill: COLORS.goldBright, fontWeight: 'bold' },
        });
        this.plannerLabel.position.set(34, 792);
        this.addChild(this.plannerLabel);
        this.addChild(this.chips);
        this.addChild(this.queueList);
        this.lockBtn = new Button(assets, 'LOCK QUEUE', 232, 62, { gold: true, fontSize: 26 });
        this.lockBtn.position.set(PLAN_RIGHT.x + PLAN_RIGHT.w / 2, 1024);
        this.lockBtn.onPress = () => cb.onLock();
        this.addChild(this.lockBtn);
    }

    getChipDesignPos(dieIndex: number): { x: number; y: number; } {
        return { x: chipX(dieIndex), y: CHIP_Y };
    }

    /** Where a die lands when queued onto a card. */
    getCardDesignPos(cardIndex: number): { x: number; y: number; } {
        return { x: cardX(cardIndex), y: CARD_Y + ART_CENTER_Y };
    }

    /** While a die flies to its card, the card waits to show the die's face. */
    setDieInFlight(heroId: string, dieIndex: number, isInFlight: boolean): void {
        const key = `${heroId}:${dieIndex}`;
        if (isInFlight) {
            this.inFlight.add(key);
        } else {
            this.inFlight.delete(key);
        }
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
                card.setQueuedDie(queuedValue, this.inFlight.has(`${hero.id}:${queuedIdx}`));
                card.setPreviewValue(previewValue);
                this.cards.set(i, card);
                this.addChild(card);
            }
        );
        // Dice chips
        hero.dice.forEach((v, i) => {
            const chip = this.makeChip(enc, hero, i, v);
            chip.position.set(chipX(i), CHIP_Y);
            this.chips.addChild(chip);
        });
        this.refreshQueueList(enc, hero);
    }

    private makeChip(enc: EncounterState, hero: HeroState, i: number, value: number): Container {
        const wrap = new Container();
        const queued = !!hero.planned[i];
        const selected = this.selectedDie === i;
        const face = makeDieFace(value, CHIP_R, {
            rimColor: CLASS_DEFS[hero.classId].rimColor,
            glowColor: selected ? COLORS.goldBright : undefined,
        });
        face.alpha = queued ? 0.5 : 1;
        wrap.addChild(face);

        if (queued) {
            const cardName = hero.planned[i] ? handFor(hero.classId)[hero.planned[i]!.cardIndex]?.cardName ?? '' : '';
            const small = new Text({
                text: cardName,
                style: { fontFamily: FONT_BODY, fontSize: 16, fill: COLORS.goldBright },
            });
            small.anchor.set(0.5, 0);
            small.position.set(0, CHIP_R + 2);
            wrap.addChild(small);
        }
        wrap.eventMode = 'static';
        wrap.cursor = 'pointer';
        wrap.hitArea = { contains: (x: number, y: number) => Math.hypot(x, y) <= CHIP_R + 4 } as never;
        wrap.on('pointerdown', () => {
            if (hero.planned[i]) {
                this.cb.onUnplanDie(i);
            } else {
                this.selectedDie = i;
                this.cb.onHint('');
                this.refresh(enc);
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
            style: { fontFamily: FONT_BODY, fontSize: 21, fill: COLORS.goldBright, fontWeight: 'bold', wordWrap: true, wordWrapWidth: PLAN_RIGHT.w - 32 },
        });
        title.position.set(QUEUE_X, 790);
        this.queueList.addChild(title);
        
        const order = this.displayOrder(hero);
        order.forEach(
            (dieIdx, pos) => {
                const cardDef = handFor(hero.classId)[hero.planned[dieIdx]!.cardIndex];
                const rowY = QUEUE_Y + pos * QUEUE_ROW;
                const die = makeDieFace(hero.dice[dieIdx], 20, { rimColor: CLASS_DEFS[hero.classId].rimColor });
                die.position.set(QUEUE_X + 42, rowY);
                this.queueList.addChild(die);
                const place = new Text({
                    text: `${pos + 1}.`,
                    style: { fontFamily: FONT_BODY, fontSize: 22, fill: COLORS.parchment },
                });
                place.anchor.set(0, 0.5);
                place.position.set(QUEUE_X, rowY);
                this.queueList.addChild(place);
                const row = new Text({
                    text: cardDef.cardName,
                    style: { fontFamily: FONT_BODY, fontSize: 20, fill: COLORS.parchment, wordWrap: true, wordWrapWidth: 96 },
                });
                row.anchor.set(0, 0.5);
                row.position.set(QUEUE_X + 70, rowY);
                this.queueList.addChild(row);
                const up = new Button(this.assets, '↑', 34, 34, { fontSize: 20 });
                // A lone arrow sits at the right edge.
                up.position.set(pos < order.length - 1 ? 1844 : 1882, rowY);
                up.visible = pos > 0;
                up.onPress = () => this.swap(hero, order, pos, pos - 1);
                this.queueList.addChild(up);
                const down = new Button(this.assets, '↓', 34, 34, { fontSize: 20 });
                down.position.set(1882, rowY);
                down.visible = pos < order.length - 1;
                down.onPress = () => this.swap(hero, order, pos, pos + 1);
                this.queueList.addChild(down);
            }
        );
        
        const unused = hero.dice.length - order.length;
        if (unused > 0) {
            const note = new Text({
                text: `${unused} unspent ${unused === 1 ? 'die' : 'dice'} will be lost.`,
                style: { fontFamily: FONT_BODY, fontSize: 20, fill: COLORS.parchmentDim },
            });
            note.position.set(QUEUE_X, QUEUE_Y - 14 + order.length * QUEUE_ROW);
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
