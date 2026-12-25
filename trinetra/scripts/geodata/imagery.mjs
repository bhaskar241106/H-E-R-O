// Sentinel-2 L2A bands -> graded web textures. usage: node imagery.mjs <rawDir> <outDir>
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp';
const [raw, out] = process.argv.slice(2);
const tone = (v) => { const x = Math.max(0, v) * 2.35; return Math.pow(x / (x + 0.42) * 1.42, 0.92); }; // soft shoulder keeps bright sand unclipped
async function build(name, level, w, size, q) {
  const [r, g, b] = ['red', 'green', 'blue'].map((c) => { const f = fs.readFileSync(path.join(raw, `${name}_${level}_${c}.u16`)); return new Uint16Array(f.buffer, f.byteOffset, f.length / 2); });
  const px = Buffer.alloc(w * w * 3);
  for (let i = 0; i < w * w; i++) {
    const R = tone(r[i] / 10000 * 0.94), G = tone(g[i] / 10000 * 1.0), B = tone(b[i] / 10000 * 1.1);
    px[3 * i] = Math.min(255, R * 255); px[3 * i + 1] = Math.min(255, G * 255); px[3 * i + 2] = Math.min(255, B * 255);
  }
  await sharp(px, { raw: { width: w, height: w, channels: 3 } }).resize(size, size, { kernel: 'lanczos3' }).sharpen({ sigma: 0.9, m1: 0.6, m2: 1.4 }).webp({ quality: q }).toFile(path.join(out, `${name}-${level}.webp`));
}
await Promise.all([build('before', 'l3', 1638, 2048, 84), build('after', 'l3', 1638, 2048, 84), build('before', 'l2', 1700, 1536, 80), build('after', 'l2', 1700, 1536, 80)]);
