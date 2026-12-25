export type AtakToolMode = 'none' | 'marker' | 'measure' | 'route';

export type SpotMarkerCategory =
  | 'collapsed_building'
  | 'blocked_road'
  | 'gas_leak'
  | 'safe_shelter'
  | 'water_point'
  | 'helipad';

export type SharedRouteCategory = 'passable_route' | 'blocked_road_line';

export interface TacticalMapFeatureRecord {
  id: string;
  districtId: string;
  featureType: 'marker' | 'route';
  category: string;
  label: string;
  geometryJson: string;
  createdBy: string;
  createdByName?: string | null;
  createdAt: number;
}

export const SPOT_MARKER_OPTIONS: Array<{
  value: SpotMarkerCategory;
  label: string;
  short: string;
  color: string;
}> = [
  { value: 'collapsed_building', label: 'Collapsed Building', short: 'BLDG', color: '#DC2626' },
  { value: 'blocked_road', label: 'Blocked Road', short: 'BLK', color: '#EA580C' },
  { value: 'gas_leak', label: 'Gas Leak / Fire', short: 'GAS', color: '#D97706' },
  { value: 'safe_shelter', label: 'Safe Shelter', short: 'SHLT', color: '#059669' },
  { value: 'water_point', label: 'Water Point', short: 'H2O', color: '#0284C7' },
  { value: 'helipad', label: 'Helipad / LZ', short: 'LZ', color: '#7C3AED' }
];

export const ROUTE_OPTIONS: Array<{
  value: SharedRouteCategory;
  label: string;
  color: string;
  dashed: boolean;
}> = [
  { value: 'passable_route', label: 'Passable Route', color: '#10B981', dashed: false },
  { value: 'blocked_road_line', label: 'Blocked / Damaged Road', color: '#EF4444', dashed: true }
];

export function computeRangeAndBearing(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): { meters: number; bearingDeg: number; formattedDistance: string } {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const meters = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  const y = Math.sin(dLng) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
  const bearingDeg = (Math.round(toDeg(Math.atan2(y, x))) + 360) % 360;
  const formattedDistance = meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${Math.round(meters)} m`;

  return { meters, bearingDeg, formattedDistance };
}

function parseCoordString(raw: string): number[][] {
  return raw
    .trim()
    .split(/\s+/)
    .map((tuple) => {
      const parts = tuple.split(',').map(Number);
      if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
        return [parts[0], parts[1]];
      }
      return null;
    })
    .filter((p): p is number[] => p !== null);
}

export function parseKmlToGeoJson(kmlText: string): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  if (typeof DOMParser === 'undefined') {
    return { type: 'FeatureCollection', features };
  }
  const doc = new DOMParser().parseFromString(kmlText, 'text/xml');
  const placemarks = Array.from(doc.getElementsByTagName('Placemark'));

  for (const pm of placemarks) {
    const name = pm.getElementsByTagName('name')[0]?.textContent?.trim() || 'KML Feature';
    const pointCoords = pm.querySelector('Point > coordinates')?.textContent;
    if (pointCoords) {
      const pts = parseCoordString(pointCoords);
      if (pts[0]) {
        features.push({
          type: 'Feature',
          properties: { name },
          geometry: { type: 'Point', coordinates: pts[0] }
        });
      }
    }
    const lineCoords = pm.querySelector('LineString > coordinates')?.textContent;
    if (lineCoords) {
      const pts = parseCoordString(lineCoords);
      if (pts.length >= 2) {
        features.push({
          type: 'Feature',
          properties: { name },
          geometry: { type: 'LineString', coordinates: pts }
        });
      }
    }
    const polyCoords = pm.querySelector('Polygon outerBoundaryIs LinearRing coordinates')?.textContent;
    if (polyCoords) {
      const pts = parseCoordString(polyCoords);
      if (pts.length >= 3) {
        features.push({
          type: 'Feature',
          properties: { name },
          geometry: { type: 'Polygon', coordinates: [pts] }
        });
      }
    }
  }

  return { type: 'FeatureCollection', features };
}
