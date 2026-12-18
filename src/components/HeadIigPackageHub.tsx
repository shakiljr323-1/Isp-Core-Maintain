import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Globe,
  Lock,
  PackagePlus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { iigCmsApi } from '../api/client';
import type {
  IigHeadBridgePolicy,
  IigPackageAccessRequest,
  IigTenantAccessGrant,
} from '../types';

interface HeadIigPackageHubProps {
  token: string | null;
  portalId?: string;
  portalLabel?: string;
  actorName?: string;
  compact?: boolean;
  onOpenIigWorkspace?: () => void;
  onOpenIigPublicSection?: () => void;
  onOpenStandaloneIigPortal?: () => void;
  onOpenAuth?: () => void;
  onNotify?: (message: string) => void;
  onGrantStatusChange?: (grant: IigTenantAccessGrant | null) => void;
}

export const HeadIigPackageHub: React.FC<HeadIigPackageHubProps> = ({
  token,
  portalId,
  portalLabel,
  actorName,
  compact = false,
  onOpenIigWorkspace,
  onOpenIigPublicSection,
  onOpenStandaloneIigPortal,
  onOpenAuth,
  onNotify,
  onGrantStatusChange,
}) => {
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<'demo' | 'package' | null>(null);
  const [policy, setPolicy] = useState<IigHeadBridgePolicy | null>(null);
  const [grant, setGrant] = useState<IigTenantAccessGrant | null>(null);
  const [requests, setRequests] = useState<IigPackageAccessRequest[]>([]);
  const [activeTenantName, setActiveTenantName] = useState(portalLabel || '');
  const [errorMsg, setErrorMsg] = useState('');

  const [requestFormOpen, setRequestFormOpen] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'Monthly' | 'Annual (15% Off)'>('Monthly');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [notes, setNotes] = useState('');

  const loadState = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await iigCmsApi.getAccessPolicy(token, portalId);
      setPolicy(res.policy);
      setGrant(res.grant);
      setActiveTenantName(res.activeTenantName);
      setRequests(res.requests.filter((r) => r.direction === 'Head -> IIG Package'));
      onGrantStatusChange?.(res.grant);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to check IIG package status.');
    } finally {
      setLoading(false);
    }
  }, [token, portalId]);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const status = grant?.iigPackageStatus || 'Disabled';
  const hasAccess = status === 'Active' || status === 'Demo';
  const monthlyBdt = policy?.iigMonthlyPackageBdt || 25000;
  const computedPayable =
    billingCycle === 'Annual (15% Off)' ? Math.round(monthlyBdt * 12 * 0.85) : monthlyBdt;

  const handleSubmitPackageOrDemo = async (requestType: 'Full Package' | 'Demo Trial') => {
    if (!token) {
      onOpenAuth?.();
      return;
    }
    setBusy(requestType === 'Demo Trial' ? 'demo' : 'package');
    setErrorMsg('');
    try {
      const res = await iigCmsApi.submitHeadIigPackageRequest(token, {
        requestType,
        billingCycle: requestType === 'Full Package' ? billingCycle : 'Monthly',
        tenantId: portalId,
        contactPhone: contactPhone.trim() || undefined,
        contactEmail: contactEmail.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setPolicy(res.policy);
      setGrant(res.grant);
      setRequests((prev) => [res.request, ...prev]);
      setRequestFormOpen(false);
      onGrantStatusChange?.(res.grant);
      onNotify?.(res.message);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Request failed.';
      setErrorMsg(msg);
      onNotify?.(msg);
    } finally {
      setBusy(null);
    }
  };

  if (compact) {
    return (
      <div className="rounded-2xl border border-amber-500/35 bg-[#0c1424] px-5 py-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                IIG Section &amp; NTTN Package Control
              </span>
              <span
                className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  status === 'Active'
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : status === 'Demo'
                      ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                      : status === 'Suspended'
                        ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                        : 'border-slate-700 bg-slate-800/80 text-slate-300'
                }`}
              >
                {status === 'Active'
                  ? 'Active in Package'
                  : status === 'Demo'
                    ? `Demo Active${grant?.demoExpiresAt ? ` (ends ${grant.demoExpiresAt.slice(0, 10)})` : ''}`
                    : status === 'Suspended'
                      ? 'Suspended by Master Owner'
                      : `Not in Package · ৳${monthlyBdt.toLocaleString()}/mo`}
              </span>
            </div>
            <h3 className="text-sm font-bold text-slate-100">
              Add Full IIG &amp; NTTN Carrier Suite to Head Portal Package
            </h3>
            <p className="text-xs text-slate-400">
              Head Portal can take an instant demo or submit a package upgrade request for the IIG hardware, BGP/IPAM, Looking Glass &amp; Wholesale Portal. All requests &amp; grants are managed from the Master Owner Panel.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {hasAccess && onOpenIigWorkspace && (
              <button
                type="button"
                onClick={onOpenIigWorkspace}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>Open IIG Workspace</span>
              </button>
            )}
            {status !== 'Active' && status !== 'Suspended' && policy?.allowHeadToRequestIig !== false && (
              <>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void handleSubmitPackageOrDemo('Demo Trial')}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-cyan-500/45 bg-cyan-500/15 px-3.5 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {busy === 'demo'
                      ? 'Activating Demo...'
                      : `Take ${policy?.defaultDemoDays || 7}-Day IIG Demo`}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => {
                    if (!token) {
                      onOpenAuth?.();
                    } else if (onOpenIigWorkspace) {
                      onOpenIigWorkspace();
                    } else {
                      setRequestFormOpen((v) => !v);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
                >
                  <PackagePlus className="h-3.5 w-3.5" />
                  <span>Add IIG to Package</span>
                </button>
              </>
            )}
          </div>
        </div>
        {errorMsg && (
          <div className="text-xs text-rose-300">{errorMsg}</div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Head Portal -&gt; IIG Package &amp; Demo Center
            </span>
            <span
              className={`rounded border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                status === 'Active'
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : status === 'Demo'
                    ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                    : status === 'Suspended'
                      ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                      : 'border-slate-700 bg-slate-800 text-slate-300'
              }`}
            >
              Status: {status}
            </span>
          </div>
          <h2 className="text-xl font-bold text-white">
            IIG Section &amp; Carrier NTTN Suite ({activeTenantName || 'Head Portal'})
          </h2>
          <p className="max-w-2xl text-xs leading-relaxed text-slate-400">
            Request adding the complete IIG Gateway, Hardware Inventory, Port Mapping, IPAM/ASN, and Wholesale Portal into your organization&apos;s package or launch a live demo. Every request is recorded as a Package Request and governed by the Master Owner Panel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadState()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-[#060a14] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Status</span>
          </button>
          {onOpenIigPublicSection && (
            <button
              type="button"
              onClick={onOpenIigPublicSection}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-[#060a14] px-3.5 py-2 text-xs font-semibold text-cyan-300 hover:border-cyan-500/40"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Preview Public /iig</span>
            </button>
          )}
          {hasAccess && onOpenStandaloneIigPortal && (
            <button
              type="button"
              onClick={onOpenStandaloneIigPortal}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-cyan-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-cyan-500"
            >
              <span>Open /iig-portal</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Status & Actions Grid */}
      <div className="grid gap-4 rounded-xl border border-slate-800 bg-[#060a14] p-4 sm:grid-cols-3">
        <div>
          <div className="text-[11px] font-medium text-slate-400">Package Entitlement</div>
          <div className="mt-1 flex items-center gap-2 text-sm font-bold text-white">
            {status === 'Active' ? (
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            ) : status === 'Demo' ? (
              <Clock className="h-4 w-4 text-cyan-400" />
            ) : (
              <Lock className="h-4 w-4 text-amber-400" />
            )}
            <span>
              {status === 'Active'
                ? 'Active Full Package'
                : status === 'Demo'
                  ? `Demo Trial Active (${policy?.defaultDemoDays || 7}d)`
                  : status === 'Suspended'
                    ? 'Suspended by Master Owner'
                    : 'Not Included Yet'}
            </span>
          </div>
          {status === 'Demo' && grant?.demoExpiresAt && (
            <div className="mt-1 font-mono text-[11px] text-cyan-300">
              Expires: {new Date(grant.demoExpiresAt).toLocaleDateString()}
            </div>
          )}
        </div>

        <div>
          <div className="text-[11px] font-medium text-slate-400">IIG Package Add-On Pricing</div>
          <div className="mt-1 font-mono text-base font-bold tabular-nums text-amber-300">
            ৳{monthlyBdt.toLocaleString()}/month
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            Includes IIG Infra, Port Map, IPAM, ASN &amp; B2B Quotes
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-start gap-2 sm:justify-end">
          {status !== 'Active' && status !== 'Suspended' && policy?.allowHeadToRequestIig !== false && (
            <>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void handleSubmitPackageOrDemo('Demo Trial')}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-cyan-500/45 bg-cyan-500/15 px-3.5 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {busy === 'demo'
                    ? 'Activating...'
                    : policy?.allowHeadInstantDemo
                      ? `Take ${policy.defaultDemoDays}-Day Demo`
                      : 'Request IIG Demo'}
                </span>
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => {
                  if (!token) {
                    onOpenAuth?.();
                    return;
                  }
                  setRequestFormOpen((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                <PackagePlus className="h-3.5 w-3.5" />
                <span>{requestFormOpen ? 'Hide Package Form' : 'Request Full IIG Package'}</span>
              </button>
            </>
          )}
          {status === 'Active' && (
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              <span>Full IIG Section Unlocked</span>
            </div>
          )}
        </div>
      </div>

      {policy && !policy.allowHeadToRequestIig && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-950/25 px-4 py-3 text-xs text-rose-200">
          Master Owner has temporarily paused new IIG package requests from Head Portal.
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-950/25 px-4 py-3 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Package Request Form */}
      {requestFormOpen && (
        <div className="rounded-xl border border-amber-500/35 bg-[#060a14] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">
                Submit IIG Section Package Request to Master Owner
              </h3>
              <p className="text-xs text-slate-400">
                Requested by {actorName || 'Head of Operations'} · Recorded as an official SaaS Package Order &amp; Request.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-800 bg-[#0c111e] p-0.5 text-xs">
              {(['Monthly', 'Annual (15% Off)'] as const).map((cycle) => (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => setBillingCycle(cycle)}
                  className={`whitespace-nowrap rounded-md px-3 py-1 font-semibold transition ${
                    billingCycle === cycle
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {cycle}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300">
                Contact Phone / WhatsApp
              </label>
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+880 17XX-XXXXXX"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300">
                Official Email
              </label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="head@isp.com.bd"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300">
                Package Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Enable IIG IPAM, DWDM Inventory & B2B Quotes"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
            <span className="font-mono text-xs text-emerald-300">
              Package Total ({billingCycle}): ৳{computedPayable.toLocaleString()}
            </span>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleSubmitPackageOrDemo('Full Package')}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
            >
              <span>{busy === 'package' ? 'Submitting Package Request...' : 'Submit Package Request'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Package & Demo Request History */}
      {requests.length > 0 && (
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Submitted IIG Package &amp; Demo Requests ({requests.length})
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#060a14]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="px-3 py-2.5">Request No</th>
                  <th className="px-3 py-2.5">Package / Type</th>
                  <th className="px-3 py-2.5">Cycle</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Requested</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {requests.slice(0, 6).map((req) => (
                  <tr key={req.id} className="text-slate-200">
                    <td className="px-3 py-2.5 font-mono font-bold text-amber-300 whitespace-nowrap">
                      {req.requestNo}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-white">{req.packageName}</div>
                      {req.notes && <div className="text-[11px] text-slate-400">{req.notes}</div>}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-300">{req.billingCycle}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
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
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {new Date(req.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
