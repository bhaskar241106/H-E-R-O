import * as THREE from 'three';
import { ASSET_PREFIX, HALF_DETAIL, HALF_WIDE, VERTICAL_EXAGGERATION as VE } from './scenario';

const ROOT = `${import.meta.env.BASE_URL}assets/landing/`;
const buf = async (p: string) => {
  const r = await fetch(ROOT + p);
  if (!r.ok) throw new Error(`${p}: ${r.status}`);
  return r.arrayBuffer();
};
export const json = async <T,>(p: string): Promise<T> => JSON.parse(new TextDecoder().decode(await buf(p)));

/** Decodes off the main thread, so a 4K texture never blocks scrolling. */
export async function texture(p: string, { srgb = true, aniso = 8, mips = true } = {}) {
  const r = await fetch(ROOT + p);
  if (!r.ok) throw new Error(`${p}: ${r.status}`);
  const bmp = await createImageBitmap(await r.blob(), { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const t = new THREE.Texture(bmp as unknown as HTMLImageElement);
  t.flipY = false; // v = 0 is north / top in every shader
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.generateMipmaps = mips;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  t.onUpdate = () => { bmp.close(); t.onUpdate = null as never; };
  return t;
}

export class Dem {
  tex: THREE.DataTexture;
  constructor(public data: Int16Array, public n: number, public half: number) {
    const h = new Uint16Array(n * n);
    for (let i = 0; i < h.length; i++) h[i] = THREE.DataUtils.toHalfFloat(data[i] / 10);
    this.tex = new THREE.DataTexture(h, n, n, THREE.RedFormat, THREE.HalfFloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.tex.needsUpdate = true;
  }
  /** Displayed ground height in km (vertical exaggeration included) at scene x/z. */
  at(x: number, z: number) {
    const m = this.n - 1;
    const u = Math.min(m - 0.001, Math.max(0, ((x + this.half) / (2 * this.half)) * m));
    const v = Math.min(m - 0.001, Math.max(0, ((z + this.half) / (2 * this.half)) * m));
    const i = u | 0, j = v | 0, a = u - i, b = v - j, d = this.data, n = this.n;
    const h = (d[j * n + i] * (1 - a) + d[j * n + i + 1] * a) * (1 - b) + (d[(j + 1) * n + i] * (1 - a) + d[(j + 1) * n + i + 1] * a) * b;
    return (h / 10000) * VE;
  }
}

export type BuildingSet = {
  count: number; ids: Uint32Array; height: Uint16Array; verts: Int16Array; start: Uint32Array; nv: Uint8Array;
  grade: Uint8Array; type: Uint8Array; flags: Uint8Array; cx: Float32Array; cz: Float32Array; radius: Float32Array;
};
function parseBuildings(b: ArrayBuffer): BuildingSet {
  const [n, tv] = new Uint32Array(b, 0, 2);
  let o = 8;
  const ids = new Uint32Array(b, o, n); o += 4 * n;
  const height = new Uint16Array(b, o, n); o += 2 * n;
  const verts = new Int16Array(b, o, tv * 2); o += 4 * tv;
  const nv = new Uint8Array(b, o, n), grade = new Uint8Array(b, o + n, n), type = new Uint8Array(b, o + 2 * n, n), flags = new Uint8Array(b, o + 3 * n, n);
  const start = new Uint32Array(n), cx = new Float32Array(n), cz = new Float32Array(n), radius = new Float32Array(n);
  let s = 0;
  for (let i = 0; i < n; i++) {
    start[i] = s;
    let x = 0, z = 0;
    for (let k = 0; k < nv[i]; k++) { x += verts[2 * (s + k)]; z += verts[2 * (s + k) + 1]; }
    cx[i] = x / nv[i] / 4000; cz[i] = z / nv[i] / 4000;
    for (let k = 0; k < nv[i]; k++) radius[i] = Math.max(radius[i], Math.hypot(verts[2 * (s + k)] / 4000 - cx[i], verts[2 * (s + k) + 1] / 4000 - cz[i]));
    s += nv[i];
  }
  return { count: n, ids, height, verts, start, nv, grade, type, flags, cx, cz, radius };
}

export type Roads = { count: number; verts: Int16Array; len: Uint16Array; rank: Uint8Array };
function parseRoads(b: ArrayBuffer): Roads {
  const [n, tv] = new Uint32Array(b, 0, 2);
  let o = 8;
  const verts = new Int16Array(b, o, tv * 2); o += 4 * tv;
  const len = new Uint16Array(b, o, n); o += 2 * n;
  return { count: n, verts, len, rank: new Uint8Array(b, o, n) };
}

type P2 = [number, number];
export type Zone = { rank: number; x: number; z: number; destroyed: number; damaged: number; possible: number; structures: number };
export type Layers = {
  types: string[];
  counts: { destroyed: number; damaged: number; possible: number; graded: number; footprints: number; schematic: number; outside: number };
  roads: { destroyedKm: number; damagedKm: number; possibleKm: number; bridgesDestroyed: number; bridges: number };
  damagedRoads: { g: number; b: number; p: P2[] }[];
  zones: Zone[];
  route: { linkBeforeM: number; linkAfterM: number | null; link: P2[]; cutAt: P2; openM: number; openZone: number; open: P2[]; hospitals: { name: string; at: P2 }[]; segmentsRemoved: number };
  aoi: P2[];
  dams: { grade: string; at: P2 }[];
};
export type Borders = { india: P2[][]; borders: P2[][] };

const once = <T,>(f: () => Promise<T>) => { let p: Promise<T> | null = null; return () => (p ??= f().catch((e) => { p = null; throw e; })); };

/** Hero globe. The only group fetched on first load. */
export const loadGlobe = (size: 8192 | 4096) => Promise.all([
  texture(`earth/day-${size}.webp`), texture('earth/night-4096.webp', { srgb: false }), texture('earth/clouds-4096.webp', { srgb: false }),
]);
export const loadRegion = once(() => Promise.all([
  texture(`${ASSET_PREFIX}earth/region-clear.webp`), texture(`${ASSET_PREFIX}earth/region-storm.webp`), json<Borders>(`${ASSET_PREFIX}geospatial/borders.json`),
]));
/** Ground tiles, elevation and vectors. Fetched when the camera starts its approach. */
export const loadGround = once(async () => {
  const [wb, wa, db, da, dl2, dl3, flood, layers] = await Promise.all([
    texture(`${ASSET_PREFIX}imagery/before-l2.webp`), texture(`${ASSET_PREFIX}imagery/after-l2.webp`), texture(`${ASSET_PREFIX}imagery/before-l3.webp`), texture(`${ASSET_PREFIX}imagery/after-l3.webp`),
    buf(`${ASSET_PREFIX}geospatial/dem-l2.bin`), buf(`${ASSET_PREFIX}geospatial/dem-l3.bin`), texture(`${ASSET_PREFIX}geospatial/flood-extent.webp`, { srgb: false }), json<Layers>(`${ASSET_PREFIX}geospatial/scenario-layers.json`),
  ]);
  return { wide: [wb, wa] as const, detail: [db, da] as const, demWide: new Dem(new Int16Array(dl2), 257, HALF_WIDE), dem: new Dem(new Int16Array(dl3), 513, HALF_DETAIL), flood, layers };
});
export type Ground = Awaited<ReturnType<typeof loadGround>>;
export const loadCity = once(async () => {
  const [b, r, fp, zn] = await Promise.all([buf(`${ASSET_PREFIX}geospatial/buildings.bin`), buf(`${ASSET_PREFIX}geospatial/roads.bin`), texture(`${ASSET_PREFIX}geospatial/stack-footprints.webp`), texture(`${ASSET_PREFIX}geospatial/stack-zones.webp`)]);
  return { buildings: parseBuildings(b), roads: parseRoads(r), stack: [fp, zn] as const };
});
export type City = Awaited<ReturnType<typeof loadCity>>;
export const MODELS = { building: ROOT + 'models/damaged-building.glb', drone: ROOT + 'models/drone.glb', satellite: ROOT + 'models/satellite.glb' };
