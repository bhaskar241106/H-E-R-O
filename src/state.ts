import { useSyncExternalStore } from 'react';

/** Per-frame values. Mutated in place and read inside the render loop; never triggers React. */
export const rt = {
  /** Film clock in viewport heights, damped. */
  t: 0,
  tRaw: 0,
  altitudeKm: 9800,
  pointer: { x: 0, y: 0 },
  spin: 0,
  spinVel: 0,
  dragging: false,
  wipe: 1,
  wipeUser: null as number | null,
  vw: 1,
  vh: 1,
  reveal: 0,
};

export type LayerKey = 'flood' | 'buildings' | 'roads' | 'zones' | 'routes';
export type Picked = { index: number; id: number; grade: number; type: number; flags: number; height: number; lon: number; lat: number };
export type Theme = 'dark' | 'light';
export type UI = {
  mode: 'film' | 'explore';
  exploreRoute: string;
  theme: Theme;
  chapter: number;
  ready: boolean;
  progress: number;
  regionReady: boolean;
  detailReady: boolean;
  webgl: boolean;
  paused: boolean;
  reduced: boolean;
  tier: 'high' | 'medium' | 'low';
  layers: Record<LayerKey, boolean>;
  view: 'analysis' | 'before' | 'after';
  picked: Picked | null;
  zone: number | null;
};

const mq = (q: string) => typeof matchMedia !== 'undefined' && matchMedia(q).matches;
function detectTier(): UI['tier'] {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const mobile = mq('(pointer: coarse)') || innerWidth < 820;
  if (mobile) return (nav.deviceMemory ?? 4) <= 3 ? 'low' : 'medium';
  return (nav.deviceMemory ?? 8) >= 8 && (nav.hardwareConcurrency ?? 8) >= 8 ? 'high' : 'medium';
}
function detectWebGL() {
  if (new URLSearchParams(location.search).has('nogl')) return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch { return false; }
}

let ui: UI = {
  mode: location.hash.startsWith('#command-centre') ? 'explore' : 'film',
  exploreRoute: location.hash.startsWith('#command-centre/') ? location.hash.slice('#command-centre/'.length) : 'overview',
  theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark', chapter: 0, ready: false, progress: 0, regionReady: false, detailReady: false,
  webgl: detectWebGL(), paused: false, reduced: mq('(prefers-reduced-motion: reduce)') || new URLSearchParams(location.search).has('still'), tier: detectTier(),
  layers: { flood: true, buildings: true, roads: true, zones: true, routes: true },
  view: 'analysis', picked: null, zone: null,
};
const subs = new Set<() => void>();
export const getUI = () => ui;
export function setUI(patch: Partial<UI>) {
  if ((Object.keys(patch) as (keyof UI)[]).every((k) => Object.is(ui[k], patch[k]))) return;
  ui = { ...ui, ...patch };
  subs.forEach((f) => f());
}
export function useUI<T>(pick: (u: UI) => T): T {
  return useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => pick(ui));
}
/** Colours ease across for a moment, then the helper class goes so it never slows other transitions. */
let easing = 0;
export function setTheme(theme: Theme) {
  const h = document.documentElement; h.classList.add('theming'); clearTimeout(easing); easing = window.setTimeout(() => h.classList.remove('theming'), 500);
  h.dataset.theme = theme; document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'light' ? '#f5f5f7' : '#070B12');
  try { localStorage.setItem('trinetra-theme', theme); } catch { /* private mode: the choice lasts for this visit */ }
  setUI({ theme });
}
export const toggleLayer = (k: LayerKey) => setUI({ layers: { ...ui.layers, [k]: !ui.layers[k] } });

matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => setUI({ reduced: e.matches }));
