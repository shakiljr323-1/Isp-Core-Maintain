import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Plus,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { hrmsEnterpriseApi } from '../../api/client';
import type {
  ErpImmutableAuditEntry,
  ErpPolicyAckRecord,
  ErpStatutoryDeadline,
} from '../../types';

export const ComplianceAuditSuite: React.FC<{
  token: string;
  onNotify?: (msg: string) => void;
}> = ({ token, onNotify }) => {
  const [compliancePct, setCompliancePct] = useState(100);
  const [acks, setAcks] = useState<ErpPolicyAckRecord[]>([]);
  const [deadlines, setDeadlines] = useState<ErpStatutoryDeadline[]>([]);
  const [auditEntries, setAuditEntries] = useState<ErpImmutableAuditEntry[]>([]);
  const [chainValid, setChainValid] = useState<{ valid: boolean; checkedCount: number; brokenAtSeq?: number } | null>(null);
  const [modFilter, setModFilter] = useState('ALL');
  const [searchQ, setSearchQ] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Add deadline form
  const [dlTitle, setDlTitle] = useState('');
  const [dlAuthority, setDlAuthority] = useState('NBR (Bangladesh)');
  const [dlCategory, setDlCategory] = useState<ErpStatutoryDeadline['category']>('Tax / TDS');
  const [dlDue, setDlDue] = useState(() => new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10));

  const loadAll = useCallback(async () => {
    try {
      const [comp, aud] = await Promise.all([
        hrmsEnterpriseApi.getCompliance(token),
        hrmsEnterpriseApi.getAuditTrail(token, modFilter, searchQ),
      ]);
      setCompliancePct(comp.compliancePct);
      setAcks(comp.policyAcknowledgments);
      setDeadlines(comp.statutoryDeadlines);
      setAuditEntries(aud.entries);
      setChainValid(aud.chainStatus);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to load compliance suite.');
    }
  }, [token, modFilter, searchQ, onNotify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleAck(id: string) {
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.acknowledgePolicy(token, id);
      onNotify?.(res.message);
      await loadAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleAddDeadline(e: React.FormEvent) {
    e.preventDefault();
    if (!dlTitle.trim()) return;
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.addStatutoryDeadline(token, {
        title: dlTitle.trim(),
        authority: dlAuthority,
        category: dlCategory,
        dueDate: dlDue,
      });
      onNotify?.(res.message);
      setDlTitle('');
      await loadAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkComplete(id: string) {
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.updateStatutoryDeadline(token, id, 'Completed');
      onNotify?.(res.message);
      await loadAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyChain() {
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.verifyAuditChain(token);
      setChainValid(res);
      onNotify?.(
        res.valid
          ? `Audit chain integrity verified across ${res.checkedCount} immutable entries.`
          : `Integrity mismatch detected at sequence #${res.brokenAtSeq}.`
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="noc-card rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white">Compliance Tracker &amp; Immutable Audit Trail</h3>
          <p className="text-xs text-slate-400">
            Policy acknowledgments, statutory filing deadlines, and SHA-256 chained field-level change history.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="font-mono text-xl font-bold text-cyan-300 tabular-nums">{compliancePct}%</div>
            <div className="text-[10px] text-slate-400">Policy Compliance</div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleVerifyChain()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Verify Chain
          </button>
        </div>
      </div>

      {/* Policy Acknowledgments & Statutory Deadlines */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="noc-card rounded-xl p-5 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Policy Acknowledgment Tracker
          </h4>
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-800/80 text-xs">
            {acks.slice(0, 16).map((a) => (
              <div key={a.id} className="flex items-center justify-between py-2 gap-2">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-white">{a.employeeName}</div>
                  <div className="truncate text-[10px] text-slate-400">
                    {a.documentCode} · {a.documentTitle}
                  </div>
                </div>
                {a.status === 'Acknowledged' ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300 shrink-0">
                    <CheckCircle2 className="h-3 w-3" /> Signed
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleAck(a.id)}
                    className="rounded border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200 shrink-0"
                  >
                    Mark Signed
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="noc-card rounded-xl p-5 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <CalendarCheck2 className="h-3.5 w-3.5 text-cyan-400" />
            Statutory Filing Deadlines
          </h4>
          <div className="max-h-48 overflow-y-auto divide-y divide-slate-800/80 text-xs">
            {deadlines.map((dl) => (
              <div key={dl.id} className="flex items-center justify-between py-2 gap-2">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-white">{dl.title}</div>
                  <div className="text-[10px] text-slate-400">
                    {dl.authority} · {dl.category} · Due {dl.dueDate}
                  </div>
                </div>
                {dl.status === 'Completed' ? (
                  <span className="text-[10px] font-bold text-emerald-300 shrink-0">Filed</span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleMarkComplete(dl.id)}
                    className="rounded border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-200 shrink-0"
                  >
                    Mark Filed
                  </button>
                )}
              </div>
            ))}
          </div>
          <form onSubmit={(e) => void handleAddDeadline(e)} className="grid gap-2 sm:grid-cols-2 border-t border-slate-800 pt-2">
            <input value={dlTitle} onChange={(e) => setDlTitle(e.target.value)} placeholder="Filing title" className="rounded-lg border border-slate-700 bg-[#070c17] px-2.5 py-1.5 text-xs text-white sm:col-span-2" />
            <input value={dlAuthority} onChange={(e) => setDlAuthority(e.target.value)} placeholder="Authority" className="rounded-lg border border-slate-700 bg-[#070c17] px-2.5 py-1.5 text-xs text-white" />
            <input type="date" value={dlDue} onChange={(e) => setDlDue(e.target.value)} className="rounded-lg border border-slate-700 bg-[#070c17] px-2.5 py-1.5 font-mono text-xs text-white" />
            <select value={dlCategory} onChange={(e) => setDlCategory(e.target.value as typeof dlCategory)} className="rounded-lg border border-slate-700 bg-[#070c17] px-2.5 py-1.5 text-xs text-white">
              <option>Tax / TDS</option><option>PF / Gratuity</option><option>VAT / Mushak</option><option>BTRC / Regulatory</option><option>Labor Audit</option>
            </select>
            <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white">
              <Plus className="h-3 w-3" /> Add Deadline
            </button>
          </form>
        </div>
      </div>

      {/* Immutable Real-Time Audit Trail */}
      <div className="noc-card rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Immutable Real-Time Audit Trail
            </h4>
            {chainValid && (
              <div className={`text-[10px] font-mono ${chainValid.valid ? 'text-emerald-300' : 'text-rose-300'}`}>
                {chainValid.valid
                  ? `Integrity Verified · ${chainValid.checkedCount} SHA-256 chained events`
                  : `Warning: chain mismatch at #${chainValid.brokenAtSeq}`}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
              <input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search user/action…"
                className="rounded-lg border border-slate-700 bg-[#070c17] pl-8 pr-2.5 py-1.5 text-xs text-white"
              />
            </div>
            <select
              value={modFilter}
              onChange={(e) => setModFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#070c17] px-2.5 py-1.5 text-xs text-white"
            >
              <option value="ALL">All Modules</option>
              <option value="HR">HR</option>
              <option value="Attendance">Attendance</option>
              <option value="Roster">Roster</option>
              <option value="Payroll">Payroll</option>
              <option value="Compliance">Compliance</option>
              <option value="White-Label">White-Label</option>
            </select>
          </div>
        </div>

        <div className="divide-y divide-slate-800/80 max-h-96 overflow-y-auto text-xs">
          {auditEntries.map((ev) => {
            const expanded = expandedId === ev.id;
            return (
              <div key={ev.id} className="py-2.5">
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : ev.id)}
                  className="w-full flex items-center justify-between gap-2 text-left"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {expanded ? <ChevronDown className="h-3.5 w-3.5 text-slate-500 shrink-0" /> : <ChevronRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />}
                    <span className="font-mono text-[10px] text-slate-500 shrink-0">#{ev.seq}</span>
                    <span className="font-mono text-[10px] font-bold text-cyan-300 shrink-0">{ev.module}</span>
                    <span className="truncate font-semibold text-white">{ev.summary}</span>
                  </div>
                  <div className="text-right font-mono text-[10px] text-slate-400 shrink-0">
                    {ev.actorName} · {new Date(ev.timestampIso).toLocaleTimeString()}
                  </div>
                </button>
                {expanded && (
                  <div className="mt-2 ml-6 rounded-lg border border-slate-800 bg-[#070c17] p-3 space-y-2">
                    <div className="flex flex-wrap gap-4 font-mono text-[10px] text-slate-400">
                      <span>Action: {ev.action}</span>
                      <span>Role: {ev.actorRole}</span>
                      <span>IP: {ev.ipAddress}</span>
                      <span>Hash: {ev.entryHash.slice(0, 16)}…</span>
                    </div>
                    {ev.changes.length > 0 && (
                      <div className="space-y-1">
                        {ev.changes.map((c, idx) => (
                          <div key={idx} className="font-mono text-[11px] flex flex-wrap gap-2">
                            <span className="text-slate-400">{c.field}:</span>
                            <span className="text-rose-300 line-through">{c.from || 'empty'}</span>
                            <span className="text-slate-500">→</span>
                            <span className="text-emerald-300">{c.to || 'empty'}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
