'use client';

import React, { useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  Ambulance,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Flame,
  HardHat,
  Layers,
  Map as MapIcon,
  MapPin,
  Radio,
  Send,
  ShieldCheck,
  Siren,
  Users
} from 'lucide-react';
import type { DistrictOverviewResponse } from '../../services/district/DistrictPortalService';
import type { Facility, Incident, PoliceStation, User } from '../../types';
import { TacticalMap } from '../shared/TacticalMap';
import { useI18n } from '../../context/I18nContext';
import { formatRelativeAge, formatTimestamp } from '../city/cityStatusFormatters';

interface DistrictDashboardSectionProps {
  overviewData: DistrictOverviewResponse | null;
  loading: boolean;
  incidents?: Incident[];
  officers?: User[];
  policeStations?: PoliceStation[];
  facilities?: Facility[];
  districtLat?: number;
  districtLng?: number;
  onNavigateTab: (tab: string) => void;
  onInspectJurisdiction: (cityId: string) => void;
  onInspectIncidentId: (incidentId: string) => void;
  onOpenEscalationId: (escalationId: string, tab?: 'incoming' | 'state') => void;
}

export function DistrictDashboardSection({
  overviewData,
  loading,
  incidents = [],
  officers = [],
  policeStations = [],
  facilities = [],
  districtLat = 18.2949,
  districtLng = 83.8938,
  onNavigateTab,
  onInspectIncidentId
}: DistrictDashboardSectionProps) {
  const { t } = useI18n();
  const d = t.portals.command.dashboard;

  const activeMapIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      const st = (inc.status || '').toLowerCase();
      const lc = (inc.lifecycleState || '').toLowerCase();
      if (['resolved', 'closed', 'cancelled'].includes(st)) return false;
      if (['resolved', 'closed', 'accidental_cancelled', 'unable_to_verify'].includes(lc)) return false;
      if (inc.verificationStatus === 'safe') return false;
      return true;
    });
  }, [incidents]);

  if (!overviewData && loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs font-bold uppercase tracking-wider text-slate-400">
        {d.loading}
      </div>
    );
  }

  if (!overviewData) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs font-semibold text-slate-500">
        {d.unavailable}
      </div>
    );
  }

  const { district, overview: ov, responseOverview, recentActivity } = overviewData;
  const oc = responseOverview.officerCounts;

  return (
    <div className="space-y-4">
      {/* Row 1: 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-sky-50/70 border border-sky-200 rounded-2xl p-4 shadow-xs flex items-start justify-between">
          <div>
            <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#1557A6]" />
              {d.kpiStations}
            </div>
            <div className="mt-1.5 text-2xl font-black text-slate-900">{ov.totalStations}</div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              {ov.mappedStations} Mapped • {ov.unmappedStations} District
            </div>
          </div>
          <MapPin className="w-6 h-6 text-sky-400 shrink-0" />
        </div>

        <div className="bg-rose-50/70 border border-rose-200 rounded-2xl p-4 shadow-xs flex items-start justify-between">
          <div>
            <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
              {d.kpiActiveCritical}
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">{ov.activeIncidents}</span>
              <span className="px-2 py-0.5 rounded-md bg-red-100 text-red-700 text-[10px] font-black uppercase">
                {ov.criticalIncidents} Critical
              </span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Excludes merged duplicates</div>
          </div>
          <Siren className="w-6 h-6 text-rose-400 shrink-0" />
        </div>

        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 shadow-xs flex items-start justify-between">
          <div>
            <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-amber-700" />
              {d.kpiAwaitingAction}
            </div>
            <div className="mt-1.5 text-2xl font-black text-slate-900">{ov.awaitingResponse}</div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              {ov.awaitingResponse} Unassigned • {ov.awaitingVerification} Awaiting Verification
            </div>
          </div>
          <Clock className="w-6 h-6 text-amber-400 shrink-0" />
        </div>

        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 shadow-xs flex items-start justify-between">
          <div className="w-full">
            <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              Resource Readiness
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              <div>
                <div className="text-lg font-black text-emerald-800">{oc.available}</div>
                <div className="text-[10px] font-semibold text-slate-600">Available</div>
              </div>
              <div>
                <div className="text-lg font-black text-sky-800">{oc.busy}</div>
                <div className="text-[10px] font-semibold text-slate-600">Busy</div>
              </div>
              <div>
                <div className="text-lg font-black text-red-700">{oc.unavailable}</div>
                <div className="text-[10px] font-semibold text-slate-600">Unavailable</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: District Situation Map (Left) + Incidents & Resource Overview (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs flex flex-col">
          <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
            <div className="text-xs font-black text-slate-900 flex items-center gap-2">
              <MapIcon className="w-4 h-4 text-[#1557A6]" />
              District Situation Map — {district.name}
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('map')}
              className="text-[11px] font-bold text-[#1557A6] hover:underline flex items-center gap-1 cursor-pointer"
            >
              Full Map <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="h-[340px] w-full">
            <TacticalMap
              officers={officers}
              incidents={activeMapIncidents}
              policeStations={policeStations}
              facilities={facilities}
              showPoliceStationBoundaries={true}
              stationFilterDistrictId={district.id}
              districtCenter={{ lat: districtLat, lng: districtLng }}
              defaultBasemap="satellite"
              onSelectIncident={(id) => {
                if (id) onInspectIncidentId(id);
              }}
              isCommandCenter
            />
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Incidents Requiring Attention */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-red-600" />
                Incidents Requiring Attention ({activeMapIncidents.length})
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('operations')}
                className="text-[11px] font-bold text-[#1557A6] hover:underline flex items-center gap-1 cursor-pointer"
              >
                View All <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {activeMapIncidents.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-4">
                No active incidents requiring attention.
              </div>
            ) : (
              <div className="space-y-2 max-h-[195px] overflow-y-auto pr-1">
                {activeMapIncidents.slice(0, 4).map((inc) => {
                  const isUnassigned = !inc.assigneeId;
                  return (
                    <div
                      key={inc.id}
                      className="border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-slate-50"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-black uppercase">
                            {inc.priority}
                          </span>
                          <span className="font-bold text-slate-900 truncate">
                            {inc.referenceNumber || inc.id.slice(0, 8)}
                          </span>
                          <span className="text-[11px] text-slate-500 truncate">
                            {inc.policeStationName || district.name}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500 truncate mt-0.5">
                          {inc.title} • {formatRelativeAge(inc.timestamp)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onInspectIncidentId(inc.id)}
                        className="px-2.5 py-1 rounded-lg bg-[#0B2348] hover:bg-[#1557A6] text-white text-[10px] font-bold shrink-0 cursor-pointer flex items-center gap-1"
                      >
                        <Send className="w-2.5 h-2.5" />
                        {isUnassigned ? 'Dispatch' : 'Inspect'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Resource Overview Strip */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#1557A6]" />
                Resource Overview
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('resources')}
                className="text-[11px] font-bold text-[#1557A6] hover:underline flex items-center gap-1 cursor-pointer"
              >
                Manage Resources <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="grid grid-cols-5 gap-2 text-center text-[10px]">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2">
                <Users className="w-4 h-4 text-[#1557A6] mx-auto mb-1" />
                <div className="font-bold text-slate-800 truncate">Responders</div>
                <div className="text-emerald-700 font-black">{oc.available} Avail</div>
                <div className="text-red-600 font-semibold">{oc.unavailable} Off</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2">
                <Ambulance className="w-4 h-4 text-[#1557A6] mx-auto mb-1" />
                <div className="font-bold text-slate-800 truncate">Assigned</div>
                <div className="text-slate-900 font-black">{responseOverview.activeAssignmentsCount}</div>
                <div className="text-slate-500">Active</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2">
                <Flame className="w-4 h-4 text-amber-600 mx-auto mb-1" />
                <div className="font-bold text-slate-800 truncate">Completed</div>
                <div className="text-emerald-700 font-black">{responseOverview.assignmentsByStatus.completed || 0}</div>
                <div className="text-slate-500">Missions</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2">
                <HardHat className="w-4 h-4 text-[#1557A6] mx-auto mb-1" />
                <div className="font-bold text-slate-800 truncate">Stations</div>
                <div className="text-slate-900 font-black">{ov.totalStations}</div>
                <div className="text-slate-500">District</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2">
                <Radio className="w-4 h-4 text-emerald-600 mx-auto mb-1" />
                <div className="font-bold text-slate-800 truncate">Mesh</div>
                <div className="text-emerald-700 font-black flex items-center justify-center gap-0.5">
                  <ShieldCheck className="w-3 h-3" /> Ready
                </div>
                <div className="text-slate-500">Wi-Fi LAN</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Command Attention Required (Left) + Operational Activity Timeline (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 bg-white border border-rose-200 rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-black uppercase tracking-wider text-red-700 flex items-center gap-1.5">
              <Siren className="w-4 h-4" />
              Command Attention Required
            </div>
            <div className="mt-2 flex items-center gap-3">
              <span className="text-3xl font-black text-red-600">{ov.awaitingResponse}</span>
              <span className="text-xs font-semibold text-slate-700">
                Unassigned incident(s) requiring dispatch.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('operations')}
            className="px-3.5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black shrink-0 cursor-pointer flex items-center gap-1"
          >
            Review &amp; Dispatch <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[#1557A6]" />
              Operational Activity Timeline
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className="text-[11px] font-bold text-[#1557A6] hover:underline flex items-center gap-1 cursor-pointer"
            >
              View Full Timeline <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {recentActivity.length === 0 ? (
            <div className="text-xs text-slate-500 py-3">No recent activity logged.</div>
          ) : (
            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {recentActivity.slice(0, 6).map((item) => {
                const isSos = /sos|critical|emergency/i.test(item.summary);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl border border-slate-100 bg-slate-50/70 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase shrink-0 ${
                          isSos
                            ? 'bg-red-600 text-white'
                            : item.source === 'audit'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-amber-500 text-white'
                        }`}
                      >
                        {isSos ? 'CRITICAL' : item.source.toUpperCase()}
                      </span>
                      <span className="text-slate-800 truncate">{item.summary}</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500 shrink-0">
                      {formatRelativeAge(item.timestamp)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
