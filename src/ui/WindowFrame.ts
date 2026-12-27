// Nine-slice window border. The four corners keep their size; the edges between
// them repeat a long seamless tile, so nothing is ever stretched.
// The image is built by tools/slicer/frame.mjs; the grid numbers must match it.
import { Container, Rectangle, Sprite, Texture, TilingSprite } from "pixi.js";
import { type GameAssets } from "../game/assets";

/** Empty margin around the border in the source image (px). */
const PAD = 4;

interface FrameSpec {
    alias: string;
    // Grid of the source image (px).
    corner: number;
    fade: number;
    band: number;
    /** How far a window's fill stays inside the outer edge, so it ends under the border (design px). */
    fillInset: number;
}

const FRAMES = {
    /** Stone and gold, for large windows. */
    stone: { alias: 'window_frame', corner: 124, fade: 14, band: 48, fillInset: 10 },
    /** Thin gold lines with tracery corners, for small windows over the scene. */
    slim: { alias: 'window_frame_slim', corner: 128, fade: 12, band: 32, fillInset: 3 },
} satisfies Record<string, FrameSpec>;

export type FrameStyle = keyof typeof FRAMES;

/** Design px per image px. */
const SCALE = 0.5;

export class WindowFrame extends Container {
    private readonly spec: FrameSpec;
    private readonly slices: Texture[] = [];
    private readonly edges: { top: TilingSprite; bottom: TilingSprite; left: TilingSprite; right: TilingSprite; } | null = null;
    private readonly corners: Sprite[] = [];

    constructor(assets: GameAssets, w: number, h: number, style: FrameStyle = 'stone') {
        super();
        this.spec = FRAMES[style];
        const { corner: cornerSize, band: bandSize } = this.spec;
        const tex = assets.tex(this.spec.alias);
        if (!tex) return;

        const size = tex.width;
        const tile = size - cornerSize * 2;
        const far = size - cornerSize;
        this.edges = {
            top: this.edge(tex, cornerSize, 0, tile, bandSize),
            bottom: this.edge(tex, cornerSize, size - bandSize, tile, bandSize),
            left: this.edge(tex, 0, cornerSize, bandSize, tile),
            right: this.edge(tex, size - bandSize, cornerSize, bandSize, tile),
        };
        // Corners go on top: their ends fade out over the edges.
        for (const [x, y] of [[0, 0], [far, 0], [0, far], [far, far]]) {
            const corner = new Sprite(this.slice(tex, x, y, cornerSize, cornerSize));
            corner.anchor.set(x ? 1 : 0, y ? 1 : 0);
            this.corners.push(corner);
            this.addChild(corner);
        }
        this.resize(w, h);
    }

    get fillInset(): number {
        return this.spec.fillInset;
    }

    /** Fit the border's outer edge to a w x h rectangle centred on the origin. */
    resize(w: number, h: number): void {
        if (!this.edges) return;
        const { corner: cornerSize, fade, band: bandSize } = this.spec;
        const left = -w / 2 - PAD * SCALE;
        const top = -h / 2 - PAD * SCALE;
        const right = -left;
        const bottom = -top;
        // Only a window smaller than its own corners shrinks them.
        const scale = Math.min(SCALE, (right - left) / (cornerSize * 2), (bottom - top) / (cornerSize * 2));

        const start = (cornerSize - fade) * scale;
        const band = bandSize * scale;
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
