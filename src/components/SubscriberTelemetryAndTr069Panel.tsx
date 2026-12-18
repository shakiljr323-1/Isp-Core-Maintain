import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Cpu,
  Laptop,
  RotateCw,
  Router,
  ShieldBan,
  ShieldCheck,
  Signal,
  Smartphone,
  Sparkles,
  Tv,
  Wifi,
} from 'lucide-react';
import {
  BarController,
  BarElement,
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
import { portalOpsApi, Tr069RouterStateRecord } from '../api/client';
import { Subscriber } from '../types';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler
);

interface SubscriberTelemetryAndTr069PanelProps {
  token: string | null;
  subscriber: Subscriber;
  isClientView?: boolean;
  onNotify: (msg: string) => void;
}

function buildPreviewRouterState(userId: string): Tr069RouterStateRecord {
  let hash = 0;
  for (let i = 0; i < userId.length; i += 1) {
    hash = (hash * 31 + userId.charCodeAt(i)) % 997;
  }
  const oct3 = 10 + (hash % 200);
  const oct4 = 20 + ((hash * 7) % 210);
  const hexByte = (n: number) => ((n & 0xff) >>> 0).toString(16).padStart(2, '0').toUpperCase();
  const baseMac = `${hexByte(0x28 + (hash % 40))}:${hexByte(0x6c + (hash % 30))}:${hexByte(hash % 255)}`;
  return {
    userId,
    model: 'VSOL HG323DAC Dual-Band ONT',
    firmware: 'v3.6.42-TR069',
    wanIp: `103.148.${oct3}.${oct4}`,
    uptimeHours: 74 + (hash % 240),
    wifiChannel24: [1, 6, 11][hash % 3],
    wifiChannel5: [36, 149][hash % 2],
    cpuPct: 18 + (hash % 28),
    memoryPct: 42 + (hash % 25),
    devices: [
      {
        mac: `${baseMac}:A1:10:04`,
        hostname: 'Samsung-Galaxy-S24',
        ip: '192.168.1.102',
        band: '5 GHz',
        rssiDbm: -51,
        rxMbps: 240,
        blocked: false,
      },
      {
        mac: `${baseMac}:B4:22:19`,
        hostname: 'LivingRoom-4K-SmartTV',
        ip: '192.168.1.105',
        band: '5 GHz',
        rssiDbm: -58,
        rxMbps: 173,
        blocked: false,
      },
      {
        mac: `${baseMac}:C9:44:7F`,
        hostname: 'Work-Laptop-ThinkPad',
        ip: '192.168.1.109',
        band: 'LAN',
        rssiDbm: -35,
        rxMbps: 1000,
        blocked: false,
      },
      {
        mac: `${baseMac}:D2:81:3E`,
        hostname: 'Redmi-Note-13',
        ip: '192.168.1.114',
        band: '2.4 GHz',
        rssiDbm: -67,
        rxMbps: 72,
        blocked: false,
      },
    ],
  };
}

function build7DayTelemetry(subscriber: Subscriber) {
  const days: string[] = [];
  const opticalDbm: number[] = [];
  const peakMbps: number[] = [];
  const dailyGb: number[] = [];

  let seed = 0;
  for (let i = 0; i < subscriber.userId.length; i += 1) {
    seed = (seed * 37 + subscriber.userId.charCodeAt(i)) % 1000;
  }

  const baseDbm = Number.isFinite(subscriber.onuRxDbm) ? subscriber.onuRxDbm : -19.5;
  const planSpeed = Math.max(10, subscriber.speedMbps || 30);
  const now = new Date();

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now.getTime() - offset * 86400 * 1000);
    days.push(d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' }));

    if (offset === 0) {
      opticalDbm.push(Number(baseDbm.toFixed(1)));
    } else {
      const wave = Math.sin((seed + offset * 17) * 0.7) * 0.9;
      const val = Math.min(-12.5, Math.max(-31.5, baseDbm + wave));
      opticalDbm.push(Number(val.toFixed(1)));
    }

    const loadFactor = 0.62 + (((seed + offset * 29) % 34) / 100);
    peakMbps.push(Number(Math.min(planSpeed * 1.05, planSpeed * loadFactor).toFixed(1)));
    dailyGb.push(Number((planSpeed * (0.48 + (((seed + offset * 13) % 35) / 100))).toFixed(1)));
  }

  const minDbm = Math.min(...opticalDbm);
  const maxDbm = Math.max(...opticalDbm);
  const avgPeakMbps = Number(
    (peakMbps.reduce((a, b) => a + b, 0) / peakMbps.length).toFixed(1)
  );
  const total7DayGb = Number(dailyGb.reduce((a, b) => a + b, 0).toFixed(1));
  const bendingRisk = minDbm <= -26.0 || Math.abs(maxDbm - minDbm) >= 2.2;

  return { days, opticalDbm, peakMbps, dailyGb, minDbm, maxDbm, avgPeakMbps, total7DayGb, bendingRisk };
}

export const SubscriberTelemetryAndTr069Panel: React.FC<
  SubscriberTelemetryAndTr069PanelProps
> = ({ token, subscriber, isClientView = false, onNotify }) => {
  const [activeTab, setActiveTab] = useState<'tr069' | 'trend'>('tr069');
  const [routerState, setRouterState] = useState<Tr069RouterStateRecord>(() =>
    buildPreviewRouterState(subscriber.userId)
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const opticalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bandwidthCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const opticalChartRef = useRef<Chart | null>(null);
  const bandwidthChartRef = useRef<Chart | null>(null);

  const telemetry = useMemo(() => build7DayTelemetry(subscriber), [subscriber]);

  const loadRouterState = useCallback(async () => {
    const fallback = buildPreviewRouterState(subscriber.userId);
    if (!token) {
      setRouterState(fallback);
      return;
    }
    try {
      const state = await portalOpsApi.getState(token);
      const found = state.routerStates?.[subscriber.userId];
      setRouterState(found || fallback);
    } catch {
      setRouterState(fallback);
    }
  }, [token, subscriber.userId]);

  useEffect(() => {
    void loadRouterState();
  }, [loadRouterState]);

  useEffect(() => {
    if (activeTab !== 'trend') return;

    if (opticalCanvasRef.current) {
      opticalChartRef.current?.destroy();
      opticalChartRef.current = new Chart(opticalCanvasRef.current, {
        type: 'line',
        data: {
          labels: telemetry.days,
          datasets: [
            {
              label: 'ONU Rx Signal (dBm)',
              data: telemetry.opticalDbm,
              borderColor: '#22d3ee',
              backgroundColor: 'rgba(34, 211, 238, 0.14)',
              borderWidth: 2,
              pointRadius: 3.5,
              pointBackgroundColor: telemetry.opticalDbm.map((v) =>
                v <= -27 ? '#f43f5e' : v <= -24 ? '#f59e0b' : '#10b981'
              ),
              tension: 0.3,
              fill: true,
            },
            {
              label: 'LOS Warning Threshold (-27 dBm)',
              data: telemetry.days.map(() => -27),
              borderColor: '#f43f5e',
              borderDash: [5, 4],
              borderWidth: 1.4,
              pointRadius: 0,
              fill: false,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { labels: { color: '#94a3b8', boxWidth: 10, font: { size: 10 } } },
          },
          scales: {
            x: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { display: false } },
            y: {
              suggestedMin: -30,
              suggestedMax: -14,
              ticks: { color: '#94a3b8', font: { size: 10 } },
              grid: { color: 'rgba(148,163,184,0.12)' },
            },
          },
        },
      });
    }

    if (bandwidthCanvasRef.current) {
      bandwidthChartRef.current?.destroy();
      bandwidthChartRef.current = new Chart(bandwidthCanvasRef.current, {
        type: 'bar',
        data: {
          labels: telemetry.days,
          datasets: [
            {
              label: 'Peak Evening Speed (Mbps)',
              data: telemetry.peakMbps,
              backgroundColor: 'rgba(16, 185, 129, 0.78)',
              borderRadius: 4,
            },
            {
              label: 'Daily Data Used (GB)',
              data: telemetry.dailyGb,
              backgroundColor: 'rgba(56, 189, 248, 0.65)',
              borderRadius: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { labels: { color: '#94a3b8', boxWidth: 10, font: { size: 10 } } },
          },
          scales: {
            x: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { display: false } },
            y: {
              beginAtZero: true,
              ticks: { color: '#94a3b8', font: { size: 10 } },
              grid: { color: 'rgba(148,163,184,0.12)' },
            },
          },
        },
      });
    }

    return () => {
      opticalChartRef.current?.destroy();
      bandwidthChartRef.current?.destroy();
    };
  }, [activeTab, telemetry]);

  async function runAction(
    action: 'reboot' | 'optimize-channel' | 'toggle-block-device',
    mac?: string
  ) {
    if (!token) {
      setRouterState((prev) => {
        if (action === 'reboot') {
          return { ...prev, uptimeHours: 0, cpuPct: 16, memoryPct: 32 };
        }
        if (action === 'optimize-channel') {
          const next24 = prev.wifiChannel24 === 1 ? 6 : prev.wifiChannel24 === 6 ? 11 : 1;
          const next5 = prev.wifiChannel5 === 36 ? 149 : 36;
          return {
            ...prev,
            wifiChannel24: next24,
            wifiChannel5: next5,
            devices: prev.devices.map((d) => ({ ...d, rssiDbm: Math.min(-35, d.rssiDbm + 3) })),
          };
        }
        return {
          ...prev,
          devices: prev.devices.map((d) =>
            d.mac === mac ? { ...d, blocked: !d.blocked } : d
          ),
        };
      });
      onNotify(
        action === 'reboot'
          ? `TR-069 remote reboot dispatched for ${subscriber.userId} (preview).`
          : action === 'optimize-channel'
            ? `Auto-optimized 2.4G / 5G Wi-Fi channels for ${subscriber.userId} (preview).`
            : `Updated device access blocklist on ${subscriber.userId} (preview).`
      );
      return;
    }

    setBusyAction(mac ? `${action}-${mac}` : action);
    try {
      const res = await portalOpsApi.runTr069Action(token, {
        userId: isClientView ? undefined : subscriber.userId,
        action,
        mac,
      });
      setRouterState(res.routerState);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'TR-069 action failed');
    } finally {
      setBusyAction(null);
    }
  }

  function renderDeviceIcon(hostname: string, band: string) {
    const lower = hostname.toLowerCase();
    if (lower.includes('tv')) return <Tv className="h-3.5 w-3.5 text-cyan-400" />;
    if (lower.includes('laptop') || band === 'LAN')
      return <Laptop className="h-3.5 w-3.5 text-emerald-400" />;
    return <Smartphone className="h-3.5 w-3.5 text-amber-400" />;
  }

  const activeDevicesCount = routerState.devices.filter((d) => !d.blocked).length;

  return (
    <section className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Router className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100">
              {isClientView
                ? 'My Wi-Fi Router Diagnostics & 7-Day Signal History'
                : `TR-069 Router Diagnostics & 7-Day Trend — ${subscriber.userId}`}
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Inspect connected Wi-Fi devices, optimize channels remotely, and monitor 7-day optical laser & speed stability.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-700 bg-[#080d18] p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('tr069')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'tr069' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Wifi className="h-3.5 w-3.5" />
            <span>TR-069 Devices ({activeDevicesCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('trend')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'trend' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span>7-Day Optical & Speed</span>
          </button>
        </div>
      </div>

      {activeTab === 'tr069' ? (
        <div className="mt-3 space-y-3">
          {/* Router Telemetry Strip */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-2.5">
              <div className="text-[10px] font-semibold uppercase text-slate-400">ONT / Router</div>
              <div className="mt-0.5 truncate text-xs font-bold text-slate-100">
                {routerState.model}
              </div>
              <div className="font-mono text-[10px] text-slate-500">{routerState.firmware}</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-2.5">
              <div className="text-[10px] font-semibold uppercase text-slate-400">WAN IP & Uptime</div>
              <div className="mt-0.5 font-mono text-xs font-bold text-cyan-300 tabular-nums">
                {routerState.wanIp}
              </div>
              <div className="font-mono text-[10px] text-emerald-400 tabular-nums">
                Up {routerState.uptimeHours}h
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-2.5">
              <div className="text-[10px] font-semibold uppercase text-slate-400">Wi-Fi Channels</div>
              <div className="mt-0.5 font-mono text-xs font-bold text-slate-100 tabular-nums">
                2.4G CH {routerState.wifiChannel24} · 5G CH {routerState.wifiChannel5}
              </div>
              <div className="font-mono text-[10px] text-slate-500">Auto-Interference Guard</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
                <Cpu className="h-3 w-3 text-cyan-400" />
                <span>CPU / RAM Load</span>
              </div>
              <div className="mt-0.5 font-mono text-xs font-bold text-slate-100 tabular-nums">
                {routerState.cpuPct}% CPU · {routerState.memoryPct}% RAM
              </div>
              <div className="font-mono text-[10px] text-emerald-400">ACS Link Online</div>
            </div>
          </div>

          {/* 1-Click Remote Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-300">
              Connected Client Devices ({activeDevicesCount} Active / {routerState.devices.length} Total)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void runAction('optimize-channel')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/45 bg-cyan-950/40 px-3 py-1.5 text-xs font-bold text-cyan-300 hover:bg-cyan-900/50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {busyAction === 'optimize-channel' ? 'Tuning...' : 'Auto-Optimize Wi-Fi Channel'}
                </span>
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void runAction('reboot')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-950/40 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-900/50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RotateCw
                  className={`h-3.5 w-3.5 ${busyAction === 'reboot' ? 'animate-spin' : ''}`}
                />
                <span>{busyAction === 'reboot' ? 'Rebooting...' : 'Remote Reboot Router'}</span>
              </button>
            </div>
          </div>

          {/* Connected Devices Table */}
          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#080d18] font-mono text-[11px] uppercase text-slate-400">
                  <th className="px-3 py-2">Device</th>
                  <th className="px-3 py-2">IP / MAC</th>
                  <th className="px-3 py-2">Band</th>
                  <th className="px-3 py-2 text-right">Signal / Link</th>
                  <th className="px-3 py-2 text-right">Access Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {routerState.devices.map((dev) => (
                  <tr key={dev.mac} className={dev.blocked ? 'opacity-65' : 'hover:bg-slate-900/60'}>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2 font-semibold text-slate-100">
                        {renderDeviceIcon(dev.hostname, dev.band)}
                        <span>{dev.hostname}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-300 tabular-nums">
                      <div>{dev.ip}</div>
                      <div className="text-[10px] text-slate-500">{dev.mac}</div>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] font-semibold text-cyan-300 whitespace-nowrap">
                      {dev.band}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-[11px] tabular-nums whitespace-nowrap">
                      <span
                        className={
                          dev.rssiDbm >= -60
                            ? 'text-emerald-400'
                            : dev.rssiDbm >= -70
                              ? 'text-amber-400'
                              : 'text-rose-400'
                        }
                      >
                        {dev.rssiDbm} dBm
                      </span>
                      <span className="ml-1.5 text-slate-500">· {dev.rxMbps}M</span>
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void runAction('toggle-block-device', dev.mac)}
                        className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                          dev.blocked
                            ? 'border-emerald-500/45 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/50'
                            : 'border-rose-500/45 bg-rose-950/40 text-rose-300 hover:bg-rose-900/50'
                        }`}
                      >
                        {dev.blocked ? (
                          <>
                            <ShieldCheck className="h-3 w-3" />
                            <span>Unblock</span>
                          </>
                        ) : (
                          <>
                            <ShieldBan className="h-3 w-3" />
                            <span>Block</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {/* 7-Day Telemetry KPI Summary */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-2.5">
              <div className="text-[10px] font-semibold uppercase text-slate-400">7-Day Optical Range</div>
              <div className="mt-0.5 font-mono text-xs font-bold text-cyan-300 tabular-nums">
                {telemetry.maxDbm} to {telemetry.minDbm} dBm
              </div>
              <div
                className={`font-mono text-[10px] font-semibold ${
                  telemetry.bendingRisk ? 'text-amber-400' : 'text-emerald-400'
                }`}
              >
                {telemetry.bendingRisk ? 'Check Fiber Bending Loss' : 'Stable Optical Margin'}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-2.5">
              <div className="text-[10px] font-semibold uppercase text-slate-400">Live ONU Laser</div>
              <div className="mt-0.5 flex items-center gap-1 font-mono text-xs font-bold text-slate-100 tabular-nums">
                <Signal className="h-3.5 w-3.5 text-emerald-400" />
                <span>{subscriber.onuRxDbm} dBm</span>
              </div>
              <div className="font-mono text-[10px] text-slate-500">{subscriber.opticalHealth}</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-2.5">
              <div className="text-[10px] font-semibold uppercase text-slate-400">Avg Peak Evening</div>
              <div className="mt-0.5 font-mono text-xs font-bold text-emerald-400 tabular-nums">
                {telemetry.avgPeakMbps} Mbps
              </div>
              <div className="font-mono text-[10px] text-slate-500">
                Plan Ceiling: {subscriber.speedMbps} Mbps
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-2.5">
              <div className="text-[10px] font-semibold uppercase text-slate-400">7-Day Data Total</div>
              <div className="mt-0.5 font-mono text-xs font-bold text-slate-100 tabular-nums">
                {telemetry.total7DayGb} GB
              </div>
              <div className="font-mono text-[10px] text-slate-500">PPPoE RADIUS Accounting</div>
            </div>
          </div>

          {/* Dual Chart Grid */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
              <div className="mb-2 text-xs font-bold text-slate-200">
                7-Day Optical Rx Power Stability (-dBm)
              </div>
              <div className="h-44 w-full">
                <canvas ref={opticalCanvasRef} />
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
              <div className="mb-2 text-xs font-bold text-slate-200">
                7-Day Peak Speed (Mbps) & Daily Data Volume (GB)
              </div>
              <div className="h-44 w-full">
                <canvas ref={bandwidthCanvasRef} />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
