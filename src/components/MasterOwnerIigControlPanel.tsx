import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  RefreshCw,
  Save,
  ShieldCheck,
  Sliders,
  XCircle,
} from 'lucide-react';
import { masterOwnerApi } from '../api/client';
import type {
  IigHeadBridgePolicy,
  IigPackageAccessRequest,
  IigPortalAccessStatus,
  IigTenantAccessGrant,
} from '../types';

interface MasterOwnerIigControlPanelProps {
  token: string;
  canEditPolicyAndGrants?: boolean;
  canApproveFullPackage?: boolean;
  onNotify: (msg: string, isError?: boolean) => void;
}

const STATUS_BADGE: Record<IigPortalAccessStatus, string> = {
  Active: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  Demo: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
  Disabled: 'border-slate-700 bg-slate-800/80 text-slate-300',
  Suspended: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
};

export const MasterOwnerIigControlPanel: React.FC<MasterOwnerIigControlPanelProps> = ({
  token,
  canEditPolicyAndGrants = true,
  canApproveFullPackage = true,
  onNotify,
}) => {
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const [policy, setPolicy] = useState<IigHeadBridgePolicy>({
    allowIigToHeadAccess: true,
    allowHeadToRequestIig: true,
    allowHeadInstantDemo: true,
    defaultDemoDays: 7,
    iigMonthlyPackageBdt: 25000,
    updatedAt: '',
    updatedBy: 'MASTER-OWNER',
  });
  const [grants, setGrants] = useState<IigTenantAccessGrant[]>([]);
  const [requests, setRequests] = useState<IigPackageAccessRequest[]>([]);
  const [filterDirection, setFilterDirection] = useState<
    'All' | 'Head -> IIG Package' | 'IIG -> Head Portal' | 'Pending'
  >('All');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await masterOwnerApi.getIigAccessControl(token);
      setPolicy(res.policy);
      setGrants(res.grants);
      setRequests(res.requests);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to load Master Owner IIG control data.',
        true
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredRequests = useMemo(() => {
    if (filterDirection === 'All') return requests;
    if (filterDirection === 'Pending') {
      return requests.filter((r) => r.status === 'Pending Approval');
    }
    return requests.filter((r) => r.direction === filterDirection);
  }, [requests, filterDirection]);

  const pendingCount = useMemo(
    () => requests.filter((r) => r.status === 'Pending Approval').length,
    [requests]
  );

  const handleSavePolicy = async (nextPartial?: Partial<IigHeadBridgePolicy>) => {
    if (!canEditPolicyAndGrants) return;
    setSavingPolicy(true);
    const payload = nextPartial || {
      allowIigToHeadAccess: policy.allowIigToHeadAccess,
      allowHeadToRequestIig: policy.allowHeadToRequestIig,
      allowHeadInstantDemo: policy.allowHeadInstantDemo,
      defaultDemoDays: Number(policy.defaultDemoDays) || 7,
      iigMonthlyPackageBdt: Number(policy.iigMonthlyPackageBdt) || 25000,
    };
    try {
      const res = await masterOwnerApi.updateIigAccessPolicy(token, payload);
      setPolicy(res.policy);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save policy.', true);
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleUpdateGrant = async (
    tenantId: string,
    patch: { iigPackageStatus?: IigPortalAccessStatus; headAccessFromIig?: IigPortalAccessStatus }
  ) => {
    if (!canEditPolicyAndGrants) return;
    setBusyId(`grant-${tenantId}`);
    try {
      const res = await masterOwnerApi.updateTenantIigGrant(token, tenantId, {
        ...patch,
        demoDays: policy.defaultDemoDays || 7,
      });
      setGrants(res.grants);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update tenant access.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleDecideRequest = async (
    id: string,
    action: 'approve-active' | 'activate-demo' | 'reject' | 'expire'
  ) => {
    setBusyId(id);
    try {
      const res = await masterOwnerApi.decideIigPackageRequest(token, id, {
        action,
        demoDays: policy.defaultDemoDays || 7,
      });
      setRequests(res.requests);
      setGrants(res.grants);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update package request.', true);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Summary */}
      <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-amber-300">
              Master Owner Control Plane · Cross-Portal Package &amp; Demo Authority
            </p>
            <h2 className="text-xl font-bold text-white">
              IIG Section, Head Portal Access &amp; Demo Control Center
            </h2>
            <p className="text-xs text-slate-400">
              Control IIG -&gt; Head Portal access, Head Portal -&gt; IIG package requests, instant demos, and per-tenant permissions from one place.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-[#060a14] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync State</span>
          </button>
        </div>

        {/* Global Master Owner Switches */}
        <div className="rounded-xl border border-slate-800 bg-[#060a14] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Sliders className="h-4 w-4 text-amber-400" />
              <span>Global Platform Access Switches</span>
            </div>
            {canEditPolicyAndGrants && (
              <button
                type="button"
                disabled={savingPolicy}
                onClick={() => void handleSavePolicy()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingPolicy ? 'Saving Policy...' : 'Save Policy Settings'}</span>
              </button>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {(
              [
                {
                  key: 'allowIigToHeadAccess',
                  title: 'IIG -> Head Portal Access',
                  desc: 'Allow operators in the IIG section to open or request Head Portal access.',
                },
                {
                  key: 'allowHeadToRequestIig',
                  title: 'Head -> IIG Package Requests',
                  desc: 'Allow Head Portal users to request adding the IIG section to their package.',
                },
                {
                  key: 'allowHeadInstantDemo',
                  title: 'Self-Service Instant Demo',
                  desc: 'Auto-activate timed Demo when requested (still logged as Package Request).',
                },
              ] as const
            ).map((item) => {
              const enabled = policy[item.key];
              return (
                <div
                  key={item.key}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-[#0c111e] p-3.5"
                >
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-white">{item.title}</div>
                    <div className="text-[11px] leading-relaxed text-slate-400">{item.desc}</div>
                  </div>
                  <button
                    type="button"
                    disabled={!canEditPolicyAndGrants || savingPolicy}
                    onClick={() => {
                      const nextVal = !enabled;
                      setPolicy((prev) => ({ ...prev, [item.key]: nextVal }));
                      void handleSavePolicy({ [item.key]: nextVal });
                    }}
                    className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold transition ${
                      enabled
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                        : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                    }`}
                  >
                    {enabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300">
                Default Demo Trial Duration (Days)
              </label>
              <input
                type="number"
                min={1}
                max={30}
                disabled={!canEditPolicyAndGrants}
                value={policy.defaultDemoDays}
                onChange={(e) =>
                  setPolicy((prev) => ({ ...prev, defaultDemoDays: Number(e.target.value) || 7 }))
                }
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300">
                Standard IIG Package Monthly Fee (BDT)
              </label>
              <input
                type="number"
                min={1000}
                max={500000}
                step={500}
                disabled={!canEditPolicyAndGrants}
                value={policy.iigMonthlyPackageBdt}
                onChange={(e) =>
                  setPolicy((prev) => ({
                    ...prev,
                    iigMonthlyPackageBdt: Number(e.target.value) || 25000,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Per-Tenant IIG & Head Access Grants Matrix */}
      <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-white">
              Per-Tenant Access Matrix (Head &lt;-&gt; IIG Entitlements)
            </h3>
          </div>
          <span className="font-mono text-xs text-slate-400">{grants.length} Tenants Managed</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-4">Tenant / ISP Portal</th>
                <th className="py-2.5 pr-4">Head Portal -&gt; IIG Section</th>
                <th className="py-2.5 pr-4">IIG -&gt; Head Portal Bridge</th>
                <th className="py-2.5">Updated By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {grants.map((g) => (
                <tr key={g.tenantId} className="text-slate-200">
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-white">{g.tenantName}</div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {g.packageTier} · ৳{(g.monthlyFeeBdt || 25000).toLocaleString()}/mo
                    </div>
                  </td>
                  <td className="py-3 pr-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        disabled={!canEditPolicyAndGrants || busyId === `grant-${g.tenantId}`}
                        value={g.iigPackageStatus}
                        onChange={(e) =>
                          void handleUpdateGrant(g.tenantId, {
                            iigPackageStatus: e.target.value as IigPortalAccessStatus,
                          })
                        }
                        className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs font-semibold ${STATUS_BADGE[g.iigPackageStatus]}`}
                      >
                        <option value="Active" className="bg-slate-950 text-white">Active</option>
                        <option value="Demo" className="bg-slate-950 text-white">Demo</option>
                        <option value="Disabled" className="bg-slate-950 text-white">Disabled</option>
                        <option value="Suspended" className="bg-slate-950 text-white">Suspended</option>
                      </select>
                      {g.iigPackageStatus === 'Demo' && g.demoExpiresAt && (
                        <span className="font-mono text-[10px] text-cyan-300">
                          Exp: {g.demoExpiresAt.slice(0, 10)}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 pr-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        disabled={!canEditPolicyAndGrants || busyId === `grant-${g.tenantId}`}
                        value={g.headAccessFromIig}
                        onChange={(e) =>
                          void handleUpdateGrant(g.tenantId, {
                            headAccessFromIig: e.target.value as IigPortalAccessStatus,
                          })
                        }
                        className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs font-semibold ${STATUS_BADGE[g.headAccessFromIig]}`}
                      >
                        <option value="Active" className="bg-slate-950 text-white">Active</option>
                        <option value="Demo" className="bg-slate-950 text-white">Demo</option>
                        <option value="Disabled" className="bg-slate-950 text-white">Disabled</option>
                        <option value="Suspended" className="bg-slate-950 text-white">Suspended</option>
                      </select>
                      {g.headAccessFromIig === 'Demo' && g.headDemoExpiresAt && (
                        <span className="font-mono text-[10px] text-cyan-300">
                          Exp: {g.headDemoExpiresAt.slice(0, 10)}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                    {g.updatedBy}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Unified Package & Demo Requests Queue */}
      <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">
              All Package &amp; Demo Requests ({requests.length})
            </h3>
            {pendingCount > 0 && (
              <span className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                {pendingCount} Pending
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', 'Pending', 'Head -> IIG Package', 'IIG -> Head Portal'] as const).map(
              (f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilterDirection(f)}
                  className={`whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                    filterDirection === f
                      ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                      : 'border-slate-700 bg-[#060a14] text-slate-400 hover:text-white'
                  }`}
                >
                  {f}
                </button>
              )
            )}
          </div>
        </div>

        {filteredRequests.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#060a14] p-6 text-center text-xs text-slate-400">
            No package or demo requests match the current filter yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 pr-3">Package Req No</th>
                  <th className="py-2.5 pr-3">Direction &amp; Package</th>
                  <th className="py-2.5 pr-3">Company / Requester</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5">Master Owner Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredRequests.map((req) => (
                  <tr key={req.id} className="text-slate-200">
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <div className="font-mono font-bold text-amber-300">{req.requestNo}</div>
                      <div className="font-mono text-[10px] text-slate-400">
                        {new Date(req.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded border border-cyan-500/35 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                          {req.direction}
                        </span>
                        <span className="font-semibold text-white">{req.packageName}</span>
                      </div>
                      {req.notes && (
                        <div className="mt-1 text-[11px] text-slate-400">{req.notes}</div>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-white">{req.companyName}</div>
                      <div className="text-[11px] text-slate-400">
                        {req.requesterName} ({req.requesterRole})
                        {req.contactPhone ? ` · ${req.contactPhone}` : ''}
                      </div>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          req.status === 'Approved & Active'
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : req.status === 'Demo Active'
                              ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                              : req.status === 'Rejected' || req.status === 'Expired'
                                ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                                : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {req.status}
                      </span>
                      {req.demoExpiresAt && (
                        <div className="mt-1 font-mono text-[10px] text-cyan-300">
                          Exp {req.demoExpiresAt.slice(0, 10)}
                        </div>
                      )}
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {canApproveFullPackage && req.status !== 'Approved & Active' && (
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => void handleDecideRequest(req.id, 'approve-active')}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Approve Package</span>
                          </button>
                        )}
                        {req.status !== 'Demo Active' && req.status !== 'Approved & Active' && (
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => void handleDecideRequest(req.id, 'activate-demo')}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-cyan-500/45 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
                          >
                            <Clock className="h-3 w-3" />
                            <span>Start {policy.defaultDemoDays}d Demo</span>
                          </button>
                        )}
                        {req.status !== 'Rejected' && (
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => void handleDecideRequest(req.id, 'reject')}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                          >
                            <XCircle className="h-3 w-3" />
                            <span>Reject / Revoke</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
