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
import { Activity, Pause, Play } from 'lucide-react';
import type { BackboneRoute } from '../types';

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

interface CoreLinkTelemetryGraphProps {
  route: BackboneRoute;
}

interface TelemetrySample {
  label: string;
  lossPct: number;
  jitterMs: number;
}

const MAX_SAMPLES = 20;
const TICK_INTERVAL_MS = 1800;

function formatClockLabel(date: Date): string {
  return date.toLocaleTimeString([], {
    hour12: false,
    minute: '2-digit',
    second: '2-digit',
  });
}

function computeNextSample(
  route: BackboneRoute,
  prevLoss: number,
  prevJitter: number,
  timestamp: Date
): TelemetrySample {
  const loadRatio = Math.max(0, Math.min(1, route.currentLoadGbps / Math.max(1, route.capacityGbps)));
  const isCut = route.status === 'Fiber Cut';
  const isDegraded = route.status === 'Degraded';

  const baseLoss = isCut
    ? Math.max(35, route.packetLossPct)
    : isDegraded
      ? Math.max(1.2, route.packetLossPct)
      : Math.max(0, route.packetLossPct);

  const lossVolatility = isCut ? 18 : isDegraded ? 0.9 : 0.08 + loadRatio * 0.14;
  const rawLoss =
    prevLoss * 0.45 + baseLoss * 0.55 + (Math.random() - 0.48) * lossVolatility;
  const spikeChance = isDegraded ? 0.16 : isCut ? 0.25 : 0.04;
  const spike = Math.random() < spikeChance ? Math.random() * (isCut ? 22 : isDegraded ? 1.8 : 0.22) : 0;
  const lossPct = Number(
    Math.min(100, Math.max(0, rawLoss + spike)).toFixed(2)
  );

  const baseJitter = isCut
    ? Math.max(42, route.latencyMs * 0.8)
    : isDegraded
      ? Math.max(7.5, route.latencyMs * 0.42)
      : Math.max(0.35, route.latencyMs * (0.09 + loadRatio * 0.11));

  const jitterVolatility = isCut ? 16 : isDegraded ? 3.2 : 0.45 + loadRatio * 0.5;
  const rawJitter =
    prevJitter * 0.4 + baseJitter * 0.6 + (Math.random() - 0.48) * jitterVolatility;
  const jitterMs = Number(Math.max(0.1, rawJitter).toFixed(2));

  return {
    label: formatClockLabel(timestamp),
    lossPct,
    jitterMs,
  };
}

function seedHistory(route: BackboneRoute): TelemetrySample[] {
  const now = Date.now();
  const samples: TelemetrySample[] = [];
  let prevLoss = Math.max(0, route.packetLossPct);
  let prevJitter =
    route.status === 'Fiber Cut'
      ? Math.max(40, route.latencyMs * 0.7)
      : route.status === 'Degraded'
        ? Math.max(7, route.latencyMs * 0.4)
        : Math.max(0.4, route.latencyMs * 0.12);

  for (let i = MAX_SAMPLES - 1; i >= 0; i--) {
    const ts = new Date(now - i * TICK_INTERVAL_MS);
    const sample = computeNextSample(route, prevLoss, prevJitter, ts);
    prevLoss = sample.lossPct;
    prevJitter = sample.jitterMs;
    samples.push(sample);
  }
  return samples;
}

export const CoreLinkTelemetryGraph: React.FC<CoreLinkTelemetryGraphProps> = ({ route }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);
  const routeRef = useRef<BackboneRoute>(route);
  const [live, setLive] = useState(true);
  const [samples, setSamples] = useState<TelemetrySample[]>(() => seedHistory(route));

  useEffect(() => {
    routeRef.current = route;
  }, [route]);

  // Reset rolling window when the selected core link changes.
  useEffect(() => {
    setSamples(seedHistory(route));
  }, [route.id, route.status]);

  // Live telemetry ticker.
  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => {
      setSamples((prev) => {
        const last = prev[prev.length - 1] ?? {
          label: formatClockLabel(new Date()),
          lossPct: routeRef.current.packetLossPct,
          jitterMs: Math.max(0.3, routeRef.current.latencyMs * 0.12),
        };
        const next = computeNextSample(
          routeRef.current,
          last.lossPct,
          last.jitterMs,
          new Date()
        );
        return [...prev.slice(-(MAX_SAMPLES - 1)), next];
      });
    }, TICK_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [live]);

  // Build Chart.js instance once per link selection.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    chartRef.current = new Chart(canvas, {
      type: 'line',
      data: {
        labels: samples.map((s) => s.label),
        datasets: [
          {
            label: 'Packet Loss (%)',
            data: samples.map((s) => s.lossPct),
            yAxisID: 'yLoss',
            borderColor: '#f43f5e',
            backgroundColor: 'rgba(244, 63, 94, 0.14)',
            fill: true,
            tension: 0.34,
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 3.5,
            pointHoverBackgroundColor: '#f43f5e',
          },
          {
            label: 'Jitter (ms)',
            data: samples.map((s) => s.jitterMs),
            yAxisID: 'yJitter',
            borderColor: '#f59e0b',
            backgroundColor: 'transparent',
            fill: false,
            tension: 0.34,
            borderWidth: 1.8,
            borderDash: [4, 3],
            pointRadius: 0,
            pointHoverRadius: 3.5,
            pointHoverBackgroundColor: '#f59e0b',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 0 },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            backgroundColor: '#090f1d',
            borderColor: '#334155',
            borderWidth: 1,
            titleColor: '#cbd5e1',
            bodyColor: '#f8fafc',
            titleFont: { size: 10, family: 'JetBrains Mono' },
            bodyFont: { size: 10, family: 'JetBrains Mono' },
            padding: 8,
            callbacks: {
              label: (ctx) => {
                const value = Number(ctx.parsed.y ?? 0);
                if (ctx.dataset.yAxisID === 'yLoss') {
                  return `Loss: ${value.toFixed(2)}%`;
                }
                return `Jitter: ${value.toFixed(2)} ms`;
              },
            },
          },
        },
        scales: {
          x: {
            ticks: {
              color: '#64748b',
              font: { size: 9, family: 'JetBrains Mono' },
              maxTicksLimit: 4,
              autoSkip: true,
            },
            grid: { display: false },
          },
          yLoss: {
            type: 'linear',
            position: 'left',
            beginAtZero: true,
            suggestedMax: route.status === 'Fiber Cut' ? 100 : route.status === 'Degraded' ? 5 : 0.6,
            ticks: {
              color: '#fb7185',
              font: { size: 9, family: 'JetBrains Mono' },
              maxTicksLimit: 4,
              callback: (v) => `${Number(v).toFixed(1)}%`,
            },
            grid: { color: 'rgba(30, 41, 59, 0.55)' },
          },
          yJitter: {
            type: 'linear',
            position: 'right',
            beginAtZero: true,
            suggestedMax: route.status === 'Fiber Cut' ? 80 : route.status === 'Degraded' ? 20 : 3,
            ticks: {
              color: '#fbbf24',
              font: { size: 9, family: 'JetBrains Mono' },
              maxTicksLimit: 4,
              callback: (v) => `${Number(v).toFixed(1)}ms`,
            },
            grid: { drawOnChartArea: false },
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
    // Rebuild axes only when route identity or operational status changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.id, route.status]);

  // Smooth incremental update without destroying canvas.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.data.labels = samples.map((s) => s.label);
    chart.data.datasets[0].data = samples.map((s) => s.lossPct);
    chart.data.datasets[1].data = samples.map((s) => s.jitterMs);
    chart.update('none');
  }, [samples]);

  const stats = useMemo(() => {
    const latest = samples[samples.length - 1] ?? { lossPct: 0, jitterMs: 0 };
    const peakLoss = samples.reduce((m, s) => Math.max(m, s.lossPct), 0);
    const avgJitter =
      samples.length > 0
        ? samples.reduce((sum, s) => sum + s.jitterMs, 0) / samples.length
        : 0;
    return {
      latestLoss: latest.lossPct,
      latestJitter: latest.jitterMs,
      peakLoss,
      avgJitter,
    };
  }, [samples]);

  const lossColor =
    stats.latestLoss >= 1
      ? 'text-rose-400'
      : stats.latestLoss >= 0.2
        ? 'text-amber-300'
        : 'text-emerald-400';

  const jitterColor =
    stats.latestJitter >= 10
      ? 'text-rose-400'
      : stats.latestJitter >= 3
        ? 'text-amber-300'
        : 'text-amber-200';

  return (
    <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Activity className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
          <span className="text-[11px] font-semibold text-slate-200 truncate">
            Real-Time Loss &amp; Jitter
          </span>
        </div>
        <button
          type="button"
          onClick={() => setLive((v) => !v)}
          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-300 hover:border-cyan-500/50 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          aria-label={live ? 'Pause telemetry graph' : 'Resume telemetry graph'}
        >
          {live ? (
            <>
              <Pause className="h-2.5 w-2.5 text-amber-300" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="h-2.5 w-2.5 text-emerald-400" />
              <span>Resume</span>
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 border-y border-slate-800/80 py-2">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-rose-400" />
            <span>Packet Loss</span>
          </div>
          <div className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${lossColor}`}>
            {stats.latestLoss.toFixed(2)}%
          </div>
          <div className="font-mono text-[10px] text-slate-500 tabular-nums">
            Peak {stats.peakLoss.toFixed(2)}%
          </div>
        </div>
        <div className="border-l border-slate-800/80 pl-3">
          <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-400" />
            <span>Jitter</span>
          </div>
          <div className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${jitterColor}`}>
            {stats.latestJitter.toFixed(2)} ms
          </div>
          <div className="font-mono text-[10px] text-slate-500 tabular-nums">
            Avg {stats.avgJitter.toFixed(2)} ms
          </div>
        </div>
      </div>

      <div className="h-36 w-full">
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
};
