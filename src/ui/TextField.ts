// DOM-backed text input positioned over the canvas through the Viewport
// transform, so names stay crisp and editable at any window size.
import type { Viewport } from '../game/viewport';
import { FONT_BODY } from '../game/theme';

export class TextField {
    readonly el: HTMLInputElement;
    private designX = 0;
    private designY = 0;
    private designW = 300;
    private designH = 56;

    constructor(private viewport: Viewport, placeholder = '') {
        this.el = document.createElement('input');
        this.el.type = 'text';
        this.el.placeholder = placeholder;
        this.el.maxLength = 18;
        this.el.spellcheck = false;
        this.el.style.cssText = [
            'position:fixed',
            'background:rgba(18,13,8,0.88)',
            'border:2px solid #c9973f',
            'border-radius:10px',
            'color:#f3e5c3',
            `font-family:${FONT_BODY}`,
            'font-weight:700',
            'text-align:center',
            'outline:none',
            'z-index:20',
            'box-sizing:border-box',
            'padding:0 10px',
        ].join(';');
        document.body.appendChild(this.el);
        viewport.onResize(() => this.layout());
    }

    place(designX: number, designY: number, designW: number, designH: number): void {
        this.designX = designX;
        this.designY = designY;
        this.designW = designW;
        this.designH = designH;
        this.layout();
    }

    layout(): void {
        const p = this.viewport.toClient(this.designX, this.designY);
        const s = this.viewport.scale;
        this.el.style.left = `${p.x}px`;
        this.el.style.top = `${p.y}px`;
        this.el.style.width = `${this.designW * s}px`;
        this.el.style.height = `${this.designH * s}px`;
        this.el.style.fontSize = `${Math.max(11, 26 * s)}px`;
    }

    get value(): string {
        return this.el.value;
    }

    setValue(v: string): void {
        this.el.value = v;
    }

    setVisible(v: boolean): void {
        this.el.style.display = v ? 'block' : 'none';
    }

    focus(): void {
        this.el.focus({ preventScroll: true });
    }

    onEnter(fn: () => void): void {
        this.el.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') fn();
        });
    }

    dispose(): void {
        this.el.remove();
    }
}
