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
import { Activity, ArrowDown, ArrowUp, Pause, Play } from 'lucide-react';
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

interface LiveBandwidthChartProps {
  subscribers: Subscriber[];
}

const INTERFACE_CONFIG: Record<
  InterfaceId,
  { label: string; desc: string; rxMultiplier: number; txMultiplier: number; capacityMbps: number }
> = {
  'ether1-WAN': {
    label: 'ether1-WAN',
    desc: 'IIG + BDIX Upstream Trunk (10G)',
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

export const LiveBandwidthChart: React.FC<LiveBandwidthChartProps> = ({ subscribers }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'line'> | null>(null);

  const [selectedIface, setSelectedIface] = useState<InterfaceId>('ether1-WAN');
  const [streaming, setStreaming] = useState(true);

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

  const [liveStats, setLiveStats] = useState<{ rx: number; tx: number; peakRx: number }>({
    rx: Number((baseRxSum * INTERFACE_CONFIG[selectedIface].rxMultiplier).toFixed(1)),
    tx: Number((baseTxSum * INTERFACE_CONFIG[selectedIface].txMultiplier).toFixed(1)),
    peakRx: Number((baseRxSum * INTERFACE_CONFIG[selectedIface].rxMultiplier * 1.12).toFixed(1)),
  });

  const [userLiveSpeeds, setUserLiveSpeeds] = useState<
    Array<{ id: string; userId: string; fullName: string; plan: number; rx: number; tx: number }>
  >([]);

  // Initialize & re-seed Chart.js when interface changes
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

    for (let i = 23; i >= 0; i--) {
      const t = new Date(now - i * 1500);
      labels.push(
        t.toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' })
      );
      const wave = Math.sin(i * 0.45) * 0.08 + (Math.random() - 0.5) * 0.07;
      rxSeries.push(Number((baseRxSum * cfg.rxMultiplier * (1 + wave)).toFixed(1)));
      txSeries.push(Number((baseTxSum * cfg.txMultiplier * (1 + wave * 0.9)).toFixed(1)));
    }

    const rxGrad = ctx.createLinearGradient(0, 0, 0, 240);
    rxGrad.addColorStop(0, 'rgba(6, 182, 212, 0.34)');
    rxGrad.addColorStop(1, 'rgba(6, 182, 212, 0.01)');

    const txGrad = ctx.createLinearGradient(0, 0, 0, 240);
    txGrad.addColorStop(0, 'rgba(16, 185, 129, 0.28)');
    txGrad.addColorStop(1, 'rgba(16, 185, 129, 0.01)');

    chartRef.current = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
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
        ],
      },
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

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [selectedIface, baseRxSum, baseTxSum]);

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
      const chart = chartRef.current;
      const cfg = INTERFACE_CONFIG[selectedIface];
      const nextWave = (Math.random() - 0.48) * 0.14;
      const nextRx = Number((baseRxSum * cfg.rxMultiplier * (1 + nextWave)).toFixed(1));
      const nextTx = Number((baseTxSum * cfg.txMultiplier * (1 + nextWave * 0.85)).toFixed(1));

      if (chart) {
        const label = new Date().toLocaleTimeString([], {
          hour12: false,
          minute: '2-digit',
          second: '2-digit',
        });
        chart.data.labels?.push(label);
        if ((chart.data.labels?.length || 0) > 26) chart.data.labels?.shift();

        chart.data.datasets[0].data.push(nextRx);
        if (chart.data.datasets[0].data.length > 26) chart.data.datasets[0].data.shift();

        chart.data.datasets[1].data.push(nextTx);
        if (chart.data.datasets[1].data.length > 26) chart.data.datasets[1].data.shift();

        chart.update('none');
      }

      setLiveStats((prev) => ({
        rx: nextRx,
        tx: nextTx,
        peakRx: Math.max(prev.peakRx, nextRx),
      }));
      syncUsers();
    }, 1500);

    return () => clearInterval(timer);
  }, [streaming, selectedIface, baseRxSum, baseTxSum, subscribers]);

  const formatRate = (mbps: number) =>
    mbps >= 1000 ? `${(mbps / 1000).toFixed(2)} Gbps` : `${mbps.toFixed(1)} Mbps`;

  return (
    <div className="noc-card rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-cyan-400" />
            <h3 className="font-display text-sm font-bold text-slate-100">
              Real-Time Live Bandwidth Monitor
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {INTERFACE_CONFIG[selectedIface].desc}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-800 bg-[#090d16] p-1">
            {(['ether1-WAN', 'sfp-plus1-OLT', 'PPPoE-Pool'] as const).map((iface) => (
              <button
                key={iface}
                type="button"
                onClick={() => setSelectedIface(iface)}
                className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors whitespace-nowrap ${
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
            <span>Live Download (Rx)</span>
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-cyan-300 tabular-nums">
            {formatRate(liveStats.rx)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#090f1d] px-4 py-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <ArrowUp className="h-3.5 w-3.5 text-emerald-400" />
            <span>Live Upload (Tx)</span>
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

      {/* Chart.js Streaming Canvas */}
      <div className="mt-4 h-60 w-full">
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
