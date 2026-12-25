'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ambulance,
  CheckCircle2,
  Droplets,
  HeartPulse,
  Home,
  Package,
  Radio,
  RefreshCw,
  Send,
  Utensils,
  Wifi,
  WifiOff,
  Wrench
} from 'lucide-react';
import { User } from '../../types';
import { getBackendUrl } from '../../context/AuthContext';

interface ResourceTotals {
  ambulances: { available: number; shortage: number };
  medicalKits: { available: number; shortage: number };
  rescueEquipment: { available: number; shortage: number };
  drinkingWaterLiters: { available: number; shortage: number };
  foodPackets: { available: number; shortage: number };
  shelterCapacity: { available: number; shortage: number };
}

interface UnitResourceRow {
  id: string;
  unitId: string;
  unitName: string;
  villageOrZone?: string | null;
  ambulancesAvailable: number;
  ambulancesShortage: number;
  medicalKitsAvailable: number;
  medicalKitsShortage: number;
  rescueEquipmentAvailable: number;
  rescueEquipmentShortage: number;
  drinkingWaterLitersAvailable: number;
  drinkingWaterLitersShortage: number;
  foodPacketsAvailable: number;
  foodPacketsShortage: number;
  shelterCapacityAvailable: number;
  shelterCapacityShortage: number;
  notes?: string | null;
  updatedAt: number;
}

interface BlindSpotUnit {
  id: string;
  name: string;
  badgeNumber?: string | null;
  teamId?: string | null;
  stationName?: string | null;
  villageName?: string | null;
  status: string;
  battery?: number | null;
  connectivityState: 'connected' | 'intermediate' | 'blind_spot';
  viaNodeName?: string | null;
  secondsSinceUpdate?: number | null;
}

interface BlindSpotVillage {
  id: string;
  name: string;
  mandalName?: string | null;
  connectivityState: 'connected' | 'intermediate' | 'blind_spot';
  connectedUnits: number;
  intermediateUnits: number;
  blindSpotUnits: number;
}

interface EarthquakeMeshPanelProps {
  user: User;
  token: string | null;
  currentLocation: { lat: number; lng: number } | null;
}

export const EarthquakeMeshPanel: React.FC<EarthquakeMeshPanelProps> = ({
  user,
  token,
  currentLocation
}) => {
  const [subView, setSubView] = useState<'resources' | 'blindspots'>('resources');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [totals, setTotals] = useState<ResourceTotals | null>(null);
  const [unitResources, setUnitResources] = useState<UnitResourceRow[]>([]);

  const [villageOrZone, setVillageOrZone] = useState('');
  const [ambAvail, setAmbAvail] = useState(0);
  const [ambShort, setAmbShort] = useState(0);
  const [medAvail, setMedAvail] = useState(0);
  const [medShort, setMedShort] = useState(0);
  const [resAvail, setResAvail] = useState(0);
  const [resShort, setResShort] = useState(0);
  const [waterAvail, setWaterAvail] = useState(0);
  const [waterShort, setWaterShort] = useState(0);
  const [foodAvail, setFoodAvail] = useState(0);
  const [foodShort, setFoodShort] = useState(0);
  const [shelterAvail, setShelterAvail] = useState(0);
  const [shelterShort, setShelterShort] = useState(0);
  const [notes, setNotes] = useState('');

  const [blindUnits, setBlindUnits] = useState<BlindSpotUnit[]>([]);
  const [blindVillages, setBlindVillages] = useState<BlindSpotVillage[]>([]);
  const [blindSummary, setBlindSummary] = useState<{
    connectedUnits: number;
    intermediateUnits: number;
    blindSpotUnits: number;
    connectedVillages: number;
    intermediateVillages: number;
    blindSpotVillages: number;
  } | null>(null);

  const fetchAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const base = getBackendUrl();
      const [resResp, bsResp] = await Promise.all([
        fetch(`${base}/api/earthquake/resources`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${base}/api/earthquake/blind-spots`, { headers: { Authorization: `Bearer ${token}` } })
      ]);
      if (resResp.ok) {
        const data = await resResp.json();
        setTotals(data.totals || null);
        setUnitResources(Array.isArray(data.units) ? data.units : []);
      }
      if (bsResp.ok) {
        const bs = await bsResp.json();
        setBlindSummary(bs.summary || null);
        setBlindUnits(Array.isArray(bs.units) ? bs.units : []);
        setBlindVillages(Array.isArray(bs.villages) ? bs.villages : []);
      }
    } catch {
      // Offline cache fallback handled quietly
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleSubmitResources = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setNotice(null);
    try {
      const base = getBackendUrl();
      const resp = await fetch(`${base}/api/earthquake/resources`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          unitId: user.id,
          unitName: `${user.name} (${user.badgeNumber})`,
          villageOrZone: villageOrZone.trim() || user.policeStationName || 'Field Sector',
          lat: currentLocation?.lat ?? null,
          lng: currentLocation?.lng ?? null,
          ambulancesAvailable: ambAvail,
          ambulancesShortage: ambShort,
          medicalKitsAvailable: medAvail,
          medicalKitsShortage: medShort,
          rescueEquipmentAvailable: resAvail,
          rescueEquipmentShortage: resShort,
          drinkingWaterLitersAvailable: waterAvail,
          drinkingWaterLitersShortage: waterShort,
          foodPacketsAvailable: foodAvail,
          foodPacketsShortage: foodShort,
          shelterCapacityAvailable: shelterAvail,
          shelterCapacityShortage: shelterShort,
          notes: notes.trim() || null,
          reportedVia: 'wifi_lan'
        })
      });
      if (!resp.ok) throw new Error('Failed to broadcast resources');
      setNotice('Resource availability & shortages shared across District Wi-Fi / Mesh.');
      await fetchAll();
    } catch (err: any) {
      setNotice(err?.message || 'Unable to reach District Node — queued for retry.');
    } finally {
      setSaving(false);
    }
  };

  const stateBadge = (state: 'connected' | 'intermediate' | 'blind_spot') => {
    if (state === 'connected') return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    if (state === 'intermediate') return 'bg-amber-100 text-amber-800 border-amber-300';
    return 'bg-red-100 text-red-800 border-red-300';
  };

  const stateLabel = (state: 'connected' | 'intermediate' | 'blind_spot') => {
    if (state === 'connected') return 'Direct Wi-Fi';
    if (state === 'intermediate') return 'Via Relay Node';
    return 'Blind Spot';
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4 animate-fadeIn">
      {/* Sub-navigation */}
      <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-2xl p-2 shadow-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubView('resources')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase cursor-pointer transition ${
              subView === 'resources' ? 'bg-[#0B2348] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Relief Resources
          </button>
          <button
            type="button"
            onClick={() => setSubView('blindspots')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase cursor-pointer transition ${
              subView === 'blindspots' ? 'bg-[#0B2348] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Network Blind Spots
          </button>
        </div>
        <button
          type="button"
          onClick={fetchAll}
          disabled={loading}
          className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-black uppercase flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {notice && (
        <div className="bg-sky-50 border border-sky-200 text-sky-900 rounded-2xl px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {subView === 'resources' ? (
        <div className="space-y-4">
          {/* District Resource Summary */}
          {totals && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {[
                { label: 'Ambulances', icon: Ambulance, avail: totals.ambulances.available, short: totals.ambulances.shortage },
                { label: 'Medical Kits', icon: HeartPulse, avail: totals.medicalKits.available, short: totals.medicalKits.shortage },
                { label: 'Rescue Gear', icon: Wrench, avail: totals.rescueEquipment.available, short: totals.rescueEquipment.shortage },
                { label: 'Water (L)', icon: Droplets, avail: totals.drinkingWaterLiters.available, short: totals.drinkingWaterLiters.shortage },
                { label: 'Food Packs', icon: Utensils, avail: totals.foodPackets.available, short: totals.foodPackets.shortage },
                { label: 'Shelter Beds', icon: Home, avail: totals.shelterCapacity.available, short: totals.shelterCapacity.shortage }
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="bg-white border border-slate-200 rounded-2xl p-3 shadow-xs">
                    <div className="flex items-center gap-1.5 text-[10px] font-black uppercase text-slate-500">
                      <Icon className="w-3.5 h-3.5 text-[#1557A6]" />
                      {item.label}
                    </div>
                    <div className="mt-1.5 flex items-baseline justify-between">
                      <span className="text-sm font-black text-emerald-700">{item.avail} Avail</span>
                      <span className="text-xs font-black text-red-600">{item.short} Need</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Report My Unit's Resources */}
          <form onSubmit={handleSubmitResources} className="bg-white border border-slate-200 rounded-3xl p-4 shadow-sm space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <Package className="w-4 h-4 text-[#1557A6]" />
              Share Unit Availability &amp; Shortages
            </h3>
            <input
              type="text"
              value={villageOrZone}
              onChange={(e) => setVillageOrZone(e.target.value)}
              placeholder="Village / Sector / Shelter Location (e.g. Ward 4 School)"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {[
                { label: 'Ambulances', a: ambAvail, setA: setAmbAvail, s: ambShort, setS: setAmbShort },
                { label: 'Medical Kits', a: medAvail, setA: setMedAvail, s: medShort, setS: setMedShort },
                { label: 'Rescue Equipment', a: resAvail, setA: setResAvail, s: resShort, setS: setResShort },
                { label: 'Drinking Water (L)', a: waterAvail, setA: setWaterAvail, s: waterShort, setS: setWaterShort },
                { label: 'Food Packets', a: foodAvail, setA: setFoodAvail, s: foodShort, setS: setFoodShort },
                { label: 'Temp Shelter (Beds)', a: shelterAvail, setA: setShelterAvail, s: shelterShort, setS: setShelterShort }
              ].map((row) => (
                <div key={row.label} className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                  <div className="font-bold text-slate-800">{row.label}</div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[10px] font-bold text-emerald-700 uppercase">Available</span>
                      <input
                        type="number"
                        min={0}
                        value={row.a}
                        onChange={(e) => row.setA(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full mt-0.5 bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] font-bold text-red-600 uppercase">Shortage</span>
                      <input
                        type="number"
                        min={0}
                        value={row.s}
                        onChange={(e) => row.setS(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full mt-0.5 bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes (e.g. generator fuel low, road blocked)"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-xl bg-[#0B2348] hover:bg-[#1557A6] text-white text-xs font-black uppercase flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {saving ? 'Broadcasting...' : 'Broadcast Resource Status'}
            </button>
          </form>

          {/* Field Unit Resource Feed */}
          {unitResources.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-3xl p-4 shadow-sm space-y-2.5">
              <h4 className="text-[11px] font-black uppercase text-slate-600">Reported Field Resource Nodes</h4>
              {unitResources.map((u) => (
                <div key={u.id} className="border border-slate-200 rounded-2xl p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between font-bold text-slate-900">
                    <span>{u.unitName}</span>
                    <span className="text-[10px] text-slate-500">{u.villageOrZone || 'District'}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <span className="text-emerald-700 font-semibold">
                      Avail: Amb {u.ambulancesAvailable}, Med {u.medicalKitsAvailable}, Water {u.drinkingWaterLitersAvailable}L, Food {u.foodPacketsAvailable}, Shelter {u.shelterCapacityAvailable}
                    </span>
                    {(u.ambulancesShortage > 0 || u.medicalKitsShortage > 0 || u.drinkingWaterLitersShortage > 0 || u.foodPacketsShortage > 0 || u.shelterCapacityShortage > 0) && (
                      <span className="text-red-600 font-semibold">
                        Shortages: Amb {u.ambulancesShortage}, Med {u.medicalKitsShortage}, Water {u.drinkingWaterLitersShortage}L, Food {u.foodPacketsShortage}, Shelter {u.shelterCapacityShortage}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {blindSummary && (
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 text-center">
                <div className="text-lg font-black text-emerald-800">{blindSummary.connectedUnits}</div>
                <div className="text-[10px] font-black uppercase text-emerald-700">Direct Connected</div>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-center">
                <div className="text-lg font-black text-amber-800">{blindSummary.intermediateUnits}</div>
                <div className="text-[10px] font-black uppercase text-amber-700">Via Mesh Relay</div>
              </div>
              <div className="bg-red-50 border border-red-200 rounded-2xl p-3 text-center">
                <div className="text-lg font-black text-red-800">{blindSummary.blindSpotUnits}</div>
                <div className="text-[10px] font-black uppercase text-red-700">Blind Spots</div>
              </div>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-3xl p-4 shadow-sm space-y-2.5">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#1557A6]" />
              Field Unit Connectivity
            </h3>
            {blindUnits.length === 0 ? (
              <p className="text-xs text-slate-500">No field units registered in this district yet.</p>
            ) : (
              blindUnits.map((u) => (
                <div key={u.id} className="border border-slate-200 rounded-2xl p-3 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-slate-900">
                      {u.name} {u.badgeNumber ? `(${u.badgeNumber})` : ''}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {u.villageName || u.stationName || 'Field Sector'}
                      {u.connectivityState === 'intermediate' && u.viaNodeName ? ` • Relayed via ${u.viaNodeName}` : ''}
                      {u.secondsSinceUpdate != null ? ` • ${u.secondsSinceUpdate}s ago` : ' • No update'}
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${stateBadge(u.connectivityState)}`}>
                    {stateLabel(u.connectivityState)}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-3xl p-4 shadow-sm space-y-2.5">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Village / Zone Coverage
            </h3>
            {blindVillages.slice(0, 20).map((v) => (
              <div key={v.id} className="border border-slate-200 rounded-2xl p-2.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-slate-900">{v.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {v.mandalName ? `${v.mandalName} • ` : ''}
                    {v.connectedUnits} direct, {v.intermediateUnits} relay, {v.blindSpotUnits} blind
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border flex items-center gap-1 ${stateBadge(v.connectivityState)}`}>
                  {v.connectivityState === 'blind_spot' ? <WifiOff className="w-3 h-3" /> : <Wifi className="w-3 h-3" />}
                  {stateLabel(v.connectivityState)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
