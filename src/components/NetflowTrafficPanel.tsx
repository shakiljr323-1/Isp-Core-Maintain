import React, { useState } from 'react';
import { Activity, Award, RefreshCw } from 'lucide-react';
import { ispApi } from '../api/client';
import { NetflowCategoryStat } from '../types';

interface NetflowTrafficPanelProps {
  stats: NetflowCategoryStat[];
  token: string | null;
  onRefreshData: () => void;
  onOpenSlaCertificate?: () => void;
  onRequireAuth?: () => void;
}

const CATEGORY_COLORS: Record<NetflowCategoryStat['category'], { bar: string; dot: string; text: string }> = {
  YouTube: { bar: 'bg-rose-500', dot: 'bg-rose-500', text: 'text-rose-300' },
  Facebook: { bar: 'bg-sky-500', dot: 'bg-sky-500', text: 'text-sky-300' },
  BDIX: { bar: 'bg-emerald-500', dot: 'bg-emerald-500', text: 'text-emerald-300' },
  Gaming: { bar: 'bg-violet-500', dot: 'bg-violet-500', text: 'text-violet-300' },
  International: { bar: 'bg-amber-500', dot: 'bg-amber-500', text: 'text-amber-300' },
};

export const NetflowTrafficPanel: React.FC<NetflowTrafficPanelProps> = ({
  stats,
  token,
  onRefreshData,
  onOpenSlaCertificate,
  onRequireAuth,
}) => {
  const [refreshing, setRefreshing] = useState(false);
  const [localStats, setLocalStats] = useState<NetflowCategoryStat[] | null>(null);

  const items = localStats || stats || [];
  const totalGbps = items.reduce((acc, s) => acc + s.currentGbps, 0);
  const localOffloadPct = items
    .filter((s) => s.category === 'YouTube' || s.category === 'Facebook' || s.category === 'BDIX')
    .reduce((acc, s) => acc + s.sharePct, 0);

  const handleRefresh = async () => {
    if (!token) {
      onRequireAuth?.();
      return;
    }
    setRefreshing(true);
    try {
      const res = await ispApi.refreshNetflowStats(token);
      setLocalStats(res.netflowStats);
      onRefreshData();
    } catch {
      // keep existing readings
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-white">
              NetFlow / sFlow Traffic Category Analyzer
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Real-time IIG, GGC/FNA Cache, BDIX Peering &amp; Gaming traffic breakdown
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onOpenSlaCertificate && (
            <button
              type="button"
              onClick={onOpenSlaCertificate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
            >
              <Award className="h-3.5 w-3.5" />
              99.9% SLA Report
            </button>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-white disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Sample NetFlow
          </button>
        </div>
      </div>

      {/* Aggregate Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800/80 bg-[#070b14] px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-4 font-mono tabular-nums">
          <span className="text-slate-400">
            Core Aggregate:{' '}
            <strong className="text-base text-white">{totalGbps.toFixed(1)} Gbps</strong>
          </span>
          <span className="text-slate-400">
            Cache + BDIX Offload:{' '}
            <strong className="text-emerald-400">{localOffloadPct.toFixed(1)}%</strong>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          {items.map((item) => {
            const palette = CATEGORY_COLORS[item.category];
            return (
              <span key={item.category} className="inline-flex items-center gap-1.5 text-slate-300">
                <span className={`h-2 w-2 rounded-full ${palette.dot}`} />
                {item.category}
              </span>
            );
          })}
        </div>
      </div>

      {/* Proportional Stacked Bar */}
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-900">
        {items.map((item) => {
          const palette = CATEGORY_COLORS[item.category];
          return (
            <div
              key={item.category}
              title={`${item.category}: ${item.currentGbps.toFixed(1)} Gbps (${item.sharePct}%)`}
              style={{ width: `${Math.max(2, item.sharePct)}%` }}
              className={`${palette.bar} transition-all duration-300 first:rounded-l-full last:rounded-r-full`}
            />
          );
        })}
      </div>

      {/* Breakdown Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="py-2 pr-3">Traffic Class</th>
              <th className="py-2 px-3">Primary ASN / Edge Cache</th>
              <th className="py-2 px-3 text-right">Live Rate</th>
              <th className="py-2 px-3 text-right">24h Peak</th>
              <th className="py-2 px-3 text-right">Share</th>
              <th className="py-2 pl-3 text-right">Avg RTT</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {items.map((item) => {
              const palette = CATEGORY_COLORS[item.category];
              return (
                <tr key={item.category} className="hover:bg-slate-900/50">
                  <td className="py-2.5 pr-3 font-medium text-white whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-sm ${palette.dot}`} />
                      <span>{item.category}</span>
                      {item.cacheHitPct !== undefined && (
                        <span className="font-mono text-[10px] text-emerald-400">
                          {item.cacheHitPct}% hit
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-400">{item.topAsn}</td>
                  <td className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums ${palette.text}`}>
                    {item.currentGbps.toFixed(1)} Gbps
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                    {item.peakGbps.toFixed(1)} Gbps
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-200">
                    {item.sharePct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-300">
                    {item.avgLatencyMs.toFixed(1)} ms
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
