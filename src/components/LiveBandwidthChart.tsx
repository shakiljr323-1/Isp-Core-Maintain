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
import { Activity, ArrowDown, ArrowUp, Layers, Pause, Play } from 'lucide-react';
import { Subscriber } from '../types';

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

type InterfaceId = 'ether1-WAN' | 'sfp-plus1-OLT' | 'PPPoE-Pool';
type ChartViewMode = 'traffic-split' | 'aggregate';
type TrafficCategoryKey = 'iig' | 'ggc' | 'fna' | 'cdn' | 'bdix';

interface LiveBandwidthChartProps {
  subscribers: Subscriber[];
}

const INTERFACE_CONFIG: Record<
  InterfaceId,
  { label: string; desc: string; rxMultiplier: number; txMultiplier: number; capacityMbps: number }
> = {
  'ether1-WAN': {
    label: 'ether1-WAN',
    desc: 'IIG + GGC + FNA + CDN + BDIX Upstream Trunk (10G)',
    rxMultiplier: 1.42,
    txMultiplier: 0.44,
    capacityMbps: 2500,
  },
  'sfp-plus1-OLT': {
    label: 'sfp-plus1-OLT',
    desc: 'OLT GPON/EPON Distribution Ring',
    rxMultiplier: 1.15,
    txMultiplier: 0.36,
    capacityMbps: 1500,
  },
  'PPPoE-Pool': {
    label: 'PPPoE-Pool',
    desc: 'Active PPPoE & Corporate Queues',
    rxMultiplier: 1.0,
    txMultiplier: 0.32,
    capacityMbps: 1000,
  },
};

const TRAFFIC_SPLIT_META: Array<{
  key: TrafficCategoryKey;
  label: string;
  short: string;
  desc: string;
  color: string;
  fill: string;
  textCls: string;
  baseShare: number;
}> = [
  {
    key: 'iig',
    label: 'IIG Transit',
    short: 'IIG',
    desc: 'International Internet Gateway',
    color: '#38bdf8',
    fill: 'rgba(56, 189, 248, 0.14)',
    textCls: 'text-sky-400',
    baseShare: 0.24,
  },
  {
    key: 'ggc',
    label: 'Google (GGC)',
    short: 'GGC',
    desc: 'YouTube & Google Global Cache',
    color: '#f59e0b',
    fill: 'rgba(245, 158, 11, 0.12)',
    textCls: 'text-amber-400',
    baseShare: 0.29,
  },
  {
    key: 'fna',
    label: 'Facebook (FNA)',
    short: 'FNA',
    desc: 'Meta / FB / WhatsApp Edge',
    color: '#6366f1',
    fill: 'rgba(99, 102, 241, 0.12)',
    textCls: 'text-indigo-400',
    baseShare: 0.22,
  },
  {
    key: 'cdn',
    label: 'CDN Cache',
    short: 'CDN',
    desc: 'Cloudflare · Akamai · Netflix',
    color: '#a855f7',
    fill: 'rgba(168, 85, 247, 0.12)',
    textCls: 'text-purple-400',
    baseShare: 0.14,
  },
  {
    key: 'bdix',
    label: 'BDIX Local',
    short: 'BDIX',
    desc: 'Local Exchange & FTP/Gaming',
    color: '#10b981',
    fill: 'rgba(16, 185, 129, 0.14)',
    textCls: 'text-emerald-400',
    baseShare: 0.11,
  },
];

function computeSplitSample(totalRx: number, phase: number): Record<TrafficCategoryKey, number> {
  const weights: Record<TrafficCategoryKey, number> = {
    iig: 0.24 + Math.sin(phase * 0.6) * 0.02 + (Math.random() - 0.5) * 0.02,
    ggc: 0.29 + Math.cos(phase * 0.5) * 0.025 + (Math.random() - 0.5) * 0.025,
    fna: 0.22 + Math.sin(phase * 0.75 + 1.2) * 0.02 + (Math.random() - 0.5) * 0.02,
    cdn: 0.14 + Math.cos(phase * 0.4 + 2.1) * 0.015 + (Math.random() - 0.5) * 0.015,
    bdix: 0.11 + Math.sin(phase * 0.9 + 0.5) * 0.015 + (Math.random() - 0.5) * 0.015,
  };
  const sumW = weights.iig + weights.ggc + weights.fna + weights.cdn + weights.bdix;
  return {
    iig: Number(((totalRx * weights.iig) / sumW).toFixed(1)),
    ggc: Number(((totalRx * weights.ggc) / sumW).toFixed(1)),
    fna: Number(((totalRx * weights.fna) / sumW).toFixed(1)),
    cdn: Number(((totalRx * weights.cdn) / sumW).toFixed(1)),
    bdix: Number(((totalRx * weights.bdix) / sumW).toFixed(1)),
  };
}

export const LiveBandwidthChart: React.FC<LiveBandwidthChartProps> = ({ subscribers }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'line'> | null>(null);
  const tickRef = useRef(0);

  const [selectedIface, setSelectedIface] = useState<InterfaceId>('ether1-WAN');
  const [viewMode, setViewMode] = useState<ChartViewMode>('traffic-split');
  const [streaming, setStreaming] = useState(true);
  const [visibleCats, setVisibleCats] = useState<Record<TrafficCategoryKey, boolean>>({
    iig: true,
    ggc: true,
    fna: true,
    cdn: true,
    bdix: true,
  });

  const baseRxSum = useMemo(
    () =>
      Math.max(
        180,
        subscribers
          .filter((s) => s.status !== 'Suspended')
          .reduce((sum, s) => sum + (s.currentRxMbps || s.speedMbps * 0.55), 0)
      ),
    [subscribers]
  );

  const baseTxSum = useMemo(
    () =>
      Math.max(
        60,
        subscribers
          .filter((s) => s.status !== 'Suspended')
          .reduce((sum, s) => sum + (s.currentTxMbps || s.speedMbps * 0.18), 0)
      ),
    [subscribers]
  );

  const initialTotalRx = Number((baseRxSum * INTERFACE_CONFIG[selectedIface].rxMultiplier).toFixed(1));
  const [liveStats, setLiveStats] = useState<{ rx: number; tx: number; peakRx: number }>({
    rx: initialTotalRx,
    tx: Number((baseTxSum * INTERFACE_CONFIG[selectedIface].txMultiplier).toFixed(1)),
    peakRx: Number((initialTotalRx * 1.12).toFixed(1)),
  });

  const [splitStats, setSplitStats] = useState<Record<TrafficCategoryKey, number>>(() =>
    computeSplitSample(initialTotalRx, 0)
  );

  const [userLiveSpeeds, setUserLiveSpeeds] = useState<
    Array<{ id: string; userId: string; fullName: string; plan: number; rx: number; tx: number }>
  >([]);

  // Initialize & re-seed Chart.js when interface or mode changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const cfg = INTERFACE_CONFIG[selectedIface];
    const now = Date.now();
    const labels: string[] = [];
    const rxSeries: number[] = [];
    const txSeries: number[] = [];
    const splitSeries: Record<TrafficCategoryKey, number[]> = {
      iig: [],
      ggc: [],
      fna: [],
      cdn: [],
      bdix: [],
    };

    for (let i = 23; i >= 0; i--) {
      const t = new Date(now - i * 1500);
      labels.push(
        t.toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' })
      );
      const wave = Math.sin(i * 0.45) * 0.08 + (Math.random() - 0.5) * 0.07;
      const rxVal = Number((baseRxSum * cfg.rxMultiplier * (1 + wave)).toFixed(1));
      const txVal = Number((baseTxSum * cfg.txMultiplier * (1 + wave * 0.9)).toFixed(1));
      rxSeries.push(rxVal);
      txSeries.push(txVal);

      const splitPoint = computeSplitSample(rxVal, 24 - i);
      splitSeries.iig.push(splitPoint.iig);
      splitSeries.ggc.push(splitPoint.ggc);
      splitSeries.fna.push(splitPoint.fna);
      splitSeries.cdn.push(splitPoint.cdn);
      splitSeries.bdix.push(splitPoint.bdix);
    }

    const datasets =
      viewMode === 'traffic-split'
        ? TRAFFIC_SPLIT_META.map((cat) => ({
            label: `${cat.short} · ${cat.label} (Mbps)`,
            data: splitSeries[cat.key],
            borderColor: cat.color,
            backgroundColor: cat.fill,
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 4,
            fill: true,
            tension: 0.34,
            hidden: !visibleCats[cat.key],
          }))
        : (() => {
            const rxGrad = ctx.createLinearGradient(0, 0, 0, 240);
            rxGrad.addColorStop(0, 'rgba(6, 182, 212, 0.34)');
            rxGrad.addColorStop(1, 'rgba(6, 182, 212, 0.01)');

            const txGrad = ctx.createLinearGradient(0, 0, 0, 240);
            txGrad.addColorStop(0, 'rgba(16, 185, 129, 0.28)');
            txGrad.addColorStop(1, 'rgba(16, 185, 129, 0.01)');

            return [
              {
                label: 'Rx Download (Mbps)',
                data: rxSeries,
                borderColor: '#22d3ee',
                backgroundColor: rxGrad,
                borderWidth: 2,
                pointRadius: 0,
                pointHoverRadius: 4,
                fill: true,
                tension: 0.36,
              },
              {
                label: 'Tx Upload (Mbps)',
                data: txSeries,
                borderColor: '#10b981',
                backgroundColor: txGrad,
                borderWidth: 2,
                pointRadius: 0,
                pointHoverRadius: 4,
                fill: true,
                tension: 0.36,
              },
            ];
          })();

    chartRef.current = new Chart(ctx, {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 220 },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            display: true,
            position: 'top',
            align: 'end',
            labels: {
              color: '#94a3b8',
              boxWidth: 10,
              boxHeight: 10,
              font: { family: 'JetBrains Mono, monospace', size: 11 },
            },
          },
          tooltip: {
            backgroundColor: '#0f172a',
            borderColor: '#334155',
            borderWidth: 1,
            titleColor: '#e2e8f0',
            bodyColor: '#cbd5e1',
          },
        },
        scales: {
          x: {
            grid: { color: 'rgba(30, 41, 59, 0.45)' },
            ticks: {
              color: '#64748b',
              maxTicksLimit: 6,
              font: { family: 'JetBrains Mono, monospace', size: 10 },
            },
          },
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(30, 41, 59, 0.55)' },
            ticks: {
              color: '#94a3b8',
              font: { family: 'JetBrains Mono, monospace', size: 10 },
              callback: (v) =>
                Number(v) >= 1000 ? `${(Number(v) / 1000).toFixed(2)}G` : `${v}M`,
            },
          },
        },
      },
    });

    const latestRx = rxSeries[rxSeries.length - 1] || 0;
    const latestTx = txSeries[txSeries.length - 1] || 0;
    setLiveStats({
      rx: latestRx,
      tx: latestTx,
      peakRx: Math.max(...rxSeries),
    });
    setSplitStats({
      iig: splitSeries.iig[splitSeries.iig.length - 1] || 0,
      ggc: splitSeries.ggc[splitSeries.ggc.length - 1] || 0,
      fna: splitSeries.fna[splitSeries.fna.length - 1] || 0,
      cdn: splitSeries.cdn[splitSeries.cdn.length - 1] || 0,
      bdix: splitSeries.bdix[splitSeries.bdix.length - 1] || 0,
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [selectedIface, viewMode, baseRxSum, baseTxSum]);

  // Sync dataset visibility without destroying chart
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || viewMode !== 'traffic-split') return;
    TRAFFIC_SPLIT_META.forEach((cat, idx) => {
      if (chart.data.datasets[idx]) {
        chart.data.datasets[idx].hidden = !visibleCats[cat.key];
      }
    });
    chart.update('none');
  }, [visibleCats, viewMode]);

  // Live interval feed for Chart.js + per-user speed gauges
  useEffect(() => {
    const syncUsers = () => {
      setUserLiveSpeeds(
        subscribers
          .filter((s) => s.status !== 'Suspended' && s.opticalHealth !== 'LOS / Critical')
          .slice(0, 6)
          .map((s) => {
            const jitter = 0.88 + Math.random() * 0.2;
            const rx = Math.min(s.speedMbps, Number(((s.currentRxMbps || s.speedMbps * 0.6) * jitter).toFixed(1)));
            const tx = Math.min(s.speedMbps, Number(((s.currentTxMbps || s.speedMbps * 0.22) * jitter).toFixed(1)));
            return {
              id: s.id,
              userId: s.userId,
              fullName: s.fullName,
              plan: s.speedMbps,
              rx,
              tx,
            };
          })
      );
    };
    syncUsers();

    if (!streaming) return;
    const timer = setInterval(() => {
      tickRef.current += 1;
      const chart = chartRef.current;
      const cfg = INTERFACE_CONFIG[selectedIface];
      const nextWave = (Math.random() - 0.48) * 0.14;
      const nextRx = Number((baseRxSum * cfg.rxMultiplier * (1 + nextWave)).toFixed(1));
      const nextTx = Number((baseTxSum * cfg.txMultiplier * (1 + nextWave * 0.85)).toFixed(1));
      const nextSplit = computeSplitSample(nextRx, tickRef.current);

      if (chart) {
        const label = new Date().toLocaleTimeString([], {
          hour12: false,
          minute: '2-digit',
          second: '2-digit',
        });
        chart.data.labels?.push(label);
        if ((chart.data.labels?.length || 0) > 26) chart.data.labels?.shift();

        if (viewMode === 'traffic-split') {
          TRAFFIC_SPLIT_META.forEach((cat, idx) => {
            const ds = chart.data.datasets[idx];
            if (!ds) return;
            ds.data.push(nextSplit[cat.key]);
            if (ds.data.length > 26) ds.data.shift();
          });
        } else {
          chart.data.datasets[0].data.push(nextRx);
          if (chart.data.datasets[0].data.length > 26) chart.data.datasets[0].data.shift();

          chart.data.datasets[1].data.push(nextTx);
          if (chart.data.datasets[1].data.length > 26) chart.data.datasets[1].data.shift();
        }

        chart.update('none');
      }

      setLiveStats((prev) => ({
        rx: nextRx,
        tx: nextTx,
        peakRx: Math.max(prev.peakRx, nextRx),
      }));
      setSplitStats(nextSplit);
      syncUsers();
    }, 1500);

    return () => clearInterval(timer);
  }, [streaming, selectedIface, viewMode, baseRxSum, baseTxSum, subscribers]);

  const formatRate = (mbps: number) =>
    mbps >= 1000 ? `${(mbps / 1000).toFixed(2)} Gbps` : `${mbps.toFixed(1)} Mbps`;

  const totalSplitSum = Math.max(
    1,
    splitStats.iig + splitStats.ggc + splitStats.fna + splitStats.cdn + splitStats.bdix
  );

  return (
    <div className="noc-card rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-cyan-400" />
            <h3 className="font-display text-sm font-bold text-slate-100">
              Real-Time MikroTik Traffic-Split &amp; Bandwidth Monitor
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {INTERFACE_CONFIG[selectedIface].desc}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Switch: Traffic Split vs Aggregate */}
          <div className="flex items-center rounded-lg border border-slate-800 bg-[#090d16] p-1">
            <button
              type="button"
              onClick={() => setViewMode('traffic-split')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'traffic-split'
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="h-3 w-3" />
              <span>IIG · GGC · FNA · CDN · BDIX</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('aggregate')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'aggregate'
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Aggregate Rx/Tx
            </button>
          </div>

          {/* Interface Picker */}
          <div className="flex items-center rounded-lg border border-slate-800 bg-[#090d16] p-1">
            {(['ether1-WAN', 'sfp-plus1-OLT', 'PPPoE-Pool'] as const).map((iface) => (
              <button
                key={iface}
                type="button"
                onClick={() => setSelectedIface(iface)}
                className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  selectedIface === iface
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {iface}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setStreaming((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/50 whitespace-nowrap"
          >
            {streaming ? <Pause className="h-3 w-3 text-amber-400" /> : <Play className="h-3 w-3 text-emerald-400" />}
            <span>{streaming ? 'Live' : 'Paused'}</span>
          </button>
        </div>
      </div>

      {/* Live Summary Strip */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-800 bg-[#090f1d] px-4 py-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <ArrowDown className="h-3.5 w-3.5 text-cyan-400" />
            <span>Total Download (Rx)</span>
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-cyan-300 tabular-nums">
            {formatRate(liveStats.rx)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#090f1d] px-4 py-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <ArrowUp className="h-3.5 w-3.5 text-emerald-400" />
            <span>Total Upload (Tx)</span>
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
            {formatRate(liveStats.tx)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#090f1d] px-4 py-3">
          <div className="text-[11px] font-medium text-slate-400">Session Peak Rx</div>
          <div className="mt-1 font-mono text-xl font-bold text-slate-100 tabular-nums">
            {formatRate(liveStats.peakRx)}
          </div>
        </div>
      </div>

      {/* 5-Way Traffic Split Telemetry Strip (Clickable Series Toggles) */}
      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {TRAFFIC_SPLIT_META.map((cat) => {
          const val = splitStats[cat.key];
          const sharePct = Math.round((val / totalSplitSum) * 100);
          const active = visibleCats[cat.key];
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => {
                setViewMode('traffic-split');
                setVisibleCats((prev) => ({ ...prev, [cat.key]: !prev[cat.key] }));
              }}
              className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                active
                  ? 'border-slate-700 bg-[#090f1d] hover:border-slate-500'
                  : 'border-slate-800/60 bg-[#080c15] opacity-45 hover:opacity-75'
              }`}
              title={`Toggle ${cat.label} series`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-slate-200">
                  <span
                    className="h-2 w-2 shrink-0 rounded-sm"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span>{cat.short}</span>
                </span>
                <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                  {sharePct}%
                </span>
              </div>
              <div className={`mt-1 font-mono text-base font-bold tabular-nums ${cat.textCls}`}>
                {formatRate(val)}
              </div>
              <div className="truncate text-[10px] text-slate-500">{cat.desc}</div>
            </button>
          );
        })}
      </div>

      {/* Chart.js Streaming Canvas */}
      <div className="mt-4 h-64 w-full">
        <canvas ref={canvasRef} />
      </div>

      {/* Live Per-User Speed Gauges */}
      <div className="mt-5 border-t border-slate-800 pt-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-300">
            Live Per-Subscriber Speed Gauges
          </span>
          <span className="font-mono text-[11px] text-slate-500">Top Active Queues</span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {userLiveSpeeds.map((u) => {
            const pct = Math.min(100, Math.round((u.rx / Math.max(1, u.plan)) * 100));
            return (
              <div key={u.id} className="rounded-lg border border-slate-800/80 bg-[#090f1d] p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-slate-100">{u.userId}</span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {u.plan}M Plan
                  </span>
                </div>
                <div className="truncate text-[11px] text-slate-400">{u.fullName}</div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-1.5 flex justify-between font-mono text-[11px] tabular-nums">
                  <span className="text-cyan-300">↓ {u.rx.toFixed(1)} Mbps</span>
                  <span className="text-emerald-400">↑ {u.tx.toFixed(1)} Mbps</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
