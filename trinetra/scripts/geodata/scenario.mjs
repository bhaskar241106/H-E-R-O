// Derives every geospatial layer the landing page shows. usage: node scenario.mjs <rawDir> <outDir>
// World frame: kilometres, origin = Derna centre, +x east, +y up, -z north (UTM 34N grid).
import fs from 'node:fs'; import path from 'node:path'; import proj4 from 'proj4'; import sharp from 'sharp';
const [raw, out] = process.argv.slice(2); const R = (f) => path.join(raw, f), O = (f) => path.join(out, f);
proj4.defs('U34', '+proj=utm +zone=34 +datum=WGS84 +units=m +no_defs');
const CX = 653581.6, CY = 3625593, HALF = 8192;
const P = (lon, lat) => { const [e, n] = proj4('WGS84', 'U34', [lon, lat]); return [e - CX, n - CY]; };
const read = (f) => JSON.parse(fs.readFileSync(R(f)));
const ems = (n) => read(`ems/EMSR696_AOI01_GRA_PRODUCT_${n}_v1.json`).features;
const r3 = (v) => Math.round(v * 1000) / 1000;
const K = (p) => [r3(p[0] / 1000), r3(-p[1] / 1000)];

// --- elevation -------------------------------------------------------------
for (const [n, size] of [['l3', 513], ['l2', 257]]) {
  const f = fs.readFileSync(R(`dem_${n}.f32`)); const e = new Float32Array(f.buffer, f.byteOffset, size * size);
  fs.writeFileSync(O(`dem-${n}.bin`), Buffer.from(Int16Array.from(e, (v) => Math.round(Math.max(0, v) * 10)).buffer));
}

// --- flood extent raster -----------------------------------------------------
const S = 2048, toPx = (p) => [((p[0] + HALF) / (2 * HALF)) * S, ((HALF - p[1]) / (2 * HALF)) * S];
const polys = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const d = ems('observedEventA').flatMap((f) => polys(f.geometry)).map((rings) => rings.map((r) => 'M' + r.map((c) => toPx(P(...c)).map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z').join('')).join('');
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="100%" height="100%"/><path d="${d}" fill="#fff" fill-rule="evenodd"/></svg>`)).blur(1.1).greyscale().webp({ quality: 88 }).toFile(O('flood-extent.webp'));

// --- buildings + official grades ---------------------------------------------
const GRADE = { 'Possibly damaged': 1, Damaged: 2, Destroyed: 3 };
const osm = read('osm_overpass-api.de.json').elements;
const B = [];
for (const e of osm) {
  if (!e.tags?.building || !(e.geometry?.length > 3)) continue;
  let ring = e.geometry.slice(0, -1).map((g) => P(g.lon, g.lat));
  ring = ring.filter((p, i) => { const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length]; return Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) > 0.4; });
  if (ring.length < 3 || ring.length > 120 || ring.some((p) => Math.max(Math.abs(p[0]), Math.abs(p[1])) > 8150)) continue;
  let A = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; A += p[0] * q[1] - q[0] * p[1]; });
  if (A < 0) ring.reverse(); A = Math.abs(A / 2); if (A < 12) continue;
  const lv = parseFloat(e.tags['building:levels']); const seed = (e.id * 2654435761 % 4294967296) / 4294967296;
  const h = lv ? lv * 3.2 : (A < 60 ? 3.4 : 3.4 * (A > 900 ? 2 : 1 + Math.floor(seed * 2.99)));
  B.push({ id: e.id, ring, A, h, cls: 0, type: 0, flags: lv ? 2 : 0, c: [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length] });
}
const mapped = B.length;
const inside = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const cell = new Map(), key = (x, y) => Math.floor(x / 60) + ',' + Math.floor(y / 60);
B.forEach((b, i) => { const k = key(...b.c); (cell.get(k) || cell.set(k, []).get(k)).push(i); });
const TYPES = ['Not recorded', 'Residential', 'Hotel', 'Cemetery', 'Place of worship', 'School or university', 'Non-residential', 'Hospital or care'];
const typeOf = (f) => { const i = f.properties.info; return f.properties.obj_type.startsWith('11') ? 1 : /Hotel/.test(i) ? 2 : /Cemetery/.test(i) ? 3 : /worship/.test(i) ? 4 : /School/.test(i) ? 5 : /Hospital/.test(i) ? 7 : 6; };
const pts = ems('builtUpP').map((f) => ({ p: P(...f.geometry.coordinates), g: GRADE[f.properties.damage_gra], t: typeOf(f) }));
let schematic = 0, outside = 0; let sid = 1;
for (const q of pts) {
  const [gx, gy] = key(...q.p).split(',').map(Number); let hit = null, near = null, nd = 12;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of cell.get(`${gx + a},${gy + b}`) || []) { const w = B[i]; if (inside(q.p, w.ring)) hit = w; const dd = Math.hypot(q.p[0] - w.c[0], q.p[1] - w.c[1]); if (dd < nd) { nd = dd; near = w; } }
  const w = hit || near; if (w) { w.cls = Math.max(w.cls, q.g); w.type = q.t; continue; }
  if (Math.max(Math.abs(q.p[0]), Math.abs(q.p[1])) > 8150) { outside++; continue; }
  const [x, y] = q.p, s = 5.5; schematic++;
  B.push({ id: sid++, ring: [[x - s, y - s], [x + s, y - s], [x + s, y + s], [x - s, y + s]], h: q.g === 3 ? 2.2 : 3.4, cls: q.g, type: q.t, flags: 1, c: q.p });
}
for (const b of B) if (b.cls === 3 && !(b.flags & 1)) b.h = Math.min(b.h, 3.4);
const n = B.length, tv = B.reduce((s, b) => s + b.ring.length, 0);
const parts = [Uint32Array.of(n, tv), Uint32Array.from(B, (b) => b.id), Uint16Array.from(B, (b) => Math.round(b.h * 10)), Int16Array.from(B.flatMap((b) => b.ring.flatMap((p) => [Math.round(p[0] * 4), Math.round(-p[1] * 4)]))), Uint8Array.from(B, (b) => b.ring.length), Uint8Array.from(B, (b) => b.cls), Uint8Array.from(B, (b) => b.type), Uint8Array.from(B, (b) => b.flags)];
fs.writeFileSync(O('buildings.bin'), Buffer.concat(parts.map((a) => Buffer.from(a.buffer))));

// --- roads ---------------------------------------------------------------------
const RANK = { motorway: 3, trunk: 3, primary: 3, secondary: 2, tertiary: 2 };
const drive = osm.filter((e) => e.tags?.highway && !/construction|footway|steps|path|proposed/.test(e.tags.highway) && e.geometry?.length > 1);
const lines = drive.map((e) => ({ r: RANK[e.tags.highway.replace('_link', '')] || 1, p: e.geometry.map((g) => P(g.lon, g.lat)), nodes: e.nodes }));
const inBox = (p) => Math.max(Math.abs(p[0]), Math.abs(p[1])) < 8150;
const L = lines.filter((l) => l.p.every(inBox));
fs.writeFileSync(O('roads.bin'), Buffer.concat([Uint32Array.of(L.length, L.reduce((s, l) => s + l.p.length, 0)), Int16Array.from(L.flatMap((l) => l.p.flatMap((p) => [Math.round(p[0] * 4), Math.round(-p[1] * 4)]))), Uint16Array.from(L, (l) => l.p.length), Uint8Array.from(L, (l) => l.r)].map((a) => Buffer.from(a.buffer))));
const er = ems('transportationL').flatMap((f) => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates).map((c) => ({ g: GRADE[f.properties.damage_gra], bridge: f.properties.obj_type.startsWith('214'), p: c.map((q) => P(q[0], q[1])) })));

// --- route: Dijkstra on OSM roads, EMS "Destroyed" segments removed --------------
const distSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const dead = er.filter((r) => r.g === 3).flatMap((r) => r.p.slice(1).map((b, i) => [r.p[i], b]));
const pos = new Map(), adj = new Map(); let removed = 0;
const id = (p) => p[0].toFixed(1) + '|' + p[1].toFixed(1);
for (const l of lines) for (let i = 1; i < l.p.length; i++) {
  const a = l.p[i - 1], b = l.p[i], A = id(a), Z = id(b); pos.set(A, a); pos.set(Z, b); const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const bad = dead.some(([u, v]) => distSeg(m, u, v) < 14 || distSeg(a, u, v) < 5 || distSeg(b, u, v) < 5); if (bad) removed++;
  const w = Math.hypot(a[0] - b[0], a[1] - b[1]);
  (adj.get(A) || adj.set(A, []).get(A)).push([Z, w, bad]); (adj.get(Z) || adj.set(Z, []).get(Z)).push([A, w, bad]);
}
const nearest = (p) => { let k = null, m = 1e9; for (const [q, v] of pos) { if (!adj.get(q).some((e) => !e[2])) continue; const dd = Math.hypot(v[0] - p[0], v[1] - p[1]); if (dd < m) { m = dd; k = q; } } return k; };
function solve(a, b, avoid) {
  const D = new Map([[a, 0]]), prev = new Map(), heap = [[0, a]];
  const push = (e) => { let i = heap.push(e) - 1; while (i && heap[(i - 1) >> 1][0] > heap[i][0]) { [heap[i], heap[(i - 1) >> 1]] = [heap[(i - 1) >> 1], heap[i]]; i = (i - 1) >> 1; } };
  const pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
  while (heap.length) { const [du, u] = pop(); if (u === b) break; if (du > D.get(u)) continue; for (const [v, w, bad] of adj.get(u)) { if (avoid && bad) continue; const nd = du + w; if (nd < (D.get(v) ?? 1e12)) { D.set(v, nd); prev.set(v, u); push([nd, v]); } } }
  if (!D.has(b)) return null; const pth = [b]; while (pth[0] !== a) pth.unshift(prev.get(pth[0])); return { m: D.get(b), p: pth.map((k) => pos.get(k)) };
}

// --- priority cells ----------------------------------------------------------------
const CELL = 500, Z = new Map();
const zc = (p) => [Math.floor(p[0] / CELL), Math.floor(p[1] / CELL)];
for (const q of pts) { const c = zc(q.p), k = c.join(); const z = Z.get(k) || Z.set(k, { c, n: [0, 0, 0, 0], t: 0 }).get(k); z.n[q.g]++; }
for (const b of B) { const z = Z.get(zc(b.c).join()); if (z) z.t++; }
const zones = [...Z.values()].filter((z) => inBox([z.c[0] * CELL, z.c[1] * CELL])).sort((a, b) => b.n[3] - a.n[3] || b.n[2] - a.n[2]).map((z, i) => ({ rank: i + 1, x: r3((z.c[0] + 0.5) * CELL / 1000), z: r3(-(z.c[1] + 0.5) * CELL / 1000), destroyed: z.n[3], damaged: z.n[2], possible: z.n[1], structures: z.t }));

const hosp = P(22.6412, 32.7541), hospW = P(22.6413, 32.7713); const zoneP = (z) => [z.x * 1000, -z.z * 1000];
// 1) hospital to hospital, before and after removing destroyed segments. 2) a route that still works on the west bank.
const solveBoth = (p, q) => { const a = nearest(p), b = nearest(q); return [solve(a, b, false), solve(a, b, true)]; };
const [linkPre, linkPost] = solveBoth(hosp, hospW);
const open = zones.slice(0, 8).map((z) => ({ z, r: solveBoth(hospW, zoneP(z))[1] })).filter((o) => o.r).sort((a, b) => b.r.m - a.r.m)[0];
const cutAt = linkPre.p.slice(1).map((v, i) => [linkPre.p[i], v]).find(([u, v]) => adj.get(id(u)).find((e) => e[0] === id(v))?.[2]);
const aoi = polys(ems('areaOfInterestA')[0].geometry)[0][0].map((c) => K(P(...c)));
const dams = [...ems('facilitiesA'), ...ems('facilitiesL')].filter((f) => /Dam/.test(f.properties.info)).map((f) => { const c = f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates; const q = c.map((v) => P(v[0], v[1])); return { grade: f.properties.damage_gra, at: K([q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length]) }; });
const len = (g) => er.filter((r) => r.g === g).reduce((s, r) => s + r.p.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - r.p[i][0], p[1] - r.p[i][1]), 0), 0) / 1000;
const counts = { destroyed: pts.filter((p) => p.g === 3).length, damaged: pts.filter((p) => p.g === 2).length, possible: pts.filter((p) => p.g === 1).length };
const scenario = { types: TYPES, counts: { ...counts, graded: pts.length, footprints: mapped, schematic, outside }, roads: { destroyedKm: r3(len(3)), damagedKm: r3(len(2)), possibleKm: r3(len(1)), bridgesDestroyed: er.filter((r) => r.bridge && r.g === 3).length, bridges: er.filter((r) => r.bridge).length }, damagedRoads: er.filter((r) => r.p.every(inBox)).map((r) => ({ g: r.g, b: r.bridge ? 1 : 0, p: r.p.map(K) })), zones: zones.slice(0, 60), route: { linkBeforeM: Math.round(linkPre.m), linkAfterM: linkPost ? Math.round(linkPost.m) : null, link: linkPre.p.map(K), cutAt: K(cutAt[0]), openM: Math.round(open.r.m), openZone: open.z.rank, open: open.r.p.map(K), hospitals: [{ name: 'Derna Teaching Hospital', at: K(hosp) }, { name: 'Al-Harish Hospital', at: K(hospW) }], segmentsRemoved: removed }, aoi, dams };
fs.writeFileSync(O('scenario-layers.json'), JSON.stringify(scenario));
console.log({ ...scenario.counts, total: n, tv }, scenario.roads, 'dams', dams, 'zones', zones.slice(0, 6), 'cells', zones.length);
