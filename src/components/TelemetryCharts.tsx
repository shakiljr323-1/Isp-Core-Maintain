import React, { useMemo, useState } from 'react';
import {
  BillingTransaction,
  ConnectionType,
  MikrotikRouter,
  SpeedCheckResult,
  Subscriber,
} from '../types';

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

interface NetworkThroughputChartProps {
  subscribers: Subscriber[];
  routers?: MikrotikRouter[];
  speedTests?: SpeedCheckResult[];
  planCeilingMbps?: number;
  title?: string;
  subtitle?: string;
}

export const NetworkThroughputChart: React.FC<NetworkThroughputChartProps> = ({
  subscribers,
  routers = [],
  speedTests = [],
  planCeilingMbps,
  title = 'Core Fiber Throughput & Speed Telemetry',
  subtitle = 'Aggregate MikroTik PPPoE/Static bandwidth demand & verified speed probes',
}) => {
  const [range, setRange] = useState<'24h' | '7d' | 'probes'>(
    speedTests.length >= 2 && planCeilingMbps ? 'probes' : '24h'
  );
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const totalProvisionedMbps = useMemo(
    () =>
      subscribers
        .filter((s) => s.status !== 'Suspended')
        .reduce((sum, s) => sum + s.speedMbps, 0) || planCeilingMbps || 200,
    [subscribers, planCeilingMbps]
  );

  const activeSessions = useMemo(
    () =>
      routers.reduce((sum, r) => sum + r.activePppoeSessions, 0) ||
      subscribers.filter((s) => s.status === 'Active').length,
    [routers, subscribers]
  );

  const series = useMemo(() => {
    if (range === 'probes' && speedTests.length > 0) {
      const ordered = [...speedTests].slice(0, 10).reverse();
      return ordered.map((st, idx) => ({
        label: new Date(st.testedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) || `T-${idx + 1}`,
        download: Number(st.downloadMbps.toFixed(1)),
        upload: Number(st.uploadMbps.toFixed(1)),
        meta: `${st.userId} · Ping ${st.pingMs} ms`,
      }));
    }

    const baseCapacity = planCeilingMbps || Math.max(120, Math.round(totalProvisionedMbps * 0.68));
    if (range === '7d') {
      const days = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
      const factors = [0.74, 0.81, 0.78, 0.85, 0.88, 0.92, 0.86];
      return days.map((day, idx) => {
        const dl = Number((baseCapacity * factors[idx]).toFixed(1));
        const ul = Number((dl * 0.42).toFixed(1));
        return {
          label: day,
          download: dl,
          upload: ul,
          meta: `${activeSessions} active lines`,
        };
      });
    }

    const hours = ['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00', 'Now'];
    const profile = [0.46, 0.31, 0.28, 0.54, 0.68, 0.74, 0.86, 0.94, 0.82];
    return hours.map((h, idx) => {
      const dl = Number((baseCapacity * profile[idx]).toFixed(1));
      const ul = Number((dl * 0.39).toFixed(1));
      return {
        label: h,
        download: dl,
        upload: ul,
        meta: `${Math.max(1, Math.round(activeSessions * profile[idx]))} sessions`,
      };
    });
  }, [range, speedTests, planCeilingMbps, totalProvisionedMbps, activeSessions]);

  const width = 640;
  const height = 220;
  const pad = { top: 18, right: 18, bottom: 28, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = Math.max(
    10,
    planCeilingMbps || 0,
    ...series.map((d) => Math.max(d.download, d.upload))
  ) * 1.15;

  const dlPoints = series.map((d, idx) => ({
    x: pad.left + (series.length === 1 ? plotW / 2 : (idx / (series.length - 1)) * plotW),
    y: pad.top + plotH - (d.download / maxVal) * plotH,
  }));

  const ulPoints = series.map((d, idx) => ({
    x: pad.left + (series.length === 1 ? plotW / 2 : (idx / (series.length - 1)) * plotW),
    y: pad.top + plotH - (d.upload / maxVal) * plotH,
  }));

  const dlLine = buildSmoothPath(dlPoints);
  const ulLine = buildSmoothPath(ulPoints);
  const dlArea =
    dlPoints.length > 0
      ? `${dlLine} L ${dlPoints[dlPoints.length - 1].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${dlPoints[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`
      : '';

  const peakDownload = Math.max(...series.map((s) => s.download), 0);
  const avgDownload =
    series.length > 0 ? series.reduce((sum, s) => sum + s.download, 0) / series.length : 0;
  const activeHover = hoverIdx !== null && series[hoverIdx] ? hoverIdx : null;

  return (
    <div className="noc-card rounded-xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h3 className="text-sm font-bold text-slate-100">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#090d16] p-1">
          {(
            [
              { id: '24h', label: '24H Load' },
              { id: '7d', label: '7D Trend' },
              { id: 'probes', label: 'Speed Probes' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setRange(item.id);
                setHoverIdx(null);
              }}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                range === item.id
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-4 text-xs">
        <div>
          <div className="text-slate-400">Peak Download</div>
          <div className="mt-0.5 font-mono text-lg font-bold text-cyan-300 tabular-nums">
            {peakDownload.toFixed(1)} Mbps
          </div>
        </div>
        <div>
          <div className="text-slate-400">Average Throughput</div>
          <div className="mt-0.5 font-mono text-lg font-bold text-slate-100 tabular-nums">
            {avgDownload.toFixed(1)} Mbps
          </div>
        </div>
        <div>
          <div className="text-slate-400">
            {planCeilingMbps ? 'Subscribed Plan Ceiling' : 'Provisioned Pool'}
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-emerald-400 tabular-nums">
            {(planCeilingMbps || totalProvisionedMbps).toLocaleString()} Mbps
          </div>
        </div>
      </div>

      <div className="relative mt-4">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-56 w-full overflow-visible select-none"
          role="img"
          aria-label={title}
        >
          <defs>
            <linearGradient id="nocDlFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = pad.top + plotH - t * plotH;
            const val = Math.round(t * maxVal);
            return (
              <g key={t}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + plotW}
                  y2={y}
                  stroke="#1e293b"
                  strokeDasharray="3 3"
                />
                <text
                  x={pad.left - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-500 font-mono text-[10px]"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {planCeilingMbps && (
            <line
              x1={pad.left}
              y1={pad.top + plotH - (planCeilingMbps / maxVal) * plotH}
              x2={pad.left + plotW}
              y2={pad.top + plotH - (planCeilingMbps / maxVal) * plotH}
              stroke="#38bdf8"
              strokeWidth={1.25}
              strokeDasharray="5 4"
            />
          )}

          {dlArea && <path d={dlArea} fill="url(#nocDlFill)" />}
          {ulLine && (
            <path
              d={ulLine}
              fill="none"
              stroke="#10b981"
              strokeWidth={2}
              strokeLinecap="round"
            />
          )}
          {dlLine && (
            <path
              d={dlLine}
              fill="none"
              stroke="#22d3ee"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
          )}

          {series.map((d, idx) => {
            const pt = dlPoints[idx];
            const upt = ulPoints[idx];
            const isActive = activeHover === idx;
            return (
              <g key={`${d.label}-${idx}`}>
                <text
                  x={pt.x}
                  y={height - 8}
                  textAnchor="middle"
                  className={`font-mono text-[10px] ${
                    isActive ? 'fill-cyan-300 font-semibold' : 'fill-slate-500'
                  }`}
                >
                  {d.label}
                </text>

                {isActive && (
                  <line
                    x1={pt.x}
                    y1={pad.top}
                    x2={pt.x}
                    y2={pad.top + plotH}
                    stroke="#475569"
                    strokeDasharray="2 2"
                  />
                )}

                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isActive ? 5 : 3}
                  fill="#22d3ee"
                  stroke="#090d16"
                  strokeWidth={1.5}
                />
                <circle
                  cx={upt.x}
                  cy={upt.y}
                  r={isActive ? 4.5 : 2.5}
                  fill="#10b981"
                  stroke="#090d16"
                  strokeWidth={1.5}
                />

                <rect
                  x={pt.x - plotW / Math.max(series.length * 2, 2)}
                  y={pad.top}
                  width={plotW / Math.max(series.length, 1)}
                  height={plotH + 20}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                />
              </g>
            );
          })}
        </svg>

        {activeHover !== null && (
          <div className="pointer-events-none absolute top-2 right-2 rounded-lg border border-slate-700 bg-[#0d1526] px-3 py-2 text-xs text-white shadow-lg">
            <div className="font-mono font-semibold text-slate-300">
              {series[activeHover].label} · {series[activeHover].meta}
            </div>
            <div className="mt-1 flex items-center gap-3 font-mono tabular-nums">
              <span className="text-cyan-300">DL {series[activeHover].download} Mbps</span>
              <span className="text-emerald-400">UL {series[activeHover].upload} Mbps</span>
            </div>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-xs text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-cyan-400" />
            <span>Download (Mbps)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-400" />
            <span>Upload (Mbps)</span>
          </span>
        </div>
        <span className="font-mono tabular-nums">Dhaka BDIX Core Telemetry</span>
      </div>
    </div>
  );
};

interface ConnectionMixChartProps {
  subscribers: Subscriber[];
}

export const ConnectionMixChart: React.FC<ConnectionMixChartProps> = ({ subscribers }) => {
  const [hoveredType, setHoveredType] = useState<ConnectionType | null>(null);

  const segments = useMemo(() => {
    const defs: Array<{ type: ConnectionType; color: string; bgClass: string }> = [
      { type: 'PPPoE', color: '#22d3ee', bgClass: 'bg-cyan-400' },
      { type: 'Static', color: '#38bdf8', bgClass: 'bg-sky-400' },
      { type: 'Corporate', color: '#10b981', bgClass: 'bg-emerald-400' },
      { type: 'Home', color: '#f59e0b', bgClass: 'bg-amber-400' },
    ];
    const total = Math.max(subscribers.length, 1);
    return defs.map((d) => {
      const items = subscribers.filter((s) => s.connectionType === d.type);
      const mrr = items.reduce((sum, s) => sum + s.monthlyFee, 0);
      return {
        ...d,
        count: items.length,
        pct: Math.round((items.length / total) * 100),
        mrr,
      };
    });
  }, [subscribers]);

  const totalCount = subscribers.length;
  const totalMrr = subscribers.reduce((sum, s) => sum + s.monthlyFee, 0);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;
  const activeSeg = segments.find((s) => s.type === hoveredType);

  return (
    <div className="noc-card flex flex-col justify-between rounded-xl p-5">
      <div className="border-b border-slate-800 pb-4">
        <h3 className="text-sm font-bold text-slate-100">Subscriber Mix & MRR Share</h3>
        <p className="mt-0.5 text-xs text-slate-400">
          Distribution across PPPoE, Static IP, Corporate, and Home lines
        </p>
      </div>

      <div className="my-5 flex flex-col items-center gap-6 sm:flex-row">
        <div className="relative h-40 w-40 shrink-0">
          <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
            <circle cx="80" cy="80" r={radius} fill="none" stroke="#1e293b" strokeWidth="18" />
            {segments.map((seg) => {
              if (seg.count === 0) return null;
              const fraction = seg.count / Math.max(totalCount, 1);
              const dashLen = fraction * circumference;
              const dashOffset = -cumulative * circumference;
              cumulative += fraction;
              const isHighlighted = hoveredType === null || hoveredType === seg.type;
              return (
                <circle
                  key={seg.type}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hoveredType === seg.type ? 21 : 18}
                  strokeDasharray={`${dashLen} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  opacity={isHighlighted ? 1 : 0.3}
                  className="cursor-pointer transition-all duration-150"
                  onMouseEnter={() => setHoveredType(seg.type)}
                  onMouseLeave={() => setHoveredType(null)}
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <div className="font-mono text-xl font-bold text-slate-100 tabular-nums">
              {activeSeg ? activeSeg.count : totalCount}
            </div>
            <div className="text-[11px] font-medium text-slate-400">
              {activeSeg ? activeSeg.type : 'Total Lines'}
            </div>
          </div>
        </div>

        <div className="w-full flex-1 space-y-2.5 text-xs">
          {segments.map((seg) => (
            <div
              key={seg.type}
              onMouseEnter={() => setHoveredType(seg.type)}
              onMouseLeave={() => setHoveredType(null)}
              className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer ${
                hoveredType === seg.type ? 'bg-slate-800/70' : ''
              }`}
            >
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-xs ${seg.bgClass}`} />
                <span className="font-semibold text-slate-200">{seg.type}</span>
              </div>
              <div className="font-mono text-slate-400 tabular-nums">
                {seg.count} ({seg.pct}%) · <span className="font-semibold text-slate-100">৳{seg.mrr.toLocaleString()}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-slate-800 pt-3 text-xs text-slate-400">
        <span>Total Monthly Recurring Billing</span>
        <span className="font-mono font-bold text-cyan-300 tabular-nums">
          ৳{totalMrr.toLocaleString()} / mo
        </span>
      </div>
    </div>
  );
};

interface RevenueCollectionChartProps {
  transactions: BillingTransaction[];
  subscribers: Subscriber[];
}

export const RevenueCollectionChart: React.FC<RevenueCollectionChartProps> = ({
  transactions,
  subscribers,
}) => {
  const [hoverBar, setHoverBar] = useState<string | null>(null);

  const channels = useMemo(() => {
    const bkash = transactions
      .filter((t) => t.gateway === 'bKash')
      .reduce((s, t) => s + t.amount, 0);
    const nagad = transactions
      .filter((t) => t.gateway === 'Nagad')
      .reduce((s, t) => s + t.amount, 0);
    const rocket = transactions
      .filter((t) => t.gateway === 'Rocket')
      .reduce((s, t) => s + t.amount, 0);
    const transfer = transactions
      .filter((t) => t.type === 'Balance Transfer')
      .reduce((s, t) => s + t.amount, 0);
    const duePool = subscribers.reduce((s, sub) => s + sub.dueAmount, 0);
    const mrr = subscribers.reduce((s, sub) => s + sub.monthlyFee, 0);
    const collectedMrr = Math.max(0, mrr - duePool);

    return [
      { key: 'bKash', label: 'bKash', amount: bkash, color: '#E2136E' },
      { key: 'Nagad', label: 'Nagad', amount: nagad, color: '#F7941D' },
      { key: 'Rocket', label: 'Rocket', amount: rocket, color: '#a855f7' },
      { key: 'Collected', label: 'Settled MRR', amount: collectedMrr, color: '#10b981' },
      { key: 'Due', label: 'Pending Due', amount: duePool, color: '#f59e0b' },
      { key: 'Transfer', label: 'Transfers', amount: transfer, color: '#22d3ee' },
    ];
  }, [transactions, subscribers]);

  const maxAmount = Math.max(1000, ...channels.map((c) => c.amount)) * 1.12;
  const activeChannel = channels.find((c) => c.key === hoverBar);

  return (
    <div className="noc-card rounded-xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h3 className="text-sm font-bold text-slate-100">
            Billing Channel & Collection Analytics
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            bKash, Nagad, Rocket, settled MRR, pending dues & wallet transfers (৳ BDT)
          </p>
        </div>
        {activeChannel && (
          <div className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-1.5 font-mono text-xs text-cyan-300 tabular-nums">
            {activeChannel.label}: ৳{activeChannel.amount.toLocaleString()}
          </div>
        )}
      </div>

      <div className="mt-5 grid h-48 grid-cols-6 items-end gap-3 pt-4">
        {channels.map((c) => {
          const pct = Math.max(6, Math.round((c.amount / maxAmount) * 100));
          const isHover = hoverBar === c.key;
          return (
            <div
              key={c.key}
              onMouseEnter={() => setHoverBar(c.key)}
              onMouseLeave={() => setHoverBar(null)}
              className="flex h-full cursor-pointer flex-col items-center justify-end gap-2"
            >
              <div className="font-mono text-[11px] font-semibold text-slate-200 tabular-nums">
                ৳{c.amount >= 1000 ? `${(c.amount / 1000).toFixed(1)}k` : c.amount}
              </div>
              <div className="flex w-full flex-1 items-end justify-center">
                <div
                  style={{
                    height: `${pct}%`,
                    backgroundColor: c.color,
                    opacity: hoverBar && !isHover ? 0.45 : 1,
                  }}
                  className="w-full max-w-[44px] rounded-t-md transition-all duration-150"
                />
              </div>
              <div className="whitespace-nowrap text-center text-[11px] font-medium text-slate-400">
                {c.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface OpticalLaserChartProps {
  subscribers: Subscriber[];
  onSelectSubscriber?: (sub: Subscriber) => void;
}

export const OpticalLaserChart: React.FC<OpticalLaserChartProps> = ({
  subscribers,
  onSelectSubscriber,
}) => {
  const [hoveredSub, setHoveredSub] = useState<Subscriber | null>(null);

  const width = 560;
  const height = 220;
  const pad = { top: 18, right: 20, bottom: 30, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxKm = Math.max(4, ...subscribers.map((s) => s.fiberDistanceKm)) + 0.5;
  const dbmTop = -12;
  const dbmBottom = -32;

  const yForDbm = (dbm: number) => {
    const clamped = Math.max(dbmBottom, Math.min(dbmTop, dbm));
    return pad.top + ((dbmTop - clamped) / (dbmTop - dbmBottom)) * plotH;
  };
  const xForKm = (km: number) => pad.left + (Math.min(maxKm, Math.max(0, km)) / maxKm) * plotW;

  const yWeak = yForDbm(-24);
  const yLos = yForDbm(-27.5);

  return (
    <div className="noc-card rounded-xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h3 className="text-sm font-bold text-slate-100">
            ONU Laser Power vs Fiber Distance (km)
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Optical Rx dBm attenuation across drop fiber runs (hover dot to inspect)
          </p>
        </div>
        <div className="font-mono text-xs text-cyan-300 tabular-nums">
          {subscribers.length} ONUs plotted
        </div>
      </div>

      <div className="relative mt-4">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-56 w-full overflow-visible select-none">
          <rect
            x={pad.left}
            y={yWeak}
            width={plotW}
            height={yLos - yWeak}
            fill="#f59e0b"
            opacity="0.12"
          />
          <rect
            x={pad.left}
            y={yLos}
            width={plotW}
            height={pad.top + plotH - yLos}
            fill="#ef4444"
            opacity="0.15"
          />

          {[-15, -20, -24, -27.5, -31].map((dbm) => {
            const y = yForDbm(dbm);
            return (
              <g key={dbm}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + plotW}
                  y2={y}
                  stroke={dbm === -27.5 ? '#ef4444' : dbm === -24 ? '#f59e0b' : '#1e293b'}
                  strokeDasharray={dbm <= -24 ? '4 3' : '2 3'}
                />
                <text
                  x={pad.left - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-400 font-mono text-[10px]"
                >
                  {dbm}
                </text>
              </g>
            );
          })}

          {[0, 1, 2, 3, 4].map((km) => {
            if (km > maxKm) return null;
            const x = xForKm(km);
            return (
              <text
                key={km}
                x={x}
                y={height - 8}
                textAnchor="middle"
                className="fill-slate-500 font-mono text-[10px]"
              >
                {km} km
              </text>
            );
          })}

          {subscribers.map((s) => {
            const cx = xForKm(s.fiberDistanceKm);
            const cy = yForDbm(s.onuRxDbm);
            const fill =
              s.opticalHealth === 'Optimal'
                ? '#10b981'
                : s.opticalHealth === 'Weak Signal'
                  ? '#f59e0b'
                  : '#ef4444';
            const active = hoveredSub?.id === s.id;
            return (
              <circle
                key={s.id}
                cx={cx}
                cy={cy}
                r={active ? 7 : 5}
                fill={fill}
                stroke="#090d16"
                strokeWidth={2}
                className="cursor-pointer transition-all duration-150"
                onMouseEnter={() => setHoveredSub(s)}
                onMouseLeave={() => setHoveredSub(null)}
                onClick={() => onSelectSubscriber?.(s)}
              />
            );
          })}
        </svg>

        {hoveredSub && (
          <div className="pointer-events-none absolute top-2 right-2 rounded-lg border border-slate-700 bg-[#0d1526] px-3 py-2 text-xs text-white shadow-lg">
            <div className="font-mono font-bold text-cyan-300">
              {hoveredSub.userId} · {hoveredSub.fullName}
            </div>
            <div className="mt-1 font-mono text-slate-300 tabular-nums">
              Rx {hoveredSub.onuRxDbm.toFixed(2)} dBm · {hoveredSub.fiberDistanceKm.toFixed(2)} km ·{' '}
              {hoveredSub.opticalHealth}
            </div>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-xs text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            <span>Optimal (&gt;-24 dBm)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            <span>Weak (-24 to -27.5)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            <span>LOS (&le;-27.5 dBm)</span>
          </span>
        </div>
        <span className="font-mono">GPON/EPON Rx dBm</span>
      </div>
    </div>
  );
};
