import React from 'react';
import { Lock, Mail, Phone, ShieldAlert, Database } from 'lucide-react';
import { TenantBrandPublic } from '../types';

interface TenantSuspendedLockScreenProps {
  tenant: TenantBrandPublic;
}

export const TenantSuspendedLockScreen: React.FC<TenantSuspendedLockScreenProps> = ({ tenant }) => {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#070b14] px-4 py-12 text-slate-100">
      <div className="w-full max-w-lg rounded-2xl border border-rose-500/30 bg-[#0d1424] p-8 shadow-2xl">
        {/* Tenant White-Label Header */}
        <div className="mb-6 flex items-center justify-between border-b border-slate-800 pb-5">
          <div className="flex items-center gap-3">
            {tenant.logoUrl ? (
              <img
                src={tenant.logoUrl}
                alt={tenant.companyName}
                className="h-10 w-10 rounded-xl border border-slate-700 object-cover"
              />
            ) : (
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl font-mono text-sm font-bold text-white"
                style={{ backgroundColor: tenant.primaryColor || '#06b6d4' }}
              >
                {tenant.logoMonogram || 'IS'}
              </div>
            )}
            <div>
              <p className="text-sm font-bold text-white">{tenant.companyName}</p>
              <p className="font-mono text-xs text-slate-400">{tenant.customDomain}</p>
            </div>
          </div>
          <span className="rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-rose-300">
            LICENSE LOCKED
          </span>
        </div>

        {/* Lock Notice */}
        <div className="mb-6 flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400">
            <Lock className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              Subscription Expired — Contact Software Vendor
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Portal access for <strong className="text-white">{tenant.companyName}</strong> has been
              temporarily suspended because the enterprise SaaS license ({tenant.plan}) expired or
              requires renewal settlement.
            </p>
          </div>
        </div>

        {/* License Snapshot */}
        <div className="mb-6 grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-[#090e1a] p-4 text-xs">
          <div>
            <p className="text-slate-500">Assigned Plan</p>
            <p className="mt-1 font-semibold text-slate-100">{tenant.plan}</p>
          </div>
          <div>
            <p className="text-slate-500">License Expiry Date</p>
            <p className="mt-1 font-mono font-semibold tabular-nums text-rose-300">
              {tenant.expiryDate}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Licensed ONU Cap</p>
            <p className="mt-1 font-mono tabular-nums text-slate-200">
              {tenant.maxOnuLimit.toLocaleString()} ONUs
            </p>
          </div>
          <div>
            <p className="text-slate-500">Portal Domain</p>
            <p className="mt-1 font-mono text-slate-200">{tenant.customDomain}</p>
          </div>
        </div>

        {/* Non-Destructive Assurance */}
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-950/20 px-4 py-3 text-xs text-emerald-200">
          <Database className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <p className="leading-relaxed">
            <strong>Your data is completely safe.</strong> All subscriber profiles, MikroTik/OLT
            configurations, GIS fiber maps, and billing ledgers remain intact and will unlock
            instantly once your subscription is reactivated.
          </p>
        </div>

        {/* Software Vendor Contact Card */}
        <div className="rounded-xl border border-slate-800 bg-[#090e1a] p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-300">
            <ShieldAlert className="h-4 w-4 text-amber-400" />
            <span>Software Vendor Licensing Desk</span>
          </div>
          <p className="text-sm font-semibold text-white">{tenant.vendorCompany}</p>
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-300">
            <div className="flex items-center gap-1.5 font-mono">
              <Mail className="h-3.5 w-3.5 text-cyan-400" />
              <span>{tenant.vendorSupportEmail}</span>
            </div>
            <div className="flex items-center gap-1.5 font-mono">
              <Phone className="h-3.5 w-3.5 text-cyan-400" />
              <span>{tenant.vendorHotline}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
