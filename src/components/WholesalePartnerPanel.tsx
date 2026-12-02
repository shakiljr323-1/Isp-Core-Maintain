import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import {
  Activity,
  AlertTriangle,
  Gauge,
  Navigation,
  Plus,
  Radio,
  Share2,
  ShieldAlert,
} from 'lucide-react';
import { PopStation, WholesalePartnerLink } from '../types';
import { OpticalMeter } from './OpticalMeter';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
  Legend
);

interface WholesalePartnerPanelProps {
  wholesaleLinks: WholesalePartnerLink[];
  popStations: PopStation[];
  canEdit: boolean;
  onCreateLink: (
    payload: Omit<WholesalePartnerLink, 'id' | 'rxHistory' | 'txHistory' | 'lastUpdatedAt'>
  ) => Promise<void> | void;
  onThrottleLink: (
    link: WholesalePartnerLink,
    throttled: boolean,
    throttleProfileMbps?: number
  ) => Promise<void> | void;
  onToggleFailover: (link: WholesalePartnerLink, primaryDown: boolean) => Promise<void> | void;
  onLocateOnMap?: (linkId: string) => void;
}

export const WholesalePartnerPanel: React.FC<WholesalePartnerPanelProps> = ({
  wholesaleLinks,
  popStations,
  canEdit,
  onCreateLink,
  onThrottleLink,
  onToggleFailover,
  onLocateOnMap,
}) => {
  const [selectedId, setSelectedId] = useState<string>(wholesaleLinks[0]?.id || '');
  const [showAddForm, setShowAddForm] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [partnerName, setPartnerName] = useState('');
  const [circuitId, setCircuitId] = useState('');
  const [popId, setPopId] = useState(popStations[0]?.id || 'pop-mirpur-01');
  const [deliveryType, setDeliveryType] = useState<WholesalePartnerLink['deliveryType']>('ONU GPON/EPON');
  const [assignedOnuMac, setAssignedOnuMac] = useState('E0:67:B3:DD:12:44');
  const [assignedOnuModel, setAssignedOnuModel] = useState('VSOL V2801SG-10G Bridge');
  const [onuRxDbm, setOnuRxDbm] = useState('-18.4');
  const [fiberDistanceKm, setFiberDistanceKm] = useState('1.85');
  const [failoverRole, setFailoverRole] = useState<WholesalePartnerLink['failoverRole']>('Secondary / Backup');
  const [bgpAsn, setBgpAsn] = useState('AS139880');
  const [ipBlock, setIpBlock] = useState('103.145.122.32/29');
  const [vlanId, setVlanId] = useState('2808');
  const [committedMbps, setCommittedMbps] = useState('500');
  const [burstMbps, setBurstMbps] = useState('800');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  const selectedLink = useMemo(
    () => wholesaleLinks.find((w) => w.id === selectedId) || wholesaleLinks[0] || null,
    [wholesaleLinks, selectedId]
  );

  const activeFailovers = useMemo(
    () => wholesaleLinks.filter((w) => w.failoverActive || w.primaryLinkStatus === 'Down'),
    [wholesaleLinks]
  );

  const totalRxMbps = useMemo(
    () => wholesaleLinks.reduce((s, w) => s + w.liveRxMbps, 0),
    [wholesaleLinks]
  );
  const totalCommittedMbps = useMemo(
    () => wholesaleLinks.reduce((s, w) => s + w.committedMbps, 0),
    [wholesaleLinks]
  );

  // Render live Chart.js Rx/Tx throughput graph for selected Partner ISP
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !selectedLink) return;
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const labels = selectedLink.rxHistory.map((_, idx) => `-${(selectedLink.rxHistory.length - idx) * 5}m`);
    chartRef.current = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Rx Download (Mbps)',
            data: selectedLink.rxHistory,
            borderColor: selectedLink.failoverActive ? '#f43f5e' : '#06b6d4',
            backgroundColor: selectedLink.failoverActive
              ? 'rgba(244, 63, 94, 0.18)'
              : 'rgba(6, 182, 212, 0.16)',
            fill: true,
            tension: 0.32,
            borderWidth: 2,
            pointRadius: 2.5,
          },
          {
            label: 'Tx Upload (Mbps)',
            data: selectedLink.txHistory,
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.08)',
            fill: true,
            tension: 0.32,
            borderWidth: 2,
            pointRadius: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            labels: { color: '#94a3b8', font: { size: 11, family: 'JetBrains Mono' } },
          },
        },
        scales: {
          x: {
            ticks: { color: '#64748b', font: { size: 10, family: 'JetBrains Mono' } },
            grid: { color: 'rgba(30, 41, 59, 0.45)' },
          },
          y: {
            beginAtZero: true,
            ticks: { color: '#94a3b8', font: { size: 10, family: 'JetBrains Mono' } },
            grid: { color: 'rgba(30, 41, 59, 0.55)' },
          },
        },
      },
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [selectedLink]);

  async function handleThrottle(link: WholesalePartnerLink, throttled: boolean, profile?: number) {
    setBusyId(link.id);
    try {
      await onThrottleLink(link, throttled, profile);
    } finally {
      setBusyId(null);
    }
  }

  async function handleFailover(link: WholesalePartnerLink, primaryDown: boolean) {
    setBusyId(link.id);
    try {
      await onToggleFailover(link, primaryDown);
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddPartner(e: React.FormEvent) {
    e.preventDefault();
    if (!partnerName.trim() || !ipBlock.trim()) return;
    setSaving(true);
    try {
      const pop = popStations.find((p) => p.id === popId);
      const rx = Number(onuRxDbm) || -18.4;
      const cir = Math.max(50, Number(committedMbps) || 500);
      const burst = Math.max(cir, Number(burstMbps) || Math.round(cir * 1.4));
      await onCreateLink({
        partnerName: partnerName.trim(),
        circuitId: circuitId.trim() || `WHL-ISP-${Date.now().toString().slice(-4)}`,
        popId,
        city: pop?.city || 'Dhaka',
        deliveryType,
        assignedOnuMac: assignedOnuMac.trim().toUpperCase(),
        assignedOnuModel: assignedOnuModel.trim(),
        onuRxDbm: rx,
        fiberDistanceKm: Math.max(0.1, Number(fiberDistanceKm) || 1.5),
        opticalHealth: rx >= -23 ? 'Optimal' : rx >= -27 ? 'Weak Signal' : 'LOS / Critical',
        failoverRole,
        primaryLinkStatus: 'Up',
        failoverActive: false,
        bgpAsn: bgpAsn.trim() || undefined,
        ipBlock: ipBlock.trim(),
        vlanId: Number(vlanId) || 2810,
        committedMbps: cir,
        burstMbps: burst,
        liveRxMbps: failoverRole === 'Secondary / Backup' ? Math.round(cir * 0.12) : Math.round(cir * 0.65),
        liveTxMbps: failoverRole === 'Secondary / Backup' ? Math.round(cir * 0.05) : Math.round(cir * 0.24),
        throttled: false,
        latitude: (pop?.latitude ?? 23.8103) + 0.008,
        longitude: (pop?.longitude ?? 90.4125) + 0.008,
      });
      setPartnerName('');
      setCircuitId('');
      setShowAddForm(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Active Failover Alert Banner */}
      {activeFailovers.length > 0 && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-950/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-5 w-5 text-rose-400 shrink-0" />
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-rose-300">
                  Failover Traffic Shift Active ({activeFailovers.length} Partner ISP
                  {activeFailovers.length > 1 ? 's' : ''})
                </div>
                <div className="mt-1 space-y-1 text-xs text-rose-100">
                  {activeFailovers.map((f) => (
                    <div key={f.id}>
                      <strong>{f.partnerName}</strong> ({f.circuitId}) primary upstream is{' '}
                      <span className="font-mono font-bold text-rose-300">DOWN</span> — traffic shifted onto our{' '}
                      {f.deliveryType} (VLAN {f.vlanId}, {f.onuRxDbm.toFixed(1)} dBm) at{' '}
                      <span className="font-mono font-bold text-cyan-300 tabular-nums">
                        {f.liveRxMbps} Mbps Rx
                      </span>
                      .
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {canEdit && activeFailovers[0] && (
              <button
                type="button"
                onClick={() => void handleFailover(activeFailovers[0], false)}
                className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 whitespace-nowrap"
              >
                Mark Primary Restored
              </button>
            )}
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Wholesale Partner ISPs
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {wholesaleLinks.length} Uplinks
          </div>
          <div className="mt-1 text-xs text-slate-400">
            ONU GPON/EPON &amp; Dedicated SFP/VLAN
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Live Wholesale Throughput
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {(totalRxMbps / 1000).toFixed(2)} Gbps
          </div>
          <div className="mt-1 text-xs text-slate-400 tabular-nums">
            {Math.round(totalRxMbps)} / {totalCommittedMbps} Mbps committed
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Secondary Failover Status
          </div>
          <div
            className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
              activeFailovers.length > 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {activeFailovers.length > 0 ? `${activeFailovers.length} Shifted` : 'Standby Ready'}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Real-time primary drop detection
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Queue Throttled Partners
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            {wholesaleLinks.filter((w) => w.throttled).length} Capped
          </div>
          <div className="mt-1 text-xs text-slate-400">
            1-click MikroTik Queue Profile control
          </div>
        </div>
      </div>

      {/* Real-Time Selected Partner Rx/Tx Graph & One-Click Queue Throttling */}
      {selectedLink && (
        <div className="noc-card rounded-xl p-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2 font-mono text-xs">
                <Activity className="h-4 w-4 text-cyan-400" />
                <span className="font-bold text-cyan-400">{selectedLink.circuitId}</span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-300">{selectedLink.failoverRole}</span>
                <span className="text-slate-600">·</span>
                <span className="text-emerald-400">{selectedLink.bgpAsn || 'Static'} ({selectedLink.ipBlock})</span>
              </div>
              <h3 className="mt-1 font-display text-base font-bold text-slate-100">
                {selectedLink.partnerName} — Live Rx/Tx Throughput &amp; Queue Controller
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canEdit && (
                <>
                  <div className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#090d16] p-1">
                    <Gauge className="ml-1.5 h-3.5 w-3.5 text-amber-400" />
                    <span className="px-1 text-[10px] font-semibold text-slate-400">Throttle:</span>
                    {[100, 250, 500, 1000].map((cap) => (
                      <button
                        key={cap}
                        type="button"
                        disabled={busyId === selectedLink.id}
                        onClick={() => void handleThrottle(selectedLink, true, cap)}
                        className={`rounded px-2 py-1 font-mono text-[10px] font-bold transition-colors whitespace-nowrap ${
                          selectedLink.throttled && selectedLink.throttleProfileMbps === cap
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        {cap >= 1000 ? '1G' : `${cap}M`}
                      </button>
                    ))}
                    {selectedLink.throttled && (
                      <button
                        type="button"
                        disabled={busyId === selectedLink.id}
                        onClick={() => void handleThrottle(selectedLink, false)}
                        className="rounded bg-emerald-600 px-2 py-1 font-mono text-[10px] font-bold text-white hover:bg-emerald-500 whitespace-nowrap"
                      >
                        Release Cap
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={busyId === selectedLink.id}
                    onClick={() => void handleFailover(selectedLink, !selectedLink.failoverActive)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                      selectedLink.failoverActive
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                        : 'border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                    }`}
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>
                      {selectedLink.failoverActive ? 'Clear Failover' : 'Test Failover Shift'}
                    </span>
                  </button>
                </>
              )}

              {onLocateOnMap && (
                <button
                  type="button"
                  onClick={() => onLocateOnMap(selectedLink.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-cyan-300 hover:border-cyan-500/40 whitespace-nowrap"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  <span>GIS Map</span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="h-56 lg:col-span-8">
              <canvas ref={canvasRef} />
            </div>
            <div className="space-y-3 lg:col-span-4">
              <OpticalMeter
                rxDbm={selectedLink.onuRxDbm}
                txDbm={2.15}
                oltTxDbm={5.2}
                fiberDistanceKm={selectedLink.fiberDistanceKm}
                health={selectedLink.opticalHealth}
              />
              <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-400">Hardware / ONU MAC</span>
                  <span className="font-mono text-slate-200">{selectedLink.assignedOnuMac}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">VLAN / Delivery</span>
                  <span className="font-mono text-cyan-300">
                    V{selectedLink.vlanId} · {selectedLink.deliveryType}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Active Queue Cap</span>
                  <span
                    className={`font-mono font-bold ${
                      selectedLink.throttled ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  >
                    {selectedLink.throttled
                      ? `Throttled (${selectedLink.throttleProfileMbps} Mbps)`
                      : `${selectedLink.committedMbps}M CIR / ${selectedLink.burstMbps}M Burst`}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Partner ISP Uplinks Table + Add Partner Form */}
      <div className="noc-card rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Share2 className="h-4 w-4 text-emerald-400" />
              <h3 className="font-display text-sm font-bold text-slate-100">
                Wholesale &amp; Secondary Partner ISP Links
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Click any partner row to inspect live Rx/Tx graph, ONU optical power, BGP block &amp; queue controls
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showAddForm ? 'Close Form' : 'Add Partner ISP Uplink'}</span>
            </button>
          )}
        </div>

        {showAddForm && canEdit && (
          <form
            onSubmit={handleAddPartner}
            className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-emerald-500/30 bg-[#090f1d] p-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <input
              type="text"
              required
              placeholder="Partner ISP Name (e.g. FastNet Rajshahi)"
              value={partnerName}
              onChange={(e) => setPartnerName(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
            />
            <input
              type="text"
              placeholder="Circuit ID (e.g. WHL-RAJ-ONU-05)"
              value={circuitId}
              onChange={(e) => setCircuitId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
            />
            <select
              value={popId}
              onChange={(e) => setPopId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
            >
              {popStations.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.city || p.name}
                </option>
              ))}
            </select>
            <select
              value={deliveryType}
              onChange={(e) => setDeliveryType(e.target.value as WholesalePartnerLink['deliveryType'])}
              className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
            >
              <option value="ONU GPON/EPON">ONU GPON/EPON</option>
              <option value="Dedicated SFP/VLAN">Dedicated SFP/VLAN</option>
            </select>

            <input
              type="text"
              placeholder="Assigned ONU / SFP MAC"
              value={assignedOnuMac}
              onChange={(e) => setAssignedOnuMac(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
            />
            <input
              type="text"
              placeholder="ONU / SFP Model"
              value={assignedOnuModel}
              onChange={(e) => setAssignedOnuModel(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="0.1"
                placeholder="Rx dBm"
                value={onuRxDbm}
                onChange={(e) => setOnuRxDbm(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
              />
              <input
                type="number"
                step="0.01"
                placeholder="Dist km"
                value={fiberDistanceKm}
                onChange={(e) => setFiberDistanceKm(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
              />
            </div>
            <select
              value={failoverRole}
              onChange={(e) => setFailoverRole(e.target.value as WholesalePartnerLink['failoverRole'])}
              className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
            >
              <option value="Secondary / Backup">Secondary / Backup</option>
              <option value="Primary">Primary</option>
              <option value="Load-Balanced">Load-Balanced</option>
            </select>

            <input
              type="text"
              placeholder="BGP ASN (e.g. AS139880)"
              value={bgpAsn}
              onChange={(e) => setBgpAsn(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
            />
            <input
              type="text"
              required
              placeholder="IP Block (/29 or /30)"
              value={ipBlock}
              onChange={(e) => setIpBlock(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
            />
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="number"
                placeholder="VLAN"
                value={vlanId}
                onChange={(e) => setVlanId(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#090d16] px-2 py-2 font-mono text-xs text-slate-100"
              />
              <input
                type="number"
                placeholder="CIR M"
                value={committedMbps}
                onChange={(e) => setCommittedMbps(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#090d16] px-2 py-2 font-mono text-xs text-slate-100"
              />
              <input
                type="number"
                placeholder="Burst"
                value={burstMbps}
                onChange={(e) => setBurstMbps(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#090d16] px-2 py-2 font-mono text-xs text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
            >
              {saving ? 'Provisioning...' : 'Provision Partner Link'}
            </button>
          </form>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3">Partner ISP &amp; POP</th>
                <th className="py-2.5 px-3">Delivery &amp; ONU</th>
                <th className="py-2.5 px-3">Optical dBm &amp; Fiber</th>
                <th className="py-2.5 px-3">Failover Role</th>
                <th className="py-2.5 px-3">BGP / IP Block</th>
                <th className="py-2.5 px-3">Live Rx / Tx</th>
                <th className="py-2.5 pl-3 text-right">Queue Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {wholesaleLinks.map((whl) => {
                const isSelected = selectedLink?.id === whl.id;
                return (
                  <tr
                    key={whl.id}
                    onClick={() => setSelectedId(whl.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-cyan-500/10' : 'hover:bg-slate-800/30'
                    }`}
                  >
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-100">{whl.partnerName}</span>
                        {whl.failoverActive && (
                          <span className="font-mono text-[10px] font-bold text-rose-400">
                            [FAILOVER ACTIVE]
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400">
                        {whl.circuitId} · {whl.city} · VLAN {whl.vlanId}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="text-slate-200 font-medium">{whl.deliveryType}</div>
                      <div className="font-mono text-[10px] text-slate-500">{whl.assignedOnuMac}</div>
                    </td>
                    <td className="py-3 px-3">
                      <OpticalMeter
                        rxDbm={whl.onuRxDbm}
                        txDbm={2.1}
                        oltTxDbm={5.0}
                        fiberDistanceKm={whl.fiberDistanceKm}
                        health={whl.opticalHealth}
                        compact
                      />
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-200">{whl.failoverRole}</div>
                      <div
                        className={`font-mono text-[10px] font-bold ${
                          whl.primaryLinkStatus === 'Down' ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        Primary: {whl.primaryLinkStatus}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px]">
                      <div className="text-cyan-300">{whl.ipBlock}</div>
                      <div className="text-[10px] text-slate-500">{whl.bgpAsn || 'Static Route'}</div>
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap">
                      <div className="font-bold text-cyan-300">{whl.liveRxMbps.toFixed(1)}M Rx</div>
                      <div className="text-[10px] text-emerald-400">{whl.liveTxMbps.toFixed(1)}M Tx</div>
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Radio className={`h-3.5 w-3.5 ${whl.throttled ? 'text-amber-400' : 'text-emerald-400'}`} />
                        <span
                          className={`font-mono text-[11px] font-bold tabular-nums ${
                            whl.throttled ? 'text-amber-400' : 'text-slate-200'
                          }`}
                        >
                          {whl.throttled
                            ? `CAP ${whl.throttleProfileMbps}M`
                            : `${whl.committedMbps}M / ${whl.burstMbps}M`}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
