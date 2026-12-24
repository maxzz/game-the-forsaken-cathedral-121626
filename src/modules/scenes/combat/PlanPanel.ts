// Planning dock: pick a die (tray or chip) and click a card to queue it, or drag
// the die there. A queued die can be dragged on to another free card.
// Queues lock permanently; the planner may reorder their own queue first.
import { Container, Text, type DestroyOptions, type FederatedPointerEvent } from "pixi.js";
import { ActionCard, CARD_H, CARD_W, QUEUED_DIE_POS, QUEUED_DIE_R } from "../../../entities/ActionCard";
import { Button } from "../../../ui/Button";
import { makeDieFace } from "../../../ui/DieFace";
import { fitText } from "../../../ui/fit-text";
import { type GameAssets } from "../../../game/assets";
import { CLASS_DEFS } from "../../0-config";
import { type EncounterState, type HeroState } from "../../9-state";
import { getHero } from "../../9-state";
import { handFor } from "../../encounter";
import { COLORS, FONT_BODY } from "../../../game/theme";
import { killDeep } from "../../../game/motion";

export interface PlanCallbacks {
    onPlanDie(dieIndex: number, cardIndex: number): void;
    /** A die was dragged onto a card; it may already be queued on another one. */
    onDropDie(dieIndex: number, cardIndex: number): void;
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
/** Pointer travel (design px) that turns a press on a die into a drag. */
const DRAG_THRESHOLD = 8;

interface Point { x: number; y: number; }

/** A die being dragged. It lives on the panel because refresh() rebuilds the cards and chips. */
interface DieDrag {
    enc: EncounterState;
    heroId: string;
    dieIndex: number;
    /** Card the die is queued on, or null when it is still free. */
    fromCard: number | null;
    pointerId: number;
    ghost: Container;
    /** Where the ghost first appears. */
    origin: Point;
    start: Point;
    pointer: Point;
    moved: boolean;
    /** Pressed and released without dragging. */
    onTap: (() => void) | null;
}

//---------------------------------------------------------------------------

export class PlanPanel extends Container {
    private cards = new Map<number, ActionCard>();
    private chips = new Container();
    private queueList = new Container();
    private plannerLabel: Text;
    private lockBtn: Button;
    selectedDie: number | null = null;
    private inFlight = new Set<string>();
    private drag: DieDrag | null = null;
    /** Holds the dragged die. The scene places it above the dice tray; it shares the panel's coordinates. */
    readonly dragLayer = new Container();
    // Released anywhere, even off the canvas.
    private onPointerUp = (e: PointerEvent) => this.endDrag(e);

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
        return { x: cardX(cardIndex) + QUEUED_DIE_POS.x, y: CARD_Y + QUEUED_DIE_POS.y };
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

    pressCard(index: number): void {
        this.cards.get(index)?.onPress?.();
    }

    // ---- dragging a die ----------------------------------------------------

    /** Pointer pressed on one of the planner's dice in the tray: select it, and let it be dragged to a card. */
    grabTrayDie(enc: EncounterState, dieIndex: number, e: FederatedPointerEvent): void {
        const hero = enc.plannerId ? getHero(enc, enc.plannerId) : undefined;
        if (!hero || hero.planned[dieIndex]) {
            return;
        }
        const p = e.getLocalPosition(this);
        this.grabFreeDie(enc, hero, dieIndex, { x: p.x, y: p.y }, e);
    }

    private grabFreeDie(enc: EncounterState, hero: HeroState, dieIndex: number, origin: Point, e: FederatedPointerEvent): void {
        this.selectedDie = dieIndex;
        this.startDrag(enc, hero, dieIndex, origin, e, null);
        this.refresh(enc);
    }

    private startDrag(
        enc: EncounterState, hero: HeroState, dieIndex: number, origin: Point,
        e: FederatedPointerEvent, onTap: (() => void) | null,
    ): void {
        if (this.drag) {
            return;
        }
        const fromCard = hero.planned[dieIndex]?.cardIndex ?? null;
        const ghost = makeDieFace(hero.dice[dieIndex], QUEUED_DIE_R, {
            rimColor: CLASS_DEFS[hero.classId].rimColor,
            glowColor: COLORS.goldBright,
        });
        ghost.position.set(origin.x, origin.y);
        ghost.eventMode = 'static';
        ghost.cursor = 'grabbing';
        ghost.on('globalpointermove', (ev: FederatedPointerEvent) => this.moveDrag(ev));
        const p = e.getLocalPosition(this);
        this.drag = {
            enc, heroId: hero.id, dieIndex, fromCard, pointerId: e.pointerId, ghost, origin,
            start: { x: p.x, y: p.y }, pointer: { x: p.x, y: p.y }, moved: false, onTap,
        };
        this.dragLayer.addChild(ghost);
        window.addEventListener('pointerup', this.onPointerUp);
        window.addEventListener('pointercancel', this.onPointerUp);
        this.showDragOnCards(hero);
    }

    private moveDrag(e: FederatedPointerEvent): void {
        const drag = this.drag;
        if (!drag || e.pointerId !== drag.pointerId) {
            return;
        }
        const p = e.getLocalPosition(this);
        drag.pointer = { x: p.x, y: p.y };
        const dx = p.x - drag.start.x;
        const dy = p.y - drag.start.y;
        drag.moved ||= Math.hypot(dx, dy) > DRAG_THRESHOLD;
        drag.ghost.position.set(drag.origin.x + dx, drag.origin.y + dy);
        const hero = getHero(drag.enc, drag.heroId);
        if (hero) {
            this.showDragOnCards(hero);
        }
    }

    private endDrag(e: PointerEvent): void {
        const drag = this.drag;
        if (!drag || e.pointerId !== drag.pointerId) {
            return;
        }
        const target = this.cardAt(drag.pointer);
        this.cancelDrag();
        if (e.type === 'pointerup' && drag.moved && target !== null && target !== drag.fromCard) {
            this.cb.onDropDie(drag.dieIndex, target);
            return;
        }
        // Dropped elsewhere: the die goes back where it came from.
        this.refresh(drag.enc);
        if (e.type === 'pointerup' && !drag.moved) {
            drag.onTap?.();
        }
    }

    /** Drop the drag without changing the plan. */
    cancelDrag(): void {
        window.removeEventListener('pointerup', this.onPointerUp);
        window.removeEventListener('pointercancel', this.onPointerUp);
        const drag = this.drag;
        this.drag = null;
        drag?.ghost.destroy({ children: true });
    }

    private cardAt(p: Point): number | null {
        for (const i of this.cards.keys()) {
            if (Math.abs(p.x - cardX(i)) <= CARD_W / 2 && Math.abs(p.y - CARD_Y) <= CARD_H / 2) {
                return i;
            }
        }
        return null;
    }

    /** Empty the source card, preview the dragged die on free cards, and mark the one under the pointer. */
    private showDragOnCards(hero: HeroState): void {
        const drag = this.drag;
        if (!drag) {
            return;
        }
        const value = hero.dice[drag.dieIndex];
        const over = this.cardAt(drag.pointer);
        for (const [i, card] of this.cards) {
            if (i === drag.fromCard) {
                card.setQueuedDie(value, true);
            } else if (!hero.planned.some((p) => p?.cardIndex === i)) {
                card.setPreviewValue(value);
                card.setSelected(i === over);
            }
        }
    }

    override destroy(options?: DestroyOptions): void {
        this.cancelDrag();
        super.destroy(options);
    }

    refresh(enc: EncounterState): void {
        const hero = enc.plannerId ? getHero(enc, enc.plannerId) : undefined;
        if (this.drag && (hero?.id !== this.drag.heroId || (hero.planned[this.drag.dieIndex]?.cardIndex ?? null) !== this.drag.fromCard)) {
            this.cancelDrag();
        }
        this.plannerLabel.text = hero
            ? `${hero.name} plans · HP ${hero.hp}/${hero.maxHp}${hero.block ? ` · Block ${hero.block}` : ''}`
            : '';
        fitText(this.plannerLabel, PLAN_LEFT.w - 40);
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
                if (queuedIdx >= 0) {
                    card.onDieGrab = (e) => this.startDrag(
                        enc, hero, queuedIdx, this.getCardDesignPos(i), e,
                        () => this.cb.onHint('Drag this die to a free card to change your choice.'),
                    );
                }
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
        // Rebuilt mid-drag: show the drag on the new cards.
        this.showDragOnCards(hero);
    }

    private makeChip(enc: EncounterState, hero: HeroState, i: number, value: number): Container {
        const wrap = new Container();
        const queued = !!hero.planned[i];
        const selected = this.selectedDie === i;
        const face = makeDieFace(value, CHIP_R, {
            rimColor: CLASS_DEFS[hero.classId].rimColor,
            glowColor: selected ? COLORS.goldBright : undefined,
        });
        face.alpha = queued || this.drag?.dieIndex === i ? 0.5 : 1;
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
        wrap.cursor = 'grab';
        wrap.hitArea = { contains: (x: number, y: number) => Math.hypot(x, y) <= CHIP_R + 4 } as never;
        wrap.on('pointerdown', (e: FederatedPointerEvent) => {
            const origin = this.getChipDesignPos(i);
            if (hero.planned[i]) {
                // A click takes the die off its card; a drag moves it to another one.
                this.startDrag(enc, hero, i, origin, e, () => this.cb.onUnplanDie(i));
            } else {
                this.grabFreeDie(enc, hero, i, origin, e);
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
