// Bridges the three.js dice world into the Pixi stage as a textured sprite.
// The canvas covers VIEW_RECT, an area larger than the tray, so the tray can
// move and dice can fly out over the actions without being clipped.
import { Container, Sprite, Texture, CanvasSource } from "pixi.js";
import gsap from "gsap";
import { type Vector3 } from "three";
import { DiceWorld } from "./dice-world";
import { REDUCED } from "../game/motion";
import { DESIGN_H, DESIGN_W } from "../game/theme";

export interface TrayRect { x: number; y: number; w: number; h: number; }

const TRAY_ASPECT = 312 / 980;

/** Where the tray camera's frame sits while dice are thrown. The tray fills only its middle. */
export const TRAY_RECT: TrayRect = { x: 470, y: 548, w: 980, h: 312 };
/**
 * The same frame (same aspect) once the throw is over: a smaller board under the planner's dice.
 * The visible board is about a third of the frame's width, so the frame is wider than the window around it.
 */
const PLAN_TRAY_W = 880;
const PLAN_TRAY_H = PLAN_TRAY_W * TRAY_ASPECT;
const PLAN_TRAY_CENTER = { x: 960, y: 354 };
export const TRAY_PLAN_RECT: TrayRect = {
    x: PLAN_TRAY_CENTER.x - PLAN_TRAY_W / 2,
    y: PLAN_TRAY_CENTER.y - PLAN_TRAY_H / 2,
    w: PLAN_TRAY_W,
    h: PLAN_TRAY_H,
};
/** Design-space area the canvas covers: the throw, the planning board, and the actions. */
const VIEW_RECT: TrayRect = { x: 0, y: 0, w: DESIGN_W, h: DESIGN_H };
const SS = 1.5; // supersample for crisp dice on hidpi

//---------------------------------------------------------------------------

export class DiceLayer extends Container {
    readonly world: DiceWorld;
    private source: CanvasSource;
    private texture: Texture;
    readonly sprite: Sprite;
    private trayRect: TrayRect = { ...TRAY_RECT };

    constructor() {
        super();
        const pxW = Math.round(VIEW_RECT.w * SS);
        const pxH = Math.round(VIEW_RECT.h * SS);
        const canvas = document.createElement('canvas');
        this.world = new DiceWorld(canvas, pxW, pxH, TRAY_RECT.w / TRAY_RECT.h);
        this.source = new CanvasSource({ resource: canvas, width: pxW, height: pxH });
        this.texture = new Texture({ source: this.source });
        this.sprite = new Sprite(this.texture);
        this.sprite.position.set(VIEW_RECT.x, VIEW_RECT.y);
        this.sprite.width = VIEW_RECT.w;
        this.sprite.height = VIEW_RECT.h;
        this.addChild(this.sprite);
        this.applyTrayRect();
    }

    /** Put the tray at a rect immediately. */
    setTrayRect(rect: TrayRect): void {
        gsap.killTweensOf(this.trayRect);
        Object.assign(this.trayRect, rect);
        this.applyTrayRect();
    }

    /** Slide the tray to a rect; resolves on arrival. */
    async slideTrayTo(rect: TrayRect): Promise<void> {
        if (REDUCED) {
            this.setTrayRect(rect);
            return;
        }
        await gsap.to(this.trayRect, {
            ...rect,
            duration: 0.6,
            ease: 'power2.inOut',
            overwrite: true,
            onUpdate: () => this.applyTrayRect(),
        });
    }

    private applyTrayRect(): void {
        this.world.setFrame(this.trayRect, VIEW_RECT);
    }

    /** Project a world (three) point to design coordinates on screen. */
    worldToDesign(world: Vector3): { x: number; y: number; } {
        const p = this.world.projectToView(world);
        return { x: VIEW_RECT.x + p.x * VIEW_RECT.w, y: VIEW_RECT.y + p.y * VIEW_RECT.h };
    }

    /** World point that appears at a design-space point, at the same camera depth as `depthOf`. */
    designToWorld(x: number, y: number, depthOf: Vector3): Vector3 {
        return this.world.viewToWorld((x - VIEW_RECT.x) / VIEW_RECT.w, (y - VIEW_RECT.y) / VIEW_RECT.h, depthOf);
    }

    render(): void {
        this.world.render();
        this.source.update();
    }

    override destroy(_options?: unknown): void {
        gsap.killTweensOf(this.trayRect);
        this.world.dispose();
        super.destroy();
    }
}
