import React, { useState } from 'react';
import {
  Activity,
  AlertOctagon,
  BarChart3,
  BatteryCharging,
  Bell,
  BookOpen,
  Box,
  Briefcase,
  Building2,
  Cable,
  Calculator,
  CalendarClock,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ClipboardPlus,
  Cpu,
  CreditCard,
  DatabaseBackup,
  Download,
  FileSearch,
  FileText,
  Film,
  GitCompare,
  Globe,
  GraduationCap,
  HardDrive,
  Headphones,
  KeyRound,
  Layers,
  LayoutDashboard,
  ListChecks,
  MapPin,
  MessageSquare,
  Network,
  Package,
  Phone,
  PhoneCall,
  PlusCircle,
  PowerOff,
  Presentation,
  QrCode,
  Radio,
  Receipt,
  RefreshCw,
  Route,
  Router,
  Search,
  Send,
  Server,
  Settings,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Tags,
  Ticket,
  TrendingUp,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  Video,
  Wallet,
  Wifi,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { PortalRole, StaffPermission } from '../types';

export type EnterpriseNavKey =
  | 'dashboard'
  | 'multi-pop-hub'
  | 'free-advanced-suite'
  | 'growth-ops-suite'
  | 'carrier-noc-suite'
  | 'optical-toolkit'
  | 'network-status'
  | 'recruitment-hub'
  | 'isp-academy'
  | 'company-presentation'
  | 'callcenter-desk'
  | 'topology'
  | 'national-backbone'
  | 'corporate-tunnels'
  | 'wholesale-isp'
  | 'btrc-ipdr'
  | 'nat-log-server'
  | 'firewall-ddos-manager'
  | 'powerdns-rpz'
  | 'libreqos-qoe'
  | 'radius-coa-manager'
  | 'capacity-forecaster'
  | 'pop-power-predictive'
  | 'finance-erp'
  | 'staff-erp'
  | 'optical'
  | 'login-msg'
  | 'online-users'
  | 'users-interface'
  | 'mikrotik-router-pool'
  | 'core-bng-zones'
  | 'revenue-omnichannel'
  | 'reseller-list'
  | 'reseller-payments'
  | 'add-customer'
  | 'list-customers'
  | 'search-customer'
  | 'customer-payments'
  | 'packages'
  | 'pop'
  | 'box'
  | 'sq-location'
  | 'session-log'
  | 'billing-cycle'
  | 'due-report'
  | 'reconnect-report'
  | 'cust-summ'
  | 'disconnect-analysis'
  | 'new-customer-list'
  | 'new-customer-count'
  | 'inactive-customer-count'
  | 'pop-inactive'
  | 'tickets-all'
  | 'tickets-my'
  | 'ticket-create'
  | 'ticket-summary'
  | 'ticket-topics'
  | 'sales-query'
  | 'sms-send'
  | 'sms-report'
  | 'staff-roles'
  | 'audit-logs'
  | 'todo-list'
  | 'schedule-actions'
  | 'payment-search'
  | 'hardware-settings'
  | 'alert-bot'
  | 'backup-restore'
  | 'onu-discovery'
  | 'inventory'
  | 'change-pass'
  | 'authenticator-app'
  | 'rustdesk-bdix'
  | 'client-overview'
  | 'client-growth'
  | 'client-media'
  | 'client-speedtest'
  | 'client-invoices'
  | 'media-server-admin'
  | 'onboarding-order'
  | 'pending-installs'
  | 'sla-escalation'
  | 'corporate-quotation'
  | 'dark-fiber-lease'
  | 'marketing-routes'
  | 'marketing-leads'
  | 'marketing-sms'
  | 'marketing-analytics'
  | 'telco-advanced-suite'
  | 'express-migration'
  | 'portal-secrets'
  | 'office-cctv'
  | 'sip-callcenter-ai'
  | 'pop-zone-matrix'
  | 'subscriber-directory';

interface NavItem {
  key: EnterpriseNavKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: PortalRole[];
  requiredPermission?: StaffPermission;
  leaderOnlyForMarketing?: boolean;
  badge?: string;
}

interface NavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

export const ENTERPRISE_NAV_GROUPS: NavGroup[] = [
  {
    id: 'top',
    title: 'TOP / NOC OVERVIEW',
    items: [
      { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['system', 'admin', 'noc', 'engineer', 'reseller'] },
      { key: 'pop-zone-matrix', label: 'POP & Zone Summary Matrix', icon: Layers, roles: ['system', 'admin', 'noc'] },
      { key: 'subscriber-directory', label: 'Subscriber & Client Directory', icon: Users, roles: ['system', 'admin', 'noc'] },
      { key: 'express-migration', label: 'Express ISP Migration Wizard', icon: GitCompare, roles: ['system', 'admin'] },
      { key: 'multi-pop-hub', label: 'National Multi-POP Hub', icon: Globe, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'free-advanced-suite', label: 'Free Pro NOC & Toolkit', icon: Sparkles, roles: ['system', 'admin', 'noc', 'engineer', 'callcenter', 'marketing'] },
      { key: 'growth-ops-suite', label: 'Smart Ops & Feature Switches', icon: Sliders, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'carrier-noc-suite', label: 'Carrier DDoS, IPAM & Energy', icon: ShieldAlert, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'telco-advanced-suite', label: 'Telco BTRC, OTDR, RPKI & RMA', icon: ShieldCheck, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'optical-toolkit', label: 'Field Optical Calculator', icon: Calculator, roles: ['engineer', 'noc', 'system', 'admin'] },
      { key: 'isp-academy', label: 'ISP Academy & Lab Hub', icon: BookOpen, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'network-status', label: 'Live POP Status & Notices', icon: Activity, roles: ['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller', 'marketing'] },
      { key: 'pending-installs', label: 'Pending Marketing Installs', icon: Wrench, roles: ['engineer', 'noc', 'system', 'admin'] },
      { key: 'callcenter-desk', label: 'Call Center Desk', icon: Headphones, roles: ['callcenter'] },
      { key: 'sip-callcenter-ai', label: 'SIP Bengali AI & WA Dispatch', icon: PhoneCall, roles: ['system', 'admin', 'callcenter'] },
      { key: 'office-cctv', label: 'Office Live CCTV & Archive', icon: Video, roles: ['system', 'admin'] },
      { key: 'topology', label: '3D Network & Fiber Map', icon: Network, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'optical', label: 'OLT & ONU Optical Monitor', icon: Radio, roles: ['system', 'admin', 'noc', 'engineer'], requiredPermission: 'view_olt_dbm' },
      { key: 'onu-discovery', label: 'Auto ONU ZTP (Reseller / MAC)', icon: Cpu, roles: ['reseller'] },
      { key: 'login-msg', label: 'Login Msg', icon: Bell, roles: ['system'] },
      { key: 'company-presentation', label: 'Company Services & Pitch Deck', icon: Presentation, roles: ['system'] },
      { key: 'online-users', label: 'Online Users (All)', icon: Wifi, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'users-interface', label: 'Users by Interface', icon: Router, roles: ['system', 'admin', 'noc'] },
      { key: 'mikrotik-router-pool', label: 'MikroTik Router Pool', icon: Router, roles: ['system', 'admin', 'noc'] },
      { key: 'core-bng-zones', label: 'Core BNG & Zone Mapping', icon: Layers, roles: ['system', 'admin', 'noc'] },
    ],
  },
  {
    id: 'nisp-core',
    title: 'NISP CORE & CARRIER',
    items: [
      { key: 'national-backbone', label: 'National Backbone & NTTN', icon: Network, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'dark-fiber-lease', label: 'Dark Fiber Core Leases', icon: Cable, roles: ['system', 'admin', 'noc'] },
      { key: 'corporate-tunnels', label: 'Corporate Data Tunnels', icon: Building2, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'wholesale-isp', label: 'Wholesale & Partner ISPs', icon: Share2, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'btrc-ipdr', label: 'BTRC Compliance & IPDR', icon: ShieldCheck, roles: ['system', 'admin', 'noc'] },
      { key: 'nat-log-server', label: 'NAT Log Server & IP Tracer', icon: FileSearch, roles: ['system', 'admin', 'noc'] },
      { key: 'firewall-ddos-manager', label: 'Firewall & DDoS Manager', icon: ShieldAlert, roles: ['system', 'admin', 'noc'] },
      { key: 'powerdns-rpz', label: 'PowerDNS + RPZ Manager', icon: Globe, roles: ['system', 'admin', 'noc'] },
      { key: 'libreqos-qoe', label: 'LibreQoS & Bufferbloat QoE', icon: Activity, roles: ['system', 'admin', 'noc'] },
      { key: 'radius-coa-manager', label: 'RADIUS CoA & Walled-Garden', icon: Zap, roles: ['system', 'admin', 'noc'] },
      { key: 'capacity-forecaster', label: 'Predictive Capacity Forecaster', icon: TrendingUp, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'pop-power-predictive', label: 'POP Power & Predictive dBm', icon: BatteryCharging, roles: ['system', 'admin', 'noc', 'engineer'], requiredPermission: 'view_olt_dbm' },
    ],
  },
  {
    id: 'marketing-crm',
    title: 'POP MARKETING & SALES',
    items: [
      { key: 'onboarding-order', label: 'New Connection Order', icon: ClipboardPlus, roles: ['system', 'admin', 'marketing'] },
      { key: 'corporate-quotation', label: 'Corporate Quotation PDF', icon: FileText, roles: ['system', 'admin', 'marketing'] },
      { key: 'marketing-routes', label: 'GPS Check-In & Routes', icon: Route, roles: ['system', 'admin', 'marketing'] },
      { key: 'marketing-leads', label: 'Leads & CSV Upload', icon: Phone, roles: ['system', 'admin', 'marketing'] },
      { key: 'marketing-sms', label: 'Month-End Bulk SMS', icon: Send, roles: ['system', 'admin', 'marketing'], requiredPermission: 'mkt_send_bulk_sms' },
      { key: 'marketing-analytics', label: 'Funnel & Leaderboard', icon: TrendingUp, roles: ['system', 'admin', 'marketing'] },
    ],
  },
  {
    id: 'sdt',
    title: 'SDT / ZONE & MAC',
    items: [
      { key: 'reseller-list', label: 'MAC Resellers & Wallets', icon: Wallet, roles: ['system', 'admin', 'reseller'] },
      { key: 'reseller-payments', label: 'Customer Payments (Zone)', icon: CreditCard, roles: ['system', 'admin', 'reseller'] },
    ],
  },
  {
    id: 'home',
    title: 'HOME / SOHO',
    items: [
      { key: 'add-customer', label: 'Add Customer', icon: UserPlus, roles: ['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller'], requiredPermission: 'create_customer' },
      { key: 'list-customers', label: 'List Customers', icon: Users, roles: ['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller'] },
      { key: 'search-customer', label: 'Search Customer', icon: Search, roles: ['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller'] },
      { key: 'customer-payments', label: 'Customer Payments', icon: Receipt, roles: ['system', 'admin', 'noc', 'callcenter'], requiredPermission: 'view_billing' },
      { key: 'packages', label: 'Packages', icon: Package, roles: ['system', 'admin'] },
      { key: 'pop', label: 'POP', icon: Server, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'box', label: 'Box', icon: Box, roles: ['system', 'admin', 'noc', 'engineer'], requiredPermission: 'edit_splitter_map' },
      { key: 'sq-location', label: 'SQ Location', icon: MapPin, roles: ['system', 'admin', 'noc', 'engineer'], requiredPermission: 'edit_splitter_map' },
      { key: 'session-log', label: 'Session Log', icon: Activity, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'billing-cycle', label: 'Billing Cycle', icon: RefreshCw, roles: ['system', 'admin'] },
      { key: 'due-report', label: 'Due Report', icon: CreditCard, roles: ['system', 'admin', 'noc', 'callcenter', 'reseller'], requiredPermission: 'view_billing' },
      { key: 'reconnect-report', label: 'Reconnect Report', icon: UserCheck, roles: ['system', 'admin', 'noc'] },
      { key: 'cust-summ', label: 'Cust Summ', icon: BarChart3, roles: ['system', 'admin'] },
      { key: 'disconnect-analysis', label: 'Disconnect Analysis', icon: PowerOff, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'new-customer-list', label: 'New Customer List', icon: ListChecks, roles: ['system', 'admin'] },
      { key: 'new-customer-count', label: 'New Customer Count', icon: PlusCircle, roles: ['system', 'admin'] },
      { key: 'inactive-customer-count', label: 'Inactive Customer Count', icon: UserMinus, roles: ['system', 'admin'] },
      { key: 'pop-inactive', label: 'POP Inactive', icon: Server, roles: ['system', 'admin'] },
      { key: 'inventory', label: 'Fiber & Hardware Stock', icon: HardDrive, roles: ['system', 'admin', 'engineer'] },
    ],
  },
  {
    id: 'tickets',
    title: 'TICKETS',
    items: [
      { key: 'sla-escalation', label: 'SLA Auto-Escalation Matrix', icon: AlertOctagon, roles: ['system', 'admin', 'noc'] },
      { key: 'tickets-all', label: 'List All Tickets', icon: Ticket, roles: ['system', 'admin', 'noc', 'callcenter'], requiredPermission: 'manage_tickets' },
      { key: 'tickets-my', label: 'List MY Ticket', icon: CheckSquare, roles: ['system', 'admin', 'noc', 'engineer', 'callcenter'], requiredPermission: 'manage_tickets' },
      { key: 'ticket-create', label: 'Create Ticket', icon: PlusCircle, roles: ['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller', 'client'], requiredPermission: 'manage_tickets' },
      { key: 'ticket-summary', label: 'Ticket Summary', icon: BarChart3, roles: ['system', 'admin', 'noc', 'engineer', 'callcenter'], requiredPermission: 'manage_tickets' },
      { key: 'ticket-topics', label: 'Ticket Topics', icon: Tags, roles: ['system', 'admin'] },
      { key: 'sales-query', label: 'Sales Query', icon: UserPlus, roles: ['system', 'admin'] },
    ],
  },
  {
    id: 'sms',
    title: 'SMS',
    items: [
      { key: 'sms-send', label: 'Send SMS', icon: Send, roles: ['system', 'admin', 'reseller'] },
      { key: 'sms-report', label: 'SMS Report', icon: MessageSquare, roles: ['system', 'admin', 'reseller'] },
    ],
  },
  {
    id: 'users',
    title: 'USERS & RBAC',
    items: [
      { key: 'staff-roles', label: 'Staff & RBAC Manager', icon: ShieldCheck, roles: ['system', 'admin', 'marketing'], leaderOnlyForMarketing: true },
      { key: 'recruitment-hub', label: 'Recruitment & Interview Results', icon: GraduationCap, roles: ['system', 'admin'] },
      { key: 'audit-logs', label: 'User Activity & Audit Log', icon: Activity, roles: ['system', 'admin'] },
      { key: 'todo-list', label: 'To DO List', icon: ListChecks, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'schedule-actions', label: 'Schedule Actions', icon: CalendarClock, roles: ['system', 'admin'] },
    ],
  },
  {
    id: 'reports',
    title: 'REPORTS & FINANCE ERP',
    items: [
      { key: 'staff-erp', label: 'Staff ERP & CBAS Approvals', icon: Briefcase, roles: ['system', 'admin', 'noc', 'engineer', 'callcenter', 'marketing'] },
      { key: 'revenue-omnichannel', label: 'SSLCommerz, OTT, Hotspot & WA', icon: CreditCard, roles: ['system', 'admin', 'noc', 'reseller', 'callcenter'] },
      { key: 'finance-erp', label: 'ISP Finance ERP & Mushak 6.3', icon: Calculator, roles: ['system', 'admin'] },
      { key: 'payment-search', label: 'Payment Search', icon: FileSearch, roles: ['system', 'admin', 'callcenter', 'reseller'], requiredPermission: 'view_billing' },
    ],
  },
  {
    id: 'client-portal',
    title: 'SELFCARE PORTAL',
    items: [
      { key: 'client-overview', label: 'My Connection & Pay', icon: LayoutDashboard, roles: ['client'] },
      { key: 'client-growth', label: 'Fix Line, Referral & Turbo', icon: Zap, roles: ['client'] },
      { key: 'client-media', label: 'Movie & FTP Server', icon: Film, roles: ['client'] },
      { key: 'client-speedtest', label: 'Speed Check & Optical dBm', icon: Activity, roles: ['client'] },
      { key: 'network-status', label: 'Live POP Status & Notices', icon: Globe, roles: ['client'] },
      { key: 'client-invoices', label: 'Invoices & Ledger', icon: Receipt, roles: ['client'] },
    ],
  },
  {
    id: 'settings',
    title: 'SETTINGS',
    items: [
      { key: 'portal-secrets', label: 'Portal Secrets & Gateway Keys', icon: KeyRound, roles: ['system', 'admin', 'noc'] },
      { key: 'hardware-settings', label: 'Server & Hardware Integration', icon: Settings, roles: ['system', 'admin'] },
      { key: 'media-server-admin', label: 'Movie & FTP Media Server', icon: Film, roles: ['system', 'admin'] },
      { key: 'alert-bot', label: 'Telegram / WhatsApp Alerts', icon: MessageSquare, roles: ['system', 'admin'] },
      { key: 'backup-restore', label: '1-Click Backup & Restore', icon: DatabaseBackup, roles: ['system'] },
      { key: 'change-pass', label: 'Change Pass', icon: KeyRound, roles: ['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller', 'marketing', 'client'] },
      { key: 'authenticator-app', label: 'Authenticator App', icon: QrCode, roles: ['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller'] },
      { key: 'rustdesk-bdix', label: 'Download RustDesk (BDIX)', icon: Download, roles: ['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller', 'marketing', 'client'] },
    ],
  },
];

interface EnterpriseSidebarProps {
  activeRole: PortalRole;
  activeNav: EnterpriseNavKey;
  onSelectNav: (key: EnterpriseNavKey) => void;
  companyName: string;
  brandLogoUrl?: string;
  brandMonogram?: string;
  brandColor?: string;
  brandDomain?: string;
  actorName: string;
  employeeCode?: string;
  marketingLevel?: 'officer' | 'leader';
  permissions?: StaffPermission[];
  mobileOpen: boolean;
  onCloseMobile: () => void;
  openTicketsCount?: number;
  dueCount?: number;
  pendingInstallsCount?: number;
}

export const EnterpriseSidebar: React.FC<EnterpriseSidebarProps> = ({
  activeRole,
  activeNav,
  onSelectNav,
  companyName,
  brandLogoUrl,
  brandMonogram,
  brandColor = '#06b6d4',
  brandDomain,
  actorName,
  employeeCode,
  marketingLevel,
  permissions,
  mobileOpen,
  onCloseMobile,
  openTicketsCount = 0,
  dueCount = 0,
  pendingInstallsCount = 0,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  const shouldEnforcePerms =
    Array.isArray(permissions) &&
    (activeRole === 'noc' ||
      activeRole === 'engineer' ||
      activeRole === 'callcenter' ||
      (activeRole === 'marketing' && marketingLevel !== 'leader'));

  const resolveItemLabel = (item: NavItem): string => {
    if (item.key === 'staff-roles') {
      if (activeRole === 'system' || activeRole === 'admin') return 'User Management (8 Roles)';
      if (activeRole === 'marketing') return 'Marketing Team Manager';
    }
    return item.label;
  };

  const visibleGroups = ENTERPRISE_NAV_GROUPS.map((grp) => ({
    ...grp,
    items: grp.items.filter((item) => {
      if (!item.roles.includes(activeRole)) return false;
      if (item.leaderOnlyForMarketing && activeRole === 'marketing' && marketingLevel !== 'leader') {
        return false;
      }
      if (shouldEnforcePerms && item.requiredPermission && !permissions!.includes(item.requiredPermission)) {
        return false;
      }
      return true;
    }),
  })).filter((grp) => grp.items.length > 0);

  const monogram =
    brandMonogram ||
    companyName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() ||
    'IS';

  const roleCaption =
    activeRole === 'system'
      ? 'Head of Operations'
      : activeRole === 'admin'
        ? 'System Engineer'
        : activeRole === 'noc'
          ? 'NOC Operator Desk'
          : activeRole === 'engineer'
            ? 'POP / Field Engineer'
            : activeRole === 'callcenter'
              ? 'Call Center Desk'
              : activeRole === 'reseller'
                ? 'Zone Reseller'
                : activeRole === 'marketing'
                  ? marketingLevel === 'leader'
                    ? 'Marketing Team Leader'
                    : 'Field Marketing Exec'
                  : 'Client Selfcare';

  const content = (
    <div className="glass-neu-sidebar flex h-full flex-col">
      {/* Brand header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-700/40 px-3.5 py-3.5">
        {!collapsed && (
          <div className="flex min-w-0 items-center gap-2.5">
            {brandLogoUrl ? (
              <img
                src={brandLogoUrl}
                alt={companyName}
                className="glass-neu-emblem h-8 w-8 shrink-0 rounded-xl border border-slate-600/60 object-cover"
              />
            ) : (
              <div
                className="glass-neu-emblem flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold text-white"
                style={{ backgroundColor: brandColor }}
              >
                {monogram}
              </div>
            )}
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold tracking-tight text-slate-100">
                {companyName}
              </div>
              <div
                className="truncate font-mono text-[10px] uppercase tracking-wider"
                style={{ color: brandColor }}
              >
                {roleCaption}
              </div>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="glass-neu-btn hidden rounded-xl p-1.5 text-slate-300 hover:text-cyan-200 lg:inline-flex"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="glass-neu-btn rounded-xl p-1.5 text-slate-300 hover:text-cyan-200 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Navigation */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
        {visibleGroups.map((group) => (
          <div key={group.id}>
            {!collapsed && (
              <div className="mb-1.5 px-2.5 text-[10px] font-bold tracking-widest text-slate-400/80">
                {group.title}
              </div>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.key;
                const displayLabel = resolveItemLabel(item);
                const dynamicCount =
                  item.key === 'tickets-all' || item.key === 'tickets-my' || item.key === 'sla-escalation'
                    ? openTicketsCount
                    : item.key === 'due-report'
                      ? dueCount
                      : item.key === 'pending-installs'
                        ? pendingInstallsCount
                        : 0;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      onSelectNav(item.key);
                      onCloseMobile();
                    }}
                    title={collapsed ? displayLabel : undefined}
                    style={
                      isActive
                        ? {
                            borderColor: `${brandColor}66`,
                            color: brandColor,
                          }
                        : undefined
                    }
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-all duration-150 ${
                      isActive
                        ? 'glass-neu-key-active font-semibold'
                        : 'border border-transparent text-slate-400 hover:border-slate-700/50 hover:bg-slate-800/45 hover:text-slate-100'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${isActive ? 'text-current' : 'text-slate-500'}`}
                      />
                      {!collapsed && <span className="truncate">{displayLabel}</span>}
                    </span>
                    {!collapsed && dynamicCount > 0 && (
                      <span className="font-mono text-[10px] font-bold text-amber-400 tabular-nums">
                        {dynamicCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Identity Footer */}
      {!collapsed && (
        <div className="border-t border-slate-700/40 px-3.5 py-3 text-[11px] text-slate-400">
          <div className="glass-neu-dock flex items-center gap-1.5 rounded-xl px-2.5 py-2">
            {employeeCode && (
              <span className="font-mono text-[10px] font-bold text-cyan-300">
                {employeeCode}
              </span>
            )}
            {employeeCode && <span className="text-slate-600">·</span>}
            <span className="truncate font-semibold text-slate-200">{actorName}</span>
          </div>
          <div className="mt-1.5 truncate px-1 font-mono text-[10px] text-slate-500">
            {brandDomain || '4GB-8GB Self-Hosted Node'}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`no-print hidden shrink-0 lg:block transition-all duration-200 ${
          collapsed ? 'w-[64px]' : 'w-[250px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{content}</div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[264px] max-w-[85vw]">{content}</aside>
        </div>
      )}
    </>
  );
};
