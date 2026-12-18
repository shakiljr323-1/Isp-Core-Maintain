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
  ArrowUpDown,
  Copy,
  Cpu,
  Globe,
  Power,
  Radar,
  Router as RouterIcon,
  Save,
  Search,
  ShieldCheck,
  UserPlus,
  Wifi,
  X,
} from 'lucide-react';
import { specializedOpsApi } from '../api/client';
import { ConnectionType, MikrotikRouter, PackagePlan, Subscriber } from '../types';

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

interface PppoeManagerProps {
  routers: MikrotikRouter[];
  subscribers: Subscriber[];
  packages: PackagePlan[];
  token?: string;
  canCreateUser?: boolean;
  canToggleStatus?: boolean;
  onCreateUser: () => void;
  onEditUser: (sub: Subscriber) => void;
  onToggleStatus: (sub: Subscriber) => Promise<void> | void;
  onChangePackage: (sub: Subscriber, pkg: PackagePlan) => Promise<void> | void;
  onSyncRouter: (routerId: string) => Promise<void> | void;
  onOpenTr069?: (sub: Subscriber) => void;
  onNotify?: (msg: string) => void;
  onRefresh?: () => void;
}

export const PppoeManager: React.FC<PppoeManagerProps> = ({
  routers,
  subscribers,
  packages,
  token = '',
  canCreateUser = true,
  canToggleStatus = true,
  onCreateUser,
  onEditUser,
  onToggleStatus,
  onChangePackage,
  onSyncRouter,
  onOpenTr069,
  onNotify,
  onRefresh,
}) => {
  const [typeFilter, setTypeFilter] = useState<'All' | ConnectionType>('All');
  const [search, setSearch] = useState('');
  const [scanningVlan, setScanningVlan] = useState(false);
  const [lastScanAt, setLastScanAt] = useState<string>('Synced 12s ago');
  const [torchSub, setTorchSub] = useState<Subscriber | null>(null);
  const [pkgPickerSub, setPkgPickerSub] = useState<Subscriber | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // 1-Click Real IP (1:1 NAT) & VIP Postpaid modal state
  const [realIpSub, setRealIpSub] = useState<Subscriber | null>(null);
  const [realPublicIpInput, setRealPublicIpInput] = useState('');
  const [natEnabledInput, setNatEnabledInput] = useState(true);
  const [vipPostpaidInput, setVipPostpaidInput] = useState(false);
  const [vipNotesInput, setVipNotesInput] = useState('');
  const [generatedNatScript, setGeneratedNatScript] = useState('');
  const [savingRealIp, setSavingRealIp] = useState(false);
  const [realIpError, setRealIpError] = useState('');

  const torchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const torchChartRef = useRef<Chart<'line'> | null>(null);
  const [torchSpeed, setTorchSpeed] = useState({ rx: 0, tx: 0 });

  const filtered = useMemo(() => {
    return subscribers.filter((s) => {
      if (typeFilter !== 'All' && s.connectionType !== typeFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        s.userId.toLowerCase().includes(q) ||
        s.fullName.toLowerCase().includes(q) ||
        s.pppoeUsername.toLowerCase().includes(q) ||
        s.liveIp.toLowerCase().includes(q) ||
        s.onuMac.toLowerCase().includes(q)
      );
    });
  }, [subscribers, typeFilter, search]);

  // Unique VLANs detected across MikroTik + OLT bindings
  const vlanSummary = useMemo(() => {
    const map = new Map<number, { vlanId: number; count: number; sampleMac: string }>();
    subscribers.forEach((s) => {
      const existing = map.get(s.vlanId);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(s.vlanId, { vlanId: s.vlanId, count: 1, sampleMac: s.onuMac });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.vlanId - b.vlanId);
  }, [subscribers]);

  // Live Torch Chart.js modal animation
  useEffect(() => {
    if (!torchSub) return;
    const canvas = torchCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (torchChartRef.current) {
      torchChartRef.current.destroy();
      torchChartRef.current = null;
    }

    const baseRx = torchSub.currentRxMbps || torchSub.speedMbps * 0.6;
    const baseTx = torchSub.currentTxMbps || torchSub.speedMbps * 0.2;
    const labels: string[] = [];
    const rxArr: number[] = [];
    const txArr: number[] = [];
    const now = Date.now();
    for (let i = 15; i >= 0; i--) {
      labels.push(new Date(now - i * 1000).toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' }));
      rxArr.push(Number((baseRx * (0.85 + Math.random() * 0.25)).toFixed(1)));
      txArr.push(Number((baseTx * (0.85 + Math.random() * 0.25)).toFixed(1)));
    }

    torchChartRef.current = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Torch Rx (Mbps)',
            data: rxArr,
            borderColor: '#22d3ee',
            backgroundColor: 'rgba(34, 211, 238, 0.16)',
            fill: true,
            tension: 0.35,
            pointRadius: 0,
            borderWidth: 2,
          },
          {
            label: 'Torch Tx (Mbps)',
            data: txArr,
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.14)',
            fill: true,
            tension: 0.35,
            pointRadius: 0,
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 150 },
        plugins: {
          legend: { labels: { color: '#94a3b8', font: { size: 11, family: 'JetBrains Mono' } } },
        },
        scales: {
          x: {
            grid: { color: 'rgba(30,41,59,0.5)' },
            ticks: { color: '#64748b', maxTicksLimit: 5, font: { size: 10, family: 'JetBrains Mono' } },
          },
          y: {
            beginAtZero: true,
            max: Math.max(20, Math.ceil(torchSub.speedMbps * 1.15)),
            grid: { color: 'rgba(30,41,59,0.5)' },
            ticks: { color: '#94a3b8', font: { size: 10, family: 'JetBrains Mono' } },
          },
        },
      },
    });

    setTorchSpeed({ rx: rxArr[rxArr.length - 1], tx: txArr[txArr.length - 1] });

    const interval = setInterval(() => {
      const chart = torchChartRef.current;
      if (!chart) return;
      const nextRx = Math.min(torchSub.speedMbps, Number((baseRx * (0.8 + Math.random() * 0.38)).toFixed(1)));
      const nextTx = Math.min(torchSub.speedMbps, Number((baseTx * (0.8 + Math.random() * 0.35)).toFixed(1)));
      chart.data.labels?.push(
        new Date().toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' })
      );
      if ((chart.data.labels?.length || 0) > 18) chart.data.labels?.shift();
      chart.data.datasets[0].data.push(nextRx);
      if (chart.data.datasets[0].data.length > 18) chart.data.datasets[0].data.shift();
      chart.data.datasets[1].data.push(nextTx);
      if (chart.data.datasets[1].data.length > 18) chart.data.datasets[1].data.shift();
      chart.update('none');
      setTorchSpeed({ rx: nextRx, tx: nextTx });
    }, 1000);

    return () => {
      clearInterval(interval);
      if (torchChartRef.current) {
        torchChartRef.current.destroy();
        torchChartRef.current = null;
      }
    };
  }, [torchSub]);

  async function handleVlanScan() {
    setScanningVlan(true);
    try {
      if (routers[0]) await onSyncRouter(routers[0].id);
      setLastScanAt(`Auto-mapped ${subscribers.length} MAC/VLAN bindings just now`);
    } finally {
      setScanningVlan(false);
    }
  }

  function buildClientPreviewNatScript(sub: Subscriber, pubIp: string, enabled: boolean): string {
    const cleanIp = pubIp.trim();
    if (!enabled || !cleanIp) {
      return `# Remove 1:1 Real IP NAT for ${sub.userId}\n/ip firewall nat remove [find comment~"REALIP:${sub.userId}"]`;
    }
    const localIp = sub.liveIp || '100.64.10.25';
    const tag = `REALIP:${sub.userId}`;
    return [
      `# Idempotent MikroTik 1:1 Real IP NAT (${sub.userId} / ${sub.pppoeUsername})`,
      `/ip firewall nat remove [find comment="${tag}-DST"]`,
      `/ip firewall nat remove [find comment="${tag}-SRC"]`,
      `/ip firewall nat add chain=dstnat dst-address=${cleanIp} action=netmap to-addresses=${localIp} comment="${tag}-DST" place-before=0`,
      `/ip firewall nat add chain=srcnat src-address=${localIp} action=netmap to-addresses=${cleanIp} comment="${tag}-SRC" place-before=0`,
    ].join('\n');
  }

  function openRealIpModal(sub: Subscriber) {
    const initialIp = sub.realPublicIp || sub.staticIp || '';
    const initialNat = Boolean(sub.nat1to1Enabled || initialIp);
    setRealIpSub(sub);
    setRealPublicIpInput(initialIp);
    setNatEnabledInput(initialNat);
    setVipPostpaidInput(Boolean(sub.vipPostpaid));
    setVipNotesInput(sub.vipNotes || '');
    setRealIpError('');
    setGeneratedNatScript(buildClientPreviewNatScript(sub, initialIp, initialNat));
  }

  async function handleSaveRealIpVip(e: React.FormEvent) {
    e.preventDefault();
    if (!realIpSub) return;
    setRealIpError('');
    const ipTrim = realPublicIpInput.trim();
    if (natEnabledInput && ipTrim && !/^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(ipTrim)) {
      setRealIpError('Enter a valid IPv4 Public / Static IP (e.g. 103.145.121.45).');
      return;
    }
    if (!token) {
      setGeneratedNatScript(buildClientPreviewNatScript(realIpSub, ipTrim, natEnabledInput));
      onNotify?.(`Preview updated for ${realIpSub.userId} — sign in to persist Real IP & VIP settings.`);
      return;
    }
    setSavingRealIp(true);
    try {
      const res = await specializedOpsApi.updateRealIpVip(token, realIpSub.id, {
        realPublicIp: ipTrim,
        nat1to1Enabled: natEnabledInput && Boolean(ipTrim),
        vipPostpaid: vipPostpaidInput,
        vipNotes: vipNotesInput.trim(),
      });
      setGeneratedNatScript(res.natScript || buildClientPreviewNatScript(res.subscriber, ipTrim, natEnabledInput));
      setRealIpSub(res.subscriber);
      onNotify?.(res.message);
      onRefresh?.();
    } catch (err) {
      setRealIpError(err instanceof Error ? err.message : 'Failed to update Real IP / VIP settings');
    } finally {
      setSavingRealIp(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Connected VLAN & MAC Auto-Mapping Detector */}
      <div className="noc-card rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Radar className="h-4 w-4 text-cyan-400" />
              <h3 className="font-display text-sm font-bold text-slate-100">
                MikroTik VLAN & ONU MAC Auto-Mapping Detector
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Correlates RouterOS ARP/PPPoE active sessions with OLT PON MAC tables · {lastScanAt}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleVlanScan}
              disabled={scanningVlan}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
            >
              <Radar className={`h-3.5 w-3.5 ${scanningVlan ? 'animate-spin' : ''}`} />
              <span>{scanningVlan ? 'Scanning VLANs...' : 'Scan VLAN / MAC'}</span>
            </button>
            {canCreateUser && (
              <button
                type="button"
                onClick={onCreateUser}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Create PPPoE User</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {vlanSummary.map((v) => (
            <div key={v.vlanId} className="rounded-lg border border-slate-800 bg-[#090f1d] p-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-cyan-300">VLAN {v.vlanId}</span>
                <span className="font-mono text-[11px] text-emerald-400 tabular-nums">{v.count} ONUs</span>
              </div>
              <div className="mt-1 truncate font-mono text-[10px] text-slate-500">
                MAC {v.sampleMac}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* PPPoE / Static / Corporate User List — Row & Column Matrix Grid */}
      <div className="glass-sheet-frame overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-4 py-3">
          <div className="neu-obsidian-well flex flex-wrap items-center gap-1 rounded-lg p-0.5">
            {(['All', 'PPPoE', 'Static', 'Corporate', 'Home'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded-md px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                  typeFilter === t
                    ? 'bg-cyan-500/25 text-cyan-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <label
              htmlFor="pppoe-user-search"
              className="text-xs font-semibold text-slate-300 whitespace-nowrap"
            >
              Search:
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
              <input
                id="pppoe-user-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="User ID, PPPoE, IP, MAC..."
                className="w-60 rounded-md border border-slate-700 bg-[#090d16] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="max-h-[620px] overflow-auto">
          <table className="glass-sheet-table min-w-[1160px] text-left">
            <thead className="sticky top-0 z-20">
              <tr>
                <th className="w-11 text-center">SN</th>
                <th className="whitespace-nowrap">User ID</th>
                <th className="whitespace-nowrap">Customer Name</th>
                <th className="whitespace-nowrap">PPPoE Username</th>
                <th className="whitespace-nowrap text-center">Status</th>
                <th className="whitespace-nowrap">Uptime</th>
                <th className="whitespace-nowrap">IP / VLAN / MAC</th>
                <th className="whitespace-nowrap">Package Plan</th>
                <th className="whitespace-nowrap text-right">Live Speed (↓ / ↑)</th>
                <th className="whitespace-nowrap text-center">MikroTik Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((sub, idx) => {
                const isOnline = sub.status !== 'Suspended' && sub.opticalHealth !== 'LOS / Critical';
                return (
                  <tr key={sub.id} className="glass-sheet-row">
                    <td className="text-center font-mono text-[11px] tabular-nums text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="whitespace-nowrap font-mono font-semibold text-sky-300">
                      <button
                        type="button"
                        onClick={() => onEditUser(sub)}
                        className="underline decoration-sky-400/65 underline-offset-2 hover:text-cyan-200 cursor-pointer"
                      >
                        {sub.userId}
                      </button>
                    </td>
                    <td className="whitespace-nowrap">
                      <span className="font-semibold text-slate-100">{sub.fullName}</span>
                      {sub.vipPostpaid && (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 font-mono text-[10px] font-bold text-amber-300">
                          <ShieldCheck className="h-3 w-3 text-amber-400" />
                          <span>VIP</span>
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap font-mono text-cyan-300">
                      {sub.pppoeUsername}
                    </td>
                    <td className="whitespace-nowrap text-center font-semibold">
                      <span
                        className={
                          sub.status === 'Suspended'
                            ? 'text-rose-400'
                            : isOnline
                              ? 'text-emerald-400'
                              : 'text-amber-400'
                        }
                      >
                        {sub.status === 'Suspended' ? 'Disabled' : isOnline ? 'Online' : 'LOS / Offline'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap font-mono text-[11px] text-slate-300">
                      {sub.uptime}
                    </td>
                    <td className="whitespace-nowrap font-mono text-[11.5px]">
                      <div className="text-slate-200">{sub.realPublicIp || sub.staticIp || sub.liveIp}</div>
                      {sub.realPublicIp && sub.nat1to1Enabled && (
                        <div className="text-[10px] font-semibold text-emerald-400">
                          1:1 NAT → {sub.liveIp}
                        </div>
                      )}
                      <div className="text-[10.5px] text-slate-400">
                        VLAN {sub.vlanId} · {sub.onuMac}
                      </div>
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="font-semibold text-slate-100">{sub.packageName}</div>
                      <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {sub.speedMbps} Mbps · ৳{sub.monthlyFee}/mo
                      </div>
                    </td>
                    <td className="whitespace-nowrap text-right font-mono tabular-nums">
                      <div className="font-bold text-cyan-300">↓ {sub.currentRxMbps.toFixed(1)} Mbps</div>
                      <div className="text-[11px] text-emerald-400">↑ {sub.currentTxMbps.toFixed(1)} Mbps</div>
                    </td>
                    <td className="whitespace-nowrap text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setTorchSub(sub)}
                          className="inline-flex items-center gap-1 rounded border border-cyan-500/35 bg-cyan-500/12 px-2 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/22 whitespace-nowrap"
                        >
                          <Activity className="h-3 w-3" />
                          <span>Torch</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openRealIpModal(sub)}
                          title="1-Click Real IP (1:1 NAT) & VIP Postpaid Protection"
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
                            sub.vipPostpaid || sub.realPublicIp
                              ? 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                              : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-500/40'
                          }`}
                        >
                          <Globe className="h-3 w-3" />
                          <span>Real IP</span>
                        </button>
                        {onOpenTr069 && (
                          <button
                            type="button"
                            onClick={() => onOpenTr069(sub)}
                            title="1-Click Wi-Fi & PPPoE Password Changer (TR-069 ACS)"
                            className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/12 px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/22 whitespace-nowrap"
                          >
                            <Wifi className="h-3 w-3" />
                            <span>Wi-Fi</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPkgPickerSub(sub)}
                          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/40"
                        >
                          <ArrowUpDown className="h-3 w-3" />
                          <span>Plan</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditUser(sub)}
                          className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:text-white"
                        >
                          Edit
                        </button>
                        {canToggleStatus && (
                          <button
                            type="button"
                            disabled={togglingId === sub.id}
                            onClick={async () => {
                              setTogglingId(sub.id);
                              try {
                                await onToggleStatus(sub);
                              } finally {
                                setTogglingId(null);
                              }
                            }}
                            title={sub.status === 'Suspended' ? 'Enable on MikroTik' : 'Auto-Disconnect / Disable'}
                            className={`rounded border px-2 py-1 text-[11px] font-semibold ${
                              sub.status === 'Suspended'
                                ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                                : 'border-rose-500/40 bg-rose-500/12 text-rose-300'
                            }`}
                          >
                            <Power className="h-3 w-3" />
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

      {/* Live MikroTik Torch Modal */}
      {torchSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="noc-card w-full max-w-xl rounded-xl p-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <RouterIcon className="h-4 w-4 text-cyan-400" />
                <div>
                  <h4 className="text-sm font-bold text-slate-100">
                    MikroTik Live Torch — {torchSub.pppoeUsername}
                  </h4>
                  <div className="font-mono text-[11px] text-slate-400">
                    {torchSub.userId} · IP {torchSub.liveIp} · VLAN {torchSub.vlanId} · Queue {torchSub.speedMbps} Mbps
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTorchSub(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3">
                <div className="text-[11px] text-slate-400">Instant Rx Rate</div>
                <div className="font-mono text-xl font-bold text-cyan-300 tabular-nums">
                  {torchSpeed.rx.toFixed(1)} Mbps
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3">
                <div className="text-[11px] text-slate-400">Instant Tx Rate</div>
                <div className="font-mono text-xl font-bold text-emerald-400 tabular-nums">
                  {torchSpeed.tx.toFixed(1)} Mbps
                </div>
              </div>
            </div>

            <div className="mt-4 h-56 w-full">
              <canvas ref={torchCanvasRef} />
            </div>
          </div>
        </div>
      )}

      {/* Quick Change Package Modal */}
      {pkgPickerSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="noc-card w-full max-w-md rounded-xl p-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-cyan-400" />
                <h4 className="text-sm font-bold text-slate-100">
                  Change Package — {pkgPickerSub.userId} ({pkgPickerSub.fullName})
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setPkgPickerSub(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2">
              {packages.map((pkg) => (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={async () => {
                    await onChangePackage(pkgPickerSub, pkg);
                    setPkgPickerSub(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-xs transition-colors ${
                    pkgPickerSub.speedMbps === pkg.speedMbps
                      ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-[#090f1d] text-slate-200 hover:border-cyan-500/40'
                  }`}
                >
                  <div>
                    <div className="font-semibold">{pkg.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {pkg.connectionType} · Ratio {pkg.contentionRatio}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="font-bold text-cyan-300">{pkg.speedMbps} Mbps</div>
                    <div className="text-slate-400">৳{pkg.monthlyFee}/mo</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* 1-Click Real IP (1:1 NAT) & VIP Postpaid Modal */}
      {realIpSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="noc-card max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <Globe className="h-5 w-5 text-amber-400" />
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-100">
                    1-Click Real IP (1:1 NAT) &amp; VIP Postpaid Protection
                  </h4>
                  <div className="font-mono text-[11px] text-slate-400">
                    {realIpSub.userId} · {realIpSub.fullName} · PPPoE {realIpSub.pppoeUsername} · Local {realIpSub.liveIp}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRealIpSub(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRealIpVip} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-300">
                    Public / Static Real IP (IPv4)
                  </label>
                  <input
                    type="text"
                    value={realPublicIpInput}
                    onChange={(e) => {
                      setRealPublicIpInput(e.target.value);
                      setGeneratedNatScript(
                        buildClientPreviewNatScript(realIpSub, e.target.value, natEnabledInput)
                      );
                    }}
                    placeholder="e.g. 103.145.121.45"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div className="flex flex-col justify-end">
                  <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#090f1d] px-3.5 py-2 text-xs text-slate-200 cursor-pointer">
                    <span>Enable MikroTik 1:1 NAT</span>
                    <input
                      type="checkbox"
                      checked={natEnabledInput}
                      onChange={(e) => {
                        setNatEnabledInput(e.target.checked);
                        setGeneratedNatScript(
                          buildClientPreviewNatScript(realIpSub, realPublicIpInput, e.target.checked)
                        );
                      }}
                      className="h-4 w-4 accent-cyan-500"
                    />
                  </label>
                </div>
              </div>

              <div className="rounded-lg border border-amber-500/30 bg-amber-950/15 p-4 space-y-3">
                <label className="flex items-center justify-between text-xs font-bold text-amber-200 cursor-pointer">
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-amber-400" />
                    <span>VIP Postpaid Protection (Exempt from Auto-Disconnect on Expiry)</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={vipPostpaidInput}
                    onChange={(e) => setVipPostpaidInput(e.target.checked)}
                    className="h-4 w-4 accent-amber-500"
                  />
                </label>
                <input
                  type="text"
                  value={vipNotesInput}
                  onChange={(e) => setVipNotesInput(e.target.value)}
                  placeholder="Corporate SLA note (e.g. Bank Branch / Hospital Dedicated Postpaid)"
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                />
              </div>

              {/* Generated Idempotent MikroTik 1:1 NAT Script */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
                    Auto-Generated MikroTik 1:1 NAT Rules
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(generatedNatScript);
                      onNotify?.('Copied MikroTik 1:1 NAT rules to clipboard.');
                    }}
                    className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20"
                  >
                    <Copy className="h-3 w-3" />
                    <span>Copy NAT Script</span>
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-[#060a13] p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
                  {generatedNatScript}
                </pre>
              </div>

              {realIpError && <p className="text-xs font-medium text-rose-400">{realIpError}</p>}

              <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
                <button
                  type="button"
                  onClick={() => setRealIpSub(null)}
                  className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={savingRealIp}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500 whitespace-nowrap"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{savingRealIp ? 'Applying...' : 'Save Real IP & VIP Policy'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
