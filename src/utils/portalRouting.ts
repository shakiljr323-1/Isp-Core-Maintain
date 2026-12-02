import { PortalRole } from '../types';

export const PORTAL_PATHS: Record<PortalRole, string> = {
  system: '/head',
  admin: '/system',
  noc: '/noc',
  engineer: '/engr',
  callcenter: '/callcenter',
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
    subtitle: 'Technical Staff RBAC, Core MikroTik/OLT Config, 3D GIS Map & Live Audit Trail',
    path: '/system',
  },
  noc: {
    title: 'NOC Operator Desk',
    shortLabel: 'NOC Ops',
    subtitle: '24/7 Optical dBm Monitoring, ONU Reboot, PPPoE Control & Core Alerting',
    path: '/noc',
  },
  engineer: {
    title: 'POP & Field Engineer',
    shortLabel: 'Field Engr',
    subtitle: 'Customer GPS Provisioning, Splitter Box Map, dBm/Fiber Lookup & Tickets',
    path: '/engr',
  },
  callcenter: {
    title: 'Call Center & Helpdesk',
    shortLabel: 'Call Center',
    subtitle: 'Caller Lookup, Optical Quick-Check, Billing Inquiry & Support Tickets',
    path: '/callcenter',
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

export function parsePortalFromPath(pathname: string): PortalRole {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (clean === '/' || clean === '/head') {
    return 'system';
  }
  if (
    clean === '/system' ||
    clean === '/admin' ||
    clean === '/portal/admin' ||
    clean === '/admin/settings'
  ) {
    return 'admin';
  }
  if (clean === '/noc' || clean === '/portal/noc') {
    return 'noc';
  }
  if (clean === '/engr' || clean === '/engineer' || clean === '/portal/engineer') {
    return 'engineer';
  }
  if (clean === '/callcenter' || clean === '/support' || clean === '/portal/callcenter') {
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

export function pushCustomPath(path: string): void {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (window.location.pathname !== normalized) {
    window.history.pushState({ customPath: normalized }, '', normalized);
  }
}

export function getAbsolutePortalUrl(role: PortalRole, userId?: string): string {
  return `${window.location.origin}${buildPortalPath(role, userId)}`;
}
