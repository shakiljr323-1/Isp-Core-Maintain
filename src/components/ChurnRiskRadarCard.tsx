import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Headphones,
  Send,
  ShieldAlert,
  TrendingDown,
  UserCheck,
} from 'lucide-react';
import { ChurnWinbackLogRecord, portalOpsApi } from '../api/client';
import { useLanguage } from '../contexts/LanguageContext';
import type { Subscriber, SupportTicket } from '../types';

interface ChurnRiskRadarCardProps {
  token: string | null;
  subscribers: Subscriber[];
  tickets: SupportTicket[];
  brandName?: string;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  onInspectSubscriber?: (sub: Subscriber) => void;
  onOpenCallCenter?: () => void;
}

interface ScoredSubscriber {
  sub: Subscriber;
  score: number;
  tier: 'High' | 'Medium';
  reasons: string[];
  openTicketCount: number;
}

function computeChurnCandidates(
  subscribers: Subscriber[],
  tickets: SupportTicket[]
): ScoredSubscriber[] {
  const openTicketsByUser = new Map<string, number>();
  for (const tk of tickets) {
    if (tk.status !== 'Resolved') {
      openTicketsByUser.set(tk.userId, (openTicketsByUser.get(tk.userId) || 0) + 1);
    }
  }

  const scored: ScoredSubscriber[] = [];
  for (const sub of subscribers) {
    let score = 0;
    const reasons: string[] = [];

    if (sub.opticalHealth === 'LOS / Critical') {
      score += 40;
      reasons.push(`LOS (${sub.onuRxDbm.toFixed(1)} dBm)`);
    } else if (sub.opticalHealth === 'Weak Signal') {
      score += 24;
      reasons.push(`Weak Laser (${sub.onuRxDbm.toFixed(1)} dBm)`);
    } else if (sub.onuRxDbm <= -25.5) {
      score += 12;
      reasons.push(`High Attenuation (${sub.onuRxDbm.toFixed(1)} dBm)`);
    }

    const openTks = openTicketsByUser.get(sub.userId) || 0;
    if (openTks > 0) {
      score += Math.min(35, openTks * 20);
      reasons.push(`${openTks} Open Ticket${openTks > 1 ? 's' : ''}`);
    }

    if (sub.status === 'Suspended') {
      score += 32;
      reasons.push('Suspended Line');
    } else if (sub.status === 'Due') {
      score += 22;
      reasons.push('Payment Overdue');
    }

    if (sub.dueAmount > 0) {
      score += 15;
      reasons.push(`Due ৳${sub.dueAmount.toLocaleString()}`);
    }

    const finalScore = Math.min(100, score);
    if (finalScore >= 35) {
      scored.push({
        sub,
        score: finalScore,
        tier: finalScore >= 65 ? 'High' : 'Medium',
        reasons,
        openTicketCount: openTks,
      });
    }
  }

  return scored.sort((a, b) => b.score - a.score);
}

export const ChurnRiskRadarCard: React.FC<ChurnRiskRadarCardProps> = ({
  token,
  subscribers,
  tickets,
  brandName = 'Alo Communications',
  onRefresh,
  onNotify,
  onInspectSubscriber,
  onOpenCallCenter,
}) => {
  const { t } = useLanguage();
  const [tierFilter, setTierFilter] = useState<'ALL' | 'High' | 'Medium'>('ALL');
  const [winbackLogs, setWinbackLogs] = useState<ChurnWinbackLogRecord[]>([]);
  const [sendingUserId, setSendingUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    portalOpsApi
      .getState(token)
      .then((res) => {
        if (active) setWinbackLogs(res.winbackLogs || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token]);

  const candidates = useMemo(
    () => computeChurnCandidates(subscribers, tickets),
    [subscribers, tickets]
  );

  const visibleCandidates = useMemo(
    () =>
      candidates
        .filter((c) => tierFilter === 'ALL' || c.tier === tierFilter)
        .slice(0, 8),
    [candidates, tierFilter]
  );

  const revenueAtRisk = useMemo(
    () => candidates.reduce((sum, item) => sum + (item.sub.monthlyFee || 0), 0),
    [candidates]
  );

  const highRiskCount = useMemo(
    () => candidates.filter((c) => c.tier === 'High').length,
    [candidates]
  );

  const sentSet = useMemo(() => new Set(winbackLogs.map((w) => w.userId)), [winbackLogs]);

  async function handleSendWinback(item: ScoredSubscriber) {
    const offerText = `[${brandName} Priority Care] Dear ${item.sub.fullName} (${item.sub.userId}), we noticed recent line/billing issues on your ${item.sub.packageName} connection. Reply YES or call our VIP desk for priority fiber check + 10% loyalty discount on next renewal.`;
    if (!token) {
      setWinbackLogs((prev) => [
        {
          id: `wb-prev-${Date.now()}`,
          userId: item.sub.userId,
          subscriberName: item.sub.fullName,
          phone: item.sub.phone,
          riskScore: item.score,
          offerText,
          sentBy: 'Head Ops (Preview)',
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      onNotify(`Win-back retention SMS dispatched to ${item.sub.fullName} (preview).`);
      return;
    }

    setSendingUserId(item.sub.userId);
    try {
      const res = await portalOpsApi.sendChurnWinback(token, {
        userId: item.sub.userId,
        riskScore: item.score,
        offerText,
      });
      setWinbackLogs(res.winbackLogs);
      onNotify(res.message);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to send win-back SMS');
    } finally {
      setSendingUserId(null);
    }
  }

  return (
    <div className="noc-card rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
            <TrendingDown className="h-4 w-4 text-rose-400" />
            <span>{t('head.churnTitle')}</span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Subscribers flagged automatically from LOS/weak optical health, open complaints, and overdue balances.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-700 bg-[#080d18] p-0.5 text-[11px]">
            {(['ALL', 'High', 'Medium'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`rounded px-2.5 py-1 font-semibold transition-colors whitespace-nowrap ${
                  tierFilter === tier
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {tier === 'ALL' ? `All (${candidates.length})` : `${tier} Risk`}
              </button>
            ))}
          </div>

          {onOpenCallCenter && (
            <button
              type="button"
              onClick={onOpenCallCenter}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap shrink-0"
            >
              <Headphones className="h-3.5 w-3.5 text-cyan-400" />
              <span>Call Center Desk</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-800 bg-[#080d18] px-4 py-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>High Churn Risk (Score ≥ 65)</span>
            <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-rose-400 tabular-nums">
            {highRiskCount}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#080d18] px-4 py-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Monthly Revenue At Risk</span>
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-amber-300 tabular-nums">
            ৳{revenueAtRisk.toLocaleString()}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#080d18] px-4 py-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Win-Back Offers Sent</span>
            <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
            {winbackLogs.length}
          </div>
        </div>
      </div>

      {/* Candidate List */}
      {visibleCandidates.length === 0 ? (
        <div className="rounded-lg border border-slate-800 bg-[#080d18] py-8 text-center text-xs text-slate-400">
          No subscribers currently match this churn risk filter. Network & billing retention look healthy.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 font-mono text-[11px] text-slate-400">
                <th className="py-2 pr-3">Subscriber</th>
                <th className="py-2 pr-3">Risk Score</th>
                <th className="py-2 pr-3">Detected Signals</th>
                <th className="py-2 pr-3 text-right">Monthly Fee</th>
                <th className="py-2 text-right">Retention Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {visibleCandidates.map((item) => {
                const alreadySent = sentSet.has(item.sub.userId);
                return (
                  <tr key={item.sub.id} className="hover:bg-slate-800/30">
                    <td className="py-2.5 pr-3">
                      <button
                        type="button"
                        onClick={() => onInspectSubscriber?.(item.sub)}
                        className="text-left hover:underline"
                      >
                        <div className="font-semibold text-slate-100">
                          <span className="font-mono text-cyan-300">{item.sub.userId}</span> · {item.sub.fullName}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {item.sub.phone} · {item.sub.packageName}
                        </div>
                      </button>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-mono text-xs font-bold tabular-nums ${
                            item.tier === 'High' ? 'text-rose-400' : 'text-amber-300'
                          }`}
                        >
                          {item.score}/100
                        </span>
                        <div className="h-1.5 w-14 overflow-hidden rounded bg-slate-800">
                          <div
                            className={item.tier === 'High' ? 'h-full bg-rose-500' : 'h-full bg-amber-400'}
                            style={{ width: `${item.score}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-300">
                      {item.reasons.join(' · ')}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-slate-200 tabular-nums">
                      ৳{item.sub.monthlyFee.toLocaleString()}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        disabled={sendingUserId === item.sub.userId}
                        onClick={() => void handleSendWinback(item)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                          alreadySent
                            ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                            : 'bg-cyan-600 text-white hover:bg-cyan-500'
                        }`}
                      >
                        <Send className="h-3 w-3" />
                        <span>
                          {sendingUserId === item.sub.userId
                            ? 'Sending...'
                            : alreadySent
                              ? 'Resend Win-Back'
                              : t('head.sendWinback')}
                        </span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
