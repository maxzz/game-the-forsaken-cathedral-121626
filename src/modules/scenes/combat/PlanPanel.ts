// Planning dock: pick a die (tray or chip) and click an action to queue it, or drag
// the die there. A queued die can be dragged on to another free action.
// Once every die has an action, the Next button locks the plan for good.
import gsap from "gsap";
import { Container, Graphics, Text, type DestroyOptions, type FederatedPointerEvent } from "pixi.js";
import { Action, actionHeight, actionWidth, queuedDiePos, queuedDieRadius } from "../../../entities/Action";
import { drawHealthBar } from "../../../entities/HealthPlate";
import { Button } from "../../../ui/Button";
import { makeDieFace } from "../../../ui/DieFace";
import { fitText } from "../../../ui/fit-text";
import { PANEL_INSET } from "../../../ui/Panel";
import { type GameAssets } from "../../../game/assets";
import { CLASS_DEFS } from "../../0-config";
import { type EncounterState, type HeroState } from "../../9-state";
import { getHero } from "../../9-state";
import { actionsFor, isPlanComplete } from "../../encounter";
import { statusName } from "../../8-statuses";
import { isClassicActionCards } from "../../../game/action-style";
import { COLORS, DESIGN_W, FONT_BODY } from "../../../game/theme";
import { PARCHMENT_CARD_GAP } from "../../../ui/parchment-size";
import { dur, killDeep } from "../../../game/motion";

export interface PlanCallbacks {
    onPlanDie(dieIndex: number, actionIndex: number): void;
    /** A die was dragged onto an action; it may already be queued on another one. */
    onDropDie(dieIndex: number, actionIndex: number): void;
    onUnplanDie(dieIndex: number): void;
    onLock(): void;
    onHint(msg: string): void;
}

// Top-center window, from top to bottom: planner name, health bar, statuses, dice,
// the scaled board (TRAY_PLAN_RECT), then the prompt or the Next button.
export const PLAN_TOP = { x: 760, y: 86, w: 400, h: 470 };

const CENTER_X = PLAN_TOP.x + PLAN_TOP.w / 2;
const CONTENT_W = PLAN_TOP.w - PANEL_INSET * 2;
const NAME_Y = 134;
const HEALTH_Y = 160;
const HEALTH_W = 240;
const STATUS_Y = 196;
const CHIP_R = 46;
const CHIP_Y = 272;
const CHIP_GAP = 136;
const FOOTER_Y = 490;
/** Distance between dice; more than three move closer together to stay inside the window. */
const chipGap = (count: number) => Math.min(CHIP_GAP, (CONTENT_W - CHIP_R * 2) / Math.max(count - 1, 1));
const chipX = (i: number, count: number) => {
    return CENTER_X + (i - (Math.max(count, 1) - 1) / 2) * chipGap(count);
};
const ACTION_BOTTOM = 1068;
const CLASSIC_ACTION_LEFT = 508;
const CLASSIC_ACTION_GAP = 10;
const actionY = () => ACTION_BOTTOM - actionHeight() / 2;
const actionX = (i: number) => {
    const w = actionWidth();
    if (isClassicActionCards()) {
        return CLASSIC_ACTION_LEFT + w / 2 + i * (w + CLASSIC_ACTION_GAP);
    }
    const total = 5 * w + 4 * PARCHMENT_CARD_GAP;
    const left = (DESIGN_W - total) / 2;
    return left + w / 2 + i * (w + PARCHMENT_CARD_GAP);
};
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
    private plannerLabel: Text;
    private healthBar = new Graphics();
    private statusLabel: Text;
    private prompt: Text;
    private nextBtn: Button;
    private isReady = false;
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
        this.plannerLabel.anchor.set(0.5);
        this.plannerLabel.position.set(CENTER_X, NAME_Y);
        this.healthBar.position.set(CENTER_X - HEALTH_W / 2, HEALTH_Y);
        this.addChild(this.plannerLabel, this.healthBar);
        this.statusLabel = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 20, fill: COLORS.parchment },
        });
        this.statusLabel.anchor.set(0.5);
        this.statusLabel.position.set(CENTER_X, STATUS_Y);
        this.addChild(this.statusLabel);
        this.addChild(this.chips);
        this.prompt = new Text({
            text: 'Select an action for each die.',
            style: { fontFamily: FONT_BODY, fontSize: 24, fill: COLORS.parchment },
        });
        fitText(this.prompt, CONTENT_W);
        this.prompt.anchor.set(0.5);
        this.prompt.position.set(CENTER_X, FOOTER_Y);
        this.nextBtn = new Button(assets, 'NEXT', 200, 60, { gold: true, fontSize: 28 });
        this.nextBtn.position.set(CENTER_X, FOOTER_Y);
        this.nextBtn.onPress = () => cb.onLock();
        this.addChild(this.prompt, this.nextBtn);
        this.setReady(false, true);
    }

    /** Blend between the prompt and the Next button. */
    private setReady(isReady: boolean, isInstant = false): void {
        if (isReady === this.isReady && !isInstant) {
            return;
        }
        this.isReady = isReady;
        // A button that is fading out must not take clicks.
        this.nextBtn.eventMode = isReady ? 'static' : 'none';
        const [shown, hidden] = isReady ? [this.nextBtn, this.prompt] : [this.prompt, this.nextBtn];
        gsap.killTweensOf([shown, hidden]);
        shown.visible = true;
        if (isInstant) {
            shown.alpha = 1;
            hidden.alpha = 0;
            hidden.visible = false;
            return;
        }
        gsap.to(hidden, { alpha: 0, duration: dur(0.2), ease: 'power1.in', onComplete: () => { hidden.visible = false; } });
        gsap.to(shown, { alpha: 1, duration: dur(0.3), delay: dur(0.18), ease: 'power1.out' });
    }

    /** Planning is over: drop any drag, and start the next round from the prompt. */
    close(): void {
        this.cancelDrag();
        this.setReady(false, true);
    }

    getChipDesignPos(dieIndex: number): { x: number; y: number; } {
        return { x: chipX(dieIndex, this.diceCount), y: CHIP_Y };
    }

    /** Where a die lands when queued onto an action. */
    getActionDesignPos(actionIndex: number): { x: number; y: number; } {
        const die = queuedDiePos();
        return { x: actionX(actionIndex) + die.x, y: actionY() + die.y };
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
        const ghost = makeDieFace(hero.dice[dieIndex], queuedDieRadius(), {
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
            if (Math.abs(p.x - actionX(i)) <= actionWidth() / 2 && Math.abs(p.y - actionY()) <= actionHeight() / 2) {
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
        fitText(this.plannerLabel, CONTENT_W);
        fitText(this.statusLabel, CONTENT_W);
        this.healthBar.clear();
        if (hero) {
            drawHealthBar(this.healthBar, HEALTH_W, hero.hp, hero.maxHp);
        }
        this.setReady(!!hero && isPlanComplete(hero));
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
                action.position.set(actionX(i), actionY());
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

    dispose(): void {
        killDeep(this);
    }
}

/** Block and statuses such as bleeding; empty for most turns. */
function plannerStatus(hero: HeroState): string {
    const parts: string[] = [];
    if (hero.block) {
        parts.push(`Block ${hero.block}`);
    }
    for (const status of hero.statuses) {
        parts.push(statusName(status.id));
    }
    return parts.join(' · ');
}
