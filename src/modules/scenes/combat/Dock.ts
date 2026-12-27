// Bottom dock: shows exactly one phase panel at a time.
import { Container, Graphics } from "pixi.js";
import { COLORS } from "../../../game/theme";
import { RollPanel } from "./RollPanel";
import { Panel } from "../../../ui/Panel";
import { PLAN_RIGHT, PLAN_TOP, PlanPanel, type PlanCallbacks } from "./PlanPanel";
import { ConfirmPanel } from "./ConfirmPanel";
import { ResolvePanel } from "./ResolvePanel";
import { type GameAssets } from "../../../game/assets";
import { type EncounterState } from "../../9-state";

export interface DockCallbacks extends PlanCallbacks {
    onRoll(): void;
    onConfirm(): void;
    onStep(): void;
    onResolveAll(): void;
}

export class Dock extends Container {
    private backing = new Graphics();
    private backingIsPlan: boolean | null = null;
    /** Framed window behind the planner's name, dice, and board. */
    private planWindow: Panel;
    readonly rollPanel: RollPanel;
    readonly planPanel: PlanPanel;
    readonly confirmPanel: ConfirmPanel;
    readonly resolvePanel: ResolvePanel;

    constructor(assets: GameAssets, cb: DockCallbacks) {
        super();
        this.planWindow = new Panel(assets, PLAN_TOP.w, PLAN_TOP.h, '', 'slim');
        this.planWindow.position.set(PLAN_TOP.x + PLAN_TOP.w / 2, PLAN_TOP.y + PLAN_TOP.h / 2);
        this.addChild(this.backing, this.planWindow);
        this.drawBacking(false);
        this.rollPanel = new RollPanel(assets);
        this.rollPanel.rollBtn.onPress = () => cb.onRoll();
        this.planPanel = new PlanPanel(assets, cb);
        this.confirmPanel = new ConfirmPanel(assets);
        this.confirmPanel.onConfirm = () => cb.onConfirm();
        this.confirmPanel.onReorder = (order) => {
            void order; // scene applies via rules when refreshing
        };
        this.resolvePanel = new ResolvePanel(assets);
        this.resolvePanel.stepBtn.onPress = () => cb.onStep();
        this.resolvePanel.allBtn.onPress = () => cb.onResolveAll();
        this.addChild(this.rollPanel, this.planPanel, this.confirmPanel, this.resolvePanel);
    }

    /** Dark backing so dock text reads over the bright cave floor. */
    private drawBacking(isPlan: boolean): void {
        if (this.backingIsPlan === isPlan) {
            return;
        }
        this.backingIsPlan = isPlan;
        this.planWindow.visible = isPlan;
        // Planning only backs the queue here; its window and actions bring their own background.
        const areas = isPlan ? [PLAN_RIGHT] : [{ x: 14, y: 848, w: 1892, h: 220 }];
        const g = this.backing;
        g.clear();
        for (const { x, y, w, h } of areas) {
            g.roundRect(x, y, w, h, 18);
            g.fill({ color: 0x0d0906, alpha: isPlan ? 0.78 : 0.62 });
            g.rect(x, y + 20, w, 3);
            g.fill({ color: COLORS.gold, alpha: 0.6 });
        }
    }

    showPhase(enc: EncounterState, rolling = false): void {
        this.drawBacking(enc.phase === 'plan');
        // Hide the roll button for the whole throw so it cannot be pressed again.
        this.rollPanel.visible = enc.phase === 'roll' && !rolling;
        this.planPanel.visible = enc.phase === 'plan';
        this.confirmPanel.visible = enc.phase === 'confirm';
        this.resolvePanel.visible = enc.phase === 'resolve';
        if (enc.phase === 'plan') {
            this.planPanel.refresh(enc);
        } else {
            this.planPanel.cancelDrag();
        }
        if (enc.phase === 'confirm') {
            this.confirmPanel.refresh(enc);
        }
    }
}
