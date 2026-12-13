import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  Building2,
  CheckCircle2,
  MapPin,
  Navigation,
  Plus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { CorporateTunnelLink, MikrotikRouter, TunnelProtocol } from '../types';
import { formatDistanceMeters, haversineMeters } from '../utils/geo';
import { MiniGpsMapPicker } from './MiniGpsMapPicker';
import { L2VpnCliOrchestratorPanel } from './carrier-grade/L2VpnCliOrchestratorPanel';

interface CorporateTunnelsPanelProps {
  tunnels: CorporateTunnelLink[];
  routers: MikrotikRouter[];
  canEdit: boolean;
  onCreateTunnel: (payload: Omit<CorporateTunnelLink, 'id' | 'lastCheckedAt'>) => Promise<void> | void;
  onProbeTunnel: (tunnel: CorporateTunnelLink) => Promise<void> | void;
  onLocateOnMap?: (tunnelId: string) => void;
  onOpenSlaCertificate?: (clientKey?: string) => void;
}

export const CorporateTunnelsPanel: React.FC<CorporateTunnelsPanelProps> = ({
  tunnels,
  routers,
  canEdit,
  onCreateTunnel,
  onProbeTunnel,
  onLocateOnMap,
  onOpenSlaCertificate,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [probingId, setProbingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pinTarget, setPinTarget] = useState<'ispPop' | 'branch'>('branch');

  // Form fields
  const [clientName, setClientName] = useState('');
  const [circuitId, setCircuitId] = useState('');
  const [branchCity, setBranchCity] = useState('Bogura');
  const [localIspName, setLocalIspName] = useState('');
  const [lastMileType, setLastMileType] = useState<'PPPoE' | 'Static IP'>('Static IP');
  const [lastMileEndpoint, setLastMileEndpoint] = useState('103.112.44.22/30');
  const [tunnelProtocol, setTunnelProtocol] = useState<TunnelProtocol>('EoIP');
  const [coreMikrotikId, setCoreMikrotikId] = useState(routers[0]?.id || 'rt-core-01');
  const [tunnelInterfaceName, setTunnelInterfaceName] = useState('eoip-corp-01');
  const [vlanId, setVlanId] = useState('3401');
  const [cirMbps, setCirMbps] = useState('50');
  const [mirMbps, setMirMbps] = useState('100');
  const [monthlyFeeBdt, setMonthlyFeeBdt] = useState('16000');
  const [localIspPopLabel, setLocalIspPopLabel] = useState('Local ISP Core POP');
  const [localIspPopLat, setLocalIspPopLat] = useState(24.8422);
  const [localIspPopLng, setLocalIspPopLng] = useState(89.3691);
  const [branchAddress, setBranchAddress] = useState('');
  const [branchLat, setBranchLat] = useState(24.8531);
  const [branchLng, setBranchLng] = useState(89.3782);
  const [notes, setNotes] = useState('');

  const summary = useMemo(() => {
    const underlayOk = tunnels.filter((t) => t.underlayStatus === 'Reachable').length;
    const overlayUp = tunnels.filter((t) => t.overlayStatus === 'Tunnel Up').length;
    const totalCir = tunnels.reduce((s, t) => s + t.cirMbps, 0);
    const totalLiveRx = tunnels.reduce((s, t) => s + t.liveRxMbps, 0);
    return { underlayOk, overlayUp, totalCir, totalLiveRx };
  }, [tunnels]);

  async function handleProbe(tun: CorporateTunnelLink) {
    setProbingId(tun.id);
    try {
      await onProbeTunnel(tun);
    } finally {
      setProbingId(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!clientName.trim() || !localIspName.trim() || !lastMileEndpoint.trim()) return;
    setSaving(true);
    try {
      const cir = Math.max(1, Number(cirMbps) || 20);
      const mir = Math.max(cir, Number(mirMbps) || cir * 2);
      await onCreateTunnel({
        clientName: clientName.trim(),
        circuitId: circuitId.trim() || `CORP-DATA-${Date.now().toString().slice(-4)}`,
        branchCity: branchCity.trim() || 'Dhaka',
        localIspName: localIspName.trim(),
        lastMileType,
        lastMileEndpoint: lastMileEndpoint.trim(),
        tunnelProtocol,
        coreMikrotikId,
        tunnelInterfaceName: tunnelInterfaceName.trim() || `tun-${Date.now().toString().slice(-4)}`,
        vlanId: Number(vlanId) || undefined,
        cirMbps: cir,
        mirMbps: mir,
        liveRxMbps: Number((cir * 0.62).toFixed(1)),
        liveTxMbps: Number((cir * 0.34).toFixed(1)),
        underlayStatus: 'Reachable',
        underlayPingMs: 9.4,
        underlayPacketLossPct: 0.0,
        overlayStatus: 'Tunnel Up',
        localIspPopLabel: localIspPopLabel.trim() || `${localIspName.trim()} POP`,
        localIspPopLat,
        localIspPopLng,
        branchAddress: branchAddress.trim() || `${branchCity} Corporate Branch`,
        branchLat,
        branchLng,
        monthlyFeeBdt: Math.max(0, Number(monthlyFeeBdt) || 12000),
        notes: notes.trim(),
      });
      setClientName('');
      setCircuitId('');
      setLocalIspName('');
      setBranchAddress('');
      setNotes('');
      setShowAddForm(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            3rd-Party Corporate Circuits
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {tunnels.length} Links
          </div>
          <div className="mt-1 text-xs text-slate-400">
            EoIP · L2TP · VPLS/MPLS · GRE · QinQ
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Layer 1: Local ISP Underlay
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {summary.underlayOk} / {tunnels.length} Reachable
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Last-mile PPPoE / Static IP ICMP health
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Layer 2: Core Data Tunnels
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-pink-400 tabular-nums">
            {summary.overlayUp} / {tunnels.length} Tunnel Up
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Terminated on Core MikroTik CCR
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Aggregate CIR / Live Traffic
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {summary.totalLiveRx.toFixed(1)} / {summary.totalCir} Mbps
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Guaranteed enterprise data throughput
          </div>
        </div>
      </div>

      {/* Main Module Card */}
      <div className="noc-card rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-pink-400" />
              <h3 className="font-display text-sm font-bold text-slate-100">
                Corporate &amp; Enterprise Data Links (Over 3rd-Party Local ISP Last-Mile)
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Dual-layer Underlay + Overlay tunnel monitoring for branch circuits riding over local ISP PPPoE/Static IP connections
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenSlaCertificate && (
              <button
                type="button"
                onClick={() => onOpenSlaCertificate()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
              >
                <Award className="h-3.5 w-3.5" />
                <span>99.9% SLA Report</span>
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{showAddForm ? 'Close Form' : 'Provision Corporate Tunnel'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Provision New Corporate Tunnel Form */}
        {showAddForm && canEdit && (
          <form
            onSubmit={handleSubmit}
            className="mt-4 space-y-4 rounded-xl border border-pink-500/30 bg-[#090f1d] p-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">Corporate Client &amp; Branch</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. City Bank — Sylhet Branch"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">Circuit ID</label>
                <input
                  type="text"
                  placeholder="CORP-DATA-SYL-05"
                  value={circuitId}
                  onChange={(e) => setCircuitId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">3rd-Party Local ISP Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sylhet Net Broadband"
                  value={localIspName}
                  onChange={(e) => setLocalIspName(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">Branch City / District</label>
                <input
                  type="text"
                  value={branchCity}
                  onChange={(e) => setBranchCity(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">Last-Mile Access Type</label>
                <select
                  value={lastMileType}
                  onChange={(e) => setLastMileType(e.target.value as 'PPPoE' | 'Static IP')}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                >
                  <option value="Static IP">Static IP</option>
                  <option value="PPPoE">PPPoE</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  {lastMileType === 'Static IP' ? 'Local ISP Static IP / Subnet' : 'Local ISP PPPoE ID'}
                </label>
                <input
                  type="text"
                  required
                  value={lastMileEndpoint}
                  onChange={(e) => setLastMileEndpoint(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">Core Tunnel Protocol</label>
                <select
                  value={tunnelProtocol}
                  onChange={(e) => setTunnelProtocol(e.target.value as TunnelProtocol)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                >
                  <option value="VXLAN">VXLAN (EVPN / L2 Overlay)</option>
                  <option value="EoIP">EoIP (MikroTik L2)</option>
                  <option value="L2TP">L2TP + IPSec</option>
                  <option value="VPLS/MPLS">VPLS / MPLS</option>
                  <option value="GRE">GRE Tunnel</option>
                  <option value="QinQ VLAN">QinQ VLAN (802.1ad)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">Core MikroTik &amp; Interface</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={coreMikrotikId}
                    onChange={(e) => setCoreMikrotikId(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-[#090d16] px-2 py-2 text-[11px] text-slate-100"
                  >
                    {routers.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.identity}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={tunnelInterfaceName}
                    onChange={(e) => setTunnelInterfaceName(e.target.value)}
                    placeholder="eoip-branch"
                    className="rounded-lg border border-slate-700 bg-[#090d16] px-2 py-2 font-mono text-[11px] text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">CIR / MIR (Mbps)</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    min={1}
                    value={cirMbps}
                    onChange={(e) => setCirMbps(e.target.value)}
                    placeholder="CIR"
                    className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
                  />
                  <input
                    type="number"
                    min={1}
                    value={mirMbps}
                    onChange={(e) => setMirMbps(e.target.value)}
                    placeholder="MIR"
                    className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">VLAN ID / Monthly Fee (৳)</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={4094}
                    value={vlanId}
                    onChange={(e) => setVlanId(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
                  />
                  <input
                    type="number"
                    min={0}
                    value={monthlyFeeBdt}
                    onChange={(e) => setMonthlyFeeBdt(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">Local ISP POP Label</label>
                <input
                  type="text"
                  value={localIspPopLabel}
                  onChange={(e) => setLocalIspPopLabel(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">Corporate Branch Address</label>
                <input
                  type="text"
                  placeholder="Branch commercial address"
                  value={branchAddress}
                  onChange={(e) => setBranchAddress(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>
            </div>

            {/* Dual GPS Pin Dropper (Local ISP POP + Corporate Branch) */}
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-200">
                  Virtual Tunnel Endpoints GPS (Local ISP POP &amp; Corporate Client Branch)
                </div>
                <div className="inline-flex rounded-lg border border-slate-700 bg-[#090d16] p-0.5">
                  <button
                    type="button"
                    onClick={() => setPinTarget('ispPop')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                      pinTarget === 'ispPop' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    1. Drop Local ISP POP Pin
                  </button>
                  <button
                    type="button"
                    onClick={() => setPinTarget('branch')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                      pinTarget === 'branch' ? 'bg-pink-600 text-white' : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    2. Drop Corporate Branch Pin
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[10px] text-cyan-400">Local ISP POP Lat</label>
                    <input
                      type="number"
                      step="0.000001"
                      value={localIspPopLat}
                      onChange={(e) => setLocalIspPopLat(Number(e.target.value))}
                      className="w-full rounded border border-slate-700 bg-[#090d16] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] text-cyan-400">Local ISP POP Lng</label>
                    <input
                      type="number"
                      step="0.000001"
                      value={localIspPopLng}
                      onChange={(e) => setLocalIspPopLng(Number(e.target.value))}
                      className="w-full rounded border border-slate-700 bg-[#090d16] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[10px] text-pink-400">Corporate Branch Lat</label>
                    <input
                      type="number"
                      step="0.000001"
                      value={branchLat}
                      onChange={(e) => setBranchLat(Number(e.target.value))}
                      className="w-full rounded border border-slate-700 bg-[#090d16] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] text-pink-400">Corporate Branch Lng</label>
                    <input
                      type="number"
                      step="0.000001"
                      value={branchLng}
                      onChange={(e) => setBranchLng(Number(e.target.value))}
                      className="w-full rounded border border-slate-700 bg-[#090d16] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                    />
                  </div>
                </div>
              </div>

              <MiniGpsMapPicker
                latitude={pinTarget === 'ispPop' ? localIspPopLat : branchLat}
                longitude={pinTarget === 'ispPop' ? localIspPopLng : branchLng}
                onChange={(lat, lng) => {
                  if (pinTarget === 'ispPop') {
                    setLocalIspPopLat(lat);
                    setLocalIspPopLng(lng);
                  } else {
                    setBranchLat(lat);
                    setBranchLng(lng);
                  }
                }}
                pinLabel={pinTarget === 'ispPop' ? 'Local ISP POP' : 'Corporate Branch'}
                pinColor={pinTarget === 'ispPop' ? '#06b6d4' : '#ec4899'}
                heightClass="h-44"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="text"
                placeholder="Circuit notes (IPSec key rotation, SLA contact...)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="flex-1 min-w-[220px] rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                >
                  {saving ? 'Provisioning...' : 'Save Corporate Tunnel'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Dual-Layer Health Cards Grid */}
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {tunnels.map((tun) => {
            const lastMileMeters = haversineMeters(
              tun.localIspPopLat,
              tun.localIspPopLng,
              tun.branchLat,
              tun.branchLng
            );
            const rxUtilPct = Math.min(100, Math.round((tun.liveRxMbps / tun.cirMbps) * 100));
            const router = routers.find((r) => r.id === tun.coreMikrotikId);

            return (
              <div
                key={tun.id}
                className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 space-y-3 hover:border-slate-700 transition-colors"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span className="font-bold text-pink-400">{tun.circuitId}</span>
                      <span className="text-slate-600">·</span>
                      <span className="font-semibold text-cyan-300">{tun.tunnelProtocol}</span>
                      {tun.vlanId && <span className="text-slate-400">VLAN {tun.vlanId}</span>}
                    </div>
                    <h4 className="mt-0.5 text-sm font-bold text-slate-100">{tun.clientName}</h4>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      3rd-Party Last-Mile: <span className="text-slate-200 font-semibold">{tun.localIspName}</span> ({tun.lastMileType})
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs tabular-nums">
                    <div className="font-bold text-emerald-400">৳{tun.monthlyFeeBdt.toLocaleString()}/mo</div>
                    <div className="text-[10px] text-slate-400">
                      CIR {tun.cirMbps}M / MIR {tun.mirMbps}M
                    </div>
                  </div>
                </div>

                {/* Dual-Layer Health Split */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {/* Layer 1: Underlay */}
                  <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        1. Underlay (Local ISP)
                      </span>
                      {tun.underlayStatus === 'Reachable' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                      )}
                    </div>
                    <div
                      className={`mt-1 font-mono text-xs font-bold ${
                        tun.underlayStatus === 'Reachable'
                          ? 'text-emerald-400'
                          : tun.underlayStatus === 'High Latency'
                            ? 'text-amber-400'
                            : 'text-rose-400'
                      }`}
                    >
                      {tun.underlayStatus} · {tun.underlayPingMs.toFixed(1)} ms
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-slate-400 truncate">
                      {tun.lastMileEndpoint} · Loss {tun.underlayPacketLossPct.toFixed(1)}%
                    </div>
                  </div>

                  {/* Layer 2: Overlay */}
                  <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        2. Overlay ({tun.tunnelProtocol})
                      </span>
                      <ShieldCheck
                        className={`h-3.5 w-3.5 ${
                          tun.overlayStatus === 'Tunnel Up' ? 'text-cyan-400' : 'text-amber-400'
                        }`}
                      />
                    </div>
                    <div
                      className={`mt-1 font-mono text-xs font-bold ${
                        tun.overlayStatus === 'Tunnel Up'
                          ? 'text-cyan-300'
                          : tun.overlayStatus === 'Degraded'
                            ? 'text-amber-400'
                            : 'text-rose-400'
                      }`}
                    >
                      {tun.overlayStatus} · {tun.liveRxMbps}/{tun.liveTxMbps} Mbps
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-slate-400 truncate">
                      {router?.identity || tun.coreMikrotikId} · {tun.tunnelInterfaceName}
                    </div>
                  </div>
                </div>

                {/* Throughput Bar */}
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Live CIR Utilization</span>
                    <span className="font-mono text-cyan-300 tabular-nums">
                      Rx {tun.liveRxMbps}M · Tx {tun.liveTxMbps}M ({rxUtilPct}% of {tun.cirMbps}M CIR)
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-pink-500 transition-all"
                      style={{ width: `${rxUtilPct}%` }}
                    />
                  </div>
                </div>

                {/* Dual GPS Coordinates Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-[11px]">
                  <div className="space-y-0.5 font-mono text-[10px] text-slate-400 tabular-nums">
                    <div className="flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-cyan-400 shrink-0" />
                      <span>
                        ISP POP: {tun.localIspPopLat.toFixed(4)}, {tun.localIspPopLng.toFixed(4)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-pink-400 shrink-0" />
                      <span>
                        Branch: {tun.branchLat.toFixed(4)}, {tun.branchLng.toFixed(4)} ({formatDistanceMeters(lastMileMeters)} span)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={probingId === tun.id}
                      onClick={() => void handleProbe(tun)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3 w-3 text-cyan-400 ${probingId === tun.id ? 'animate-spin' : ''}`} />
                      <span>Probe Dual-Layer</span>
                    </button>
                    {onOpenSlaCertificate && (
                      <button
                        type="button"
                        onClick={() => onOpenSlaCertificate(`tun:${tun.id}`)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
                      >
                        <Award className="h-3 w-3" />
                        <span>SLA Cert</span>
                      </button>
                    )}
                    {onLocateOnMap && (
                      <button
                        type="button"
                        onClick={() => onLocateOnMap(tun.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-pink-500/40 bg-pink-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-pink-300 hover:bg-pink-500/20 whitespace-nowrap"
                      >
                        <Navigation className="h-3 w-3" />
                        <span>Map Path</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Point-to-Point L2VPN CLI Orchestrator (VXLAN / EoIP / MPLS VPLS) */}
      <L2VpnCliOrchestratorPanel routers={routers} />
    </div>
  );
};
