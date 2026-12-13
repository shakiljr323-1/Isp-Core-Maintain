import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  RefreshCw,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import { ispApi } from '../../api/client';
import type { CapacityForecastItem, CapacityForecastPayload } from './types';

interface CapacityForecasterModuleProps {
  token: string;
  onToast?: (msg: string) => void;
}

type CategoryFilter = 'ALL' | CapacityForecastItem['category'];

export const CapacityForecasterModule: React.FC<CapacityForecasterModuleProps> = ({
  token,
  onToast,
}) => {
  const [data, setData] = useState<CapacityForecastPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [growthMultiplier, setGrowthMultiplier] = useState<number>(1.0);

  const loadForecast = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await ispApi.getCapacityForecast(token);
      setData(res);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to compute predictive capacity forecast.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadForecast();
  }, [loadForecast]);

  const simulatedItems = useMemo(() => {
    const raw = data?.items || [];
    return raw
      .map((item) => {
        const adjGrowth = Number((item.weeklyGrowthPct * growthMultiplier).toFixed(1));
        const calcDays = (targetPct: number) => {
          if (item.currentPeakPct >= targetPct) return 0;
          if (adjGrowth <= 0.05) return 365;
          return Math.min(365, Math.max(1, Math.round(((targetPct - item.currentPeakPct) / adjGrowth) * 7)));
        };
        const daysToWarning85 = calcDays(85);
        const daysToSaturation95 = calcDays(95);
        const severity: CapacityForecastItem['severity'] =
          daysToSaturation95 <= 30 ? 'Critical' : daysToSaturation95 <= 90 ? 'Warning' : 'Healthy';
        return {
          ...item,
          weeklyGrowthPct: adjGrowth,
          daysToWarning85,
          daysToSaturation95,
          severity,
        };
      })
      .filter((item) => categoryFilter === 'ALL' || item.category === categoryFilter)
      .sort((a, b) => a.daysToSaturation95 - b.daysToSaturation95);
  }, [data?.items, categoryFilter, growthMultiplier]);

  const liveStats = useMemo(() => {
    const critical = simulatedItems.filter((i) => i.severity === 'Critical').length;
    const warning = simulatedItems.filter((i) => i.severity === 'Warning').length;
    const soonest = simulatedItems[0]?.daysToSaturation95 ?? 0;
    return { critical, warning, soonest };
  }, [simulatedItems]);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-5 text-xs text-rose-200 flex items-center justify-between">
        <span>{loadError}</span>
        <button
          type="button"
          onClick={() => void loadForecast()}
          className="rounded-lg border border-rose-500/40 px-3 py-1.5 font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="font-display text-lg font-bold text-white">
            Predictive Capacity &amp; Bottleneck Forecaster
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Days-to-saturation modeling across OLT PON ports, POP uplinks, and IIG / BDIX circuits based on prime-hour traffic growth ({data?.summary.peakWindowLabel})
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void loadForecast();
            onToast?.('Recalculated predictive capacity trends from live OLT & backbone telemetry.');
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Recalculate Forecast
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Soonest Saturation Window</span>
            <CalendarClock className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-rose-400 tabular-nums">
            {liveStats.soonest} days
          </div>
          <div className="mt-1 text-xs text-slate-400">To 95% peak congestion threshold</div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Critical Bottlenecks (&le; 30d)</span>
            <AlertTriangle className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            {liveStats.critical} links
          </div>
          <div className="mt-1 text-xs text-slate-400">Immediate PON split or NTTN upgrade</div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Warning Horizon (31–90d)</span>
            <TrendingUp className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {liveStats.warning} links
          </div>
          <div className="mt-1 text-xs text-slate-400">Plan carrier procurement lead time</div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Avg Weekly Peak Growth</span>
            <SlidersHorizontal className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            +{(Number(data?.summary.avgWeeklyGrowthPct || 1.6) * growthMultiplier).toFixed(1)}% / wk
          </div>
          <div className="mt-1 text-xs text-slate-400">Scenario factor: {growthMultiplier.toFixed(1)}x</div>
        </div>
      </div>

      {/* Filter Tabs + Growth What-If Scenario Slider */}
      <div className="noc-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#080d18] p-1">
          {(['ALL', 'OLT PON Port', 'POP Uplink', 'IIG / BDIX Link'] as CategoryFilter[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                categoryFilter === cat
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {cat === 'ALL' ? 'All Infrastructure' : cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <label className="text-xs text-slate-400 whitespace-nowrap">
            Traffic Growth Stress Test:
          </label>
          <input
            type="range"
            min="0.5"
            max="2.5"
            step="0.25"
            value={growthMultiplier}
            onChange={(e) => setGrowthMultiplier(Number(e.target.value))}
            className="w-36 accent-cyan-500"
          />
          <span className="font-mono text-xs font-semibold text-cyan-300 tabular-nums w-12 text-right">
            {growthMultiplier.toFixed(2)}x
          </span>
        </div>
      </div>

      {/* Saturation Projection Table */}
      <div className="noc-card rounded-xl p-5 overflow-x-auto">
        {simulatedItems.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            No capacity items match the selected filter.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 font-mono text-[10px] text-slate-500">
                <th className="py-2.5 pr-3">Circuit / PON Resource</th>
                <th className="py-2.5 px-2">Current Peak Load</th>
                <th className="py-2.5 px-2">6-Week Trend</th>
                <th className="py-2.5 px-2 text-right">Growth / Wk</th>
                <th className="py-2.5 px-2 text-right">Days to 85%</th>
                <th className="py-2.5 px-2 text-right">Days to 95%</th>
                <th className="py-2.5 pl-3">Recommended Engineering Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {simulatedItems.map((item) => {
                const barTone =
                  item.severity === 'Critical'
                    ? 'bg-rose-500'
                    : item.severity === 'Warning'
                      ? 'bg-amber-400'
                      : 'bg-emerald-500';
                const textTone =
                  item.severity === 'Critical'
                    ? 'text-rose-400'
                    : item.severity === 'Warning'
                      ? 'text-amber-300'
                      : 'text-emerald-400';

                const maxPt = Math.max(95, ...item.trendPoints);
                const sparkPath = item.trendPoints
                  .map((pt, i) => {
                    const x = 4 + (i / Math.max(1, item.trendPoints.length - 1)) * 72;
                    const y = 24 - (pt / maxPt) * 20;
                    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                  })
                  .join(' ');

                return (
                  <tr key={item.id} className="hover:bg-slate-800/30 align-top">
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-slate-100">{item.name}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {item.category} · {item.location} · {item.capacityLabel}
                      </div>
                    </td>
                    <td className="py-3 px-2 min-w-[150px]">
                      <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                        <span className="text-slate-200">{item.currentLoadValue}</span>
                        <span className={`font-semibold ${textTone}`}>{item.currentPeakPct}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full ${barTone}`}
                          style={{ width: `${Math.min(100, item.currentPeakPct)}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3 px-2">
                      <svg viewBox="0 0 80 28" className="h-7 w-20">
                        <path
                          d={sparkPath}
                          fill="none"
                          stroke={
                            item.severity === 'Critical'
                              ? '#f43f5e'
                              : item.severity === 'Warning'
                                ? '#fbbf24'
                                : '#10b981'
                          }
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums text-cyan-300">
                      +{item.weeklyGrowthPct}%
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-300">
                      {item.daysToWarning85 === 0 ? 'Now' : `${item.daysToWarning85}d`}
                    </td>
                    <td className={`py-3 px-2 text-right font-mono font-bold tabular-nums ${textTone}`}>
                      {item.daysToSaturation95 === 0 ? 'Saturated' : `${item.daysToSaturation95}d`}
                      <div className="text-[10px] font-normal">{item.severity}</div>
                    </td>
                    <td className="py-3 pl-3 text-xs text-slate-300 max-w-xs">
                      {item.recommendedAction}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
