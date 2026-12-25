/** Scene x/z (km, UTM 34N grid, origin at the site) to lon/lat. Local series, good to a few metres inside the 16 km tile. */
import { SITE } from '../data/scenario';
const D = Math.PI / 180, a = 6378137, e2 = 0.00669438;
export default function toLonLat(x: number, z: number): [number, number] {
  const g = SITE.gridConvergenceDeg * D, k = 0.9998907; // grid scale factor at the site
  const e = (x * 1000) / k, n = (-z * 1000) / k; const E = e * Math.cos(g) + n * Math.sin(g), N = -e * Math.sin(g) + n * Math.cos(g);
  const s = Math.sin(SITE.lat * D), w = Math.sqrt(1 - e2 * s * s), M = (a * (1 - e2)) / (w * w * w), R = a / w;
  const lat = SITE.lat + N / M / D; return [SITE.lon + E / (R * Math.cos(lat * D)) / D, lat];
}
