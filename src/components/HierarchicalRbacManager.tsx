import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  Edit3,
  KeyRound,
  Lock,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ispApi, type CustomPanelRole } from '../api/client';
import { HeadRoleFeatureStudio } from './HeadRoleFeatureStudio';
import {
  AuditLogEntry,
  PortalRole,
  StaffAccount,
  StaffPermission,
  StaffTier,
  WorkspaceData,
} from '../types';

export interface PermissionDef {
  key: StaffPermission;
  label: string;
  shortLabel: string;
  description: string;
}

export const TECH_PERMISSION_DEFS: PermissionDef[] = [
  {
    key: 'view_olt_dbm',
    label: 'View OLT/ONU dBm',
    shortLabel: 'OLT dBm',
    description: 'Inspect live optical laser Rx/Tx power & poll ONU telemetry',
  },
  {
    key: 'reboot_onu',
    label: 'Reboot ONU',
    shortLabel: 'Reboot ONU',
    description: 'Send remote optical ONU reboot commands',
  },
  {
    key: 'create_customer',
    label: 'Create Customer',
    shortLabel: 'Add Client',
    description: 'Register new FTTx/PPPoE subscribers with GPS & splitter port',
  },
  {
    key: 'edit_splitter_map',
    label: 'Edit Splitter/FTTx Map',
    shortLabel: 'Splitter Map',
    description: 'Add or edit optical splitter boxes, poles, and FTTx map pins',
  },
  {
    key: 'toggle_pppoe',
    label: 'Disconnect/Reconnect PPPoE',
    shortLabel: 'PPPoE Toggle',
    description: 'Suspend or reconnect customer PPPoE sessions on MikroTik',
  },
  {
    key: 'view_billing',
    label: 'View Billing/Due',
    shortLabel: 'Billing/Due',
    description: 'View subscriber balances, due reports, and payment ledgers',
  },
  {
    key: 'manage_tickets',
    label: 'Manage Tickets',
    shortLabel: 'Tickets',
    description: 'Create, assign, and resolve customer support tickets',
  },
];

export const MARKETING_PERMISSION_DEFS: PermissionDef[] = [
  {
    key: 'mkt_add_leads',
    label: 'Add Leads',
    shortLabel: 'Add Leads',
    description: 'Capture individual prospect contacts and GPS check-ins',
  },
  {
    key: 'mkt_upload_csv',
    label: 'Upload CSV',
    shortLabel: 'CSV Upload',
    description: 'Bulk import prospect Excel/CSV lead lists',
  },
  {
    key: 'mkt_edit_remarks',
    label: 'Edit Remarks',
    shortLabel: 'Edit Remarks',
    description: 'Update lead conversion status and sales remarks',
  },
  {
    key: 'mkt_send_bulk_sms',
    label: 'Send Bulk SMS',
    shortLabel: 'Bulk SMS',
    description: 'Launch month-end promotional SMS campaigns',
  },
];

const DEFAULT_PERMS_BY_TIER: Record<StaffTier, StaffPermission[]> = {
  'head-ops': [
    'view_olt_dbm',
    'reboot_onu',
    'create_customer',
    'edit_splitter_map',
    'toggle_pppoe',
    'view_billing',
    'manage_tickets',
    'mkt_add_leads',
    'mkt_upload_csv',
    'mkt_edit_remarks',
    'mkt_send_bulk_sms',
  ],
  'system-engineer': [
    'view_olt_dbm',
    'reboot_onu',
    'create_customer',
    'edit_splitter_map',
    'toggle_pppoe',
    'view_billing',
    'manage_tickets',
  ],
  'marketing-leader': [
    'mkt_add_leads',
    'mkt_upload_csv',
    'mkt_edit_remarks',
    'mkt_send_bulk_sms',
  ],
  'noc-operator': ['view_olt_dbm', 'reboot_onu', 'toggle_pppoe', 'manage_tickets'],
  'field-engineer': ['view_olt_dbm', 'create_customer', 'edit_splitter_map', 'manage_tickets'],
  'call-center': ['view_olt_dbm', 'view_billing', 'manage_tickets'],
  'marketing-executive': ['mkt_add_leads', 'mkt_upload_csv', 'mkt_edit_remarks'],
  'mac-marketing': ['mkt_add_leads', 'mkt_upload_csv', 'mkt_edit_remarks', 'view_billing'],
  'mac-engineer': ['view_olt_dbm', 'reboot_onu', 'edit_splitter_map', 'toggle_pppoe', 'manage_tickets'],
  'corporate-marketing': ['mkt_add_leads', 'mkt_upload_csv', 'mkt_edit_remarks', 'view_billing'],
  'corporate-engineer': ['view_olt_dbm', 'reboot_onu', 'edit_splitter_map', 'toggle_pppoe', 'manage_tickets'],
  'bill-collector': ['view_billing'],
  'accounts-officer': ['view_billing', 'toggle_pppoe'],
  'store-keeper': ['edit_splitter_map'],
  'media-operator': ['manage_tickets'],
  'compliance-auditor': ['view_olt_dbm', 'view_billing'],
  'hr-payroll-admin': ['view_billing', 'manage_tickets'],
  reseller: ['create_customer', 'view_billing'],
  client: [],
};

const TIER_META: Record<StaffTier, { label: string; route: string; prefix: string }> = {
  'head-ops': { label: 'Head of Ops', route: '/head', prefix: 'HEAD' },
  'system-engineer': { label: 'System Engineer', route: '/system-engr', prefix: 'SYS' },
  'noc-operator': { label: 'NOC Operator', route: '/noc', prefix: 'NOC' },
  'field-engineer': { label: 'Field Engineer', route: '/engineer', prefix: 'ENG' },
  'call-center': { label: 'Call Center', route: '/call-center', prefix: 'CC' },
  reseller: { label: 'Reseller', route: '/reseller', prefix: 'RES' },
  'marketing-leader': { label: 'Marketing Lead', route: '/marketing', prefix: 'MKT-TL' },
  'marketing-executive': { label: 'Marketing Exec', route: '/marketing', prefix: 'MKT' },
  'mac-marketing': { label: 'MAC Marketing (KAM)', route: '/marketing', prefix: 'MAC-KAM' },
  'mac-engineer': { label: 'MAC Engineer', route: '/engineer', prefix: 'MAC-ENG' },
  'corporate-marketing': { label: 'Corporate Marketing (KAM)', route: '/marketing', prefix: 'CORP-KAM' },
  'corporate-engineer': { label: 'Corporate Engineer', route: '/engineer', prefix: 'CORP-ENG' },
  'bill-collector': { label: 'Field Bill Collector', route: '/engineer', prefix: 'COL' },
  'accounts-officer': { label: 'Account Team Officer', route: '/accounts', prefix: 'ACC' },
  'store-keeper': { label: 'Store & Inventory Keeper', route: '/engineer', prefix: 'STR' },
  'media-operator': { label: 'Media & IPTV Operator', route: '/noc', prefix: 'MED' },
  'compliance-auditor': { label: 'BTRC & Security Auditor', route: '/noc', prefix: 'AUD' },
  'hr-payroll-admin': { label: 'HR & Attendance Admin', route: '/system-engr', prefix: 'HR' },
  client: { label: 'Client Portal', route: '/client', prefix: 'CLI' },
};

const AUDIT_CATEGORIES: Array<'ALL' | AuditLogEntry['category']> = [
  'ALL',
  'Staff RBAC',
  'Customer',
  'Optical / OLT',
  'Network / PPPoE',
  'Ticket',
  'Marketing',
  'Billing',
  'Auth',
];

function inferStaffTier(s: StaffAccount): StaffTier {
  if (s.staffTier) return s.staffTier;
  if (s.role === 'system') return 'head-ops';
  if (s.role === 'admin') return 'system-engineer';
  if (s.role === 'noc') return 'noc-operator';
  if (s.role === 'engineer') return 'field-engineer';
  if (s.role === 'callcenter') return 'call-center';
  if (s.role === 'client') return 'client';
  if (s.role === 'marketing') {
    return s.marketingLevel === 'leader' ? 'marketing-leader' : 'marketing-executive';
  }
  return 'reseller';
}

function nextCodeForTier(staff: StaffAccount[], tier: StaffTier): string {
  const prefix = TIER_META[tier].prefix;
  let maxNum = 0;
  for (const s of staff) {
    const code = (s.employeeCode || '').toUpperCase();
    if (code.startsWith(`${prefix}-`)) {
      const n = Number(code.slice(prefix.length + 1));
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(2, '0')}`;
}

interface HierarchicalRbacManagerProps {
  mode: 'staff-manager' | 'audit-logs';
  activeRole: PortalRole;
  marketingLevel?: 'officer' | 'leader';
  token: string;
  data: WorkspaceData;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  onPreviewMutate?: (updater: (prev: WorkspaceData) => WorkspaceData) => void;
}

export const HierarchicalRbacManager: React.FC<HierarchicalRbacManagerProps> = ({
  mode,
  activeRole,
  marketingLevel,
  token,
  data,
  onRefresh,
  onNotify,
  onPreviewMutate,
}) => {
  const canSeeAudit = activeRole === 'system' || activeRole === 'admin';
  const [activeTab, setActiveTab] = useState<'manager' | 'audit' | 'role-features'>(
    mode === 'audit-logs' && canSeeAudit ? 'audit' : 'manager'
  );

  // Sync tab when sidebar mode prop switches
  React.useEffect(() => {
    if (mode === 'audit-logs' && canSeeAudit) {
      setActiveTab('audit');
    } else if (activeTab === 'audit') {
      setActiveTab('manager');
    }
  }, [mode, canSeeAudit]);

  const isHeadRole = activeRole === 'system';

  // Head Ops manages all roles including Head; System Engr manages non-Head roles only; Marketing Team Leader manages Field Marketing Executives
  const allowedTiers: StaffTier[] = useMemo(() => {
    if (activeRole === 'system' || activeRole === 'admin') {
      const tiers: StaffTier[] = [
        'head-ops',
        'system-engineer',
        'noc-operator',
        'field-engineer',
        'call-center',
        'reseller',
        'marketing-leader',
        'marketing-executive',
        'mac-marketing',
        'mac-engineer',
        'corporate-marketing',
        'corporate-engineer',
        'bill-collector',
        'accounts-officer',
        'store-keeper',
        'media-operator',
        'compliance-auditor',
        'hr-payroll-admin',
        'client',
      ];
      return activeRole === 'system' ? tiers : tiers.filter((t) => t !== 'head-ops');
    }
    if (activeRole === 'marketing' && marketingLevel === 'leader') {
      return ['marketing-executive', 'mac-marketing', 'corporate-marketing'];
    }
    return [];
  }, [activeRole, marketingLevel]);

  const isSuperAdminView = activeRole === 'system' || activeRole === 'admin';

  const managerTitle =
    isHeadRole
      ? 'User Credential & 18-Role RBAC Manager (Head Master)'
      : activeRole === 'admin'
        ? 'Technical & Operations Staff Manager (Non-Head Scope)'
        : 'Marketing Team Member Manager';

  const managerSubtitle =
    isHeadRole
      ? 'Head of Operations Authority — View and manage all 18 roles including Head, create User IDs, reset passwords, and control portal access across ALOBD Ltd.'
      : activeRole === 'admin'
        ? 'System Engineer Scope — Manage operational staff below Head level. Head accounts (/head) and cross-portal switching are strictly restricted to Head of Operations.'
        : 'Team Leader Authority — Create individual User IDs, assign Target POP zones, and control marketing permissions for Field, MAC & Corporate Marketing KAMs.';

  const getPermissionDefsForTier = (tier: StaffTier): PermissionDef[] => {
    if (tier === 'client') return [];
    if (
      tier === 'marketing-leader' ||
      tier === 'marketing-executive' ||
      tier === 'mac-marketing' ||
      tier === 'corporate-marketing'
    ) {
      return MARKETING_PERMISSION_DEFS;
    }
    if (tier === 'head-ops') return [...TECH_PERMISSION_DEFS, ...MARKETING_PERMISSION_DEFS];
    return TECH_PERMISSION_DEFS;
  };

  const staffList = data.staff || [];
  const popList = data.popStations || [];

  // Filter managed staff strictly to this actor's scope
  const managedStaff = useMemo(() => {
    return staffList.filter((s) => allowedTiers.includes(inferStaffTier(s)));
  }, [staffList, allowedTiers]);

  // Create form state
  const [newTier, setNewTier] = useState<StaffTier>(allowedTiers[1] || allowedTiers[0] || 'noc-operator');
  React.useEffect(() => {
    if (allowedTiers.length > 0 && !allowedTiers.includes(newTier)) {
      setNewTier(allowedTiers[0]);
    }
  }, [allowedTiers, newTier]);

  const [employeeCode, setEmployeeCode] = useState(() =>
    nextCodeForTier(staffList, allowedTiers[1] || allowedTiers[0] || 'noc-operator')
  );
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('017');
  const [popId, setPopId] = useState(popList[0]?.id || 'POP-DHAKA-CORE');
  const [zone, setZone] = useState(popList[0]?.zone || 'Dhaka Core');
  const [password, setPassword] = useState('isp2026');
  const [selectedPerms, setSelectedPerms] = useState<StaffPermission[]>(
    DEFAULT_PERMS_BY_TIER[allowedTiers[1] || allowedTiers[0] || 'noc-operator']
  );
  const [busy, setBusy] = useState(false);
  const [staffSearch, setStaffSearch] = useState('');

  // Custom Panel Roles (Head / ISP Portal)
  const [customRoles, setCustomRoles] = useState<CustomPanelRole[]>([]);
  const [allowCustomCreation, setAllowCustomCreation] = useState(true);
  const [showCustomRoleModal, setShowCustomRoleModal] = useState(false);
  const [customRoleBusy, setCustomRoleBusy] = useState(false);
  const [newRoleTitle, setNewRoleTitle] = useState('');
  const [newRoleCode, setNewRoleCode] = useState('');
  const [newRoleDept, setNewRoleDept] = useState('Operations');
  const [newRoleBase, setNewRoleBase] = useState<PortalRole>('admin');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [newRolePerms, setNewRolePerms] = useState<StaffPermission[]>([
    'view_olt_dbm',
    'reboot_onu',
    'manage_tickets',
  ]);
  const [selectedCustomRoleId, setSelectedCustomRoleId] = useState('');

  React.useEffect(() => {
    if (!token || !isSuperAdminView) return;
    void ispApi
      .getHeadCustomRoles(token)
      .then((res) => {
        setCustomRoles(res.roles || []);
        setAllowCustomCreation(res.allowCreation);
      })
      .catch(() => {
        // non-fatal
      });
  }, [token, isSuperAdminView]);

  // Edit drawer / modal state
  const [editingStaff, setEditingStaff] = useState<StaffAccount | null>(null);
  const [editTier, setEditTier] = useState<StaffTier>('noc-operator');
  const [editCustomRoleId, setEditCustomRoleId] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editPopId, setEditPopId] = useState('');
  const [editZone, setEditZone] = useState('');
  const [editPerms, setEditPerms] = useState<StaffPermission[]>([]);

  const permissionDefsForCreate = selectedCustomRoleId
    ? [...TECH_PERMISSION_DEFS, ...MARKETING_PERMISSION_DEFS]
    : getPermissionDefsForTier(newTier);
  const permissionDefsForEdit = editCustomRoleId
    ? [...TECH_PERMISSION_DEFS, ...MARKETING_PERMISSION_DEFS]
    : getPermissionDefsForTier(editTier);

  // Password reset modal state
  const [resetTarget, setResetTarget] = useState<StaffAccount | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');

  // Audit log filter & live refresh state
  const [auditLogsLive, setAuditLogsLive] = useState<AuditLogEntry[] | null>(null);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditCategory, setAuditCategory] = useState<'ALL' | AuditLogEntry['category']>('ALL');
  const [auditActorFilter, setAuditActorFilter] = useState('ALL');
  const [auditLoading, setAuditLoading] = useState(false);

  const effectiveAuditLogs = auditLogsLive ?? data.auditLogs ?? [];

  function handleTierChange(next: StaffTier) {
    setSelectedCustomRoleId('');
    setNewTier(next);
    setEmployeeCode(nextCodeForTier(staffList, next));
    setSelectedPerms(DEFAULT_PERMS_BY_TIER[next]);
  }

  function handleSelectCustomRole(roleId: string) {
    setSelectedCustomRoleId(roleId);
    const cr = customRoles.find((r) => r.id === roleId);
    if (!cr) {
      setEmployeeCode(nextCodeForTier(staffList, newTier));
      setSelectedPerms(DEFAULT_PERMS_BY_TIER[newTier]);
      return;
    }
    const base = cr.basePortalRole || 'admin';
    const mappedTier: StaffTier =
      base === 'system'
        ? 'head-ops'
        : base === 'admin'
          ? 'system-engineer'
          : base === 'noc'
            ? 'noc-operator'
            : base === 'engineer'
              ? 'field-engineer'
              : base === 'callcenter'
                ? 'call-center'
                : base === 'marketing'
                  ? 'marketing-executive'
                  : 'reseller';
    setNewTier(mappedTier);
    const prefix = cr.roleCode || 'CUSTOM';
    let maxNum = 0;
    for (const s of staffList) {
      const code = (s.employeeCode || '').toUpperCase();
      if (code.startsWith(`${prefix}-`)) {
        const n = Number(code.slice(prefix.length + 1));
        if (Number.isFinite(n) && n > maxNum) maxNum = n;
      }
    }
    setEmployeeCode(`${prefix}-${String(maxNum + 1).padStart(2, '0')}`);
    setSelectedPerms((cr.permissions || []) as StaffPermission[]);
  }

  async function handleCreateCustomRole(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !newRoleTitle.trim()) return;
    setCustomRoleBusy(true);
    try {
      const res = await ispApi.createHeadCustomRole(token, {
        title: newRoleTitle.trim(),
        roleCode: (newRoleCode.trim() || newRoleTitle.trim().slice(0, 8)).toUpperCase(),
        department: newRoleDept.trim() || 'ISP Operations',
        description: newRoleDesc.trim() || undefined,
        basePortalRole: newRoleBase,
        permissions: newRolePerms,
      });
      setCustomRoles(res.roles || []);
      setShowCustomRoleModal(false);
      setNewRoleTitle('');
      setNewRoleCode('');
      setNewRoleDesc('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create custom role.');
    } finally {
      setCustomRoleBusy(false);
    }
  }

  async function handleDeleteCustomRole(id: string) {
    if (!token) return;
    try {
      const res = await ispApi.deleteHeadCustomRole(token, id);
      setCustomRoles(res.roles || []);
      if (selectedCustomRoleId === id) setSelectedCustomRoleId('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete custom role.');
    }
  }

  function handlePopChange(nextPopId: string) {
    setPopId(nextPopId);
    const pop = popList.find((p) => p.id === nextPopId);
    if (pop) setZone(pop.zone || pop.name);
  }

  function togglePerm(list: StaffPermission[], perm: StaffPermission): StaffPermission[] {
    return list.includes(perm) ? list.filter((p) => p !== perm) : [...list, perm];
  }

  async function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!allowedTiers.includes(newTier)) {
      onNotify('Hierarchy violation: you cannot create this role tier.');
      return;
    }
    const cleanCode = (employeeCode || nextCodeForTier(staffList, newTier)).trim().toUpperCase();
    const cleanUser = (username || cleanCode.toLowerCase().replace(/[^a-z0-9]/g, '_')).trim().toLowerCase();
    if (!fullName.trim() || password.length < 4) {
      onNotify('Full Name and password (min 4 chars) are required.');
      return;
    }

    const tierRoleMap: Record<StaffTier, StaffAccount['role']> = {
      'head-ops': 'system',
      'system-engineer': 'admin',
      'marketing-leader': 'marketing',
      'noc-operator': 'noc',
      'field-engineer': 'engineer',
      'call-center': 'callcenter',
      'marketing-executive': 'marketing',
      'mac-marketing': 'marketing',
      'mac-engineer': 'engineer',
      'corporate-marketing': 'marketing',
      'corporate-engineer': 'engineer',
      'bill-collector': 'engineer',
      'accounts-officer': 'accounts',
      'store-keeper': 'engineer',
      'media-operator': 'noc',
      'compliance-auditor': 'noc',
      'hr-payroll-admin': 'admin',
      reseller: 'reseller',
      client: 'client',
    };
    const finalPerms = selectedPerms;
    const resolvedMarketingLevel =
      newTier === 'marketing-leader'
        ? 'leader'
        : newTier === 'marketing-executive' || newTier === 'mac-marketing' || newTier === 'corporate-marketing'
          ? 'officer'
          : undefined;

    if (!token && onPreviewMutate) {
      const pop = popList.find((p) => p.id === popId);
      const previewAccount: StaffAccount = {
        id: `stf-prev-${Date.now()}`,
        employeeCode: cleanCode,
        username: cleanUser,
        fullName: fullName.trim(),
        role: tierRoleMap[newTier],
        staffTier: newTier,
        marketingLevel: resolvedMarketingLevel,
        permissions: finalPerms,
        zone: zone.trim() || pop?.zone || 'Dhaka Core',
        popId,
        cityPop: pop?.name,
        phone: phone.trim(),
        walletBalance: 0,
        active: true,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      onPreviewMutate((prev) => ({
        ...prev,
        staff: [...(prev.staff || []), previewAccount],
        auditLogs: [
          {
            id: `AUD-${Date.now()}`,
            createdAt: new Date().toISOString(),
            actorId: data.actorId || 'preview',
            actorCode: data.employeeCode || 'HEAD-01',
            actorName: data.actorName,
            actorRole: activeRole,
            category: 'Staff RBAC',
            action: 'CREATE_STAFF',
            target: cleanCode,
            summary: `${data.actorName} (ID: ${data.employeeCode || 'HEAD-01'}) created ${TIER_META[newTier].label} ${fullName.trim()} (ID: ${cleanCode}) for ${previewAccount.zone}`,
          },
          ...(prev.auditLogs || []),
        ],
      }));
      setFullName('');
      setUsername('');
      setEmployeeCode(nextCodeForTier([...staffList, previewAccount], newTier));
      onNotify(`Created ${TIER_META[newTier].label} ${fullName.trim()} (${cleanCode}) in preview.`);
      return;
    }

    const activeCustomRole = selectedCustomRoleId
      ? customRoles.find((r) => r.id === selectedCustomRoleId)
      : undefined;

    setBusy(true);
    try {
      const created = await ispApi.createStaff(token, {
        employeeCode: cleanCode,
        username: cleanUser,
        fullName: fullName.trim(),
        role: activeCustomRole?.basePortalRole || tierRoleMap[newTier],
        staffTier: newTier,
        customRoleId: activeCustomRole?.id,
        customRoleTitle: activeCustomRole?.title,
        marketingLevel: resolvedMarketingLevel,
        permissions: finalPerms,
        password,
        zone: zone.trim() || 'Dhaka Core',
        popId,
        phone: phone.trim(),
        walletBalance: 0,
      });
      setFullName('');
      setUsername('');
      setSelectedCustomRoleId('');
      setEmployeeCode(nextCodeForTier([...staffList, created], newTier));
      onNotify(
        `Created ${activeCustomRole?.title || TIER_META[newTier].label} ${created.fullName} (ID: ${created.employeeCode || created.username}).`
      );
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create staff account');
    } finally {
      setBusy(false);
    }
  }

  function openEditModal(account: StaffAccount) {
    const inferred = inferStaffTier(account);
    setEditingStaff(account);
    setEditTier(inferred);
    setEditCustomRoleId(account.customRoleId || '');
    setEditFullName(account.fullName);
    setEditPhone(account.phone);
    setEditPopId(account.popId || popList[0]?.id || 'POP-DHAKA-CORE');
    setEditZone(account.zone);
    setEditPerms(account.permissions || DEFAULT_PERMS_BY_TIER[inferred]);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStaff) return;
    if (!token && onPreviewMutate) {
      onPreviewMutate((prev) => ({
        ...prev,
        staff: (prev.staff || []).map((s) =>
          s.id === editingStaff.id
            ? {
                ...s,
                staffTier: isSuperAdminView ? editTier : s.staffTier,
                fullName: editFullName.trim(),
                phone: editPhone.trim(),
                popId: editPopId,
                zone: editZone.trim(),
                permissions: editPerms,
              }
            : s
        ),
      }));
      onNotify(`Updated ${editFullName.trim()} role, permissions & zone in preview.`);
      setEditingStaff(null);
      return;
    }

    const editCustom = editCustomRoleId
      ? customRoles.find((r) => r.id === editCustomRoleId)
      : undefined;

    setBusy(true);
    try {
      await ispApi.updateStaff(token, editingStaff.id, {
        role: editCustom?.basePortalRole,
        staffTier: isSuperAdminView ? editTier : undefined,
        customRoleId: editCustom ? editCustom.id : '',
        customRoleTitle: editCustom ? editCustom.title : '',
        fullName: editFullName.trim(),
        phone: editPhone.trim(),
        popId: editPopId,
        zone: editZone.trim(),
        permissions: editPerms,
      });
      onNotify(`Updated ${editFullName.trim()} (${editingStaff.employeeCode || editingStaff.username}).`);
      setEditingStaff(null);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update staff account');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(account: StaffAccount) {
    if (!token && onPreviewMutate) {
      onPreviewMutate((prev) => ({
        ...prev,
        staff: (prev.staff || []).map((s) => (s.id === account.id ? { ...s, active: !s.active } : s)),
      }));
      onNotify(`${account.fullName} is now ${account.active ? 'Suspended' : 'Active'} (preview).`);
      return;
    }
    setBusy(true);
    try {
      const updated = await ispApi.toggleStaffActive(token, account.id);
      onNotify(
        `${updated.fullName} (${updated.employeeCode || updated.username}) ${
          updated.active ? 'reactivated' : 'suspended — active sessions revoked'
        }.`
      );
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to toggle staff status');
    } finally {
      setBusy(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget || resetPasswordVal.length < 4) {
      onNotify('New password must be at least 4 characters.');
      return;
    }
    if (!token) {
      onNotify(`Password reset simulated for ${resetTarget.fullName} (sign in to persist).`);
      setResetTarget(null);
      setResetPasswordVal('');
      return;
    }
    setBusy(true);
    try {
      await ispApi.updateStaffPasscode(token, resetTarget.id, resetPasswordVal);
      onNotify(`Password updated for ${resetTarget.fullName} (${resetTarget.employeeCode || resetTarget.username}).`);
      setResetTarget(null);
      setResetPasswordVal('');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setBusy(false);
    }
  }

  async function refreshAuditLogs() {
    if (!token) {
      onNotify('Showing live workspace audit trail (preview mode).');
      return;
    }
    setAuditLoading(true);
    try {
      const res = await ispApi.getAuditLogs(token, {
        category: auditCategory === 'ALL' ? undefined : auditCategory,
        actorCode: auditActorFilter === 'ALL' ? undefined : auditActorFilter,
        q: auditSearch.trim() || undefined,
      });
      setAuditLogsLive(res.logs);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to fetch audit logs');
    } finally {
      setAuditLoading(false);
    }
  }

  const filteredStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    if (!q) return managedStaff;
    return managedStaff.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        (s.employeeCode || '').toLowerCase().includes(q) ||
        s.zone.toLowerCase().includes(q)
    );
  }, [managedStaff, staffSearch]);

  const auditActorCodes = useMemo(() => {
    const set = new Set<string>();
    for (const log of effectiveAuditLogs) {
      if (log.actorCode) set.add(log.actorCode);
    }
    return Array.from(set).sort();
  }, [effectiveAuditLogs]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return effectiveAuditLogs.filter((log) => {
      if (auditCategory !== 'ALL' && log.category !== auditCategory) return false;
      if (auditActorFilter !== 'ALL' && log.actorCode !== auditActorFilter) return false;
      if (!q) return true;
      return (
        log.summary.toLowerCase().includes(q) ||
        log.actorCode.toLowerCase().includes(q) ||
        log.actorName.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        (log.target || '').toLowerCase().includes(q)
      );
    });
  }, [effectiveAuditLogs, auditCategory, auditActorFilter, auditSearch]);

  return (
    <div className="space-y-6">
      {/* Header + Tier Switcher */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-800 bg-[#0d1526] p-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
            <ShieldCheck className="h-4 w-4" />
            <span>3-Tier Hierarchical RBAC & Access Control</span>
          </div>
          <h1 className="mt-1 font-display text-xl font-bold text-slate-100">
            {activeTab === 'audit'
              ? 'Live User Activity & Audit Trail'
              : activeTab === 'role-features'
                ? 'Dynamic Role Feature Studio'
                : managerTitle}
          </h1>
          <p className="mt-1 max-w-3xl text-xs text-slate-400">
            {activeTab === 'audit'
              ? 'Immutable per-employee action ledger tracking exact Employee IDs across OLT/ONU commands, customer provisioning, PPPoE disconnects, tickets, and RBAC edits.'
              : activeTab === 'role-features'
                ? 'Add extra modules or hide default sidebar tabs for any role across ALOBD Ltd at any time.'
                : managerSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdminView && token && allowCustomCreation && (
            <button
              type="button"
              onClick={() => setShowCustomRoleModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>+ Create Custom Role</span>
            </button>
          )}
          {allowedTiers.length > 0 && (
            <div className="flex rounded-lg border border-slate-800 bg-[#080d18] p-1">
              <button
                type="button"
                onClick={() => setActiveTab('manager')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  activeTab === 'manager'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Staff Manager ({managedStaff.length})</span>
              </button>
              {canSeeAudit && (
                <button
                  type="button"
                  onClick={() => setActiveTab('audit')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                    activeTab === 'audit'
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Activity className="h-3.5 w-3.5" />
                  <span>Audit Log ({effectiveAuditLogs.length})</span>
                </button>
              )}
              {isHeadRole && (
                <button
                  type="button"
                  onClick={() => setActiveTab('role-features')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                    activeTab === 'role-features'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Role Features</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Custom Roles Registry Bar (when custom roles exist) */}
      {isSuperAdminView && activeTab === 'manager' && customRoles.length > 0 && (
        <div className="rounded-xl border border-amber-500/25 bg-[#0d1526] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Active Custom Portal Roles ({customRoles.length})
            </div>
            <span className="text-[11px] text-slate-400">
              Select a custom role below or in the creation form to stamp its permissions &amp; prefix
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {customRoles
              .filter((cr) => isHeadRole || cr.basePortalRole !== 'system')
              .map((cr) => (
              <div
                key={cr.id}
                className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                  selectedCustomRoleId === cr.id
                    ? 'border-amber-400 bg-amber-500/15'
                    : 'border-slate-800 bg-[#080d18]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectCustomRole(selectedCustomRoleId === cr.id ? '' : cr.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] font-bold text-cyan-300">{cr.roleCode}</span>
                    <span className="truncate font-bold text-white">{cr.title}</span>
                  </div>
                  <div className="text-[10px] text-slate-400">
                    /{cr.basePortalRole || 'admin'} · {cr.permissions.length} perms
                    {cr.lockedByMasterOwner ? ' · Locked by Owner' : ''}
                  </div>
                </button>
                {!cr.lockedByMasterOwner && (isHeadRole || cr.basePortalRole !== 'system') && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteCustomRole(cr.id)}
                    className="rounded border border-rose-500/30 bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/20"
                    title="Delete Custom Role"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
          <div className="text-[11px] font-medium text-slate-400">Managed Accounts</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {managedStaff.length}
          </div>
          <div className="mt-0.5 font-mono text-[10px] text-slate-500">
            {allowedTiers.map((t) => TIER_META[t].prefix).join(' / ') || 'Read-only'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
          <div className="text-[11px] font-medium text-slate-400">Active Logins</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {managedStaff.filter((s) => s.active).length}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500">Verified live on every request</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
          <div className="text-[11px] font-medium text-slate-400">Suspended Accounts</div>
          <div className="mt-1 font-mono text-2xl font-bold text-rose-400 tabular-nums">
            {managedStaff.filter((s) => !s.active).length}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500">Instant bearer token lockout</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
          <div className="text-[11px] font-medium text-slate-400">Recorded Audit Events</div>
          <div className="mt-1 font-mono text-2xl font-bold text-cyan-400 tabular-nums">
            {effectiveAuditLogs.length}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500">Per-User-ID accountability</div>
        </div>
      </div>

      {/* TAB 1: HIERARCHICAL STAFF MANAGER */}
      {activeTab === 'manager' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left: Create Individual Staff Account Form */}
          <form
            onSubmit={handleCreateStaff}
            className="space-y-4 rounded-xl border border-slate-800 bg-[#0d1526] p-5 xl:col-span-5"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-cyan-400" />
                <h2 className="text-sm font-bold text-slate-100">Create Individual Employee Account</h2>
              </div>
              <span className="font-mono text-[10px] text-slate-400">
                Tier-Locked
              </span>
            </div>

            {/* Allowed Role Selector (All 8 Portals for Super Admins) */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Assign Portal Role
              </label>
              <div className={`mt-1.5 grid gap-2 ${allowedTiers.length >= 4 ? 'grid-cols-3' : allowedTiers.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {allowedTiers.map((tier) => {
                  const meta = TIER_META[tier];
                  const selected = !selectedCustomRoleId && newTier === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => handleTierChange(tier)}
                      className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                        selected
                          ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-[#080d18] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                      }`}
                    >
                      <div className="truncate text-xs font-bold leading-tight">{meta.label}</div>
                      <div className="mt-0.5 font-mono text-[10px] opacity-75">{meta.route}</div>
                    </button>
                  );
                })}
              </div>

              {customRoles.length > 0 && isSuperAdminView && (
                <div className="mt-2.5">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                    Or Assign a Custom Role Template
                  </label>
                  <select
                    value={selectedCustomRoleId}
                    onChange={(e) => handleSelectCustomRole(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-amber-500/40 bg-[#080d18] px-3 py-1.5 text-xs text-amber-200"
                  >
                    <option value="">-- Built-In Role Tier Selected Above --</option>
                    {customRoles
                      .filter((cr) => isHeadRole || cr.basePortalRole !== 'system')
                      .map((cr) => (
                      <option key={cr.id} value={cr.id}>
                        {cr.roleCode}: {cr.title} (/{cr.basePortalRole || 'admin'})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Unique User ID & Username */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">
                  Unique Employee ID *
                </label>
                <input
                  type="text"
                  required
                  value={employeeCode}
                  onChange={(e) => setEmployeeCode(e.target.value.toUpperCase())}
                  placeholder="ENG-06"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-cyan-300"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">
                  Login Username *
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, '_'))}
                  placeholder="engr_dhanmondi"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
            </div>

            {/* Full Name & Phone */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Engr. Mahmudul Hasan"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Phone Number</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
            </div>

            {/* Assigned POP Zone & Initial Password */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">
                  Assigned POP Zone
                </label>
                <select
                  value={popId}
                  onChange={(e) => handlePopChange(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
                >
                  {popList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.zone}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">
                  Initial Password *
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
            </div>

            {/* Granular Permission Matrix (Checkboxes) */}
            {permissionDefsForCreate.length > 0 && (
              <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                    Granular Permission Matrix
                  </span>
                  <div className="flex items-center gap-2 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setSelectedPerms(permissionDefsForCreate.map((p) => p.key))}
                      className="font-semibold text-cyan-400 hover:underline"
                    >
                      Select All
                    </button>
                    <span className="text-slate-600">|</span>
                    <button
                      type="button"
                      onClick={() => setSelectedPerms([])}
                      className="font-semibold text-slate-400 hover:text-slate-200"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {permissionDefsForCreate.map((perm) => {
                    const checked = selectedPerms.includes(perm.key);
                    return (
                      <label
                        key={perm.key}
                        className={`flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                          checked
                            ? 'border-cyan-500/40 bg-cyan-500/10 text-slate-100'
                            : 'border-slate-800 bg-[#0d1526]/60 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => setSelectedPerms((prev) => togglePerm(prev, perm.key))}
                          className="mt-0.5 h-3.5 w-3.5 rounded border-slate-600 bg-slate-900 accent-cyan-500"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold leading-tight">{perm.label}</div>
                          <div className="mt-0.5 text-[10px] leading-snug text-slate-500">
                            {perm.description}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              <span>
                {busy
                  ? 'Provisioning Employee...'
                  : `Create ${TIER_META[newTier].label} (${employeeCode || TIER_META[newTier].prefix})`}
              </span>
            </button>
          </form>

          {/* Right: Managed Employee Directory & Live Permission Controls */}
          <div className="space-y-4 rounded-xl border border-slate-800 bg-[#0d1526] p-5 xl:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-100">
                  Authorized Staff Directory ({filteredStaff.length})
                </h2>
                <p className="text-[11px] text-slate-400">
                  Changes to permissions or account status take effect immediately on active sessions.
                </p>
              </div>
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
                <input
                  type="text"
                  value={staffSearch}
                  onChange={(e) => setStaffSearch(e.target.value)}
                  placeholder="Search ID, name, POP..."
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] py-1.5 pl-8 pr-3 text-xs text-slate-100"
                />
              </div>
            </div>

            <div className="space-y-3">
              {filteredStaff.length === 0 ? (
                <div className="rounded-lg border border-slate-800 bg-[#080d18] p-8 text-center text-xs text-slate-500">
                  No staff accounts match your filter in this tier.
                </div>
              ) : (
                filteredStaff.map((s) => {
                  const tier = inferStaffTier(s);
                  const meta = TIER_META[tier];
                  const perms = s.permissions || DEFAULT_PERMS_BY_TIER[tier];
                  const allDefsForTier =
                    tier === 'marketing-executive' ||
                    tier === 'marketing-leader' ||
                    tier === 'mac-marketing' ||
                    tier === 'corporate-marketing'
                      ? MARKETING_PERMISSION_DEFS
                      : TECH_PERMISSION_DEFS;
                  return (
                    <div
                      key={s.id}
                      className={`rounded-xl border p-4 transition-colors ${
                        s.active
                          ? 'border-slate-800 bg-[#080d18]'
                          : 'border-rose-500/30 bg-rose-950/15 opacity-85'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-xs font-bold text-cyan-300">
                              {s.employeeCode || s.username.toUpperCase()}
                            </span>
                            <span className="font-semibold text-sm text-slate-100">{s.fullName}</span>
                            <span
                              className={`font-mono text-[10px] font-bold uppercase ${
                                s.active ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {s.active ? 'ACTIVE' : 'SUSPENDED'}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-400">
                            <span>Role: {s.customRoleTitle || meta.label}</span>
                            {s.customRoleTitle && (
                              <span className="rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                                Custom
                              </span>
                            )}
                            <span>Route: {meta.route}</span>
                            <span>Login: {s.username}</span>
                            <span>POP: {s.zone}</span>
                            {s.phone && <span>Tel: {s.phone}</span>}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(s)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 whitespace-nowrap"
                          >
                            <Edit3 className="h-3 w-3" />
                            <span>
                              {getPermissionDefsForTier(inferStaffTier(s)).length > 0
                                ? 'Role & Permissions'
                                : 'Edit'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(s);
                              setResetPasswordVal('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 hover:border-amber-500/50 whitespace-nowrap"
                          >
                            <KeyRound className="h-3 w-3" />
                            <span>Reset Pass</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(s)}
                            disabled={busy}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap ${
                              s.active
                                ? 'border-rose-500/35 bg-rose-950/30 text-rose-300 hover:bg-rose-950/50'
                                : 'border-emerald-500/35 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/50'
                            }`}
                          >
                            {s.active ? (
                              <>
                                <PauseCircle className="h-3 w-3" />
                                <span>Suspend</span>
                              </>
                            ) : (
                              <>
                                <PlayCircle className="h-3 w-3" />
                                <span>Activate</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Permission Matrix Summary Row */}
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-2.5">
                        <span className="mr-1 font-mono text-[10px] uppercase text-slate-500">
                          Granted:
                        </span>
                        {allDefsForTier.map((pDef) => {
                          const has = perms.includes(pDef.key);
                          return (
                            <span
                              key={pDef.key}
                              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] ${
                                has
                                  ? 'bg-emerald-500/12 text-emerald-300 border border-emerald-500/25'
                                  : 'bg-slate-900 text-slate-600 border border-slate-800 line-through'
                              }`}
                            >
                              {has && <Check className="h-2.5 w-2.5" />}
                              {pDef.shortLabel}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: HEAD-ONLY DYNAMIC ROLE FEATURES STUDIO */}
      {activeTab === 'role-features' && isHeadRole && (
        <HeadRoleFeatureStudio
          token={token}
          initialOverrides={data.roleFeatureOverrides}
          onUpdated={() => {
            void onRefresh();
          }}
          onNotify={onNotify}
        />
      )}

      {/* TAB 2: LIVE USER ACTIVITY & AUDIT LOG */}
      {activeTab === 'audit' && canSeeAudit && (
        <div className="space-y-4 rounded-xl border border-slate-800 bg-[#0d1526] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Search ENG-04, ONU MAC, client..."
                  className="w-60 rounded-lg border border-slate-700 bg-[#080d18] py-1.5 pl-8 pr-3 text-xs text-slate-100"
                />
              </div>
              <select
                value={auditActorFilter}
                onChange={(e) => setAuditActorFilter(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#080d18] px-3 py-1.5 font-mono text-xs text-slate-200"
              >
                <option value="ALL">All User IDs</option>
                {auditActorCodes.map((code) => (
                  <option key={code} value={code}>
                    ID: {code}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => void refreshAuditLogs()}
              disabled={auditLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${auditLoading ? 'animate-spin' : ''}`} />
              <span>Refresh Live Log</span>
            </button>
          </div>

          {/* Category Filter Bar */}
          <div className="flex flex-wrap gap-1.5">
            {AUDIT_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setAuditCategory(cat)}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  auditCategory === cat
                    ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                    : 'border-slate-800 bg-[#080d18] text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat === 'ALL' ? 'All Categories' : cat}
              </button>
            ))}
          </div>

          {/* Audit Table */}
          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-[#080d18] text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-3.5 py-2.5">Timestamp</th>
                  <th className="px-3.5 py-2.5">Employee ID</th>
                  <th className="px-3.5 py-2.5">Category</th>
                  <th className="px-3.5 py-2.5">Action</th>
                  <th className="px-3.5 py-2.5">Recorded Activity Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredAuditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      No audit events match your current filters.
                    </td>
                  </tr>
                ) : (
                  filteredAuditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-800/30">
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11px] text-slate-400 tabular-nums">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-300">
                          {log.actorCode}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11px] text-slate-300">
                        {log.category}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[10px] text-amber-300">
                        {log.action}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-200">{log.summary}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EDIT STAFF & PERMISSIONS MODAL */}
      {editingStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-xl space-y-4 rounded-xl border border-slate-700 bg-[#0d1526] p-5 text-slate-100 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-cyan-400" />
                <div>
                  <h3 className="text-sm font-bold">
                    Edit Account — {editingStaff.employeeCode || editingStaff.username.toUpperCase()}
                  </h3>
                  <p className="font-mono text-[10px] text-slate-400">
                    {TIER_META[inferStaffTier(editingStaff)].label} · Login: {editingStaff.username}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Full Name</label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Phone</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Assigned POP</label>
                <select
                  value={editPopId}
                  onChange={(e) => {
                    setEditPopId(e.target.value);
                    const p = popList.find((x) => x.id === e.target.value);
                    if (p) setEditZone(p.zone || p.name);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
                >
                  {popList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.zone}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Zone Label</label>
                <input
                  type="text"
                  value={editZone}
                  onChange={(e) => setEditZone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
                />
              </div>
            </div>

            {isSuperAdminView && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Assigned Portal Role
                  </label>
                  <select
                    value={editTier}
                    onChange={(e) => {
                      const next = e.target.value as StaffTier;
                      setEditTier(next);
                      setEditCustomRoleId('');
                      setEditPerms(DEFAULT_PERMS_BY_TIER[next]);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
                  >
                    {allowedTiers.map((tier) => (
                      <option key={tier} value={tier}>
                        {TIER_META[tier].label} ({TIER_META[tier].route})
                      </option>
                    ))}
                  </select>
                </div>
                {customRoles.length > 0 && (
                  <div>
                    <label className="block text-[11px] font-semibold text-amber-300">
                      Or Custom Role Override
                    </label>
                    <select
                      value={editCustomRoleId}
                      onChange={(e) => {
                        const cid = e.target.value;
                        setEditCustomRoleId(cid);
                        const cr = customRoles.find((r) => r.id === cid);
                        if (cr) {
                          setEditPerms((cr.permissions || []) as StaffPermission[]);
                        }
                      }}
                      className="mt-1 w-full rounded-lg border border-amber-500/40 bg-[#080d18] px-3 py-2 text-xs text-amber-200"
                    >
                      <option value="">None (Use Built-In Tier)</option>
                      {customRoles
                        .filter((cr) => isHeadRole || cr.basePortalRole !== 'system')
                        .map((cr) => (
                        <option key={cr.id} value={cr.id}>
                          {cr.roleCode}: {cr.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {permissionDefsForEdit.length > 0 && (
              <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3.5">
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Live Permission Checkboxes
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {permissionDefsForEdit.map((perm) => {
                    const checked = editPerms.includes(perm.key);
                    return (
                      <label
                        key={perm.key}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                          checked
                            ? 'border-cyan-500/40 bg-cyan-500/10 text-slate-100'
                            : 'border-slate-800 text-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => setEditPerms((prev) => togglePerm(prev, perm.key))}
                          className="h-3.5 w-3.5 accent-cyan-500"
                        />
                        <span className="font-semibold">{perm.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-60"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{busy ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* RESET PASSWORD MODAL */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleResetPassword}
            className="w-full max-w-md space-y-4 rounded-xl border border-slate-700 bg-[#0d1526] p-5 text-slate-100 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-amber-400" />
                <h3 className="text-sm font-bold">
                  Reset Password — {resetTarget.employeeCode || resetTarget.username}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Set a new login password for <strong className="text-slate-200">{resetTarget.fullName}</strong>.
            </p>
            <input
              type="text"
              required
              minLength={4}
              value={resetPasswordVal}
              onChange={(e) => setResetPasswordVal(e.target.value)}
              placeholder="Enter new password (min 4 chars)"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-500 disabled:opacity-60"
              >
                {busy ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* CREATE CUSTOM PORTAL ROLE MODAL */}
      {showCustomRoleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreateCustomRole}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto space-y-4 rounded-xl border border-amber-500/40 bg-[#0d1526] p-5 text-slate-100 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-amber-400" />
                <h3 className="text-sm font-bold text-white">Create Custom Head / ISP Portal Role</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomRoleModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs text-slate-300">
                Custom Role Title *
                <input
                  type="text"
                  required
                  value={newRoleTitle}
                  onChange={(e) => setNewRoleTitle(e.target.value)}
                  placeholder="e.g. Core BGP Architect"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Employee ID Prefix *
                <input
                  type="text"
                  required
                  value={newRoleCode}
                  onChange={(e) => setNewRoleCode(e.target.value.toUpperCase())}
                  placeholder="e.g. BGP-ARCH"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-cyan-300"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Department
                <input
                  type="text"
                  value={newRoleDept}
                  onChange={(e) => setNewRoleDept(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Target Portal Route
                <select
                  value={newRoleBase}
                  onChange={(e) => setNewRoleBase(e.target.value as PortalRole)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-white"
                >
                  <option value="admin">/system-engr (System Admin)</option>
                  {isHeadRole && <option value="system">/head (Head of Ops)</option>}
                  <option value="noc">/noc (NOC Operations)</option>
                  <option value="engineer">/engineer (Field Engineer)</option>
                  <option value="callcenter">/call-center (Support Desk)</option>
                  <option value="marketing">/marketing (Marketing &amp; KAM)</option>
                  <option value="reseller">/reseller (MAC Reseller)</option>
                </select>
              </label>
            </div>

            <label className="block text-xs text-slate-300">
              Mandate / Description
              <input
                type="text"
                value={newRoleDesc}
                onChange={(e) => setNewRoleDesc(e.target.value)}
                placeholder="Describe what responsibilities this role holds"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-white"
              />
            </label>

            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
              <div className="mb-2 text-[11px] font-bold uppercase text-cyan-300">
                Default Granted Permissions ({newRolePerms.length})
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {[...TECH_PERMISSION_DEFS, ...MARKETING_PERMISSION_DEFS].map((p) => {
                  const checked = newRolePerms.includes(p.key);
                  return (
                    <label
                      key={p.key}
                      className={`flex cursor-pointer items-center gap-2 rounded border px-2.5 py-1.5 text-xs ${
                        checked
                          ? 'border-cyan-500/40 bg-cyan-500/10 text-white'
                          : 'border-slate-800 text-slate-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setNewRolePerms((prev) => togglePerm(prev, p.key))}
                        className="accent-cyan-400"
                      />
                      <span>{p.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCustomRoleModal(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={customRoleBusy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{customRoleBusy ? 'Saving...' : 'Create Custom Role'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
