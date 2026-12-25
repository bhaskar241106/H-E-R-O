// NASA GIBS + cloud sources -> globe textures. usage: node earth.mjs <rawDir> <outDir>
import path from 'node:path'; import sharp from 'sharp'; sharp.cache(false);
const [raw, out] = process.argv.slice(2); const R = (f) => path.join(raw, f), O = (f) => path.join(out, f); const big = { limitInputPixels: false };
const night = async () => { const w = 4096, h = 2048; const d = await sharp(R('night.jpg')).resize(w, h).removeAlpha().raw().toBuffer(); const g = Buffer.alloc(w * h); for (let i = 0; i < w * h; i++) { const v = Math.max(0, (d[3 * i] + d[3 * i + 1]) / 2 - d[3 * i + 2] * 0.5 - 14); g[i] = Math.min(255, Math.pow(v / 95, 0.7) * 255); } await sharp(g, { raw: { width: w, height: h, channels: 1 } }).webp({ quality: 82 }).toFile(O('night-4096.webp')); };
const clouds = async () => { const { data, info } = await sharp(R('earthtex_2.png'), big).flip().resize(4096, 2048).raw().toBuffer({ resolveWithObject: true }); const n = info.width * info.height, g = Buffer.alloc(n), c = info.channels; let mx = 0; for (let i = 0; i < n; i++) { const v = data[c * i] * (c > 1 ? data[c * i + c - 1] / 255 : 1); g[i] = v; mx = Math.max(mx, v); } for (let i = 0; i < n; i++) g[i] = Math.min(255, g[i] * 255 / mx * 1.1); console.log('cloud max', mx, 'ch', c); await sharp(g, { raw: { width: 4096, height: 2048, channels: 1 } }).webp({ quality: 80 }).toFile(O('clouds-4096.webp')); };
await Promise.all([
  sharp(R('bm.jpg')).sharpen({ sigma: 0.6 }).webp({ quality: 84 }).toFile(O('day-8192.webp')),
  sharp(R('bm.jpg')).resize(4096, 2048).webp({ quality: 84 }).toFile(O('day-4096.webp')),
  night(), clouds(),
  sharp(R('storm.jpg')).webp({ quality: 82 }).toFile(O('region-storm.webp')),
  sharp(R('reg_bm2.jpg')).webp({ quality: 82 }).toFile(O('region-clear.webp')),
]);
