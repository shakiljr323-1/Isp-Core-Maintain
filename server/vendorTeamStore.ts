import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export type VendorStaffRole = 'accounts' | 'marketing' | 'installer' | 'helpdesk';
export type VendorTeamRole = 'super-owner' | VendorStaffRole;

export interface VendorStaffAccount {
  id: string;
  username: string;
  fullName: string;
  phone: string;
  email: string;
  teamRole: VendorStaffRole;
  customRoleId?: string;
  customRoleTitle?: string;
  allowedTabs?: string[];
  passwordHash: string;
  active: boolean;
  lastLoginAt?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface VendorStaffPublic {
  id: string;
  username: string;
  fullName: string;
  phone: string;
  email: string;
  teamRole: VendorStaffRole;
  customRoleId?: string;
  customRoleTitle?: string;
  allowedTabs?: string[];
  hasPassword: boolean;
  active: boolean;
  lastLoginAt?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface VendorOnboardingChecklist {
  domainSslReady: boolean;
  brandingApplied: boolean;
  mikrotikRadiusLinked: boolean;
  oltSnmpVerified: boolean;
  csvMigrated: boolean;
  adminTrained: boolean;
}

export interface VendorOnboardingJob {
  id: string;
  jobCode: string;
  tenantCompany: string;
  customDomain: string;
  contactName: string;
  contactPhone: string;
  planName: string;
  assignedTo: string;
  status: 'Scheduled' | 'In Progress' | 'Completed';
  checklist: VendorOnboardingChecklist;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type VendorHelpdeskCategory =
  | 'RADIUS / MikroTik'
  | 'OLT / Optical'
  | 'Billing / Payment'
  | 'Domain / SSL'
  | 'General Support';

export type VendorHelpdeskPriority = 'Critical' | 'High' | 'Normal';
export type VendorHelpdeskStatus = 'Open' | 'In Progress' | 'Waiting on ISP' | 'Resolved';

export interface VendorHelpdeskReply {
  id: string;
  authorName: string;
  authorRole: VendorTeamRole;
  message: string;
  createdAt: string;
}

export interface VendorHelpdeskTicket {
  id: string;
  ticketNo: string;
  tenantCompany: string;
  contactName: string;
  contactPhone: string;
  category: VendorHelpdeskCategory;
  priority: VendorHelpdeskPriority;
  subject: string;
  status: VendorHelpdeskStatus;
  assignedTo: string;
  slaDueAt: string;
  replies: VendorHelpdeskReply[];
  createdAt: string;
  updatedAt: string;
}

export interface VendorTeamActivityRecord {
  id: string;
  actorName: string;
  teamRole: VendorTeamRole;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

export interface VendorTeamStoreState {
  staff: VendorStaffAccount[];
  onboardingJobs: VendorOnboardingJob[];
  helpdeskTickets: VendorHelpdeskTicket[];
  activityLogs: VendorTeamActivityRecord[];
  masterOwnerTwoFactorEnabled?: boolean;
  masterOwnerTwoFactorSecret?: string;
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'vendor_team_store.json');

function nowIso(): string {
  return new Date().toISOString();
}

export function normalizeVendorUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
}

export function sanitizeVendorStaff(account: VendorStaffAccount): VendorStaffPublic {
  return {
    id: account.id,
    username: account.username,
    fullName: account.fullName,
    phone: account.phone,
    email: account.email,
    teamRole: account.teamRole,
    customRoleId: account.customRoleId,
    customRoleTitle: account.customRoleTitle,
    allowedTabs: account.allowedTabs,
    hasPassword: Boolean(account.passwordHash && account.passwordHash.includes(':')),
    active: account.active,
    lastLoginAt: account.lastLoginAt,
    createdBy: account.createdBy,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}

function buildInitialStore(): VendorTeamStoreState {
  const now = Date.now();
  const iso = (offsetHrs: number) => new Date(now + offsetHrs * 3600 * 1000).toISOString();

  return {
    // Seeded profiles intentionally have empty passwordHash (no hardcoded passwords).
    // Master Owner sets/resets their password from Team Access & Credentials to activate login.
    staff: [
      {
        id: 'vst-acc-1',
        username: 'acc.farhana',
        fullName: 'Farhana Akter',
        phone: '+8801711004101',
        email: 'accounts@alobd.com',
        teamRole: 'accounts',
        passwordHash: '',
        active: true,
        createdBy: 'Master Owner',
        createdAt: iso(-120),
        updatedAt: iso(-120),
      },
      {
        id: 'vst-mkt-1',
        username: 'mkt.rafiq',
        fullName: 'Rafiqul Islam',
        phone: '+8801711004102',
        email: 'sales@alobd.com',
        teamRole: 'marketing',
        passwordHash: '',
        active: true,
        createdBy: 'Master Owner',
        createdAt: iso(-118),
        updatedAt: iso(-118),
      },
      {
        id: 'vst-inst-1',
        username: 'inst.tanvir',
        fullName: 'Tanvir Ahmed',
        phone: '+8801711004103',
        email: 'onboarding@alobd.com',
        teamRole: 'installer',
        passwordHash: '',
        active: true,
        createdBy: 'Master Owner',
        createdAt: iso(-116),
        updatedAt: iso(-116),
      },
      {
        id: 'vst-hd-1',
        username: 'hd.sadia',
        fullName: 'Sadia Rahman',
        phone: '+8801711004104',
        email: 'support@alobd.com',
        teamRole: 'helpdesk',
        passwordHash: '',
        active: true,
        createdBy: 'Master Owner',
        createdAt: iso(-114),
        updatedAt: iso(-114),
      },
    ],
    onboardingJobs: [
      {
        id: 'onb-job-101',
        jobCode: 'ONB-2026-01',
        tenantCompany: 'Sylhet FiberNet Ltd',
        customDomain: 'portal.sylhetfibernet.com',
        contactName: 'Mahmudul Hasan',
        contactPhone: '+8801712334455',
        planName: 'Growth ISP',
        assignedTo: 'Tanvir Ahmed',
        status: 'In Progress',
        checklist: {
          domainSslReady: true,
          brandingApplied: true,
          mikrotikRadiusLinked: true,
          oltSnmpVerified: false,
          csvMigrated: false,
          adminTrained: false,
        },
        notes: 'MikroTik CCR2004 RADIUS secret verified on UDP 1812; waiting for BDCOM OLT SNMP community string.',
        createdAt: iso(-36),
        updatedAt: iso(-4),
      },
      {
        id: 'onb-job-102',
        jobCode: 'ONB-2026-02',
        tenantCompany: 'Chattogram SpeedLink ISP',
        customDomain: 'billing.ctgspeedlink.net',
        contactName: 'Kamrul Chowdhury',
        contactPhone: '+8801819223344',
        planName: 'Enterprise ISP',
        assignedTo: 'Tanvir Ahmed',
        status: 'Scheduled',
        checklist: {
          domainSslReady: true,
          brandingApplied: false,
          mikrotikRadiusLinked: false,
          oltSnmpVerified: false,
          csvMigrated: false,
          adminTrained: false,
        },
        notes: 'SSL certificate issued. Scheduled CSV migration for 1,850 PPPoE users tonight at 11 PM.',
        createdAt: iso(-14),
        updatedAt: iso(-2),
      },
    ],
    helpdeskTickets: [
      {
        id: 'vhd-201',
        ticketNo: 'VHD-2026-401',
        tenantCompany: 'ALOBD Ltd',
        contactName: 'NOC Lead',
        contactPhone: '+8801700001122',
        category: 'RADIUS / MikroTik',
        priority: 'High',
        subject: 'CoA Disconnect UDP 3799 packet timeout on POP-02 CCR1036',
        status: 'In Progress',
        assignedTo: 'Sadia Rahman',
        slaDueAt: iso(4),
        replies: [
          {
            id: 'vhdr-1',
            authorName: 'Sadia Rahman',
            authorRole: 'helpdesk',
            message: 'Checked NAS secret & firewall rules — advised whitelisting port 3799/udp from billing server IP.',
            createdAt: iso(-1),
          },
        ],
        createdAt: iso(-3),
        updatedAt: iso(-1),
      },
      {
        id: 'vhd-202',
        ticketNo: 'VHD-2026-402',
        tenantCompany: 'Gazipur MetroNet',
        contactName: 'Ashraful Alam',
        contactPhone: '+8801911225566',
        category: 'Billing / Payment',
        priority: 'Normal',
        subject: 'bKash Tokenized Checkout webhook live callback verification',
        status: 'Open',
        assignedTo: 'Sadia Rahman',
        slaDueAt: iso(8),
        replies: [],
        createdAt: iso(-2),
        updatedAt: iso(-2),
      },
    ],
    activityLogs: [
      {
        id: 'vact-1',
        actorName: 'Master Owner',
        teamRole: 'super-owner',
        action: 'Vendor Team Initialized',
        target: '4 SaaS Team Roles',
        details: 'Accounts, Marketing, Installer & Helpdesk role workspaces provisioned. Set staff passwords to activate logins.',
        createdAt: iso(-12),
      },
    ],
    updatedAt: nowIso(),
  };
}

export function loadVendorTeamStore(): VendorTeamStoreState {
  try {
    if (!fs.existsSync(STORE_FILE)) {
      const initial = buildInitialStore();
      saveVendorTeamStore(initial);
      return initial;
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<VendorTeamStoreState>;
    const seed = buildInitialStore();
    return {
      staff: Array.isArray(parsed.staff) ? parsed.staff : seed.staff,
      onboardingJobs: Array.isArray(parsed.onboardingJobs)
        ? parsed.onboardingJobs
        : seed.onboardingJobs,
      helpdeskTickets: Array.isArray(parsed.helpdeskTickets)
        ? parsed.helpdeskTickets
        : seed.helpdeskTickets,
      activityLogs: Array.isArray(parsed.activityLogs)
        ? parsed.activityLogs
        : seed.activityLogs,
      masterOwnerTwoFactorEnabled: Boolean(parsed.masterOwnerTwoFactorEnabled),
      masterOwnerTwoFactorSecret:
        typeof parsed.masterOwnerTwoFactorSecret === 'string'
          ? parsed.masterOwnerTwoFactorSecret
          : undefined,
      updatedAt: parsed.updatedAt || nowIso(),
    };
  } catch {
    return buildInitialStore();
  }
}

export function saveVendorTeamStore(state: VendorTeamStoreState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  state.updatedAt = nowIso();
  const tmpFile = `${STORE_FILE}.${crypto.randomBytes(3).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, STORE_FILE);
}

export function appendVendorTeamActivity(
  state: VendorTeamStoreState,
  entry: Omit<VendorTeamActivityRecord, 'id' | 'createdAt'>
): VendorTeamActivityRecord {
  const rec: VendorTeamActivityRecord = {
    id: `vact-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    ...entry,
    createdAt: nowIso(),
  };
  state.activityLogs.unshift(rec);
  state.activityLogs = state.activityLogs.slice(0, 200);
  return rec;
}
