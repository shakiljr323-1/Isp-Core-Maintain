import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  EyeOff,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import { ispApi } from '../api/client';
import {
  PortalRole,
  RoleFeatureOverride,
  RoleFeatureOverridesMap,
  StaffPermission,
} from '../types';
import { ENTERPRISE_NAV_GROUPS } from './EnterpriseSidebar';

interface HeadRoleFeatureStudioProps {
  token: string;
  initialOverrides?: RoleFeatureOverridesMap;
  onUpdated?: (next: RoleFeatureOverridesMap) => void;
  onNotify: (msg: string) => void;
}

const MANAGEABLE_ROLES: Array<{ role: PortalRole; label: string; route: string; hint: string }> = [
  { role: 'admin', label: 'System Admin', route: '/admin', hint: 'Core routers, OLTs, POPs & ops' },
  { role: 'accounts', label: 'Accounts Team', route: '/accounts', hint: 'Payroll, bills, cash book & VAT' },
  { role: 'noc', label: 'NOC Engineer', route: '/noc', hint: 'OLT monitoring, outages & shift desk' },
  { role: 'engineer', label: 'Field Engineer', route: '/engineer', hint: 'Fiber map, splitters & installs' },
  { role: 'marketing', label: 'Marketing & Sales', route: '/marketing', hint: 'Leads, field check-ins & SMS' },
  { role: 'callcenter', label: 'Call Center', route: '/callcenter', hint: 'Tickets, billing lookup & helpdesk' },
  { role: 'reseller', label: 'Sub-Reseller / MAC', route: '/reseller', hint: 'Zone subscribers & wallet' },
  { role: 'client', label: 'Customer Portal', route: '/client', hint: 'Self-care, payments & media' },
];

const PERMISSION_CATALOG: Array<{
  key: StaffPermission;
  label: string;
  group: 'Technical & Billing' | 'Marketing & Sales';
  description: string;
}> = [
  {
    key: 'view_olt_dbm',
    label: 'View OLT / ONU Optical dBm',
    group: 'Technical & Billing',
    description: 'Read live optical power levels across OLTs and ONUs.',
  },
  {
    key: 'reboot_onu',
    label: 'Reboot Subscriber ONU',
    group: 'Technical & Billing',
    description: 'Trigger remote optical ONU restarts.',
  },
  {
    key: 'create_customer',
    label: 'Provision New Customer',
    group: 'Technical & Billing',
    description: 'Create new PPPoE / Static subscriber records.',
  },
  {
    key: 'edit_splitter_map',
    label: 'Edit Fiber & Splitter Map',
    group: 'Technical & Billing',
    description: 'Modify POP fiber maps, TJ boxes, and optical splitters.',
  },
  {
    key: 'toggle_pppoe',
    label: 'Toggle PPPoE Status',
    group: 'Technical & Billing',
    description: 'Enable, suspend, or reconnect subscriber PPPoE sessions.',
  },
  {
    key: 'view_billing',
    label: 'View Billing & Invoices',
    group: 'Technical & Billing',
    description: 'Access customer payment history, dues, and ledger figures.',
  },
  {
    key: 'manage_tickets',
    label: 'Manage Support Tickets',
    group: 'Technical & Billing',
    description: 'Open, reply to, escalate, and close support tickets.',
  },
  {
    key: 'mkt_add_leads',
    label: 'Add Field Marketing Leads',
    group: 'Marketing & Sales',
    description: 'Submit new prospect inquiries for POP zones.',
  },
  {
    key: 'mkt_upload_csv',
    label: 'Bulk CSV Lead Upload',
    group: 'Marketing & Sales',
    description: 'Import bulk prospect lists via CSV.',
  },
  {
    key: 'mkt_edit_remarks',
    label: 'Edit Lead Remarks & Status',
    group: 'Marketing & Sales',
    description: 'Update follow-up status and remarks on leads.',
  },
  {
    key: 'mkt_send_bulk_sms',
    label: 'Send Bulk Campaign SMS',
    group: 'Marketing & Sales',
    description: 'Dispatch SMS campaigns to leads or prospects.',
  },
];

interface DraftState {
  addedNavKeys: string[];
  removedNavKeys: string[];
  addedPermissions: StaffPermission[];
}

function toDraft(override?: RoleFeatureOverride): DraftState {
  return {
    addedNavKeys: [...(override?.addedNavKeys || [])],
    removedNavKeys: [...(override?.removedNavKeys || [])],
    addedPermissions: [...(override?.addedPermissions || [])],
  };
}

function normalizeDraft(d: DraftState): string {
  return JSON.stringify({
    a: [...d.addedNavKeys].sort(),
    r: [...d.removedNavKeys].sort(),
    p: [...d.addedPermissions].sort(),
  });
}

export const HeadRoleFeatureStudio: React.FC<HeadRoleFeatureStudioProps> = ({
  token,
  initialOverrides,
  onUpdated,
  onNotify,
}) => {
  const [overridesMap, setOverridesMap] = useState<RoleFeatureOverridesMap>(initialOverrides || {});
  const [selectedRole, setSelectedRole] = useState<PortalRole>('marketing');
  const [draft, setDraft] = useState<DraftState>(() => toDraft(initialOverrides?.marketing));
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ADDED' | 'HIDDEN' | 'AVAILABLE' | 'DEFAULT'>('ALL');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Deduplicate nav items across groups while preserving group labels
  const allNavItems = useMemo(() => {
    const seen = new Set<string>();
    const items: Array<{
      key: string;
      label: string;
      groupId: string;
      groupTitle: string;
      defaultRoles: PortalRole[];
      icon: (typeof ENTERPRISE_NAV_GROUPS)[number]['items'][number]['icon'];
    }> = [];
    for (const grp of ENTERPRISE_NAV_GROUPS) {
      for (const item of grp.items) {
        if (seen.has(item.key)) continue;
        seen.add(item.key);
        items.push({
          key: item.key,
          label: item.label,
          groupId: grp.id,
          groupTitle: grp.title,
          defaultRoles: item.roles,
          icon: item.icon,
        });
      }
    }
    return items;
  }, []);

  const groupOptions = useMemo(
    () => ENTERPRISE_NAV_GROUPS.map((g) => ({ id: g.id, title: g.title })),
    []
  );

  // Load latest server state on mount
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    ispApi
      .getRoleFeatures(token)
      .then((res) => {
        if (cancelled) return;
        const map = res.roleFeatureOverrides || {};
        setOverridesMap(map);
        setDraft(toDraft(map[selectedRole]));
      })
      .catch(() => {
        // non-fatal, keep initialOverrides
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Sync draft when switching roles
  const handleSelectRole = (nextRole: PortalRole) => {
    setSelectedRole(nextRole);
    setDraft(toDraft(overridesMap[nextRole]));
  };

  const addedSet = useMemo(() => new Set(draft.addedNavKeys), [draft.addedNavKeys]);
  const removedSet = useMemo(() => new Set(draft.removedNavKeys), [draft.removedNavKeys]);
  const permSet = useMemo(() => new Set(draft.addedPermissions), [draft.addedPermissions]);

  const savedDraft = useMemo(() => toDraft(overridesMap[selectedRole]), [overridesMap, selectedRole]);
  const isDirty = normalizeDraft(draft) !== normalizeDraft(savedDraft);
  const savedOverride = overridesMap[selectedRole];

  const toggleAddNav = (key: string) => {
    setDraft((prev) => {
      const nextAdded = prev.addedNavKeys.includes(key)
        ? prev.addedNavKeys.filter((k) => k !== key)
        : [...prev.addedNavKeys, key];
      const nextRemoved = prev.removedNavKeys.filter((k) => k !== key);
      return { ...prev, addedNavKeys: nextAdded, removedNavKeys: nextRemoved };
    });
  };

  const toggleHideDefaultNav = (key: string) => {
    setDraft((prev) => {
      const nextRemoved = prev.removedNavKeys.includes(key)
        ? prev.removedNavKeys.filter((k) => k !== key)
        : [...prev.removedNavKeys, key];
      const nextAdded = prev.addedNavKeys.filter((k) => k !== key);
      return { ...prev, addedNavKeys: nextAdded, removedNavKeys: nextRemoved };
    });
  };

  const togglePermission = (perm: StaffPermission) => {
    setDraft((prev) => {
      const exists = prev.addedPermissions.includes(perm);
      return {
        ...prev,
        addedPermissions: exists
          ? prev.addedPermissions.filter((p) => p !== perm)
          : [...prev.addedPermissions, perm],
      };
    });
  };

  const handleSave = async () => {
    if (!token) {
      onNotify('Sign in as Head (/head) to save role feature overrides.');
      return;
    }
    setSaving(true);
    try {
      const res = await ispApi.saveRoleFeatures(token, selectedRole, draft);
      const nextMap = res.roleFeatureOverrides || {};
      setOverridesMap(nextMap);
      setDraft(toDraft(nextMap[selectedRole]));
      onUpdated?.(nextMap);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save role feature overrides.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!token) return;
    setSaving(true);
    try {
      const res = await ispApi.resetRoleFeatures(token, selectedRole);
      const nextMap = res.roleFeatureOverrides || {};
      setOverridesMap(nextMap);
      setDraft({ addedNavKeys: [], removedNavKeys: [], addedPermissions: [] });
      onUpdated?.(nextMap);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to reset role features.');
    } finally {
      setSaving(false);
    }
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allNavItems.filter((item) => {
      if (groupFilter !== 'ALL' && item.groupId !== groupFilter) return false;
      const isDefault = item.defaultRoles.includes(selectedRole);
      const isAdded = addedSet.has(item.key);
      const isHidden = removedSet.has(item.key);
      if (statusFilter === 'ADDED' && !isAdded) return false;
      if (statusFilter === 'HIDDEN' && !isHidden) return false;
      if (statusFilter === 'AVAILABLE' && (isDefault || isAdded)) return false;
      if (statusFilter === 'DEFAULT' && (!isDefault || isHidden)) return false;
      if (!q) return true;
      return `${item.label} ${item.key} ${item.groupTitle}`.toLowerCase().includes(q);
    });
  }, [allNavItems, groupFilter, statusFilter, search, selectedRole, addedSet, removedSet]);

  const roleMeta = MANAGEABLE_ROLES.find((r) => r.role === selectedRole) || MANAGEABLE_ROLES[0];

  const counts = useMemo(() => {
    let builtIn = 0;
    let added = 0;
    let hidden = 0;
    for (const item of allNavItems) {
      const isDefault = item.defaultRoles.includes(selectedRole);
      if (isDefault && !removedSet.has(item.key)) builtIn += 1;
      if (addedSet.has(item.key)) added += 1;
      if (isDefault && removedSet.has(item.key)) hidden += 1;
    }
    return { builtIn, added, hidden, totalActive: builtIn + added };
  }, [allNavItems, selectedRole, addedSet, removedSet]);

  return (
    <div className="space-y-4">
      {/* Header Explanation Banner */}
      <div className="rounded-xl border border-cyan-500/25 bg-[#0d1526] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Head-Only Dynamic Role Feature Studio</span>
            </div>
            <h2 className="mt-1 text-base font-bold text-slate-100">
              Assign or Hide Features for Any Role — Anytime
            </h2>
            <p className="mt-1 max-w-3xl text-xs text-slate-400">
              Select a role below to grant extra sidebar modules and permissions immediately — or hide default tabs without changing code. Head of Operations (/head) always retains full access.
            </p>
          </div>
          {loading && (
            <span className="font-mono text-[11px] text-cyan-300">Syncing overrides…</span>
          )}
        </div>

        {/* Role Selector Strip */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {MANAGEABLE_ROLES.map((r) => {
            const ovr = overridesMap[r.role];
            const addedCount = ovr?.addedNavKeys?.length || 0;
            const removedCount = ovr?.removedNavKeys?.length || 0;
            const permCount = ovr?.addedPermissions?.length || 0;
            const active = selectedRole === r.role;
            return (
              <button
                key={r.role}
                type="button"
                onClick={() => handleSelectRole(r.role)}
                className={`rounded-xl border p-3 text-left transition-all ${
                  active
                    ? 'border-cyan-400/70 bg-cyan-500/12 shadow-[0_0_0_1px_rgba(34,211,238,0.2)]'
                    : 'border-slate-800 bg-[#080d18] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-bold ${active ? 'text-cyan-200' : 'text-slate-100'}`}>
                    {r.label}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">{r.route}</span>
                </div>
                <div className="mt-1 truncate text-[11px] text-slate-400">{r.hint}</div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  {addedCount === 0 && removedCount === 0 && permCount === 0 ? (
                    <span className="text-slate-500">Default access</span>
                  ) : (
                    <>
                      {addedCount > 0 && (
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">
                          +{addedCount} tab{addedCount > 1 ? 's' : ''}
                        </span>
                      )}
                      {removedCount > 0 && (
                        <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-300">
                          -{removedCount} hidden
                        </span>
                      )}
                      {permCount > 0 && (
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300">
                          +{permCount} perm{permCount > 1 ? 's' : ''}
                        </span>
                      )}
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Role Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0d1526] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <span>{roleMeta.label}</span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                {roleMeta.route}
              </span>
              {isDirty && (
                <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                  Unsaved Changes
                </span>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-400">
              <span>Active tabs: {counts.totalActive}</span>
              <span className="text-emerald-300">+{draft.addedNavKeys.length} added</span>
              <span className="text-rose-300">-{draft.removedNavKeys.length} hidden</span>
              <span className="text-amber-300">+{draft.addedPermissions.length} extra perms</span>
              {savedOverride?.updatedAt && (
                <span className="text-slate-500">
                  Last saved by {savedOverride.updatedBy} ({new Date(savedOverride.updatedAt).toLocaleString()})
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDirty && (
            <button
              type="button"
              onClick={() => setDraft(toDraft(overridesMap[selectedRole]))}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>Discard</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleReset()}
            disabled={saving || (!savedOverride && draft.addedNavKeys.length === 0 && draft.removedNavKeys.length === 0 && draft.addedPermissions.length === 0)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset to Defaults</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || !isDirty}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-40"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving…' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {/* Sidebar Features Matrix */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
            <Layers className="h-4 w-4 text-cyan-400" />
            <span>Sidebar Modules & Features ({filteredItems.length} / {allNavItems.length})</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search feature or tab..."
                className="w-52 rounded-lg border border-slate-700 bg-[#080d18] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500"
              />
            </div>

            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="ALL">All Categories</option>
              {groupOptions.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="ALL">All Statuses</option>
              <option value="AVAILABLE">Not in Default (Can Add)</option>
              <option value="ADDED">Added by Head</option>
              <option value="DEFAULT">Active Built-in</option>
              <option value="HIDDEN">Hidden by Head</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
          {filteredItems.map((item) => {
            const Icon = item.icon;
            const isDefault = item.defaultRoles.includes(selectedRole);
            const isAdded = addedSet.has(item.key);
            const isHidden = removedSet.has(item.key);

            let cardStyle = 'border-slate-800 bg-[#080d18]';
            if (isAdded) cardStyle = 'border-emerald-500/45 bg-emerald-500/8';
            else if (isHidden) cardStyle = 'border-rose-500/35 bg-rose-500/6 opacity-80';
            else if (isDefault) cardStyle = 'border-cyan-500/25 bg-[#0b1322]';

            return (
              <div
                key={item.key}
                className={`flex items-start justify-between gap-2.5 rounded-xl border p-3 ${cardStyle}`}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <div className="mt-0.5 rounded-lg bg-slate-900/80 p-1.5 text-slate-300">
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-100">{item.label}</div>
                    <div className="mt-0.5 truncate font-mono text-[10px] text-slate-500">
                      {item.groupTitle} · {item.key}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[10px] font-semibold">
                      {isAdded ? (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300">
                          <Check className="h-2.5 w-2.5" /> Added by Head
                        </span>
                      ) : isHidden ? (
                        <span className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-300">
                          <EyeOff className="h-2.5 w-2.5" /> Hidden by Head
                        </span>
                      ) : isDefault ? (
                        <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-cyan-300">
                          Built-in Default
                        </span>
                      ) : (
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-400">
                          Not in Default
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="shrink-0">
                  {!isDefault ? (
                    <button
                      type="button"
                      onClick={() => toggleAddNav(item.key)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap ${
                        isAdded
                          ? 'border border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                          : 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                      }`}
                    >
                      {isAdded ? (
                        <>
                          <X className="h-3 w-3" />
                          <span>Remove</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3 w-3" />
                          <span>Add Feature</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleHideDefaultNav(item.key)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap ${
                        isHidden
                          ? 'border border-cyan-500/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                          : 'border border-slate-700 bg-slate-900 text-slate-300 hover:border-rose-500/40 hover:text-rose-200'
                      }`}
                    >
                      {isHidden ? (
                        <>
                          <Undo2 className="h-3 w-3" />
                          <span>Restore</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3 w-3" />
                          <span>Hide</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {filteredItems.length === 0 && (
          <div className="rounded-lg border border-slate-800 bg-[#080d18] py-8 text-center text-xs text-slate-400">
            No sidebar modules match your current search or filter.
          </div>
        )}
      </div>

      {/* Extra Staff Permissions Checklist */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
            <ShieldCheck className="h-4 w-4 text-amber-400" />
            <span>Extra Action Permissions Granted to {roleMeta.label}</span>
          </div>
          <span className="font-mono text-[11px] text-amber-300">
            {draft.addedPermissions.length} selected
          </span>
        </div>
        <p className="text-[11px] text-slate-400">
          Enable extra functional permissions on top of this role&apos;s defaults (for example, letting Marketing view optical dBm or letting Accounts manage tickets). Changes take effect on the user&apos;s next workspace sync.
        </p>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {PERMISSION_CATALOG.map((p) => {
            const checked = permSet.has(p.key);
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => togglePermission(p.key)}
                className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all ${
                  checked
                    ? 'border-amber-500/45 bg-amber-500/10'
                    : 'border-slate-800 bg-[#080d18] hover:border-slate-700'
                }`}
              >
                <div
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                    checked
                      ? 'border-amber-400 bg-amber-400 text-slate-950'
                      : 'border-slate-600 bg-transparent'
                  }`}
                >
                  {checked && <Check className="h-3 w-3 stroke-[3]" />}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100">{p.label}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{p.description}</div>
                  <div className="mt-1 font-mono text-[10px] text-slate-500">
                    {p.group} · {p.key}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
