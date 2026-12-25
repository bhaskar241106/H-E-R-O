'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ambulance,
  ArrowRightLeft,
  CheckCircle2,
  Droplets,
  HeartPulse,
  Home,
  Radio,
  RefreshCw,
  Utensils,
  Wifi,
  WifiOff,
  Wrench
} from 'lucide-react';
import { getBackendUrl, useAuth } from '../../context/AuthContext';
import type { Incident } from '../../types';

interface EarthquakeCommandSectionProps {
  incidents?: Incident[];
  onRefreshDistrict?: () => void;
}

export function EarthquakeCommandSection({ incidents = [], onRefreshDistrict }: EarthquakeCommandSectionProps) {
  const { token } = useAuth();
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [resources, setResources] = useState<any>(null);
  const [blindSpots, setBlindSpots] = useState<any>(null);

  const [selectedIncidentId, setSelectedIncidentId] = useState('');
  const [selectedAssigneeId, setSelectedAssigneeId] = useState('');
  const [reassignFromId, setReassignFromId] = useState('');
  const [assignNotes, setAssignNotes] = useState('');
  const [assigning, setAssigning] = useState(false);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const base = getBackendUrl();
      const [resR, bsR] = await Promise.all([
        fetch(`${base}/api/earthquake/resources`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${base}/api/earthquake/blind-spots`, { headers: { Authorization: `Bearer ${token}` } })
      ]);
      if (resR.ok) setResources(await resR.json());
      if (bsR.ok) setBlindSpots(await bsR.json());
    } catch {
      // keep previous snapshot
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAssignOrReassign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedIncidentId || !selectedAssigneeId) return;
    setAssigning(true);
    setNotice(null);
    try {
      const base = getBackendUrl();
      const resp = await fetch(`${base}/api/earthquake/tasks/assign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          incidentId: selectedIncidentId,
          assigneeId: selectedAssigneeId,
          reassignFromId: reassignFromId || undefined,
          notes: assignNotes.trim() || undefined,
          priority: 'P1'
        })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to assign task');
      setNotice(`Task assigned to ${data.assigneeName} over District Wi-Fi / Mesh.`);
      setAssignNotes('');
      setReassignFromId('');
      await loadData();
      onRefreshDistrict?.();
    } catch (err: any) {
      setNotice(err?.message || 'Assignment failed');
    } finally {
      setAssigning(false);
    }
  };

  const units: any[] = blindSpots?.units || [];
  const villages: any[] = blindSpots?.villages || [];
  const bsSum = blindSpots?.summary;
  const totals = resources?.totals;

  const reachableUnits = units.filter((u) => u.connectivityState !== 'blind_spot');
  const unreachableUnits = units.filter((u) => u.connectivityState === 'blind_spot');
  const openIncidents = incidents.filter((i) => !['resolved', 'closed'].includes((i.status || '').toLowerCase()));

  const srikakulamCensus2011: Array<{ mandal: string; population: number }> = [
    { mandal: 'Srikakulam (Urban & Rural)', population: 220332 },
    { mandal: 'Palasa', population: 97551 },
    { mandal: 'Ichchapuram', population: 88965 },
    { mandal: 'Etcherla', population: 87847 },
    { mandal: 'Ranastalam', population: 85872 },
    { mandal: 'Amadalavalasa', population: 84093 },
    { mandal: 'Mandasa', population: 82699 },
    { mandal: 'Gara', population: 79617 },
    { mandal: 'Sompeta', population: 78908 },
    { mandal: 'Narasannapeta', population: 77321 },
    { mandal: 'Kaviti', population: 75974 },
    { mandal: 'Kotabommali', population: 74718 },
    { mandal: 'Tekkali', population: 73993 },
    { mandal: 'Ponduru', population: 73890 },
    { mandal: 'Santhabommali', population: 70561 },
    { mandal: 'Laveru', population: 68621 },
    { mandal: 'Kothuru', population: 67093 },
    { mandal: 'Kanchili', population: 66657 },
    { mandal: 'Polaki', population: 65622 },
    { mandal: 'Pathapatnam', population: 64639 },
    { mandal: 'Jalumuru', population: 59599 },
    { mandal: 'Ganguvarisigadam', population: 57543 },
    { mandal: 'Nandigam', population: 56443 },
    { mandal: 'Meliaputti', population: 52737 },
    { mandal: 'Saravakota', population: 52243 },
    { mandal: 'Hiramandalam', population: 50018 },
    { mandal: 'Bhamini', population: 44157 },
    { mandal: 'Burja', population: 42308 },
    { mandal: 'Sarubujjili', population: 33254 },
    { mandal: 'Lakshminarsupeta (LN Peta)', population: 29107 }
  ];

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#1557A6]" />
            Srikakulam Relief, Mesh &amp; Blind Spots
          </h3>
          <p className="text-xs text-slate-500">
            Supply availability vs. shortages, unit connectivity, and task reassignment.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {notice && (
        <div className="bg-sky-50 border border-sky-200 text-sky-900 rounded-2xl px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Resource Availability vs Shortages */}
      {totals && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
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
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-sm font-black text-emerald-700">{item.avail} Avail</span>
                  <span className="text-xs font-black text-red-600">{item.short} Need</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Official Task Assignment & Reassignment */}
      <form onSubmit={handleAssignOrReassign} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-[#1557A6]" />
            Assign / Reassign Task
          </h4>
          {unreachableUnits.length > 0 && (
            <span className="px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-[10px] font-black uppercase">
              {unreachableUnits.length} Unreachable Unit(s)
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <select
            value={selectedIncidentId}
            onChange={(e) => setSelectedIncidentId(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
            required
          >
            <option value="">Select Earthquake Incident...</option>
            {openIncidents.map((inc) => (
              <option key={inc.id} value={inc.id}>
                {inc.title} ({inc.priority})
              </option>
            ))}
          </select>

          <select
            value={selectedAssigneeId}
            onChange={(e) => setSelectedAssigneeId(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
            required
          >
            <option value="">Assign To Reachable Unit...</option>
            {(reachableUnits.length > 0 ? reachableUnits : units).map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.connectivityState})
              </option>
            ))}
          </select>

          <select
            value={reassignFromId}
            onChange={(e) => setReassignFromId(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
          >
            <option value="">Reassign From (Optional)...</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} [{u.connectivityState}]
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={assigning}
            className="px-4 py-2 rounded-xl bg-[#0B2348] hover:bg-[#1557A6] text-white font-black uppercase cursor-pointer disabled:opacity-50"
          >
            {assigning ? 'Dispatching...' : 'Dispatch / Reassign'}
          </button>
        </div>

        <input
          type="text"
          value={assignNotes}
          onChange={(e) => setAssignNotes(e.target.value)}
          placeholder="Official instructions (e.g. Take relief kits to Ward 4 collapse site)"
          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs"
        />
      </form>

      {/* Network Blind Spot Detection */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-900">
              Field Unit Mesh Status
            </h4>
            {bsSum && (
              <div className="flex gap-2 text-[10px] font-black uppercase">
                <span className="text-emerald-700">{bsSum.connectedUnits} Direct</span>
                <span className="text-amber-700">{bsSum.intermediateUnits} Relay</span>
                <span className="text-red-700">{bsSum.blindSpotUnits} Blind</span>
              </div>
            )}
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {units.map((u) => (
              <div key={u.id} className="border border-slate-200 rounded-xl p-2.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-slate-900">{u.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {u.villageName || u.stationName || 'District'}
                    {u.viaNodeName ? ` • Via ${u.viaNodeName}` : ''}
                    {u.secondsSinceUpdate != null ? ` • ${u.secondsSinceUpdate}s ago` : ' • No signal'}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                    u.connectivityState === 'connected'
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : u.connectivityState === 'intermediate'
                        ? 'bg-amber-100 text-amber-800 border-amber-300'
                        : 'bg-red-100 text-red-800 border-red-300'
                  }`}
                >
                  {u.connectivityState.replace('_', ' ')}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Village / Zone Communication Gaps
            </h4>
            {bsSum && (
              <div className="flex gap-2 text-[10px] font-black uppercase">
                <span className="text-emerald-700">{bsSum.connectedVillages} OK</span>
                <span className="text-amber-700">{bsSum.intermediateVillages} Relay</span>
                <span className="text-red-700">{bsSum.blindSpotVillages} Blind</span>
              </div>
            )}
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {villages.slice(0, 25).map((v) => (
              <div key={v.id} className="border border-slate-200 rounded-xl p-2.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-slate-900">{v.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {v.connectedUnits} direct • {v.intermediateUnits} relay • {v.blindSpotUnits} blind
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border flex items-center gap-1 ${
                    v.connectivityState === 'connected'
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : v.connectivityState === 'intermediate'
                        ? 'bg-amber-100 text-amber-800 border-amber-300'
                        : 'bg-red-100 text-red-800 border-red-300'
                  }`}
                >
                  {v.connectivityState === 'blind_spot' ? <WifiOff className="w-3 h-3" /> : <Wifi className="w-3 h-3" />}
                  {v.connectivityState.replace('_', ' ')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Srikakulam Census 2011 Mandal Population Reference */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-900">
              Srikakulam District — Mandal Population (Census of India 2011)
            </h4>
            <p className="text-[11px] text-slate-500">
              District Total (2011 Census): 2,703,114 • Used for estimating food, water &amp; shelter demand per mandal.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 text-xs max-h-60 overflow-y-auto">
          {srikakulamCensus2011.map((row) => (
            <div key={row.mandal} className="bg-slate-50 border border-slate-200 rounded-xl p-2.5">
              <div className="font-bold text-slate-900 truncate" title={row.mandal}>
                {row.mandal}
              </div>
              <div className="text-[11px] font-mono font-black text-[#1557A6] mt-0.5">
                {row.population.toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
