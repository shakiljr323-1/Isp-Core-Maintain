import React, { useEffect, useMemo, useState } from 'react';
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
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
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
  PhoneForwarded,
  Pin,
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
  Tv,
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
import { useLanguage } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext';
import {
  PortalRole,
  RoleFeatureOverride,
  StaffPermission,
  StaffTier,
  TenantAddonModuleKey,
} from '../types';

export type EnterpriseNavKey =
  | 'dashboard'
  | 'multi-pop-hub'
  | 'free-advanced-suite'
  | 'growth-ops-suite'
  | 'carrier-noc-suite'
  | 'optical-toolkit'
  | 'link-budget-calc'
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
  | 'accounts-portal'
  | 'my-requisitions'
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
  | 'client-livetv'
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
  | 'iptsp-manager'
  | 'pop-zone-matrix'
  | 'subscriber-directory'
  | 'fttx-suite'
  | 'dark-fiber'
  | 'colocation'
  | 'wholesale-bandwidth'
  | 'capacity-pool'
  | 'corporate-dia'
  | 'ip-compliance'
  | 'bandwidth-shaper'
  | 'sla-contracts'
  | 'bgp-peering'
  | 'field-dispatch'
  | 'executive-analytics'
  | 'mikrotik-backups'
  | 'national-commercial-suite'
  | 'corporate-b2b-portal'
  | 'mac-corporate-hub'
  | 'collector-desk'
  | 'cpe-warranty'
  | 'submarine-cable'
  | 'iig-cms';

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
      { key: 'mac-corporate-hub', label: 'MAC & Corporate Division Hub', icon: Briefcase, roles: ['system', 'admin', 'noc', 'engineer', 'marketing'] },
      { key: 'national-commercial-suite', label: 'National ISP Commercial Suite', icon: Sparkles, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'corporate-b2b-portal', label: 'B2B Corporate MRTG & SLA', icon: Building2, roles: ['system', 'admin', 'noc'] },
      { key: 'pop-zone-matrix', label: 'POP & Zone Summary Matrix', icon: Layers, roles: ['system', 'admin', 'noc'] },
      { key: 'subscriber-directory', label: 'Subscriber & Client Directory', icon: Users, roles: ['system', 'admin', 'noc'] },
      { key: 'express-migration', label: 'Express ISP Migration Wizard', icon: GitCompare, roles: ['system', 'admin'] },
      { key: 'multi-pop-hub', label: 'National Multi-POP Hub', icon: Globe, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'free-advanced-suite', label: 'Free Pro NOC & Toolkit', icon: Sparkles, roles: ['system', 'admin', 'noc', 'engineer', 'callcenter', 'marketing'] },
      { key: 'growth-ops-suite', label: 'Smart Ops & Feature Switches', icon: Sliders, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'carrier-noc-suite', label: 'Carrier DDoS, IPAM & Energy', icon: ShieldAlert, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'telco-advanced-suite', label: 'Telco BTRC, OTDR, RPKI & RMA', icon: ShieldCheck, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'optical-toolkit', label: 'Field Optical Calculator', icon: Calculator, roles: ['engineer', 'noc', 'system', 'admin'] },
      { key: 'link-budget-calc', label: 'Link Budget Calculator', icon: Calculator, roles: ['engineer', 'noc', 'system', 'admin'] },
      { key: 'isp-academy', label: 'ISP Academy & Lab Hub', icon: BookOpen, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'network-status', label: 'Live POP Status & Notices', icon: Activity, roles: ['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller', 'marketing'] },
      { key: 'pending-installs', label: 'Pending Marketing Installs', icon: Wrench, roles: ['engineer', 'noc', 'system', 'admin'] },
      { key: 'callcenter-desk', label: 'Call Center Desk', icon: Headphones, roles: ['callcenter'] },
      { key: 'sip-callcenter-ai', label: 'SIP Bengali AI & WA Dispatch', icon: PhoneCall, roles: ['system', 'admin', 'callcenter'] },
      { key: 'iptsp-manager', label: 'IPTSP / 096xx IP Call Manager', icon: PhoneForwarded, roles: ['system', 'admin', 'noc', 'callcenter'], badge: 'NEW' },
      { key: 'office-cctv', label: 'Office Live CCTV & Archive', icon: Video, roles: ['system', 'admin'] },
      { key: 'topology', label: '3D Network & Fiber Map', icon: Network, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'optical', label: 'OLT & ONU Optical Monitor', icon: Radio, roles: ['system', 'admin', 'noc', 'engineer'], requiredPermission: 'view_olt_dbm' },
      { key: 'onu-discovery', label: 'Auto ONU ZTP (Reseller / MAC)', icon: Cpu, roles: ['reseller'] },
      { key: 'login-msg', label: 'Login Msg', icon: Bell, roles: ['system'] },
      { key: 'company-presentation', label: 'Company Services & Pitch Deck', icon: Presentation, roles: ['system'] },
      { key: 'online-users', label: 'Online Users (All)', icon: Wifi, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'users-interface', label: 'Users by Interface', icon: Router, roles: ['system', 'admin', 'noc'] },
      { key: 'mikrotik-router-pool', label: 'MikroTik Router Pool', icon: Router, roles: ['system', 'admin', 'noc'] },
      { key: 'mikrotik-backups', label: 'MikroTik AES-256 Backups', icon: DatabaseBackup, roles: ['system', 'admin', 'noc'] },
      { key: 'bandwidth-shaper', label: 'Smart Bandwidth & Cache Shaper', icon: Sliders, roles: ['system', 'admin', 'noc'] },
      { key: 'bgp-peering', label: 'BGP Looking Glass & Failover', icon: Network, roles: ['system', 'admin', 'noc'] },
      { key: 'core-bng-zones', label: 'Core BNG & Zone Mapping', icon: Layers, roles: ['system', 'admin', 'noc'] },
      { key: 'media-server-admin', label: 'FTP Movie & Live TV Server', icon: Film, roles: ['noc', 'system', 'admin'] },
    ],
  },
  {
    id: 'fttx-services',
    title: 'FTTx SERVICES',
    items: [
      { key: 'fttx-suite', label: 'FTTx Planning & Field Suite', icon: Cable, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'dark-fiber', label: 'Dark Fiber & Core Leasing', icon: Cable, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'colocation', label: 'PoP Colocation & 42U Racks', icon: Server, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'wholesale-bandwidth', label: 'Wholesale & Sub-ISP Bandwidth', icon: Share2, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'capacity-pool', label: 'Upstream IIG & Cache Pool', icon: HardDrive, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'corporate-dia', label: 'Corporate DIA & Feasibility', icon: Building2, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'ip-compliance', label: 'IP Allocation & BTRC Vault', icon: ShieldCheck, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'sla-contracts', label: 'SLA, Contracts & Renewals', icon: CalendarClock, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'field-dispatch', label: 'Fiber Cut Dispatch & Job Sheet', icon: Wrench, roles: ['system', 'admin', 'noc', 'engineer'] },
    ],
  },
  {
    id: 'nisp-core',
    title: 'NISP CORE & CARRIER',
    items: [
      { key: 'submarine-cable', label: 'Submarine Cable & MNC (Extra)', icon: Globe, roles: ['system', 'admin', 'noc'], badge: 'EXTRA' },
      { key: 'iig-cms', label: 'IIG Packages, PoPs & Quotes', icon: Layers, roles: ['system', 'admin', 'noc'] },
      { key: 'national-backbone', label: 'National Backbone & NTTN', icon: Network, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'dark-fiber-lease', label: 'Dark Fiber Leases (NISP)', icon: Cable, roles: ['system', 'admin', 'noc'] },
      { key: 'corporate-tunnels', label: 'Corporate Data Tunnels (L2/MPLS)', icon: Building2, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'wholesale-isp', label: 'Wholesale Partners (NISP)', icon: Share2, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'btrc-ipdr', label: 'BTRC IPDR & Carrier Audit', icon: ShieldCheck, roles: ['system', 'admin', 'noc'] },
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
      { key: 'customer-payments', label: 'Customer Payments', icon: Receipt, roles: ['system', 'admin', 'accounts', 'noc', 'callcenter'], requiredPermission: 'view_billing' },
      { key: 'packages', label: 'Packages', icon: Package, roles: ['system', 'admin'] },
      { key: 'pop', label: 'POP', icon: Server, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'box', label: 'Box', icon: Box, roles: ['system', 'admin', 'noc', 'engineer'], requiredPermission: 'edit_splitter_map' },
      { key: 'sq-location', label: 'SQ Location', icon: MapPin, roles: ['system', 'admin', 'noc', 'engineer'], requiredPermission: 'edit_splitter_map' },
      { key: 'session-log', label: 'Session Log', icon: Activity, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'billing-cycle', label: 'Billing Cycle', icon: RefreshCw, roles: ['system', 'admin', 'accounts'] },
      { key: 'due-report', label: 'Due Report', icon: CreditCard, roles: ['system', 'admin', 'accounts', 'noc', 'callcenter', 'reseller'], requiredPermission: 'view_billing' },
      { key: 'reconnect-report', label: 'Reconnect Report', icon: UserCheck, roles: ['system', 'admin', 'noc'] },
      { key: 'cust-summ', label: 'Cust Summ', icon: BarChart3, roles: ['system', 'admin'] },
      { key: 'disconnect-analysis', label: 'Disconnect Analysis', icon: PowerOff, roles: ['system', 'admin', 'noc', 'engineer'] },
      { key: 'new-customer-list', label: 'New Customer List', icon: ListChecks, roles: ['system', 'admin'] },
      { key: 'new-customer-count', label: 'New Customer Count', icon: PlusCircle, roles: ['system', 'admin'] },
      { key: 'inactive-customer-count', label: 'Inactive Customer Count', icon: UserMinus, roles: ['system', 'admin'] },
      { key: 'pop-inactive', label: 'POP Inactive', icon: Server, roles: ['system', 'admin'] },
      { key: 'inventory', label: 'Fiber & Hardware Stock', icon: HardDrive, roles: ['system', 'admin', 'engineer'] },
      { key: 'cpe-warranty', label: 'CPE QR & Hardware Warranty', icon: QrCode, roles: ['system', 'admin', 'engineer', 'noc'] },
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
      { key: 'my-requisitions', label: 'My Requisitions & Approvals', icon: ClipboardCheck, roles: ['system', 'admin', 'accounts', 'noc', 'engineer', 'callcenter', 'marketing', 'reseller'] },
      { key: 'staff-erp', label: 'Staff ERP & CBAS Approvals', icon: Briefcase, roles: ['system', 'admin', 'accounts', 'noc', 'engineer', 'callcenter', 'marketing', 'reseller'] },
      { key: 'revenue-omnichannel', label: 'SSLCommerz, OTT, Hotspot & WA', icon: CreditCard, roles: ['system', 'admin', 'accounts', 'noc', 'reseller', 'callcenter'] },
      { key: 'accounts-portal', label: 'Account Team Portal', icon: Calculator, roles: ['system', 'accounts'] },
      { key: 'finance-erp', label: 'ISP Finance ERP & Mushak 6.3', icon: Calculator, roles: ['system', 'admin', 'accounts'] },
      { key: 'executive-analytics', label: 'Executive P&L & Margin CFO', icon: TrendingUp, roles: ['system', 'admin', 'accounts'] },
      { key: 'collector-desk', label: 'Zone Cash Collector & Handover', icon: Wallet, roles: ['system', 'admin', 'engineer', 'reseller'] },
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
      { key: 'client-livetv', label: 'Live TV (BDIX IPTV)', icon: Tv, roles: ['client'] },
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
      { key: 'alert-bot', label: 'Telegram / WhatsApp Alerts', icon: MessageSquare, roles: ['system', 'admin'] },
      { key: 'backup-restore', label: 'Full System DB Backup & Restore', icon: DatabaseBackup, roles: ['system'] },
      { key: 'change-pass', label: 'Change Pass', icon: KeyRound, roles: ['system', 'admin', 'accounts', 'noc', 'engineer', 'callcenter', 'reseller', 'marketing', 'client'] },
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
  staffTier?: StaffTier;
  marketingLevel?: 'officer' | 'leader';
  permissions?: StaffPermission[];
  roleFeatureOverride?: RoleFeatureOverride;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  openTicketsCount?: number;
  dueCount?: number;
  pendingInstallsCount?: number;
  pinnedKeys?: EnterpriseNavKey[];
  onTogglePin?: (key: EnterpriseNavKey) => void;
  onOpenCommandPalette?: () => void;
  licensedModules?: Partial<Record<TenantAddonModuleKey, boolean>>;
}

const NAV_ADDON_MODULE_MAP: Partial<Record<EnterpriseNavKey, TenantAddonModuleKey>> = {
  'firewall-ddos-manager': 'ddosShield',
  'nat-log-server': 'ipamCgnat',
  'ip-compliance': 'ipamCgnat',
  'media-server-admin': 'iptvVoip',
  'client-livetv': 'iptvVoip',
  'iptsp-manager': 'iptvVoip',
  'sip-callcenter-ai': 'iptvVoip',
  'pop-power-predictive': 'popEnergy',
  'isp-academy': 'ispAcademy',
  'recruitment-hub': 'recruitmentPortal',
  'client-growth': 'clientTurboBoost',
  'finance-erp': 'mushakFinanceErp',
};

const DEFAULT_EXPANDED_GROUP_IDS = new Set([
  'top',
  'fttx-services',
  'home',
  'tickets',
  'reports',
  'client-portal',
  'sdt',
  'marketing-crm',
]);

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
  staffTier,
  marketingLevel,
  permissions,
  roleFeatureOverride,
  mobileOpen,
  onCloseMobile,
  openTicketsCount = 0,
  dueCount = 0,
  pendingInstallsCount = 0,
  pinnedKeys = [],
  onTogglePin,
  onOpenCommandPalette,
  licensedModules,
}) => {
  const { t } = useLanguage();
  const { theme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [navSearch, setNavSearch] = useState('');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const grp of ENTERPRISE_NAV_GROUPS) {
      init[grp.id] = DEFAULT_EXPANDED_GROUP_IDS.has(grp.id);
    }
    return init;
  });

  const shouldEnforcePerms =
    Array.isArray(permissions) &&
    (activeRole === 'noc' ||
      activeRole === 'engineer' ||
      activeRole === 'callcenter' ||
      (activeRole === 'marketing' && marketingLevel !== 'leader'));

  const SPECIALIZED_TIER_ALLOWLIST: Partial<Record<StaffTier, Set<EnterpriseNavKey>>> = {
    'bill-collector': new Set<EnterpriseNavKey>([
      'collector-desk',
      'my-requisitions',
      'due-report',
      'customer-payments',
      'search-customer',
      'network-status',
      'change-pass',
    ]),
    'accounts-officer': new Set<EnterpriseNavKey>([
      'accounts-portal',
      'my-requisitions',
      'finance-erp',
      'revenue-omnichannel',
      'billing-cycle',
      'due-report',
      'customer-payments',
      'payment-search',
      'reseller-payments',
      'executive-analytics',
      'collector-desk',
      'change-pass',
    ]),
    'store-keeper': new Set<EnterpriseNavKey>([
      'inventory',
      'my-requisitions',
      'cpe-warranty',
      'box',
      'pending-installs',
      'network-status',
      'change-pass',
    ]),
    'media-operator': new Set<EnterpriseNavKey>([
      'media-server-admin',
      'my-requisitions',
      'client-media',
      'client-livetv',
      'network-status',
      'tickets-my',
      'change-pass',
    ]),
    'compliance-auditor': new Set<EnterpriseNavKey>([
      'btrc-ipdr',
      'my-requisitions',
      'nat-log-server',
      'ip-compliance',
      'audit-logs',
      'sla-contracts',
      'executive-analytics',
      'network-status',
      'change-pass',
    ]),
    'hr-payroll-admin': new Set<EnterpriseNavKey>([
      'staff-erp',
      'my-requisitions',
      'recruitment-hub',
      'staff-roles',
      'audit-logs',
      'todo-list',
      'change-pass',
    ]),
  };

  const tierAllowlist = staffTier ? SPECIALIZED_TIER_ALLOWLIST[staffTier] : undefined;

  const resolveItemLabel = (item: NavItem): string => {
    if (item.key === 'staff-roles') {
      if (activeRole === 'system' || activeRole === 'admin') {
        return t('nav.item.staff-roles.system', 'User Management (18 Roles)');
      }
      if (activeRole === 'marketing') {
        return t('nav.item.staff-roles.marketing', 'Marketing Team Manager');
      }
    }
    return t(`nav.item.${item.key}`, item.label);
  };

  const resolveGroupTitle = (group: NavGroup): string =>
    t(`nav.group.${group.id}`, group.title);

  const addedNavSet = useMemo(
    () => new Set(roleFeatureOverride?.addedNavKeys || []),
    [roleFeatureOverride?.addedNavKeys]
  );
  const removedNavSet = useMemo(
    () => new Set(roleFeatureOverride?.removedNavKeys || []),
    [roleFeatureOverride?.removedNavKeys]
  );

  const permittedGroups = useMemo(
    () =>
      ENTERPRISE_NAV_GROUPS.map((grp) => ({
        ...grp,
        items: grp.items.filter((item) => {
          // Enforce Master Owner vendor-level add-on module lock before role/tier grants
          const addonKey = NAV_ADDON_MODULE_MAP[item.key];
          if (addonKey && licensedModules && licensedModules[addonKey] === false) {
            return false;
          }
          // Never allow Head to lock itself out of core dashboard or RBAC manager
          const isProtectedForHead =
            activeRole === 'system' && (item.key === 'dashboard' || item.key === 'staff-roles');
          if (!isProtectedForHead && removedNavSet.has(item.key)) {
            return false;
          }
          // Head-granted features override default role lists and specialized tier allowlists
          if (addedNavSet.has(item.key)) {
            return true;
          }
          if (tierAllowlist) {
            return tierAllowlist.has(item.key);
          }
          if (!item.roles.includes(activeRole)) return false;
          if (item.leaderOnlyForMarketing && activeRole === 'marketing' && marketingLevel !== 'leader') {
            return false;
          }
          if (shouldEnforcePerms && item.requiredPermission && !permissions!.includes(item.requiredPermission)) {
            return false;
          }
          return true;
        }),
      })).filter((grp) => grp.items.length > 0),
    [activeRole, addedNavSet, licensedModules, marketingLevel, permissions, removedNavSet, shouldEnforcePerms, tierAllowlist]
  );

  // Always auto-expand whichever group contains the currently active nav item
  useEffect(() => {
    const ownerGroup = permittedGroups.find((g) => g.items.some((i) => i.key === activeNav));
    if (ownerGroup) {
      setExpandedGroups((prev) => (prev[ownerGroup.id] ? prev : { ...prev, [ownerGroup.id]: true }));
    }
  }, [activeNav, permittedGroups]);

  const query = navSearch.trim().toLowerCase();
  const visibleGroups = useMemo(() => {
    if (!query) return permittedGroups;
    const tokens = query.split(/\s+/).filter(Boolean);
    return permittedGroups
      .map((grp) => ({
        ...grp,
        items: grp.items.filter((item) => {
          const translatedLabel = resolveItemLabel(item);
          const translatedGroup = resolveGroupTitle(grp);
          const hay = `${item.label} ${translatedLabel} ${grp.title} ${translatedGroup} ${item.key}`.toLowerCase();
          return tokens.every((tok) => hay.includes(tok));
        }),
      }))
      .filter((grp) => grp.items.length > 0);
  }, [permittedGroups, query, t, activeRole]);

  const pinnedItems = useMemo(() => {
    if (pinnedKeys.length === 0) return [];
    const byKey = new Map<EnterpriseNavKey, NavItem>();
    for (const grp of permittedGroups) {
      for (const item of grp.items) {
        if (!byKey.has(item.key)) byKey.set(item.key, item);
      }
    }
    return pinnedKeys.map((k) => byKey.get(k)).filter((x): x is NavItem => Boolean(x));
  }, [pinnedKeys, permittedGroups]);

  const pinnedSet = useMemo(() => new Set(pinnedKeys), [pinnedKeys]);

  const toggleGroup = (id: string) => {
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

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
    staffTier === 'bill-collector'
      ? t('sidebar.role.bill-collector', 'Field Bill Collector')
      : staffTier === 'accounts-officer'
        ? t('sidebar.role.accounts-officer', 'Accounts & Billing Officer')
        : staffTier === 'store-keeper'
          ? t('sidebar.role.store-keeper', 'Store & Inventory Keeper')
          : staffTier === 'media-operator'
            ? t('sidebar.role.media-operator', 'Media & IPTV Operator')
            : staffTier === 'compliance-auditor'
              ? t('sidebar.role.compliance-auditor', 'BTRC & Security Auditor')
              : staffTier === 'hr-payroll-admin'
                ? t('sidebar.role.hr-payroll-admin', 'HR & Attendance Admin')
                : activeRole === 'system'
                  ? t('sidebar.role.system', 'Head of Operations')
                  : activeRole === 'admin'
                    ? t('sidebar.role.admin', 'System Engineer')
                    : activeRole === 'accounts'
                      ? t('sidebar.role.accounts', 'Account Team Portal')
                      : activeRole === 'noc'
                        ? t('sidebar.role.noc', 'NOC Operator Desk')
                        : activeRole === 'engineer'
                          ? t('sidebar.role.engineer', 'POP / Field Engineer')
                          : activeRole === 'callcenter'
                            ? t('sidebar.role.callcenter', 'Call Center Desk')
                            : activeRole === 'reseller'
                              ? t('sidebar.role.reseller', 'Zone Reseller')
                              : activeRole === 'marketing'
                                ? marketingLevel === 'leader'
                                  ? t('sidebar.role.marketingLeader', 'Marketing Team Leader')
                                  : t('sidebar.role.marketingOfficer', 'Field Marketing Exec')
                                : t('sidebar.role.client', 'Client Selfcare');

  const renderNavItemButton = (item: NavItem, keyPrefix: string) => {
    const Icon = item.icon;
    const isActive = activeNav === item.key;
    const displayLabel = resolveItemLabel(item);
    const isPinned = pinnedSet.has(item.key);
    const dynamicCount =
      item.key === 'tickets-all' || item.key === 'tickets-my' || item.key === 'sla-escalation'
        ? openTicketsCount
        : item.key === 'due-report'
          ? dueCount
          : item.key === 'pending-installs'
            ? pendingInstallsCount
            : 0;

    return (
      <div
        key={`${keyPrefix}-${item.key}`}
        className="group relative flex items-center"
      >
        <button
          type="button"
          onClick={() => {
            onSelectNav(item.key);
            onCloseMobile();
          }}
          title={collapsed ? displayLabel : undefined}
          style={
            isActive && theme === 'dark'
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
          } ${!collapsed && onTogglePin ? 'pr-7' : ''}`}
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <Icon
              className={`h-4 w-4 shrink-0 ${isActive ? 'text-current' : 'text-slate-500'}`}
            />
            {!collapsed && <span className="truncate">{displayLabel}</span>}
          </span>
          {!collapsed && dynamicCount > 0 ? (
            <span className="font-mono text-[10px] font-bold text-amber-400 tabular-nums">
              {dynamicCount}
            </span>
          ) : !collapsed && addedNavSet.has(item.key) ? (
            <span
              title="Extra feature enabled by Head"
              className="rounded bg-emerald-500/20 px-1 py-0.5 font-mono text-[9px] font-bold text-emerald-300"
            >
              +
            </span>
          ) : null}
        </button>
        {!collapsed && onTogglePin && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePin(item.key);
            }}
            title={isPinned ? t('sidebar.unpin', 'Unpin shortcut') : t('sidebar.pin', 'Pin to top')}
            aria-label={isPinned ? `${t('sidebar.unpin', 'Unpin')} ${displayLabel}` : `${t('sidebar.pin', 'Pin')} ${displayLabel}`}
            className={`absolute right-1.5 rounded p-1 transition-opacity ${
              isPinned
                ? 'text-amber-400 opacity-85 hover:opacity-100'
                : 'text-slate-500 opacity-0 hover:text-slate-200 group-hover:opacity-100 focus:opacity-100'
            }`}
          >
            <Pin className="h-3 w-3" />
          </button>
        )}
      </div>
    );
  };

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
          title={collapsed ? t('sidebar.expand', 'Expand sidebar') : t('sidebar.collapse', 'Collapse sidebar')}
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

      {/* Instant Sidebar Module Search + Ctrl+K Quick Launcher */}
      <div className="border-b border-slate-700/35 px-2.5 py-2.5">
        {collapsed ? (
          onOpenCommandPalette && (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              title="Quick Jump (Ctrl+K)"
              className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/60 bg-slate-900/70 text-slate-300 transition-colors hover:border-cyan-500/50 hover:text-cyan-300"
            >
              <Search className="h-4 w-4" />
            </button>
          )
        ) : (
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder={t('sidebar.filterPlaceholder', 'Filter modules...')}
              aria-label={t('sidebar.filterPlaceholder', 'Filter sidebar modules')}
              className="w-full rounded-lg border border-slate-700/60 bg-slate-950/75 py-1.5 pl-8 pr-12 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500/70 focus:outline-none"
            />
            {navSearch ? (
              <button
                type="button"
                onClick={() => setNavSearch('')}
                aria-label="Clear filter"
                className="absolute right-2 rounded p-0.5 text-slate-400 hover:text-slate-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              onOpenCommandPalette && (
                <button
                  type="button"
                  onClick={onOpenCommandPalette}
                  title="Open Command Palette (Ctrl+K)"
                  className="absolute right-1.5 rounded border border-slate-700/70 bg-slate-900 px-1.5 py-0.5 font-mono text-[9px] font-medium text-slate-400 transition-colors hover:border-cyan-500/60 hover:text-cyan-300"
                >
                  Ctrl+K
                </button>
              )
            )}
          </div>
        )}
      </div>

      {/* Scrollable Navigation */}
      <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-3.5">
        {/* Pinned Shortcuts */}
        {!query && pinnedItems.length > 0 && (
          <div className="border-b border-slate-800/70 pb-3">
            {!collapsed && (
              <div className="mb-1.5 flex items-center justify-between px-2.5 text-[10px] font-bold tracking-widest text-amber-400/90">
                <span>{t('sidebar.pinnedShortcuts', 'PINNED SHORTCUTS')}</span>
                <span className="font-mono tabular-nums">{pinnedItems.length}</span>
              </div>
            )}
            <div className="space-y-1">
              {pinnedItems.map((item) => renderNavItemButton(item, 'pin'))}
            </div>
          </div>
        )}

        {visibleGroups.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-slate-500">
            {t('sidebar.noMatch', 'No module matches')} &ldquo;{navSearch}&rdquo;
          </div>
        ) : (
          visibleGroups.map((group) => {
            const isOpen = Boolean(query) || collapsed || Boolean(expandedGroups[group.id]);
            return (
              <div key={group.id}>
                {!collapsed && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className="mb-1 flex w-full items-center justify-between rounded-lg px-2.5 py-1 text-left text-[10px] font-bold tracking-widest text-slate-400/85 transition-colors hover:bg-slate-800/40 hover:text-slate-200"
                  >
                    <span className="truncate">{resolveGroupTitle(group)}</span>
                    <span className="flex items-center gap-1.5 shrink-0 font-mono text-[10px] text-slate-500 tabular-nums">
                      <span>{group.items.length}</span>
                      {isOpen ? (
                        <ChevronDown className="h-3 w-3" />
                      ) : (
                        <ChevronRight className="h-3 w-3" />
                      )}
                    </span>
                  </button>
                )}
                {isOpen && (
                  <div className="space-y-1">
                    {group.items.map((item) => renderNavItemButton(item, group.id))}
                  </div>
                )}
              </div>
            );
          })
        )}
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
            className="noc-drawer-backdrop fixed inset-0 bg-slate-950/25 backdrop-blur-[6px] transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="glass-neu-sidebar-drawer relative z-10 h-full w-[264px] max-w-[85vw]">
            {content}
          </aside>
        </div>
      )}
    </>
  );
};
