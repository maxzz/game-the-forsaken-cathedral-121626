// Builds the nine-slice window frame from a generated picture of a square frame
// on a magenta background:
//   node tools/slicer/frame.mjs [stone|slim]
//
// The output is a 3x3 grid: CORNER | TILE | CORNER in both directions, with an
// empty centre. Corners are drawn as they are; edge cells repeat along the
// window. Each edge cell is a rail of the source followed by a reversed copy of
// it, blended into one long seamless loop, so a repeat is far away and hard to
// notice. The last FADE
// pixels of a corner fade out over the rail that runs beneath it, which hides
// the joint wherever the tile happens to be cut.
//
// Each style's corner, fade and band must match src/ui/WindowFrame.ts.
import sharp from 'sharp';

// rail: the outer edge of each rail in the source (px).
// straight: the stretch between the corner ornaments and the shadows they cast.
// band: PAD + rail thickness + PAD.
const STYLES = {
    stone: {
        src: 'assets/source/ui/window_frame_src.jpg',
        out: 'public/assets/ui/window_frame.webp',
        rail: { top: 21, bottom: 999, left: 20, right: 1003 },
        straight: { from: 164, to: 844 },
        corner: 124, fade: 14, band: 48,
    },
    slim: {
        src: 'assets/source/ui/window_frame_slim_src.png',
        out: 'public/assets/ui/window_frame_slim.webp',
        rail: { top: 51, bottom: 973, left: 51, right: 973 },
        straight: { from: 180, to: 844 },
        corner: 128, fade: 12, band: 32,
        // Lossy colour blurs lines this thin.
        lossless: true,
    },
};
const style = STYLES[process.argv[2] ?? 'stone'];
if (!style) throw new Error(`Unknown frame style. Use one of: ${Object.keys(STYLES).join(', ')}`);
const { src, out, rail: RAIL, straight: STRAIGHT, corner: CORNER, fade: FADE, band: BAND, lossless } = style;

// Output grid.
const PAD = 4;      // empty margin outside the rail; the brackets stick out into it
const BLEND = 40;   // cross-fade between the rail and its reversed copy
const TRIM = 70;    // cut off both ends of the copy, so no joint looks mirrored

const { data: rgb, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const px = keyMagenta(rgb, info.width, info.height);

// ---- slices ---------------------------------------------------------------

const x0 = RAIL.left - PAD, x1 = RAIL.right + PAD;
const y0 = RAIL.top - PAD, y1 = RAIL.bottom + PAD;
const len = STRAIGHT.to - STRAIGHT.from;

// A rail as a horizontal strip: u runs along it, v from its outer edge inwards.
const rails = {
    top: (u, v) => at(STRAIGHT.from + u, y0 + v),
    bottom: (u, v) => at(STRAIGHT.from + u, y1 - 1 - v),
    left: (u, v) => at(x0 + v, STRAIGHT.from + u),
    right: (u, v) => at(x1 - 1 - v, STRAIGHT.from + u),
};
const top = loopRail(rails.top);
const bottom = loopRail(rails.bottom);
const left = loopRail(rails.left);
const right = loopRail(rails.right);

const tile = top.length;
const size = CORNER * 2 + tile;
const image = Buffer.alloc(size * size * 4);
const far = size - 1;

for (let u = 0; u < tile; u++) {
    for (let v = 0; v < BAND; v++) {
        put(CORNER + u, v, top.get(u, v));
        put(CORNER + u, far - v, bottom.get(u, v));
        put(v, CORNER + u, left.get(u, v));
        put(far - v, CORNER + u, right.get(u, v));
    }
}
for (let y = 0; y < CORNER; y++) {
    for (let x = 0; x < CORNER; x++) {
        const k = Math.min(1, (CORNER - Math.max(x, y)) / FADE);
        put(x, y, faded(at(x0 + x, y0 + y), k));
        put(far - x, y, faded(at(x1 - 1 - x, y0 + y), k));
        put(x, far - y, faded(at(x0 + x, y1 - 1 - y), k));
        put(far - x, far - y, faded(at(x1 - 1 - x, y1 - 1 - y), k));
    }
}

await sharp(image, { raw: { width: size, height: size, channels: 4 } })
    .webp(lossless ? { lossless: true } : { quality: 92, alphaQuality: 100, smartSubsample: true })
    .toFile(out);
console.log(`wrote ${out}: ${size}x${size}, corner ${CORNER}, tile ${tile}, band ${BAND}, fade ${FADE}`);

// ---- helpers --------------------------------------------------------------

/** RGBA floats with the magenta removed from both the alpha and the edge colours. */
function keyMagenta(data, w, h) {
    const res = new Float32Array(w * h * 4);
    for (let i = 0; i < w * h; i++) {
        let [r, g, b] = [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
        const bg = Math.min(1, Math.max(0, (Math.min(r, b) - g - 24) / 196));
        const a = 1 - bg;
        if (a > 0) {
            r = (r - 255 * bg) / a;
            g = g / a;
            b = (b - 255 * bg) / a;
            // Stone and gold never have more blue than green; the rest is spill.
            g = clamp(g);
            b = Math.min(clamp(b), g + 6);
            r = Math.min(clamp(r), g * 1.7 + 8);
            g = Math.min(g, Math.max(r, b) + 2);
        } else {
            // Compression would smear leftover magenta into the edges.
            r = g = b = 0;
        }
        res.set([r, g, b, a], i * 4);
    }
    return { data: res, w, h };
}

function clamp(v) {
    return Math.min(255, Math.max(0, v));
}

function at(x, y) {
    const i = (y * px.w + x) * 4;
    return px.data.subarray(i, i + 4);
}

function put(x, y, c) {
    const i = (y * size + x) * 4;
    image[i] = Math.round(c[0]);
    image[i + 1] = Math.round(c[1]);
    image[i + 2] = Math.round(c[2]);
    image[i + 3] = Math.round(c[3] * 255);
}

function faded(c, k) {
    return [c[0], c[1], c[2], c[3] * k];
}

/** The rail and its reversed, trimmed copy in a loop, cross-faded at both joints. */
function loopRail(rail) {
    const copy = (u, v) => rail(len - 1 - TRIM - u, v);
    const railLen = len - BLEND;
    const copyLen = len - TRIM * 2 - BLEND;
    return {
        length: railLen + copyLen,
        get(u, v) {
            const inRail = u < railLen;
            const i = inRail ? u : u - railLen;
            const c = inRail ? rail(i, v) : copy(i, v);
            if (i >= BLEND) return c;
            const p = inRail ? copy(copyLen + i, v) : rail(railLen + i, v);
            const t = (i + 0.5) / BLEND;
            const k = t * t * (3 - 2 * t);
            return [0, 1, 2, 3].map((n) => p[n] + (c[n] - p[n]) * k);
        },
    };
}
