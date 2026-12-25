import { useEffect, useState } from 'react';
import { Layers, MapPin, ShieldAlert, Target } from 'lucide-react';
import type { AdminUnitRecord, GeoJsonFeatureCollection, TrinetraApiClient } from '@trinetra/api-client';
import { INITIAL_AND_PLANNED_LAYERS, type GisLayerDefinition } from '../../gis/layerRegistry';
import { TrinetraMap } from '../TrinetraMap';

interface ScenarioSummary {
  counts: { destroyed: number; damaged: number; possible: number; footprints: number };
  roads: { destroyedKm: number; damagedKm: number };
  zones: Array<{ rank: number; x: number; z: number; destroyed: number; damaged: number; structures: number }>;
  route: { linkBeforeM: number; linkAfterM: number | null; openM: number; openZone: number; hospitals: Array<{ name: string }> };
}

export function DisasterIntelligence3DView({
  districtBoundaryFc,
}: {
  apiClient: TrinetraApiClient | null;
  districts?: AdminUnitRecord[];
  districtBoundaryFc?: GeoJsonFeatureCollection | undefined;
}) {
  const [layers, setLayers] = useState<GisLayerDefinition[]>(
    INITIAL_AND_PLANNED_LAYERS.filter((l) => l.category === 'initial'),
  );
  const [scenario, setScenario] = useState<ScenarioSummary | null>(null);

  useEffect(() => {
    void fetch('/assets/landing/geospatial/scenario-layers.json')
      .then((r) => (r.ok ? (r.json() as Promise<ScenarioSummary>) : null))
      .then((d) => {
        if (d) setScenario(d);
      })
      .catch(() => {});
  }, []);

  const boundaryData: Record<string, GeoJsonFeatureCollection> = {};
  if (districtBoundaryFc) {
    boundaryData['ap-district-boundaries'] = districtBoundaryFc;
  }

  return (
    <div className="flex h-full flex-col space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel p-4">
        <div>
          <h2 className="flex items-center gap-2 font-display text-[16px] font-semibold text-paper">
            <Target className="h-4.5 w-4.5 text-signal" />
            <span>GIS Disaster Intelligence & Response Prioritisation</span>
          </h2>
          <p className="mt-0.5 text-[12px] text-mist">
            Deterministic GIS terrain, USGS seismic hazard layers, OpenStreetMap footprints, and emergency hospital routing.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-deep px-3.5 py-1.5 text-xs font-semibold text-cyan">
          <Layers className="h-3.5 w-3.5" />
          <span>GIS Layer Map</span>
        </div>
      </div>

      {scenario && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded-xl border border-line bg-panel px-4 py-3">
            <p className="text-[10px] font-semibold tracking-wider text-mist uppercase">Mapped Footprints</p>
            <p className="font-display mt-1 text-2xl font-bold text-paper tabular-nums">
              {scenario.counts.footprints.toLocaleString('en-US')}
            </p>
          </div>
          <div className="rounded-xl border border-line bg-panel px-4 py-3">
            <p className="text-[10px] font-semibold tracking-wider text-mist uppercase">Severely Exposed</p>
            <p className="font-display mt-1 text-2xl font-bold text-lost tabular-nums">
              {scenario.counts.destroyed.toLocaleString('en-US')}
            </p>
          </div>
          <div className="rounded-xl border border-line bg-panel px-4 py-3">
            <p className="text-[10px] font-semibold tracking-wider text-mist uppercase">Priority Grid Cells</p>
            <p className="font-display mt-1 text-2xl font-bold text-major tabular-nums">
              {scenario.zones.length}
            </p>
          </div>
          <div className="rounded-xl border border-line bg-panel px-4 py-3">
            <p className="text-[10px] font-semibold tracking-wider text-mist uppercase">Open Response Corridor</p>
            <p className="font-display mt-1 text-2xl font-bold text-cyan tabular-nums">
              {(scenario.route.openM / 1000).toFixed(1)} km
            </p>
          </div>
        </div>
      )}

      <div className="grid flex-1 grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="min-h-[460px] overflow-hidden rounded-xl border border-line bg-panel xl:col-span-8">
          <TrinetraMap
            layers={layers}
            boundaryData={boundaryData}
            flyToOnMarkerClick={false}
          />
        </div>
        <aside className="space-y-3 rounded-xl border border-line bg-panel p-4 text-xs xl:col-span-4">
          <h3 className="flex items-center gap-2 font-display text-[14px] font-semibold text-paper">
            <ShieldAlert className="h-4 w-4 text-major" />
            <span>GIS Layer Controls</span>
          </h3>
            <div className="space-y-1.5">
              {layers.map((l) => (
                <label
                  key={l.id}
                  className="flex cursor-pointer items-center justify-between rounded-lg border border-line bg-deep px-3 py-2 text-paper"
                >
                  <span>{l.displayName}</span>
                  <input
                    type="checkbox"
                    checked={l.visible}
                    onChange={() =>
                      setLayers((prev) =>
                        prev.map((x) => (x.id === l.id ? { ...x, visible: !x.visible } : x)),
                      )
                    }
                    className="accent-signal"
                  />
                </label>
              ))}
            </div>
            {scenario && (
              <div className="border-t border-line pt-3">
                <h4 className="mb-2 flex items-center gap-1.5 font-semibold text-paper">
                  <MapPin className="h-3.5 w-3.5 text-signal" />
                  <span>Top 500 m Priority Cells</span>
                </h4>
                <ul className="space-y-1.5">
                  {scenario.zones.slice(0, 5).map((z) => (
                    <li
                      key={z.rank}
                      className="flex items-center justify-between rounded-lg border border-line bg-deep px-3 py-2 tabular-nums"
                    >
                      <span className="font-semibold text-paper">Cell #{z.rank}</span>
                      <span className="text-mist">
                        <strong className="text-lost">{z.destroyed}</strong> severe / {z.structures} total
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
      </div>
    </div>
  );
}

export default DisasterIntelligence3DView;
