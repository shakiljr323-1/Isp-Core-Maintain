import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { iigCmsApi } from '../api/client';
import type {
  IigHeadBridgePolicy,
  IigPackageAccessRequest,
  IigTenantAccessGrant,
  PortalRole,
  StaffPermission,
} from '../types';

export interface IigHeadBridgeSessionPayload {
  token: string;
  role: PortalRole;
  actorId: string;
  actorName: string;
  employeeCode?: string;
  permissions?: StaffPermission[];
}

interface IigHeadAccessBridgeModalProps {
  open: boolean;
  onClose: () => void;
  authToken?: string | null;
  defaultCompanyName?: string;
  defaultOperatorName?: string;
  defaultEmail?: string;
  onEnterHeadPortalSession?: (session: IigHeadBridgeSessionPayload) => void;
  onOpenHeadLogin?: () => void;
  onNotify?: (message: string) => void;
}

export const IigHeadAccessBridgeModal: React.FC<IigHeadAccessBridgeModalProps> = ({
  open,
  onClose,
  authToken,
  defaultCompanyName = '',
  defaultOperatorName = '',
  defaultEmail = '',
  onEnterHeadPortalSession,
  onOpenHeadLogin,
  onNotify,
}) => {
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<'bridge' | 'demo' | 'package' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [policy, setPolicy] = useState<IigHeadBridgePolicy | null>(null);
  const [grant, setGrant] = useState<IigTenantAccessGrant | null>(null);
  const [activeTenantName, setActiveTenantName] = useState('');
  const [recentRequests, setRecentRequests] = useState<IigPackageAccessRequest[]>([]);

  const [companyName, setCompanyName] = useState(defaultCompanyName);
  const [requesterName, setRequesterName] = useState(defaultOperatorName);
  const [contactEmail, setContactEmail] = useState(defaultEmail);
  const [contactPhone, setContactPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submittedRequest, setSubmittedRequest] = useState<IigPackageAccessRequest | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setSubmittedRequest(null);
    if (defaultCompanyName && !companyName) setCompanyName(defaultCompanyName);
    if (defaultOperatorName && !requesterName) setRequesterName(defaultOperatorName);
    if (defaultEmail && !contactEmail) setContactEmail(defaultEmail);

    let cancelled = false;
    setLoading(true);
    void iigCmsApi
      .getAccessPolicy(authToken)
      .then((res) => {
        if (cancelled) return;
        setPolicy(res.policy);
        setGrant(res.grant);
        setActiveTenantName(res.activeTenantName);
        setRecentRequests(res.requests.filter((r) => r.direction === 'IIG -> Head Portal'));
        if (!companyName && res.activeTenantName) {
          setCompanyName(res.activeTenantName);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load access policy.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, authToken]);

  if (!open) return null;

  const isHeadBridgeActive =
    Boolean(policy?.allowIigToHeadAccess) &&
    (grant?.headAccessFromIig === 'Active' || grant?.headAccessFromIig === 'Demo');

  const handleOpenApprovedHead = async () => {
    setErrorMsg('');
    setBusy('bridge');
    try {
      const res = await iigCmsApi.openHeadPortalFromIig(authToken);
      onNotify?.(res.message);
      if (onEnterHeadPortalSession) {
        onEnterHeadPortalSession(res.session);
        onClose();
      } else if (onOpenHeadLogin) {
        onOpenHeadLogin();
        onClose();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not open Head Portal bridge.');
    } finally {
      setBusy(null);
    }
  };

  const handleSubmitRequest = async (requestType: 'Demo Trial' | 'Full Package') => {
    setErrorMsg('');
    const finalCompany = (companyName || activeTenantName || 'IIG Carrier Partner').trim();
    const finalRequester = (requesterName || defaultOperatorName || 'IIG Operator').trim();
    if (finalCompany.length < 2 || finalRequester.length < 2) {
      setErrorMsg('Please enter your Company / Organization Name and Operator Name.');
      return;
    }

    setBusy(requestType === 'Demo Trial' ? 'demo' : 'package');
    try {
      const res = await iigCmsApi.submitIigHeadAccessRequest(
        {
          requestType,
          companyName: finalCompany,
          requesterName: finalRequester,
          contactEmail: contactEmail.trim() || undefined,
          contactPhone: contactPhone.trim() || undefined,
          notes: notes.trim() || undefined,
        },
        authToken
      );
      setPolicy(res.policy);
      setGrant(res.grant);
      setSubmittedRequest(res.request);
      setRecentRequests((prev) => [res.request, ...prev]);
      onNotify?.(res.message);

      if (requestType === 'Demo Trial' && res.demoSession && onEnterHeadPortalSession) {
        onEnterHeadPortalSession(res.demoSession);
        onClose();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to submit Head Portal access request.'
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="iig-head-bridge-title"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#0c111e] p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
              IIG &lt;-&gt; Head Portal Unified Access
            </p>
            <h3 id="iig-head-bridge-title" className="mt-1 text-lg font-bold text-white">
              Head Portal Access &amp; Package Request
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Every access request and demo activation is tracked as a formal Package Request controlled by the Master Owner Panel.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Head Portal Access modal"
            className="rounded-lg border border-slate-800 bg-[#060a14] p-1.5 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Master Owner Policy & Current Entitlement Banner */}
        <div className="rounded-xl border border-slate-800 bg-[#060a14] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-300">
              Organization:{' '}
              <span className="font-semibold text-white">
                {activeTenantName || defaultCompanyName || 'Primary Carrier Tenant'}
              </span>
            </div>
            <span
              className={`rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                !policy?.allowIigToHeadAccess || grant?.headAccessFromIig === 'Suspended'
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                  : grant?.headAccessFromIig === 'Active'
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : grant?.headAccessFromIig === 'Demo'
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                      : 'border-slate-700 bg-slate-800/70 text-slate-300'
              }`}
            >
              {loading
                ? 'Checking policy...'
                : !policy?.allowIigToHeadAccess
                  ? 'Bridge Disabled by Master Owner'
                  : `Head Access: ${grant?.headAccessFromIig || 'Disabled'}`}
            </span>
          </div>

          {grant?.headAccessFromIig === 'Demo' && grant.headDemoExpiresAt && (
            <div className="flex items-center gap-1.5 text-[11px] text-amber-300 font-mono">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>Demo valid until {grant.headDemoExpiresAt.slice(0, 10)}</span>
            </div>
          )}

          {isHeadBridgeActive && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
              <span className="text-xs text-emerald-300 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Master Owner approved Head Portal (/head) access for IIG.
              </span>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void handleOpenApprovedHead()}
                className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
              >
                <span>{busy === 'bridge' ? 'Opening /head...' : 'Enter Head Portal (/head)'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        {submittedRequest && (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/25 p-4 space-y-1.5 text-xs">
            <div className="flex items-center gap-2 font-bold text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Package Request Logged: {submittedRequest.requestNo}</span>
            </div>
            <p className="text-slate-300">
              Type: <span className="font-semibold text-white">{submittedRequest.packageName}</span> · Status:{' '}
              <span className="font-mono text-amber-300">{submittedRequest.status}</span>
            </p>
          </div>
        )}

        {!policy?.allowIigToHeadAccess && !loading ? (
          <div className="rounded-xl border border-slate-800 bg-[#060a14] p-5 text-center space-y-2">
            <Lock className="mx-auto h-6 w-6 text-rose-400" />
            <p className="text-xs font-semibold text-slate-200">
              IIG to Head Portal bridge is currently paused in the Master Owner Panel.
            </p>
            <p className="text-[11px] text-slate-400">
              Ask the platform Master Owner to enable &ldquo;Allow IIG Section -&gt; Head Portal Access&rdquo;.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">
                  Company / ISP / Carrier Name *
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Apex Global IIG / Alo Communications"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">
                  Operator / Engineer Name *
                </label>
                <input
                  type="text"
                  value={requesterName}
                  onChange={(e) => setRequesterName(e.target.value)}
                  placeholder="Your full name"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">
                  Phone / WhatsApp
                </label>
                <input
                  type="text"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+880 17XX-XXXXXX"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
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
                  placeholder="noc@carrier.net"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300">
                Package / Access Notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Need Head Ops portal access to sync IIG B2B billing & NOC inventory"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
              {onOpenHeadLogin && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenHeadLogin();
                    onClose();
                  }}
                  className="text-xs font-semibold text-slate-400 hover:text-cyan-300 underline-offset-4 hover:underline"
                >
                  Already have Head Credentials? Sign In
                </button>
              )}
              <div className="flex flex-wrap items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  disabled={busy !== null || loading}
                  onClick={() => void handleSubmitRequest('Demo Trial')}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-cyan-500/45 bg-cyan-500/15 px-4 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {busy === 'demo'
                      ? 'Activating Demo...'
                      : policy?.allowHeadInstantDemo
                        ? `Take ${policy.defaultDemoDays}-Day Head Demo`
                        : 'Request Head Demo'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={busy !== null || loading}
                  onClick={() => void handleSubmitRequest('Full Package')}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
                >
                  <span>
                    {busy === 'package'
                      ? 'Submitting Request...'
                      : 'Request Head Access Package'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {recentRequests.length > 0 && (
          <div className="border-t border-slate-800 pt-4 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Recent Head Portal Package Requests
            </div>
            <div className="space-y-1.5">
              {recentRequests.slice(0, 4).map((req) => (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#060a14] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-amber-300">{req.requestNo}</span>
                    <span className="mx-1.5 text-slate-600">·</span>
                    <span className="text-slate-200">{req.packageName}</span>
                  </div>
                  <span className="font-mono text-[11px] text-cyan-300">{req.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
