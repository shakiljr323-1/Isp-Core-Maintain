import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { portalOpsApi, SaasLicenseOrderRecord } from '../api/client';

interface PackageOrderModalProps {
  open: boolean;
  onClose: () => void;
  vendorBrandName?: string;
  hotline?: string;
  onNotify: (msg: string) => void;
}

interface PlanOption {
  name: string;
  monthlyBdt: number;
  tagline: string;
  highlights: string[];
}

const PLAN_OPTIONS: PlanOption[] = [
  {
    name: 'Micro-ISP 300 (Up to 300 Subs)',
    monthlyBdt: 2500,
    tagline: 'Best for local fiber ISPs & standalone MAC resellers',
    highlights: ['Up to 300 PPPoE/Static users', 'bKash/Nagad auto-bill + SMS', 'Client Portal + Field Cash App'],
  },
  {
    name: 'Growth ISP (Up to 1,500 Subs)',
    monthlyBdt: 6500,
    tagline: 'Complete FTTx OSS/BSS + OLT/ONU + GIS Fiber Map',
    highlights: ['Multi-MikroTik + Multi-OLT SNMP', 'TR-069 Router Control + GIS Map', 'P&L Finance + Inventory + RMA'],
  },
  {
    name: 'Enterprise NISP (Unlimited + White-Label)',
    monthlyBdt: 14500,
    tagline: 'Nationwide multi-POP carrier suite under your own domain',
    highlights: ['Unlimited subs, POPs & Resellers', 'BTRC/CGNAT Vault + ABX + CCTV', 'Dedicated custom domain & branding'],
  },
  {
    name: 'Standalone Module (FTTx Map / ABX / Media)',
    monthlyBdt: 3500,
    tagline: 'Add GIS Fiber Map, ABX Biometric ERP or Movie Server only',
    highlights: ['Plug into your existing billing', 'CSV sync & API webhook ready', 'Upgrade to full suite anytime'],
  },
  {
    name: 'IIG Section & NTTN Suite (Package Add-On)',
    monthlyBdt: 25000,
    tagline: 'Add full Carrier IIG & NTTN Hardware, Port Map, IPAM/ASN & B2B Quotes to Head Portal',
    highlights: ['Hardware Inventory + Interface Port Mapping', 'IPv4/IPv6 IPAM + ASN BGP Registry', 'Public /iig Gateway & Wholesale Quote Desk'],
  },
  {
    name: 'Submarine Cable & MNC Add-On (Global CLS + IRU)',
    monthlyBdt: 35000,
    tagline: 'Extra add-on for Subsea Cable Consortiums, IIGs & Multinational Carriers',
    highlights: ['Global CLS & COTDR Fault Map', 'MIU / IRU DWDM Wavelength Ledger', 'Multi-Currency USD/SGD/EUR Buyer Portal'],
  },
];

export const PackageOrderModal: React.FC<PackageOrderModalProps> = ({
  open,
  onClose,
  vendorBrandName = 'FiberCore ISP Platform',
  hotline = '16715',
  onNotify,
}) => {
  const [selectedPlan, setSelectedPlan] = useState(PLAN_OPTIONS[1].name);
  const [billingCycle, setBillingCycle] = useState<'Monthly' | 'Annual (15% Off)'>('Monthly');
  const [companyName, setCompanyName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [desiredDomain, setDesiredDomain] = useState('');
  const [estimatedSubscribers, setEstimatedSubscribers] = useState('500');
  const [paymentMethod, setPaymentMethod] =
    useState<SaasLicenseOrderRecord['paymentMethod']>('bKash');
  const [trxId, setTrxId] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<SaasLicenseOrderRecord | null>(null);
  const [copiedOrderNo, setCopiedOrderNo] = useState(false);

  const activePlan = useMemo(
    () => PLAN_OPTIONS.find((p) => p.name === selectedPlan) || PLAN_OPTIONS[1],
    [selectedPlan]
  );

  const payableBdt = useMemo(() => {
    if (billingCycle === 'Annual (15% Off)') {
      return Math.round(activePlan.monthlyBdt * 12 * 0.85);
    }
    return activePlan.monthlyBdt;
  }, [activePlan, billingCycle]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await portalOpsApi.submitSaasOrder({
        planName: selectedPlan,
        billingCycle,
        companyName: companyName.trim(),
        ownerName: ownerName.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        desiredDomain: desiredDomain.trim() || undefined,
        estimatedSubscribers: Number(estimatedSubscribers) || 300,
        paymentMethod,
        trxId: paymentMethod === 'Sales Callback' ? undefined : trxId.trim(),
        senderPhone: senderPhone.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setConfirmedOrder(res.order);
      onNotify(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit license order.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetAndClose() {
    setConfirmedOrder(null);
    setErrorMsg('');
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Order Live ISP Portal License"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0b1222] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <ShoppingBag className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                Order Live Portal License — {vendorBrandName}
              </h2>
              <p className="text-xs text-slate-400">
                পছন্দ হয়েছে? এখান থেকেই আপনার ISP কোম্পানির জন্য লাইভ পোর্টাল অর্ডার করুন (২৪ ঘণ্টার মধ্যে নিজস্ব ডোমেইনে অ্যাক্টিভেশন)।
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            className="rounded-lg border border-slate-700 bg-[#090d16] p-1.5 text-slate-400 hover:text-slate-100"
            aria-label="Close Order License modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {confirmedOrder ? (
            <div className="mx-auto max-w-xl space-y-4 rounded-xl border border-emerald-500/30 bg-[#090d16] p-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-100">
                  License Order Received! ({confirmedOrder.orderNo})
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  আপনার অর্ডারটি আমাদের **Head Ops / Owner Licensing Desk**-এ সফলভাবে জমা হয়েছে। পেমেন্ট যাচাই করে শীঘ্রই আপনার ডেডিকেটেড পোর্টাল অ্যাক্টিভ করে দেওয়া হবে।
                </p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-4 text-left text-xs space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Order Reference</span>
                  <span className="font-mono font-bold text-cyan-300">{confirmedOrder.orderNo}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">ISP Company</span>
                  <span className="font-semibold text-slate-100">{confirmedOrder.companyName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Selected Package</span>
                  <span className="font-medium text-slate-200">{confirmedOrder.planName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Payable Total ({confirmedOrder.billingCycle})</span>
                  <span className="font-mono font-bold text-emerald-400 tabular-nums">
                    ৳{confirmedOrder.payableBdt.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Payment Method</span>
                  <span className="font-mono text-slate-200">
                    {confirmedOrder.paymentMethod}
                    {confirmedOrder.trxId ? ` · ${confirmedOrder.trxId}` : ''}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(confirmedOrder.orderNo);
                    setCopiedOrderNo(true);
                    window.setTimeout(() => setCopiedOrderNo(false), 1800);
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-[#0b1222] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
                >
                  {copiedOrderNo ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedOrderNo ? 'Order No Copied' : 'Copy Order Number'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="whitespace-nowrap rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  Back to Portal
                </button>
              </div>
              <div className="text-[11px] text-slate-400">
                Fast-track Activation Hotline: <span className="font-mono text-slate-200">{hotline}</span>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
              {/* Step 1: Plan Selection */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-200">
                    1. Choose Your ISP Package
                  </span>
                  <div className="inline-flex rounded-lg border border-slate-800 bg-[#090d16] p-0.5 text-xs">
                    {(['Monthly', 'Annual (15% Off)'] as const).map((cycle) => (
                      <button
                        key={cycle}
                        type="button"
                        onClick={() => setBillingCycle(cycle)}
                        className={`whitespace-nowrap rounded-md px-3 py-1 font-semibold transition-colors ${
                          billingCycle === cycle
                            ? 'bg-cyan-500 text-slate-950'
                            : 'text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        {cycle}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {PLAN_OPTIONS.map((plan) => {
                    const selected = selectedPlan === plan.name;
                    const price =
                      billingCycle === 'Annual (15% Off)'
                        ? Math.round(plan.monthlyBdt * 12 * 0.85)
                        : plan.monthlyBdt;
                    return (
                      <button
                        key={plan.name}
                        type="button"
                        onClick={() => setSelectedPlan(plan.name)}
                        className={`rounded-xl border p-3.5 text-left transition-colors ${
                          selected
                            ? 'border-cyan-500 bg-cyan-500/10'
                            : 'border-slate-800 bg-[#090d16] hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs font-bold text-slate-100">{plan.name}</div>
                          <div className="font-mono text-sm font-bold text-emerald-400 tabular-nums whitespace-nowrap">
                            ৳{price.toLocaleString()}
                            <span className="text-[10px] font-normal text-slate-400">
                              /{billingCycle === 'Monthly' ? 'mo' : 'yr'}
                            </span>
                          </div>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400">{plan.tagline}</div>
                        <ul className="mt-2 space-y-1 text-[11px] text-slate-300">
                          {plan.highlights.map((h) => (
                            <li key={h} className="flex items-center gap-1.5">
                              <Sparkles className="h-3 w-3 shrink-0 text-cyan-400" />
                              <span>{h}</span>
                            </li>
                          ))}
                        </ul>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: ISP Details */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-[#090d16] p-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="sm:col-span-2 lg:col-span-3 text-xs font-bold text-slate-200">
                  2. Your ISP Company &amp; Domain Details
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    ISP Company Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. FastNet Communications"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Owner / Admin Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Your full name"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    WhatsApp / Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 font-mono text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Preferred Custom Domain
                  </label>
                  <input
                    type="text"
                    value={desiredDomain}
                    onChange={(e) => setDesiredDomain(e.target.value)}
                    placeholder="portal.yourisp.com"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 font-mono text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@yourisp.com"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Current Subscribers Count
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={500000}
                    value={estimatedSubscribers}
                    onChange={(e) => setEstimatedSubscribers(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 font-mono text-xs text-slate-100"
                  />
                </div>
              </div>

              {/* Step 3: Payment Verification */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-[#090d16] p-4 sm:grid-cols-3">
                <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-200">
                    3. Payment Method &amp; Instant Activation Reference
                  </span>
                  <span className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                    Total Payable: ৳{payableBdt.toLocaleString()} ({billingCycle})
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Payment Channel
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(
                        e.target.value as SaasLicenseOrderRecord['paymentMethod']
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 text-xs text-slate-100"
                  >
                    <option value="bKash">bKash Merchant / Send Money</option>
                    <option value="Nagad">Nagad Payment</option>
                    <option value="Rocket">Rocket Payment</option>
                    <option value="Bank Transfer">Bank / NPSB Transfer</option>
                    <option value="Sales Callback">Request Sales Callback First (Pay Later)</option>
                  </select>
                </div>

                {paymentMethod !== 'Sales Callback' ? (
                  <>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300">
                        {paymentMethod} TrxID / Slip Ref *
                      </label>
                      <input
                        type="text"
                        required
                        value={trxId}
                        onChange={(e) => setTrxId(e.target.value)}
                        placeholder="e.g. BK892410X"
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 font-mono text-xs text-slate-100 uppercase"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300">
                        Sender Mobile / Account
                      </label>
                      <input
                        type="text"
                        value={senderPhone}
                        onChange={(e) => setSenderPhone(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 font-mono text-xs text-slate-100"
                      />
                    </div>
                  </>
                ) : (
                  <div className="sm:col-span-2 flex items-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">
                    Our technical sales engineer will call your WhatsApp number within 30 minutes for custom pricing, migration support &amp; onboarding.
                  </div>
                )}

                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Migration / Setup Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Need help importing 800 PPPoE users from MikroTik + VSOL OLT setup"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 text-xs text-slate-100"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                  {errorMsg}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  <span>Free MikroTik / CSV Migration Support Included · Hotline {hotline}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetAndClose}
                    className="whitespace-nowrap rounded-lg border border-slate-700 bg-[#090d16] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    <span>
                      {submitting
                        ? 'Submitting Order...'
                        : paymentMethod === 'Sales Callback'
                          ? 'Submit Purchase Inquiry'
                          : `Confirm Order (৳${payableBdt.toLocaleString()})`}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
