import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  MessageSquareText,
  Send,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { GraceUnlockRecord, portalOpsApi } from '../api/client';
import { useLanguage } from '../contexts/LanguageContext';
import type { Subscriber } from '../types';

interface CallCenterGraceAndReplyPanelProps {
  token: string;
  subscriber: Subscriber;
  brandName?: string;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
}

interface QuickReplyTemplate {
  id: string;
  langTag: 'BN' | 'EN';
  category: 'Billing' | 'Optical / LOS' | 'Speed' | 'Grace Unlock';
  title: string;
  buildText: (sub: Subscriber, brand: string) => string;
}

const QUICK_REPLY_TEMPLATES: QuickReplyTemplate[] = [
  {
    id: 'bn-bill',
    langTag: 'BN',
    category: 'Billing',
    title: 'বকেয়া বিল রিমাইন্ডার (bKash/Nagad)',
    buildText: (sub, brand) =>
      `প্রিয় ${sub.fullName} (${sub.userId}), আপনার ${brand} ইন্টারনেট বিল ৳${sub.dueAmount.toLocaleString()} বকেয়া রয়েছে। নিরবচ্ছিন্ন সংযোগের জন্য অনুগ্রহ করে bKash/Nagad এর মাধ্যমে বিল পরিশোধ করুন।`,
  },
  {
    id: 'bn-los',
    langTag: 'BN',
    category: 'Optical / LOS',
    title: 'রাউটার লাল বাতি / ফাইবার চেক',
    buildText: (sub, brand) =>
      `প্রিয় ${sub.fullName}, আপনার ONU (${sub.onuMac}) লাইনে সিগন্যাল ${sub.onuRxDbm} dBm দেখাচ্ছে। আমাদের ফিল্ড টিম দ্রুত আপনার এলাকার ফাইবার চেক করে সংযোগ সচল করবে। — ${brand} সাপোর্ট`,
  },
  {
    id: 'bn-reboot',
    langTag: 'BN',
    category: 'Speed',
    title: 'রাউটার ও ONU রিস্টার্ট নির্দেশনা',
    buildText: (sub, brand) =>
      `প্রিয় ${sub.fullName}, অনুগ্রহ করে আপনার ONU এবং Wi-Fi রাউটারের পাওয়ার ২ মিনিট বন্ধ রেখে আবার চালু করুন। এরপর স্পিড সমস্যা থাকলে আমাদের কল করুন। — ${brand}`,
  },
  {
    id: 'en-grace',
    langTag: 'EN',
    category: 'Grace Unlock',
    title: 'Promise-to-Pay Grace Confirmation',
    buildText: (sub, brand) =>
      `Dear ${sub.fullName} (${sub.userId}), your ${brand} line has been temporarily unlocked. Please clear your due of BDT ${sub.dueAmount.toLocaleString()} via bKash/Nagad within the grace window to avoid auto-suspension.`,
  },
  {
    id: 'en-speed',
    langTag: 'EN',
    category: 'Speed',
    title: 'Speed & Line Verification Complete',
    buildText: (sub, brand) =>
      `Hi ${sub.fullName}, your ${sub.packageName} (${sub.speedMbps} Mbps) line is active with ${sub.onuRxDbm} dBm optical signal. Please test on 5GHz Wi-Fi or LAN and reply if any issue persists. — ${brand}`,
  },
];

function formatRemaining(expiresAt: string): string {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (!Number.isFinite(diffMs) || diffMs <= 0) return 'Expired';
  const totalMins = Math.floor(diffMs / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${hrs}h ${mins}m left`;
}

export const CallCenterGraceAndReplyPanel: React.FC<CallCenterGraceAndReplyPanelProps> = ({
  token,
  subscriber,
  brandName = 'Alo Communications',
  onRefresh,
  onNotify,
}) => {
  const { t } = useLanguage();
  const [graceList, setGraceList] = useState<GraceUnlockRecord[]>([]);
  const [reason, setReason] = useState('Customer promised bKash payment before deadline');
  const [unlockingHours, setUnlockingHours] = useState<24 | 48 | null>(null);

  const [langFilter, setLangFilter] = useState<'ALL' | 'BN' | 'EN'>('ALL');
  const [selectedTplId, setSelectedTplId] = useState<string>(QUICK_REPLY_TEMPLATES[0].id);
  const [draftText, setDraftText] = useState<string>(() =>
    QUICK_REPLY_TEMPLATES[0].buildText(subscriber, brandName)
  );
  const [copied, setCopied] = useState(false);
  const [sendingChannel, setSendingChannel] = useState<'SMS' | 'WhatsApp' | null>(null);

  useEffect(() => {
    const tpl =
      QUICK_REPLY_TEMPLATES.find((item) => item.id === selectedTplId) || QUICK_REPLY_TEMPLATES[0];
    setDraftText(tpl.buildText(subscriber, brandName));
  }, [subscriber.id, subscriber.dueAmount, subscriber.onuRxDbm, selectedTplId, brandName]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    portalOpsApi
      .getState(token)
      .then((res) => {
        if (active) setGraceList(res.graceUnlocks || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token]);

  const activeGraceForSub = useMemo(
    () => graceList.find((g) => g.userId === subscriber.userId && g.status === 'Active'),
    [graceList, subscriber.userId]
  );

  const visibleTemplates = useMemo(
    () =>
      QUICK_REPLY_TEMPLATES.filter((tpl) => langFilter === 'ALL' || tpl.langTag === langFilter),
    [langFilter]
  );

  async function handleGraceUnlock(hours: 24 | 48) {
    if (!token) {
      const now = new Date();
      const exp = new Date(now.getTime() + hours * 3600 * 1000).toISOString();
      const mockRec: GraceUnlockRecord = {
        id: `grc-prev-${Date.now()}`,
        subscriberId: subscriber.id,
        userId: subscriber.userId,
        subscriberName: subscriber.fullName,
        phone: subscriber.phone,
        durationHours: hours,
        reason: reason.trim() || `Promise-to-Pay ${hours}h unlock`,
        grantedBy: 'Preview Agent',
        grantedAt: now.toISOString(),
        expiresAt: exp,
        status: 'Active',
      };
      setGraceList((prev) => [mockRec, ...prev.filter((g) => g.userId !== subscriber.userId)]);
      onNotify(`${hours}h Grace Unlock activated for ${subscriber.userId} (preview).`);
      return;
    }

    setUnlockingHours(hours);
    try {
      const res = await portalOpsApi.grantGraceUnlock(token, {
        subscriberId: subscriber.id,
        userId: subscriber.userId,
        durationHours: hours,
        reason: reason.trim(),
      });
      setGraceList(res.graceUnlocks);
      onNotify(res.message);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Grace unlock failed');
    } finally {
      setUnlockingHours(null);
    }
  }

  function handleCopyDraft() {
    if (!draftText.trim()) return;
    void navigator.clipboard.writeText(draftText.trim());
    setCopied(true);
    onNotify(`Copied quick reply for ${subscriber.fullName} — ready to paste in WhatsApp.`);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleDispatchReply(channel: 'SMS' | 'WhatsApp') {
    if (!draftText.trim()) return;
    if (!token) {
      onNotify(`Dispatched ${channel} quick reply to ${subscriber.phone} (preview).`);
      return;
    }
    setSendingChannel(channel);
    try {
      const res = await portalOpsApi.sendQuickReply(token, {
        userId: subscriber.userId,
        message: draftText.trim(),
        channel,
      });
      onNotify(res.message);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Quick reply dispatch failed');
    } finally {
      setSendingChannel(null);
    }
  }

  const activeGraceRecords = graceList.filter((g) => g.status === 'Active').slice(0, 4);

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <Unlock className="h-4 w-4 text-emerald-400" />
            <span>{t('cc.graceTitle')}</span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">{t('cc.graceSubtitle')}</p>
        </div>
        <div className="font-mono text-xs text-slate-300 tabular-nums">
          {subscriber.userId} · Due ৳{subscriber.dueAmount.toLocaleString()}
        </div>
      </div>

      {/* Section A: Promise-to-Pay 24h / 48h Grace Unlock */}
      <div className="rounded-lg border border-slate-800 bg-[#080d18] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Clock className="h-3.5 w-3.5 text-amber-400" />
            <span>Promise-to-Pay Temporary Grace Unlock</span>
          </div>
          {activeGraceForSub ? (
            <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums">
              Active ({activeGraceForSub.durationHours}h) · {formatRemaining(activeGraceForSub.expiresAt)}
            </span>
          ) : (
            <span className="font-mono text-[11px] text-slate-400">
              Current Status: <strong className="text-slate-200">{subscriber.status}</strong>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={220}
            placeholder="Promise-to-pay note (e.g., paying via bKash tonight at 9 PM)"
            className="rounded-lg border border-slate-700 bg-[#0d1526] px-3 py-2 text-xs text-slate-100 sm:col-span-6 focus:border-cyan-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={unlockingHours !== null}
            onClick={() => void handleGraceUnlock(24)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-600/20 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-600/30 disabled:opacity-50 sm:col-span-3 whitespace-nowrap shrink-0"
          >
            <Unlock className="h-3.5 w-3.5" />
            <span>{unlockingHours === 24 ? 'Unlocking...' : t('cc.unlock24')}</span>
          </button>
          <button
            type="button"
            disabled={unlockingHours !== null}
            onClick={() => void handleGraceUnlock(48)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-600/20 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-600/30 disabled:opacity-50 sm:col-span-3 whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{unlockingHours === 48 ? 'Unlocking...' : t('cc.unlock48')}</span>
          </button>
        </div>

        {activeGraceRecords.length > 0 && (
          <div className="border-t border-slate-800/80 pt-2.5">
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Active Grace Windows ({activeGraceRecords.length})
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {activeGraceRecords.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-slate-800 bg-[#0d1526] px-2.5 py-1.5 text-[11px]"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-200">
                      <span className="font-mono text-cyan-300">{g.userId}</span> · {g.subscriberName}
                    </div>
                    <div className="truncate text-slate-400">{g.reason}</div>
                  </div>
                  <div className="shrink-0 text-right font-mono text-emerald-400 tabular-nums">
                    {formatRemaining(g.expiresAt)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Section B: Bangla & English Quick Reply Templates */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <MessageSquareText className="h-3.5 w-3.5 text-cyan-400" />
            <span>Bangla / English Quick Reply Templates</span>
          </div>
          <div className="inline-flex rounded-lg border border-slate-700 bg-[#080d18] p-0.5 text-[11px]">
            {(['ALL', 'BN', 'EN'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLangFilter(code)}
                className={`rounded px-2.5 py-1 font-semibold transition-colors whitespace-nowrap ${
                  langFilter === code
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {code === 'ALL' ? 'All' : code === 'BN' ? 'বাংলা' : 'English'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {visibleTemplates.map((tpl) => {
            const active = selectedTplId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setSelectedTplId(tpl.id)}
                className={`rounded-lg border p-2.5 text-left transition-colors ${
                  active
                    ? 'border-cyan-500/60 bg-cyan-500/10 text-slate-100'
                    : 'border-slate-800 bg-[#080d18] text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span className={tpl.langTag === 'BN' ? 'text-emerald-400' : 'text-cyan-400'}>
                    {tpl.langTag}
                  </span>
                  <span className="text-slate-400">{tpl.category}</span>
                </div>
                <div className="mt-1 truncate text-xs font-semibold">{tpl.title}</div>
              </button>
            );
          })}
        </div>

        <textarea
          rows={3}
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          maxLength={480}
          className="w-full rounded-lg border border-slate-700 bg-[#080d18] p-3 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            To: {subscriber.fullName} ({subscriber.phone}) · {draftText.length}/480 chars
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyDraft}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : t('cc.copyWa')}</span>
            </button>
            <button
              type="button"
              disabled={sendingChannel !== null || draftText.trim().length < 4}
              onClick={() => void handleDispatchReply('WhatsApp')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-600/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-600/30 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <MessageSquareText className="h-3.5 w-3.5" />
              <span>{sendingChannel === 'WhatsApp' ? 'Logging...' : 'Log WhatsApp'}</span>
            </button>
            <button
              type="button"
              disabled={sendingChannel !== null || draftText.trim().length < 4}
              onClick={() => void handleDispatchReply('SMS')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{sendingChannel === 'SMS' ? 'Sending...' : t('cc.sendSms')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
