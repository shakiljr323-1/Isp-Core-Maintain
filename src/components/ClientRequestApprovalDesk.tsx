import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  PauseCircle,
  RefreshCw,
  XCircle,
  Zap,
} from 'lucide-react';
import { ClientSelfServiceRequestRecord, portalOpsApi } from '../api/client';

interface ClientRequestApprovalDeskProps {
  token: string | null;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  compact?: boolean;
}

const PREVIEW_REQUESTS: ClientSelfServiceRequestRecord[] = [
  {
    id: 'csr-preview-1',
    userId: 'FC-1001',
    subscriberName: 'Md. Tanvir Ahmed',
    type: 'Package Change',
    currentPackage: 'Home 30 Mbps',
    requestedPackage: 'Gamer 50 Mbps',
    requestedSpeedMbps: 50,
    requestedMonthlyFee: 1200,
    effectiveDate: '2026-04-20',
    note: 'Work-from-home Zoom + 4K streaming upgrade request',
    status: 'Pending',
    createdAt: '2026-04-19 10:15',
  },
];

export const ClientRequestApprovalDesk: React.FC<ClientRequestApprovalDeskProps> = ({
  token,
  onRefresh,
  onNotify,
  compact = false,
}) => {
  const [requests, setRequests] = useState<ClientSelfServiceRequestRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'pending' | 'all'>('pending');
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});

  const loadRequests = useCallback(async () => {
    if (!token) {
      setRequests(PREVIEW_REQUESTS);
      return;
    }
    setLoading(true);
    try {
      const state = await portalOpsApi.getState(token);
      setRequests(state.clientRequests || []);
    } catch {
      // keep existing state if offline
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const pendingCount = useMemo(
    () => requests.filter((r) => r.status === 'Pending').length,
    [requests]
  );

  const visibleRequests = useMemo(() => {
    if (filter === 'pending') {
      return requests.filter((r) => r.status === 'Pending');
    }
    return requests;
  }, [requests, filter]);

  async function handleDecide(req: ClientSelfServiceRequestRecord, decision: 'approve' | 'reject') {
    const decisionNote = (decisionNotes[req.id] || '').trim();
    if (!token) {
      const nextStatus = decision === 'approve' ? 'Approved' : 'Rejected';
      setRequests((prev) =>
        prev.map((item) =>
          item.id === req.id
            ? {
                ...item,
                status: nextStatus,
                decidedBy: 'Preview Operator',
                decidedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                decisionNote: decisionNote || undefined,
              }
            : item
        )
      );
      onNotify(
        decision === 'approve'
          ? `Approved ${req.userId} ${req.type === 'Package Change' ? 'package change' : 'vacation pause'} (preview).`
          : `Rejected ${req.userId} request (preview).`
      );
      return;
    }

    setBusyId(`${req.id}-${decision}`);
    try {
      const res = await portalOpsApi.decideClientRequest(token, req.id, {
        decision,
        note: decisionNote || undefined,
      });
      setRequests(res.clientRequests || []);
      setDecisionNotes((prev) => {
        const next = { ...prev };
        delete next[req.id];
        return next;
      });
      onNotify(res.message);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to process client request');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 shrink-0 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100">
              Client Self-Service Approval Desk
            </h3>
            <span className="font-mono text-xs font-bold tabular-nums text-amber-400">
              {pendingCount} Pending
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            1-click Approve auto-updates subscriber package/billing or applies Vacation Pause and queues confirmation SMS.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex rounded-lg border border-slate-700 bg-[#080d18] p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setFilter('pending')}
              className={`rounded-md px-2.5 py-1 whitespace-nowrap shrink-0 transition-colors ${
                filter === 'pending'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Pending ({pendingCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-md px-2.5 py-1 whitespace-nowrap shrink-0 transition-colors ${
                filter === 'all'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All ({requests.length})
            </button>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadRequests()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 whitespace-nowrap shrink-0"
            title="Refresh approval queue"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {!compact && <span>Sync</span>}
          </button>
        </div>
      </div>

      {visibleRequests.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-500">
          No {filter === 'pending' ? 'pending' : ''} client upgrade or vacation pause requests right now.
        </div>
      ) : (
        <div className="mt-3 space-y-2.5">
          {visibleRequests.slice(0, compact ? 4 : 12).map((req) => {
            const isPending = req.status === 'Pending';
            const isUpgrade = req.type === 'Package Change';
            return (
              <div
                key={req.id}
                className="rounded-lg border border-slate-800 bg-[#080d18] p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {isUpgrade ? (
                        <Zap className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                      ) : (
                        <PauseCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      )}
                      <span className="font-mono font-bold text-cyan-300">{req.userId}</span>
                      <span className="font-semibold text-slate-100">{req.subscriberName}</span>
                      <span className="text-slate-500">·</span>
                      <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                        {req.type}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums">
                      {isUpgrade ? (
                        <>
                          <span className="text-slate-400">{req.currentPackage || 'Current Plan'}</span>
                          <ArrowRight className="h-3 w-3 text-cyan-400" />
                          <span className="font-bold text-emerald-300">
                            {req.requestedPackage}
                            {req.requestedMonthlyFee ? ` (৳${req.requestedMonthlyFee}/mo)` : ''}
                          </span>
                        </>
                      ) : (
                        <span className="font-bold text-amber-300">
                          Pause for {req.pauseDays || 7} days
                        </span>
                      )}
                      <span className="text-slate-600">|</span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <CalendarClock className="h-3 w-3" />
                        Effective: {req.effectiveDate}
                      </span>
                    </div>

                    {req.note && (
                      <div className="mt-1 text-xs text-slate-400">Client note: {req.note}</div>
                    )}

                    {!isPending && (
                      <div className="mt-1.5 font-mono text-[11px] text-slate-500">
                        {req.status} by {req.decidedBy || 'Ops'} at {req.decidedAt || req.createdAt}
                        {req.decisionNote ? ` — "${req.decisionNote}"` : ''}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-mono text-[11px] font-bold uppercase ${
                        req.status === 'Approved' || req.status === 'Completed'
                          ? 'text-emerald-400'
                          : req.status === 'Rejected'
                            ? 'text-rose-400'
                            : 'text-amber-400'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                </div>

                {isPending && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-2.5">
                    <input
                      type="text"
                      value={decisionNotes[req.id] || ''}
                      onChange={(e) =>
                        setDecisionNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                      }
                      placeholder="Optional operator note (e.g. MikroTik queue updated)..."
                      className="min-w-[180px] flex-1 rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void handleDecide(req, 'approve')}
                      className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>
                        {busyId === `${req.id}-approve` ? 'Applying...' : 'Approve & Apply'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void handleDecide(req, 'reject')}
                      className="inline-flex items-center gap-1.5 rounded-md border border-rose-500/45 bg-rose-950/40 px-3 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-900/50 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>{busyId === `${req.id}-reject` ? 'Rejecting...' : 'Reject'}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
