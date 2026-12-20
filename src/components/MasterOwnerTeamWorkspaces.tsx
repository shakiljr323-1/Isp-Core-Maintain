import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Headphones,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  Unlock,
  UserPlus,
  Users,
  Wrench,
} from 'lucide-react';
import {
  masterOwnerApi,
  type CustomPanelRole,
  type SaasLicenseOrderRecord,
  type VendorHelpdeskCategory,
  type VendorHelpdeskPriority,
  type VendorHelpdeskStatus,
  type VendorHelpdeskTicket,
  type VendorOnboardingChecklist,
  type VendorOnboardingJob,
  type VendorStaffMember,
  type VendorStaffRole,
  type VendorTeamActivityRecord,
} from '../api/client';
import type { SaasSubscriptionInvoice } from '../types';

const ROLE_META: Record<
  VendorStaffRole,
  { label: string; short: string; access: string; accent: string }
> = {
  accounts: {
    label: 'Accounts & Billing Team',
    short: 'ACCOUNTS',
    access: 'License Orders, TrxID Verification, SaaS Invoices, Single Reseller Billing & Analytics',
    accent: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10',
  },
  marketing: {
    label: 'Marketing & Sales Team',
    short: 'MARKETING',
    access: 'Demo Leads Desk, Sales CRM Hub, 7-Day Demo Links, Presentation Deck & Reseller Store',
    accent: 'text-sky-300 border-sky-500/40 bg-sky-500/10',
  },
  installer: {
    label: 'Installer / Onboarding Team',
    short: 'INSTALLER',
    access: '6-Stage ISP Go-Live Checklist, Express Migration Wizard & White-Label Live Preview',
    accent: 'text-amber-300 border-amber-500/40 bg-amber-500/10',
  },
  helpdesk: {
    label: 'Vendor Helpdesk Team',
    short: 'HELPDESK',
    access: 'B2B ISP Support Tickets, Live Replies, SLA Tracking & Owner Playbook / SOP',
    accent: 'text-violet-300 border-violet-500/40 bg-violet-500/10',
  },
};

function fmtDate(iso?: string): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// ============================================================================
// 1. MASTER OWNER TEAM ACCESS & CREDENTIALS MANAGER (SUPER-OWNER ONLY)
// ============================================================================
export const MasterOwnerTeamAccessManager: React.FC<{
  token: string;
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ token, onNotify }) => {
  const [loading, setLoading] = useState(true);
  const [staff, setStaff] = useState<VendorStaffMember[]>([]);
  const [activityLogs, setActivityLogs] = useState<VendorTeamActivityRecord[]>([]);
  const [roleFilter, setRoleFilter] = useState<'all' | VendorStaffRole>('all');

  // Create form
  const [teamRole, setTeamRole] = useState<VendorStaffRole>('accounts');
  const [customRoles, setCustomRoles] = useState<CustomPanelRole[]>([]);
  const [customRoleId, setCustomRoleId] = useState('');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [creating, setCreating] = useState(false);

  // Inline password setter per staff row
  const [editingPwId, setEditingPwId] = useState<string | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [res, rolesRes] = await Promise.all([
        masterOwnerApi.getVendorTeam(token),
        masterOwnerApi.getCustomRoles(token).catch(() => ({ customRoles: [] as CustomPanelRole[] })),
      ]);
      setStaff(res.staff);
      setActivityLogs(res.activityLogs);
      setCustomRoles(rolesRes.customRoles.filter((r) => r.panelScope === 'master-owner'));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load vendor team.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [token]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await masterOwnerApi.createVendorStaff(token, {
        teamRole,
        customRoleId: customRoleId || undefined,
        username: username.trim(),
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        password: password.trim(),
      });
      onNotify(res.message);
      setCustomRoleId('');
      setUsername('');
      setFullName('');
      setPhone('');
      setEmail('');
      setPassword('');
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create staff account.', true);
    } finally {
      setCreating(false);
    }
  };

  const handleSetPassword = async (id: string) => {
    if (newPasswordInput.trim().length < 6) {
      onNotify('Password must be at least 6 characters.', true);
      return;
    }
    setBusyId(id);
    try {
      const res = await masterOwnerApi.resetVendorStaffPassword(token, id, newPasswordInput.trim());
      onNotify(res.message);
      setEditingPwId(null);
      setNewPasswordInput('');
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to set password.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleLock = async (member: VendorStaffMember) => {
    setBusyId(member.id);
    try {
      const res = await masterOwnerApi.toggleVendorStaffStatus(token, member.id, !member.active);
      onNotify(res.message);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update status.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (member: VendorStaffMember) => {
    setBusyId(member.id);
    try {
      const res = await masterOwnerApi.deleteVendorStaff(token, member.id);
      onNotify(res.message);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete staff account.', true);
    } finally {
      setBusyId(null);
    }
  };

  const visibleStaff =
    roleFilter === 'all' ? staff : staff.filter((member) => member.teamRole === roleFilter);

  return (
    <div className="space-y-6">
      {/* Header & Role Matrix */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1527] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
              <ShieldCheck className="h-4 w-4" />
              Master Owner Team Access Control
            </div>
            <h2 className="mt-1 text-lg font-bold text-white">
              4 Vendor Team Roles — User ID &amp; Password Control
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Create logins, set or reset passwords, and instantly lock access. Team staff sign in at{' '}
              <span className="font-mono text-amber-300">/master-owner</span> using the &ldquo;Team Staff Login&rdquo; tab.
              Secrets Vault, Kill-Switch &amp; License Keys remain strictly locked to Master Owner.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* 4 Role Permission Cards */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {(['accounts', 'marketing', 'installer', 'helpdesk'] as VendorStaffRole[]).map((roleKey) => {
            const meta = ROLE_META[roleKey];
            const count = staff.filter((s) => s.teamRole === roleKey).length;
            const ready = staff.filter((s) => s.teamRole === roleKey && s.active && s.hasPassword).length;
            return (
              <div
                key={roleKey}
                className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${meta.accent}`}>
                    {meta.short}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-slate-300">
                    {ready}/{count} ready
                  </span>
                </div>
                <div className="mt-2 text-sm font-semibold text-white">{meta.label}</div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{meta.access}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Create Staff Account Form + Staff Directory */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <form
          onSubmit={handleCreate}
          className="xl:col-span-4 rounded-xl border border-slate-800 bg-[#0d1527] p-5 space-y-3.5"
        >
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <UserPlus className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">Create New Staff Account</h3>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Team Role
            </label>
            <select
              value={teamRole}
              onChange={(e) => setTeamRole(e.target.value as VendorStaffRole)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
            >
              <option value="accounts">Accounts &amp; Billing Team</option>
              <option value="marketing">Marketing &amp; Sales Team</option>
              <option value="installer">Installer / Onboarding Team</option>
              <option value="helpdesk">Vendor Helpdesk Team</option>
            </select>
          </div>

          {customRoles.length > 0 && (
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Custom Master Owner Role (Optional)
              </label>
              <select
                value={customRoleId}
                onChange={(e) => setCustomRoleId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-amber-200 focus:border-amber-500 focus:outline-none"
              >
                <option value="">Use Default Team Tabs</option>
                {customRoles.map((cr) => (
                  <option key={cr.id} value={cr.id}>
                    {cr.roleCode}: {cr.title} ({cr.allowedTabs?.length || 0} tabs)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                User ID (Login)
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. acc.kamal"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Password (min 6)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Set secure password"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Staff full name"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Phone
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+88017..."
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@domain.com"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {creating ? 'Creating Account...' : 'Create Staff Login'}
          </button>
        </form>

        {/* Staff Directory Table */}
        <div className="xl:col-span-8 rounded-xl border border-slate-800 bg-[#0d1527] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-amber-400" />
              <h3 className="text-sm font-bold text-white">Vendor Team Accounts ({visibleStaff.length})</h3>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'accounts', 'marketing', 'installer', 'helpdesk'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRoleFilter(key)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    roleFilter === key
                      ? 'bg-amber-500 text-slate-950'
                      : 'border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {key === 'all' ? 'All Roles' : ROLE_META[key].short}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 divide-y divide-slate-800/80">
            {visibleStaff.map((member) => {
              const meta = ROLE_META[member.teamRole];
              const isEditingPw = editingPwId === member.id;
              return (
                <div key={member.id} className="py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-white">{member.fullName}</span>
                        <span className="font-mono text-xs text-amber-300">@{member.username}</span>
                        <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${meta.accent}`}>
                          {meta.short}
                        </span>
                        {member.customRoleTitle && (
                          <span className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
                            {member.customRoleTitle}
                          </span>
                        )}
                        {!member.active ? (
                          <span className="rounded border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                            LOCKED
                          </span>
                        ) : !member.hasPassword ? (
                          <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                            SET PASSWORD TO ACTIVATE
                          </span>
                        ) : (
                          <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                        <span className="font-mono">{member.phone || 'No phone'}</span>
                        <span>{member.email || 'No email'}</span>
                        <span className="font-mono">Last login: {fmtDate(member.lastLoginAt)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPwId(isEditingPw ? null : member.id);
                          setNewPasswordInput('');
                        }}
                        className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        {member.hasPassword ? 'Reset Password' : 'Set Password'}
                      </button>

                      <button
                        type="button"
                        disabled={busyId === member.id}
                        onClick={() => void handleToggleLock(member)}
                        className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold ${
                          member.active
                            ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                            : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                        }`}
                      >
                        {member.active ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                        {member.active ? 'Lock' : 'Unlock'}
                      </button>

                      <button
                        type="button"
                        disabled={busyId === member.id}
                        onClick={() => void handleDelete(member)}
                        className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>

                  {isEditingPw && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/30 bg-slate-950 p-3">
                      <input
                        type="password"
                        value={newPasswordInput}
                        onChange={(e) => setNewPasswordInput(e.target.value)}
                        placeholder={`New password for @${member.username} (min 6 chars)`}
                        className="min-w-[220px] flex-1 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={busyId === member.id}
                        onClick={() => void handleSetPassword(member.id)}
                        className="whitespace-nowrap shrink-0 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                      >
                        Save Password
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPwId(null)}
                        className="whitespace-nowrap shrink-0 rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Team Activity Log */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1527] p-5">
        <h3 className="text-sm font-bold text-white">Vendor Team Audit &amp; Activity Log</h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2 pr-4">Time</th>
                <th className="py-2 pr-4">Actor</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Target</th>
                <th className="py-2">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {activityLogs.slice(0, 20).map((log) => (
                <tr key={log.id} className="text-slate-300">
                  <td className="py-2 pr-4 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                    {fmtDate(log.createdAt)}
                  </td>
                  <td className="py-2 pr-4 font-semibold text-white whitespace-nowrap">{log.actorName}</td>
                  <td className="py-2 pr-4 font-mono text-[11px] uppercase text-amber-300 whitespace-nowrap">
                    {log.teamRole}
                  </td>
                  <td className="py-2 pr-4 whitespace-nowrap">{log.action}</td>
                  <td className="py-2 pr-4 font-mono text-slate-200 whitespace-nowrap">{log.target}</td>
                  <td className="py-2 text-slate-400">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. ACCOUNTS TEAM DESK (SAAS LICENSE ORDERS & TENANT BILLING)
// ============================================================================
export const VendorAccountsDesk: React.FC<{
  token: string;
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ token, onNotify }) => {
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<SaasLicenseOrderRecord[]>([]);
  const [invoices, setInvoices] = useState<SaasSubscriptionInvoice[]>([]);
  const [summary, setSummary] = useState({
    totalOrders: 0,
    pendingVerification: 0,
    verifiedOrders: 0,
    orderValueBdt: 0,
    activeTenantMrrBdt: 0,
  });
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await masterOwnerApi.getVendorAccountsOrders(token);
      setOrders(res.orders);
      setInvoices(res.invoices);
      setSummary(res.summary);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load accounts data.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [token]);

  const handleOrderStatus = async (
    id: string,
    status: 'Pending Verification' | 'Payment Verified' | 'Provisioned' | 'Cancelled'
  ) => {
    setBusyId(id);
    try {
      const res = await masterOwnerApi.updateVendorAccountsOrderStatus(token, id, status);
      const extras: string[] = [];
      if (res.provisionedTenant?.companyName) {
        extras.push(`Tenant: ${res.provisionedTenant.companyName}`);
      }
      if (res.issuedLicense?.licenseKey) {
        extras.push(`Key: ${res.issuedLicense.licenseKey}`);
      }
      if (res.onboardingJob?.jobCode) {
        extras.push(`Job: ${res.onboardingJob.jobCode}`);
      }
      onNotify(extras.length > 0 ? `${res.message} · ${extras.join(' | ')}` : res.message);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update order status.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleInvoiceStatus = async (id: string, status: 'Paid' | 'Grace Period' | 'Unpaid') => {
    setBusyId(id);
    try {
      const res = await masterOwnerApi.updateSaasInvoiceStatus(token, id, status);
      onNotify(res.message);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update invoice.', true);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0d1527] p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Active Tenant MRR
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-400">
            ৳{summary.activeTenantMrrBdt.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0d1527] p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Pending TrxID Verification
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-400">
            {summary.pendingVerification}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0d1527] p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Verified / Provisioned Orders
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-sky-400">
            {summary.verifiedOrders}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0d1527] p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Pipeline Order Value
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
            ৳{summary.orderValueBdt.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Incoming SaaS License Orders */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1527] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">
              Incoming SaaS License Orders (Demo Checkout Verification)
            </h3>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2 pr-3">Order Code</th>
                <th className="py-2 pr-3">ISP Client</th>
                <th className="py-2 pr-3">Package</th>
                <th className="py-2 pr-3">Payment / TrxID</th>
                <th className="py-2 pr-3">Payable</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {orders.map((ord) => (
                <tr key={ord.id} className="text-slate-200">
                  <td className="py-3 pr-3 font-mono font-bold text-amber-300 whitespace-nowrap">
                    {ord.orderNo}
                  </td>
                  <td className="py-3 pr-3">
                    <div className="font-semibold text-white">{ord.companyName}</div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {ord.ownerName} • {ord.phone}
                    </div>
                  </td>
                  <td className="py-3 pr-3 whitespace-nowrap">
                    <div>{ord.planName}</div>
                    <div className="text-[11px] text-slate-400">{ord.billingCycle}</div>
                  </td>
                  <td className="py-3 pr-3">
                    <div className="font-semibold text-slate-200">{ord.paymentMethod}</div>
                    <div className="font-mono text-[11px] text-emerald-300">{ord.trxId || 'Callback'}</div>
                  </td>
                  <td className="py-3 pr-3 font-mono font-bold tabular-nums whitespace-nowrap">
                    ৳{ord.payableBdt.toLocaleString()}
                  </td>
                  <td className="py-3 pr-3 whitespace-nowrap">
                    <span
                      className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                        ord.status === 'Provisioned'
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : ord.status === 'Payment Verified'
                          ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                          : ord.status === 'Cancelled'
                          ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                          : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {ord.status}
                    </span>
                  </td>
                  <td className="py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ord.status === 'Pending Verification' && (
                        <button
                          type="button"
                          disabled={busyId === ord.id}
                          onClick={() => void handleOrderStatus(ord.id, 'Payment Verified')}
                          className="whitespace-nowrap shrink-0 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                        >
                          Verify TrxID
                        </button>
                      )}
                      {ord.status === 'Payment Verified' && (
                        <button
                          type="button"
                          disabled={busyId === ord.id}
                          onClick={() => void handleOrderStatus(ord.id, 'Provisioned')}
                          className="whitespace-nowrap shrink-0 rounded bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-500"
                        >
                          Mark Provisioned
                        </button>
                      )}
                      {ord.status !== 'Cancelled' && ord.status !== 'Provisioned' && (
                        <button
                          type="button"
                          disabled={busyId === ord.id}
                          onClick={() => void handleOrderStatus(ord.id, 'Cancelled')}
                          className="whitespace-nowrap shrink-0 rounded border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tenant Subscription VAT Invoices */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1527] p-5">
        <h3 className="text-sm font-bold text-white">Tenant SaaS Subscription Invoices ({invoices.length})</h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2 pr-3">Invoice</th>
                <th className="py-2 pr-3">ISP Tenant</th>
                <th className="py-2 pr-3">Period</th>
                <th className="py-2 pr-3">Total (incl. VAT)</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {invoices.slice(0, 12).map((inv) => (
                <tr key={inv.id} className="text-slate-200">
                  <td className="py-2.5 pr-3 font-mono font-semibold text-amber-300">{inv.invoiceNo}</td>
                  <td className="py-2.5 pr-3 font-semibold text-white">{inv.tenantName}</td>
                  <td className="py-2.5 pr-3 text-slate-400">{inv.billingPeriod}</td>
                  <td className="py-2.5 pr-3 font-mono tabular-nums">৳{inv.totalBdt.toLocaleString()}</td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                        inv.status === 'Paid'
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : inv.status === 'Grace Period'
                          ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                          : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {inv.status}
                    </span>
                  </td>
                  <td className="py-2.5">
                    {inv.status !== 'Paid' && (
                      <button
                        type="button"
                        disabled={busyId === inv.id}
                        onClick={() => void handleInvoiceStatus(inv.id, 'Paid')}
                        className="whitespace-nowrap shrink-0 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                      >
                        Mark Paid
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. INSTALLER / ONBOARDING TEAM DESK (6-STAGE ISP GO-LIVE CHECKLIST)
// ============================================================================
const ONBOARDING_STEPS: Array<{ key: keyof VendorOnboardingChecklist; label: string }> = [
  { key: 'domainSslReady', label: '1. Custom Domain & SSL Active' },
  { key: 'brandingApplied', label: '2. ISP Logo & Brand Theme Set' },
  { key: 'mikrotikRadiusLinked', label: '3. MikroTik / RADIUS UDP 1812 Linked' },
  { key: 'oltSnmpVerified', label: '4. OLT SNMP / Optical Verified' },
  { key: 'csvMigrated', label: '5. Subscriber CSV Migrated' },
  { key: 'adminTrained', label: '6. ISP Admin Training Handover' },
];

export const VendorInstallerDesk: React.FC<{
  token: string;
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ token, onNotify }) => {
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<VendorOnboardingJob[]>([]);
  const [tenantCompany, setTenantCompany] = useState('');
  const [customDomain, setCustomDomain] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [planName, setPlanName] = useState('Growth ISP');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadJobs = async () => {
    setLoading(true);
    try {
      const res = await masterOwnerApi.getVendorOnboarding(token);
      setJobs(res.jobs);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load onboarding jobs.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadJobs();
  }, [token]);

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await masterOwnerApi.createVendorOnboarding(token, {
        tenantCompany,
        customDomain,
        contactName,
        contactPhone,
        planName,
        notes,
      });
      onNotify(res.message);
      setTenantCompany('');
      setCustomDomain('');
      setContactName('');
      setContactPhone('');
      setNotes('');
      await loadJobs();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create onboarding job.', true);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStep = async (job: VendorOnboardingJob, stepKey: keyof VendorOnboardingChecklist) => {
    try {
      const res = await masterOwnerApi.updateVendorOnboarding(token, job.id, {
        checklist: { [stepKey]: !job.checklist[stepKey] },
      });
      setJobs((prev) => prev.map((j) => (j.id === job.id ? res.job : j)));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update checklist.', true);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <form
        onSubmit={handleCreateJob}
        className="xl:col-span-4 rounded-xl border border-slate-800 bg-[#0d1527] p-5 space-y-3"
      >
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <Wrench className="h-4 w-4 text-amber-400" />
          <h3 className="text-sm font-bold text-white">New ISP Installation Job</h3>
        </div>
        <input
          type="text"
          required
          value={tenantCompany}
          onChange={(e) => setTenantCompany(e.target.value)}
          placeholder="ISP Company Name *"
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
        />
        <input
          type="text"
          value={customDomain}
          onChange={(e) => setCustomDomain(e.target.value)}
          placeholder="Custom Domain (e.g. billing.isp.net)"
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
        />
        <div className="grid grid-cols-2 gap-2.5">
          <input
            type="text"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Contact Person"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
          />
          <input
            type="text"
            required
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            placeholder="Phone *"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>
        <select
          value={planName}
          onChange={(e) => setPlanName(e.target.value)}
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
        >
          <option value="Starter ISP">Starter ISP</option>
          <option value="Growth ISP">Growth ISP</option>
          <option value="Enterprise ISP">Enterprise ISP</option>
          <option value="NTTN Carrier">NTTN Carrier</option>
        </select>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="MikroTik / OLT / Migration notes..."
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={saving}
          className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {saving ? 'Scheduling...' : 'Create 6-Stage Checklist'}
        </button>
      </form>

      <div className="xl:col-span-8 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">Active ISP Onboarding Queue ({jobs.length})</h3>
          </div>
          <button
            type="button"
            onClick={() => void loadJobs()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {jobs.map((job) => {
          const doneCount = ONBOARDING_STEPS.filter((s) => job.checklist[s.key]).length;
          const pct = Math.round((doneCount / 6) * 100);
          return (
            <div key={job.id} className="rounded-xl border border-slate-800 bg-[#0d1527] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-amber-300">{job.jobCode}</span>
                    <span className="text-sm font-bold text-white">{job.tenantCompany}</span>
                    <span className="font-mono text-xs text-sky-300">{job.customDomain}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {job.planName} • {job.contactName} ({job.contactPhone}) • Engineer: {job.assignedTo}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold tabular-nums text-white">{pct}%</span>
                  <span
                    className={`rounded border px-2 py-0.5 text-[11px] font-bold ${
                      job.status === 'Completed'
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : job.status === 'In Progress'
                        ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                        : 'border-slate-700 bg-slate-900 text-slate-300'
                    }`}
                  >
                    {job.status}
                  </span>
                </div>
              </div>

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-all ${
                    pct === 100 ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {ONBOARDING_STEPS.map((step) => {
                  const checked = job.checklist[step.key];
                  return (
                    <button
                      key={step.key}
                      type="button"
                      onClick={() => void handleToggleStep(job, step.key)}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${
                        checked
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                          : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 ${
                          checked ? 'text-emerald-400' : 'text-slate-600'
                        }`}
                      />
                      <span className="truncate">{step.label}</span>
                    </button>
                  );
                })}
              </div>

              {job.notes && (
                <p className="mt-3 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-[11px] text-slate-300">
                  {job.notes}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 4. VENDOR HELPDESK TEAM DESK (B2B ISP SUPPORT TICKETS)
// ============================================================================
export const VendorHelpdeskDesk: React.FC<{
  token: string;
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ token, onNotify }) => {
  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState<VendorHelpdeskTicket[]>([]);
  const [tenantCompany, setTenantCompany] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [category, setCategory] = useState<VendorHelpdeskCategory>('RADIUS / MikroTik');
  const [priority, setPriority] = useState<VendorHelpdeskPriority>('High');
  const [subject, setSubject] = useState('');
  const [creating, setCreating] = useState(false);

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const loadTickets = async () => {
    setLoading(true);
    try {
      const res = await masterOwnerApi.getVendorHelpdesk(token);
      setTickets(res.tickets);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load helpdesk tickets.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTickets();
  }, [token]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await masterOwnerApi.createVendorHelpdesk(token, {
        tenantCompany,
        contactName,
        contactPhone,
        category,
        priority,
        subject,
      });
      onNotify(res.message);
      setTenantCompany('');
      setContactName('');
      setContactPhone('');
      setSubject('');
      await loadTickets();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to log ticket.', true);
    } finally {
      setCreating(false);
    }
  };

  const handleReply = async (ticketId: string) => {
    const msg = (replyDrafts[ticketId] || '').trim();
    if (!msg) return;
    try {
      const res = await masterOwnerApi.replyVendorHelpdesk(token, ticketId, msg);
      setTickets((prev) => prev.map((t) => (t.id === ticketId ? res.ticket : t)));
      setReplyDrafts((prev) => ({ ...prev, [ticketId]: '' }));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to post reply.', true);
    }
  };

  const handleStatusChange = async (ticketId: string, status: VendorHelpdeskStatus) => {
    try {
      const res = await masterOwnerApi.updateVendorHelpdeskStatus(token, ticketId, status);
      setTickets((prev) => prev.map((t) => (t.id === ticketId ? res.ticket : t)));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update status.', true);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <form
        onSubmit={handleCreate}
        className="xl:col-span-4 rounded-xl border border-slate-800 bg-[#0d1527] p-5 space-y-3"
      >
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <Headphones className="h-4 w-4 text-violet-400" />
          <h3 className="text-sm font-bold text-white">Log B2B ISP Support Ticket</h3>
        </div>
        <input
          type="text"
          required
          value={tenantCompany}
          onChange={(e) => setTenantCompany(e.target.value)}
          placeholder="ISP Tenant Name *"
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
        />
        <div className="grid grid-cols-2 gap-2.5">
          <input
            type="text"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Caller / NOC Name"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
          />
          <input
            type="text"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            placeholder="Phone"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as VendorHelpdeskCategory)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-violet-500 focus:outline-none"
          >
            <option value="RADIUS / MikroTik">RADIUS / MikroTik</option>
            <option value="OLT / Optical">OLT / Optical</option>
            <option value="Billing / Payment">Billing / Payment</option>
            <option value="Domain / SSL">Domain / SSL</option>
            <option value="General Support">General Support</option>
          </select>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as VendorHelpdeskPriority)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-violet-500 focus:outline-none"
          >
            <option value="Critical">Critical (2h SLA)</option>
            <option value="High">High (6h SLA)</option>
            <option value="Normal">Normal (12h SLA)</option>
          </select>
        </div>
        <textarea
          rows={3}
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Describe technical issue or request *"
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={creating}
          className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-violet-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-violet-500 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {creating ? 'Creating Ticket...' : 'Create Support Ticket'}
        </button>
      </form>

      <div className="xl:col-span-8 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">B2B ISP Helpdesk Queue ({tickets.length})</h3>
          <button
            type="button"
            onClick={() => void loadTickets()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {tickets.map((t) => (
          <div key={t.id} className="rounded-xl border border-slate-800 bg-[#0d1527] p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-violet-300">{t.ticketNo}</span>
                  <span
                    className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                      t.priority === 'Critical'
                        ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                        : t.priority === 'High'
                        ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                        : 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                    }`}
                  >
                    {t.priority.toUpperCase()}
                  </span>
                  <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-300">
                    {t.category}
                  </span>
                </div>
                <h4 className="mt-1.5 text-sm font-bold text-white">{t.subject}</h4>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {t.tenantCompany} • {t.contactName} ({t.contactPhone}) • SLA Due:{' '}
                  <span className="font-mono text-slate-300">{fmtDate(t.slaDueAt)}</span>
                </div>
              </div>

              <select
                value={t.status}
                onChange={(e) => void handleStatusChange(t.id, e.target.value as VendorHelpdeskStatus)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-white focus:border-violet-500 focus:outline-none"
              >
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Waiting on ISP">Waiting on ISP</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>

            {t.replies.length > 0 && (
              <div className="mt-3 space-y-2 border-t border-slate-800 pt-3">
                {t.replies.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-lg border border-slate-800/80 bg-slate-950/70 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-semibold text-violet-300">{r.authorName}</span>
                      <span className="font-mono">{fmtDate(r.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-slate-200">{r.message}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-3 flex items-center gap-2">
              <input
                type="text"
                value={replyDrafts[t.id] || ''}
                onChange={(e) =>
                  setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                }
                placeholder="Write support update or resolution note..."
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleReply(t.id)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-500"
              >
                <Send className="h-3.5 w-3.5" />
                Reply
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
