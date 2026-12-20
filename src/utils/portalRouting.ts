import { PortalRole } from '../types';

export const PORTAL_PATHS: Record<PortalRole, string> = {
  system: '/head',
  admin: '/system-engr',
  accounts: '/accounts',
  noc: '/noc',
  engineer: '/engineer',
  callcenter: '/call-center',
  reseller: '/reseller',
  marketing: '/marketing',
  client: '/client',
};

export const PORTAL_META: Record<
  PortalRole,
  {
    title: string;
    shortLabel: string;
    subtitle: string;
    path: string;
  }
> = {
  system: {
    title: 'Head of Operations (Master)',
    shortLabel: 'Head Ops',
    subtitle: 'Executive RBAC, National Backbone, Finance ERP, OLTs, Resellers & Audit Trail',
    path: '/head',
  },
  admin: {
    title: 'System Engineer Operations',
    shortLabel: 'System Engr',
    subtitle: 'User Credential Management, Core MikroTik/OLT Config, 3D GIS Map & Live Audit Trail',
    path: '/system-engr',
  },
  accounts: {
    title: 'Account Team Portal',
    shortLabel: 'Accounts',
    subtitle: 'Billing, Mushak 6.3, Salary & Payroll, Cash Book & Mandatory Step-3 Requisition Approvals',
    path: '/accounts',
  },
  noc: {
    title: 'NOC Operator Desk',
    shortLabel: 'NOC',
    subtitle: '24/7 Optical dBm Monitoring, ONU Reboot, PPPoE Control & Core Alerting',
    path: '/noc',
  },
  engineer: {
    title: 'POP & Field Engineer',
    shortLabel: 'Engineer',
    subtitle: 'Customer GPS Provisioning, Splitter Box Map, dBm/Fiber Lookup & Tickets',
    path: '/engineer',
  },
  callcenter: {
    title: 'Call Center & Helpdesk',
    shortLabel: 'Call Center',
    subtitle: 'Caller Lookup, Optical Quick-Check, Billing Inquiry & Support Tickets',
    path: '/call-center',
  },
  reseller: {
    title: 'SDT / Zone Sub-Reseller',
    shortLabel: 'Reseller',
    subtitle: 'Isolated Zone Customers, Due Collection, Wallet Commission & SMS',
    path: '/reseller',
  },
  marketing: {
    title: 'POP Marketing & Field Sales',
    shortLabel: 'Marketing',
    subtitle: 'GPS Route Check-In, Lead Collection, Team Member RBAC & Month-End Bulk SMS',
    path: '/marketing',
  },
  client: {
    title: 'Customer Self-Service',
    shortLabel: 'Client',
    subtitle: 'One-Click bKash/Nagad Pay, Invoices, Speed Test & Tickets',
    path: '/client',
  },
};

export function isMasterOwnerPath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/master-owner';
}

export function isLoginRootPath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/login';
}

export function isPublicStatusPath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/status' || clean === '/network-status';
}

export function isInterviewPath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/interview' || clean === '/recruitment';
}

export function isPublicShowcasePath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return (
    clean === '/' ||
    clean === '/showcase' ||
    clean === '/pricing' ||
    clean === '/iig' ||
    clean === '/looking-glass' ||
    clean === '/coverage'
  );
}

export type PublicShowcaseSectionTarget =
  | 'iig-gateway'
  | 'iig-looking-glass'
  | 'iig-coverage-finder'
  | null;

export function getPublicShowcaseSectionTarget(pathname: string): PublicShowcaseSectionTarget {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (clean === '/iig') return 'iig-gateway';
  if (clean === '/looking-glass') return 'iig-looking-glass';
  if (clean === '/coverage') return 'iig-coverage-finder';
  return null;
}

export function isStaffErpPath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/staff-erp' || clean === '/erp';
}

export function isBillingPortalPath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/billing' || clean === '/billing-cycle';
}

export function isDarkFiberRoutePath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/dark-fiber';
}

export function isColocationRoutePath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/colocation';
}

export function isWholesaleIspRoutePath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/wholesale-isp';
}

export function isCapacityPoolRoutePath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/capacity-pool';
}

export function isCorporateDiaRoutePath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/corporate-dia';
}

export function isIpComplianceRoutePath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/ip-compliance';
}

export function isBandwidthShaperRoutePath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return (
    clean === '/noc/bandwidth-shaper' ||
    clean === '/system/bandwidth-shaper' ||
    clean === '/bandwidth-shaper'
  );
}

export function isSlaContractsRoutePath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/sla-contracts';
}

export function isBgpPeeringRoutePath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/noc/bgp-peering' || clean === '/bgp-peering';
}

export function isFieldDispatchRoutePath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/field-dispatch';
}

export function isExecutiveAnalyticsRoutePath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/executive-analytics';
}

export function isMikrotikBackupsRoutePath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/noc/mikrotik-backups' || clean === '/mikrotik-backups';
}

export function isNationalSuiteRoutePath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return (
    clean === '/national-suite' ||
    clean === '/commercial-suite' ||
    clean === '/whitelabel'
  );
}

export function isCorporatePortalRoutePath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/corporate-portal';
}

export function isCorporateClientPortalPath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/corporate-client' || clean === '/b2b-portal';
}

export function isIigPortalPath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/iig-portal' || clean === '/multinational-iig';
}

export function isOpticalBudgetPath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return (
    clean === '/optical-budget' ||
    clean === '/fiber-calculator' ||
    clean === '/link-budget'
  );
}

export function parsePortalFromPath(pathname: string): PortalRole {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (clean === '/' || clean === '/head' || clean === '/head-ops') {
    return 'system';
  }
  if (
    clean === '/system-engr' ||
    clean === '/system' ||
    clean === '/admin' ||
    clean === '/portal/admin' ||
    clean === '/admin/settings'
  ) {
    return 'admin';
  }
  if (
    clean === '/accounts' ||
    clean === '/account' ||
    clean === '/finance' ||
    clean === '/portal/accounts'
  ) {
    return 'accounts';
  }
  if (clean === '/noc' || clean === '/portal/noc') {
    return 'noc';
  }
  if (clean === '/engineer' || clean === '/engr' || clean === '/portal/engineer') {
    return 'engineer';
  }
  if (
    clean === '/call-center' ||
    clean === '/callcenter' ||
    clean === '/support' ||
    clean === '/portal/callcenter'
  ) {
    return 'callcenter';
  }
  if (clean === '/reseller' || clean === '/sdt' || clean === '/portal/reseller') {
    return 'reseller';
  }
  if (clean === '/marketing' || clean === '/sales' || clean === '/portal/marketing') {
    return 'marketing';
  }
  if (clean === '/client' || clean === '/selfcare' || clean === '/portal/client') {
    return 'client';
  }
  return 'system';
}

export function isSecretSettingsPath(pathname: string, secretAdminPath?: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (clean === '/admin/settings') return true;
  if (secretAdminPath) {
    const normalized = `/${secretAdminPath.replace(/^\/+|\/+$/g, '').toLowerCase()}`;
    if (clean === normalized) return true;
  }
  return false;
}

export function parseUserIdFromSearch(search: string): string | null {
  const params = new URLSearchParams(search);
  const uid = params.get('userId')?.trim().toUpperCase();
  return uid || null;
}

export function buildPortalPath(role: PortalRole | null, userId?: string): string {
  if (!role) return '/';
  const base = PORTAL_PATHS[role];
  if (role === 'client' && userId) {
    return `${base}?userId=${encodeURIComponent(userId.toUpperCase())}`;
  }
  return base;
}

export function pushPortalUrl(role: PortalRole | null, userId?: string): void {
  const target = buildPortalPath(role, userId);
  const current = `${window.location.pathname}${window.location.search}`;
  if (current !== target) {
    window.history.pushState({ portal: role, userId }, '', target);
  }
}

export function replacePortalUrl(role: PortalRole | null, userId?: string): void {
  const target = buildPortalPath(role, userId);
  const current = `${window.location.pathname}${window.location.search}`;
  if (current !== target) {
    window.history.replaceState({ portal: role, userId }, '', target);
  }
}

export function pushCustomPath(path: string): void {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (window.location.pathname !== normalized) {
    window.history.pushState({ customPath: normalized }, '', normalized);
  }
}

export function getAbsolutePortalUrl(role: PortalRole, userId?: string): string {
  return `${window.location.origin}${buildPortalPath(role, userId)}`;
}
