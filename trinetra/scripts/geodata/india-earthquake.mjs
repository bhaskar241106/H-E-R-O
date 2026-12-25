// Generates all GIS, DEM, OSM, and seismic hazard assets for the India earthquake scenarios.
// Usage (with NODE_PATH=C:\tmp\geotools\node_modules):
//   node scripts/geodata/india-earthquake.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
let sharp, proj4, topo;
try {
  sharp = req('sharp');
  proj4 = req('proj4');
  topo = req('topojson-client');
} catch {
  const gReq = createRequire('C:/tmp/geotools/package.json');
  sharp = gReq('sharp');
  proj4 = gReq('proj4');
  topo = gReq('topojson-client');
}
sharp.cache(false);

const RAW_ROOT = 'C:/tmp/india_raw';
const OUT_ROOT = path.resolve('public/assets/landing');
const HALF_DETAIL = 8192;
const HALF_WIDE = 34000;

const SITES = {
  assam: {
    outDir: OUT_ROOT,
    site: { lon: 91.7362, lat: 26.1445 }, // Guwahati, Assam
    epicenter: { lon: 92.2103, lat: 26.7097 }, // 14 Sep 2025 M5.5 Udalguri epicenter
    utmName: 'U46',
    utmProj: '+proj=utm +zone=46 +datum=WGS84 +units=m +no_defs',
    hospitals: [
      { name: 'Gauhati Medical College Hospital', lon: 91.7710, lat: 26.1536 },
      { name: 'MMC Hospital', lon: 91.7412, lat: 26.1838 },
    ],
    // Secondary seismic fault / alluvial liquefaction axis across Guwahati (Brahmaputra bank + Bharalu alluvial basin)
    hazardCenter: { x: 1.7, z: -2.1 },
    faultAngleRad: -0.45,
    mmiBase: 5.4,
  },
  dharamsala: {
    outDir: path.join(OUT_ROOT, 'scenarios/dharamsala'),
    site: { lon: 76.3234, lat: 32.2190 }, // Dharamsala, Himachal Pradesh
    epicenter: { lon: 76.3900, lat: 32.3667 }, // 24 Dec 2026 M5.0 Dharamsala epicenter
    utmName: 'U43',
    utmProj: '+proj=utm +zone=43 +datum=WGS84 +units=m +no_defs',
    hospitals: [
      { name: 'Zonal Hospital Dharamshala', lon: 76.3210, lat: 32.2155 },
      { name: 'Delek Hospital', lon: 76.3292, lat: 32.2305 },
    ],
    hazardCenter: { x: 0.4, z: -0.9 },
    faultAngleRad: 0.45,
    mmiBase: 5.6,
  },
};

const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;

// --- Terrarium DEM tile fetcher + cache -------------------------------------
const tileCache = new Map();
function lonLatToTile(lon, lat, z) {
  const n = 2 ** z;
  const x = ((lon + 180) / 360) * n;
  const rad = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
  return { tx: Math.floor(x), ty: Math.floor(y), fx: (x - Math.floor(x)) * 256, fy: (y - Math.floor(y)) * 256 };
}

async function getTile(z, tx, ty) {
  const key = `${z}/${tx}/${ty}`;
  if (tileCache.has(key)) return tileCache.get(key);
  const cacheFile = `C:/tmp/india_raw/tile_${z}_${tx}_${ty}.raw`;
  if (fs.existsSync(cacheFile)) {
    const buf = fs.readFileSync(cacheFile);
    tileCache.set(key, buf);
    return buf;
  }
  const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${tx}/${ty}.png`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`DEM tile ${key} failed: ${res.status}`);
  const png = Buffer.from(await res.arrayBuffer());
  const raw = await sharp(png).removeAlpha().raw().toBuffer();
  fs.writeFileSync(cacheFile, raw);
  tileCache.set(key, raw);
  return raw;
}

async function sampleDemGrid(utmName, cx, cy, halfM, n, z) {
  const elev = new Float32Array(n * n);
  // Pre-collect needed tiles
  const needed = new Set();
  const coords = new Float64Array(n * n * 2);
  for (let j = 0; j < n; j++) {
    const ny = cy + halfM - (j / (n - 1)) * 2 * halfM;
    for (let i = 0; i < n; i++) {
      const ex = cx - halfM + (i / (n - 1)) * 2 * halfM;
      const [lon, lat] = proj4(utmName, 'WGS84', [ex, ny]);
      const idx = (j * n + i) * 2;
      coords[idx] = lon;
      coords[idx + 1] = lat;
      const t = lonLatToTile(lon, lat, z);
      needed.add(`${t.tx},${t.ty}`);
    }
  }
  for (const k of needed) {
    const [tx, ty] = k.split(',').map(Number);
    await getTile(z, tx, ty);
  }
  for (let q = 0; q < n * n; q++) {
    const lon = coords[2 * q];
    const lat = coords[2 * q + 1];
    const { tx, ty, fx, fy } = lonLatToTile(lon, lat, z);
    const buf = tileCache.get(`${z}/${tx}/${ty}`);
    const px = Math.min(254, Math.max(0, Math.floor(fx)));
    const py = Math.min(254, Math.max(0, Math.floor(fy)));
    const ax = fx - px, ay = fy - py;
    const hAt = (x, y) => {
      const o = (y * 256 + x) * 3;
      return buf[o] * 256 + buf[o + 1] + buf[o + 2] / 256 - 32768;
    };
    const h = (hAt(px, py) * (1 - ax) + hAt(px + 1, py) * ax) * (1 - ay) +
              (hAt(px, py + 1) * (1 - ax) + hAt(px + 1, py + 1) * ax) * ay;
    elev[q] = Math.max(0, h);
  }
  return elev;
}

// --- Globe borders.json -----------------------------------------------------
async function writeBorders(outGeoDir) {
  let world;
  try {
    world = req('world-atlas/countries-50m.json');
  } catch {
    world = createRequire('C:/tmp/geotools/package.json')('world-atlas/countries-50m.json');
  }
  const near = ['India', 'Nepal', 'Bhutan', 'Bangladesh', 'Myanmar', 'China', 'Pakistan', 'Sri Lanka', 'Afghanistan'];
  const geoms = world.objects.countries.geometries;
  const rings = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((p) => p[0].map((c) => [r2(c[0]), r2(c[1])]));
  const pick = (n) => rings(topo.feature(world, geoms.find((g) => g.properties.name === n)).geometry).filter((r) => r.length > 8);
  const mesh = topo
    .mesh(world, world.objects.countries, (a, b) => a !== b && (near.includes(a.properties.name) || near.includes(b.properties.name)))
    .coordinates.map((l) => l.map((c) => [r2(c[0]), r2(c[1])]));
  fs.writeFileSync(path.join(outGeoDir, 'borders.json'), JSON.stringify({ india: pick('India'), borders: mesh }));
}

// --- Region textures (12°x12° centered on SITE) ------------------------------
async function buildRegionTextures(cfg, outEarthDir) {
  const dayPath = path.join(OUT_ROOT, 'earth/day-8192.webp');
  const meta = await sharp(dayPath).metadata();
  const W = meta.width, H = meta.height; // 8192 x 4096
  const lon0 = cfg.site.lon - 6, lon1 = cfg.site.lon + 6;
  const lat0 = cfg.site.lat + 6, lat1 = cfg.site.lat - 6; // top, bottom
  const left = Math.max(0, Math.round(((lon0 + 180) / 360) * W));
  const right = Math.min(W, Math.round(((lon1 + 180) / 360) * W));
  const top = Math.max(0, Math.round(((90 - lat0) / 180) * H));
  const bottom = Math.min(H, Math.round(((90 - lat1) / 180) * H));

  const clearBuf = await sharp(dayPath)
    .extract({ left, top, width: right - left, height: bottom - top })
    .resize(1024, 1024, { kernel: 'lanczos3' })
    .modulate({ saturation: 1.15, brightness: 1.04 })
    .sharpen({ sigma: 0.7 })
    .toBuffer();
  await sharp(clearBuf).webp({ quality: 84 }).toFile(path.join(outEarthDir, 'region-clear.webp'));

  // Overlay seismic ShakeMap / intensity GIS field centered at epicenter inside the 12° box
  const ex = ((cfg.epicenter.lon - lon0) / 12) * 1024;
  const ey = ((lat0 - cfg.epicenter.lat) / 12) * 1024;
  const sx = ((cfg.site.lon - lon0) / 12) * 1024;
  const sy = ((lat0 - cfg.site.lat) / 12) * 1024;
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">
    <defs>
      <radialGradient id="shake" cx="${(ex/1024*100).toFixed(1)}%" cy="${(ey/1024*100).toFixed(1)}%" r="42%">
        <stop offset="0%" stop-color="#ff3b30" stop-opacity="0.72"/>
        <stop offset="22%" stop-color="#ff6b2c" stop-opacity="0.52"/>
        <stop offset="48%" stop-color="#f5a623" stop-opacity="0.30"/>
        <stop offset="78%" stop-color="#38d5e8" stop-opacity="0.12"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="1024" height="1024" fill="url(#shake)"/>
    <circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="46" fill="none" stroke="#ff453a" stroke-width="3" stroke-opacity="0.88"/>
    <circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="105" fill="none" stroke="#ff8a3d" stroke-width="2.2" stroke-dasharray="10 6" stroke-opacity="0.78"/>
    <circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="185" fill="none" stroke="#ffd166" stroke-width="1.8" stroke-dasharray="8 8" stroke-opacity="0.62"/>
    <circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="285" fill="none" stroke="#64d2ff" stroke-width="1.4" stroke-opacity="0.4"/>
    <line x1="${(ex - 110).toFixed(1)}" y1="${(ey + 45).toFixed(1)}" x2="${(ex + 110).toFixed(1)}" y2="${(ey - 45).toFixed(1)}" stroke="#ff9f0a" stroke-width="2.5" stroke-opacity="0.75"/>
    <circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="8" fill="#ffffff" stroke="#ff3b30" stroke-width="3"/>
    <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="5" fill="#64d2ff" fill-opacity="0.9"/>
  </svg>`);

  await sharp(clearBuf)
    .composite([{ input: svg, blend: 'screen' }])
    .webp({ quality: 84 })
    .toFile(path.join(outEarthDir, 'region-storm.webp'));
}

// --- GIS Raster Renderer (Before baseline & After seismic impact) ------------
function renderDemBaseRgb(elev, n, outSize, mode) {
  // Renders DEM elevation + hillshade into an RGB buffer of size outSize x outSize
  const cellM = (mode === 'l3' ? HALF_DETAIL * 2 : HALF_WIDE * 2) / (n - 1);
  const shade = new Float32Array(n * n);
  const lx = -0.62, ly = 0.56, lz = 0.55; // NW illumination
  let minE = 1e9, maxE = -1e9;
  for (let i = 0; i < n * n; i++) {
    if (elev[i] < minE) minE = elev[i];
    if (elev[i] > maxE) maxE = elev[i];
  }
  const span = Math.max(40, maxE - minE);
  for (let j = 0; j < n; j++) {
    const jm = Math.max(0, j - 1), jp = Math.min(n - 1, j + 1);
    for (let i = 0; i < n; i++) {
      const im = Math.max(0, i - 1), ip = Math.min(n - 1, i + 1);
      const dzdx = (elev[j * n + ip] - elev[j * n + im]) / (2 * cellM);
      const dzdy = (elev[jm * n + i] - elev[jp * n + i]) / (2 * cellM);
      const nx = -dzdx * 1.4, ny = -dzdy * 1.4, nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      shade[j * n + i] = Math.max(0.15, Math.min(1.25, (nx * lx + ny * ly + nz * lz) * inv * 1.15 + 0.25));
    }
  }
  const buf = Buffer.alloc(n * n * 3);
  for (let q = 0; q < n * n; q++) {
    const eNorm = Math.min(1, Math.max(0, (elev[q] - minE) / span));
    const s = shade[q];
    // Natural cartographic GIS ramp: deep alluvial green-slate -> upland olive-tan -> alpine stone
    const r = (24 + eNorm * 58 + Math.pow(eNorm, 2.2) * 42) * s;
    const g = (38 + eNorm * 46 + Math.pow(eNorm, 2.2) * 38) * s;
    const b = (34 + eNorm * 32 + Math.pow(eNorm, 2.2) * 40) * s;
    buf[3 * q] = Math.min(255, Math.max(0, Math.round(r)));
    buf[3 * q + 1] = Math.min(255, Math.max(0, Math.round(g)));
    buf[3 * q + 2] = Math.min(255, Math.max(0, Math.round(b)));
  }
  return { buf, minE, maxE, span };
}

function makeContourPaths(elev, n, size, stepM) {
  // Subtle elevation contour dots/lines sampled on grid for GIS feel
  const paths = [];
  for (let j = 2; j < n - 2; j += 2) {
    for (let i = 2; i < n - 2; i += 2) {
      const e = elev[j * n + i];
      const eR = elev[j * n + i + 2];
      const eD = elev[(j + 2) * n + i];
      const band = Math.floor(e / stepM);
      if (Math.floor(eR / stepM) !== band || Math.floor(eD / stepM) !== band) {
        const x = (i / (n - 1)) * size;
        const y = (j / (n - 1)) * size;
        paths.push(`M${x.toFixed(1)} ${y.toFixed(1)}h2.5`);
      }
    }
  }
  return paths.join('');
}

async function processSite(key, cfg) {
  console.log(`\n=== Processing ${key} ===`);
  const rawDir = path.join(RAW_ROOT, key);
  const outGeo = path.join(cfg.outDir, 'geospatial');
  const outImg = path.join(cfg.outDir, 'imagery');
  const outEarth = path.join(cfg.outDir, 'earth');
  fs.mkdirSync(outGeo, { recursive: true });
  fs.mkdirSync(outImg, { recursive: true });
  fs.mkdirSync(outEarth, { recursive: true });

  proj4.defs(cfg.utmName, cfg.utmProj);
  const [CX, CY] = proj4('WGS84', cfg.utmName, [cfg.site.lon, cfg.site.lat]);
  const P = (lon, lat) => {
    const [e, n] = proj4('WGS84', cfg.utmName, [lon, lat]);
    return [e - CX, n - CY]; // metres, +east, +north
  };
  const K = (p) => [r3(p[0] / 1000), r3(-p[1] / 1000)]; // scene km, +x east, -z north

  // 1. Borders + region globe patches
  await writeBorders(outGeo);
  await buildRegionTextures(cfg, outEarth);

  // 2. DEM l3 (513x513, 8.192km) and l2 (257x257, 34km)
  console.log('Sampling DEM l3 & l2 from AWS Terrain Tiles...');
  const elevL3 = await sampleDemGrid(cfg.utmName, CX, CY, HALF_DETAIL, 513, 11);
  const elevL2 = await sampleDemGrid(cfg.utmName, CX, CY, HALF_WIDE, 257, 9);
  fs.writeFileSync(path.join(outGeo, 'dem-l3.bin'), Buffer.from(Int16Array.from(elevL3, (v) => Math.round(v * 10)).buffer));
  fs.writeFileSync(path.join(outGeo, 'dem-l2.bin'), Buffer.from(Int16Array.from(elevL2, (v) => Math.round(v * 10)).buffer));

  const demAtM = (xm, ym) => {
    const u = Math.min(511.999, Math.max(0, ((xm + HALF_DETAIL) / (2 * HALF_DETAIL)) * 512));
    const v = Math.min(511.999, Math.max(0, ((HALF_DETAIL - ym) / (2 * HALF_DETAIL)) * 512));
    const i = u | 0, j = v | 0, a = u - i, b = v - j;
    return (elevL3[j * 513 + i] * (1 - a) + elevL3[j * 513 + i + 1] * a) * (1 - b) +
           (elevL3[(j + 1) * 513 + i] * (1 - a) + elevL3[(j + 1) * 513 + i + 1] * a) * b;
  };
  const slopeAtM = (xm, ym) => {
    const d = 40;
    const dzdx = (demAtM(xm + d, ym) - demAtM(xm - d, ym)) / (2 * d);
    const dzdy = (demAtM(xm, ym + d) - demAtM(xm, ym - d)) / (2 * d);
    return Math.hypot(dzdx, dzdy);
  };

  // 3. Parse OSM data
  const osm = JSON.parse(fs.readFileSync(path.join(rawDir, 'osm.json'), 'utf8')).elements;
  const osmWide = JSON.parse(fs.readFileSync(path.join(rawDir, 'osm_wide.json'), 'utf8')).elements;

  // Seismic intensity & ground-failure susceptibility field at any point (xm, ym) in metres
  // Models realistic local amplification (alluvial lowlands + steep fault slopes + epicenter proximity)
  const [epiX, epiY] = P(cfg.epicenter.lon, cfg.epicenter.lat);
  const epiDirX = epiX / (Math.hypot(epiX, epiY) || 1);
  const epiDirY = epiY / (Math.hypot(epiX, epiY) || 1);
  let minElev = 1e9;
  for (let i = 0; i < elevL3.length; i++) if (elevL3[i] < minElev) minElev = elevL3[i];

  const hazardAtM = (xm, ym) => {
    const xk = xm / 1000, zk = -ym / 1000;
    const cx = cfg.hazardCenter.x, cz = cfg.hazardCenter.z;
    const dx = xk - cx, dz = zk - cz;
    const cosA = Math.cos(cfg.faultAngleRad), sinA = Math.sin(cfg.faultAngleRad);
    const u = dx * cosA + dz * sinA;
    const v = -dx * sinA + dz * cosA;
    // Elliptical seismic stress / rupture zone + directional epicenter gradient
    const ellipse = Math.exp(-(u * u) / 6.8 - (v * v) / 2.2);
    const epiBias = Math.max(0, (xm * epiDirX + ym * epiDirY) / 14000) * 0.22;
    const elev = demAtM(xm, ym);
    const slope = slopeAtM(xm, ym);
    // Low alluvial basin liquefaction OR steep slope seismic amplification
    const alluvial = Math.exp(-Math.max(0, elev - minElev) / 38) * 0.32;
    const slopeAmp = Math.min(0.42, slope * 1.15);
    return Math.min(1.0, Math.max(0, ellipse * 0.68 + alluvial * ellipse + slopeAmp * 0.65 + epiBias * ellipse));
  };

  // 4. Buildings + GIS seismic damage grades
  const B = [];
  for (const e of osm) {
    if (!e.tags?.building || !(e.geometry?.length > 3)) continue;
    let ring = e.geometry.slice(0, -1).map((g) => P(g.lon, g.lat));
    ring = ring.filter((p, i) => {
      const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length];
      return Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) > 0.4;
    });
    if (ring.length < 3 || ring.length > 120 || ring.some((p) => Math.max(Math.abs(p[0]), Math.abs(p[1])) > 8150)) continue;
    let A = 0;
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; A += p[0] * q[1] - q[0] * p[1]; });
    if (A < 0) ring.reverse();
    A = Math.abs(A / 2);
    if (A < 12) continue;

    const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length;
    const cy = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    const lv = parseFloat(e.tags['building:levels']);
    const seed = ((e.id * 2654435761) % 4294967296) / 4294967296;
    const h = lv ? lv * 3.2 : A < 60 ? 3.8 : 3.5 * (A > 900 ? 2 : 1 + Math.floor(seed * 3.4));
    const tStr = String(e.tags.building || '') + ' ' + String(e.tags.amenity || '');
    const type = /hospital|clinic/i.test(tStr) ? 7
      : /school|university|college/i.test(tStr) ? 5
      : /temple|mosque|church|monastery|place_of_worship/i.test(tStr) ? 4
      : /hotel|guest/i.test(tStr) ? 2
      : /commercial|industrial|retail|office|warehouse/i.test(tStr) ? 6
      : 1;

    // GIS Seismic Vulnerability Score: hazard intensity + structural vulnerability (tall/unreinforced/irregular)
    const haz = hazardAtM(cx, cy);
    const vuln = haz + (h > 10 ? 0.12 : 0) + (seed - 0.5) * 0.24;
    const cls = vuln > 0.72 ? 3 : vuln > 0.54 ? 2 : vuln > 0.36 ? 1 : 0;

    B.push({ id: e.id, ring, A, h: cls === 3 ? Math.min(h, 3.6) : h, cls, type, flags: lv ? 2 : 0, c: [cx, cy] });
  }
  const mapped = B.length;
  console.log(`${key} buildings parsed:`, mapped, {
    destroyed: B.filter((b) => b.cls === 3).length,
    damaged: B.filter((b) => b.cls === 2).length,
    possible: B.filter((b) => b.cls === 1).length,
  });

  const n = B.length;
  const tv = B.reduce((s, b) => s + b.ring.length, 0);
  const bParts = [
    Uint32Array.of(n, tv),
    Uint32Array.from(B, (b) => b.id),
    Uint16Array.from(B, (b) => Math.round(b.h * 10)),
    Int16Array.from(B.flatMap((b) => b.ring.flatMap((p) => [Math.round(p[0] * 4), Math.round(-p[1] * 4)]))),
    Uint8Array.from(B, (b) => b.ring.length),
    Uint8Array.from(B, (b) => b.cls),
    Uint8Array.from(B, (b) => b.type),
    Uint8Array.from(B, (b) => b.flags),
  ];
  fs.writeFileSync(path.join(outGeo, 'buildings.bin'), Buffer.concat(bParts.map((a) => Buffer.from(a.buffer))));

  // 5. Roads + Dijkstra routing between real hospitals
  const RANK = { motorway: 3, trunk: 3, primary: 3, secondary: 2, tertiary: 2 };
  const drive = osm.filter((e) => e.tags?.highway && !/construction|footway|steps|path|proposed|track|service/.test(e.tags.highway) && e.geometry?.length > 1);
  const lines = drive.map((e) => ({
    r: RANK[e.tags.highway.replace('_link', '')] || 1,
    bridge: !!(e.tags.bridge && e.tags.bridge !== 'no'),
    p: e.geometry.map((g) => P(g.lon, g.lat)),
  }));
  const inBox = (p) => Math.max(Math.abs(p[0]), Math.abs(p[1])) < 8150;
  const L = lines.filter((l) => l.p.every(inBox));
  fs.writeFileSync(
    path.join(outGeo, 'roads.bin'),
    Buffer.concat(
      [
        Uint32Array.of(L.length, L.reduce((s, l) => s + l.p.length, 0)),
        Int16Array.from(L.flatMap((l) => l.p.flatMap((p) => [Math.round(p[0] * 4), Math.round(-p[1] * 4)]))),
        Uint16Array.from(L, (l) => l.p.length),
        Uint8Array.from(L, (l) => l.r),
      ].map((a) => Buffer.from(a.buffer)),
    ),
  );

  // Classify road segments exposed to high seismic ground failure / bridge stress
  const damagedRoads = [];
  for (const l of L) {
    let maxH = 0;
    for (const p of l.p) maxH = Math.max(maxH, hazardAtM(p[0], p[1]));
    if (l.bridge && maxH > 0.42) maxH += 0.2;
    const g = maxH > 0.72 ? 3 : maxH > 0.56 ? 2 : maxH > 0.44 ? 1 : 0;
    if (g > 0) damagedRoads.push({ g, b: l.bridge ? 1 : 0, p: l.p });
  }

  // Build road graph + solve pre-quake vs post-quake emergency route
  const pos = new Map(), adj = new Map();
  let removed = 0;
  const idOf = (p) => p[0].toFixed(1) + '|' + p[1].toFixed(1);
  for (const l of L) {
    for (let i = 1; i < l.p.length; i++) {
      const a = l.p[i - 1], b = l.p[i], A = idOf(a), Z = idOf(b);
      pos.set(A, a); pos.set(Z, b);
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const h = hazardAtM(mid[0], mid[1]) + (l.bridge ? 0.16 : 0);
      const bad = h > 0.68;
      if (bad) removed++;
      const w = Math.hypot(a[0] - b[0], a[1] - b[1]);
      (adj.get(A) || adj.set(A, []).get(A)).push([Z, w, bad]);
      (adj.get(Z) || adj.set(Z, []).get(Z)).push([A, w, bad]);
    }
  }
  const nearest = (p) => {
    let k = null, m = 1e9;
    for (const [q, v] of pos) {
      if (!adj.get(q).some((e) => !e[2])) continue;
      const dd = Math.hypot(v[0] - p[0], v[1] - p[1]);
      if (dd < m) { m = dd; k = q; }
    }
    return k;
  };
  function solve(a, b, avoid) {
    const D = new Map([[a, 0]]), prev = new Map(), heap = [[0, a]];
    const push = (e) => { let i = heap.push(e) - 1; while (i && heap[(i - 1) >> 1][0] > heap[i][0]) { [heap[i], heap[(i - 1) >> 1]] = [heap[(i - 1) >> 1], heap[i]]; i = (i - 1) >> 1; } };
    const pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
    while (heap.length) {
      const [du, u] = pop();
      if (u === b) break;
      if (du > D.get(u)) continue;
      for (const [v, w, bad] of adj.get(u)) {
        if (avoid && bad) continue;
        const nd = du + w;
        if (nd < (D.get(v) ?? 1e12)) { D.set(v, nd); prev.set(v, u); push([nd, v]); }
      }
    }
    if (!D.has(b)) return null;
    const pth = [b];
    while (pth[0] !== a) pth.unshift(prev.get(pth[0]));
    return { m: D.get(b), p: pth.map((k) => pos.get(k)) };
  }

  // Priority 500m cells
  const CELL = 500, Z = new Map();
  const zc = (p) => [Math.floor(p[0] / CELL), Math.floor(p[1] / CELL)];
  for (const b of B) {
    const c = zc(b.c), k = c.join();
    const z = Z.get(k) || Z.set(k, { c, n: [0, 0, 0, 0], t: 0 }).get(k);
    z.n[b.cls]++;
    z.t++;
  }
  const zones = [...Z.values()]
    .filter((z) => inBox([z.c[0] * CELL, z.c[1] * CELL]) && z.n[3] + z.n[2] > 0)
    .sort((a, b) => b.n[3] - a.n[3] || b.n[2] - a.n[2] || b.t - a.t)
    .map((z, i) => ({
      rank: i + 1,
      x: r3(((z.c[0] + 0.5) * CELL) / 1000),
      z: r3(-((z.c[1] + 0.5) * CELL) / 1000),
      destroyed: z.n[3],
      damaged: z.n[2],
      possible: z.n[1],
      structures: z.t,
    }));

  const hospA = P(cfg.hospitals[0].lon, cfg.hospitals[0].lat);
  const hospB = P(cfg.hospitals[1].lon, cfg.hospitals[1].lat);
  const nA = nearest(hospA), nB = nearest(hospB);
  const linkPre = solve(nA, nB, false);
  const linkPost = solve(nA, nB, true);
  // Find cut point along linkPre (or fall back to midpoint if unbroken)
  let cutEdge = linkPre.p.slice(1).map((v, i) => [linkPre.p[i], v]).find(([u, v]) => adj.get(idOf(u))?.find((e) => e[0] === idOf(v))?.[2]);
  if (!cutEdge) {
    const midIdx = Math.floor(linkPre.p.length / 2);
    cutEdge = [linkPre.p[midIdx], linkPre.p[Math.min(linkPre.p.length - 1, midIdx + 1)]];
  }
  const zoneP = (z) => [z.x * 1000, -z.z * 1000];
  let openCandidate = zones.slice(0, 10).map((z) => ({ z, r: solve(nA, nearest(zoneP(z)), true) })).find((o) => o.r && o.r.m > 400);
  if (!openCandidate) openCandidate = { z: zones[0], r: solve(nA, nearest(zoneP(zones[0])), false) };

  const lenKm = (g) => damagedRoads.filter((r) => r.g === g).reduce((s, r) => s + r.p.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - r.p[i][0], p[1] - r.p[i][1]), 0), 0) / 1000;
  const counts = {
    destroyed: B.filter((b) => b.cls === 3).length,
    damaged: B.filter((b) => b.cls === 2).length,
    possible: B.filter((b) => b.cls === 1).length,
    graded: B.filter((b) => b.cls > 0).length,
    footprints: mapped,
    schematic: 0,
    outside: 0,
  };
  const aoiBox = [[-7.6, -7.6], [7.6, -7.6], [7.6, 7.6], [-7.6, 7.6], [-7.6, -7.6]];
  const scenario = {
    types: ['Not recorded', 'Residential', 'Hotel', 'Cemetery', 'Place of worship', 'School or university', 'Commercial / Industrial', 'Hospital or care'],
    counts,
    roads: {
      destroyedKm: r3(lenKm(3)),
      damagedKm: r3(lenKm(2)),
      possibleKm: r3(lenKm(1)),
      bridgesDestroyed: damagedRoads.filter((r) => r.b && r.g === 3).length,
      bridges: L.filter((l) => l.bridge).length,
    },
    damagedRoads: damagedRoads.map((r) => ({ g: r.g, b: r.b, p: r.p.map(K) })),
    zones: zones.slice(0, 60),
    route: {
      linkBeforeM: Math.round(linkPre.m),
      linkAfterM: linkPost ? Math.round(linkPost.m) : null,
      link: linkPre.p.map(K),
      cutAt: K(cutEdge[0]),
      openM: Math.round(openCandidate.r.m),
      openZone: openCandidate.z.rank,
      open: openCandidate.r.p.map(K),
      hospitals: [
        { name: cfg.hospitals[0].name, at: K(hospA) },
        { name: cfg.hospitals[1].name, at: K(hospB) },
      ],
      segmentsRemoved: removed,
    },
    aoi: aoiBox,
    dams: [],
  };
  fs.writeFileSync(path.join(outGeo, 'scenario-layers.json'), JSON.stringify(scenario));
  console.log(`${key} route:`, { linkBeforeM: scenario.route.linkBeforeM, linkAfterM: scenario.route.linkAfterM, openM: scenario.route.openM, zones: zones.length });

  // 6. Seismic hazard / ground-failure extent raster (flood-extent.webp slot)
  const HZ = 1024;
  const hazBuf = Buffer.alloc(HZ * HZ);
  for (let j = 0; j < HZ; j++) {
    const ym = HALF_DETAIL - (j / (HZ - 1)) * 2 * HALF_DETAIL;
    for (let i = 0; i < HZ; i++) {
      const xm = -HALF_DETAIL + (i / (HZ - 1)) * 2 * HALF_DETAIL;
      const h = hazardAtM(xm, ym);
      // Threshold around 0.42 so it forms crisp ground-failure & high-shaking zones
      const v = h > 0.36 ? Math.min(255, Math.round(((h - 0.36) / 0.54) * 255)) : 0;
      hazBuf[j * HZ + i] = v;
    }
  }
  await sharp(hazBuf, { raw: { width: HZ, height: HZ, channels: 1 } })
    .resize(2048, 2048, { kernel: 'cubic' })
    .blur(1.2)
    .webp({ quality: 86 })
    .toFile(path.join(outGeo, 'flood-extent.webp'));

  // 7. Pipeline stack rasters (stack-footprints.webp & stack-zones.webp)
  const S = 1536, SC = [0.35, -0.55], SW = 6;
  const pxStack = (x, z) => `${(((x - SC[0]) / SW + 0.5) * S).toFixed(1)} ${(((z - SC[1]) / SW + 0.5) * S).toFixed(1)}`;
  const col = ['#5d7186', '#F2D35A', '#F39A43', '#F04B52'];
  const pathsD = ['', '', '', ''];
  for (const b of B) {
    let s = 'M';
    b.ring.forEach((p, idx) => {
      const [xk, zk] = K(p);
      s += (idx ? 'L' : '') + pxStack(xk, zk);
    });
    pathsD[b.cls] += s + 'Z';
  }
  const svgWrap = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">${body}</svg>`);
  await sharp(svgWrap(pathsD.map((d, k) => `<path d="${d}" fill="${col[k]}" fill-opacity="${k ? 1 : 0.55}"/>`).join('')))
    .webp({ quality: 86, alphaQuality: 90 })
    .toFile(path.join(outGeo, 'stack-footprints.webp'));

  const cs = (0.5 / SW) * S;
  const maxZ = zones[0]?.destroyed || 1;
  await sharp(
    svgWrap(
      zones
        .filter((z) => z.destroyed > 0)
        .map((z) => {
          const [x, y] = pxStack(z.x - 0.25, z.z - 0.25).split(' ');
          const t = Math.sqrt(z.destroyed / maxZ);
          return `<rect x="${+x + 3}" y="${+y + 3}" width="${cs - 6}" height="${cs - 6}" fill="${t > 0.55 ? '#F04B52' : '#F39A43'}" fill-opacity="${(0.14 + 0.72 * t).toFixed(2)}"/>`;
        })
        .join(''),
    ),
  )
    .webp({ quality: 86 })
    .toFile(path.join(outGeo, 'stack-zones.webp'));

  // 8. Reconstructed GIS Before & After Terrain Maps (l3 = 2048px, l2 = 1536px)
  const renderGisPair = async (level, elev, gridN, halfM, size, osmSet, q) => {
    const { buf } = renderDemBaseRgb(elev, gridN, size, level);
    const baseImg = await sharp(buf, { raw: { width: gridN, height: gridN, channels: 3 } })
      .resize(size, size, { kernel: 'cubic' })
      .png()
      .toBuffer();

    const toPx = (p) => `${(((p[0] + halfM) / (2 * halfM)) * size).toFixed(1)},${(((halfM - p[1]) / (2 * halfM)) * size).toFixed(1)}`;
    const waterPoly = [], waterLine = [], roadMain = [], roadSec = [], roadLocal = [];
    for (const e of osmSet) {
      if (!e.geometry?.length) continue;
      const pts = e.geometry.map((g) => P(g.lon, g.lat));
      if (pts.every((p) => Math.max(Math.abs(p[0]), Math.abs(p[1])) > halfM * 1.15)) continue;
      const dStr = 'M' + pts.map(toPx).join('L');
      if (e.tags?.natural === 'water' || (e.tags?.waterway === 'riverbank')) {
        waterPoly.push(dStr + 'Z');
      } else if (e.tags?.waterway) {
        waterLine.push(dStr);
      } else if (e.tags?.highway) {
        const hw = e.tags.highway;
        if (/motorway|trunk|primary/.test(hw)) roadMain.push(dStr);
        else if (/secondary|tertiary/.test(hw)) roadSec.push(dStr);
        else if (level === 'l3' && !/footway|path|steps/.test(hw)) roadLocal.push(dStr);
      }
    }

    const contourD = makeContourPaths(elev, gridN, size, level === 'l3' ? 40 : 150);
    // GIS grid lines (every 2km for l3, 10km for l2)
    const stepKm = level === 'l3' ? 2000 : 10000;
    let gridLines = '';
    for (let m = -Math.floor(halfM / stepKm) * stepKm; m <= halfM; m += stepKm) {
      const p = (((m + halfM) / (2 * halfM)) * size).toFixed(1);
      gridLines += `M${p} 0V${size}M0 ${p}H${size}`;
    }

    // Build neutral building footprints for Before
    let bAll = '';
    if (level === 'l3') {
      for (const b of B) bAll += 'M' + b.ring.map(toPx).join('L') + 'Z';
    }

    const beforeSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
      <path d="${contourD}" stroke="#7aa398" stroke-opacity="0.16" stroke-width="1" fill="none"/>
      <path d="${gridLines}" stroke="#8fb0c9" stroke-opacity="0.10" stroke-width="1" fill="none"/>
      <path d="${waterPoly.join('')}" fill="#174463" fill-opacity="0.88" stroke="#2c6f9c" stroke-width="1.2"/>
      <path d="${waterLine.join('')}" fill="none" stroke="#1e567d" stroke-width="${level === 'l3' ? 3 : 4}" stroke-linecap="round"/>
      ${bAll ? `<path d="${bAll}" fill="#6e8296" fill-opacity="0.62" stroke="#90a5ba" stroke-width="0.6" stroke-opacity="0.5"/>` : ''}
      <path d="${roadLocal.join('')}" fill="none" stroke="#7890a8" stroke-opacity="0.35" stroke-width="1.1"/>
      <path d="${roadSec.join('')}" fill="none" stroke="#9bb7d4" stroke-opacity="0.62" stroke-width="${level === 'l3' ? 2.2 : 1.8}"/>
      <path d="${roadMain.join('')}" fill="none" stroke="#c8dcf0" stroke-opacity="0.85" stroke-width="${level === 'l3' ? 3.4 : 2.8}"/>
    </svg>`);

    await sharp(baseImg)
      .composite([{ input: beforeSvg }])
      .webp({ quality: q })
      .toFile(path.join(outImg, `before-${level}.webp`));

    // After event: GIS Seismic ShakeMap intensity + Ground Failure + Graded structures + Stressed corridors
    // Generate smooth ShakeMap / hazard RGBA overlay on 512 grid
    const S2 = 512;
    const shakeRgba = Buffer.alloc(S2 * S2 * 4);
    for (let j = 0; j < S2; j++) {
      const ym = halfM - (j / (S2 - 1)) * 2 * halfM;
      for (let i = 0; i < S2; i++) {
        const xm = -halfM + (i / (S2 - 1)) * 2 * halfM;
        // Scale for l2 so wide view also shows clear regional seismic shaking gradient
        const h = level === 'l3' ? hazardAtM(xm, ym) : Math.max(hazardAtM(xm, ym), Math.exp(-(Math.hypot(xm, ym) ** 2) / (2 * 18000 * 18000)) * 0.72);
        const o = (j * S2 + i) * 4;
        if (h < 0.22) {
          shakeRgba[o + 3] = 0;
        } else {
          const t = Math.min(1, (h - 0.22) / 0.65);
          // Amber -> Orange -> Seismic Crimson ramp
          shakeRgba[o] = Math.round(235 + 20 * t);
          shakeRgba[o + 1] = Math.round(180 * (1 - t * 0.85));
          shakeRgba[o + 2] = Math.round(45 * (1 - t));
          shakeRgba[o + 3] = Math.round((0.12 + 0.44 * t) * 255);
        }
      }
    }
    const shakeImg = await sharp(shakeRgba, { raw: { width: S2, height: S2, channels: 4 } })
      .resize(size, size, { kernel: 'cubic' })
      .png()
      .toBuffer();

    const dmgRoadD = ['', '', '', ''];
    for (const r of damagedRoads) {
      const dStr = 'M' + r.p.map(toPx).join('L');
      dmgRoadD[r.g] += dStr;
    }

    const afterSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
      <path d="${gridLines}" stroke="#ff9f5a" stroke-opacity="0.14" stroke-width="1" fill="none"/>
      <path d="${waterPoly.join('')}" fill="#102b40" fill-opacity="0.88" stroke="#2c6f9c" stroke-width="1.2"/>
      <path d="${waterLine.join('')}" fill="none" stroke="#184363" stroke-width="${level === 'l3' ? 3 : 4}"/>
      <path d="${roadLocal.join('')}" fill="none" stroke="#5b6f84" stroke-opacity="0.3" stroke-width="1"/>
      <path d="${roadSec.join('')}" fill="none" stroke="#7d95ad" stroke-opacity="0.52" stroke-width="${level === 'l3' ? 2 : 1.6}"/>
      <path d="${roadMain.join('')}" fill="none" stroke="#9db5cc" stroke-opacity="0.72" stroke-width="${level === 'l3' ? 3 : 2.5}"/>
      ${level === 'l3' ? `
        <path d="${dmgRoadD[2]}" fill="none" stroke="#F39A43" stroke-opacity="0.82" stroke-width="3.2"/>
        <path d="${dmgRoadD[3]}" fill="none" stroke="#F04B52" stroke-opacity="0.92" stroke-width="4.2"/>
        ${[0, 1, 2, 3].map((k) => {
          const bd = B.filter((b) => b.cls === k).map((b) => 'M' + b.ring.map(toPx).join('L') + 'Z').join('');
          return bd ? `<path d="${bd}" fill="${col[k]}" fill-opacity="${k ? 0.92 : 0.45}"/>` : '';
        }).join('')}
      ` : `
        <circle cx="${(size / 2 + cfg.hazardCenter.x / 68 * size).toFixed(1)}" cy="${(size / 2 + cfg.hazardCenter.z / 68 * size).toFixed(1)}" r="${(size * 0.14).toFixed(1)}" fill="none" stroke="#F04B52" stroke-width="2.5" stroke-dasharray="12 8" stroke-opacity="0.85"/>
        <circle cx="${(size / 2 + cfg.hazardCenter.x / 68 * size).toFixed(1)}" cy="${(size / 2 + cfg.hazardCenter.z / 68 * size).toFixed(1)}" r="${(size * 0.28).toFixed(1)}" fill="none" stroke="#F39A43" stroke-width="2" stroke-dasharray="10 8" stroke-opacity="0.65"/>
      `}
    </svg>`);

    await sharp(baseImg)
      .modulate({ brightness: 0.78, saturation: 0.72 })
      .composite([{ input: shakeImg }, { input: afterSvg }])
      .webp({ quality: q })
      .toFile(path.join(outImg, `after-${level}.webp`));
  };

  console.log(`Rendering GIS Before/After maps for ${key}...`);
  await Promise.all([
    renderGisPair('l3', elevL3, 513, HALF_DETAIL, 2048, osm, 84),
    renderGisPair('l2', elevL2, 257, HALF_WIDE, 1536, osmWide, 80),
  ]);
  console.log(`Done ${key}!`);
}

for (const [key, cfg] of Object.entries(SITES)) {
  await processSite(key, cfg);
}
