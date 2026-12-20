import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  GitBranch,
  Play,
  PlusCircle,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import type { StaffAccount } from '../types';
import {
  type MacResellerAutoRule,
  type ResellerAutoAssignSummary,
  type ResellerMatchType,
  type SyncedSnapshotUser,
  loadLocalResellerRules,
  loadLocalSyncedUsers,
  runLocalAutoAssign,
  saveLocalResellerRules,
  saveLocalSyncedUsers,
} from '../utils/nationalOnboardingStore';

interface MacResellerAutoMappingPanelProps {
  token?: string;
  resellers: StaffAccount[];
  onNotify: (msg: string) => void;
}

const MATCH_TYPE_LABEL: Record<ResellerMatchType, string> = {
  username_prefix: 'Username Prefix',
  ppp_profile_pool: 'PPP Profile / IP Pool',
  comment_vlan: 'Router Comment / VLAN ID',
};

export const MacResellerAutoMappingPanel: React.FC<MacResellerAutoMappingPanelProps> = ({
  token,
  resellers,
  onNotify,
}) => {
  const [rules, setRules] = useState<MacResellerAutoRule[]>(() => loadLocalResellerRules());
  const [syncedUsers, setSyncedUsers] = useState<SyncedSnapshotUser[]>(() => loadLocalSyncedUsers());
  const [summary, setSummary] = useState<ResellerAutoAssignSummary[]>([]);
  const [lastStats, setLastStats] = useState<{ assigned: number; unmatched: number; at: string } | null>(null);
  const [running, setRunning] = useState(false);
  const [modeLabel, setModeLabel] = useState<'live-api' | 'demo-local'>('demo-local');

  const resellerOptions = useMemo(() => {
    if (resellers.length > 0) {
      return resellers.map((r) => ({
        id: r.id,
        name: r.resellerBrandName || r.fullName,
        commissionPct: r.commissionPct ?? 20,
      }));
    }
    return [
      { id: 'stf-res-01', name: 'Uttara Fiber Link (MAC)', commissionPct: 22 },
      { id: 'stf-res-02', name: 'Banani FastNet (MAC)', commissionPct: 18 },
      { id: 'stf-res-03', name: 'Mirpur Metro Net (MAC)', commissionPct: 20 },
    ];
  }, [resellers]);

  const [ruleName, setRuleName] = useState('');
  const [matchType, setMatchType] = useState<ResellerMatchType>('username_prefix');
  const [matchPattern, setMatchPattern] = useState('');
  const [targetResellerId, setTargetResellerId] = useState(resellerOptions[0]?.id || 'stf-res-01');
  const [commissionPct, setCommissionPct] = useState(20);

  useEffect(() => {
    if (!token || token.startsWith('demo-local-token:')) return;
    let active = true;
    fetch('/api/resellers/auto-map-rules', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.rules)) return;
        setRules(data.rules);
        saveLocalResellerRules(data.rules);
        if (Array.isArray(data.syncedUsers)) {
          setSyncedUsers(data.syncedUsers);
          saveLocalSyncedUsers(data.syncedUsers);
        }
        setModeLabel('live-api');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token]);

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim() || !matchPattern.trim()) {
      onNotify('Enter both a rule name and match pattern.');
      return;
    }
    const target = resellerOptions.find((r) => r.id === targetResellerId) || resellerOptions[0];

    if (token && !token.startsWith('demo-local-token:')) {
      try {
        const res = await fetch('/api/resellers/auto-map-rules', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            ruleName: ruleName.trim(),
            matchType,
            matchPattern: matchPattern.trim(),
            resellerId: target.id,
            resellerName: target.name,
            commissionPct,
          }),
        });
        if (res.ok) {
          const payload = await res.json();
          setRules(payload.rules);
          saveLocalResellerRules(payload.rules);
          setModeLabel('live-api');
          setRuleName('');
          setMatchPattern('');
          onNotify(`Added rule "${payload.rule.ruleName}" for ${target.name}.`);
          return;
        }
      } catch {
        // Fallback to localStorage
      }
    }

    const row: MacResellerAutoRule = {
      id: `rmap-${Date.now()}`,
      ruleName: ruleName.trim(),
      matchType,
      matchPattern: matchPattern.trim(),
      resellerId: target.id,
      resellerName: target.name,
      commissionPct: Math.min(90, Math.max(0, Number(commissionPct) || 20)),
      monthlyArpuBdt: 850,
      priority: rules.length + 1,
      enabled: true,
      lastMatchedCount: 0,
      lastAssignedAt: null,
    };
    const next = [...rules, row];
    setRules(next);
    saveLocalResellerRules(next);
    setRuleName('');
    setMatchPattern('');
    onNotify(`Saved rule "${row.ruleName}" in Demo Mode.`);
  };

  const handleDeleteRule = async (id: string) => {
    if (token && !token.startsWith('demo-local-token:')) {
      try {
        const res = await fetch(`/api/resellers/auto-map-rules/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const payload = await res.json();
          setRules(payload.rules);
          saveLocalResellerRules(payload.rules);
          onNotify('Removed auto-assignment rule.');
          return;
        }
      } catch {
        // Fall through
      }
    }
    const next = rules.filter((r) => r.id !== id);
    setRules(next);
    saveLocalResellerRules(next);
    onNotify('Removed auto-assignment rule.');
  };

  const handleRunAutoAssign = async () => {
    setRunning(true);
    try {
      if (token && !token.startsWith('demo-local-token:')) {
        const res = await fetch('/api/resellers/auto-assign', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const payload = await res.json();
          setRules(payload.rules);
          saveLocalResellerRules(payload.rules);
          setSyncedUsers(payload.syncedUsers);
          saveLocalSyncedUsers(payload.syncedUsers);
          setSummary(payload.summary);
          setLastStats({
            assigned: payload.assignedCount,
            unmatched: payload.unmatchedCount,
            at: payload.assignedAt,
          });
          setModeLabel('live-api');
          onNotify(
            `Auto-assigned ${payload.assignedCount} synced subscriber(s) to MAC Resellers (${payload.unmatchedCount} direct ISP).`
          );
          return;
        }
      }

      const result = runLocalAutoAssign(syncedUsers, rules);
      setSyncedUsers(result.updatedUsers);
      setRules(result.updatedRules);
      setSummary(result.summary);
      setLastStats({
        assigned: result.assignedCount,
        unmatched: result.unmatchedCount,
        at: result.assignedAt,
      });
      setModeLabel('demo-local');
      onNotify(
        `Demo Mode Auto-Assign: ${result.assignedCount} matched across ${result.summary.length} MAC reseller(s).`
      );
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-5 mt-5">
      <div className="noc-card rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
              <GitBranch className="h-4 w-4" />
              <span>MAC Reseller Auto-Grouping Engine</span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-slate-100">
              Auto-Assignment Rules &amp; Commission Rollup
            </h3>
            <p className="text-xs text-slate-400">
              Define rules by Username Prefix (<span className="font-mono text-cyan-300">res_uttara_*</span>), PPP Profile / IP Pool, or Router Comment / VLAN ID, then run Auto-Assign to map synced users into reseller wallets.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 font-mono text-[11px] text-slate-300">
              {modeLabel === 'live-api' ? 'VPS API Ready' : 'Demo Mode'}
            </span>
            <button
              type="button"
              disabled={running || rules.length === 0}
              onClick={() => void handleRunAutoAssign()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500 transition disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{running ? 'Running...' : 'Run Auto-Assign'}</span>
            </button>
          </div>
        </div>

        {/* Add Rule Form */}
        <form onSubmit={handleAddRule} className="grid gap-3 rounded-xl border border-slate-800 bg-[#080d18] p-4 sm:grid-cols-12">
          <div className="sm:col-span-3">
            <label className="mb-1 block text-[11px] font-semibold text-slate-400">Rule Name</label>
            <input
              type="text"
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="Gulshan Reseller Prefix"
              className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 text-xs text-slate-100"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold text-slate-400">Match By</label>
            <select
              value={matchType}
              onChange={(e) => setMatchType(e.target.value as ResellerMatchType)}
              className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-2.5 py-2 text-xs text-slate-100"
            >
              <option value="username_prefix">Username Prefix</option>
              <option value="ppp_profile_pool">PPP Profile / IP Pool</option>
              <option value="comment_vlan">Comment / VLAN ID</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <label className="mb-1 block text-[11px] font-semibold text-slate-400">Pattern (| for OR)</label>
            <input
              type="text"
              value={matchPattern}
              onChange={(e) => setMatchPattern(e.target.value)}
              placeholder="res_uttara_* or VLAN-210|RES:MRP"
              className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 font-mono text-xs text-slate-100"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold text-slate-400">Target Reseller</label>
            <select
              value={targetResellerId}
              onChange={(e) => {
                setTargetResellerId(e.target.value);
                const found = resellerOptions.find((r) => r.id === e.target.value);
                if (found) setCommissionPct(found.commissionPct);
              }}
              className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-2.5 py-2 text-xs text-slate-100"
            >
              {resellerOptions.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-1">
            <label className="mb-1 block text-[11px] font-semibold text-slate-400">Comm %</label>
            <input
              type="number"
              min={0}
              max={90}
              value={commissionPct}
              onChange={(e) => setCommissionPct(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-2 py-2 font-mono text-xs text-slate-100"
            />
          </div>
          <div className="sm:col-span-1 flex items-end">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center rounded-lg bg-emerald-600 px-2.5 py-2 text-xs font-bold text-white hover:bg-emerald-500 transition"
              title="Add Auto-Assignment Rule"
            >
              <PlusCircle className="h-4 w-4" />
            </button>
          </div>
        </form>

        {/* Active Rules Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="bg-[#080d18] text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Rule Name</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Match Pattern</th>
                <th className="px-4 py-3">Target MAC Reseller</th>
                <th className="px-4 py-3 text-right">Comm %</th>
                <th className="px-4 py-3 text-right">Matched</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rules.map((rule) => (
                <tr key={rule.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 font-semibold text-slate-100">{rule.ruleName}</td>
                  <td className="px-4 py-3 text-slate-300">{MATCH_TYPE_LABEL[rule.matchType]}</td>
                  <td className="px-4 py-3 font-mono text-cyan-300">{rule.matchPattern}</td>
                  <td className="px-4 py-3 font-medium text-emerald-300">{rule.resellerName}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-300">
                    {rule.commissionPct}%
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-100">
                    {rule.lastMatchedCount}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void handleDeleteRule(rule.id)}
                      aria-label={`Delete rule ${rule.ruleName}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-950/50 hover:text-rose-300 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Auto-Assign Commission Summary */}
        {summary.length > 0 && (
          <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-950/15 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>MAC Reseller Auto-Assignment &amp; Commission Summary</span>
              </div>
              {lastStats && (
                <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                  {lastStats.assigned} assigned · {lastStats.unmatched} direct ISP · {new Date(lastStats.at).toLocaleTimeString()}
                </span>
              )}
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              {summary.map((row) => (
                <div
                  key={row.resellerId}
                  className="glass-neu-3d-tile rounded-xl p-4 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-100 truncate">{row.resellerName}</span>
                    <span className="font-mono text-[11px] text-amber-300 shrink-0">
                      {row.commissionPct}%
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono tabular-nums">
                    <div>
                      <div className="text-[10px] text-slate-400">Assigned / Active</div>
                      <div className="text-sm font-bold text-cyan-300">
                        <Users className="mr-1 inline h-3 w-3" />
                        {row.assignedUsers} / {row.activeUsers}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-slate-400">Est. Commission</div>
                      <div className="text-sm font-bold text-emerald-400">
                        <Wallet className="mr-1 inline h-3 w-3" />
                        ৳{row.estimatedCommissionBdt.toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Gross Active Billing: ৳{row.grossBillingBdt.toLocaleString()} · {row.matchedRules.join(', ')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
