// Fixed 1920x1080 design space, letterboxed and centred to fit the whole
// window at any aspect. Text is created at design resolution so scaling the
// stage keeps glyphs crisp; DOM overlays (text fields) map through here.
import type { Container } from 'pixi.js';
import { DESIGN_W, DESIGN_H } from './theme';

export class Viewport {
    scale = 1;
    offsetX = 0;
    offsetY = 0;
    private listeners = new Set<() => void>();

    constructor(private stage: Container) { }

    fit(winW: number, winH: number): void {
        this.scale = Math.min(winW / DESIGN_W, winH / DESIGN_H);
        this.offsetX = (winW - DESIGN_W * this.scale) / 2;
        this.offsetY = (winH - DESIGN_H * this.scale) / 2;
        this.stage.scale.set(this.scale);
        this.stage.position.set(this.offsetX, this.offsetY);
        for (const fn of this.listeners) {
            fn();
        }
    }

    onResize(fn: () => void): void {
        this.listeners.add(fn);
    }

    /** Design coords -> client pixels (for DOM overlays). */
    toClient(designX: number, designY: number): { x: number; y: number; } {
        return { x: this.offsetX + designX * this.scale, y: this.offsetY + designY * this.scale };
    }
}
