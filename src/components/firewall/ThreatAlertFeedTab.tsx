import React, { useMemo, useState } from 'react';
import {
  Ban,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import type { BlacklistReason, FirewallThreatEvent } from './types';

interface ThreatAlertFeedTabProps {
  threats: FirewallThreatEvent[];
  simulating: boolean;
  onSimulateThreat: () => Promise<void>;
  onQuickBlockAttacker: (ip: string, reason: BlacklistReason) => void;
}

function formatUtcTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function mapCategoryToReason(category: FirewallThreatEvent['category']): BlacklistReason {
  if (category === 'SYN Flood') return 'DDoS SYN Flood';
  if (category === 'UDP Amplification') return 'UDP Amplification';
  if (category === 'Port Scan') return 'Port Scanning';
  if (category === 'Brute Force') return 'Brute Force';
  return 'Abuse Notice';
}

export const ThreatAlertFeedTab: React.FC<ThreatAlertFeedTabProps> = ({
  threats,
  simulating,
  onSimulateThreat,
  onQuickBlockAttacker,
}) => {
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<'ALL' | FirewallThreatEvent['actionTaken']>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threats.filter((item) => {
      if (actionFilter !== 'ALL' && item.actionTaken !== actionFilter) return false;
      if (!q) return true;
      return (
        item.sourceIp.toLowerCase().includes(q) ||
        item.targetIpPort.toLowerCase().includes(q) ||
        item.signature.toLowerCase().includes(q) ||
        item.deviceName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [threats, search, actionFilter]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter attacker IP, target IP:port, signature, or firewall..."
              className="w-full rounded-xl border border-slate-800 bg-[#090f1d] py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-xl border border-slate-800 bg-[#060a14] p-1">
            {(['ALL', 'Dropped', 'Blackholed', 'Rate-Limited'] as const).map((act) => (
              <button
                key={act}
                type="button"
                onClick={() => setActionFilter(act)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                  actionFilter === act
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {act === 'ALL' ? 'All Events' : act}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={simulating}
          onClick={() => void onSimulateThreat()}
          className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-50 whitespace-nowrap cursor-pointer"
        >
          {simulating ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Radio className="h-3.5 w-3.5" />
          )}
          <span>{simulating ? 'Capturing Syslog...' : 'Test Live Syslog Event'}</span>
        </button>
      </div>

      {/* Live Threat & IPS Feed Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-[#090f1d]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800/90 bg-[#060a14] text-[11px] font-semibold text-slate-400">
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Firewall Device</th>
                <th className="px-4 py-3">Attack Signature / Type</th>
                <th className="px-4 py-3">Attacker Source IP</th>
                <th className="px-4 py-3">Targeted ISP IP:Port</th>
                <th className="px-4 py-3 text-right">Peak Rate</th>
                <th className="px-4 py-3">Action Taken</th>
                <th className="px-4 py-3 text-right">Mitigate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                    No IPS or DDoS drop events match the active filter.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="transition hover:bg-slate-800/30">
                    <td className="px-4 py-3 font-mono text-[11px] tabular-nums text-slate-400 whitespace-nowrap">
                      {formatUtcTimestamp(item.timestampUtc)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-200 whitespace-nowrap">
                      {item.deviceName}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-white">{item.signature}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {item.category} ·{' '}
                        <span
                          className={
                            item.severity === 'Critical'
                              ? 'font-semibold text-rose-400'
                              : item.severity === 'High'
                                ? 'font-semibold text-amber-300'
                                : 'text-sky-300'
                          }
                        >
                          {item.severity}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold tabular-nums text-rose-300 whitespace-nowrap">
                      {item.sourceIp}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                      {item.targetIpPort}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                      {item.ppsPeak > 0 ? (
                        <div>
                          <div>{item.ppsPeak.toLocaleString()} pps</div>
                          <div className="text-[11px] text-slate-400">{item.bandwidthMbps} Mbps</div>
                        </div>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          item.actionTaken === 'Blackholed'
                            ? 'text-rose-400'
                            : item.actionTaken === 'Dropped'
                              ? 'text-amber-300'
                              : 'text-sky-300'
                        }`}
                      >
                        {item.actionTaken === 'Blackholed' ? (
                          <Zap className="h-3.5 w-3.5" />
                        ) : (
                          <ShieldAlert className="h-3.5 w-3.5" />
                        )}
                        <span>{item.actionTaken}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          onQuickBlockAttacker(item.sourceIp, mapCategoryToReason(item.category))
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/20 cursor-pointer"
                      >
                        <Ban className="h-3 w-3" />
                        <span>Block All</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
