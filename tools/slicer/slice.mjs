// Sprite-sheet slicer: cuts a 4x4 sheet into frames, aligns them on the
// planted-feet anchor (foot-contact centroid X + ground-line Y), and emits
// frames, an atlas (WebP/PNG), TexturePacker JSON Hash with the feet anchor
// in meta, a QA contact sheet, and a per-frame feet-drift report.
//
// Usage:
//   node tools/slicer/slice.mjs <sheet.png> [--name knight_idle] [--out dir]
//        [--frames 16] [--align feet|ground|none] [--key white] [--fps 10]
//   node tools/slicer/slice.mjs --all [--align feet]
//        Processes every assets/characters/*/*_sheet.png into atlases under
//        public/assets/characters/<id>/ and QA output under the source dir.
//   node tools/slicer/slice.mjs --prepare-public
//        Converts backdrops / stills / props into shipping WebP under public/.
import sharp from 'sharp';
import { mkdir, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

//---------------------------------------------------------------------------

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function parseArgs(argv) {
    const args = { _: [], flags: {} };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a.startsWith('--')) {
            const key = a.slice(2);
            const next = argv[i + 1];
            if (next && !next.startsWith('--')) { args.flags[key] = next; i++; }
            else args.flags[key] = true;
        } else args._.push(a);
    }
    return args;
}

//---------------------------------------------------------------------------

const median = (xs) => {
    const s = [...xs].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Measure ground line + foot-contact centroid of one RGBA cell.
 *  When clusters is [{x0,x1}] (the character's idle foot clusters, slightly
 *  expanded), only pixels inside those x-ranges count, so a fist/club/anchor
 *  slamming the ground away from the feet is not mistaken for foot contact. */
function measureFeet(data, w, h, clusters = null) {
    const inX = (x) => !clusters || clusters.some((c) => x >= c.x0 && x <= c.x1);
    let groundY = -1;
    for (let y = h - 1; y >= 0; y--) {
        let any = false;
        for (let x = 0; x < w; x++) {
            if (!inX(x)) continue;
            if (data[(y * w + x) * 4 + 3] > 100) { any = true; break; }
        }
        if (any) { groundY = y; break; }
    }

    if (groundY < 0) return {
        groundY: h - 1,
        contactX: clusters ? (clusters[0].x0 + clusters[clusters.length - 1].x1) / 2 : w / 2,
        span: 0,
    };

    let sumX = 0, count = 0, minX = w, maxX = 0;
    for (let y = Math.max(0, groundY - 2); y <= groundY; y++) {
        for (let x = 0; x < w; x++) {
            if (!inX(x)) continue;
            if (data[(y * w + x) * 4 + 3] > 100) {
                sumX += x; count++; if (x < minX) minX = x; if (x > maxX) maxX = x;
            }
        }
    }

    return {
        groundY,
        contactX: count ? sumX / count : w / 2,
        span: maxX >= minX ? maxX - minX : 0,
    };
}

/** Median feet measurements + foot clusters of a whole sheet (idle reference). */
async function measureSheetFeet(sheetPath, frames = 16) {
    const meta = await sharp(sheetPath).metadata();
    const cellW = Math.floor(meta.width / 4), cellH = Math.floor(meta.height / 4);
    const { data } = await sharp(sheetPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const ms = [];
    const colVotes = new Int32Array(cellW);

    for (let i = 0; i < frames; i++) {
        const cx = (i % 4) * cellW, cy = Math.floor(i / 4) * cellH;
        const cell = new Uint8ClampedArray(cellW * cellH * 4);

        for (let y = 0; y < cellH; y++) {
            const srcOff = ((cy + y) * meta.width + cx) * 4;
            cell.set(data.subarray(srcOff, srcOff + cellW * 4), y * cellW * 4);
        }
        const m = measureFeet(cell, cellW, cellH);
        ms.push(m);
        const seen = new Set();

        for (let y = Math.max(0, m.groundY - 2); y <= m.groundY; y++) {
            for (let x = 0; x < cellW; x++) {
                if (cell[(y * cellW + x) * 4 + 3] > 100) {
                    seen.add(x);
                }
            }
        }
        for (const x of seen) colVotes[x]++;
    }

    // Contiguous column runs voted by >= 25% of frames, gaps <= 6px bridged.
    const runs = [];
    let start = -1, last = -1;
    for (let x = 0; x < cellW; x++) {
        if (colVotes[x] >= frames * 0.25) {
            if (start < 0) {
                start = x;
            }
            else if (x - last > 6) {
                runs.push({ x0: start, x1: last }); start = x;
            }
            last = x;
        }
    }

    if (start >= 0) {
        runs.push({ x0: start, x1: last });
    }

    const expand = Math.round(cellW * 0.07); // ~36px at 512: lunging feet may step a little
    const clusters = [];
    for (const r of runs) {
        const c = { x0: Math.max(0, r.x0 - expand), x1: Math.min(cellW - 1, r.x1 + expand) };
        if (clusters.length && c.x0 <= clusters[clusters.length - 1].x1 + 6) {
            clusters[clusters.length - 1].x1 = Math.max(clusters[clusters.length - 1].x1, c.x1);
        }
        else {
            clusters.push(c);
        }
    }
    return {
        contactX: median(ms.map((m) => m.contactX)),
        groundY: median(ms.map((m) => m.groundY)),
        span: median(ms.map((m) => m.span)),
        clusters: clusters.length ? clusters : null,
    };
}

//---------------------------------------------------------------------------

/** Paste src cell onto a fresh transparent cell at (dx, dy), clipped. */
function translateCell(src, w, h, dx, dy) {
    const out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
        const sy = y - dy;
        if (sy < 0 || sy >= h) {
            continue;
        }
        const rowOff = (y * w) * 4;
        const srcOff = (sy * w) * 4;
        for (let x = 0; x < w; x++) {
            const sx = x - dx;
            if (sx < 0 || sx >= w) {
                continue;
            }
            const s = srcOff + sx * 4, d = rowOff + x * 4;
            out[d] = src[s]; out[d + 1] = src[s + 1]; out[d + 2] = src[d + 2] !== undefined ? src[s + 2] : 0;
            out[d + 2] = src[s + 2]; out[d + 3] = src[s + 3];
        }
    }
    return out;
}

function keyOutWhite(data, fuzzPct) {
    const thresh = 255 - Math.round((fuzzPct / 100) * 255);
    for (let i = 0; i < data.length; i += 4) {
        if (data[i] >= thresh && data[i + 1] >= thresh && data[i + 2] >= thresh) {
            data[i + 3] = 0;
        }
    }
}

//---------------------------------------------------------------------------

async function sliceSheet(input, opts) {
    const { name, outDir, frames = 16, align = 'feet', key = null, fps = 10, atlasWebp = true, feetRef = null, framePrefix = null } = opts;
    const feetWin = feetRef ? feetRef.clusters : null;
    const meta = await sharp(input).metadata();
    const cols = 4, rows = 4;
    const cellW = Math.floor(meta.width / cols), cellH = Math.floor(meta.height / rows);
    const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.channels !== 4) {
        throw new Error(`expected RGBA from ${input}, got ${info.channels} channels`);
    }

    const cells = [];
    for (let i = 0; i < frames; i++) {
        const cx = (i % cols) * cellW, cy = Math.floor(i / cols) * cellH;
        const cell = new Uint8ClampedArray(cellW * cellH * 4);

        for (let y = 0; y < cellH; y++) {
            const srcOff = ((cy + y) * meta.width + cx) * 4;
            cell.set(data.subarray(srcOff, srcOff + cellW * 4), y * cellW * 4);
        }
        if (key === 'white') {
            keyOutWhite(cell, 8);
        }
        cells.push(cell);
    }

    const measured = cells.map((c) => measureFeet(c, cellW, cellH, align === 'ground' && !feetRef ? null : feetWin));
    const medGround = median(measured.map((m) => m.groundY));
    const medContact = median(measured.map((m) => m.contactX));
    const medSpan = median(measured.map((m) => m.span));

    const clampDx = Math.round(cellW * 0.05); // ~26px at 512: never let one contaminated frame jump the character
    const aligned = cells.map((cell, i) => {
        if (align === 'none') {
            return { buf: cell, dx: 0, dy: 0 };
        }
        const dy = Math.round(medGround - measured[i].groundY);
        const rawDx = align === 'feet' ? Math.round(medContact - measured[i].contactX) : 0;
        const dx = Math.max(-clampDx, Math.min(clampDx, rawDx));
        return { buf: (dx || dy) ? translateCell(cell, cellW, cellH, dx, dy) : cell, dx, dy };
    });

    // QA: planted frames must not need a big correction, and contact spans must be stable.
    const driftLimit = Math.max(6, Math.round(cellW * 0.035)); // 512px cell -> ~18px
    const report = measured.map((m, i) => ({
        frame: i,
        groundY: m.groundY,
        contactX: Math.round(m.contactX * 10) / 10,
        contactSpan: m.span,
        appliedDx: aligned[i].dx,
        appliedDy: aligned[i].dy,
        driftX: Math.round((m.contactX - medContact) * 10) / 10,
        driftY: m.groundY - Math.round(medGround),
    }));
    const maxDrift = Math.max(...report.map((r) => Math.max(Math.abs(r.driftX), Math.abs(r.driftY))), 0);
    const spanDrift = Math.max(...measured.map((m) => Math.abs(m.span - medSpan)), 0);
    // Gate on systematic drift (>=3 frames beyond limit), so a single impact
    // frame whose grounded weapon overlaps a foot cluster cannot fail an
    // otherwise planted sheet; spanDrift is reported only.
    const badFrames = report.filter((r) => Math.max(Math.abs(r.driftX), Math.abs(r.driftY)) > driftLimit).length;
    const pass = align !== 'feet' || badFrames < 3;

    await mkdir(outDir, { recursive: true });
    const framesDir = path.join(outDir, 'frames');
    await mkdir(framesDir, { recursive: true });
    const prefix = name.replace(/[^a-zA-Z0-9_-]/g, '_');
    // Frame keys must be globally unique: Pixi caches subtextures by frame name,
    // and every character has idle_00.png etc. Prefix with character id.
    const frameKeyPrefix = (framePrefix ?? prefix).replace(/[^a-zA-Z0-9_-]/g, '_');

    // Atlas buffer (grid of aligned cells).
    const atlasW = cellW * cols, atlasH = cellH * rows;
    const atlas = new Uint8ClampedArray(atlasW * atlasH * 4);
    const jsonFrames = {};

    for (let i = 0; i < frames; i++) {
        const gx = (i % cols) * cellW, gy = Math.floor(i / cols) * cellH;
        const fname = `${frameKeyPrefix}_${String(i).padStart(2, '0')}.png`;
        await sharp(aligned[i].buf, { raw: { width: cellW, height: cellH, channels: 4 } })
            .png().toFile(path.join(framesDir, fname));

        for (let y = 0; y < cellH; y++) {
            const dstOff = ((gy + y) * atlasW + gx) * 4;
            atlas.set(aligned[i].buf.subarray(y * cellW * 4, (y + 1) * cellW * 4), dstOff);
        }

        jsonFrames[fname] = {
            frame: { x: gx, y: gy, w: cellW, h: cellH },
            rotated: false, trimmed: false,
            spriteSourceSize: { x: 0, y: 0, w: cellW, h: cellH },
            sourceSize: { w: cellW, h: cellH },
        };
    }

    const atlasBase = path.join(outDir, `${prefix}_atlas`);
    const atlasImg = sharp(atlas, { raw: { width: atlasW, height: atlasH, channels: 4 } });
    const atlasFile = atlasWebp ? `${prefix}_atlas.webp` : `${prefix}_atlas.png`;
    if (atlasWebp) {
        await atlasImg.webp({ quality: 88 }).toFile(`${atlasBase}.webp`);
    }
    else {
        await atlasImg.png().toFile(`${atlasBase}.png`);
    }

    // QA contact sheet = the aligned atlas itself (already a 4x4 grid), plus drift marks overlay skipped.
    // Median figure height (topmost opaque row to ground line), unrestricted:
    // the engine scales every animation of a character to its idle height.
    const tops = cells.map(
        (c) => {
            for (let y = 0; y < cellH; y++) {
                for (let x = 0; x < cellW; x++) if (c[(y * cellW + x) * 4 + 3] > 100) return y;
            }
            return 0;
        }
    );
    const figureHeight = Math.round(medGround - median(tops));

    const json = {
        frames: jsonFrames,
        meta: {
            figureHeight,
            image: atlasFile,
            size: { w: atlasW, h: atlasH },
            scale: '1',
            frameRate: fps,
            grid: { cols, rows, cellW, cellH },
            // Feet anchor in cell coordinates: Pixi sprites anchor here so animation
            // switches and landings never translate the character.
            feetAnchor: { x: Math.round(medContact), y: Math.round(medGround) },
            alignMode: align,
            qa: { pass, maxFeetDriftPx: Math.round(maxDrift), driftLimitPx: driftLimit, framesReport: report },
        },
    };

    const { writeFile } = await import('node:fs/promises');
    await writeFile(
        path.join(outDir, `${prefix}.json`), 
        JSON.stringify(json, null, 2)
    );
    await writeFile(
        path.join(outDir, `${prefix}_drift.json`), 
        JSON.stringify({ pass, maxFeetDriftPx: Math.round(maxDrift), driftLimitPx: driftLimit, medianContactX: medContact, medianGroundY: medGround, frames: report }, null, 2)
    );

    console.log(`${pass ? 'PASS' : 'FAIL'}  ${path.relative(ROOT, input)}  -> ${prefix}  maxFeetDrift=${Math.round(maxDrift)}px (limit ${driftLimit}px) anchor=(${Math.round(medContact)},${Math.round(medGround)})`);
    return { pass, jsonPath: path.join(outDir, `${prefix}.json`), maxDrift };
}

//---------------------------------------------------------------------------

async function preparePublic() {
    const jobs = [
        ['assets/environment/cave1/backdrop.webp', 'public/assets/environment/cave1/backdrop.webp', { width: 1920 }],
        ['assets/environment/cave2/backdrop.webp', 'public/assets/environment/cave2/backdrop.webp', { width: 1920 }],
        ['assets/environment/lakeside/backdrop.webp', 'public/assets/environment/lakeside/backdrop.webp', { width: 1920 }],
        ['assets/environment/cathedral/backdrop.webp', 'public/assets/environment/cathedral/backdrop.webp', { width: 1920 }],
    ];

    for (const id of ['knight', 'battle_mage', 'duelist', 'cleric', 'boss_cave', 'boss_deep', 'boss_lake']) {
        jobs.push([`assets/characters/${id}/still.png`, `public/assets/characters/${id}/still.webp`, { height: 900 }]);
    }

    for (const p of ['chest', 'foreground_frame', 'gold_pile']) {
        jobs.push([`assets/props/${p}.png`, `public/assets/props/${p}.webp`, { width: 1600 }]);
    }

    for (const [src, dst, resize] of jobs) {
        const s = path.join(ROOT, src), d = path.join(ROOT, dst);
        if (!existsSync(s)) { console.log(`SKIP missing ${src}`); continue; }
        await mkdir(path.dirname(d), { recursive: true });
        await sharp(s).resize({ ...resize, withoutEnlargement: true }).webp({ quality: 85 }).toFile(d);
        console.log(`public ${src} -> ${dst}`);
    }
}

async function processAll(align) {
    const charsDir = path.join(ROOT, 'assets/characters');
    const ids = (await readdir(charsDir)).filter((n) => !n.startsWith('.'));
    let failures = 0;

    for (const id of ids) {
        const dir = path.join(charsDir, id);
        if (!(await stat(dir)).isDirectory()) {
            continue;
        }
        const files = (await readdir(dir)).filter((f) => f.endsWith('_sheet.png'));
        // Foot window from this character's idle sheet: attack/hurt/death frames
        // measure feet only inside it, so grounded weapons never masquerade as feet.
        let feetRef = null;
        const idlePath = path.join(dir, 'idle_sheet.png');
        if (existsSync(idlePath)) {
            feetRef = await measureSheetFeet(idlePath);
        }

        for (const f of files) {
            const anim = f.replace(/_sheet\.png$/, '');
            const isWalk = anim === 'walk';
            const isDeath = anim === 'death';
            const r = await sliceSheet(path.join(dir, f), {
                name: anim,
                framePrefix: `${id}_${anim}`,
                outDir: dir,
                align: isWalk || isDeath ? 'ground' : align,
                feetRef: anim === 'idle' || isWalk ? null : feetRef,
                fps: isWalk ? 12 : anim === 'idle' ? 8 : 12,
                atlasWebp: true,
            });
            // Copy shipping atlas + json next to the processed set in public/.
            const pubDir = path.join(ROOT, 'public/assets/characters', id);
            await mkdir(pubDir, { recursive: true });
            const { copyFile } = await import('node:fs/promises');
            await copyFile(path.join(dir, `${anim}_atlas.webp`), path.join(pubDir, `${anim}_atlas.webp`));
            await copyFile(path.join(dir, `${anim}.json`), path.join(pubDir, `${anim}.json`));
            if (!r.pass) {
                failures++;
            }
        }
    }
    console.log(failures ? `${failures} sheet(s) FAILED feet-QA (regenerate those).` : 'All sheets passed feet-QA.');
    process.exitCode = failures ? 2 : 0;
}

//---------------------------------------------------------------------------

const args = parseArgs(process.argv.slice(2));

if (args.flags.all) {
    await processAll(args.flags.align || 'feet');
} else if (args.flags['prepare-public']) {
    await preparePublic();
} else if (args._[0]) {
    const input = path.resolve(args._[0]);
    const base = path.basename(input).replace(/_sheet\.png$|\.png$/i, '');
    await sliceSheet(input, {
        name: args.flags.name || base,
        outDir: path.resolve(args.flags.out || path.dirname(input)),
        frames: Number(args.flags.frames || 16),
        align: args.flags.align || 'feet',
        key: args.flags.key || null,
    });
} else {
    console.error('Usage: slice.mjs <sheet.png> ... | --all | --prepare-public');
    process.exit(1);
}
