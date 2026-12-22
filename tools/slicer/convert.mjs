// Tiny converter for QA previews: node tools/slicer/convert.mjs <in> <out.png> [width]
import sharp from 'sharp';

const [inp, out, w] = process.argv.slice(2);
if (!inp || !out) {
    console.error('usage: convert.mjs <in> <out> [width]'); process.exit(1);
}

let p = sharp(inp);

if (w) {
    p = p.resize({ width: Number(w), withoutEnlargement: true });
}
if (out.endsWith('.png')) {
    await p.png().toFile(out);
}
else if (out.endsWith('.webp')) {
    await p.webp({ quality: 88 }).toFile(out);
}
else {
    await p.toFile(out);
}

console.log('wrote', out);
