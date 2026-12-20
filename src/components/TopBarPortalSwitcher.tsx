import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  Copy,
  CreditCard,
  Globe,
  Info,
  Keyboard,
  Languages,
  Lock,
  LogOut,
  Menu,
  Presentation,
  Radio,
  Search,
  Server,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { LoginBanner, PopStation, PortalRole, TenantBrandPublic } from '../types';
import { PORTAL_META } from '../utils/portalRouting';
import { AuthSession } from '../api/client';
import { useLanguage } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext';
import { PWAInstallButton } from './PWAInstallControls';
import { ThemeTogglePill } from './ThemeTogglePill';

interface TopBarPortalSwitcherProps {
  activeRole: PortalRole;
  activeNavKey?: string;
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
  onOpenNotifications?: () => void;
  onOpenOutageHub?: () => void;
  onOpenShortcuts?: () => void;
  onOpenPresentation?: () => void;
  onOpenPackageOrder?: () => void;
  unreadAlertsCount?: number;
  activeOutagesCount?: number;
  openHandoversCount?: number;
  onLogout: () => void;
  popStations?: PopStation[];
  selectedPopId?: string;
  lockedPopName?: string;
  onSelectPop?: (popId: string) => void;
}

const SWITCH_ROLES: { role: PortalRole; label: string; route: string }[] = [
  { role: 'system', label: 'Head Ops', route: '/head' },
  { role: 'admin', label: 'System Engr', route: '/system-engr' },
  { role: 'accounts', label: 'Accounts', route: '/accounts' },
  { role: 'noc', label: 'NOC', route: '/noc' },
  { role: 'engineer', label: 'Engineer', route: '/engineer' },
  { role: 'callcenter', label: 'Call Center', route: '/call-center' },
  { role: 'reseller', label: 'Reseller', route: '/reseller' },
  { role: 'marketing', label: 'Marketing', route: '/marketing' },
  { role: 'client', label: 'Client', route: '/client' },
];

export const TopBarPortalSwitcher: React.FC<TopBarPortalSwitcherProps> = ({
  activeRole,
  activeNavKey,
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
  onOpenNotifications,
  onOpenOutageHub,
  onOpenShortcuts,
  onOpenPresentation,
  onOpenPackageOrder,
  unreadAlertsCount = 0,
  activeOutagesCount = 0,
  openHandoversCount = 0,
  onLogout,
  popStations = [],
  selectedPopId = 'ALL',
  lockedPopName,
  onSelectPop,
}) => {
  const [copied, setCopied] = useState(false);
  const { lang, toggleLang, t } = useLanguage();
  const { theme } = useTheme();
  const meta = PORTAL_META[activeRole];
  const brandColor = activeTenant?.primaryColor || '#06b6d4';

  function handleCopyPortalLink() {
    const url = `${window.location.origin}${meta.path}`;
    void navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <header className="glass-neu-topbar no-print sticky top-0 z-30">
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
            className="glass-neu-btn inline-flex items-center justify-center rounded-xl p-2 text-slate-300 hover:text-white lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="font-semibold" style={{ color: brandColor }}>
                {t(`sidebar.role.${activeRole}`, meta.title)}
              </span>
              <span className="text-slate-600">/</span>
              <span className="truncate font-medium text-slate-200">
                {activeNavKey ? t(`nav.item.${activeNavKey}`, activeNavLabel) : activeNavLabel}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-slate-500">
              <span>{t('topbar.route')}: {meta.path}</span>
              {showPortalSwitcher && (
                <button
                  type="button"
                  onClick={handleCopyPortalLink}
                  className="inline-flex items-center gap-1 text-slate-400 hover:text-cyan-300"
                  title="Copy portal URL"
                >
                  {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  <span>{copied ? t('topbar.copied') : t('topbar.copyUrl')}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Center/Right: Super Admin Portal Switcher (HIDDEN for restricted single-portal roles) + Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {showPortalSwitcher && (
            <div
              className="glass-neu-dock flex items-center gap-0.5 rounded-xl p-1"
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
                      active && theme === 'dark'
                        ? { borderColor: `${brandColor}66`, color: brandColor }
                        : undefined
                    }
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 ${
                      active ? 'glass-neu-key-active' : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    <span>{t(`role.${item.role}`, item.label)}</span>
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
                  className="glass-neu-dock inline-flex items-center gap-1.5 rounded-xl border-amber-500/40 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-amber-200 whitespace-nowrap shrink-0"
                  title="POP-Locked RBAC: Hardware access restricted to assigned POP"
                >
                  <Lock className="h-3.5 w-3.5 text-amber-400" />
                  <span className="max-w-[190px] truncate">{lockedPopName}</span>
                </div>
              ) : (
                <label className="glass-neu-dock inline-flex items-center gap-1.5 rounded-xl border-cyan-500/35 px-2.5 py-1.5 text-xs text-slate-200 shrink-0">
                  {selectedPopId === 'ALL' ? (
                    <Globe className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                  ) : (
                    <Server className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  )}
                  <select
                    aria-label="Global POP Filter"
                    value={selectedPopId}
                    onChange={(e) => onSelectPop(e.target.value)}
                    className="max-w-[200px] bg-transparent font-mono text-[11px] font-semibold text-slate-100 shadow-none focus:outline-none"
                  >
                    <option value="ALL" className="bg-[#0d1526] text-slate-100">
                      {t('topbar.allPopsPrefix')} · {popStations.length})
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

          <PWAInstallButton compact />

          <ThemeTogglePill compact />

          <button
            type="button"
            onClick={toggleLang}
            className="glass-neu-btn inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:text-cyan-200 whitespace-nowrap shrink-0"
            title={t('topbar.langTooltip')}
            aria-label={t('topbar.langTooltip')}
          >
            <Languages className="h-3.5 w-3.5 text-cyan-400" />
            <span className="font-mono text-[11px]">{lang === 'en' ? 'বাংলা' : 'EN'}</span>
          </button>

          {activeRole !== 'client' && onOpenQuickSearch && (
            <button
              type="button"
              onClick={onOpenQuickSearch}
              className="glass-neu-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-cyan-200 whitespace-nowrap shrink-0"
              title="Customer / MAC / PPPoE / IP Search (Ctrl+/)"
            >
              <Search className="h-3.5 w-3.5 text-cyan-400" />
              <span className="hidden sm:inline">{t('topbar.search')}</span>
              <span className="font-mono text-[10px] text-slate-400">Ctrl+/</span>
            </button>
          )}

          {activeRole !== 'client' && onOpenOutageHub && (
            <button
              type="button"
              onClick={onOpenOutageHub}
              className={`glass-neu-btn inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                activeOutagesCount > 0
                  ? 'border-rose-500/55 bg-rose-950/50 text-rose-100 hover:text-white'
                  : 'text-slate-200 hover:text-cyan-200'
              }`}
              title="POP Outage Broadcast & Shift Handover Log"
            >
              <Radio
                className={`h-3.5 w-3.5 ${
                  activeOutagesCount > 0 ? 'text-rose-400' : 'text-amber-400'
                }`}
              />
              <span className="hidden xl:inline">
                {activeOutagesCount > 0 ? t('topbar.outageLive') : t('topbar.outageShift')}
              </span>
              {(activeOutagesCount > 0 || openHandoversCount > 0) && (
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none tabular-nums ${
                    activeOutagesCount > 0
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-800 text-amber-300'
                  }`}
                >
                  {activeOutagesCount > 0 ? activeOutagesCount : openHandoversCount}
                </span>
              )}
            </button>
          )}

          {onOpenNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              className="glass-neu-btn relative inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:text-cyan-200 whitespace-nowrap shrink-0"
              title="Unified Notifications & Live Alerts"
              aria-label={`Notifications (${unreadAlertsCount} unread)`}
            >
              <Bell
                className={`h-3.5 w-3.5 ${
                  unreadAlertsCount > 0 ? 'text-cyan-300' : 'text-slate-400'
                }`}
              />
              {unreadAlertsCount > 0 && (
                <span className="rounded bg-rose-600 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none tabular-nums text-white">
                  {unreadAlertsCount > 99 ? '99+' : unreadAlertsCount}
                </span>
              )}
            </button>
          )}

          {onOpenPresentation && (
            <button
              type="button"
              onClick={onOpenPresentation}
              className="glass-neu-btn inline-flex items-center gap-1.5 rounded-xl border-emerald-500/40 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:border-emerald-400/60 hover:text-emerald-200 whitespace-nowrap shrink-0"
              title="Open 10-Slide Executive Presentation & Download PDF"
              aria-label="Open Presentation PDF Studio"
            >
              <Presentation className="h-3.5 w-3.5 text-emerald-400" />
              <span className="font-mono text-[11px]">{t('topbar.deckPdf')}</span>
            </button>
          )}

          {onOpenPackageOrder && (
            <button
              type="button"
              onClick={onOpenPackageOrder}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap shrink-0"
              title="Order a Live White-Label Portal Package Directly from Demo"
              aria-label="Order Live Portal Package"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-amber-400" />
              <span>{t('topbar.orderLicense')}</span>
            </button>
          )}

          {onOpenShortcuts && (
            <button
              type="button"
              onClick={onOpenShortcuts}
              className="glass-neu-btn hidden items-center justify-center rounded-xl p-1.5 text-slate-300 hover:text-cyan-200 sm:inline-flex shrink-0"
              title="Keyboard Shortcuts (Shift+?)"
              aria-label="Keyboard Shortcuts"
            >
              <Keyboard className="h-3.5 w-3.5" />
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
              className="glass-neu-cta inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-br from-[#f01b79] to-[#c40f5d] px-3.5 py-1.5 text-xs font-bold text-white whitespace-nowrap shrink-0"
            >
              <CreditCard className="h-3.5 w-3.5" />
              <span>{t('topbar.payBill')}</span>
            </button>
          )}

          {session ? (
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 font-mono text-xs text-emerald-400 md:inline-flex whitespace-nowrap shrink-0">
                <ShieldCheck className="h-3.5 w-3.5" />
                {session.employeeCode && (
                  <span className="font-bold text-emerald-300">{session.employeeCode} ·</span>
                )}
                <span>{session.actorName}</span>
              </span>
              <button
                type="button"
                onClick={onLogout}
                className="glass-neu-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-rose-500/45 hover:text-rose-300 whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t('topbar.logout')}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="glass-neu-btn inline-flex items-center gap-1.5 rounded-xl border-cyan-500/40 px-3 py-1.5 text-xs font-semibold text-cyan-300 whitespace-nowrap shrink-0"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>{previewMode ? t('topbar.signIn') : t('topbar.portalLogin')}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
