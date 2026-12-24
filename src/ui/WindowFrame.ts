// Nine-slice window border. The four corners keep their size; the edges between
// them repeat a long seamless tile, so nothing is ever stretched.
// The image is built by tools/slicer/frame.mjs; the grid numbers must match it.
import { Container, Rectangle, Sprite, Texture, TilingSprite } from "pixi.js";
import { type GameAssets } from "../game/assets";

// Grid of the source image (px).
const PAD = 4;
const CORNER = 124;
const FADE = 14;
const BAND = 48;

/** Design px per image px. */
const SCALE = 0.5;

/** Thickness of the straight border (design px). */
export const FRAME_THICKNESS = (BAND - PAD * 2) * SCALE;

export class WindowFrame extends Container {
    private readonly slices: Texture[] = [];
    private readonly edges: { top: TilingSprite; bottom: TilingSprite; left: TilingSprite; right: TilingSprite; } | null = null;
    private readonly corners: Sprite[] = [];

    constructor(assets: GameAssets, w: number, h: number) {
        super();
        const tex = assets.tex('window_frame');
        if (!tex) return;

        const size = tex.width;
        const tile = size - CORNER * 2;
        const far = size - CORNER;
        this.edges = {
            top: this.edge(tex, CORNER, 0, tile, BAND),
            bottom: this.edge(tex, CORNER, size - BAND, tile, BAND),
            left: this.edge(tex, 0, CORNER, BAND, tile),
            right: this.edge(tex, size - BAND, CORNER, BAND, tile),
        };
        // Corners go on top: their ends fade out over the edges.
        for (const [x, y] of [[0, 0], [far, 0], [0, far], [far, far]]) {
            const corner = new Sprite(this.slice(tex, x, y, CORNER, CORNER));
            corner.anchor.set(x ? 1 : 0, y ? 1 : 0);
            this.corners.push(corner);
            this.addChild(corner);
        }
        this.resize(w, h);
    }

    /** Fit the border's outer edge to a w x h rectangle centred on the origin. */
    resize(w: number, h: number): void {
        if (!this.edges) return;
        const left = -w / 2 - PAD * SCALE;
        const top = -h / 2 - PAD * SCALE;
        const right = -left;
        const bottom = -top;
        // Only a window smaller than its own corners shrinks them.
        const scale = Math.min(SCALE, (right - left) / (CORNER * 2), (bottom - top) / (CORNER * 2));

        const start = (CORNER - FADE) * scale;
        const band = BAND * scale;
        const { edges } = this;
        for (const e of [edges.top, edges.bottom]) {
            e.width = Math.max(0, right - left - start * 2);
            e.height = band;
        }
        for (const e of [edges.left, edges.right]) {
            e.width = band;
            e.height = Math.max(0, bottom - top - start * 2);
        }
        for (const e of Object.values(edges)) e.tileScale.set(scale);
        edges.top.position.set(left + start, top);
        edges.bottom.position.set(left + start, bottom - band);
        edges.left.position.set(left, top + start);
        edges.right.position.set(right - band, top + start);

        for (const c of this.corners) {
            c.scale.set(scale);
            c.position.set(c.anchor.x ? right : left, c.anchor.y ? bottom : top);
        }
    }

    override destroy(options?: Parameters<Container['destroy']>[0]): void {
        super.destroy(options);
        // The slices are ours; the image they share belongs to the asset cache.
        for (const t of this.slices) t.destroy(false);
    }

    private slice(tex: Texture, x: number, y: number, w: number, h: number): Texture {
        const part = new Texture({ source: tex.source, frame: new Rectangle(x, y, w, h) });
        this.slices.push(part);
        return part;
    }

    private edge(tex: Texture, x: number, y: number, w: number, h: number): TilingSprite {
        const sprite = new TilingSprite({ texture: this.slice(tex, x, y, w, h) });
        this.addChild(sprite);
        return sprite;
    }
}
