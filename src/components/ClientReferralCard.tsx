import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Gift, Send, Users } from 'lucide-react';
import { portalOpsApi, SubscriberReferralRecord } from '../api/client';
import { useLanguage } from '../contexts/LanguageContext';
import { Subscriber } from '../types';

interface ClientReferralCardProps {
  token: string;
  subscriber: Subscriber;
  onNotify: (msg: string) => void;
}

export const ClientReferralCard: React.FC<ClientReferralCardProps> = ({
  token,
  subscriber,
  onNotify,
}) => {
  const { lang } = useLanguage();
  const isBn = lang === 'bn';
  const referralCode = `ALO-${subscriber.userId.replace(/[^A-Z0-9]/gi, '').toUpperCase()}`;

  const [referrals, setReferrals] = useState<SubscriberReferralRecord[]>([]);
  const [friendName, setFriendName] = useState('');
  const [friendPhone, setFriendPhone] = useState('');
  const [friendAddress, setFriendAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  const loadReferrals = useCallback(async () => {
    if (!token) return;
    try {
      const state = await portalOpsApi.getState(token);
      if (state.referrals) setReferrals(state.referrals);
    } catch {
      // ignore
    }
  }, [token]);

  useEffect(() => {
    void loadReferrals();
  }, [loadReferrals]);

  const earnedBdt = referrals
    .filter((r) => r.status === 'Approved & Credited')
    .reduce((sum, r) => sum + r.rewardBdt, 0);

  function handleCopyCode() {
    try {
      void navigator.clipboard.writeText(referralCode);
      setCopied(true);
      onNotify(
        isBn
          ? `রেফারেল কোড ${referralCode} কপি হয়েছে!`
          : `Referral code ${referralCode} copied to clipboard!`
      );
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify(referralCode);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!friendName.trim() || !friendPhone.trim()) return;
    if (!token) {
      const preview: SubscriberReferralRecord = {
        id: `ref-${Date.now()}`,
        referralCode,
        referrerUserId: subscriber.userId,
        referrerName: subscriber.fullName,
        friendName: friendName.trim(),
        friendPhone: friendPhone.trim(),
        friendAddress: friendAddress.trim() || 'Dhaka',
        rewardBdt: 200,
        status: 'Pending',
        createdAt: new Date().toISOString(),
      };
      setReferrals((prev) => [preview, ...prev]);
      setFriendName('');
      setFriendPhone('');
      setFriendAddress('');
      onNotify(
        isBn
          ? `${preview.friendName}-এর রেফারেল জমা হয়েছে! সংযোগ চালু হলে ৳২০০ বোনাস পাবেন।`
          : `Referral submitted for ${preview.friendName}! Earn ৳200 once installed.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await portalOpsApi.submitReferral(token, {
        friendName: friendName.trim(),
        friendPhone: friendPhone.trim(),
        friendAddress: friendAddress.trim() || undefined,
      });
      setReferrals(res.referrals);
      setFriendName('');
      setFriendPhone('');
      setFriendAddress('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to submit referral');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="noc-card rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <Gift className="h-4 w-4 text-emerald-400" />
            <span>
              {isBn
                ? 'বন্ধুকে রেফার করুন — প্রতিটি সংযোগে ৳২০০ বিল বোনাস!'
                : 'Refer a Friend & Earn ৳200 Auto Bill Credit'}
            </span>
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            {isBn
              ? 'আপনার রেফারেল কোড শেয়ার করুন অথবা নিচে বন্ধুর নাম ও নম্বর দিন। নতুন সংযোগ চালু হলেই আপনার ওয়ালেট/বিলে ৳২০০ অটো অ্যাড হবে।'
              : 'Share your code or submit a neighbor/friend below. Once installed & approved, ৳200 is credited directly to your bill.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-mono text-xs font-bold text-emerald-300">
            {referralCode}
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? (isBn ? 'কপি হয়েছে' : 'Copied') : isBn ? 'কোড কপি' : 'Copy Code'}</span>
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 lg:col-span-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300">
                {isBn ? 'বন্ধুর নাম *' : 'Friend Full Name *'}
              </label>
              <input
                type="text"
                required
                value={friendName}
                onChange={(e) => setFriendName(e.target.value)}
                placeholder={isBn ? 'যেমন: তানভীর আহমেদ' : 'e.g. Tanvir Ahmed'}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300">
                {isBn ? 'মোবাইল নম্বর *' : 'Mobile Number *'}
              </label>
              <input
                type="tel"
                required
                value={friendPhone}
                onChange={(e) => setFriendPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300">
              {isBn ? 'বাসার ঠিকানা (ঐচ্ছিক)' : 'Installation Address (Optional)'}
            </label>
            <input
              type="text"
              value={friendAddress}
              onChange={(e) => setFriendAddress(e.target.value)}
              placeholder={isBn ? 'বাড়ি, রোড, এলাকা...' : 'House, Road, Area...'}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>
              {submitting
                ? isBn
                  ? 'জমা হচ্ছে...'
                  : 'Submitting...'
                : isBn
                  ? 'রেফারেল জমা দিন (৳২০০ বোনাস)'
                  : 'Submit Referral (Earn ৳200)'}
            </span>
          </button>
        </form>

        <div className="space-y-3 lg:col-span-6">
          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0b1222] px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <Users className="h-4 w-4 text-cyan-400" />
              <span>
                {isBn
                  ? `মোট রেফারেল: ${referrals.length} জন`
                  : `Total Referrals: ${referrals.length}`}
              </span>
            </div>
            <div className="font-mono font-bold text-emerald-400 tabular-nums">
              {isBn ? `অর্জিত বোনাস: ৳${earnedBdt}` : `Earned Credit: ৳${earnedBdt}`}
            </div>
          </div>

          <div className="divide-y divide-slate-800/70 rounded-lg border border-slate-800 bg-[#090d16]">
            {referrals.slice(0, 5).map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs">
                <div>
                  <div className="font-semibold text-slate-100">{r.friendName}</div>
                  <div className="font-mono text-[11px] text-slate-400">{r.friendPhone}</div>
                </div>
                <div className="text-right">
                  <div
                    className={`font-semibold ${
                      r.status === 'Approved & Credited'
                        ? 'text-emerald-400'
                        : r.status === 'Rejected'
                          ? 'text-rose-400'
                          : 'text-amber-400'
                    }`}
                  >
                    {r.status}
                  </div>
                  <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                    ৳{r.rewardBdt}
                  </div>
                </div>
              </div>
            ))}
            {referrals.length === 0 && (
              <div className="px-4 py-5 text-center text-xs text-slate-500">
                {isBn
                  ? 'এখনো কোনো বন্ধুকে রেফার করা হয়নি — প্রথম রেফারেলেই ৳২০০ বোনাস!'
                  : 'No referrals submitted yet — invite a friend to earn your first ৳200 bonus.'}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
