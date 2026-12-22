// Bridges the three.js dice world into the Pixi stage as a textured sprite.
import { Container, Sprite, Texture, CanvasSource } from "pixi.js";
import { type Vector3 } from "three";
import { DiceWorld } from "./dice-world";

export interface TrayRect { x: number; y: number; w: number; h: number; }

export const TRAY_RECT: TrayRect = { x: 470, y: 548, w: 980, h: 312 };
const SS = 1.5; // supersample for crisp dice on hidpi

//---------------------------------------------------------------------------

export class DiceLayer extends Container {
    readonly world: DiceWorld;
    private source: CanvasSource;
    private texture: Texture;
    readonly sprite: Sprite;
    readonly trayPxW = Math.round(TRAY_RECT.w * SS);
    readonly trayPxH = Math.round(TRAY_RECT.h * SS);

    constructor() {
        super();
        const canvas = document.createElement('canvas');
        this.world = new DiceWorld(canvas, this.trayPxW, this.trayPxH);
        this.source = new CanvasSource({ resource: canvas, width: this.trayPxW, height: this.trayPxH });
        this.texture = new Texture({ source: this.source });
        this.sprite = new Sprite(this.texture);
        this.sprite.position.set(TRAY_RECT.x, TRAY_RECT.y);
        this.sprite.width = TRAY_RECT.w;
        this.sprite.height = TRAY_RECT.h;
        this.addChild(this.sprite);
    }

    /** Project a world (three) point to design coordinates on screen. */
    worldToDesign(world: Vector3): { x: number; y: number; } {
        const px = this.world.projectToTrayPx(world, this.trayPxW, this.trayPxH);
        return {
            x: TRAY_RECT.x + (px.x / this.trayPxW) * TRAY_RECT.w,
            y: TRAY_RECT.y + (px.y / this.trayPxH) * TRAY_RECT.h,
        };
    }

    designToWorld(x: number, y: number): Vector3 {
        return this.world.designToWorld(x, y, TRAY_RECT);
    }

    render(): void {
        this.world.render();
        this.source.update();
    }

    override destroy(_options?: unknown): void {
        this.world.dispose();
        super.destroy();
    }
}
