import React, { useMemo, useState } from 'react';
import {
  Activity,
  Crosshair,
  MapPin,
  Network,
  Plus,
  Router,
  Server,
  Trash2,
} from 'lucide-react';
import {
  BackboneRoute,
  BackboneWaypoint,
  CorporateTunnelLink,
  OltDevice,
  OpticalSplitter,
  PopStation,
  Subscriber,
  FieldAsset,
  TransmissionCarrier,
  WholesalePartnerLink,
} from '../types';
import { GisFiberMap } from './GisFiberMap';
import { haversineMeters } from '../utils/geo';

interface NationalBackboneConsoleProps {
  backboneRoutes: BackboneRoute[];
  popStations: PopStation[];
  olts: OltDevice[];
  splitters: OpticalSplitter[];
  subscribers: Subscriber[];
  corporateTunnels: CorporateTunnelLink[];
  wholesaleLinks: WholesalePartnerLink[];
  fieldAssets?: FieldAsset[];
  canEdit: boolean;
  onCreateRoute: (payload: Omit<BackboneRoute, 'id' | 'updatedAt'>) => Promise<void> | void;
  onUpdateRouteStatus: (route: BackboneRoute, status: BackboneRoute['status']) => Promise<void> | void;
  onDeleteRoute?: (routeId: string) => Promise<void> | void;
}

const BANGLADESH_CITY_PRESETS: Array<{ city: string; district: string; lat: number; lng: number }> = [
  { city: 'Dhaka Core', district: 'Dhaka', lat: 23.8069, lng: 90.3687 },
  { city: 'Gazipur', district: 'Gazipur', lat: 23.9999, lng: 90.4203 },
  { city: 'Tangail', district: 'Tangail', lat: 24.2513, lng: 89.9167 },
  { city: 'Sirajganj', district: 'Sirajganj', lat: 24.4534, lng: 89.7007 },
  { city: 'Bogura', district: 'Bogura', lat: 24.8481, lng: 89.3729 },
  { city: 'Rangpur', district: 'Rangpur', lat: 25.7439, lng: 89.2752 },
  { city: 'Rajshahi', district: 'Rajshahi', lat: 24.3745, lng: 88.6042 },
  { city: 'Khulna', district: 'Khulna', lat: 22.8456, lng: 89.5403 },
  { city: 'Jashore', district: 'Jashore', lat: 23.1664, lng: 89.2081 },
  { city: 'Barishal', district: 'Barishal', lat: 22.7010, lng: 90.3535 },
  { city: 'Narayanganj', district: 'Narayanganj', lat: 23.6238, lng: 90.5000 },
  { city: 'Cumilla', district: 'Cumilla', lat: 23.4607, lng: 91.1809 },
  { city: 'Feni', district: 'Feni', lat: 23.0159, lng: 91.3976 },
  { city: 'Chattogram', district: 'Chattogram', lat: 22.3351, lng: 91.8127 },
  { city: 'Cox\'s Bazar', district: 'Cox\'s Bazar', lat: 21.4272, lng: 92.0058 },
  { city: 'Mymensingh', district: 'Mymensingh', lat: 24.7471, lng: 90.4203 },
  { city: 'Sylhet', district: 'Sylhet', lat: 24.8949, lng: 91.8687 },
];

function computeRouteKm(waypoints: BackboneWaypoint[]): number {
  let totalMeters = 0;
  for (let i = 1; i < waypoints.length; i += 1) {
    totalMeters += haversineMeters(
      waypoints[i - 1].lat,
      waypoints[i - 1].lng,
      waypoints[i].lat,
      waypoints[i].lng
    );
  }
  return Number(((totalMeters / 1000) * 1.18).toFixed(1));
}

export const NationalBackboneConsole: React.FC<NationalBackboneConsoleProps> = ({
  backboneRoutes,
  popStations,
  olts,
  splitters,
  subscribers,
  corporateTunnels,
  wholesaleLinks,
  fieldAssets = [],
  canEdit,
  onCreateRoute,
  onUpdateRouteStatus,
  onDeleteRoute,
}) => {
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(backboneRoutes[0]?.id || null);
  const [showBuilder, setShowBuilder] = useState(false);
  const [pickMapMode, setPickMapMode] = useState(false);

  // Route Builder state
  const [name, setName] = useState('');
  const [linkId, setLinkId] = useState('');
  const [lambdaId, setLambdaId] = useState('DWDM-CH42 / 40G-LR4');
  const [carrier, setCarrier] = useState<TransmissionCarrier>('Summit Communications (NTTN)');
  const [capacityGbps, setCapacityGbps] = useState<10 | 40 | 100>(40);
  const [currentLoadGbps, setCurrentLoadGbps] = useState('14.5');
  const [notes, setNotes] = useState('');
  const [waypoints, setWaypoints] = useState<BackboneWaypoint[]>([
    { city: 'Dhaka Core', district: 'Dhaka', lat: 23.8069, lng: 90.3687, popId: 'pop-mirpur-01' },
    { city: 'Khulna', district: 'Khulna', lat: 22.8456, lng: 89.5403 },
  ]);

  // Manual waypoint adder state
  const [wpCity, setWpCity] = useState('');
  const [wpLat, setWpLat] = useState('23.1664');
  const [wpLng, setWpLng] = useState('89.2081');
  const [saving, setSaving] = useState(false);

  const metrics = useMemo(() => {
    const totalCapacityG = backboneRoutes.reduce((s, r) => s + r.capacityGbps, 0);
    const totalLoadG = backboneRoutes.reduce((s, r) => s + r.currentLoadGbps, 0);
    const totalKm = backboneRoutes.reduce((s, r) => s + r.distanceKm, 0);
    const totalMacUplinks = popStations.reduce((s, p) => s + (p.activeMacUplinks ?? 0), 0);
    return { totalCapacityG, totalLoadG, totalKm, totalMacUplinks };
  }, [backboneRoutes, popStations]);

  const builderDistanceKm = useMemo(() => computeRouteKm(waypoints), [waypoints]);

  function addPresetWaypoint(presetCity: string) {
    const p = BANGLADESH_CITY_PRESETS.find((x) => x.city === presetCity);
    if (!p) return;
    const matchedPop = popStations.find((pop) => pop.city?.toLowerCase() === p.city.toLowerCase());
    setWaypoints((prev) => [
      ...prev,
      { city: p.city, district: p.district, lat: p.lat, lng: p.lng, popId: matchedPop?.id },
    ]);
  }

  function addManualWaypoint() {
    const lat = Number(wpLat);
    const lng = Number(wpLng);
    if (!wpCity.trim() || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    setWaypoints((prev) => [...prev, { city: wpCity.trim(), lat, lng }]);
    setWpCity('');
  }

  function handleMapPick(lat: number, lng: number) {
    const label = wpCity.trim() || `Node #${waypoints.length + 1}`;
    setWaypoints((prev) => [...prev, { city: label, lat, lng }]);
    setWpLat(String(lat));
    setWpLng(String(lng));
    setWpCity('');
  }

  async function handleSaveRoute(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !linkId.trim() || waypoints.length < 2) return;
    setSaving(true);
    try {
      const dist = computeRouteKm(waypoints);
      await onCreateRoute({
        name: name.trim(),
        linkId: linkId.trim().toUpperCase(),
        lambdaId: lambdaId.trim() || 'DWDM-CH01',
        carrier,
        capacityGbps,
        currentLoadGbps: Math.min(capacityGbps, Math.max(0, Number(currentLoadGbps) || 0)),
        distanceKm: dist,
        latencyMs: Number(Math.max(1.0, dist * 0.044).toFixed(1)),
        packetLossPct: 0.0,
        status: 'Operational',
        waypoints,
        notes: notes.trim(),
      });
      setName('');
      setLinkId('');
      setNotes('');
      setShowBuilder(false);
      setPickMapMode(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* KPI Header Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            National Core Capacity
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {metrics.totalLoadG.toFixed(1)} / {metrics.totalCapacityG} Gbps
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Across {backboneRoutes.length} active NTTN &amp; dark-fiber corridors
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Total Backbone Span
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-purple-300 tabular-nums">
            {metrics.totalKm.toFixed(1)} km
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Summit NTTN · Fiber@Home · Own Metro Core
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            District POP Offices
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {popStations.length} Active POPs
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {popStations.filter((p) => p.bgpStatus === 'Established').length}/{popStations.length} BGP Established · OSPF Full
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Hosted MAC / Reseller Uplinks
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            {metrics.totalMacUplinks} VLANs
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Terminated across Summit &amp; F@H co-locations
          </div>
        </div>
      </div>

      {/* Multi-City GIS Backbone Map */}
      <GisFiberMap
        olts={olts}
        splitters={splitters}
        subscribers={subscribers}
        popStations={popStations}
        backboneRoutes={backboneRoutes}
        corporateTunnels={corporateTunnels}
        wholesaleLinks={wholesaleLinks}
        fieldAssets={fieldAssets}
        initialLayerMode="backbone"
        highlightedBackboneId={selectedRouteId}
        pickWaypointActive={pickMapMode}
        onPickWaypointCoords={handleMapPick}
      />

      {/* NTTN Backbone Corridors Table + Waypoint Route Builder */}
      <div className="noc-card rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Network className="h-4 w-4 text-purple-400" />
              <h3 className="font-display text-sm font-bold text-slate-100">
                National NTTN &amp; Own Core Backbone Routes
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Plot multi-city GPS waypoints and assign Summit Communications, Fiber@Home, or Own Core transmission carriers
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setShowBuilder((v) => !v);
                if (showBuilder) setPickMapMode(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showBuilder ? 'Close Route Builder' : 'Plot New Core Route'}</span>
            </button>
          )}
        </div>

        {/* Multi-Point Core Route Waypoint Builder */}
        {showBuilder && canEdit && (
          <form
            onSubmit={handleSaveRoute}
            className="mt-4 space-y-4 rounded-xl border border-cyan-500/30 bg-[#090f1d] p-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">Route Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dhaka–Khulna 40G South Core"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  NTTN Link ID
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. FH-LMD-KHL-40G"
                  value={linkId}
                  onChange={(e) => setLinkId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Transmission Carrier
                </label>
                <select
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value as TransmissionCarrier)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                >
                  <option value="Summit Communications (NTTN)">Summit Communications (NTTN)</option>
                  <option value="Fiber@Home (NTTN)">Fiber@Home (NTTN)</option>
                  <option value="Own Overhead/Underground Core">Own Overhead/Underground Core</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">Capacity</label>
                  <select
                    value={capacityGbps}
                    onChange={(e) => setCapacityGbps(Number(e.target.value) as 10 | 40 | 100)}
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
                  >
                    <option value={10}>10G SFP+</option>
                    <option value={40}>40G QSFP+</option>
                    <option value={100}>100G QSFP28</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">Load (Gbps)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max={capacityGbps}
                    value={currentLoadGbps}
                    onChange={(e) => setCurrentLoadGbps(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">Lambda / Channel ID</label>
                <input
                  type="text"
                  value={lambdaId}
                  onChange={(e) => setLambdaId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">Engineering Notes</label>
                <input
                  type="text"
                  placeholder="Protection ring, OPGW bridge crossing, repeater notes..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>
            </div>

            {/* Ordered Waypoints Editor */}
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-200">
                  Ordered City Waypoints ({waypoints.length}) · Auto Fiber Distance:{' '}
                  <span className="font-mono text-cyan-300 tabular-nums">{builderDistanceKm} km</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPickMapMode((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                    pickMapMode
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-cyan-500/40'
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  <span>{pickMapMode ? 'Clicking Map Adds Waypoint (ON)' : 'Pick Waypoint on Map'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) {
                      addPresetWaypoint(e.target.value);
                      e.target.value = '';
                    }
                  }}
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1.5 text-xs text-slate-200"
                >
                  <option value="">+ Quick Add Bangladesh City...</option>
                  {BANGLADESH_CITY_PRESETS.map((c) => (
                    <option key={c.city} value={c.city}>
                      {c.city} ({c.lat.toFixed(3)}, {c.lng.toFixed(3)})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Custom City / Repeater"
                  value={wpCity}
                  onChange={(e) => setWpCity(e.target.value)}
                  className="w-40 rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1.5 text-xs text-slate-100"
                />
                <input
                  type="number"
                  step="0.0001"
                  placeholder="Lat"
                  value={wpLat}
                  onChange={(e) => setWpLat(e.target.value)}
                  className="w-28 rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                />
                <input
                  type="number"
                  step="0.0001"
                  placeholder="Lng"
                  value={wpLng}
                  onChange={(e) => setWpLng(e.target.value)}
                  className="w-28 rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={addManualWaypoint}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
                >
                  Add Point
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {waypoints.map((wp, idx) => (
                  <div
                    key={`${wp.city}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0f172a] px-2.5 py-1 text-xs"
                  >
                    <span className="font-mono text-[10px] text-cyan-400">#{idx + 1}</span>
                    <span className="font-semibold text-slate-100">{wp.city}</span>
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                      ({wp.lat.toFixed(3)}, {wp.lng.toFixed(3)})
                    </span>
                    <button
                      type="button"
                      onClick={() => setWaypoints((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-slate-500 hover:text-rose-400"
                      title="Remove waypoint"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowBuilder(false);
                  setPickMapMode(false);
                }}
                className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || waypoints.length < 2}
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
              >
                {saving ? 'Saving Route...' : 'Save Backbone Corridor'}
              </button>
            </div>
          </form>
        )}

        {/* Backbone Routes Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3">Corridor &amp; Cities</th>
                <th className="py-2.5 px-3">Transmission Carrier</th>
                <th className="py-2.5 px-3">Link / Lambda ID</th>
                <th className="py-2.5 px-3">Span</th>
                <th className="py-2.5 px-3">Traffic Load</th>
                <th className="py-2.5 px-3">RTT / Loss</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {backboneRoutes.map((route) => {
                const loadPct = Math.round((route.currentLoadGbps / route.capacityGbps) * 100);
                const carrierColor =
                  route.carrier === 'Summit Communications (NTTN)'
                    ? 'text-purple-300'
                    : route.carrier === 'Fiber@Home (NTTN)'
                      ? 'text-amber-300'
                      : 'text-cyan-300';
                return (
                  <tr key={route.id} className="hover:bg-slate-800/30">
                    <td className="py-3 pr-3">
                      <button
                        type="button"
                        onClick={() => setSelectedRouteId(route.id)}
                        className="text-left group"
                      >
                        <div className="font-semibold text-slate-100 group-hover:text-cyan-300">
                          {route.name}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                          {route.waypoints.map((w) => w.city).join(' → ')}
                        </div>
                      </button>
                    </td>
                    <td className={`py-3 px-3 font-semibold ${carrierColor}`}>{route.carrier}</td>
                    <td className="py-3 px-3 font-mono text-[11px] text-slate-300">
                      <div>{route.linkId}</div>
                      <div className="text-[10px] text-slate-500">{route.lambdaId}</div>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-200 tabular-nums whitespace-nowrap">
                      {route.distanceKm.toFixed(1)} km
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-mono text-[11px] text-cyan-300 tabular-nums whitespace-nowrap">
                        {route.currentLoadGbps.toFixed(1)} / {route.capacityGbps}G ({loadPct}%)
                      </div>
                      <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full ${loadPct > 80 ? 'bg-amber-400' : 'bg-cyan-400'}`}
                          style={{ width: `${Math.min(100, loadPct)}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-300 tabular-nums whitespace-nowrap">
                      {route.latencyMs.toFixed(1)} ms · {route.packetLossPct.toFixed(2)}%
                    </td>
                    <td className="py-3 px-3">
                      {canEdit ? (
                        <select
                          value={route.status}
                          onChange={(e) =>
                            void onUpdateRouteStatus(route, e.target.value as BackboneRoute['status'])
                          }
                          className={`rounded border border-slate-700 bg-[#090d16] px-2 py-1 font-mono text-[11px] font-bold ${
                            route.status === 'Operational'
                              ? 'text-emerald-400'
                              : route.status === 'Degraded'
                                ? 'text-amber-400'
                                : 'text-rose-400'
                          }`}
                        >
                          <option value="Operational">Operational</option>
                          <option value="Degraded">Degraded</option>
                          <option value="Fiber Cut">Fiber Cut</option>
                        </select>
                      ) : (
                        <span
                          className={`font-mono text-[11px] font-bold ${
                            route.status === 'Operational'
                              ? 'text-emerald-400'
                              : route.status === 'Degraded'
                                ? 'text-amber-400'
                                : 'text-rose-400'
                          }`}
                        >
                          {route.status}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedRouteId(route.id)}
                          className="rounded border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] font-semibold text-cyan-300 hover:border-cyan-500/40"
                        >
                          Focus Map
                        </button>
                        {canEdit && onDeleteRoute && (
                          <button
                            type="button"
                            onClick={() => void onDeleteRoute(route.id)}
                            className="rounded border border-rose-500/30 bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/20"
                            title="Delete corridor"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* District POP Offices & BGP/OSPF Core Router Matrix */}
      <div className="noc-card rounded-xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-sky-400" />
            <h3 className="font-display text-sm font-bold text-slate-100">
              District POP Offices — Live BGP/OSPF Core Routers &amp; MAC Uplink Capacity
            </h3>
          </div>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {popStations.length} National POP Nodes
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {popStations.map((pop) => (
            <div
              key={pop.id}
              className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 hover:border-slate-700 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-cyan-400">
                    <span>{pop.code}</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-300">{pop.capacityLabel || '40G QSFP+'}</span>
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-slate-100">{pop.name}</div>
                </div>
                <span
                  className={`font-mono text-[11px] font-bold whitespace-nowrap ${
                    pop.status === 'Online' ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {pop.status}
                </span>
              </div>

              <div className="mt-3 space-y-1.5 border-t border-slate-800/80 pt-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Router className="h-3.5 w-3.5 text-sky-400" />
                    <span>Core Router</span>
                  </span>
                  <span className="font-mono text-slate-200">{pop.coreRouterName || 'CCR2116-PE'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Activity className="h-3.5 w-3.5 text-emerald-400" />
                    <span>BGP / OSPF</span>
                  </span>
                  <span className="font-mono font-semibold text-emerald-400">
                    {pop.bgpStatus || 'Established'} · {pop.ospfStatus || 'Full'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Co-Location Carrier</span>
                  <span className="font-semibold text-purple-300 text-right">
                    {pop.carrierHost || 'Own Core'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Active MAC Uplinks</span>
                  <span className="font-mono font-bold text-cyan-300 tabular-nums">
                    {pop.activeMacUplinks ?? 0} Resellers
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Latency / Loss</span>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {(pop.latencyMs ?? 1.5).toFixed(1)} ms · {(pop.packetLossPct ?? 0).toFixed(2)}%
                  </span>
                </div>
                {pop.latitude !== undefined && pop.longitude !== undefined && (
                  <div className="flex items-center justify-between pt-1 text-[10px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      <span>GPS</span>
                    </span>
                    <span className="font-mono tabular-nums">
                      {pop.latitude.toFixed(4)}, {pop.longitude.toFixed(4)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
