import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Cpu,
  Download,
  Eye,
  FileCode2,
  GitCompare,
  History,
  KeyRound,
  Lock,
  Pause,
  Play,
  RefreshCw,
  RotateCw,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { ispApi, mikrotikBackupApi, type MikrotikBackupOverviewResponse } from '../api/client';
import type { OpticalSfpTelemetry, PortalRole, RouterThroughputMetric } from '../types';
import {
  buildFallbackRouterOptical,
  evaluateRouterOpticalAlert,
  useOpticalAlertThresholds,
} from '../utils/opticalThresholdAlerts';
import {
  OpticalPowerCardAlert,
  OpticalThresholdSettingsBar,
} from './OpticalPowerAlertPanel';

type BackupTab = 'scheduler' | 'vault' | 'compare' | 'script-audit';
type ReportPeriod = 'today' | '7d' | 'all';
type BackupCadence = MikrotikBackupOverviewResponse['schedule']['cadence'];
type CloudProvider = MikrotikBackupOverviewResponse['schedule']['cloudProvider'];
type BackupSnapshot = MikrotikBackupOverviewResponse['snapshots'][number];

interface RouterTelemetryPoint {
  ts: string;
  cpuPct: number;
  trafficUtilPct: number;
  rxMbps: number;
  txMbps: number;
  totalMbps: number;
  capacityMbps: number;
  wanInterface: string;
  activeSessions: number;
  packetRateKpps: number;
  source: RouterThroughputMetric['source'];
  optical?: OpticalSfpTelemetry;
}

interface MikrotikBackupSchedulerModuleProps {
  token: string;
  role: PortalRole;
  companyName?: string;
  onNotify?: (msg: string, tone?: 'success' | 'error') => void;
  onRequireAuth?: () => void;
}

const CADENCE_OPTIONS: Array<{ value: BackupCadence; label: string; detail: string }> = [
  { value: 'hourly', label: 'Hourly', detail: 'Every 60 mins' },
  { value: '6h', label: 'Every 6 Hours', detail: '4x daily' },
  { value: '12h', label: 'Every 12 Hours', detail: '2x daily' },
  { value: 'daily', label: 'Daily (Recommended)', detail: 'Off-peak 03:00 BST' },
  { value: 'weekly', label: 'Weekly', detail: 'Every 7 days' },
];

const CLOUD_PROVIDERS: CloudProvider[] = [
  'Encrypted Cloud Vault (S3)',
  'Cloudflare R2 (Zero-Egress)',
  'Backblaze B2 Immutable',
  'Google Cloud Storage',
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return 'Never';
  return iso.replace('T', ' ').slice(0, 19) + 'Z';
}

function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function useAnimatedNumber(target: number, durationMs = 420): number {
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const startVal = prevRef.current;
    if (startVal === target) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      prevRef.current = target;
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Smooth cubic ease-out settling curve
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startVal + (target - startVal) * eased;
      setDisplay(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        prevRef.current = target;
        setDisplay(target);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      prevRef.current = target;
    };
  }, [target, durationMs]);

  return display;
}

interface RadialProgressGaugeProps {
  percent: number | null;
  size?: number;
  strokeWidth?: number;
  tone: 'emerald' | 'amber' | 'rose' | 'cyan' | 'slate';
  centerLabel: string;
  centerSubLabel?: string;
  ariaLabel: string;
}

const GAUGE_STROKE_CLASS: Record<RadialProgressGaugeProps['tone'], string> = {
  emerald: 'stroke-emerald-400',
  amber: 'stroke-amber-400',
  rose: 'stroke-rose-400',
  cyan: 'stroke-cyan-400',
  slate: 'stroke-slate-600',
};

const GAUGE_TEXT_CLASS: Record<RadialProgressGaugeProps['tone'], string> = {
  emerald: 'text-emerald-300',
  amber: 'text-amber-300',
  rose: 'text-rose-300',
  cyan: 'text-cyan-300',
  slate: 'text-slate-400',
};

const RadialProgressGauge: React.FC<RadialProgressGaugeProps> = ({
  percent,
  size = 86,
  strokeWidth = 7,
  tone,
  centerLabel,
  centerSubLabel,
  ariaLabel,
}) => {
  const clamped = percent === null ? 0 : Math.max(0, Math.min(100, percent));
  const center = size / 2;
  const radius = center - strokeWidth - 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        {/* Calibrated background track */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-slate-800"
        />
        {/* Active animated progress arc */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className={`${GAUGE_STROKE_CLASS[tone]} transition-[stroke-dashoffset,stroke] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none`}
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className={`font-mono text-sm font-bold leading-none tabular-nums transition-colors duration-300 ${GAUGE_TEXT_CLASS[tone]}`}
        >
          {centerLabel}
        </span>
        {centerSubLabel && (
          <span className="mt-1 font-mono text-[9px] font-medium text-slate-400 tabular-nums">
            {centerSubLabel}
          </span>
        )}
      </div>
    </div>
  );
};

function formatBandwidthRate(mbps: number): string {
  if (mbps >= 1000) return `${(mbps / 1000).toFixed(2)} Gbps`;
  if (mbps >= 100) return `${Math.round(mbps)} Mbps`;
  return `${mbps.toFixed(1)} Mbps`;
}

function formatClockTime(iso: string): string {
  if (!iso) return '--:--:--';
  return iso.slice(11, 19);
}

interface RouterTelemetrySparklineProps {
  routerId: string;
  routerName: string;
  points: RouterTelemetryPoint[];
  loading: boolean;
}

const MAX_TELEMETRY_POINTS = 24;

const RouterTelemetrySparkline: React.FC<RouterTelemetrySparklineProps> = ({
  routerId,
  routerName,
  points,
  loading,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const svgWidth = 320;
  const svgHeight = 64;
  const padX = 2;
  const padY = 6;
  const plotW = svgWidth - padX * 2;
  const plotH = svgHeight - padY * 2;

  const latest = points.length > 0 ? points[points.length - 1] : null;
  const activePoint =
    hoverIdx !== null && points[hoverIdx] ? points[hoverIdx] : latest;

  const { cpuPath, cpuArea, trafficPath, trafficArea, coords } = useMemo(() => {
    if (points.length === 0) {
      return {
        cpuPath: '',
        cpuArea: '',
        trafficPath: '',
        trafficArea: '',
        coords: [] as Array<{ x: number; cpuY: number; trafficY: number }>,
      };
    }

    const denom = Math.max(1, points.length - 1);
    const mapped = points.map((pt, idx) => {
      const x =
        points.length === 1 ? padX + plotW : padX + (idx / denom) * plotW;
      const clampedCpu = Math.max(0, Math.min(100, pt.cpuPct));
      const clampedTraffic = Math.max(0, Math.min(100, pt.trafficUtilPct));
      const cpuY = padY + plotH - (clampedCpu / 100) * plotH;
      const trafficY = padY + plotH - (clampedTraffic / 100) * plotH;
      return { x, cpuY, trafficY };
    });

    const buildLine = (key: 'cpuY' | 'trafficY') =>
      mapped
        .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c[key].toFixed(1)}`)
        .join(' ');

    const baselineY = (padY + plotH).toFixed(1);
    const firstX = mapped[0].x.toFixed(1);
    const lastX = mapped[mapped.length - 1].x.toFixed(1);

    const cPath = buildLine('cpuY');
    const tPath = buildLine('trafficY');
    return {
      cpuPath: cPath,
      cpuArea: `${cPath} L ${lastX} ${baselineY} L ${firstX} ${baselineY} Z`,
      trafficPath: tPath,
      trafficArea: `${tPath} L ${lastX} ${baselineY} L ${firstX} ${baselineY} Z`,
      coords: mapped,
    };
  }, [points, padX, padY, plotW, plotH]);

  const cpuVal = activePoint?.cpuPct ?? 0;
  const cpuTone =
    cpuVal >= 85
      ? {
          text: 'text-rose-400',
          stroke: '#fb7185',
          fill: '#fb7185',
          label: 'High',
        }
      : cpuVal >= 65
        ? {
            text: 'text-amber-400',
            stroke: '#fbbf24',
            fill: '#fbbf24',
            label: 'Elevated',
          }
        : {
            text: 'text-emerald-400',
            stroke: '#34d399',
            fill: '#34d399',
            label: 'Normal',
          };

  const trafficVal = activePoint?.trafficUtilPct ?? 0;
  const peakCpu = useMemo(
    () => (points.length > 0 ? Math.max(...points.map((p) => p.cpuPct)) : 0),
    [points]
  );
  const peakTraffic = useMemo(
    () => (points.length > 0 ? Math.max(...points.map((p) => p.trafficUtilPct)) : 0),
    [points]
  );

  const safeId = routerId.replace(/[^a-zA-Z0-9_-]/g, '');
  const cpuGradId = `mk-cpu-grad-${safeId}`;
  const trafficGradId = `mk-trf-grad-${safeId}`;

  const activeIndex =
    hoverIdx !== null && coords[hoverIdx]
      ? hoverIdx
      : coords.length > 0
        ? coords.length - 1
        : null;
  const activeCoord = activeIndex !== null ? coords[activeIndex] : null;

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (points.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const idx = Math.round(relX * (points.length - 1));
    setHoverIdx(Math.max(0, Math.min(points.length - 1, idx)));
  };

  if (!activePoint) {
    return (
      <div className="space-y-2 border-t border-slate-800/80 pt-3">
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Activity className="h-3 w-3 text-slate-600" />
            {loading ? 'Polling live CPU & interface traffic...' : 'Awaiting live telemetry sample'}
          </span>
          <span className="font-mono text-[10px] tabular-nums">--%</span>
        </div>
        <div className="h-16 w-full rounded-md bg-slate-900/90" />
      </div>
    );
  }

  return (
    <div className="space-y-2 border-t border-slate-800/80 pt-3">
      {/* Live Metric Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 shrink-0 rounded-xs"
              style={{ backgroundColor: cpuTone.stroke }}
              aria-hidden="true"
            />
            <Cpu className="h-3 w-3 text-slate-400" aria-hidden="true" />
            <span className="text-slate-400">CPU</span>
            <span className={`font-semibold ${cpuTone.text}`}>
              {cpuVal}% {cpuTone.label}
            </span>
          </span>

          <span className="text-slate-700" aria-hidden="true">
            ·
          </span>

          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 shrink-0 rounded-xs bg-cyan-400"
              aria-hidden="true"
            />
            <span className="text-slate-400">{activePoint.wanInterface}</span>
            <span className="font-semibold text-cyan-300">{trafficVal}%</span>
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px] text-slate-400 tabular-nums">
          <span className="inline-flex items-center gap-0.5 text-cyan-300/90">
            <ArrowDownLeft className="h-3 w-3" aria-hidden="true" />
            {formatBandwidthRate(activePoint.rxMbps)}
          </span>
          <span className="inline-flex items-center gap-0.5 text-indigo-300/90">
            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            {formatBandwidthRate(activePoint.txMbps)}
          </span>
        </div>
      </div>

      {/* Dual-Series Real-Time Sparkline Canvas */}
      <div className="relative">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`Real-time CPU (${cpuVal}%) and ${activePoint.wanInterface} traffic utilization (${trafficVal}%) sparkline for ${routerName}`}
          onMouseMove={handlePointerMove}
          onMouseLeave={() => setHoverIdx(null)}
          className="block h-16 w-full cursor-crosshair overflow-hidden rounded-md bg-slate-950/90"
        >
          <defs>
            <linearGradient id={cpuGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={cpuTone.fill} stopOpacity="0.22" />
              <stop offset="100%" stopColor={cpuTone.fill} stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id={trafficGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Calibrated 25% / 50% / 75% reference gridlines */}
          {[25, 50, 75].map((pct) => {
            const y = padY + plotH - (pct / 100) * plotH;
            return (
              <line
                key={pct}
                x1={padX}
                y1={y}
                x2={svgWidth - padX}
                y2={y}
                stroke="rgba(148, 163, 184, 0.12)"
                strokeDasharray="2 3"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}

          {/* Interface Traffic Area + Line (Cyan) */}
          {trafficArea && <path d={trafficArea} fill={`url(#${trafficGradId})`} />}
          {trafficPath && (
            <path
              d={trafficPath}
              fill="none"
              stroke="#22d3ee"
              strokeWidth={1.75}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          )}

          {/* CPU Load Area + Line (Semantic Emerald / Amber / Rose) */}
          {cpuArea && <path d={cpuArea} fill={`url(#${cpuGradId})`} />}
          {cpuPath && (
            <path
              d={cpuPath}
              fill="none"
              stroke={cpuTone.stroke}
              strokeWidth={1.75}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>

        {/* Undistorted Active / Hovered Crosshair & Point Markers */}
        {activeCoord && (
          <div className="pointer-events-none absolute inset-0">
            {hoverIdx !== null && (
              <div
                className="absolute bottom-1 top-1 w-px bg-slate-200/35"
                style={{ left: `${(activeCoord.x / svgWidth) * 100}%` }}
              />
            )}
            <div
              className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-950 bg-cyan-400"
              style={{
                left: `${(activeCoord.x / svgWidth) * 100}%`,
                top: `${(activeCoord.trafficY / svgHeight) * 100}%`,
              }}
            />
            <div
              className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-950"
              style={{
                left: `${(activeCoord.x / svgWidth) * 100}%`,
                top: `${(activeCoord.cpuY / svgHeight) * 100}%`,
                backgroundColor: cpuTone.stroke,
              }}
            />
          </div>
        )}

        {/* Subtle 0-100% scale hint */}
        <span className="pointer-events-none absolute right-1.5 top-1 font-mono text-[9px] text-slate-600 tabular-nums">
          100%
        </span>
      </div>

      {/* Sub-footer Telemetry Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-slate-500 tabular-nums">
        <span>
          Peak CPU {peakCpu}% · Peak Traffic {peakTraffic}% · {activePoint.activeSessions} PPPoE
        </span>
        <span>
          {hoverIdx !== null ? `Sample ${formatClockTime(activePoint.ts)}Z` : `${formatClockTime(activePoint.ts)}Z`} ·{' '}
          {activePoint.source === 'live_routeros' ? 'RouterOS API' : 'Live Telemetry'}
        </span>
      </div>
    </div>
  );
};

interface SideBySideDiffRow {
  index: number;
  kind: 'unchanged' | 'modified' | 'removed' | 'added';
  leftLineNo: number | null;
  leftText: string;
  rightLineNo: number | null;
  rightText: string;
  section: string;
}

function computeSideBySideDiff(leftRsc: string, rightRsc: string): SideBySideDiffRow[] {
  const leftLines = leftRsc.split(/\r?\n/);
  const rightLines = rightRsc.split(/\r?\n/);
  const m = leftLines.length;
  const n = rightLines.length;

  type RawOp = {
    type: 'equal' | 'delete' | 'insert';
    leftLineNo: number | null;
    leftText: string;
    rightLineNo: number | null;
    rightText: string;
  };

  const ops: RawOp[] = [];

  if (m * n <= 250000) {
    // Exact LCS dynamic programming alignment
    const dp: Uint16Array[] = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
    for (let i = m - 1; i >= 0; i -= 1) {
      for (let j = n - 1; j >= 0; j -= 1) {
        if (leftLines[i] === rightLines[j]) {
          dp[i][j] = dp[i + 1][j + 1] + 1;
        } else {
          dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (leftLines[i] === rightLines[j]) {
        ops.push({
          type: 'equal',
          leftLineNo: i + 1,
          leftText: leftLines[i],
          rightLineNo: j + 1,
          rightText: rightLines[j],
        });
        i += 1;
        j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        ops.push({
          type: 'delete',
          leftLineNo: i + 1,
          leftText: leftLines[i],
          rightLineNo: null,
          rightText: '',
        });
        i += 1;
      } else {
        ops.push({
          type: 'insert',
          leftLineNo: null,
          leftText: '',
          rightLineNo: j + 1,
          rightText: rightLines[j],
        });
        j += 1;
      }
    }
    while (i < m) {
      ops.push({
        type: 'delete',
        leftLineNo: i + 1,
        leftText: leftLines[i],
        rightLineNo: null,
        rightText: '',
      });
      i += 1;
    }
    while (j < n) {
      ops.push({
        type: 'insert',
        leftLineNo: null,
        leftText: '',
        rightLineNo: j + 1,
        rightText: rightLines[j],
      });
      j += 1;
    }
  } else {
    // Fast linear fallback for very large exports
    const maxLen = Math.max(m, n);
    for (let k = 0; k < maxLen; k += 1) {
      const l = k < m ? leftLines[k] : null;
      const r = k < n ? rightLines[k] : null;
      if (l !== null && r !== null && l === r) {
        ops.push({ type: 'equal', leftLineNo: k + 1, leftText: l, rightLineNo: k + 1, rightText: r });
      } else {
        if (l !== null) {
          ops.push({ type: 'delete', leftLineNo: k + 1, leftText: l, rightLineNo: null, rightText: '' });
        }
        if (r !== null) {
          ops.push({ type: 'insert', leftLineNo: null, leftText: '', rightLineNo: k + 1, rightText: r });
        }
      }
    }
  }

  // Pair contiguous delete + insert hunks as side-by-side 'modified' rows and track RouterOS sections
  const rows: SideBySideDiffRow[] = [];
  let currentSection = 'Header & Metadata';
  let idx = 0;

  const updateSection = (line: string) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('/')) {
      currentSection = trimmed;
    }
  };

  while (idx < ops.length) {
    const op = ops[idx];
    if (op.type === 'equal') {
      updateSection(op.leftText);
      rows.push({
        index: rows.length,
        kind: 'unchanged',
        leftLineNo: op.leftLineNo,
        leftText: op.leftText,
        rightLineNo: op.rightLineNo,
        rightText: op.rightText,
        section: currentSection,
      });
      idx += 1;
      continue;
    }

    const deletes: RawOp[] = [];
    const inserts: RawOp[] = [];
    while (idx < ops.length && ops[idx].type !== 'equal') {
      if (ops[idx].type === 'delete') deletes.push(ops[idx]);
      else inserts.push(ops[idx]);
      idx += 1;
    }

    const pairLen = Math.max(deletes.length, inserts.length);
    for (let k = 0; k < pairLen; k += 1) {
      const d = deletes[k];
      const ins = inserts[k];
      if (d) updateSection(d.leftText);
      else if (ins) updateSection(ins.rightText);

      if (d && ins) {
        rows.push({
          index: rows.length,
          kind: 'modified',
          leftLineNo: d.leftLineNo,
          leftText: d.leftText,
          rightLineNo: ins.rightLineNo,
          rightText: ins.rightText,
          section: currentSection,
        });
      } else if (d) {
        rows.push({
          index: rows.length,
          kind: 'removed',
          leftLineNo: d.leftLineNo,
          leftText: d.leftText,
          rightLineNo: null,
          rightText: '',
          section: currentSection,
        });
      } else if (ins) {
        rows.push({
          index: rows.length,
          kind: 'added',
          leftLineNo: null,
          leftText: '',
          rightLineNo: ins.rightLineNo,
          rightText: ins.rightText,
          section: currentSection,
        });
      }
    }
  }

  return rows;
}

function buildUnifiedDiffText(
  rows: SideBySideDiffRow[],
  leftTitle: string,
  rightTitle: string
): string {
  const out: string[] = [
    `--- a/${leftTitle}`,
    `+++ b/${rightTitle}`,
  ];
  rows.forEach((row) => {
    if (row.kind === 'unchanged') {
      out.push(`  ${row.leftText}`);
    } else if (row.kind === 'removed') {
      out.push(`- ${row.leftText}`);
    } else if (row.kind === 'added') {
      out.push(`+ ${row.rightText}`);
    } else {
      out.push(`- ${row.leftText}`);
      out.push(`+ ${row.rightText}`);
    }
  });
  return out.join('\n');
}

export const MikrotikBackupSchedulerModule: React.FC<MikrotikBackupSchedulerModuleProps> = ({
  token,
  role,
  companyName = 'ALOBD Ltd',
  onNotify,
  onRequireAuth,
}) => {
  const canConfigure = role === 'system' || role === 'admin';
  const canRotateKey = role === 'system';

  const [overview, setOverview] = useState<MikrotikBackupOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState<BackupTab>('scheduler');
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>('today');

  // Schedule form draft
  const [cadence, setCadence] = useState<BackupCadence>('daily');
  const [timeOfDayUtc, setTimeOfDayUtc] = useState('21:00');
  const [retentionCount, setRetentionCount] = useState('30');
  const [cloudProvider, setCloudProvider] = useState<CloudProvider>('Encrypted Cloud Vault (S3)');
  const [cloudBucket, setCloudBucket] = useState('isp-core-mikrotik-vault-bd');
  const [cloudPrefix, setCloudPrefix] = useState('routers/aes256/');
  const [includeSensitiveExport, setIncludeSensitiveExport] = useState(true);
  const [includeBinaryBackup, setIncludeBinaryBackup] = useState(true);
  const [autoPruneOldest, setAutoPruneOldest] = useState(true);
  const [autoDeleteExpiredArchives, setAutoDeleteExpiredArchives] = useState(true);
  const [maxRetentionDays, setMaxRetentionDays] = useState('365');
  const [selectedRouterIds, setSelectedRouterIds] = useState<string[]>([]);

  // 1-Click Backup options
  const [useZeroKnowledgePassphrase, setUseZeroKnowledgePassphrase] = useState(false);
  const [customPassphrase, setCustomPassphrase] = useState('');

  // Action busy states
  const [runningAll, setRunningAll] = useState(false);
  const [runningRouterId, setRunningRouterId] = useState<string | null>(null);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [rotatingKey, setRotatingKey] = useState(false);

  // Vault filter
  const [vaultSearch, setVaultSearch] = useState('');

  // Real-time router CPU, interface traffic & SFP optical power telemetry
  const [liveTelemetryEnabled, setLiveTelemetryEnabled] = useState(true);
  const [telemetryPolling, setTelemetryPolling] = useState(false);
  const [telemetryLastSampleAt, setTelemetryLastSampleAt] = useState<string | null>(null);
  const [telemetryHistory, setTelemetryHistory] = useState<Record<string, RouterTelemetryPoint[]>>(
    {}
  );
  const [onlyOpticalAlerts, setOnlyOpticalAlerts] = useState(false);
  const {
    thresholds: opticalThresholds,
    updateThresholds: updateOpticalThresholds,
    resetThresholds: resetOpticalThresholds,
    ackedMap: opticalAckedMap,
    toggleAcknowledge: toggleOpticalAcknowledge,
  } = useOpticalAlertThresholds();

  // Decryption / Preview Modal
  const [decryptTarget, setDecryptTarget] = useState<BackupSnapshot | null>(null);
  const [decryptPassphrase, setDecryptPassphrase] = useState('');
  const [decryptBusy, setDecryptBusy] = useState(false);
  const [decryptError, setDecryptError] = useState('');
  const [decryptedResult, setDecryptedResult] = useState<{
    plaintextRsc: string;
    encryptedBundleJson: string;
    sha256Verified: boolean;
  } | null>(null);
  const [copiedRsc, setCopiedRsc] = useState(false);
  const [copiedPushScript, setCopiedPushScript] = useState(false);

  // Side-by-Side Router Config Diff state
  const [compareLeftRouterId, setCompareLeftRouterId] = useState('');
  const [compareRightRouterId, setCompareRightRouterId] = useState('');
  const [compareLeftSnapId, setCompareLeftSnapId] = useState('');
  const [compareRightSnapId, setCompareRightSnapId] = useState('');
  const [compareLeftPassphrase, setCompareLeftPassphrase] = useState('');
  const [compareRightPassphrase, setCompareRightPassphrase] = useState('');
  const [compareBusy, setCompareBusy] = useState(false);
  const [compareError, setCompareError] = useState('');
  const [compareOnlyChanges, setCompareOnlyChanges] = useState(false);
  const [compareSectionFilter, setCompareSectionFilter] = useState('ALL');
  const [compareSearch, setCompareSearch] = useState('');
  const [compareResult, setCompareResult] = useState<{
    leftSnap: BackupSnapshot;
    rightSnap: BackupSnapshot;
    leftRsc: string;
    rightRsc: string;
    leftVerified: boolean;
    rightVerified: boolean;
  } | null>(null);

  const hydrateDraftFromOverview = useCallback((data: MikrotikBackupOverviewResponse) => {
    setCadence(data.schedule.cadence);
    setTimeOfDayUtc(data.schedule.timeOfDayUtc);
    setRetentionCount(String(data.schedule.retentionCount));
    setCloudProvider(data.schedule.cloudProvider);
    setCloudBucket(data.schedule.cloudBucket);
    setCloudPrefix(data.schedule.cloudPrefix);
    setIncludeSensitiveExport(data.schedule.includeSensitiveExport);
    setIncludeBinaryBackup(data.schedule.includeBinaryBackup);
    setAutoPruneOldest(data.schedule.autoPruneOldest);
    setAutoDeleteExpiredArchives(data.schedule.autoDeleteExpiredArchives ?? true);
    setMaxRetentionDays(String(data.schedule.maxRetentionDays ?? 365));
    setSelectedRouterIds(data.schedule.routerIds);
  }, []);

  const loadOverview = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError('');
    try {
      const data = await mikrotikBackupApi.getOverview(token);
      setOverview(data);
      hydrateDraftFromOverview(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load backup vault.');
    } finally {
      setLoading(false);
    }
  }, [token, hydrateDraftFromOverview]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const pollRouterTelemetry = useCallback(async () => {
    if (!token) return;
    setTelemetryPolling(true);
    try {
      const snap = await ispApi.getMikrotikThroughput(token);
      setTelemetryLastSampleAt(snap.sampledAt);
      setTelemetryHistory((prev) => {
        const next: Record<string, RouterTelemetryPoint[]> = { ...prev };
        Object.values(snap.routers || {}).forEach((rt) => {
          const point: RouterTelemetryPoint = {
            ts: snap.sampledAt,
            cpuPct: rt.cpuLoad,
            trafficUtilPct: rt.utilizationPct,
            rxMbps: rt.rxMbps,
            txMbps: rt.txMbps,
            totalMbps: rt.totalMbps,
            capacityMbps: rt.capacityMbps,
            wanInterface: rt.wanInterface || 'ether1',
            activeSessions: rt.activeSessions,
            packetRateKpps: rt.packetRateKpps,
            source: rt.source,
            optical: rt.optical,
          };

          const existing = next[rt.routerId] || [];
          if (existing.length === 0) {
            // Seed a brief 6-point baseline leading smoothly into the first live sample
            const baseMs = new Date(snap.sampledAt).getTime();
            const seeded: RouterTelemetryPoint[] = [];
            for (let i = 5; i >= 1; i -= 1) {
              const offsetWave = Math.sin(i * 1.15) * 2.5;
              const cpuSeed = Math.max(3, Math.min(98, Math.round(rt.cpuLoad - offsetWave)));
              const utilSeed = Math.max(
                1,
                Math.min(100, Math.round(rt.utilizationPct - Math.cos(i * 0.9) * 3))
              );
              const factor = rt.utilizationPct > 0 ? utilSeed / rt.utilizationPct : 1;
              seeded.push({
                ...point,
                ts: new Date(baseMs - i * 3000).toISOString(),
                cpuPct: cpuSeed,
                trafficUtilPct: utilSeed,
                rxMbps: Math.max(0, Number((rt.rxMbps * factor).toFixed(1))),
                txMbps: Math.max(0, Number((rt.txMbps * factor).toFixed(1))),
                totalMbps: Math.max(0, Number((rt.totalMbps * factor).toFixed(1))),
              });
            }
            next[rt.routerId] = [...seeded, point];
          } else {
            next[rt.routerId] = [...existing.slice(-(MAX_TELEMETRY_POINTS - 1)), point];
          }
        });
        return next;
      });
    } catch {
      // Keep existing telemetry buffer intact on transient poll error
    } finally {
      setTelemetryPolling(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    void pollRouterTelemetry();
    if (!liveTelemetryEnabled) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      void pollRouterTelemetry();
    }, 12000);
    return () => window.clearInterval(timer);
  }, [token, liveTelemetryEnabled, pollRouterTelemetry]);

  const fleetLiveSummary = useMemo(() => {
    const routers = overview?.routers || [];
    if (routers.length === 0) return null;
    let cpuSum = 0;
    let cpuCount = 0;
    let rxSum = 0;
    let txSum = 0;

    routers.forEach((r) => {
      const series = telemetryHistory[r.id];
      const latest = series && series.length > 0 ? series[series.length - 1] : null;
      if (latest) {
        cpuSum += latest.cpuPct;
        cpuCount += 1;
        rxSum += latest.rxMbps;
        txSum += latest.txMbps;
      }
    });

    if (cpuCount === 0) return null;
    return {
      avgCpuPct: Math.round(cpuSum / cpuCount),
      totalRxMbps: rxSum,
      totalTxMbps: txSum,
    };
  }, [overview, telemetryHistory]);

  const fleetOpticalEvaluations = useMemo(() => {
    const routers = overview?.routers || [];
    const byId: Record<
      string,
      {
        optical: OpticalSfpTelemetry;
        evaluation: ReturnType<typeof evaluateRouterOpticalAlert>;
      }
    > = {};
    let critical = 0;
    let warning = 0;
    let nominal = 0;

    routers.forEach((r, idx) => {
      const series = telemetryHistory[r.id];
      const latest = series && series.length > 0 ? series[series.length - 1] : null;
      const optical =
        latest?.optical ||
        buildFallbackRouterOptical(
          {
            id: r.id,
            status: r.status === 'Connected' ? 'Connected' : 'Staged / Offline',
            routerRole: r.routerRole as 'PPPoE NAS' | 'Core BGP' | 'Failover NAS' | undefined,
          },
          idx,
          routers.length
        );
      const evaluation = evaluateRouterOpticalAlert(optical, opticalThresholds);
      byId[r.id] = { optical, evaluation };
      if (evaluation.severity === 'critical') critical += 1;
      else if (evaluation.severity === 'warning') warning += 1;
      else nominal += 1;
    });

    return { byId, critical, warning, nominal };
  }, [overview, telemetryHistory, opticalThresholds]);

  // Auto-select two routers & their latest snapshots when overview loads
  useEffect(() => {
    if (!overview || overview.routers.length === 0) return;
    const validIds = new Set(overview.routers.map((r) => r.id));

    const nextLeftRouter =
      compareLeftRouterId && validIds.has(compareLeftRouterId)
        ? compareLeftRouterId
        : overview.routers[0].id;
    const nextRightRouter =
      compareRightRouterId && validIds.has(compareRightRouterId)
        ? compareRightRouterId
        : (overview.routers[1]?.id || overview.routers[0].id);

    if (nextLeftRouter !== compareLeftRouterId) setCompareLeftRouterId(nextLeftRouter);
    if (nextRightRouter !== compareRightRouterId) setCompareRightRouterId(nextRightRouter);

    const leftSnaps = overview.snapshots.filter((s) => s.routerId === nextLeftRouter);
    const rightSnaps = overview.snapshots.filter((s) => s.routerId === nextRightRouter);

    if (!compareLeftSnapId || !leftSnaps.some((s) => s.id === compareLeftSnapId)) {
      setCompareLeftSnapId(leftSnaps[0]?.id || '');
    }
    if (!compareRightSnapId || !rightSnaps.some((s) => s.id === compareRightSnapId)) {
      const preferredRight =
        nextLeftRouter === nextRightRouter && rightSnaps.length > 1
          ? rightSnaps[1].id
          : rightSnaps[0]?.id || '';
      setCompareRightSnapId(preferredRight);
    }
  }, [overview, compareLeftRouterId, compareRightRouterId, compareLeftSnapId, compareRightSnapId]);

  const filteredSnapshots = useMemo(() => {
    if (!overview) return [];
    const q = vaultSearch.trim().toLowerCase();
    if (!q) return overview.snapshots;
    return overview.snapshots.filter((s) =>
      `${s.routerName} ${s.routerHost} ${s.routerZone} ${s.fileName} ${s.keyFingerprint} ${s.cloudProvider} ${s.trigger} ${s.createdAt}`
        .toLowerCase()
        .includes(q)
    );
  }, [overview, vaultSearch]);

  const totalEncryptedBytes = useMemo(
    () => (overview?.snapshots || []).reduce((sum, s) => sum + s.encryptedBytes, 0),
    [overview]
  );

  const coveredRouterCount = useMemo(() => {
    if (!overview) return 0;
    return selectedRouterIds.length > 0 ? selectedRouterIds.length : overview.routers.length;
  }, [overview, selectedRouterIds]);

  const dailyReport = useMemo(() => {
    const snapshots = overview?.snapshots || [];
    const totalRouters = overview?.routers.length ?? 0;
    const now = new Date();
    const todayIso = now.toISOString().slice(0, 10);

    // Build rolling 7-day UTC calendar slots (newest first)
    const daySlots: Array<{
      dateIso: string;
      label: string;
      isToday: boolean;
      snapshots: BackupSnapshot[];
      verifiedCount: number;
      queuedCount: number;
      uniqueRouterCount: number;
      encryptedBytes: number;
      plaintextBytes: number;
      successRatePct: number | null;
    }> = [];

    for (let offset = 0; offset < 7; offset += 1) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - offset));
      const dateIso = d.toISOString().slice(0, 10);
      const daySnaps = snapshots.filter((s) => s.createdAt.slice(0, 10) === dateIso);
      const verifiedCount = daySnaps.filter(
        (s) => s.cloudSyncStatus === 'Synced & Verified' && Boolean(s.integrityVerifiedAt)
      ).length;
      const queuedCount = daySnaps.length - verifiedCount;
      const uniqueRouterCount = new Set(daySnaps.map((s) => s.routerId)).size;
      const encryptedBytes = daySnaps.reduce((sum, s) => sum + s.encryptedBytes, 0);
      const plaintextBytes = daySnaps.reduce((sum, s) => sum + s.plaintextBytes, 0);
      const successRatePct =
        daySnaps.length > 0 ? Math.round((verifiedCount / daySnaps.length) * 1000) / 10 : null;

      const label = d.toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        timeZone: 'UTC',
      });

      daySlots.push({
        dateIso,
        label,
        isToday: dateIso === todayIso,
        snapshots: daySnaps,
        verifiedCount,
        queuedCount,
        uniqueRouterCount,
        encryptedBytes,
        plaintextBytes,
        successRatePct,
      });
    }

    const sevenDaySet = new Set(daySlots.map((d) => d.dateIso));
    const scopedSnapshots =
      reportPeriod === 'today'
        ? snapshots.filter((s) => s.createdAt.slice(0, 10) === todayIso)
        : reportPeriod === '7d'
          ? snapshots.filter((s) => sevenDaySet.has(s.createdAt.slice(0, 10)))
          : snapshots;

    const scopedTotal = scopedSnapshots.length;
    const scopedVerified = scopedSnapshots.filter(
      (s) => s.cloudSyncStatus === 'Synced & Verified' && Boolean(s.integrityVerifiedAt)
    ).length;
    const scopedQueued = scopedTotal - scopedVerified;
    const scopedEncryptedBytes = scopedSnapshots.reduce((sum, s) => sum + s.encryptedBytes, 0);
    const scopedPlaintextBytes = scopedSnapshots.reduce((sum, s) => sum + s.plaintextBytes, 0);
    const scopedRoutersCovered = new Set(scopedSnapshots.map((s) => s.routerId)).size;
    const autoTriggerCount = scopedSnapshots.filter((s) => s.trigger === 'Auto-Schedule').length;
    const manualTriggerCount = scopedTotal - autoTriggerCount;

    const successRatePct =
      scopedTotal > 0 ? Math.round((scopedVerified / scopedTotal) * 1000) / 10 : 0;
    const fleetCoveragePct =
      totalRouters > 0 ? Math.round((scopedRoutersCovered / totalRouters) * 1000) / 10 : 0;
    const avgArchiveBytes = scopedTotal > 0 ? Math.round(scopedEncryptedBytes / scopedTotal) : 0;
    const encryptionOverheadBytes = Math.max(0, scopedEncryptedBytes - scopedPlaintextBytes);
    const maxDayBytes = Math.max(1, ...daySlots.map((d) => d.encryptedBytes));

    return {
      todayIso,
      daySlots,
      maxDayBytes,
      totalRouters,
      scopedTotal,
      scopedVerified,
      scopedQueued,
      scopedEncryptedBytes,
      scopedPlaintextBytes,
      encryptionOverheadBytes,
      avgArchiveBytes,
      scopedRoutersCovered,
      autoTriggerCount,
      manualTriggerCount,
      successRatePct,
      fleetCoveragePct,
    };
  }, [overview, reportPeriod]);

  const handleExportDailyReportCsv = () => {
    const header = [
      'Date (UTC)',
      'Snapshots',
      'Verified & Synced',
      'Queued / Unverified',
      'Routers Backed Up',
      'Success Rate (%)',
      'Encrypted Archive Bytes',
      'Raw Plaintext Bytes',
    ];
    const rows = dailyReport.daySlots.map((d) => [
      d.dateIso,
      String(d.snapshots.length),
      String(d.verifiedCount),
      String(d.queuedCount),
      String(d.uniqueRouterCount),
      d.successRatePct !== null ? d.successRatePct.toFixed(1) : 'N/A',
      String(d.encryptedBytes),
      String(d.plaintextBytes),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    downloadTextFile(`mikrotik-daily-backup-summary-${dailyReport.todayIso}.csv`, csv);
    onNotify?.('Exported 7-day MikroTik backup summary report (CSV).', 'success');
  };

  const animatedSuccessRate = useAnimatedNumber(
    dailyReport.scopedTotal > 0 ? dailyReport.successRatePct : 0,
    460
  );
  const animatedFleetCoverage = useAnimatedNumber(dailyReport.fleetCoveragePct, 460);
  const animatedEncryptedBytes = useAnimatedNumber(dailyReport.scopedEncryptedBytes, 420);
  const periodIndex = reportPeriod === 'today' ? 0 : reportPeriod === '7d' ? 1 : 2;
  const successGaugeTone: RadialProgressGaugeProps['tone'] =
    dailyReport.scopedTotal === 0
      ? 'slate'
      : dailyReport.successRatePct >= 95
        ? 'emerald'
        : dailyReport.successRatePct >= 75
          ? 'amber'
          : 'rose';
  const successStatusText =
    dailyReport.scopedTotal === 0
      ? 'Awaiting Run'
      : dailyReport.successRatePct >= 95
        ? 'Nominal'
        : dailyReport.successRatePct >= 75
          ? 'Attention'
          : 'Degraded';
  const rawPayloadRatio =
    dailyReport.scopedEncryptedBytes > 0
      ? Math.min(1, dailyReport.scopedPlaintextBytes / dailyReport.scopedEncryptedBytes)
      : 0;

  const handleOneClickBackup = async (specificRouterIds?: string[]) => {
    if (!token) {
      onRequireAuth?.();
      return;
    }
    if (useZeroKnowledgePassphrase && customPassphrase.trim().length < 8) {
      onNotify?.('Zero-Knowledge passphrase must be at least 8 characters.', 'error');
      return;
    }

    const isSingle = Boolean(specificRouterIds && specificRouterIds.length === 1);
    if (isSingle) setRunningRouterId(specificRouterIds![0]);
    else setRunningAll(true);

    try {
      const targetIds =
        specificRouterIds || (selectedRouterIds.length > 0 ? selectedRouterIds : undefined);
      const res = await mikrotikBackupApi.runNow(token, {
        routerIds: targetIds,
        customPassphrase: useZeroKnowledgePassphrase ? customPassphrase.trim() : undefined,
      });
      setOverview(res.overview);
      onNotify?.(res.message, 'success');
      if (useZeroKnowledgePassphrase) {
        setCustomPassphrase('');
      }
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : '1-Click AES-256 backup failed.', 'error');
    } finally {
      setRunningAll(false);
      setRunningRouterId(null);
    }
  };

  const handleToggleSchedulerEnabled = async () => {
    if (!token || !overview) return;
    setSavingSchedule(true);
    try {
      const res = await mikrotikBackupApi.updateSchedule(token, {
        enabled: !overview.schedule.enabled,
      });
      setOverview(res.overview);
      hydrateDraftFromOverview(res.overview);
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to toggle scheduler.', 'error');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingSchedule(true);
    try {
      const res = await mikrotikBackupApi.updateSchedule(token, {
        cadence,
        timeOfDayUtc,
        retentionCount: Math.max(1, Math.min(180, Number(retentionCount) || 30)),
        cloudProvider,
        cloudBucket: cloudBucket.trim(),
        cloudPrefix: cloudPrefix.trim(),
        includeSensitiveExport,
        includeBinaryBackup,
        autoPruneOldest,
        autoDeleteExpiredArchives,
        maxRetentionDays: Math.max(1, Math.min(3650, Math.round(Number(maxRetentionDays) || 365))),
        routerIds: selectedRouterIds,
      });
      setOverview(res.overview);
      hydrateDraftFromOverview(res.overview);
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to save schedule.', 'error');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleToggleRouterInSchedule = (routerId: string) => {
    if (!overview) return;
    // Empty selectedRouterIds means ALL routers. Convert to explicit selection on first toggle.
    const currentSet = new Set(
      selectedRouterIds.length > 0 ? selectedRouterIds : overview.routers.map((r) => r.id)
    );
    if (currentSet.has(routerId)) {
      if (currentSet.size <= 1) {
        onNotify?.('Keep at least one MikroTik router in the backup schedule.', 'error');
        return;
      }
      currentSet.delete(routerId);
    } else {
      currentSet.add(routerId);
    }
    const nextArr = Array.from(currentSet);
    setSelectedRouterIds(nextArr.length === overview.routers.length ? [] : nextArr);
  };

  const handleVerifySnapshot = async (snap: BackupSnapshot) => {
    if (!token) return;
    setVerifyingId(snap.id);
    try {
      const res = await mikrotikBackupApi.verifySnapshot(token, snap.id);
      setOverview(res.overview);
      onNotify?.(res.message, res.ciphertextChecksumMatch && res.gcmTagVerified ? 'success' : 'error');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Integrity verification failed.', 'error');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleOpenDecryptModal = async (snap: BackupSnapshot) => {
    setDecryptTarget(snap);
    setDecryptPassphrase('');
    setDecryptError('');
    setDecryptedResult(null);
    setCopiedRsc(false);

    if (snap.keyMode === 'Server Vault Key' && token && canConfigure) {
      setDecryptBusy(true);
      try {
        const res = await mikrotikBackupApi.decryptSnapshot(token, snap.id);
        setOverview(res.overview);
        setDecryptedResult({
          plaintextRsc: res.plaintextRsc,
          encryptedBundleJson: res.encryptedBundleJson,
          sha256Verified: res.sha256Verified,
        });
      } catch (err) {
        setDecryptError(err instanceof Error ? err.message : 'Failed to decrypt backup archive.');
      } finally {
        setDecryptBusy(false);
      }
    }
  };

  const handleDecryptWithPassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !decryptTarget) return;
    setDecryptBusy(true);
    setDecryptError('');
    try {
      const res = await mikrotikBackupApi.decryptSnapshot(
        token,
        decryptTarget.id,
        decryptPassphrase.trim()
      );
      setOverview(res.overview);
      setDecryptedResult({
        plaintextRsc: res.plaintextRsc,
        encryptedBundleJson: res.encryptedBundleJson,
        sha256Verified: res.sha256Verified,
      });
      onNotify?.(`Decrypted ${decryptTarget.fileName} with verified AES-256-GCM tag.`, 'success');
    } catch (err) {
      setDecryptError(err instanceof Error ? err.message : 'Decryption failed.');
    } finally {
      setDecryptBusy(false);
    }
  };

  const handleDeleteSnapshot = async (snap: BackupSnapshot) => {
    if (!token) return;
    try {
      const res = await mikrotikBackupApi.deleteSnapshot(token, snap.id);
      setOverview(res.overview);
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to delete snapshot.', 'error');
    }
  };

  const handleRotateVaultKey = async () => {
    if (!token) return;
    setRotatingKey(true);
    try {
      const res = await mikrotikBackupApi.rotateKey(token);
      setOverview(res.overview);
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Key rotation failed.', 'error');
    } finally {
      setRotatingKey(false);
    }
  };

  const leftRouterSnapshots = useMemo(
    () => (overview?.snapshots || []).filter((s) => s.routerId === compareLeftRouterId),
    [overview, compareLeftRouterId]
  );

  const rightRouterSnapshots = useMemo(
    () => (overview?.snapshots || []).filter((s) => s.routerId === compareRightRouterId),
    [overview, compareRightRouterId]
  );

  const selectedLeftSnapshot = useMemo(
    () => leftRouterSnapshots.find((s) => s.id === compareLeftSnapId) || null,
    [leftRouterSnapshots, compareLeftSnapId]
  );

  const selectedRightSnapshot = useMemo(
    () => rightRouterSnapshots.find((s) => s.id === compareRightSnapId) || null,
    [rightRouterSnapshots, compareRightSnapId]
  );

  const handleSwapCompareSides = () => {
    setCompareLeftRouterId(compareRightRouterId);
    setCompareRightRouterId(compareLeftRouterId);
    setCompareLeftSnapId(compareRightSnapId);
    setCompareRightSnapId(compareLeftSnapId);
    setCompareLeftPassphrase(compareRightPassphrase);
    setCompareRightPassphrase(compareLeftPassphrase);
    if (compareResult) {
      setCompareResult({
        leftSnap: compareResult.rightSnap,
        rightSnap: compareResult.leftSnap,
        leftRsc: compareResult.rightRsc,
        rightRsc: compareResult.leftRsc,
        leftVerified: compareResult.rightVerified,
        rightVerified: compareResult.leftVerified,
      });
    }
  };

  const handleRunSideBySideCompare = async () => {
    if (!token || !overview) return;
    if (!canConfigure) {
      onNotify?.('Only Head of Operations or System Engineer can decrypt and compare configs.', 'error');
      return;
    }
    if (!compareLeftRouterId || !compareRightRouterId) {
      setCompareError('Select both Router A and Router B to compare.');
      return;
    }

    setCompareBusy(true);
    setCompareError('');
    try {
      let currentOverview = overview;
      let leftSnap = currentOverview.snapshots.find((s) => s.id === compareLeftSnapId) || null;
      let rightSnap = currentOverview.snapshots.find((s) => s.id === compareRightSnapId) || null;

      // If either selected router has no encrypted snapshot yet, create fresh AES-256 backups on-demand
      const missingRouterIds: string[] = [];
      if (!leftSnap) missingRouterIds.push(compareLeftRouterId);
      if (!rightSnap && !missingRouterIds.includes(compareRightRouterId)) {
        missingRouterIds.push(compareRightRouterId);
      }

      if (missingRouterIds.length > 0) {
        const backupRes = await mikrotikBackupApi.runNow(token, { routerIds: missingRouterIds });
        currentOverview = backupRes.overview;
        setOverview(currentOverview);
        if (!leftSnap) {
          leftSnap =
            currentOverview.snapshots.find((s) => s.routerId === compareLeftRouterId) || null;
          if (leftSnap) setCompareLeftSnapId(leftSnap.id);
        }
        if (!rightSnap) {
          rightSnap =
            currentOverview.snapshots.find((s) => s.routerId === compareRightRouterId) || null;
          if (rightSnap) setCompareRightSnapId(rightSnap.id);
        }
      }

      if (!leftSnap || !rightSnap) {
        throw new Error('Unable to locate encrypted snapshots for both selected routers.');
      }

      if (leftSnap.keyMode === 'Custom Passphrase' && !compareLeftPassphrase.trim()) {
        throw new Error(`Enter the Zero-Knowledge passphrase for ${leftSnap.routerName} (Router A).`);
      }
      if (rightSnap.keyMode === 'Custom Passphrase' && !compareRightPassphrase.trim()) {
        throw new Error(`Enter the Zero-Knowledge passphrase for ${rightSnap.routerName} (Router B).`);
      }

      const [decA, decB] = await Promise.all([
        mikrotikBackupApi.decryptSnapshot(
          token,
          leftSnap.id,
          leftSnap.keyMode === 'Custom Passphrase' ? compareLeftPassphrase.trim() : undefined
        ),
        mikrotikBackupApi.decryptSnapshot(
          token,
          rightSnap.id,
          rightSnap.keyMode === 'Custom Passphrase' ? compareRightPassphrase.trim() : undefined
        ),
      ]);

      setOverview(decB.overview);
      setCompareResult({
        leftSnap,
        rightSnap,
        leftRsc: decA.plaintextRsc,
        rightRsc: decB.plaintextRsc,
        leftVerified: decA.sha256Verified,
        rightVerified: decB.sha256Verified,
      });
      setCompareSectionFilter('ALL');
      onNotify?.(
        `Compared AES-256 verified configs: ${leftSnap.routerName} vs ${rightSnap.routerName}.`,
        'success'
      );
    } catch (err) {
      setCompareError(err instanceof Error ? err.message : 'Side-by-side comparison failed.');
    } finally {
      setCompareBusy(false);
    }
  };

  const diffRows = useMemo(() => {
    if (!compareResult) return [];
    return computeSideBySideDiff(compareResult.leftRsc, compareResult.rightRsc);
  }, [compareResult]);

  const diffStats = useMemo(() => {
    let unchanged = 0;
    let modified = 0;
    let added = 0;
    let removed = 0;
    const sectionCounts = new Map<string, { total: number; changed: number }>();

    diffRows.forEach((row) => {
      if (row.kind === 'unchanged') unchanged += 1;
      else if (row.kind === 'modified') modified += 1;
      else if (row.kind === 'added') added += 1;
      else removed += 1;

      const entry = sectionCounts.get(row.section) || { total: 0, changed: 0 };
      entry.total += 1;
      if (row.kind !== 'unchanged') entry.changed += 1;
      sectionCounts.set(row.section, entry);
    });

    const total = diffRows.length;
    const changedTotal = modified + added + removed;
    const matchPct = total > 0 ? Math.round((unchanged / total) * 1000) / 10 : 100;

    return {
      total,
      unchanged,
      modified,
      added,
      removed,
      changedTotal,
      matchPct,
      sections: Array.from(sectionCounts.entries()).map(([name, counts]) => ({
        name,
        ...counts,
      })),
    };
  }, [diffRows]);

  const visibleDiffRows = useMemo(() => {
    const q = compareSearch.trim().toLowerCase();
    return diffRows.filter((row) => {
      if (compareOnlyChanges && row.kind === 'unchanged') return false;
      if (compareSectionFilter !== 'ALL' && row.section !== compareSectionFilter) return false;
      if (q) {
        const hay = `${row.leftText} ${row.rightText} ${row.section}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [diffRows, compareOnlyChanges, compareSectionFilter, compareSearch]);

  const handleExportUnifiedDiff = () => {
    if (!compareResult) return;
    const diffText = buildUnifiedDiffText(
      diffRows,
      `${compareResult.leftSnap.routerName}-${compareResult.leftSnap.fileName.replace(/\.enc$/, '')}`,
      `${compareResult.rightSnap.routerName}-${compareResult.rightSnap.fileName.replace(/\.enc$/, '')}`
    );
    const leftSlug = compareResult.leftSnap.routerName.replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase();
    const rightSlug = compareResult.rightSnap.routerName.replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase();
    downloadTextFile(`mikrotik-diff-${leftSlug}-vs-${rightSlug}.diff`, diffText);
    onNotify?.('Exported unified RouterOS configuration diff (.diff).', 'success');
  };

  const companionRouterOsScript = useMemo(() => {
    const interval =
      cadence === 'hourly'
        ? '1h'
        : cadence === '6h'
          ? '6h'
          : cadence === '12h'
            ? '12h'
            : cadence === 'weekly'
              ? '7d'
              : '1d';
    const exportFlag = includeSensitiveExport ? 'show-sensitive' : 'hide-sensitive';

    return [
      `# ========================================================================`,
      `# ${companyName} — MikroTik Companion Auto-Backup & AES-256 Vault Sync`,
      `# Cloud Target: ${cloudProvider} (${cloudBucket}/${cloudPrefix})`,
      `# ========================================================================`,
      `/system script remove [find name="fc-aes256-backup"]`,
      `/system script add name="fc-aes256-backup" policy=read,write,policy,sensitive source={`,
      `  :local id [/system identity get name];`,
      `  :local rscFile ($id . "-auto.rsc");`,
      `  /export ${exportFlag} file=$rscFile;`,
      ...(includeBinaryBackup
        ? [`  /system backup save name=($id . "-auto") encryption=aes-sha256;`]
        : []),
      `  :delay 3s;`,
      `  :log info ("ALOBD Ltd AES-256 Backup staged locally: " . $rscFile);`,
      `}`,
      ``,
      `/system scheduler remove [find name="fc-aes256-backup-sched"]`,
      `/system scheduler add name="fc-aes256-backup-sched" interval=${interval} start-time=${timeOfDayUtc}:00 on-event="fc-aes256-backup" policy=read,write,policy,sensitive comment="Managed by ${companyName} AES-256 Cloud Vault"`,
    ].join('\n');
  }, [companyName, cadence, timeOfDayUtc, cloudProvider, cloudBucket, cloudPrefix, includeSensitiveExport, includeBinaryBackup]);

  if (!token) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-8 text-center">
        <Lock className="mx-auto h-8 w-8 text-cyan-400" />
        <h2 className="mt-3 text-base font-semibold text-slate-100">
          Authentication Required for AES-256 Backup Vault
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Sign in as Head of Operations, System Engineer, or NOC to schedule encrypted MikroTik
          backups and inspect the cloud vault.
        </p>
        {onRequireAuth && (
          <button
            type="button"
            onClick={onRequireAuth}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Sign In to Portal
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Bar with 1-Click Primary Actions */}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-400">
            MikroTik Core Automation · Authenticated AES-256-GCM Cloud Vault
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            MikroTik Automated Backup Scheduler &amp; AES-256 Vault
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Run 1-click encrypted RouterOS `.rsc` &amp; binary backups across your entire MikroTik
            pool, automate scheduled off-peak snapshots with retention pruning, and verify SHA-256 +
            AES-256-GCM integrity before decrypting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {canConfigure && overview && (
            <button
              type="button"
              disabled={savingSchedule}
              onClick={handleToggleSchedulerEnabled}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                overview.schedule.enabled
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
              }`}
            >
              {overview.schedule.enabled ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  Pause Scheduler
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Enable Scheduler
                </>
              )}
            </button>
          )}

          {canRotateKey && (
            <button
              type="button"
              disabled={rotatingKey}
              onClick={handleRotateVaultKey}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-cyan-200 disabled:opacity-50"
            >
              <RotateCw className={`h-3.5 w-3.5 ${rotatingKey ? 'animate-spin' : ''}`} />
              Rotate AES-256 Key
            </button>
          )}

          <button
            type="button"
            disabled={runningAll || loading}
            onClick={() => handleOneClickBackup()}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-50"
          >
            {runningAll ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Lock className="h-4 w-4" />
            )}
            {runningAll ? 'Encrypting & Uploading...' : '1-Click Backup All Routers'}
          </button>
        </div>
      </div>

      {loadError && (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="rounded border border-rose-400/40 px-2.5 py-1 font-semibold hover:bg-rose-500/20"
          >
            Retry
          </button>
        </div>
      )}

      {/* 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-900/75 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Auto-Backup Scheduler</div>
          <div
            className={`mt-2 font-mono text-xl font-bold ${
              overview?.schedule.enabled ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {overview?.schedule.enabled ? 'Active' : 'Paused'} ·{' '}
            {(overview?.schedule.cadence || cadence).toUpperCase()}
          </div>
          <div className="mt-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
            Next Run: {formatTimestamp(overview?.schedule.nextRunAt || null)}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">AES-256 Cloud Archives</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {overview?.snapshots.length ?? 0} Snapshots
          </div>
          <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
            Vault Size {formatBytes(totalEncryptedBytes)} · Retain{' '}
            {overview?.schedule.retentionCount ?? 30} ·{' '}
            {(overview?.schedule.autoDeleteExpiredArchives ?? true)
              ? `Auto-Delete > ${overview?.schedule.maxRetentionDays ?? 365}d`
              : 'No Age Limit'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Covered MikroTik Fleet</div>
          <div className="mt-2 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {coveredRouterCount} / {overview?.routers.length ?? 0} Routers
          </div>
          <div className="mt-1.5 truncate text-xs text-slate-400">
            Target: {overview?.schedule.cloudProvider || cloudProvider}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Encryption &amp; Key Version</div>
          <div className="mt-2 font-mono text-lg font-bold text-slate-100 tabular-nums">
            AES-256-GCM · v{overview?.schedule.keyVersion ?? 1}
          </div>
          <div className="mt-1.5 font-mono text-[11px] text-emerald-400">
            {overview?.schedule.keyFingerprint || 'KV1-PENDING'} ·{' '}
            {overview?.schedule.envKeyConfigured ? 'ENV Key Active' : 'Server Vault Key'}
          </div>
        </div>
      </div>

      {/* Daily Backup Status Summary Report Card */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/75 transition-colors duration-200">
        <div className="flex flex-col gap-3 border-b border-slate-800 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                Daily Backup Status Summary Report
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              UTC Date {dailyReport.todayIso} · {overview?.schedule.cloudProvider || cloudProvider} ·{' '}
              <span className="font-mono tabular-nums text-slate-300">
                {dailyReport.scopedTotal}
              </span>{' '}
              snapshot{dailyReport.scopedTotal === 1 ? '' : 's'} in selected window
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Report period"
              className="relative grid grid-cols-3 rounded-lg border border-slate-800 bg-slate-950 p-1"
            >
              {/* Smooth sliding indicator */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-md bg-slate-800 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
                style={{ transform: `translateX(${periodIndex * 100}%)` }}
              />
              {(
                [
                  { id: 'today', label: 'Today' },
                  { id: '7d', label: '7 Days' },
                  { id: 'all', label: 'All Vault' },
                ] as Array<{ id: ReportPeriod; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setReportPeriod(opt.id)}
                  className={`relative z-10 whitespace-nowrap rounded-md px-3 py-1 text-[11px] font-medium transition-colors duration-150 ${
                    reportPeriod === opt.id
                      ? 'text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportDailyReportCsv}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-[11px] font-medium text-slate-200 transition-colors duration-150 hover:border-cyan-500/50 hover:text-cyan-200"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-800 xl:grid-cols-12 xl:divide-x xl:divide-y-0">
          {/* Left 5 cols: Radial Progress Gauges & Archive Storage Footprint */}
          <div className="flex flex-col divide-y divide-slate-800 xl:col-span-5">
            {/* Dual Radial Gauges */}
            <div className="grid grid-cols-1 divide-y divide-slate-800 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <div className="flex items-center gap-4 p-5">
                <RadialProgressGauge
                  percent={dailyReport.scopedTotal > 0 ? dailyReport.successRatePct : 0}
                  tone={successGaugeTone}
                  centerLabel={
                    dailyReport.scopedTotal > 0 ? `${animatedSuccessRate.toFixed(0)}%` : '—'
                  }
                  centerSubLabel={successStatusText}
                  ariaLabel="Backup verification success rate"
                />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-400">Backup Success Rate</div>
                  <div
                    className={`mt-1 font-mono text-lg font-bold tabular-nums transition-colors duration-300 ${
                      dailyReport.scopedTotal === 0
                        ? 'text-slate-400'
                        : dailyReport.successRatePct >= 95
                          ? 'text-emerald-400'
                          : dailyReport.successRatePct >= 75
                            ? 'text-amber-400'
                            : 'text-rose-400'
                    }`}
                  >
                    {dailyReport.scopedTotal > 0
                      ? `${animatedSuccessRate.toFixed(1)}%`
                      : '0.0%'}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                    {dailyReport.scopedTotal > 0
                      ? `${dailyReport.scopedVerified} Verified · ${dailyReport.scopedQueued} Queued`
                      : 'No backups in window'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 p-5">
                <RadialProgressGauge
                  percent={dailyReport.fleetCoveragePct}
                  tone={dailyReport.scopedRoutersCovered > 0 ? 'cyan' : 'slate'}
                  centerLabel={`${animatedFleetCoverage.toFixed(0)}%`}
                  centerSubLabel={`${dailyReport.scopedRoutersCovered}/${dailyReport.totalRouters}`}
                  ariaLabel="MikroTik fleet backup coverage"
                />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-400">Fleet Coverage</div>
                  <div className="mt-1 font-mono text-lg font-bold text-cyan-300 tabular-nums">
                    {dailyReport.scopedRoutersCovered} / {dailyReport.totalRouters}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                    {dailyReport.autoTriggerCount} Auto · {dailyReport.manualTriggerCount} Manual
                  </div>
                </div>
              </div>
            </div>

            {/* Encrypted Archive Size & Payload Proportion Strip */}
            <div className="flex-1 p-5">
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-slate-400">
                    Total Encrypted Archive Size
                  </div>
                  <div className="mt-1.5 font-mono text-2xl font-bold text-slate-100 tabular-nums">
                    {formatBytes(Math.round(animatedEncryptedBytes))}
                  </div>
                </div>
                <div className="text-right font-mono text-[11px] tabular-nums">
                  <div className="text-cyan-300">
                    Raw `.rsc` {formatBytes(dailyReport.scopedPlaintextBytes)}
                  </div>
                  <div className="mt-0.5 text-slate-500">
                    GCM Overhead +{formatBytes(dailyReport.encryptionOverheadBytes)}
                  </div>
                </div>
              </div>

              {/* Smooth compositor-driven payload vs encryption overhead proportion bar */}
              <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div className="relative h-full w-full">
                  <div
                    className="absolute inset-0 origin-left rounded-full bg-emerald-500/45 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
                    style={{
                      transform: `scaleX(${dailyReport.scopedEncryptedBytes > 0 ? 1 : 0})`,
                    }}
                  />
                  <div
                    className="absolute inset-0 origin-left rounded-full bg-cyan-400 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
                    style={{ transform: `scaleX(${rawPayloadRatio})` }}
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 tabular-nums">
                <span>
                  Avg {formatBytes(dailyReport.avgArchiveBytes)}/snapshot · Full Vault{' '}
                  {formatBytes(totalEncryptedBytes)}
                </span>
                <span className="font-mono text-slate-500">
                  Last Run {formatTimestamp(overview?.schedule.lastRunAt || null)}
                </span>
              </div>
            </div>
          </div>

          {/* Right 7 cols: 7-Day Rolling Daily Status Breakdown */}
          <div className="overflow-x-auto xl:col-span-7">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3">
              <span className="text-xs font-medium text-slate-300">
                7-Day Daily Backup Rollup (UTC)
              </span>
              {dailyReport.scopedTotal === 0 ? (
                <button
                  type="button"
                  disabled={runningAll || loading}
                  onClick={() => handleOneClickBackup()}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 transition-colors duration-150 hover:bg-cyan-500/20 disabled:opacity-50"
                >
                  <Lock className="h-3 w-3" />
                  Run Today&apos;s Backup
                </button>
              ) : (
                <span className="text-[11px] text-slate-500">
                  Click any active date to inspect its archives in Vault
                </span>
              )}
            </div>

            <table className="w-full min-w-[540px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                  <th className="px-5 py-2.5">Date (UTC)</th>
                  <th className="px-4 py-2.5 text-right">Runs / Routers</th>
                  <th className="px-4 py-2.5">Success Rate</th>
                  <th className="px-5 py-2.5 text-right">Encrypted Size</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {dailyReport.daySlots.map((day) => {
                  const hasRuns = day.snapshots.length > 0;
                  const sizeScale = hasRuns
                    ? Math.max(0.08, day.encryptedBytes / dailyReport.maxDayBytes)
                    : 0;
                  const successScale =
                    hasRuns && day.successRatePct !== null ? day.successRatePct / 100 : 0;

                  return (
                    <tr
                      key={day.dateIso}
                      onClick={() => {
                        if (!hasRuns) return;
                        setVaultSearch(day.dateIso);
                        setActiveTab('vault');
                      }}
                      className={`transition-colors duration-150 ${
                        hasRuns
                          ? 'cursor-pointer hover:bg-slate-800/45'
                          : 'hover:bg-slate-800/20'
                      }`}
                    >
                      <td className="px-5 py-2.5 font-mono text-[11px] text-slate-200 tabular-nums">
                        <span>{day.label}</span>
                        {day.isToday && (
                          <span className="ml-2 font-sans text-[11px] font-medium text-cyan-400">
                            · Today
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-[11px] text-slate-300 tabular-nums">
                        {hasRuns ? (
                          <span>
                            {day.snapshots.length} run{day.snapshots.length === 1 ? '' : 's'} ·{' '}
                            {day.uniqueRouterCount}/{dailyReport.totalRouters}
                          </span>
                        ) : (
                          <span className="text-slate-600">No runs</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {hasRuns && day.successRatePct !== null ? (
                          <div className="flex items-center gap-2.5">
                            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-800">
                              <div
                                className={`h-full w-full origin-left rounded-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
                                  day.successRatePct >= 95
                                    ? 'bg-emerald-400'
                                    : day.successRatePct >= 75
                                      ? 'bg-amber-400'
                                      : 'bg-rose-400'
                                }`}
                                style={{ transform: `scaleX(${successScale})` }}
                              />
                            </div>
                            <span
                              className={`font-mono text-[11px] font-semibold tabular-nums ${
                                day.successRatePct >= 95
                                  ? 'text-emerald-400'
                                  : day.successRatePct >= 75
                                    ? 'text-amber-400'
                                    : 'text-rose-400'
                              }`}
                            >
                              {day.successRatePct.toFixed(0)}% Verified
                            </span>
                          </div>
                        ) : (
                          <span className="font-mono text-[11px] text-slate-600">—</span>
                        )}
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        {hasRuns ? (
                          <div className="inline-flex items-center justify-end gap-2.5">
                            <div className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-slate-800 sm:block">
                              <div
                                className="h-full w-full origin-left rounded-full bg-cyan-400/85 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
                                style={{ transform: `scaleX(${sizeScale})` }}
                              />
                            </div>
                            <span className="font-mono text-[11px] font-medium text-slate-200 tabular-nums">
                              {formatBytes(day.encryptedBytes)}
                            </span>
                          </div>
                        ) : (
                          <span className="font-mono text-[11px] text-slate-600">0 B</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Segmented Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('scheduler')}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'scheduler'
              ? 'bg-slate-800 text-cyan-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <CalendarClock className="h-3.5 w-3.5" />
          1-Click Scheduler &amp; Fleet
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('vault')}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'vault'
              ? 'bg-slate-800 text-cyan-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Cloud className="h-3.5 w-3.5" />
          AES-256 Encrypted Vault ({overview?.snapshots.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('compare')}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'compare'
              ? 'bg-slate-800 text-cyan-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <GitCompare className="h-3.5 w-3.5" />
          Side-by-Side Config Diff
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('script-audit')}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'script-audit'
              ? 'bg-slate-800 text-cyan-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <History className="h-3.5 w-3.5" />
          RouterOS Script &amp; Audit Log ({overview?.auditLogs.length ?? 0})
        </button>
      </div>

      {/* TAB 1: SCHEDULER POLICY & ROUTER FLEET */}
      {activeTab === 'scheduler' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left 5 cols: Schedule Policy Form */}
          <form
            onSubmit={handleSaveSchedule}
            className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/75 p-5 text-xs xl:col-span-5"
          >
            <div className="border-b border-slate-800 pb-3">
              <h2 className="text-sm font-semibold text-slate-100">
                Automated Schedule &amp; Cloud Encryption Policy
              </h2>
              <p className="mt-0.5 text-slate-400">
                Server scheduler ticks every 60s and encrypts RouterOS exports with AES-256-GCM
                before vault storage.
              </p>
            </div>

            <div>
              <label className="block font-medium text-slate-300">Backup Cadence</label>
              <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {CADENCE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={!canConfigure}
                    onClick={() => setCadence(opt.value)}
                    className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                      cadence === opt.value
                        ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-200'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <div className="font-semibold">{opt.label}</div>
                    <div className="text-[10px] opacity-80">{opt.detail}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-300">Run Time (UTC)</label>
                <input
                  type="time"
                  disabled={!canConfigure}
                  value={timeOfDayUtc}
                  onChange={(e) => setTimeOfDayUtc(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300">Retention Limit (Snapshots)</label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  disabled={!canConfigure}
                  value={retentionCount}
                  onChange={(e) => setRetentionCount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-300">Cloud Storage Vault Target</label>
              <select
                disabled={!canConfigure}
                value={cloudProvider}
                onChange={(e) => setCloudProvider(e.target.value as CloudProvider)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                {CLOUD_PROVIDERS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-300">Cloud Bucket Name</label>
                <input
                  type="text"
                  disabled={!canConfigure}
                  value={cloudBucket}
                  onChange={(e) => setCloudBucket(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300">Object Key Prefix</label>
                <input
                  type="text"
                  disabled={!canConfigure}
                  value={cloudPrefix}
                  onChange={(e) => setCloudPrefix(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-800 pt-3">
              <label className="flex cursor-pointer items-center gap-2.5 text-slate-300">
                <input
                  type="checkbox"
                  disabled={!canConfigure}
                  checked={includeSensitiveExport}
                  onChange={(e) => setIncludeSensitiveExport(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-950 text-cyan-500"
                />
                Include `show-sensitive` PPPoE / WireGuard secrets (encrypted inside AES-256-GCM)
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 text-slate-300">
                <input
                  type="checkbox"
                  disabled={!canConfigure}
                  checked={includeBinaryBackup}
                  onChange={(e) => setIncludeBinaryBackup(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-950 text-cyan-500"
                />
                Stage companion RouterOS encrypted `.backup` binary snapshot
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 text-slate-300">
                <input
                  type="checkbox"
                  disabled={!canConfigure}
                  checked={autoPruneOldest}
                  onChange={(e) => setAutoPruneOldest(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-950 text-cyan-500"
                />
                Auto-prune oldest archives once snapshot count cap is exceeded
              </label>
            </div>

            {/* Automated Age-Based Cloud Archive Expiration (365-Day Retention Policy) */}
            {(() => {
              const effectiveDays = Math.max(
                1,
                Math.min(3650, Math.round(Number(maxRetentionDays) || 365))
              );
              const cutoffDateIso = new Date(
                Date.now() - effectiveDays * 24 * 60 * 60 * 1000
              )
                .toISOString()
                .slice(0, 10);
              const cutoffMs = Date.now() - effectiveDays * 24 * 60 * 60 * 1000;
              const eligibleExpiredCount = (overview?.snapshots || []).filter((s) => {
                const ms = new Date(s.createdAt).getTime();
                return Number.isFinite(ms) && ms < cutoffMs;
              }).length;

              return (
                <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <label className="flex cursor-pointer items-center gap-2.5 font-medium text-slate-200">
                      <input
                        type="checkbox"
                        disabled={!canConfigure}
                        checked={autoDeleteExpiredArchives}
                        onChange={(e) => setAutoDeleteExpiredArchives(e.target.checked)}
                        className="rounded border-slate-600 bg-slate-950 text-cyan-500"
                      />
                      Auto-delete cloud backup archives older than {effectiveDays} days
                    </label>
                    <span
                      className={`shrink-0 font-mono text-[10px] font-semibold ${
                        autoDeleteExpiredArchives ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      {autoDeleteExpiredArchives ? 'Active' : 'Paused'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 p-0.5">
                      {[90, 180, 365, 730].map((presetDays) => (
                        <button
                          key={presetDays}
                          type="button"
                          disabled={!canConfigure || !autoDeleteExpiredArchives}
                          onClick={() => setMaxRetentionDays(String(presetDays))}
                          className={`whitespace-nowrap rounded px-2 py-1 font-mono text-[11px] font-medium transition-colors disabled:opacity-45 ${
                            effectiveDays === presetDays
                              ? 'bg-slate-800 text-cyan-300'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {presetDays === 365 ? '365d (1 Yr)' : `${presetDays}d`}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={3650}
                        disabled={!canConfigure || !autoDeleteExpiredArchives}
                        value={maxRetentionDays}
                        onChange={(e) => setMaxRetentionDays(e.target.value)}
                        aria-label="Maximum archive retention age in days"
                        className="w-20 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none disabled:opacity-50"
                      />
                      <span className="text-[11px] text-slate-400">days</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-slate-400 tabular-nums">
                    <span>
                      {autoDeleteExpiredArchives
                        ? `Cutoff: archives before ${cutoffDateIso} UTC auto-purged`
                        : 'Age-based cloud archive expiration is paused'}
                    </span>
                    <span
                      className={
                        autoDeleteExpiredArchives && eligibleExpiredCount > 0
                          ? 'text-amber-300'
                          : 'text-slate-500'
                      }
                    >
                      {eligibleExpiredCount} expired archive{eligibleExpiredCount === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Optional Zero-Knowledge Passphrase for 1-Click Run */}
            <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
              <label className="flex cursor-pointer items-center gap-2 font-medium text-cyan-300">
                <input
                  type="checkbox"
                  checked={useZeroKnowledgePassphrase}
                  onChange={(e) => setUseZeroKnowledgePassphrase(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-950 text-cyan-500"
                />
                Use Zero-Knowledge Custom Passphrase on next 1-Click Backup
              </label>
              {useZeroKnowledgePassphrase && (
                <input
                  type="password"
                  value={customPassphrase}
                  onChange={(e) => setCustomPassphrase(e.target.value)}
                  placeholder="Min 8 chars — never stored on server"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              )}
            </div>

            {canConfigure && (
              <div className="flex justify-end border-t border-slate-800 pt-3">
                <button
                  type="submit"
                  disabled={savingSchedule}
                  className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {savingSchedule ? 'Saving Policy...' : 'Save Schedule Policy'}
                </button>
              </div>
            )}
          </form>

          {/* Right 7 cols: MikroTik Router Fleet Cards with Real-Time CPU & Interface Traffic Sparklines */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/75 xl:col-span-7">
            <div className="flex flex-col gap-3 border-b border-slate-800 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  MikroTik Router Fleet Coverage ({overview?.routers.length ?? 0})
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Live CPU &amp; WAN interface traffic utilization sparklines with per-router
                  schedule toggles and 1-click AES-256 backups.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {fleetLiveSummary && (
                  <div className="hidden items-center gap-2 font-mono text-[11px] text-slate-400 tabular-nums md:flex">
                    <span>Avg CPU {fleetLiveSummary.avgCpuPct}%</span>
                    <span className="text-slate-700" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-cyan-300">
                      ↓ {formatBandwidthRate(fleetLiveSummary.totalRxMbps)} / ↑{' '}
                      {formatBandwidthRate(fleetLiveSummary.totalTxMbps)}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setLiveTelemetryEnabled((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-medium transition-colors ${
                    liveTelemetryEnabled
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                      : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {liveTelemetryEnabled ? (
                    <>
                      <Pause className="h-3 w-3" />
                      Live 3s
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3" />
                      Paused
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={telemetryPolling}
                  onClick={() => void pollRouterTelemetry()}
                  title={
                    telemetryLastSampleAt
                      ? `Last sampled ${formatClockTime(telemetryLastSampleAt)}Z — Poll now`
                      : 'Poll MikroTik telemetry now'
                  }
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition-colors hover:border-cyan-500/50 hover:text-cyan-200 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${telemetryPolling ? 'animate-spin' : ''}`} />
                  Poll
                </button>
              </div>
            </div>

            {(overview?.routers.length ?? 0) === 0 ? (
              <div className="px-5 py-12 text-center text-xs text-slate-400">
                No MikroTik routers registered in the fleet yet.
              </div>
            ) : (
              <div className="space-y-4 p-5">
                <OpticalThresholdSettingsBar
                  scope="router"
                  criticalCount={fleetOpticalEvaluations.critical}
                  warningCount={fleetOpticalEvaluations.warning}
                  nominalCount={fleetOpticalEvaluations.nominal}
                  thresholds={opticalThresholds}
                  onUpdateThresholds={updateOpticalThresholds}
                  onResetThresholds={resetOpticalThresholds}
                  showOnlyAlerts={onlyOpticalAlerts}
                  onToggleOnlyAlerts={() => setOnlyOpticalAlerts((prev) => !prev)}
                  lastSampleAt={telemetryLastSampleAt}
                />

                {(() => {
                  const visibleRouters = (overview?.routers || []).filter((r) => {
                    if (!onlyOpticalAlerts) return true;
                    const ev = fleetOpticalEvaluations.byId[r.id]?.evaluation;
                    return ev ? ev.severity !== 'nominal' : false;
                  });

                  if (visibleRouters.length === 0) {
                    return (
                      <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-5 py-10 text-center text-xs text-slate-400">
                        All MikroTik routers are currently within optical power thresholds.{' '}
                        <button
                          type="button"
                          onClick={() => setOnlyOpticalAlerts(false)}
                          className="font-semibold text-cyan-300 hover:underline"
                        >
                          Show all routers
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {visibleRouters.map((r) => {
                        const isIncluded =
                          selectedRouterIds.length === 0 || selectedRouterIds.includes(r.id);
                        const isRunningThis = runningRouterId === r.id;
                        const routerSeries = telemetryHistory[r.id] || [];
                        const opticalBundle = fleetOpticalEvaluations.byId[r.id];
                        const opticalSeverity = opticalBundle?.evaluation.severity || 'nominal';
                        const opticalAckedAt = opticalAckedMap[`router:${r.id}`];
                        const cardBorderCls =
                          opticalSeverity === 'critical' && !opticalAckedAt
                            ? 'border-rose-500/50 hover:border-rose-400/70'
                            : opticalSeverity === 'warning' && !opticalAckedAt
                              ? 'border-amber-500/45 hover:border-amber-400/65'
                              : 'border-slate-800 hover:border-slate-700';
                        const statusTone =
                          r.status === 'Connected'
                            ? 'text-emerald-400'
                            : r.status === 'Degraded'
                              ? 'text-amber-400'
                              : 'text-rose-400';

                        return (
                          <article
                            key={r.id}
                            className={`flex flex-col justify-between gap-3 rounded-lg border bg-slate-950/65 p-4 transition-colors ${cardBorderCls}`}
                          >
                            {/* Router Identity + Schedule Toggle + 1-Click Backup */}
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex min-w-0 items-start gap-2.5">
                                <input
                                  type="checkbox"
                                  disabled={!canConfigure}
                                  checked={isIncluded}
                                  aria-label={`Include ${r.name} in automated backup schedule`}
                                  onChange={() => handleToggleRouterInSchedule(r.id)}
                                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-600 bg-slate-900 text-cyan-500"
                                />
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                    <h3 className="truncate text-xs font-semibold text-slate-100">
                                      {r.name}
                                    </h3>
                                    <span className={`font-mono text-[10px] font-semibold ${statusTone}`}>
                                      {r.status}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 truncate font-mono text-[11px] text-slate-400">
                                    {r.host} · {r.model}
                                  </div>
                                  <div className="mt-0.5 truncate text-[11px] text-slate-500">
                                    {r.zone} · {r.routerRole}
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={isRunningThis || runningAll}
                                onClick={() => handleOneClickBackup([r.id])}
                                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-300 transition-colors hover:bg-cyan-500/20 disabled:opacity-50"
                              >
                                {isRunningThis ? (
                                  <RefreshCw className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Lock className="h-3 w-3" />
                                )}
                                Backup Now
                              </button>
                            </div>

                            {/* Real-Time CPU & Interface Traffic Utilization Sparkline */}
                            <RouterTelemetrySparkline
                              routerId={r.id}
                              routerName={r.name}
                              points={routerSeries}
                              loading={telemetryPolling && routerSeries.length === 0}
                            />

                            {/* Real-Time SFP Optical Power Threshold Alert Strip */}
                            {opticalBundle && (
                              <OpticalPowerCardAlert
                                mode="router"
                                optical={opticalBundle.optical}
                                evaluation={opticalBundle.evaluation}
                                acknowledgedAt={opticalAckedAt}
                                onToggleAcknowledge={() =>
                                  toggleOpticalAcknowledge(`router:${r.id}`)
                                }
                              />
                            )}

                            {/* Backup Coverage Footer & Quick Actions */}
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-[11px]">
                              <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                                <span>Last: {formatTimestamp(r.lastBackupAt)}</span>
                                <span className="mx-1.5 text-slate-700" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-slate-500">
                                  {r.snapshotCount} archive{r.snapshotCount === 1 ? '' : 's'}
                                </span>
                              </div>

                              <div className="flex items-center gap-3 font-medium">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setVaultSearch(r.name);
                                    setActiveTab('vault');
                                  }}
                                  className="text-[11px] text-slate-400 transition-colors hover:text-cyan-300"
                                >
                                  Vault
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCompareLeftRouterId(r.id);
                                    const firstSnap = (overview?.snapshots || []).find(
                                      (s) => s.routerId === r.id
                                    );
                                    setCompareLeftSnapId(firstSnap?.id || '');
                                    setActiveTab('compare');
                                  }}
                                  className="text-[11px] text-slate-400 transition-colors hover:text-cyan-300"
                                >
                                  Compare
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: AES-256 ENCRYPTED CLOUD VAULT */}
      {activeTab === 'vault' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={vaultSearch}
                onChange={(e) => setVaultSearch(e.target.value)}
                placeholder="Search router name, IP, archive filename, key fingerprint..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => void loadOverview()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Vault
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/75">
            {filteredSnapshots.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <Lock className="h-8 w-8 text-slate-600" />
                <p className="mt-3 text-sm font-medium text-slate-200">
                  No encrypted MikroTik snapshots in vault yet
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Run a 1-Click Backup above to encrypt and sync your RouterOS configurations with
                  AES-256-GCM.
                </p>
                <button
                  type="button"
                  onClick={() => handleOneClickBackup()}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Run First AES-256 Backup
                </button>
              </div>
            ) : (
              <table className="w-full min-w-[1060px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                    <th className="px-4 py-3">Router &amp; Archive File</th>
                    <th className="px-4 py-3">AES-256-GCM Cipher &amp; Key</th>
                    <th className="px-4 py-3">Cloud Sync Destination</th>
                    <th className="px-4 py-3 text-right">Size / SHA-256</th>
                    <th className="px-4 py-3 text-right">Vault Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredSnapshots.map((snap) => (
                    <tr key={snap.id} className="hover:bg-slate-800/40">
                      <td className="px-4 py-3.5 align-top">
                        <div className="font-semibold text-slate-100">{snap.routerName}</div>
                        <div className="mt-0.5 font-mono text-[11px] text-cyan-300">
                          {snap.fileName}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {snap.trigger} · {formatTimestamp(snap.createdAt)} · by {snap.actorName}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top font-mono text-[11px]">
                        <div className="font-semibold text-emerald-400">
                          {snap.cipher} · {snap.keyMode}
                        </div>
                        <div className="mt-0.5 text-slate-400">
                          Key {snap.keyFingerprint} · IV {snap.ivHexPrefix}...
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="font-medium text-slate-200">{snap.cloudProvider}</div>
                        <div className="mt-0.5 max-w-[240px] truncate font-mono text-[11px] text-slate-500">
                          {snap.cloudObjectPath}
                        </div>
                        {(overview?.schedule.autoDeleteExpiredArchives ?? true) && (() => {
                          const retentionDays = overview?.schedule.maxRetentionDays ?? 365;
                          const ageDays = Math.max(
                            0,
                            Math.floor(
                              (Date.now() - new Date(snap.createdAt).getTime()) / (24 * 60 * 60 * 1000)
                            )
                          );
                          const remainingDays = Math.max(0, retentionDays - ageDays);
                          return (
                            <div className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
                              {remainingDays > 0
                                ? `Auto-delete in ${remainingDays}d (${retentionDays}d policy)`
                                : 'Scheduled for expiry purge'}
                            </div>
                          );
                        })()}
                      </td>

                      <td className="px-4 py-3.5 text-right align-top font-mono text-[11px] tabular-nums">
                        <div className="text-slate-100">
                          {formatBytes(snap.encryptedBytes)}{' '}
                          <span className="text-slate-500">
                            (raw {formatBytes(snap.plaintextBytes)})
                          </span>
                        </div>
                        <div className="mt-0.5 text-emerald-400">
                          SHA256:{snap.ciphertextSha256.slice(0, 10).toUpperCase()}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right align-top">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={verifyingId === snap.id}
                            onClick={() => handleVerifySnapshot(snap)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:border-emerald-500/50"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            {verifyingId === snap.id ? 'Checking...' : 'Verify'}
                          </button>

                          {canConfigure && (
                            <button
                              type="button"
                              onClick={() => handleOpenDecryptModal(snap)}
                              className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/20"
                            >
                              <Eye className="h-3 w-3" />
                              Decrypt
                            </button>
                          )}

                          {canConfigure && (
                            <button
                              type="button"
                              onClick={() => handleDeleteSnapshot(snap)}
                              title="Delete encrypted snapshot"
                              className="rounded-md border border-slate-800 bg-slate-900 p-1.5 text-slate-400 hover:border-rose-500/50 hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ROUTEROS COMPANION SCRIPT & AUDIT LOG */}
      {activeTab === 'script-audit' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="flex flex-col rounded-xl border border-slate-800 bg-slate-900/75 p-5 xl:col-span-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  RouterOS On-Device Auto-Backup Companion Script
                </h2>
                <p className="text-xs text-slate-400">
                  Optional MikroTik `/system scheduler` script synced to your current cadence.
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(companionRouterOsScript);
                    setCopiedPushScript(true);
                    setTimeout(() => setCopiedPushScript(false), 1800);
                    onNotify?.('Copied RouterOS companion scheduler script.', 'success');
                  } catch {
                    onNotify?.('Clipboard access blocked.', 'error');
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:border-cyan-500/60"
              >
                {copiedPushScript ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedPushScript ? 'Copied' : 'Copy .rsc'}
              </button>
            </div>
            <pre className="mt-4 max-h-[380px] flex-1 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-cyan-100">
              {companionRouterOsScript}
            </pre>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/75 xl:col-span-6">
            <div className="border-b border-slate-800 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-100">
                AES-256 Vault &amp; Scheduler Audit Trail
              </h2>
            </div>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Event</th>
                  <th className="px-4 py-2.5">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {(overview?.auditLogs || []).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                      {formatTimestamp(log.timestamp)}
                    </td>
                    <td className="px-4 py-2.5 align-top">
                      <div className="font-semibold text-cyan-300">{log.action}</div>
                      <div className="text-[11px] text-slate-500">{log.actor}</div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-300">{log.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: SIDE-BY-SIDE MIKROTIK CONFIG DIFF */}
      {activeTab === 'compare' && (
        <div className="space-y-4">
          {/* Dual Router & Encrypted Snapshot Selector Bar */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
            <div className="flex flex-col gap-3 border-b border-slate-800 pb-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Side-by-Side MikroTik Router Configuration Diff
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Select two routers (or two snapshots of the same router) to decrypt via
                  AES-256-GCM, verify SHA-256 integrity, and inspect line-by-line RouterOS drift.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleSwapCompareSides}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-200"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Swap A ↔ B
                </button>
                <button
                  type="button"
                  disabled={compareBusy || !canConfigure || (overview?.routers.length ?? 0) === 0}
                  onClick={() => void handleRunSideBySideCompare()}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-50"
                >
                  {compareBusy ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <GitCompare className="h-3.5 w-3.5" />
                  )}
                  {compareBusy
                    ? 'Decrypting & Diffing...'
                    : !selectedLeftSnapshot || !selectedRightSnapshot
                      ? 'Backup Both & Compare'
                      : 'Decrypt & Compare Side-by-Side'}
                </button>
              </div>
            </div>

            {!canConfigure && (
              <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-950/30 px-4 py-3 text-xs text-amber-200">
                Decrypting encrypted `.rsc` archives for side-by-side comparison requires Head of
                Operations or System Engineer privileges.
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Router A (Baseline) */}
              <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-950/70 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-rose-300">Router A · Baseline</span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {leftRouterSnapshots.length} archive{leftRouterSnapshots.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400">
                      MikroTik Router
                    </label>
                    <select
                      value={compareLeftRouterId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setCompareLeftRouterId(nextId);
                        const firstSnap = (overview?.snapshots || []).find(
                          (s) => s.routerId === nextId
                        );
                        setCompareLeftSnapId(firstSnap?.id || '');
                        setCompareLeftPassphrase('');
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    >
                      {(overview?.routers || []).map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.host})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-400">
                      Encrypted Snapshot
                    </label>
                    <select
                      value={compareLeftSnapId}
                      onChange={(e) => {
                        setCompareLeftSnapId(e.target.value);
                        setCompareLeftPassphrase('');
                      }}
                      disabled={leftRouterSnapshots.length === 0}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-[11px] text-slate-100 focus:border-cyan-500 focus:outline-none disabled:text-slate-500"
                    >
                      {leftRouterSnapshots.length === 0 ? (
                        <option value="">No snapshot yet (auto-created on Compare)</option>
                      ) : (
                        leftRouterSnapshots.map((s) => (
                          <option key={s.id} value={s.id}>
                            {formatTimestamp(s.createdAt)} · {s.keyMode === 'Custom Passphrase' ? 'ZK' : 'Vault'} · {formatBytes(s.encryptedBytes)}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                {selectedLeftSnapshot?.keyMode === 'Custom Passphrase' && (
                  <input
                    type="password"
                    value={compareLeftPassphrase}
                    onChange={(e) => setCompareLeftPassphrase(e.target.value)}
                    placeholder={`Zero-Knowledge passphrase for ${selectedLeftSnapshot.routerName}`}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                )}
              </div>

              {/* Router B (Comparison Target) */}
              <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-950/70 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-emerald-300">
                    Router B · Comparison Target
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {rightRouterSnapshots.length} archive{rightRouterSnapshots.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400">
                      MikroTik Router
                    </label>
                    <select
                      value={compareRightRouterId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setCompareRightRouterId(nextId);
                        const matching = (overview?.snapshots || []).filter(
                          (s) => s.routerId === nextId
                        );
                        setCompareRightSnapId(
                          nextId === compareLeftRouterId && matching.length > 1
                            ? matching[1].id
                            : matching[0]?.id || ''
                        );
                        setCompareRightPassphrase('');
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    >
                      {(overview?.routers || []).map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.host})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-400">
                      Encrypted Snapshot
                    </label>
                    <select
                      value={compareRightSnapId}
                      onChange={(e) => {
                        setCompareRightSnapId(e.target.value);
                        setCompareRightPassphrase('');
                      }}
                      disabled={rightRouterSnapshots.length === 0}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-[11px] text-slate-100 focus:border-cyan-500 focus:outline-none disabled:text-slate-500"
                    >
                      {rightRouterSnapshots.length === 0 ? (
                        <option value="">No snapshot yet (auto-created on Compare)</option>
                      ) : (
                        rightRouterSnapshots.map((s) => (
                          <option key={s.id} value={s.id}>
                            {formatTimestamp(s.createdAt)} · {s.keyMode === 'Custom Passphrase' ? 'ZK' : 'Vault'} · {formatBytes(s.encryptedBytes)}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                {selectedRightSnapshot?.keyMode === 'Custom Passphrase' && (
                  <input
                    type="password"
                    value={compareRightPassphrase}
                    onChange={(e) => setCompareRightPassphrase(e.target.value)}
                    placeholder={`Zero-Knowledge passphrase for ${selectedRightSnapshot.routerName}`}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                )}
              </div>
            </div>

            {compareError && (
              <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-950/35 px-4 py-2.5 text-xs text-rose-200">
                {compareError}
              </div>
            )}
          </div>

          {/* Side-by-Side Diff Result Panel */}
          {!compareResult ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-900/75 px-6 py-14 text-center">
              <GitCompare className="h-8 w-8 text-slate-600" />
              <p className="mt-3 text-sm font-medium text-slate-200">
                Ready to Compare Two MikroTik Router Configurations
              </p>
              <p className="mt-1 max-w-lg text-xs text-slate-400">
                Choose Router A and Router B above, then click{' '}
                <strong className="text-slate-200">
                  {!selectedLeftSnapshot || !selectedRightSnapshot
                    ? 'Backup Both & Compare'
                    : 'Decrypt & Compare Side-by-Side'}
                </strong>{' '}
                to verify both AES-256-GCM archives and inspect PPP profiles, IP addresses,
                services, and scheduler differences side-by-side.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/75">
              {/* Diff Telemetry & Filter Toolbar */}
              <div className="flex flex-col gap-3 border-b border-slate-800 px-5 py-4 xl:flex-row xl:items-center xl:justify-between">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-xs tabular-nums">
                  <span className="font-semibold text-slate-100">
                    {diffStats.matchPct.toFixed(1)}% Match
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="text-amber-300">~ {diffStats.modified} Modified</span>
                  <span className="text-emerald-400">+ {diffStats.added} Added</span>
                  <span className="text-rose-400">− {diffStats.removed} Removed</span>
                  <span className="text-slate-500">= {diffStats.unchanged} Identical</span>
                  <span className="text-slate-600">·</span>
                  <span className="text-[11px] text-emerald-400">
                    SHA-256 {compareResult.leftVerified && compareResult.rightVerified ? 'Verified A & B' : 'Check Mismatch'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1">
                    <button
                      type="button"
                      onClick={() => setCompareOnlyChanges(false)}
                      className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        !compareOnlyChanges
                          ? 'bg-slate-800 text-cyan-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      All Lines ({diffStats.total})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompareOnlyChanges(true)}
                      className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        compareOnlyChanges
                          ? 'bg-slate-800 text-cyan-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Changes Only ({diffStats.changedTotal})
                    </button>
                  </div>

                  <select
                    value={compareSectionFilter}
                    onChange={(e) => setCompareSectionFilter(e.target.value)}
                    aria-label="Filter by RouterOS section"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-[11px] text-slate-200 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="ALL">All Sections ({diffStats.sections.length})</option>
                    {diffStats.sections.map((sec) => (
                      <option key={sec.name} value={sec.name}>
                        {sec.name} ({sec.changed > 0 ? `${sec.changed} diff` : 'identical'})
                      </option>
                    ))}
                  </select>

                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      value={compareSearch}
                      onChange={(e) => setCompareSearch(e.target.value)}
                      placeholder="Filter lines..."
                      className="w-40 rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-2.5 text-[11px] text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleExportUnifiedDiff}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export .diff
                  </button>
                </div>
              </div>

              {/* Synchronized Side-by-Side Table */}
              <div className="max-h-[540px] overflow-auto bg-slate-950/90">
                <table className="w-full min-w-[920px] table-fixed border-collapse font-mono text-[11px] leading-relaxed">
                  <thead className="sticky top-0 z-10 border-b border-slate-800 bg-slate-900">
                    <tr className="text-left text-[11px] font-semibold">
                      <th className="w-12 border-r border-slate-800 px-2 py-2.5 text-right text-slate-500">
                        L#
                      </th>
                      <th className="w-[calc(50%-3rem)] border-r border-slate-700 px-3 py-2.5 text-rose-300">
                        <div className="truncate">
                          A: {compareResult.leftSnap.routerName} · {compareResult.leftSnap.routerHost}
                        </div>
                        <div className="truncate font-normal text-[10px] text-slate-500">
                          {compareResult.leftSnap.fileName} ({formatTimestamp(compareResult.leftSnap.createdAt)})
                        </div>
                      </th>
                      <th className="w-12 border-r border-slate-800 px-2 py-2.5 text-right text-slate-500">
                        R#
                      </th>
                      <th className="w-[calc(50%-3rem)] px-3 py-2.5 text-emerald-300">
                        <div className="truncate">
                          B: {compareResult.rightSnap.routerName} · {compareResult.rightSnap.routerHost}
                        </div>
                        <div className="truncate font-normal text-[10px] text-slate-500">
                          {compareResult.rightSnap.fileName} ({formatTimestamp(compareResult.rightSnap.createdAt)})
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/90">
                    {visibleDiffRows.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-5 py-10 text-center font-sans text-xs text-slate-400">
                          No lines match the current diff filter.
                        </td>
                      </tr>
                    ) : (
                      visibleDiffRows.map((row) => {
                        const leftBg =
                          row.kind === 'removed'
                            ? 'bg-rose-950/40 text-rose-200'
                            : row.kind === 'modified'
                              ? 'bg-amber-950/35 text-amber-100'
                              : row.kind === 'added'
                                ? 'bg-slate-950/60 text-slate-700'
                                : 'text-slate-300';
                        const rightBg =
                          row.kind === 'added'
                            ? 'bg-emerald-950/40 text-emerald-200'
                            : row.kind === 'modified'
                              ? 'bg-amber-950/35 text-amber-100'
                              : row.kind === 'removed'
                                ? 'bg-slate-950/60 text-slate-700'
                                : 'text-slate-300';
                        const leftMarker =
                          row.kind === 'removed'
                            ? '−'
                            : row.kind === 'modified'
                              ? '~'
                              : row.kind === 'added'
                                ? ''
                                : ' ';
                        const rightMarker =
                          row.kind === 'added'
                            ? '+'
                            : row.kind === 'modified'
                              ? '~'
                              : row.kind === 'removed'
                                ? ''
                                : ' ';
                        const isSectionHeader =
                          row.leftText.trim().startsWith('/') || row.rightText.trim().startsWith('/');

                        return (
                          <tr key={row.index} className="hover:bg-slate-800/30">
                            <td className="select-none border-r border-slate-800/80 px-2 py-1 text-right text-[10px] text-slate-600 tabular-nums align-top">
                              {row.leftLineNo ?? ''}
                            </td>
                            <td
                              className={`border-r border-slate-800 px-3 py-1 align-top break-all whitespace-pre-wrap ${leftBg} ${
                                isSectionHeader ? 'font-semibold text-cyan-300' : ''
                              }`}
                            >
                              {leftMarker && (
                                <span
                                  className={`mr-2 inline-block w-2.5 select-none font-bold ${
                                    row.kind === 'removed'
                                      ? 'text-rose-400'
                                      : row.kind === 'modified'
                                        ? 'text-amber-400'
                                        : 'text-slate-700'
                                  }`}
                                >
                                  {leftMarker}
                                </span>
                              )}
                              {row.leftText || (row.kind === 'added' ? '' : ' ')}
                            </td>
                            <td className="select-none border-r border-slate-800/80 px-2 py-1 text-right text-[10px] text-slate-600 tabular-nums align-top">
                              {row.rightLineNo ?? ''}
                            </td>
                            <td
                              className={`px-3 py-1 align-top break-all whitespace-pre-wrap ${rightBg} ${
                                isSectionHeader ? 'font-semibold text-cyan-300' : ''
                              }`}
                            >
                              {rightMarker && (
                                <span
                                  className={`mr-2 inline-block w-2.5 select-none font-bold ${
                                    row.kind === 'added'
                                      ? 'text-emerald-400'
                                      : row.kind === 'modified'
                                        ? 'text-amber-400'
                                        : 'text-slate-700'
                                  }`}
                                >
                                  {rightMarker}
                                </span>
                              )}
                              {row.rightText || (row.kind === 'removed' ? '' : ' ')}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* DECRYPT & INSPECT MODAL */}
      {decryptTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-100">
                  AES-256-GCM Decrypted RouterOS Export · {decryptTarget.routerName}
                </h2>
                <p className="font-mono text-xs text-slate-400">
                  {decryptTarget.fileName} · {decryptTarget.keyMode} · {decryptTarget.keyFingerprint}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDecryptTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5 text-xs">
              {decryptTarget.keyMode === 'Custom Passphrase' && !decryptedResult && (
                <form onSubmit={handleDecryptWithPassphrase} className="space-y-3">
                  <p className="text-slate-300">
                    This archive was encrypted with a Zero-Knowledge passphrase. Enter the exact
                    passphrase to verify the AES-256-GCM tag and decrypt the `.rsc` script.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      required
                      value={decryptPassphrase}
                      onChange={(e) => setDecryptPassphrase(e.target.value)}
                      placeholder="Enter Zero-Knowledge backup passphrase"
                      className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={decryptBusy}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400"
                    >
                      <Unlock className="h-3.5 w-3.5" />
                      {decryptBusy ? 'Decrypting...' : 'Decrypt Archive'}
                    </button>
                  </div>
                </form>
              )}

              {decryptBusy && !decryptedResult && decryptTarget.keyMode === 'Server Vault Key' && (
                <div className="py-10 text-center text-slate-400">
                  Verifying AES-256-GCM authentication tag &amp; decrypting archive...
                </div>
              )}

              {decryptError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-rose-200">
                  {decryptError}
                </div>
              )}

              {decryptedResult && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-400">
                      <ShieldCheck className="h-4 w-4" />
                      AES-256-GCM Authenticated · Plaintext SHA-256{' '}
                      {decryptedResult.sha256Verified ? 'VERIFIED' : 'MISMATCH'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(decryptedResult.plaintextRsc);
                            setCopiedRsc(true);
                            setTimeout(() => setCopiedRsc(false), 1800);
                            onNotify?.('Copied decrypted .rsc config.', 'success');
                          } catch {
                            onNotify?.('Clipboard blocked.', 'error');
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 font-medium text-slate-200 hover:border-slate-500"
                      >
                        {copiedRsc ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                        {copiedRsc ? 'Copied' : 'Copy .rsc'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            decryptTarget.fileName.replace(/\.enc$/, ''),
                            decryptedResult.plaintextRsc
                          )
                        }
                        className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 font-semibold text-cyan-300 hover:bg-cyan-500/20"
                      >
                        <FileCode2 className="h-3 w-3" />
                        Download .rsc
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            decryptTarget.fileName,
                            decryptedResult.encryptedBundleJson
                          )
                        }
                        className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 font-medium text-slate-200 hover:border-slate-500"
                      >
                        <Download className="h-3 w-3" />
                        Download Raw .enc
                      </button>
                    </div>
                  </div>

                  <pre className="max-h-[420px] overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-emerald-100">
                    {decryptedResult.plaintextRsc}
                  </pre>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
