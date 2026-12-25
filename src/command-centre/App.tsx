import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AdminUnitRecord,
  DisasterEventRecord,
  GeoJsonFeatureCollection,
  IncidentSummaryRecord,
  OperationalZoneRecord,
  OverviewSituationCounts,
} from '@trinetra/api-client';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { LoginScreen } from './components/LoginScreen';
import { CommandCentreLayout } from './components/CommandCentreLayout';
import { DashboardOverview } from './components/DashboardOverview';
import { GeographicalIntelligenceView } from './components/GeographicalIntelligenceView';
import { LiveSituationMapView } from './components/LiveSituationMapView';
import type { SelectedGeography } from './components/GeographyInspector';
import { ModulePlaceholder } from './components/ModulePlaceholder';
import { EvidenceInspectionView } from './components/EvidenceInspectionView';
import { AnalyticsReportingView } from './components/AnalyticsReportingView';
import { IntelligenceModuleRenderer } from './components/intelligence/IntelligenceModuleRenderer';
import { DisasterIntelligence3DView } from './components/intelligence/DisasterIntelligence3DView';
import { OperationalZoneDetailModal } from './components/geo/OperationalAlertZonesPanel';
import { fetchLiveIndiaEarthquakes, fetchPast24hEarthquakes, type Earthquake24hRecord } from './services/usgsEarthquakes';
import type { IntelligenceModuleId } from './config/intelligenceModules';
import type { NotificationItem } from './components/NotificationPanel';
import { INITIAL_AND_PLANNED_LAYERS, type GisLayerDefinition } from './gis/layerRegistry';
import { COMMAND_CENTRE_NAV, type NavRouteId } from './navigation/routes';
import { setUI } from '../state';

const safeRoute = (r?: string): NavRouteId =>
  COMMAND_CENTRE_NAV.some((n) => n.id === r) ? (r as NavRouteId) : 'overview';

function AuthenticatedCommandCentre({
  initialRoute = 'overview',
  onBackToStory,
}: {
  initialRoute?: NavRouteId;
  onBackToStory?: () => void;
}) {
  const { user, apiClient, isLiveSession, signOut } = useAuth();
  const [activeRoute, setActiveRoute] = useState<NavRouteId>(() => safeRoute(initialRoute));

  useEffect(() => {
    setActiveRoute(safeRoute(initialRoute));
  }, [initialRoute]);
  const [layers, setLayers] = useState<GisLayerDefinition[]>(INITIAL_AND_PLANNED_LAYERS);
  const [cursorCoords, setCursorCoords] = useState<{ lon: number; lat: number } | null>(null);
  const [resetSignal, setResetSignal] = useState(0);

  const [counts, setCounts] = useState<OverviewSituationCounts | null>(null);
  const [incidents, setIncidents] = useState<IncidentSummaryRecord[]>([]);
  const [events, setEvents] = useState<DisasterEventRecord[]>([]);
  const [districts, setDistricts] = useState<AdminUnitRecord[]>([]);
  const [mandals, setMandals] = useState<AdminUnitRecord[]>([]);
  const [villages, setVillages] = useState<AdminUnitRecord[]>([]);
  const [selectedDistrictId, setSelectedDistrictId] = useState('');
  const [selectedMandalId, setSelectedMandalId] = useState('');
  const [selectedVillageId, setSelectedVillageId] = useState('');
  const [selectedGeography, setSelectedGeography] = useState<SelectedGeography | null>(null);
  const [boundaryData, setBoundaryData] = useState<Record<string, GeoJsonFeatureCollection>>({});

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [operationalZones, setOperationalZones] = useState<OperationalZoneRecord[]>([]);
  const [opZonesLoading, setOpZonesLoading] = useState(false);
  const [opZonesError, setOpZonesError] = useState<string | null>(null);
  const [selectedOpZoneId, setSelectedOpZoneId] = useState<string | null>(null);
  const [editingOpZone, setEditingOpZone] = useState<OperationalZoneRecord | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [realtimeStatus, setRealtimeStatus] = useState<'connected' | 'disconnected'>('disconnected');
  const [focusedIncidentId, setFocusedIncidentId] = useState<string | null>(null);
  const [focusedEvidenceId, setFocusedEvidenceId] = useState<string | null>(null);
  const [lastPollAt, setLastPollAt] = useState<string | null>(null);
  const [pollingNow, setPollingNow] = useState(false);
  const [desktopPermission, setDesktopPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  );
  const [desktopAlertsEnabled, setDesktopAlertsEnabled] = useState<boolean>(() => {
    try {
      return (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted' &&
        localStorage.getItem('trinetra-desktop-alerts') === 'true'
      );
    } catch {
      return false;
    }
  });
  const seenUsgsIdsRef = useRef<Set<string>>(new Set());
  const hasSeeded24hRef = useRef(false);

  const loadDashboardData = useCallback(async () => {
    if (!apiClient) return;
    setLoading(true);
    setError(null);

    const apDistrictsFc =
      typeof fetch === 'function'
        ? await fetch('/geodata/ap_districts.geojson')
            .then((r) => (r.ok ? (r.json() as Promise<GeoJsonFeatureCollection>) : null))
            .catch(() => null)
        : null;

    if (apiClient && isLiveSession) {
      const [countsRes, incRes, evtRes, distRes, stateFcRes, distFcRes] = await Promise.all([
        apiClient.getOverviewSituationCounts(),
        apiClient.listRecentIncidents(10),
        apiClient.listDisasterEvents({ limit: 10 }),
        apiClient.listDistricts({ limit: 50 }),
        apiClient.getAdminBoundariesGeoJson({ level: 'state', simplifyTolerance: 0.005 }),
        apiClient.getAdminBoundariesGeoJson({ level: 'district', simplifyTolerance: 0.002 }),
      ]);

      if (countsRes.ok) setCounts(countsRes.data);
      if (incRes.ok) setIncidents(incRes.data);
      if (evtRes.ok) setEvents(evtRes.data);
      if (distRes.ok) setDistricts(distRes.data);

      const nextBoundaries: Record<string, GeoJsonFeatureCollection> = {};
      if (stateFcRes.ok) nextBoundaries['ap-state-boundary'] = stateFcRes.data;
      if (apDistrictsFc?.features?.length) {
        nextBoundaries['ap-district-boundaries'] = apDistrictsFc;
      } else if (distFcRes.ok) {
        nextBoundaries['ap-district-boundaries'] = distFcRes.data;
      }
      setBoundaryData(nextBoundaries);
    } else {
      const usgsFeed = await fetchLiveIndiaEarthquakes();
      setCounts(usgsFeed.counts);
      setIncidents(usgsFeed.seismicIncidents);
      setEvents(usgsFeed.events);
      if (apDistrictsFc?.features?.length) {
        setBoundaryData({ 'ap-district-boundaries': apDistrictsFc });
        setDistricts(
          apDistrictsFc.features.map((f, idx) => ({
            id: String(f.id ?? `dist-${idx}`),
            name: String(f.properties?.dtname ?? f.properties?.NAME_2 ?? f.properties?.name ?? `District ${idx + 1}`),
            lgd_code: (f.properties?.lgd_code as string | null) ?? null,
            area_sq_km: null,
            source_name: 'Local GIS GeoJSON',
            is_active: true,
          })),
        );
      }
    }

    setLastUpdatedAt(new Date().toISOString());
    setLoading(false);
  }, [apiClient, isLiveSession]);

  const refreshOperationalZones = useCallback(async () => {
    if (!apiClient || !isLiveSession) return;
    setOpZonesLoading(true);
    setOpZonesError(null);
    const res = await apiClient.listOperationalZones();
    if (res.ok) {
      setOperationalZones(res.data);
    } else {
      setOpZonesError(res.error.message);
    }
    setOpZonesLoading(false);
  }, [apiClient, isLiveSession]);

  useEffect(() => {
    void loadDashboardData();
    void refreshOperationalZones();
  }, [loadDashboardData, refreshOperationalZones]);

  const toNotificationItem = useCallback((q: Earthquake24hRecord, markUnread: boolean): NotificationItem => {
    const depthLabel = q.depthKm !== null ? `Depth ${q.depthKm.toFixed(1)} km` : 'Depth N/A';
    const alertLabel = q.alert ? ` · Alert ${q.alert.toUpperCase()}` : '';
    const mmiLabel = q.mmi !== null ? ` · MMI ${q.mmi.toFixed(1)}` : '';
    return {
      id: `usgs-24h-${q.id}`,
      category: 'realtime',
      scope: q.inIndia ? 'india' : 'global',
      title: `M ${q.mag.toFixed(1)} · ${q.place}`,
      details: `${depthLabel}${mmiLabel}${alertLabel}`,
      coords: `${q.lat.toFixed(3)}°, ${q.lon.toFixed(3)}°`,
      url: q.url,
      timestamp: q.timeIso,
      read: !markUnread,
    };
  }, []);

  const pollPast24hEarthquakes = useCallback(async () => {
    setPollingNow(true);
    const feed = await fetchPast24hEarthquakes();
    setLastPollAt(feed.fetchedAt);
    setRealtimeStatus('connected');

    const combined = [...feed.india24h, ...feed.globalSignificant24h.filter((g) => !g.inIndia)]
      .sort((a, b) => Date.parse(b.timeIso) - Date.parse(a.timeIso))
      .slice(0, 30);

    if (!hasSeeded24hRef.current) {
      hasSeeded24hRef.current = true;
      combined.forEach((q) => seenUsgsIdsRef.current.add(q.id));
      const seeded = combined.map((q) => toNotificationItem(q, q.inIndia));
      setNotifications((prev) => {
        const existingIds = new Set(prev.map((n) => n.id));
        return [...seeded.filter((s) => !existingIds.has(s.id)), ...prev].slice(0, 35);
      });
      setPollingNow(false);
      return;
    }

    const newlyDetected = combined.filter((q) => !seenUsgsIdsRef.current.has(q.id));
    if (newlyDetected.length > 0) {
      newlyDetected.forEach((q) => seenUsgsIdsRef.current.add(q.id));
      const freshItems = newlyDetected.map((q) => toNotificationItem(q, true));
      setNotifications((prev) => [...freshItems, ...prev].slice(0, 35));
      void loadDashboardData();

      if (
        desktopAlertsEnabled &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        const top = newlyDetected[0];
        new Notification(`Earthquake M ${top.mag.toFixed(1)} Detected`, {
          body: `${top.place}${top.depthKm !== null ? ` · Depth ${top.depthKm.toFixed(1)} km` : ''}`,
        });
      }
    }
    setPollingNow(false);
  }, [desktopAlertsEnabled, loadDashboardData, toNotificationItem]);

  useEffect(() => {
    void pollPast24hEarthquakes();
    const timer = window.setInterval(() => {
      void pollPast24hEarthquakes();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [pollPast24hEarthquakes]);

  const handleToggleDesktopAlerts = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      const next = !desktopAlertsEnabled;
      setDesktopAlertsEnabled(next);
      try {
        localStorage.setItem('trinetra-desktop-alerts', String(next));
      } catch {
        // ignore storage errors
      }
      return;
    }
    const perm = await Notification.requestPermission();
    setDesktopPermission(perm);
    if (perm === 'granted') {
      setDesktopAlertsEnabled(true);
      try {
        localStorage.setItem('trinetra-desktop-alerts', 'true');
      } catch {
        // ignore storage errors
      }
      new Notification('TriNetra Live Earthquake Alerts Enabled', {
        body: 'You will receive desktop notifications for new USGS seismic events.',
      });
    }
  }, [desktopAlertsEnabled]);

  useEffect(() => {
    if (!apiClient || !isLiveSession) return;
    setRealtimeStatus('connected');
    const unsubscribe = apiClient.subscribeToIncidents(() => {
      setNotifications((prev) => [
        {
          id: `${Date.now()}`,
          category: 'realtime',
          title: 'Incident feed updated via Supabase Realtime',
          timestamp: new Date().toISOString(),
          read: false,
        },
        ...prev.slice(0, 34),
      ]);
      void loadDashboardData();
    });
    return () => {
      unsubscribe();
    };
  }, [apiClient, isLiveSession, loadDashboardData]);

  const selectRoute = useCallback((route: NavRouteId) => {
    const next = safeRoute(route);
    setActiveRoute(next);
    setUI({ exploreRoute: next });
    const hash = next === 'overview' ? '#command-centre' : `#command-centre/${next}`;
    if (location.hash !== hash) history.replaceState(null, '', hash);
  }, []);

  const handleToggleLayer = (layerId: string) => {
    setLayers((prev) =>
      prev.map((l) => (l.id === layerId ? { ...l, visible: !l.visible } : l)),
    );
  };

  const handleSelectDistrict = async (districtId: string) => {
    setSelectedDistrictId(districtId);
    setSelectedMandalId('');
    setSelectedVillageId('');
    setVillages([]);

    const unit = districts.find((d) => d.id === districtId) ?? null;
    setSelectedGeography(unit ? { level: 'district', unit, parentName: 'Andhra Pradesh' } : null);

    if (districtId && apiClient) {
      const res = await apiClient.listMandalsByDistrict(districtId, { limit: 100 });
      if (res.ok) setMandals(res.data);
    } else {
      setMandals([]);
    }
  };

  const handleSelectMandal = async (mandalId: string) => {
    setSelectedMandalId(mandalId);
    setSelectedVillageId('');

    const unit = mandals.find((m) => m.id === mandalId) ?? null;
    const dist = districts.find((d) => d.id === selectedDistrictId);
    setSelectedGeography(
      unit ? { level: 'mandal', unit, parentName: dist?.name ?? 'Andhra Pradesh' } : null,
    );

    if (mandalId && apiClient) {
      const res = await apiClient.listVillagesByMandal(mandalId, { limit: 100 });
      if (res.ok) setVillages(res.data);
    } else {
      setVillages([]);
    }
  };

  const handleSelectVillage = (villageId: string) => {
    setSelectedVillageId(villageId);
    const unit = villages.find((v) => v.id === villageId) ?? null;
    const mandal = mandals.find((m) => m.id === selectedMandalId);
    setSelectedGeography(
      unit ? { level: 'village', unit, parentName: mandal?.name ?? 'Selected Mandal' } : null,
    );
  };

  if (!user) return null;

  const activeNavItem = COMMAND_CENTRE_NAV.find((n) => n.id === activeRoute);

  return (
    <CommandCentreLayout
      activeRoute={activeRoute}
      user={user}
      apiClient={apiClient}
      notifications={notifications}
      realtimeStatus={realtimeStatus}
      desktopAlertsEnabled={desktopAlertsEnabled}
      desktopPermission={desktopPermission}
      lastPollAt={lastPollAt}
      pollingNow={pollingNow}
      onSelectRoute={selectRoute}
      onMarkAllNotificationsRead={() =>
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      }
      onToggleDesktopAlerts={() => void handleToggleDesktopAlerts()}
      onRefreshNotifications={() => void pollPast24hEarthquakes()}
      onSignOut={() => void signOut()}
      onBackToStory={onBackToStory}
      onNavigateToGeography={() => selectRoute('geographical-intelligence')}
    >
      {activeRoute === 'overview' && (
        <DashboardOverview
          counts={counts}
          districts={districts}
          incidents={incidents}
          events={events}
          layers={layers}
          boundaryData={boundaryData}
          loading={loading}
          error={error}
          resetSignal={resetSignal}
          cursorCoords={cursorCoords}
          selectedDistrictId={selectedDistrictId}
          selectedMandalId={selectedMandalId}
          selectedVillageId={selectedVillageId}
          mandals={mandals}
          villages={villages}
          selectedGeography={selectedGeography}
          onSelectDistrict={(id) => void handleSelectDistrict(id)}
          onSelectMandal={(id) => void handleSelectMandal(id)}
          onSelectVillage={handleSelectVillage}
          onCoordinateHover={setCursorCoords}
          onToggleLayer={handleToggleLayer}
          onResetOverview={() => {
            setSelectedDistrictId('');
            setSelectedMandalId('');
            setSelectedVillageId('');
            setMandals([]);
            setVillages([]);
            setSelectedGeography(null);
            setResetSignal((n) => n + 1);
          }}
          onRetry={() => void loadDashboardData()}
          apiClient={apiClient}
          user={user}
          initialIncidentId={focusedIncidentId}
          onOpenEvidence={(evId) => {
            setFocusedEvidenceId(evId);
            setActiveRoute('evidence-reports');
          }}
          onSelectIncident={(id) => setFocusedIncidentId(id)}
          operationalZones={operationalZones}
          onSelectOperationalZone={(id) => setSelectedOpZoneId(id)}
        />
      )}

      {activeRoute === 'live-map' && (
        <LiveSituationMapView
          apiClient={apiClient}
          counts={counts}
          incidents={incidents}
          events={events}
          districts={districts}
          layers={layers}
          boundaryData={boundaryData}
          loading={loading}
          operationalZones={operationalZones}
          onSelectOperationalZone={(id) => setSelectedOpZoneId(id)}
          error={error}
          lastUpdatedAt={lastUpdatedAt}
          resetSignal={resetSignal}
          cursorCoords={cursorCoords}
          onCoordinateHover={setCursorCoords}
          onToggleLayer={handleToggleLayer}
          onResetOverview={() => {
            setSelectedDistrictId('');
            setSelectedMandalId('');
            setSelectedVillageId('');
            setMandals([]);
            setVillages([]);
            setSelectedGeography(null);
            setResetSignal((n) => n + 1);
          }}
          onRefresh={() => void loadDashboardData()}
          onSelectIncident={(id) => {
            setFocusedIncidentId(id);
            setActiveRoute('overview');
          }}
          onNavigateRoute={setActiveRoute}
        />
      )}

      {activeRoute === 'evidence-reports' && (
        <EvidenceInspectionView
          apiClient={apiClient}
          user={user}
          initialEvidenceId={focusedEvidenceId}
          onOpenIncident={(incId) => {
            setFocusedIncidentId(incId);
            setActiveRoute('overview');
          }}
          onNavigateRoute={setActiveRoute}
        />
      )}

      {activeRoute === 'analytics' && (
        <AnalyticsReportingView
          apiClient={apiClient}
          districts={districts}
          layers={layers}
          boundaryData={boundaryData}
          user={user}
          onNavigateRoute={setActiveRoute}
        />
      )}

      {activeRoute === 'disaster-intelligence' && (
        <DisasterIntelligence3DView
          apiClient={apiClient}
          districts={districts}
          districtBoundaryFc={boundaryData['ap-district-boundaries']}
        />
      )}

      {(
        ['dam-break', 'flash-flood', 'heatwave', 'rainfall-ews', 'urban-flood', 'landslide'] as const
      ).includes(activeRoute as 'dam-break') && (
        <div className="rounded-lg bg-slate-50 p-4 text-slate-900">
          <IntelligenceModuleRenderer
            moduleId={activeRoute.replace('-', '_') as IntelligenceModuleId}
            districts={districts.map((d) => ({ id: d.id, name: d.name }))}
            incidents={incidents
              .filter((i) => i.current_status !== 'resolved' && i.current_status !== 'closed')
              .map((i) => ({
                id: i.id,
                title: i.title,
                severity: i.severity,
                status: i.current_status,
                lat: Array.isArray(i.location?.coordinates) ? Number(i.location.coordinates[1]) : undefined,
                lng: Array.isArray(i.location?.coordinates) ? Number(i.location.coordinates[0]) : undefined,
                createdAt: i.reported_at,
              }))}
          />
        </div>
      )}

      {activeRoute === 'geographical-intelligence' && (
        <GeographicalIntelligenceView
          apiClient={apiClient}
          user={user}
          districts={districts}
          mandals={mandals}
          villages={villages}
          incidents={incidents}
          layers={layers}
          boundaryData={boundaryData}
          selectedDistrictId={selectedDistrictId}
          selectedMandalId={selectedMandalId}
          selectedVillageId={selectedVillageId}
          selectedGeography={selectedGeography}
          resetSignal={resetSignal}
          cursorCoords={cursorCoords}
          lastUpdatedAt={lastUpdatedAt}
          onSelectDistrict={(id) => void handleSelectDistrict(id)}
          onSelectMandal={(id) => void handleSelectMandal(id)}
          onSelectVillage={handleSelectVillage}
          onCoordinateHover={setCursorCoords}
          onToggleLayer={handleToggleLayer}
          onResetOverview={() => {
            setSelectedDistrictId('');
            setSelectedMandalId('');
            setSelectedVillageId('');
            setMandals([]);
            setVillages([]);
            setSelectedGeography(null);
            setResetSignal((n) => n + 1);
          }}
          operationalZones={operationalZones}
          operationalZonesLoading={opZonesLoading}
          operationalZonesError={opZonesError}
          onRefreshOperationalZones={() => void refreshOperationalZones()}
          onOperationalZoneUpserted={(zone) =>
            setOperationalZones((prev) => {
              const idx = prev.findIndex((z) => z.id === zone.id);
              if (idx >= 0) {
                const next = [...prev];
                next[idx] = zone;
                return next;
              }
              return [zone, ...prev];
            })
          }
          onSelectOperationalZone={(id) => setSelectedOpZoneId(id)}
          editingOperationalZone={editingOpZone}
          onClearEditingOperationalZone={() => setEditingOpZone(null)}
        />
      )}

      {activeNavItem && !activeNavItem.implementedInP04 && (
        <ModulePlaceholder item={activeNavItem} />
      )}
      {selectedOpZoneId && (
        <OperationalZoneDetailModal
          apiClient={apiClient}
          user={user}
          zoneId={selectedOpZoneId}
          onClose={() => setSelectedOpZoneId(null)}
          onUpdated={() => void refreshOperationalZones()}
          onZoomToZone={() => {
            setActiveRoute('geographical-intelligence');
          }}
          onEditGeometry={(zone) => {
            setEditingOpZone(zone);
            setActiveRoute('geographical-intelligence');
          }}
        />
      )}
    </CommandCentreLayout>
  );
}

function CommandCentreGate({
  initialRoute = 'overview',
  onBackToStory,
}: {
  initialRoute?: NavRouteId;
  onBackToStory?: () => void;
}) {
  const {
    status,
    signInWithPassword,
    signInWithPhrase,
    resetLocalVault,
    requestPasswordReset,
  } = useAuth();
  const safeInitial = safeRoute(initialRoute);

  if (status !== 'authenticated') {
    return (
      <LoginScreen
        onSignInWithPassword={signInWithPassword}
        onSignInWithPhrase={signInWithPhrase}
        onResetLocalVault={resetLocalVault}
        onRequestPasswordReset={requestPasswordReset}
        onBackToStory={onBackToStory}
      />
    );
  }

  return <AuthenticatedCommandCentre initialRoute={safeInitial} onBackToStory={onBackToStory} />;
}

export function App({
  initialRoute = 'overview',
  onBackToStory,
}: {
  initialRoute?: NavRouteId;
  onBackToStory?: () => void;
}) {
  return (
    <AuthProvider>
      <CommandCentreGate initialRoute={initialRoute} onBackToStory={onBackToStory} />
    </AuthProvider>
  );
}

export default App;
