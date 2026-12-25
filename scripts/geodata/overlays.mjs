// Country outlines (Natural Earth 1:50m) and the raster layers used in the pipeline stack.
// usage: node overlays.mjs <geospatialDir>
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import sharp from 'sharp'; import * as topo from 'topojson-client';
const dir = process.argv[2]; const world = createRequire(import.meta.url)('world-atlas/countries-50m.json');
const near = ['Libya', 'Egypt', 'Tunisia', 'Algeria', 'Niger', 'Chad', 'Sudan', 'Greece', 'Italy', 'Turkey', 'Malta', 'Cyprus', 'Albania'];
const geoms = world.objects.countries.geometries; const r2 = (v) => Math.round(v * 100) / 100;
const rings = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((p) => p[0].map((c) => [r2(c[0]), r2(c[1])]));
const pick = (n) => rings(topo.feature(world, geoms.find((g) => g.properties.name === n)).geometry).filter((r) => r.length > 12);
const mesh = topo.mesh(world, world.objects.countries, (a, b) => a !== b && (near.includes(a.properties.name) || near.includes(b.properties.name))).coordinates.map((l) => l.map((c) => [r2(c[0]), r2(c[1])]));
fs.writeFileSync(path.join(dir, 'borders.json'), JSON.stringify({ libya: pick('Libya'), borders: mesh }));

// footprints coloured by grade, and priority cells, over a 6 km window centred on the city
const b = fs.readFileSync(path.join(dir, 'buildings.bin')), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length); const [n, tv] = new Uint32Array(ab, 0, 2);
let o = 8 + 4 * n; o += 2 * n; const v = new Int16Array(ab.slice(o, o + tv * 4)); o += tv * 4; const nv = new Uint8Array(ab, o, n), cls = new Uint8Array(ab, o + n, n);
const S = 1536, C = [0.35, -0.55], W = 6; const px = (x, z) => `${(((x - C[0]) / W + 0.5) * S).toFixed(1)} ${(((z - C[1]) / W + 0.5) * S).toFixed(1)}`;
const col = ['#5d7186', '#F2D35A', '#F39A43', '#F04B52']; const d = ['', '', '', '']; let i = 0;
for (let k = 0; k < n; k++) { let s = 'M'; for (let j = 0; j < nv[k]; j++, i++) s += (j ? 'L' : '') + px(v[2 * i] / 4000, v[2 * i + 1] / 4000); d[cls[k]] += s + 'Z'; }
const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">${body}</svg>`);
await sharp(svg(d.map((p, k) => `<path d="${p}" fill="${col[k]}" fill-opacity="${k ? 1 : 0.55}"/>`).join(''))).webp({ quality: 86, alphaQuality: 90 }).toFile(path.join(dir, 'stack-footprints.webp'));
const zones = JSON.parse(fs.readFileSync(path.join(dir, 'scenario-layers.json'))).zones; const cs = (0.5 / W) * S;
await sharp(svg(zones.filter((z) => z.destroyed > 0).map((z) => { const [x, y] = px(z.x - 0.25, z.z - 0.25).split(' '); const t = Math.sqrt(z.destroyed / zones[0].destroyed); return `<rect x="${+x + 3}" y="${+y + 3}" width="${cs - 6}" height="${cs - 6}" fill="${t > 0.55 ? '#F04B52' : '#F39A43'}" fill-opacity="${(0.12 + 0.7 * t).toFixed(2)}"/>`; }).join(''))).webp({ quality: 86 }).toFile(path.join(dir, 'stack-zones.webp'));
