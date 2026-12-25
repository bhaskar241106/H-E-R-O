/** Verified scenario metadata and multi-scenario configuration. */
export type ScenarioId = 'derna' | 'vijayawada';

function resolveScenario(): ScenarioId {
  if (typeof window === 'undefined') return 'derna';
  const q = new URLSearchParams(window.location.search).get('scenario');
  if (q === 'vijayawada' || q === 'derna') {
    try { localStorage.setItem('sentry-scenario', q); } catch { /* ignore */ }
    return q;
  }
  try {
    const saved = localStorage.getItem('sentry-scenario');
    if (saved === 'vijayawada' || saved === 'derna') return saved;
  } catch { /* ignore */ }
  return 'derna';
}

export const SCENARIO_ID: ScenarioId = resolveScenario();
export const IS_VIJAYAWADA = SCENARIO_ID === 'vijayawada';
export const ASSET_PREFIX = IS_VIJAYAWADA ? 'scenarios/vijayawada/' : '';

export function switchScenario(id: ScenarioId) {
  if (id === SCENARIO_ID) return;
  try { localStorage.setItem('sentry-scenario', id); } catch { /* ignore */ }
  const url = new URL(window.location.href);
  url.searchParams.set('scenario', id);
  window.location.assign(url.toString());
}

export const SITE = IS_VIJAYAWADA
  ? { lon: 80.6350, lat: 16.5180, gridConvergenceDeg: -0.105 }
  : { lon: 22.6395, lat: 32.7575, gridConvergenceDeg: 0.887 };

export const HALF_DETAIL = 8.192; // km, Sentinel-2 detail tile half width
export const HALF_WIDE = 34; // km
export const VERTICAL_EXAGGERATION = 1.6;

export const SCENARIO = IS_VIJAYAWADA
  ? {
      name: 'Vijayawada flood',
      place: 'Vijayawada, Andhra Pradesh',
      event: 'Budameru rivulet overflow & Krishna River flood',
      eventDate: '1 Sep 2024',
      activation: 'NRSC / APSAC Rapid Mapping',
      positionLabel: '16.5180° N, 80.6350° E',
      imageryLabel: 'Sentinel-2, 29 Apr & 1 Oct 2024',
      before: { sensor: 'Sentinel-2B', when: '29 Apr 2024, 04:56 UTC' },
      after: { sensor: 'Sentinel-2A', when: '1 Oct 2024, 04:57 UTC' },
      storm: { sensor: 'MODIS Terra', when: '1 Sep 2024' },
      graded: { sensor: 'Sentinel-1 SAR + OSM', when: '2 Sep 2024' },
    }
  : {
      name: 'Derna flood',
      place: 'Derna, Libya',
      event: 'Storm Daniel, dam failure and flash flood',
      eventDate: '11 Sep 2023',
      activation: 'Copernicus EMSR696, AOI 01',
      positionLabel: '32.7575° N, 22.6395° E',
      imageryLabel: 'Sentinel-2, 7 and 22 Sep 2023',
      before: { sensor: 'Sentinel-2B', when: '7 Sep 2023, 09:21 UTC' },
      after: { sensor: 'Sentinel-2A', when: '22 Sep 2023, 09:21 UTC' },
      storm: { sensor: 'MODIS Terra', when: '10 Sep 2023' },
      graded: { sensor: 'Pléiades', when: '13 Sep 2023, 09:13 UTC' },
    };

export const GRADES = [
  { label: 'Not graded', color: '#6f8299' },
  { label: 'Possibly damaged', color: '#F2D35A' },
  { label: 'Damaged', color: '#F39A43' },
  { label: 'Destroyed', color: '#F04B52' },
] as const;

const env = import.meta.env;
const base: string = (env.VITE_RESQ_APP_URL ?? '').replace(/\/$/, '');
/** Product links. Without a configured application they open the Command Centre built into this page. */
export const APP = {
  connected: !!base,
  command: base ? base + (env.VITE_RESQ_ROUTE_COMMAND ?? '/command-centre') : '#command-centre',
  map: base ? base + (env.VITE_RESQ_ROUTE_MAP ?? '/map/3d') : '#command-centre',
  fusion: base ? base + (env.VITE_RESQ_ROUTE_FUSION ?? '/fusion') : '#fusion',
};
