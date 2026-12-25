/** Verified scenario metadata and multi-scenario configuration (India earthquake scenarios). */
export type ScenarioId = 'assam' | 'dharamsala';

function resolveScenario(): ScenarioId {
  if (typeof window === 'undefined') return 'assam';
  const q = new URLSearchParams(window.location.search).get('scenario');
  if (q === 'dharamsala' || q === 'assam') {
    try { localStorage.setItem('trinetra-scenario', q); } catch { /* ignore */ }
    return q;
  }
  try {
    const saved = localStorage.getItem('trinetra-scenario');
    if (saved === 'dharamsala' || saved === 'assam') return saved;
  } catch { /* ignore */ }
  return 'assam';
}

export const SCENARIO_ID: ScenarioId = resolveScenario();
export const IS_DHARAMSALA = SCENARIO_ID === 'dharamsala';
export const ASSET_PREFIX = IS_DHARAMSALA ? 'scenarios/dharamsala/' : '';

export function switchScenario(id: ScenarioId) {
  if (id === SCENARIO_ID) return;
  try { localStorage.setItem('trinetra-scenario', id); } catch { /* ignore */ }
  const url = new URL(window.location.href);
  url.searchParams.set('scenario', id);
  window.location.assign(url.toString());
}

export const SITE = IS_DHARAMSALA
  ? { lon: 76.3234, lat: 32.2190, gridConvergenceDeg: 0.705 }
  : { lon: 91.7362, lat: 26.1445, gridConvergenceDeg: -0.557 };

export const HALF_DETAIL = 8.192; // km, detail GIS tile half width
export const HALF_WIDE = 34; // km
export const VERTICAL_EXAGGERATION = 1.6;

export const SCENARIO = IS_DHARAMSALA
  ? {
      name: 'Dharamsala earthquake',
      place: 'Dharamsala, Himachal Pradesh, India',
      event: 'M 5.0 Himalayan thrust earthquake, 10 km depth',
      eventDate: '24 Dec 2026',
      activation: 'USGS us7000u8c3 · Dhauladhar belt',
      positionLabel: '32.3667° N, 76.3900° E',
      imageryLabel: 'OSM + Terrarium DEM + Seismic GIS',
      before: { sensor: 'OSM + Terrarium DEM', when: 'Pre-event GIS baseline' },
      after: { sensor: 'Seismic Hazard GIS', when: '24 Dec 2026, M 5.0' },
      storm: { sensor: 'USGS Seismic Feed', when: '10 km depth · 24 Dec 2026' },
      graded: { sensor: 'GIS Seismic Model', when: 'OSM + DEM + Slope index' },
    }
  : {
      name: 'Assam earthquake',
      place: 'Guwahati – Udalguri, Assam, India',
      event: 'M 5.5 crustal earthquake, 29 km depth',
      eventDate: '14 Sep 2025',
      activation: 'USGS us7000qw56 · Orange alert',
      positionLabel: '26.7097° N, 92.2103° E',
      imageryLabel: 'OSM + DEM + USGS ShakeMap',
      before: { sensor: 'OSM + Terrarium DEM', when: 'Pre-event GIS baseline' },
      after: { sensor: 'USGS ShakeMap + GIS', when: '14 Sep 2025, 11:11 UTC' },
      storm: { sensor: 'USGS ShakeMap', when: 'MMI 6.2 · 14 Sep 2025' },
      graded: { sensor: 'GIS Seismic Model', when: 'USGS ShakeMap + OSM + DEM' },
    };

export const GRADES = [
  { label: 'Not graded', color: '#6f8299' },
  { label: 'Minor / Possible', color: '#F2D35A' },
  { label: 'Damaged', color: '#F39A43' },
  { label: 'Severe / Collapsed', color: '#F04B52' },
] as const;

const env = import.meta.env;
const base: string = (env.VITE_RESQ_APP_URL ?? '').replace(/\/$/, '');
/** Product links. Without a configured application they open the Command Centre built into this page. */
export const APP = {
  connected: !!base,
  command: base ? base + (env.VITE_RESQ_ROUTE_COMMAND ?? '/command-centre') : '#command-centre',
  map: base ? base + (env.VITE_RESQ_ROUTE_MAP ?? '/geographical-intelligence') : '#command-centre/geographical-intelligence',
  fusion: base ? base + (env.VITE_RESQ_ROUTE_FUSION ?? '/fusion') : '#command-centre/disaster-intelligence',
};
