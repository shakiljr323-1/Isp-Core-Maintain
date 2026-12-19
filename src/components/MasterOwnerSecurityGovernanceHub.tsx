import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  masterOwnerApi,
  type CustomPanelRole,
  type MasterSecurityGovernancePayload,
  type RolePanelScope,
  type SecurityGovernancePolicy,
} from '../api/client';
import type { PortalRole } from '../types';

interface MasterOwnerSecurityGovernanceHubProps {
  token: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

type GovernanceSubTab = 'policies' | 'sessions' | 'api-keys' | 'custom-roles';

const PANEL_BADGE: Record<RolePanelScope, { label: string; style: string }> = {
  'master-owner': {
    label: 'MASTER OWNER',
    style: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  head: {
    label: 'HEAD / ISP',
    style: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
  },
  iig: {
    label: 'MULTINATIONAL IIG',
    style: 'border-violet-500/40 bg-violet-500/15 text-violet-300',
  },
  'mac-reseller': {
    label: 'MAC RESELLER',
    style: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
};

const MASTER_OWNER_TAB_CHOICES: Array<{ id: string; label: string }> = [
  { id: 'tenants', label: 'Tenants & Licenses' },
  { id: 'accounts-desk', label: 'Accounts Desk' },
  { id: 'installer-desk', label: 'Installer Desk' },
  { id: 'helpdesk-desk', label: 'Helpdesk Desk' },
  { id: 'demo-leads', label: 'Demo Leads' },
  { id: 'single-resellers', label: 'Single Resellers' },
  { id: 'sales-hub', label: 'Sales CRM Hub' },
  { id: 'migration', label: 'Express Migration' },
  { id: 'demos', label: '7-Day Demos' },
  { id: 'analytics', label: 'SaaS Billing & Usage' },
  { id: 'whitelabel', label: 'White-Label Preview' },
  { id: 'presentation', label: 'Company Pitch Deck' },
  { id: 'iig-control', label: 'IIG Access & Quotes' },
  { id: 'edge-shield', label: 'Edge Cache & WAF' },
  { id: 'security-governance', label: 'Security & Role Studio' },
];

export const MasterOwnerSecurityGovernanceHub: React.FC<MasterOwnerSecurityGovernanceHubProps> = ({
  token,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<GovernanceSubTab>('policies');
  const [data, setData] = useState<MasterSecurityGovernancePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [draftPolicy, setDraftPolicy] = useState<SecurityGovernancePolicy | null>(null);
  const [confirmPanic, setConfirmPanic] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Scoped API key creation state
  const [keyName, setKeyName] = useState('');
  const [keyScope, setKeyScope] = useState<'read-only' | 'noc-automation' | 'billing-webhook' | 'full-admin'>(
    'noc-automation'
  );
  const [keyDays, setKeyDays] = useState(180);
  const [creatingKey, setCreatingKey] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // Cross-panel custom role builder state
  const [panelFilter, setPanelFilter] = useState<'all' | RolePanelScope>('all');
  const [rolePanel, setRolePanel] = useState<RolePanelScope>('head');
  const [roleTitle, setRoleTitle] = useState('');
  const [roleCode, setRoleCode] = useState('');
  const [roleDept, setRoleDept] = useState('Operations & Security');
  const [roleClearance, setRoleClearance] = useState('L2 Operations');
  const [roleDesc, setRoleDesc] = useState('');
  const [headBasePortal, setHeadBasePortal] = useState<PortalRole>('admin');
  const [rolePerms, setRolePerms] = useState<string[]>(['view_olt_dbm', 'manage_tickets']);
  const [roleTabs, setRoleTabs] = useState<string[]>(['tenants', 'analytics', 'edge-shield']);
  const [roleLocked, setRoleLocked] = useState(false);
  const [creatingRole, setCreatingRole] = useState(false);

  const loadGovernance = useCallback(async () => {
    setLoading(true);
    try {
      const res = await masterOwnerApi.getSecurityGovernance(token);
      setData(res);
      setDraftPolicy(res.policy);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load Security Governance Hub.', true);
    } finally {
      setLoading(false);
    }
  }, [token, onNotify]);

  useEffect(() => {
    void loadGovernance();
  }, [loadGovernance]);

  const handlePanelChoiceChange = (nextPanel: RolePanelScope) => {
    setRolePanel(nextPanel);
    if (nextPanel === 'head') {
      setRolePerms(['view_olt_dbm', 'manage_tickets']);
      setRoleClearance('L3 Core');
    } else if (nextPanel === 'iig') {
      setRolePerms(['view_global_map', 'view_wholesale_circuits']);
      setRoleClearance('L2 Operations');
    } else if (nextPanel === 'mac-reseller') {
      setRolePerms(['view_subscribers', 'collect_bill', 'manage_tickets']);
      setRoleClearance('Zone Scoped');
    } else {
      setRolePerms(['manage_tenants', 'manage_security']);
      setRoleTabs(['tenants', 'analytics', 'edge-shield']);
      setRoleClearance('L3 Governance');
    }
  };

  const toggleStr = (list: string[], value: string) =>
    list.includes(value) ? list.filter((x) => x !== value) : [...list, value];

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftPolicy) return;
    setSavingPolicy(true);
    try {
      const res = await masterOwnerApi.updateSecurityGovernancePolicy(token, draftPolicy);
      setData(res.governance);
      setDraftPolicy(res.governance.policy);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save security policy.', true);
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleRevokeSession = async (jti: string) => {
    setBusyId(jti);
    try {
      const res = await masterOwnerApi.revokeSecuritySession(token, { jti });
      setData(res.governance);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to revoke session.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handlePanicLogoutAll = async () => {
    setBusyId('panic-all');
    try {
      const res = await masterOwnerApi.revokeSecuritySession(token, { panicRevokeAll: true });
      setData(res.governance);
      setConfirmPanic(false);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Panic logout failed.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleUnlockAccount = async (accountKey: string) => {
    setBusyId(accountKey);
    try {
      const res = await masterOwnerApi.unlockLockedAccount(token, accountKey);
      setData(res.governance);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unlock failed.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingKey(true);
    try {
      const res = await masterOwnerApi.createPlatformApiKey(token, {
        name: keyName.trim(),
        scope: keyScope,
        validDays: Number(keyDays) || 180,
      });
      setData(res.governance);
      setRevealedKey(res.plainKey);
      setCopiedKey(false);
      setKeyName('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to issue API key.', true);
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevokeApiKey = async (id: string) => {
    setBusyId(id);
    try {
      const res = await masterOwnerApi.revokePlatformApiKey(token, id);
      setData(res.governance);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to revoke API key.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateCustomRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleTitle.trim()) return;
    setCreatingRole(true);
    try {
      const res = await masterOwnerApi.createCustomRole(token, {
        panelScope: rolePanel,
        title: roleTitle.trim(),
        roleCode: roleCode.trim() || undefined,
        department: roleDept.trim() || undefined,
        clearanceLevel: roleClearance,
        description: roleDesc.trim() || undefined,
        basePortalRole: rolePanel === 'head' ? headBasePortal : undefined,
        allowedTabs: rolePanel === 'master-owner' ? roleTabs : undefined,
        permissions: rolePerms,
        lockedByMasterOwner: roleLocked,
      });
      setData(res.governance);
      setRoleTitle('');
      setRoleCode('');
      setRoleDesc('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create custom role.', true);
    } finally {
      setCreatingRole(false);
    }
  };

  const handleToggleLockRole = async (role: CustomPanelRole) => {
    setBusyId(role.id);
    try {
      const res = await masterOwnerApi.updateCustomRole(token, role.id, {
        panelScope: role.panelScope,
        lockedByMasterOwner: !role.lockedByMasterOwner,
      });
      setData(res.governance);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update role lock.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCustomRole = async (role: CustomPanelRole) => {
    setBusyId(role.id);
    try {
      const res = await masterOwnerApi.deleteCustomRole(token, role.id);
      setData(res.governance);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete role.', true);
    } finally {
      setBusyId(null);
    }
  };

  const filteredRoles = useMemo(() => {
    if (!data) return [];
    if (panelFilter === 'all') return data.customRoles;
    return data.customRoles.filter((r) => r.panelScope === panelFilter);
  }, [data, panelFilter]);

  const activeSessionCount = useMemo(
    () => (data?.activeSessions || []).filter((s) => !s.revoked).length,
    [data]
  );

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#0d1424] p-8 text-center text-xs text-slate-400">
        Loading Master Owner Security Governance &amp; Cross-Panel Role Studio...
      </div>
    );
  }

  if (!data || !draftPolicy) return null;

  return (
    <div className="space-y-6">
      {/* Top Executive Governance Banner */}
      <div className="rounded-2xl border border-slate-800 bg-[#0d1424] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-400">
              <ShieldCheck className="h-4 w-4" />
              Master Owner Security Governance &amp; Cross-Panel Role Control
            </div>
            <h2 className="mt-1 text-lg font-bold text-white">
              Enterprise Security Posture, Live Session Kill-Switch &amp; Multi-Panel Role Studio
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Enforce strong passwords, strict CSP headers, brute-force account lockouts, scoped API keys, and govern custom roles across Master Owner, Head/ISP, Multinational IIG, and MAC Reseller panels.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadGovernance()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync Governance</span>
          </button>
        </div>

        {/* KPI Strip */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-[#070b14] p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Security Posture Score</span>
              <Shield className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-white tabular-nums">
                {data.securityScore.score}/100
              </span>
              <span
                className={`rounded border px-2 py-0.5 font-mono text-xs font-bold ${
                  data.securityScore.grade === 'A+' || data.securityScore.grade === 'A'
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                }`}
              >
                Grade {data.securityScore.grade}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all"
                style={{ width: `${data.securityScore.score}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#070b14] p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Tracked Live Sessions</span>
              <UserCheck className="h-4 w-4 text-cyan-400" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
              {activeSessionCount}
            </div>
            <div className="mt-1 font-mono text-[11px] text-slate-400">
              Session Epoch #{data.policy.globalSessionEpoch} · TTL {data.policy.sessionTtlHours}h
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#070b14] p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Locked Accounts &amp; Keys</span>
              <Lock className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
              {data.lockedAccounts.length} <span className="text-sm font-normal text-slate-400">locked</span> ·{' '}
              {data.apiKeys.filter((k) => !k.revoked).length}{' '}
              <span className="text-sm font-normal text-slate-400">API keys</span>
            </div>
            <div className="mt-1 font-mono text-[11px] text-slate-400">
              Lockout after {data.policy.accountLockoutThreshold} fails / {data.policy.accountLockoutMinutes}m
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#070b14] p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Cross-Panel Custom Roles</span>
              <Layers className="h-4 w-4 text-violet-400" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
              {data.customRoles.length}
            </div>
            <div className="mt-1 font-mono text-[11px] text-slate-400">
              Owner · Head · IIG · MAC Reseller
            </div>
          </div>
        </div>

        {/* Sub-Tab Selector */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-800/80 pt-4">
          {(
            [
              { id: 'policies', label: 'Security Score & Policies', icon: ShieldCheck },
              {
                id: 'sessions',
                label: `Live Sessions & Lockouts (${activeSessionCount})`,
                icon: UserCheck,
              },
              {
                id: 'api-keys',
                label: `Scoped API Keys (${data.apiKeys.filter((k) => !k.revoked).length})`,
                icon: KeyRound,
              },
              {
                id: 'custom-roles',
                label: `All-Panel Role Studio (${data.customRoles.length})`,
                icon: Users,
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                  subTab === t.id
                    ? 'border-amber-400 bg-amber-500 text-slate-950'
                    : 'border-slate-700 bg-[#070b14] text-slate-300 hover:border-slate-500'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SUB-TAB 1: SECURITY SCORE & HARDENING POLICIES */}
      {subTab === 'policies' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#0d1424] p-5 lg:col-span-5">
            <h3 className="text-sm font-bold text-white">Automated Security Hardening Checklist</h3>
            <p className="text-xs text-slate-400">
              Turn on every recommendation below to reach a 100/100 (Grade A+) enterprise posture.
            </p>
            <div className="space-y-2.5 pt-1">
              {data.securityScore.checks.map((chk) => (
                <div
                  key={chk.label}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-xs ${
                    chk.passed
                      ? 'border-emerald-500/30 bg-emerald-950/20 text-emerald-100'
                      : 'border-amber-500/30 bg-amber-950/20 text-amber-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {chk.passed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                    )}
                    <span className="font-medium">{chk.label}</span>
                  </div>
                  <span className="font-mono text-[11px] font-bold tabular-nums">
                    +{chk.points} pts
                  </span>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleSavePolicy}
            className="space-y-4 rounded-2xl border border-slate-800 bg-[#0d1424] p-5 lg:col-span-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">Platform-Wide Security Governance Policy</h3>
                <p className="text-[11px] text-slate-400">
                  Updated by {data.policy.updatedBy} · {new Date(data.policy.updatedAt).toLocaleString()}
                </p>
              </div>
              <button
                type="submit"
                disabled={savingPolicy}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{savingPolicy ? 'Saving Policy...' : 'Save Security Policy'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block text-xs text-slate-300">
                Session TTL (Hours)
                <input
                  type="number"
                  min={1}
                  max={72}
                  value={draftPolicy.sessionTtlHours}
                  onChange={(e) =>
                    setDraftPolicy({ ...draftPolicy, sessionTtlHours: Number(e.target.value) || 12 })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Min Password Length
                <input
                  type="number"
                  min={4}
                  max={24}
                  value={draftPolicy.minPasswordLength}
                  onChange={(e) =>
                    setDraftPolicy({ ...draftPolicy, minPasswordLength: Number(e.target.value) || 6 })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Lockout Threshold (Fails)
                <input
                  type="number"
                  min={3}
                  max={20}
                  value={draftPolicy.accountLockoutThreshold}
                  onChange={(e) =>
                    setDraftPolicy({
                      ...draftPolicy,
                      accountLockoutThreshold: Number(e.target.value) || 8,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Lockout Duration (Min)
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={draftPolicy.accountLockoutMinutes}
                  onChange={(e) =>
                    setDraftPolicy({
                      ...draftPolicy,
                      accountLockoutMinutes: Number(e.target.value) || 15,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-800 bg-[#070b14] p-3 text-xs">
                <input
                  type="checkbox"
                  checked={draftPolicy.enforceStrongPasswords}
                  onChange={(e) =>
                    setDraftPolicy({ ...draftPolicy, enforceStrongPasswords: e.target.checked })
                  }
                  className="mt-0.5 accent-amber-400"
                />
                <div>
                  <div className="font-semibold text-white">Enforce Strong Passwords</div>
                  <div className="text-[11px] text-slate-400">
                    Require min 8 chars with letters &amp; numbers for all new staff/reseller passwords.
                  </div>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-800 bg-[#070b14] p-3 text-xs">
                <input
                  type="checkbox"
                  checked={draftPolicy.cspStrictEnabled}
                  onChange={(e) =>
                    setDraftPolicy({ ...draftPolicy, cspStrictEnabled: e.target.checked })
                  }
                  className="mt-0.5 accent-amber-400"
                />
                <div>
                  <div className="font-semibold text-white">Strict CSP &amp; Anti-XSS Headers</div>
                  <div className="text-[11px] text-slate-400">
                    Inject Content-Security-Policy &amp; Cross-Domain isolation headers on all routes.
                  </div>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-800 bg-[#070b14] p-3 text-xs">
                <input
                  type="checkbox"
                  checked={draftPolicy.require2faForAdmins}
                  onChange={(e) =>
                    setDraftPolicy({ ...draftPolicy, require2faForAdmins: e.target.checked })
                  }
                  className="mt-0.5 accent-amber-400"
                />
                <div>
                  <div className="font-semibold text-white">Admin 2FA Compliance Flag</div>
                  <div className="text-[11px] text-slate-400">
                    Enforce authenticator 2FA requirement across Master Owner &amp; Head Ops desks.
                  </div>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs ${
                  draftPolicy.maintenanceReadOnlyLockdown
                    ? 'border-rose-500/60 bg-rose-950/30'
                    : 'border-slate-800 bg-[#070b14]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={draftPolicy.maintenanceReadOnlyLockdown}
                  onChange={(e) =>
                    setDraftPolicy({ ...draftPolicy, maintenanceReadOnlyLockdown: e.target.checked })
                  }
                  className="mt-0.5 accent-rose-500"
                />
                <div>
                  <div className="font-semibold text-rose-300">
                    Emergency Read-Only Lockdown (503)
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Freeze all non-Master-Owner write/delete API mutations during incident response.
                  </div>
                </div>
              </label>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3.5">
              <div className="text-xs font-bold text-white">
                Panel Custom Role Creation Authority (Delegated by Master Owner)
              </div>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Choose which tenant portals can create their own custom sub-roles locally.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-3 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-1.5">
                  <input
                    type="checkbox"
                    checked={draftPolicy.allowPanelCustomRoles.head}
                    onChange={(e) =>
                      setDraftPolicy({
                        ...draftPolicy,
                        allowPanelCustomRoles: {
                          ...draftPolicy.allowPanelCustomRoles,
                          head: e.target.checked,
                        },
                      })
                    }
                    className="accent-cyan-400"
                  />
                  <span>Head / ISP Panel</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-1.5">
                  <input
                    type="checkbox"
                    checked={draftPolicy.allowPanelCustomRoles.iig}
                    onChange={(e) =>
                      setDraftPolicy({
                        ...draftPolicy,
                        allowPanelCustomRoles: {
                          ...draftPolicy.allowPanelCustomRoles,
                          iig: e.target.checked,
                        },
                      })
                    }
                    className="accent-violet-400"
                  />
                  <span>Multinational IIG Panel</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-1.5">
                  <input
                    type="checkbox"
                    checked={draftPolicy.allowPanelCustomRoles.macReseller}
                    onChange={(e) =>
                      setDraftPolicy({
                        ...draftPolicy,
                        allowPanelCustomRoles: {
                          ...draftPolicy.allowPanelCustomRoles,
                          macReseller: e.target.checked,
                        },
                      })
                    }
                    className="accent-emerald-400"
                  />
                  <span>MAC Reseller Panel</span>
                </label>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* SUB-TAB 2: ACTIVE SESSIONS & LOCKOUTS */}
      {subTab === 'sessions' && (
        <div className="space-y-6">
          {/* Locked Brute-Force Accounts */}
          <div className="rounded-2xl border border-slate-800 bg-[#0d1424] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Brute-Force Account Lockouts ({data.lockedAccounts.length})
                </h3>
                <p className="text-xs text-slate-400">
                  Accounts locked automatically after {data.policy.accountLockoutThreshold} consecutive wrong password attempts.
                </p>
              </div>
            </div>
            {data.lockedAccounts.length === 0 ? (
              <div className="mt-3 rounded-xl border border-slate-800 bg-[#070b14] p-4 text-xs text-slate-400">
                No accounts are currently locked due to failed logins.
              </div>
            ) : (
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {data.lockedAccounts.map((acc) => (
                  <div
                    key={acc.accountKey}
                    className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-950/20 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-rose-200">{acc.identifier}</div>
                      <div className="text-[11px] text-slate-300">
                        {acc.panelScope.toUpperCase()} · {acc.failures} fails · IP {acc.lastAttemptIp}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === acc.accountKey}
                      onClick={() => void handleUnlockAccount(acc.accountKey)}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      <Unlock className="h-3 w-3" />
                      <span>Unlock</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Active Sessions Registry + Panic Revoke */}
          <div className="rounded-2xl border border-slate-800 bg-[#0d1424] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Live Cross-Panel Sessions ({data.activeSessions.length})
                </h3>
                <p className="text-xs text-slate-400">
                  Instantly kick compromised staff sessions across Head, IIG, MAC Reseller, or Vendor Team.
                </p>
              </div>
              {!confirmPanic ? (
                <button
                  type="button"
                  onClick={() => setConfirmPanic(true)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-rose-500/50 bg-rose-500/15 px-3.5 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>Panic Logout All Non-Owner Sessions</span>
                </button>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-rose-500/60 bg-rose-950/60 px-3 py-1.5 text-xs">
                  <span className="font-semibold text-rose-200">Terminate all non-owner tokens?</span>
                  <button
                    type="button"
                    disabled={busyId === 'panic-all'}
                    onClick={() => void handlePanicLogoutAll()}
                    className="rounded bg-rose-500 px-2.5 py-1 font-bold text-white hover:bg-rose-400"
                  >
                    Confirm Kick All
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmPanic(false)}
                    className="rounded border border-slate-600 px-2 py-1 text-slate-300"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="py-2.5 pr-3">Panel</th>
                    <th className="py-2.5 pr-3">User / Code</th>
                    <th className="py-2.5 pr-3">Role Label</th>
                    <th className="py-2.5 pr-3">Source IP</th>
                    <th className="py-2.5 pr-3">Issued</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {data.activeSessions.map((ses) => {
                    const badge = PANEL_BADGE[ses.panelScope];
                    return (
                      <tr key={ses.jti} className="hover:bg-slate-900/50">
                        <td className="py-2.5 pr-3">
                          <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${badge.style}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-white">{ses.actorName}</div>
                          <div className="font-mono text-[11px] text-slate-400">{ses.employeeCode}</div>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-200">{ses.roleLabel}</td>
                        <td className="py-2.5 pr-3 font-mono text-slate-300">{ses.ip}</td>
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-400">
                          {new Date(ses.issuedAt).toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-3">
                          {ses.revoked ? (
                            <span className="font-mono text-[11px] font-bold text-rose-400">REVOKED</span>
                          ) : (
                            <span className="font-mono text-[11px] font-bold text-emerald-400">ACTIVE</span>
                          )}
                        </td>
                        <td className="py-2.5 text-right">
                          {!ses.revoked && (
                            <button
                              type="button"
                              disabled={busyId === ses.jti}
                              onClick={() => void handleRevokeSession(ses.jti)}
                              className="rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                            >
                              Kick Session
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {data.activeSessions.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-500">
                        No tracked sessions yet. New logins across any panel appear here in real time.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: SCOPED API KEYS */}
      {subTab === 'api-keys' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateApiKey}
            className="space-y-3.5 rounded-2xl border border-slate-800 bg-[#0d1424] p-5 lg:col-span-5"
          >
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <KeyRound className="h-4 w-4 text-amber-400" />
              <h3 className="text-sm font-bold text-white">Issue Scoped Automation API Key</h3>
            </div>
            <p className="text-xs text-slate-400">
              Issue SHA-256 hashed API tokens (`sk_fc_live_...`) for MikroTik/OLT sync, webhooks, or billing exports without exposing Master Owner passcodes.
            </p>
            <label className="block text-xs text-slate-300">
              Key Label / Purpose *
              <input
                type="text"
                required
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                placeholder="e.g. Dhaka Core RADIUS Sync"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs text-slate-300">
                Access Scope
                <select
                  value={keyScope}
                  onChange={(e) => setKeyScope(e.target.value as typeof keyScope)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white"
                >
                  <option value="noc-automation">NOC Automation</option>
                  <option value="billing-webhook">Billing Webhook</option>
                  <option value="read-only">Read-Only Telemetry</option>
                  <option value="full-admin">Full Admin Sync</option>
                </select>
              </label>
              <label className="block text-xs text-slate-300">
                Validity (Days)
                <input
                  type="number"
                  min={1}
                  max={3650}
                  value={keyDays}
                  onChange={(e) => setKeyDays(Number(e.target.value) || 180)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={creatingKey}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              <span>{creatingKey ? 'Generating...' : 'Generate Scoped API Key'}</span>
            </button>

            {revealedKey && (
              <div className="rounded-xl border border-emerald-500/50 bg-emerald-950/30 p-3.5 text-xs">
                <div className="font-bold text-emerald-300">
                  Copy Secret Key Now (Shown Only Once):
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-[#070b14] px-3 py-2 font-mono text-[11px] text-white">
                  <span className="truncate">{revealedKey}</span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(revealedKey);
                      setCopiedKey(true);
                    }}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded bg-emerald-500 px-2 py-1 text-[10px] font-bold text-slate-950"
                  >
                    {copiedKey ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            )}
          </form>

          <div className="rounded-2xl border border-slate-800 bg-[#0d1424] p-5 lg:col-span-7">
            <h3 className="text-sm font-bold text-white">
              Issued Platform API Keys ({data.apiKeys.length})
            </h3>
            <div className="mt-3 space-y-2.5">
              {data.apiKeys.map((k) => (
                <div
                  key={k.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#070b14] p-3.5 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{k.name}</span>
                      <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                        {k.scope}
                      </span>
                      {k.revoked ? (
                        <span className="font-mono text-[10px] font-bold text-rose-400">REVOKED</span>
                      ) : (
                        <span className="font-mono text-[10px] font-bold text-emerald-400">ACTIVE</span>
                      )}
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-400">
                      {k.prefix} · Expires {new Date(k.expiresAt).toLocaleDateString()} · By {k.createdBy}
                    </div>
                  </div>
                  {!k.revoked && (
                    <button
                      type="button"
                      disabled={busyId === k.id}
                      onClick={() => void handleRevokeApiKey(k.id)}
                      className="rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                    >
                      Revoke Key
                    </button>
                  )}
                </div>
              ))}
              {data.apiKeys.length === 0 && (
                <div className="rounded-xl border border-slate-800 bg-[#070b14] p-6 text-center text-xs text-slate-500">
                  No API keys issued yet. Generate one on the left when integrating external automation.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: CROSS-PANEL CUSTOM ROLE STUDIO */}
      {subTab === 'custom-roles' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <form
            onSubmit={handleCreateCustomRole}
            className="space-y-3.5 rounded-2xl border border-slate-800 bg-[#0d1424] p-5 xl:col-span-5"
          >
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <Plus className="h-4 w-4 text-amber-400" />
              <h3 className="text-sm font-bold text-white">Create Custom Role for Any Panel</h3>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Target Portal / Panel
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'master-owner', label: 'Master Owner Team' },
                    { id: 'head', label: 'Head / ISP Portal' },
                    { id: 'iig', label: 'Multinational IIG' },
                    { id: 'mac-reseller', label: 'MAC Reseller' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handlePanelChoiceChange(p.id)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
                      rolePanel === p.id
                        ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                        : 'border-slate-800 bg-[#070b14] text-slate-400 hover:text-white'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs text-slate-300">
                Role Title *
                <input
                  type="text"
                  required
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="e.g. Subsea Compliance Lead"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Role Code Prefix
                <input
                  type="text"
                  value={roleCode}
                  onChange={(e) => setRoleCode(e.target.value.toUpperCase())}
                  placeholder="e.g. SUB-COMP"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-cyan-300"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs text-slate-300">
                Department
                <input
                  type="text"
                  value={roleDept}
                  onChange={(e) => setRoleDept(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white"
                />
              </label>
              {rolePanel === 'head' ? (
                <label className="block text-xs text-slate-300">
                  Target Route Portal
                  <select
                    value={headBasePortal}
                    onChange={(e) => setHeadBasePortal(e.target.value as PortalRole)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white"
                  >
                    <option value="admin">/system-engr (System Admin)</option>
                    <option value="system">/head (Head of Ops)</option>
                    <option value="noc">/noc (NOC Operations)</option>
                    <option value="engineer">/engineer (Field Engineer)</option>
                    <option value="callcenter">/call-center (Support Desk)</option>
                    <option value="marketing">/marketing (Sales &amp; KAM)</option>
                    <option value="reseller">/reseller (MAC Reseller)</option>
                  </select>
                </label>
              ) : (
                <label className="block text-xs text-slate-300">
                  Clearance Tier
                  <select
                    value={roleClearance}
                    onChange={(e) => setRoleClearance(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white"
                  >
                    <option value="L4 Executive">L4 Executive</option>
                    <option value="L3 Management">L3 Management</option>
                    <option value="L2 Operations">L2 Operations</option>
                    <option value="L1 Partner">L1 Partner</option>
                  </select>
                </label>
              )}
            </div>

            {rolePanel === 'master-owner' && (
              <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3">
                <div className="mb-2 text-[11px] font-bold uppercase text-amber-300">
                  Allowed Master Owner Console Tabs ({roleTabs.length})
                </div>
                <div className="grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto text-[11px]">
                  {MASTER_OWNER_TAB_CHOICES.map((tb) => (
                    <label
                      key={tb.id}
                      className="flex cursor-pointer items-center gap-1.5 rounded border border-slate-800 px-2 py-1 text-slate-300"
                    >
                      <input
                        type="checkbox"
                        checked={roleTabs.includes(tb.id)}
                        onChange={() => setRoleTabs((prev) => toggleStr(prev, tb.id))}
                        className="accent-amber-400"
                      />
                      <span className="truncate">{tb.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3">
              <div className="mb-2 text-[11px] font-bold uppercase text-cyan-300">
                Permissions for {PANEL_BADGE[rolePanel].label} ({rolePerms.length})
              </div>
              <div className="grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                {rolePanel === 'head' &&
                  data.catalogs.headPermissions.map((permKey) => (
                    <label
                      key={permKey}
                      className="flex cursor-pointer items-center gap-2 rounded border border-slate-800 px-2 py-1.5 text-[11px] text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={rolePerms.includes(permKey)}
                        onChange={() => setRolePerms((prev) => toggleStr(prev, permKey))}
                        className="accent-cyan-400"
                      />
                      <span className="font-mono">{permKey}</span>
                    </label>
                  ))}
                {rolePanel === 'iig' &&
                  data.catalogs.iigPermissions.map((perm) => (
                    <label
                      key={perm.key}
                      className="flex cursor-pointer items-center gap-2 rounded border border-slate-800 px-2 py-1.5 text-[11px] text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={rolePerms.includes(perm.key)}
                        onChange={() => setRolePerms((prev) => toggleStr(prev, perm.key))}
                        className="accent-violet-400"
                      />
                      <span className="truncate">{perm.label}</span>
                    </label>
                  ))}
                {rolePanel === 'mac-reseller' &&
                  data.catalogs.resellerPermissions.map((perm) => (
                    <label
                      key={perm.key}
                      className="flex cursor-pointer items-center gap-2 rounded border border-slate-800 px-2 py-1.5 text-[11px] text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={rolePerms.includes(perm.key)}
                        onChange={() => setRolePerms((prev) => toggleStr(prev, perm.key))}
                        className="accent-emerald-400"
                      />
                      <span className="truncate">{perm.label}</span>
                    </label>
                  ))}
                {rolePanel === 'master-owner' &&
                  data.catalogs.masterOwnerPermissions.map((perm) => (
                    <label
                      key={perm.key}
                      className="flex cursor-pointer items-center gap-2 rounded border border-slate-800 px-2 py-1.5 text-[11px] text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={rolePerms.includes(perm.key)}
                        onChange={() => setRolePerms((prev) => toggleStr(prev, perm.key))}
                        className="accent-amber-400"
                      />
                      <span className="truncate">{perm.label}</span>
                    </label>
                  ))}
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={roleLocked}
                onChange={(e) => setRoleLocked(e.target.checked)}
                className="accent-amber-400"
              />
              <span>Lock Role (Prevent Tenant Admins from editing or deleting this role)</span>
            </label>

            <button
              type="submit"
              disabled={creatingRole}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              <span>{creatingRole ? 'Provisioning Role...' : 'Create Cross-Panel Role'}</span>
            </button>
          </form>

          <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#0d1424] p-5 xl:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Unified Role Registry ({filteredRoles.length})
                </h3>
                <p className="text-xs text-slate-400">
                  Roles governed across Master Owner, Head/ISP, Multinational IIG, and MAC Reseller.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'master-owner', 'head', 'iig', 'mac-reseller'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setPanelFilter(f)}
                    className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                      panelFilter === f
                        ? 'bg-amber-500 text-slate-950'
                        : 'border border-slate-700 bg-[#070b14] text-slate-300'
                    }`}
                  >
                    {f === 'all' ? 'All' : PANEL_BADGE[f].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {filteredRoles.map((role) => {
                const badge = PANEL_BADGE[role.panelScope];
                return (
                  <div
                    key={`${role.panelScope}-${role.id}`}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-800 bg-[#070b14] p-3.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${badge.style}`}>
                          {badge.label}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-cyan-300">
                          {role.roleCode}
                        </span>
                        <span className="font-bold text-white">{role.title}</span>
                        {role.lockedByMasterOwner && (
                          <span className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                            <Lock className="h-2.5 w-2.5" />
                            Locked
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {role.department} · {role.permissions.length} perms
                        {role.basePortalRole ? ` · Route /${role.basePortalRole}` : ''}
                        {role.allowedTabs ? ` · ${role.allowedTabs.length} owner tabs` : ''} · By {role.createdBy}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {role.permissions.slice(0, 6).map((p) => (
                          <span
                            key={p}
                            className="rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
                          >
                            {p}
                          </span>
                        ))}
                        {role.permissions.length > 6 && (
                          <span className="font-mono text-[10px] text-slate-500">
                            +{role.permissions.length - 6} more
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === role.id}
                        onClick={() => void handleToggleLockRole(role)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-amber-400/50"
                      >
                        {role.lockedByMasterOwner ? (
                          <>
                            <Unlock className="h-3 w-3 text-amber-300" />
                            <span>Unlock</span>
                          </>
                        ) : (
                          <>
                            <Lock className="h-3 w-3 text-slate-400" />
                            <span>Lock</span>
                          </>
                        )}
                      </button>
                      {(role.panelScope !== 'iig' || role.id.startsWith('iig_')) && (
                        <button
                          type="button"
                          disabled={busyId === role.id}
                          onClick={() => void handleDeleteCustomRole(role)}
                          className="rounded border border-rose-500/40 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                          title="Delete Custom Role"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
