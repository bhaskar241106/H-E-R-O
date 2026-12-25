import type {
  DisasterEventRecord,
  IncidentSummaryRecord,
  OverviewSituationCounts,
} from '@trinetra/api-client';

interface UsgsFeature {
  id: string;
  properties: {
    mag: number | null;
    place: string | null;
    time: number | null;
    updated: number | null;
    title: string | null;
    url: string | null;
    mmi: number | null;
    alert: string | null;
    status: string | null;
    tsunami: number | null;
  };
  geometry: {
    type: 'Point';
    coordinates: [number, number, number?];
  } | null;
}

interface UsgsResponse {
  features?: UsgsFeature[];
}

export interface LiveUsgsFeed {
  events: DisasterEventRecord[];
  seismicIncidents: IncidentSummaryRecord[];
  counts: OverviewSituationCounts;
  fetchedAt: string;
}

export interface Earthquake24hRecord {
  id: string;
  mag: number;
  place: string;
  timeIso: string;
  lat: number;
  lon: number;
  depthKm: number | null;
  alert: string | null;
  mmi: number | null;
  tsunami: boolean;
  status: string;
  url: string | null;
  inIndia: boolean;
}

export interface Past24hEarthquakeFeed {
  india24h: Earthquake24hRecord[];
  globalSignificant24h: Earthquake24hRecord[];
  fetchedAt: string;
}

const USGS_INDIA_URL =
  'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&minlatitude=6&maxlatitude=36&minlongitude=68&maxlongitude=98&minmagnitude=4.0&orderby=time&limit=15';

const USGS_24H_ALL_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson';

let cachedFeed: { data: LiveUsgsFeed; expiresAt: number } | null = null;
let inflight: Promise<LiveUsgsFeed> | null = null;

function mapSeverity(mag: number): IncidentSummaryRecord['severity'] {
  if (mag >= 5.5) return 'critical';
  if (mag >= 5.0) return 'high';
  if (mag >= 4.5) return 'moderate';
  return 'low';
}

function emptyFeed(): LiveUsgsFeed {
  return {
    events: [],
    seismicIncidents: [],
    counts: {
      activeDisasterEvents: 0,
      reportedIncidents: 0,
      awaitingVerification: 0,
      criticalIncidents: 0,
      evidenceRecords: 0,
    },
    fetchedAt: new Date().toISOString(),
  };
}

function isWithinIndiaBounds(lat: number, lon: number): boolean {
  return lat >= 6 && lat <= 36 && lon >= 68 && lon <= 98;
}

export async function fetchPast24hEarthquakes(): Promise<Past24hEarthquakeFeed> {
  try {
    const res = await fetch(USGS_24H_ALL_URL);
    if (!res.ok) {
      return { india24h: [], globalSignificant24h: [], fetchedAt: new Date().toISOString() };
    }
    const json = (await res.json()) as UsgsResponse;
    const features = Array.isArray(json.features) ? json.features : [];
    const now = Date.now();

    const parsed: Earthquake24hRecord[] = features
      .filter((f) => f.geometry?.coordinates && f.geometry.coordinates.length >= 2)
      .map((f) => {
        const [lon, lat, depth] = f.geometry!.coordinates;
        const mag = typeof f.properties.mag === 'number' ? f.properties.mag : 0;
        const ts = typeof f.properties.time === 'number' ? f.properties.time : now;
        return {
          id: f.id,
          mag,
          place: f.properties.place ?? 'Seismic Region',
          timeIso: new Date(ts).toISOString(),
          lat,
          lon,
          depthKm: typeof depth === 'number' ? depth : null,
          alert: f.properties.alert ?? null,
          mmi: typeof f.properties.mmi === 'number' ? f.properties.mmi : null,
          tsunami: f.properties.tsunami === 1,
          status: f.properties.status ?? 'automatic',
          url: f.properties.url ?? null,
          inIndia: isWithinIndiaBounds(lat, lon),
        };
      })
      .sort((a, b) => Date.parse(b.timeIso) - Date.parse(a.timeIso));

    return {
      india24h: parsed.filter((q) => q.inIndia),
      globalSignificant24h: parsed.filter((q) => q.mag >= 4.5).slice(0, 25),
      fetchedAt: new Date().toISOString(),
    };
  } catch {
    return { india24h: [], globalSignificant24h: [], fetchedAt: new Date().toISOString() };
  }
}

export async function fetchLiveIndiaEarthquakes(forceRefresh = false): Promise<LiveUsgsFeed> {
  if (!forceRefresh && cachedFeed && Date.now() < cachedFeed.expiresAt) {
    return cachedFeed.data;
  }
  if (!forceRefresh && inflight) {
    return inflight;
  }

  inflight = (async () => {
    try {
      const res = await fetch(USGS_INDIA_URL);
      if (!res.ok) return emptyFeed();
      const json = (await res.json()) as UsgsResponse;
      const features = Array.isArray(json.features) ? json.features : [];
      const now = Date.now();
      const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

      const events: DisasterEventRecord[] = features.map((f) => {
        const mag = typeof f.properties.mag === 'number' ? f.properties.mag : 0;
        const ts = typeof f.properties.time === 'number' ? f.properties.time : now;
        const place = f.properties.place ?? 'India Seismic Region';
        const isRecent = now - ts <= thirtyDaysMs;
        return {
          id: `usgs-${f.id}`,
          title: `M ${mag.toFixed(1)} · ${place}`,
          hazard_type: 'earthquake',
          status: isRecent && mag >= 4.8 ? 'active' : 'monitoring',
          started_at: new Date(ts).toISOString(),
          ended_at: null,
        };
      });

      const seismicIncidents: IncidentSummaryRecord[] = features
        .filter((f) => f.geometry?.coordinates && f.geometry.coordinates.length >= 2)
        .map((f) => {
          const mag = typeof f.properties.mag === 'number' ? f.properties.mag : 0;
          const ts = typeof f.properties.time === 'number' ? f.properties.time : now;
          const place = f.properties.place ?? 'India Seismic Region';
          const depthKm =
            typeof f.geometry?.coordinates[2] === 'number' ? ` · Depth ${f.geometry.coordinates[2].toFixed(1)} km` : '';
          return {
            id: `usgs-inc-${f.id}`,
            title: `USGS M ${mag.toFixed(1)} — ${place}${depthKm}`,
            severity: mapSeverity(mag),
            current_status: f.properties.status === 'reviewed' ? 'triaged' : 'reported',
            verification_status: f.properties.status === 'reviewed' ? 'verified' : 'unverified',
            reported_at: new Date(ts).toISOString(),
            location: {
              type: 'Point',
              coordinates: [f.geometry!.coordinates[0], f.geometry!.coordinates[1]],
            },
            incident_categories: { display_name: 'Seismic Event (USGS)' },
            districts: { name: place },
          };
        });

      const activeCount = events.filter((e) => e.status === 'active').length;
      const criticalCount = seismicIncidents.filter((i) => i.severity === 'critical').length;
      const unverifiedCount = seismicIncidents.filter((i) => i.verification_status === 'unverified').length;

      const feed: LiveUsgsFeed = {
        events,
        seismicIncidents,
        counts: {
          activeDisasterEvents: activeCount || events.length,
          reportedIncidents: seismicIncidents.length,
          awaitingVerification: unverifiedCount,
          criticalIncidents: criticalCount,
          evidenceRecords: features.length,
        },
        fetchedAt: new Date().toISOString(),
      };

      cachedFeed = { data: feed, expiresAt: Date.now() + 60_000 };
      return feed;
    } catch {
      return emptyFeed();
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}
