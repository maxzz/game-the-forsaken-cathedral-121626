// Planning dock: pick a die (tray or chip) and click an action to queue it, or drag
// the die there. A queued die can be dragged on to another free action.
// Queues lock permanently; the planner may reorder their own queue first.
import { Container, Text, type DestroyOptions, type FederatedPointerEvent } from "pixi.js";
import { Action, ACTION_H, ACTION_W, QUEUED_DIE_POS, QUEUED_DIE_R } from "../../../entities/Action";
import { Button } from "../../../ui/Button";
import { makeDieFace } from "../../../ui/DieFace";
import { fitText } from "../../../ui/fit-text";
import { PANEL_INSET } from "../../../ui/Panel";
import { type GameAssets } from "../../../game/assets";
import { CLASS_DEFS } from "../../0-config";
import { type EncounterState, type HeroState } from "../../9-state";
import { getHero } from "../../9-state";
import { actionsFor } from "../../encounter";
import { statusName } from "../../8-statuses";
import { COLORS, FONT_BODY } from "../../../game/theme";
import { killDeep } from "../../../game/motion";

export interface PlanCallbacks {
    onPlanDie(dieIndex: number, actionIndex: number): void;
    /** A die was dragged onto an action; it may already be queued on another one. */
    onDropDie(dieIndex: number, actionIndex: number): void;
    onUnplanDie(dieIndex: number): void;
    onReorder(dieIndices: number[]): void;
    onLock(): void;
    onHint(msg: string): void;
}

// Top-center window: planner name and status, dice, then the scaled board (TRAY_PLAN_RECT). Right column: the queue.
export const PLAN_TOP = { x: 760, y: 86, w: 400, h: 350 };
export const PLAN_RIGHT = { x: 1642, y: 760, w: 264, h: 308 };

const HEADER_Y = PLAN_TOP.y + 50;
const HEADER_W = PLAN_TOP.w - PANEL_INSET * 2;
const CHIP_R = 40;
const CHIP_Y = 224;
const CHIP_GAP = 120;
/** Distance between dice; more than three move closer together to stay inside the window. */
const chipGap = (count: number) => Math.min(CHIP_GAP, (HEADER_W - CHIP_R * 2) / Math.max(count - 1, 1));
const chipX = (i: number, count: number) => {
    const cx = PLAN_TOP.x + PLAN_TOP.w / 2;
    return cx + (i - (Math.max(count, 1) - 1) / 2) * chipGap(count);
};
const ACTION_Y = 1068 - ACTION_H / 2;
const actionX = (i: number) => 508 + ACTION_W / 2 + i * (ACTION_W + 10);
const QUEUE_X = PLAN_RIGHT.x + 16;
const QUEUE_Y = 874;
const QUEUE_ROW = 54;
/** Pointer travel (design px) that turns a press on a die into a drag. */
const DRAG_THRESHOLD = 8;

interface Point { x: number; y: number; }

/** A die being dragged. It lives on the panel because refresh() rebuilds the actions and chips. */
interface DieDrag {
    enc: EncounterState;
    heroId: string;
    dieIndex: number;
    /** Action the die is queued on, or null when it is still free. */
    fromAction: number | null;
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
    private actions = new Map<number, Action>();
    private chips = new Container();
    private queueList = new Container();
    private plannerLabel: Text;
    private statusLabel: Text;
    private lockBtn: Button;
    selectedDie: number | null = null;
    private diceCount = 2;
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
            style: { fontFamily: FONT_BODY, fontSize: 34, fill: COLORS.goldBright, fontWeight: 'bold' },
        });
        this.plannerLabel.anchor.set(0, 0.5);
        this.plannerLabel.position.set(PLAN_TOP.x + PANEL_INSET, HEADER_Y);
        this.addChild(this.plannerLabel);
        this.statusLabel = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 24, fill: COLORS.parchment, fontWeight: 'bold' },
        });
        this.statusLabel.anchor.set(1, 0.5);
        this.statusLabel.position.set(PLAN_TOP.x + PLAN_TOP.w - PANEL_INSET, HEADER_Y);
        this.addChild(this.statusLabel);
        this.addChild(this.chips);
        this.addChild(this.queueList);
        this.lockBtn = new Button(assets, 'LOCK QUEUE', 232, 62, { gold: true, fontSize: 26 });
        this.lockBtn.position.set(PLAN_RIGHT.x + PLAN_RIGHT.w / 2, 1024);
        this.lockBtn.onPress = () => cb.onLock();
        this.addChild(this.lockBtn);
    }

    getChipDesignPos(dieIndex: number): { x: number; y: number; } {
        return { x: chipX(dieIndex, this.diceCount), y: CHIP_Y };
    }

    /** Where a die lands when queued onto an action. */
    getActionDesignPos(actionIndex: number): { x: number; y: number; } {
        return { x: actionX(actionIndex) + QUEUED_DIE_POS.x, y: ACTION_Y + QUEUED_DIE_POS.y };
    }

    /** While a die flies to its action, the action waits to show the die's face. */
    setDieInFlight(heroId: string, dieIndex: number, isInFlight: boolean): void {
        const key = `${heroId}:${dieIndex}`;
        if (isInFlight) {
            this.inFlight.add(key);
        } else {
            this.inFlight.delete(key);
        }
    }

    pressAction(index: number): void {
        this.actions.get(index)?.onPress?.();
    }

    // ---- dragging a die ----------------------------------------------------

    /** Pointer pressed on one of the planner's dice in the tray: select it, and let it be dragged to an action. */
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
        const fromAction = hero.planned[dieIndex]?.actionIndex ?? null;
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
            enc, heroId: hero.id, dieIndex, fromAction, pointerId: e.pointerId, ghost, origin,
            start: { x: p.x, y: p.y }, pointer: { x: p.x, y: p.y }, moved: false, onTap,
        };
        this.dragLayer.addChild(ghost);
        window.addEventListener('pointerup', this.onPointerUp);
        window.addEventListener('pointercancel', this.onPointerUp);
        this.showDragOnActions(hero);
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
            this.showDragOnActions(hero);
        }
    }

    private endDrag(e: PointerEvent): void {
        const drag = this.drag;
        if (!drag || e.pointerId !== drag.pointerId) {
            return;
        }
        const target = this.actionAt(drag.pointer);
        this.cancelDrag();
        if (e.type === 'pointerup' && drag.moved && target !== null && target !== drag.fromAction) {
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

    private actionAt(p: Point): number | null {
        for (const i of this.actions.keys()) {
            if (Math.abs(p.x - actionX(i)) <= ACTION_W / 2 && Math.abs(p.y - ACTION_Y) <= ACTION_H / 2) {
                return i;
            }
        }
        return null;
    }

    /** Empty the source action, preview the dragged die on free actions, and mark the one under the pointer. */
    private showDragOnActions(hero: HeroState): void {
        const drag = this.drag;
        if (!drag) {
            return;
        }
        const value = hero.dice[drag.dieIndex];
        const over = this.actionAt(drag.pointer);
        for (const [i, action] of this.actions) {
            if (i === drag.fromAction) {
                action.setQueuedDie(value, true);
            } else if (!hero.planned.some((p) => p?.actionIndex === i)) {
                action.setPreviewValue(value);
                action.setSelected(i === over);
            }
        }
    }

    override destroy(options?: DestroyOptions): void {
        this.cancelDrag();
        super.destroy(options);
    }

    refresh(enc: EncounterState): void {
        const hero = enc.plannerId ? getHero(enc, enc.plannerId) : undefined;
        if (this.drag && (hero?.id !== this.drag.heroId || (hero.planned[this.drag.dieIndex]?.actionIndex ?? null) !== this.drag.fromAction)) {
            this.cancelDrag();
        }
        this.plannerLabel.text = hero ? hero.name : '';
        this.statusLabel.text = hero ? plannerStatus(hero) : '';
        // Plain HP keeps its size; a long name or a list of statuses shrinks to share the row.
        fitText(this.statusLabel, HEADER_W * 0.5);
        fitText(this.plannerLabel, HEADER_W - this.statusLabel.width - 16);
        this.diceCount = hero?.dice.length ?? 2;
        this.chips.removeChildren().forEach((c) => c.destroy());
        // Rebuild actions for the planner's class.
        for (const [, action] of this.actions) {
            this.removeChild(action);
            action.destroy({ children: true });
        }
        this.actions.clear();
        if (!hero) return;
        if (this.selectedDie === null || hero.planned[this.selectedDie] || hero.dice[this.selectedDie] === undefined) {
            const firstFree = hero.dice.findIndex((_, i) => !hero.planned[i]);
            this.selectedDie = firstFree >= 0 ? firstFree : null;
        }
        const def = CLASS_DEFS[hero.classId];
        const actions = actionsFor(hero.classId);
        actions.forEach(
            (actionDef, i) => {
                const action = new Action(this.assets, actionDef, i, def.rimColor);
                action.position.set(actionX(i), ACTION_Y);
                action.onPress = () => {
                    if (this.selectedDie === null) {
                        this.cb.onHint('Pick one of your dice first.');
                        return;
                    }
                    this.cb.onPlanDie(this.selectedDie, i);
                };
                const queuedIdx = hero.planned.findIndex((p) => p?.actionIndex === i);
                const queuedValue = queuedIdx >= 0 ? hero.dice[queuedIdx] : null;
                // A queued die previews its own range; otherwise the selected die previews.
                const previewValue = queuedValue ?? (this.selectedDie !== null ? hero.dice[this.selectedDie] ?? null : null);
                action.setSelected(false);
                action.setQueuedDie(queuedValue, this.inFlight.has(`${hero.id}:${queuedIdx}`));
                action.setPreviewValue(previewValue);
                if (queuedIdx >= 0) {
                    action.onDieGrab = (e) => this.startDrag(
                        enc, hero, queuedIdx, this.getActionDesignPos(i), e,
                        () => this.cb.onHint('Drag this die to a free action to change your choice.'),
                    );
                }
                this.actions.set(i, action);
                this.addChild(action);
            }
        );
        // Dice chips
        hero.dice.forEach((v, i) => {
            const chip = this.makeChip(enc, hero, i, v);
            chip.position.set(chipX(i, hero.dice.length), CHIP_Y);
            this.chips.addChild(chip);
        });
        this.refreshQueueList(enc, hero);
        // Rebuilt mid-drag: show the drag on the new actions.
        this.showDragOnActions(hero);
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
            const actionName = hero.planned[i] ? actionsFor(hero.classId)[hero.planned[i]!.actionIndex]?.actionName ?? '' : '';
            const small = new Text({
                text: actionName,
                style: { fontFamily: FONT_BODY, fontSize: 20, fill: COLORS.goldBright },
            });
            fitText(small, chipGap(hero.dice.length) - 8);
            small.anchor.set(0.5, 0);
            small.position.set(0, CHIP_R + 4);
            wrap.addChild(small);
        }
        wrap.eventMode = 'static';
        wrap.cursor = 'grab';
        wrap.hitArea = { contains: (x: number, y: number) => Math.hypot(x, y) <= CHIP_R + 4 } as never;
        wrap.on('pointerdown', (e: FederatedPointerEvent) => {
            const origin = this.getChipDesignPos(i);
            if (hero.planned[i]) {
                // A click takes the die off its action; a drag moves it to another one.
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
                const actionDef = actionsFor(hero.classId)[hero.planned[dieIdx]!.actionIndex];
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
                    text: actionDef.actionName,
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

function plannerStatus(hero: HeroState): string {
    const parts = [`HP ${hero.hp}/${hero.maxHp}`];
    if (hero.block) {
        parts.push(`Block ${hero.block}`);
    }
    for (const status of hero.statuses) {
        parts.push(statusName(status.id));
    }
    return parts.join(' · ');
}
