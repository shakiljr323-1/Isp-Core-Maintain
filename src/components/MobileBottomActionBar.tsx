import React from 'react';
import {
  Bell,
  ClipboardPlus,
  CreditCard,
  Headphones,
  LayoutDashboard,
  MapPin,
  Menu,
  Radio,
  Search,
  Ticket,
  Users,
  Wifi,
} from 'lucide-react';
import type { PortalRole } from '../types';
import type { EnterpriseNavKey } from './EnterpriseSidebar';
import { useLanguage } from '../contexts/LanguageContext';

interface MobileBottomActionBarProps {
  activeRole: PortalRole;
  activeNav: EnterpriseNavKey;
  unreadAlertsCount: number;
  activeOutagesCount: number;
  onNavigate: (nav: EnterpriseNavKey) => void;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onOpenOutageHub: () => void;
  onOpenPayBill: () => void;
  onOpenMenu: () => void;
}

interface BottomActionItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active?: boolean;
  badgeCount?: number;
  accent?: 'danger' | 'primary';
  onClick: () => void;
}

export const MobileBottomActionBar: React.FC<MobileBottomActionBarProps> = ({
  activeRole,
  activeNav,
  unreadAlertsCount,
  activeOutagesCount,
  onNavigate,
  onOpenSearch,
  onOpenNotifications,
  onOpenOutageHub,
  onOpenPayBill,
  onOpenMenu,
}) => {
  const { t } = useLanguage();
  const actions: BottomActionItem[] = (() => {
    switch (activeRole) {
      case 'engineer':
        return [
          {
            id: 'eng-installs',
            label: t('mob.installs'),
            icon: ClipboardPlus,
            active: activeNav === 'pending-installs' || activeNav === 'field-dispatch',
            onClick: () => onNavigate('pending-installs'),
          },
          {
            id: 'eng-gis',
            label: t('mob.gisMap'),
            icon: MapPin,
            active: activeNav === 'topology',
            onClick: () => onNavigate('topology'),
          },
          {
            id: 'eng-search',
            label: t('mob.lookup'),
            icon: Search,
            onClick: onOpenSearch,
          },
          {
            id: 'eng-alerts',
            label: t('mob.alerts'),
            icon: Bell,
            badgeCount: unreadAlertsCount,
            accent: activeOutagesCount > 0 ? 'danger' : undefined,
            onClick: onOpenNotifications,
          },
        ];

      case 'reseller':
        return [
          {
            id: 'res-clients',
            label: t('mob.clients'),
            icon: Users,
            active: activeNav === 'reseller-list' || activeNav === 'dashboard',
            onClick: () => onNavigate('reseller-list'),
          },
          {
            id: 'res-pay',
            label: t('mob.payBill'),
            icon: CreditCard,
            accent: 'primary',
            onClick: onOpenPayBill,
          },
          {
            id: 'res-search',
            label: t('mob.search'),
            icon: Search,
            onClick: onOpenSearch,
          },
          {
            id: 'res-alerts',
            label: t('mob.alerts'),
            icon: Bell,
            badgeCount: unreadAlertsCount,
            onClick: onOpenNotifications,
          },
        ];

      case 'marketing':
        return [
          {
            id: 'mkt-routes',
            label: t('mob.routes'),
            icon: MapPin,
            active: activeNav === 'marketing-routes',
            onClick: () => onNavigate('marketing-routes'),
          },
          {
            id: 'mkt-leads',
            label: t('mob.leads'),
            icon: Users,
            active: activeNav === 'marketing-leads',
            onClick: () => onNavigate('marketing-leads'),
          },
          {
            id: 'mkt-order',
            label: t('mob.newOrder'),
            icon: ClipboardPlus,
            active: activeNav === 'onboarding-order',
            onClick: () => onNavigate('onboarding-order'),
          },
          {
            id: 'mkt-alerts',
            label: t('mob.alerts'),
            icon: Bell,
            badgeCount: unreadAlertsCount,
            onClick: onOpenNotifications,
          },
        ];

      case 'client':
        return [
          {
            id: 'cli-home',
            label: t('mob.home'),
            icon: Wifi,
            active: activeNav === 'client-overview',
            onClick: () => onNavigate('client-overview'),
          },
          {
            id: 'cli-pay',
            label: t('mob.payBill'),
            icon: CreditCard,
            accent: 'primary',
            onClick: onOpenPayBill,
          },
          {
            id: 'cli-ticket',
            label: t('mob.support'),
            icon: Ticket,
            active: activeNav === 'ticket-create',
            onClick: () => onNavigate('ticket-create'),
          },
          {
            id: 'cli-alerts',
            label: t('mob.notices'),
            icon: Bell,
            badgeCount: unreadAlertsCount,
            accent: activeOutagesCount > 0 ? 'danger' : undefined,
            onClick: onOpenNotifications,
          },
        ];

      case 'callcenter':
        return [
          {
            id: 'cc-desk',
            label: t('mob.desk'),
            icon: Headphones,
            active: activeNav === 'callcenter-desk',
            onClick: () => onNavigate('callcenter-desk'),
          },
          {
            id: 'cc-search',
            label: t('mob.caller'),
            icon: Search,
            onClick: onOpenSearch,
          },
          {
            id: 'cc-outage',
            label: t('mob.outages'),
            icon: Radio,
            badgeCount: activeOutagesCount,
            accent: activeOutagesCount > 0 ? 'danger' : undefined,
            onClick: onOpenOutageHub,
          },
          {
            id: 'cc-alerts',
            label: t('mob.alerts'),
            icon: Bell,
            badgeCount: unreadAlertsCount,
            onClick: onOpenNotifications,
          },
        ];

      case 'noc':
        return [
          {
            id: 'noc-dash',
            label: t('mob.noc'),
            icon: LayoutDashboard,
            active: activeNav === 'dashboard',
            onClick: () => onNavigate('dashboard'),
          },
          {
            id: 'noc-optical',
            label: t('mob.optical'),
            icon: Radio,
            active: activeNav === 'optical',
            onClick: () => onNavigate('optical'),
          },
          {
            id: 'noc-outage',
            label: t('mob.broadcast'),
            icon: Radio,
            badgeCount: activeOutagesCount,
            accent: activeOutagesCount > 0 ? 'danger' : undefined,
            onClick: onOpenOutageHub,
          },
          {
            id: 'noc-alerts',
            label: t('mob.alerts'),
            icon: Bell,
            badgeCount: unreadAlertsCount,
            onClick: onOpenNotifications,
          },
        ];

      default:
        // system (Head Ops) & admin (System Engr)
        return [
          {
            id: 'adm-home',
            label: t('mob.overview'),
            icon: LayoutDashboard,
            active: activeNav === 'dashboard',
            onClick: () => onNavigate('dashboard'),
          },
          {
            id: 'adm-search',
            label: t('mob.search'),
            icon: Search,
            onClick: onOpenSearch,
          },
          {
            id: 'adm-alerts',
            label: t('mob.alerts'),
            icon: Bell,
            badgeCount: unreadAlertsCount,
            accent: activeOutagesCount > 0 ? 'danger' : undefined,
            onClick: onOpenNotifications,
          },
          {
            id: 'adm-menu',
            label: t('mob.modules'),
            icon: Menu,
            onClick: onOpenMenu,
          },
        ];
    }
  })();

  return (
    <nav
      aria-label="Mobile Quick Actions"
      className="no-print theme-glass-bottombar fixed inset-x-0 bottom-0 z-30 lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="grid h-14 grid-cols-4">
        {actions.map((item) => {
          const Icon = item.icon;
          const colorClass = item.active
            ? 'text-cyan-300'
            : item.accent === 'danger'
              ? 'text-rose-300'
              : item.accent === 'primary'
                ? 'text-pink-300'
                : 'text-slate-300';

          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 transition-colors hover:bg-slate-800/60 active:bg-slate-800 ${colorClass}`}
            >
              {item.active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-4 top-0 h-0.5 bg-cyan-400"
                />
              )}
              <span className="relative inline-flex items-center justify-center">
                <Icon className="h-4 w-4" />
                {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span
                    className={`absolute -right-3 -top-1.5 min-w-[16px] rounded px-1 text-center font-mono text-[10px] font-bold leading-tight tabular-nums text-white ${
                      item.accent === 'danger' ? 'bg-rose-600' : 'bg-cyan-600'
                    }`}
                  >
                    {item.badgeCount > 99 ? '99+' : item.badgeCount}
                  </span>
                )}
              </span>
              <span className="text-[11px] font-medium leading-none tracking-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
