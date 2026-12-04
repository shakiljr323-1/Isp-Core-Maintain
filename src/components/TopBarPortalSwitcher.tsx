import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  CreditCard,
  Globe,
  Info,
  Lock,
  LogOut,
  Menu,
  Search,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { LoginBanner, PopStation, PortalRole, TenantBrandPublic } from '../types';
import { PORTAL_META } from '../utils/portalRouting';
import { AuthSession } from '../api/client';

interface TopBarPortalSwitcherProps {
  activeRole: PortalRole;
  activeNavLabel: string;
  session: AuthSession | null;
  showPortalSwitcher: boolean;
  previewMode: boolean;
  loginBanner?: LoginBanner;
  activeTenant?: TenantBrandPublic | null;
  onSwitchPortal: (role: PortalRole) => void;
  onOpenMenu: () => void;
  onOpenPayBill: () => void;
  onOpenAuth: () => void;
  onOpenQuickSearch?: () => void;
  onLogout: () => void;
  popStations?: PopStation[];
  selectedPopId?: string;
  lockedPopName?: string;
  onSelectPop?: (popId: string) => void;
}

const SWITCH_ROLES: { role: PortalRole; label: string; route: string }[] = [
  { role: 'system', label: 'Head Ops', route: '/head' },
  { role: 'admin', label: 'System Engr', route: '/system-engr' },
  { role: 'noc', label: 'NOC', route: '/noc' },
  { role: 'engineer', label: 'Engineer', route: '/engineer' },
  { role: 'callcenter', label: 'Call Center', route: '/call-center' },
  { role: 'reseller', label: 'Reseller', route: '/reseller' },
  { role: 'marketing', label: 'Marketing', route: '/marketing' },
  { role: 'client', label: 'Client', route: '/client' },
];

export const TopBarPortalSwitcher: React.FC<TopBarPortalSwitcherProps> = ({
  activeRole,
  activeNavLabel,
  session,
  showPortalSwitcher,
  previewMode,
  loginBanner,
  activeTenant,
  onSwitchPortal,
  onOpenMenu,
  onOpenPayBill,
  onOpenAuth,
  onOpenQuickSearch,
  onLogout,
  popStations = [],
  selectedPopId = 'ALL',
  lockedPopName,
  onSelectPop,
}) => {
  const [copied, setCopied] = useState(false);
  const meta = PORTAL_META[activeRole];
  const brandColor = activeTenant?.primaryColor || '#06b6d4';

  function handleCopyPortalLink() {
    const url = `${window.location.origin}${meta.path}`;
    void navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-800/80 bg-[#090d16]/95 backdrop-blur">
      {activeTenant?.licenseStatus === 'Grace Period' && (
        <div className="flex items-center justify-between gap-3 border-b border-amber-500/35 bg-amber-950/50 px-4 py-1.5 text-xs text-amber-200">
          <div className="flex min-w-0 items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="truncate">
              <strong className="font-semibold">Payment Grace Period:</strong> Enterprise SaaS license
              for {activeTenant.companyName} ({activeTenant.plan}) expires on{' '}
              <span className="font-mono font-semibold">{activeTenant.expiryDate}</span>. Contact{' '}
              <span className="font-mono">{activeTenant.vendorSupportEmail}</span> to avoid lock.
            </span>
          </div>
          <span className="hidden whitespace-nowrap font-mono text-[10px] text-amber-300 sm:inline">
            {activeTenant.vendorHotline}
          </span>
        </div>
      )}
      {loginBanner?.enabled && loginBanner.message && (
        <div
          className={`flex items-center justify-between gap-3 border-b px-4 py-1.5 text-xs ${
            loginBanner.severity === 'critical'
              ? 'border-rose-500/30 bg-rose-950/50 text-rose-200'
              : loginBanner.severity === 'warning'
                ? 'border-amber-500/30 bg-amber-950/40 text-amber-200'
                : 'border-cyan-500/20 bg-cyan-950/35 text-cyan-200'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            {loginBanner.severity === 'info' ? (
              <Info className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            )}
            <span className="truncate">
              <strong className="font-semibold">{loginBanner.title}:</strong> {loginBanner.message}
            </span>
          </div>
          <span className="hidden font-mono text-[10px] opacity-80 sm:inline whitespace-nowrap shrink-0">
            Notice by {loginBanner.updatedBy}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 lg:px-6">
        {/* Left: Hamburger + Route Breadcrumb */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMenu}
            className="inline-flex items-center justify-center rounded-lg border border-slate-800 bg-[#0d1526] p-2 text-slate-300 hover:text-white lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="font-semibold" style={{ color: brandColor }}>
                {meta.title}
              </span>
              <span className="text-slate-600">/</span>
              <span className="truncate font-medium text-slate-200">{activeNavLabel}</span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-slate-500">
              <span>Route: {meta.path}</span>
              {showPortalSwitcher && (
                <button
                  type="button"
                  onClick={handleCopyPortalLink}
                  className="inline-flex items-center gap-1 text-slate-400 hover:text-cyan-300"
                  title="Copy portal URL"
                >
                  {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  <span>{copied ? 'Copied' : 'Copy URL'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Center/Right: Super Admin Portal Switcher (HIDDEN for restricted single-portal roles) + Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {showPortalSwitcher && (
            <div
              className="flex items-center rounded-lg border border-slate-800 bg-[#0d1526] p-0.5"
              role="navigation"
              aria-label="Portal Switcher"
            >
              {SWITCH_ROLES.map((item) => {
                const active = activeRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => onSwitchPortal(item.role)}
                    style={
                      active
                        ? { backgroundColor: `${brandColor}24`, color: brandColor }
                        : undefined
                    }
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active ? '' : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span className="ml-1 hidden font-mono text-[10px] opacity-65 xl:inline">
                      {item.route}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Global Multi-POP Switcher (All National POPs or Single POP, or Locked POP for Field Engineer) */}
          {(activeRole === 'system' ||
            activeRole === 'admin' ||
            activeRole === 'noc' ||
            activeRole === 'engineer') &&
            popStations.length > 0 &&
            onSelectPop && (
              lockedPopName ? (
                <div
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/35 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-amber-200 whitespace-nowrap shrink-0"
                  title="POP-Locked RBAC: Hardware access restricted to assigned POP"
                >
                  <Lock className="h-3.5 w-3.5 text-amber-400" />
                  <span className="max-w-[190px] truncate">{lockedPopName}</span>
                </div>
              ) : (
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-[#0d1526] px-2.5 py-1 text-xs text-slate-200 shrink-0">
                  {selectedPopId === 'ALL' ? (
                    <Globe className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                  ) : (
                    <Server className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  )}
                  <select
                    aria-label="Global POP Filter"
                    value={selectedPopId}
                    onChange={(e) => onSelectPop(e.target.value)}
                    className="max-w-[200px] bg-transparent font-mono text-[11px] font-semibold text-slate-100 focus:outline-none"
                  >
                    <option value="ALL" className="bg-[#0d1526] text-slate-100">
                      All POPs (National · {popStations.length})
                    </option>
                    {popStations.map((pop) => (
                      <option key={pop.id} value={pop.id} className="bg-[#0d1526] text-slate-100">
                        {pop.code} · {pop.city || pop.name}
                      </option>
                    ))}
                  </select>
                </label>
              )
            )}

          {activeRole !== 'client' && onOpenQuickSearch && (
            <button
              type="button"
              onClick={onOpenQuickSearch}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 whitespace-nowrap shrink-0"
              title="Global Quick Search (Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Search</span>
              <span className="font-mono text-[10px] text-slate-500">Ctrl+K</span>
            </button>
          )}

          {(activeRole === 'client' ||
            activeRole === 'system' ||
            activeRole === 'admin' ||
            activeRole === 'reseller' ||
            activeRole === 'callcenter') && (
            <button
              type="button"
              onClick={onOpenPayBill}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E2136E] px-3 py-1.5 text-xs font-bold text-white hover:opacity-95 whitespace-nowrap shrink-0"
            >
              <CreditCard className="h-3.5 w-3.5" />
              <span>Pay Bill (bKash / Nagad)</span>
            </button>
          )}

          {session ? (
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 font-mono text-xs text-emerald-400 md:inline-flex whitespace-nowrap shrink-0">
                <ShieldCheck className="h-3.5 w-3.5" />
                {session.employeeCode && (
                  <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                    {session.employeeCode}
                  </span>
                )}
                <span>{session.actorName}</span>
              </span>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-rose-500/40 hover:text-rose-300 whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 whitespace-nowrap shrink-0"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>{previewMode ? 'Sign In' : 'Portal Login'}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
