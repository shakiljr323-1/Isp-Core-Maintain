import React, { useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Gauge,
  MapPin,
  Network,
  Plus,
  Power,
  Server,
  Settings2,
  ShieldCheck,
  UserCheck,
  Wallet,
  Wrench,
} from 'lucide-react';
import {
  BackboneRoute,
  PopStation,
  ResellerTopUpRequest,
  StaffAccount,
  Subscriber,
  SupportTicket,
  TransmissionCarrier,
} from '../types';

interface ResellerStaffPortalProps {
  staff: StaffAccount[];
  subscribers: Subscriber[];
  tickets: SupportTicket[];
  popStations?: PopStation[];
  backboneRoutes?: BackboneRoute[];
  topUpRequests?: ResellerTopUpRequest[];
  isAuthenticatedSystem: boolean;
  onCreateStaff?: (payload: {
    username: string;
    fullName: string;
    role: 'admin' | 'engineer' | 'reseller';
    password: string;
    zone: string;
    phone: string;
    walletBalance: number;
    commissionPct?: number;
    popId?: string;
    cityPop?: string;
    nttnLinkId?: string;
    nttnCarrier?: TransmissionCarrier;
    vlanId?: number;
    vlanStatus?: 'Active' | 'Suspended';
    bandwidthPoolMbps?: number;
  }) => Promise<void> | void;
  onUpdateStaff?: (
    staffId: string,
    payload: {
      popId?: string;
      cityPop?: string;
      nttnLinkId?: string;
      nttnCarrier?: TransmissionCarrier;
      vlanId?: number;
      vlanStatus?: 'Active' | 'Suspended';
      bandwidthPoolMbps?: number;
      commissionPct?: number;
    }
  ) => Promise<void> | void;
  onResolveTicket?: (ticket: SupportTicket) => Promise<void> | void;
  onDecideTopUp?: (requestId: string, decision: 'approve' | 'reject') => Promise<void> | void;
  onOpenTransfer?: () => void;
  onOpenAuth?: () => void;
}

export const ResellerStaffPortal: React.FC<ResellerStaffPortalProps> = ({
  staff,
  subscribers,
  tickets,
  popStations = [],
  backboneRoutes = [],
  topUpRequests = [],
  isAuthenticatedSystem,
  onCreateStaff,
  onUpdateStaff,
  onResolveTicket,
  onDecideTopUp,
  onOpenTransfer,
  onOpenAuth,
}) => {
  const [roleView, setRoleView] = useState<'resellers' | 'technicians'>('resellers');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingResellerId, setEditingResellerId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  // Add account state
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'reseller' | 'engineer' | 'admin'>('reseller');
  const [password, setPassword] = useState('1234');
  const [zone, setZone] = useState('Mirpur-10');
  const [phone, setPhone] = useState('017');
  const [walletBalance, setWalletBalance] = useState('15000');
  const [commissionPct, setCommissionPct] = useState('15');
  const [popId, setPopId] = useState(popStations[0]?.id || 'pop-mirpur-01');
  const [nttnLinkId, setNttnLinkId] = useState(backboneRoutes[0]?.linkId || 'SUMMIT-LMD-NRTH-100G');
  const [nttnCarrier, setNttnCarrier] = useState<TransmissionCarrier>('Summit Communications (NTTN)');
  const [vlanId, setVlanId] = useState('2150');
  const [bandwidthPoolMbps, setBandwidthPoolMbps] = useState('1000');

  // Inline MAC Uplink Editor state
  const [editPopId, setEditPopId] = useState('');
  const [editLinkId, setEditLinkId] = useState('');
  const [editCarrier, setEditCarrier] = useState<TransmissionCarrier>('Summit Communications (NTTN)');
  const [editVlanId, setEditVlanId] = useState('');
  const [editPoolMbps, setEditPoolMbps] = useState('');

  const resellers = staff.filter((s) => s.role === 'reseller');
  const techniciansAndAdmins = staff.filter((s) => s.role === 'engineer' || s.role === 'admin');
  const openTickets = tickets.filter((t) => t.status !== 'Resolved');

  const totalPoolMbps = resellers.reduce((sum, r) => sum + (r.bandwidthPoolMbps || 0), 0);
  const totalUsageMbps = resellers.reduce((sum, r) => sum + (r.currentUsageMbps || 0), 0);

  function openResellerEditor(r: StaffAccount) {
    setEditingResellerId(r.id);
    setEditPopId(r.popId || popStations[0]?.id || 'pop-mirpur-01');
    setEditLinkId(r.nttnLinkId || backboneRoutes[0]?.linkId || 'ALO-CORE-RING-40G');
    setEditCarrier(r.nttnCarrier || 'Summit Communications (NTTN)');
    setEditVlanId(String(r.vlanId ?? 2010));
    setEditPoolMbps(String(r.bandwidthPoolMbps ?? 1000));
  }

  async function saveResellerUplink(reseller: StaffAccount) {
    if (!onUpdateStaff) return;
    setSavingId(reseller.id);
    try {
      const matchedPop = popStations.find((p) => p.id === editPopId);
      await onUpdateStaff(reseller.id, {
        popId: editPopId,
        cityPop: matchedPop ? `${matchedPop.city || matchedPop.code} — ${matchedPop.name}` : reseller.cityPop,
        nttnLinkId: editLinkId.trim() || reseller.nttnLinkId,
        nttnCarrier: editCarrier,
        vlanId: Number(editVlanId) || reseller.vlanId,
        bandwidthPoolMbps: Math.max(50, Number(editPoolMbps) || 500),
      });
      setEditingResellerId(null);
    } finally {
      setSavingId(null);
    }
  }

  async function quickUpdateReseller(
    reseller: StaffAccount,
    patch: { vlanStatus?: 'Active' | 'Suspended'; bandwidthPoolMbps?: number }
  ) {
    if (!onUpdateStaff) return;
    setSavingId(reseller.id);
    try {
      await onUpdateStaff(reseller.id, patch);
    } finally {
      setSavingId(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreateStaff) return;
    const matchedPop = popStations.find((p) => p.id === popId);
    await onCreateStaff({
      username,
      fullName,
      role,
      password,
      zone,
      phone,
      walletBalance: Number(walletBalance),
      commissionPct: role === 'reseller' ? Number(commissionPct) : undefined,
      popId: role === 'reseller' ? popId : undefined,
      cityPop:
        role === 'reseller'
          ? matchedPop
            ? `${matchedPop.city || matchedPop.code} — ${matchedPop.name}`
            : zone
          : undefined,
      nttnLinkId: role === 'reseller' ? nttnLinkId : undefined,
      nttnCarrier: role === 'reseller' ? nttnCarrier : undefined,
      vlanId: role === 'reseller' ? Number(vlanId) || 2050 : undefined,
      vlanStatus: role === 'reseller' ? 'Active' : undefined,
      bandwidthPoolMbps: role === 'reseller' ? Math.max(50, Number(bandwidthPoolMbps) || 500) : undefined,
    });
    setShowAddForm(false);
    setUsername('');
    setFullName('');
  }

  return (
    <div className="space-y-5">
      {/* Multi-POP MAC Pool Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            POP-Hosted MAC Resellers
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {resellers.length} Active Partners
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {resellers.filter((r) => (r.vlanStatus || 'Active') === 'Active').length} VLANs Active across National POPs
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Allocated MAC Bandwidth Pool
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {totalUsageMbps.toLocaleString()} / {totalPoolMbps.toLocaleString()} Mbps
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Real-time Summit &amp; Fiber@Home NTTN VLAN pool
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Combined Reseller Float
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            ৳{resellers.reduce((s, r) => s + r.walletBalance, 0).toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Prepaid credit wallets &amp; instant top-ups
          </div>
        </div>
      </div>

      {/* RBAC Role Switcher Header */}
      <div className="noc-card rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-cyan-400" />
              <h3 className="font-display text-sm font-bold text-slate-100">
                Multi-POP MAC / Reseller Uplink Controller &amp; Field Tech Dispatch
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Map MAC resellers to City POPs, NTTN transmission links, VLAN IDs &amp; real-time bandwidth pool caps
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-slate-800 bg-[#090d16] p-1">
              <button
                type="button"
                onClick={() => setRoleView('resellers')}
                className={`rounded-md px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                  roleView === 'resellers'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                MAC / Zone Resellers ({resellers.length})
              </button>
              <button
                type="button"
                onClick={() => setRoleView('technicians')}
                className={`rounded-md px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                  roleView === 'technicians'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Field Technicians &amp; Tickets ({openTickets.length})
              </button>
            </div>

            {onOpenTransfer && (
              <button
                type="button"
                onClick={onOpenTransfer}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-emerald-400" />
                <span>Top-Up Wallet</span>
              </button>
            )}

            {isAuthenticatedSystem ? (
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add MAC / Staff</span>
              </button>
            ) : (
              onOpenAuth && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
                >
                  Sign In as Master to Edit
                </button>
              )
            )}
          </div>
        </div>

        {/* Add Account Form (with POP / NTTN / VLAN / Bandwidth Pool for Resellers) */}
        {showAddForm && isAuthenticatedSystem && (
          <form
            onSubmit={handleSubmit}
            className="mt-4 space-y-3 rounded-lg border border-slate-800 bg-[#090f1d] p-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <input
                type="text"
                required
                placeholder="Username (e.g. mac_sylhet_01)"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
              />
              <input
                type="text"
                required
                placeholder="Full / Agency Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as typeof role)}
                className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
              >
                <option value="reseller">POP MAC / Sub-Reseller</option>
                <option value="engineer">Field Technician / Engineer</option>
                <option value="admin">Zone Admin</option>
              </select>
              <input
                type="password"
                required
                minLength={4}
                placeholder="Passcode"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
              />
              <input
                type="text"
                placeholder="Zone / District"
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
              />
              <input
                type="tel"
                placeholder="Phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
              />
              <input
                type="number"
                placeholder="Credit Wallet (৳)"
                value={walletBalance}
                onChange={(e) => setWalletBalance(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
              />
              {role === 'reseller' ? (
                <input
                  type="number"
                  min={1}
                  max={50}
                  placeholder="Commission %"
                  value={commissionPct}
                  onChange={(e) => setCommissionPct(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                />
              ) : (
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-600 px-3 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  Create Account
                </button>
              )}
            </div>

            {role === 'reseller' && (
              <div className="grid grid-cols-1 gap-3 border-t border-slate-800 pt-3 sm:grid-cols-5">
                <select
                  value={popId}
                  onChange={(e) => {
                    const p = popStations.find((x) => x.id === e.target.value);
                    setPopId(e.target.value);
                    if (p?.carrierHost) setNttnCarrier(p.carrierHost);
                  }}
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                >
                  {popStations.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} ({p.city || p.zone})
                    </option>
                  ))}
                </select>
                <select
                  value={nttnCarrier}
                  onChange={(e) => setNttnCarrier(e.target.value as TransmissionCarrier)}
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                >
                  <option value="Summit Communications (NTTN)">Summit Communications (NTTN)</option>
                  <option value="Fiber@Home (NTTN)">Fiber@Home (NTTN)</option>
                  <option value="Own Overhead/Underground Core">Own Overhead/Underground Core</option>
                </select>
                <input
                  type="text"
                  placeholder="NTTN Link ID"
                  value={nttnLinkId}
                  onChange={(e) => setNttnLinkId(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={4094}
                    placeholder="VLAN ID"
                    value={vlanId}
                    onChange={(e) => setVlanId(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-[#090d16] px-2 py-2 font-mono text-xs text-slate-100"
                  />
                  <input
                    type="number"
                    min={50}
                    placeholder="Pool Mbps"
                    value={bandwidthPoolMbps}
                    onChange={(e) => setBandwidthPoolMbps(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-[#090d16] px-2 py-2 font-mono text-xs text-slate-100"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-600 px-3 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  Provision MAC Reseller
                </button>
              </div>
            )}
          </form>
        )}

        {roleView === 'resellers' ? (
          <div className="mt-4 space-y-4">
            {topUpRequests.length > 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-950/15 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                  <span>
                    Reseller Wallet Top-Up Requests (
                    {topUpRequests.filter((r) => r.status === 'Pending').length} Pending)
                  </span>
                </div>
                <div className="space-y-2">
                  {topUpRequests.map((reqItem) => (
                    <div
                      key={reqItem.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-100">{reqItem.resellerName}</span>
                        <span className="mx-2 text-slate-600">·</span>
                        <span className="font-mono font-bold text-emerald-400 tabular-nums">
                          ৳{reqItem.amount.toLocaleString()}
                        </span>
                        <span className="mx-2 text-slate-600">·</span>
                        <span className="font-mono text-cyan-300">
                          {reqItem.gateway} ({reqItem.trxId})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {reqItem.status === 'Pending' && onDecideTopUp ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void onDecideTopUp(reqItem.id, 'approve')}
                              className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
                            >
                              Approve &amp; Credit
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDecideTopUp(reqItem.id, 'reject')}
                              className="rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                            >
                              Reject
                            </button>
                          </>
                        ) : (
                          <span
                            className={`font-mono text-[11px] font-bold ${
                              reqItem.status === 'Approved'
                                ? 'text-emerald-400'
                                : reqItem.status === 'Rejected'
                                  ? 'text-rose-400'
                                  : 'text-amber-400'
                            }`}
                          >
                            {reqItem.status}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* POP-Wise MAC Resellers Grid */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {resellers.map((reseller) => {
                const assignedSubs = subscribers.filter((s) => s.resellerId === reseller.id);
                const monthlyVolume = assignedSubs.reduce((sum, s) => sum + s.monthlyFee, 0);
                const commEarned = Math.round((monthlyVolume * (reseller.commissionPct || 15)) / 100);
                const poolMbps = reseller.bandwidthPoolMbps ?? 1000;
                const usageMbps = reseller.currentUsageMbps ?? 0;
                const usagePct = Math.min(100, Math.round((usageMbps / Math.max(1, poolMbps)) * 100));
                const vlanActive = (reseller.vlanStatus || 'Active') === 'Active';
                const isEditing = editingResellerId === reseller.id;

                return (
                  <div
                    key={reseller.id}
                    className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10">
                          <Wallet className="h-4 w-4 text-emerald-400" />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-slate-100">{reseller.fullName}</div>
                          <div className="font-mono text-[11px] text-cyan-400">
                            @{reseller.username} · {reseller.zone}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-mono text-[11px] font-bold ${
                            vlanActive ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          VLAN {reseller.vlanId ?? 2010} · {vlanActive ? 'ACTIVE' : 'SUSPENDED'}
                        </span>
                      </div>
                    </div>

                    {/* POP & NTTN Transmission Link Box */}
                    <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3 text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-slate-400">
                          <Server className="h-3.5 w-3.5 text-sky-400" />
                          <span>Hosted City POP</span>
                        </span>
                        <span className="font-semibold text-slate-100 text-right">
                          {reseller.cityPop || 'Dhaka Core POP'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-slate-400">
                          <Network className="h-3.5 w-3.5 text-purple-400" />
                          <span>NTTN Link &amp; Carrier</span>
                        </span>
                        <span className="font-mono text-[11px] text-purple-300 text-right">
                          {reseller.nttnLinkId || 'ALO-CORE-RING-40G'} ·{' '}
                          {reseller.nttnCarrier?.split(' ')[0] || 'Own'}
                        </span>
                      </div>
                      <div className="pt-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <Gauge className="h-3 w-3 text-cyan-400" />
                            <span>Bandwidth Pool Utilization</span>
                          </span>
                          <span className="font-mono font-bold text-cyan-300 tabular-nums">
                            {usageMbps} / {poolMbps} Mbps ({usagePct}%)
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full ${
                              !vlanActive
                                ? 'bg-rose-500'
                                : usagePct > 85
                                  ? 'bg-amber-400'
                                  : 'bg-cyan-400'
                            }`}
                            style={{ width: `${usagePct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Inline POP / VLAN / Bandwidth Cap Editor (Head of Operations) */}
                    {isEditing && onUpdateStaff && (
                      <div className="rounded-lg border border-cyan-500/35 bg-[#070c17] p-3 space-y-2.5 text-xs">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <select
                            value={editPopId}
                            onChange={(e) => {
                              const p = popStations.find((x) => x.id === e.target.value);
                              setEditPopId(e.target.value);
                              if (p?.carrierHost) setEditCarrier(p.carrierHost);
                            }}
                            className="rounded border border-slate-700 bg-[#090d16] px-2 py-1.5 text-xs text-slate-100"
                          >
                            {popStations.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.code} — {p.city || p.name}
                              </option>
                            ))}
                          </select>
                          <select
                            value={editCarrier}
                            onChange={(e) => setEditCarrier(e.target.value as TransmissionCarrier)}
                            className="rounded border border-slate-700 bg-[#090d16] px-2 py-1.5 text-xs text-slate-100"
                          >
                            <option value="Summit Communications (NTTN)">Summit Communications (NTTN)</option>
                            <option value="Fiber@Home (NTTN)">Fiber@Home (NTTN)</option>
                            <option value="Own Overhead/Underground Core">Own Overhead/Underground Core</option>
                          </select>
                          <input
                            type="text"
                            placeholder="NTTN Link ID"
                            value={editLinkId}
                            onChange={(e) => setEditLinkId(e.target.value)}
                            className="rounded border border-slate-700 bg-[#090d16] px-2 py-1.5 font-mono text-xs text-slate-100"
                          />
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="number"
                              min={1}
                              max={4094}
                              placeholder="VLAN"
                              value={editVlanId}
                              onChange={(e) => setEditVlanId(e.target.value)}
                              className="rounded border border-slate-700 bg-[#090d16] px-2 py-1.5 font-mono text-xs text-slate-100"
                            />
                            <input
                              type="number"
                              min={50}
                              placeholder="Pool Mbps"
                              value={editPoolMbps}
                              onChange={(e) => setEditPoolMbps(e.target.value)}
                              className="rounded border border-slate-700 bg-[#090d16] px-2 py-1.5 font-mono text-xs text-slate-100"
                            />
                          </div>
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingResellerId(null)}
                            className="rounded border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={savingId === reseller.id}
                            onClick={() => void saveResellerUplink(reseller)}
                            className="rounded bg-cyan-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-cyan-500"
                          >
                            Apply Uplink Config
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Real-time Wallet & Control Bar */}
                    <div className="grid grid-cols-3 gap-2 border-t border-slate-800 pt-3 text-xs">
                      <div>
                        <div className="text-[11px] text-slate-400">Credit Balance</div>
                        <div className="font-mono text-sm font-bold text-slate-100 tabular-nums">
                          ৳{reseller.walletBalance.toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">Active Clients</div>
                        <div className="font-mono text-sm font-bold text-cyan-300 tabular-nums">
                          {assignedSubs.length} users
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">Commission ({reseller.commissionPct ?? 15}%)</div>
                        <div className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
                          ৳{commEarned.toLocaleString()}
                        </div>
                      </div>
                    </div>

                    {onUpdateStaff && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={savingId === reseller.id}
                            onClick={() =>
                              void quickUpdateReseller(reseller, {
                                bandwidthPoolMbps: Math.max(100, poolMbps - 200),
                              })
                            }
                            className="rounded border border-slate-700 bg-slate-800/80 px-2 py-1 font-mono text-[10px] font-bold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
                          >
                            -200M
                          </button>
                          <button
                            type="button"
                            disabled={savingId === reseller.id}
                            onClick={() =>
                              void quickUpdateReseller(reseller, {
                                bandwidthPoolMbps: poolMbps + 200,
                              })
                            }
                            className="rounded border border-slate-700 bg-slate-800/80 px-2 py-1 font-mono text-[10px] font-bold text-cyan-300 hover:border-cyan-500/40 whitespace-nowrap"
                          >
                            +200M Cap
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              isEditing ? setEditingResellerId(null) : openResellerEditor(reseller)
                            }
                            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800/80 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
                          >
                            <Settings2 className="h-3 w-3 text-cyan-400" />
                            <span>POP / VLAN</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={savingId === reseller.id}
                          onClick={() =>
                            void quickUpdateReseller(reseller, {
                              vlanStatus: vlanActive ? 'Suspended' : 'Active',
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[10px] font-bold whitespace-nowrap ${
                            vlanActive
                              ? 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                          }`}
                        >
                          <Power className="h-3 w-3" />
                          <span>{vlanActive ? 'Suspend VLAN' : 'Activate VLAN'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Field Technicians Roster */}
            <div className="space-y-3 lg:col-span-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Field Engineers &amp; Zone Admins
              </div>
              {techniciansAndAdmins.map((member) => (
                <div key={member.id} className="rounded-xl border border-slate-800 bg-[#090f1d] p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <UserCheck className="h-4 w-4 text-cyan-400" />
                      <div>
                        <div className="text-sm font-bold text-slate-100">{member.fullName}</div>
                        <div className="font-mono text-[11px] text-slate-400">
                          @{member.username} · {member.zone} · {member.phone}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold uppercase text-amber-400">
                      {member.role}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Assigned Fiber Cut & ONU Installation Tickets */}
            <div className="space-y-3 lg:col-span-7">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Assigned Fiber Cut &amp; ONU Installation Dispatch ({tickets.length})
              </div>
              {tickets.map((t) => (
                <div key={t.id} className="rounded-xl border border-slate-800 bg-[#090f1d] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 font-mono text-xs">
                        <span className="font-bold text-cyan-400">{t.ticketNo}</span>
                        <span
                          className={`font-semibold ${
                            t.category === 'LOS / Fiber Cut' ? 'text-rose-400' : 'text-amber-300'
                          }`}
                        >
                          {t.category}
                        </span>
                        <span className="text-slate-500">· {t.userId}</span>
                      </div>
                      <div className="mt-1 text-xs text-slate-200">{t.message}</div>
                      {t.splitterCode && (
                        <div className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-400">
                          <MapPin className="h-3 w-3" />
                          <span>
                            {t.splitterCode} — {t.splitterLocation}
                          </span>
                        </div>
                      )}
                      <div className="mt-1 font-mono text-[10px] text-slate-500">
                        Assigned: @{t.assignedTo}
                      </div>
                    </div>

                    {t.status !== 'Resolved' ? (
                      <button
                        type="button"
                        onClick={() => onResolveTicket?.(t)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
                      >
                        <Wrench className="h-3 w-3" />
                        <span>Resolve Dispatch</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Resolved</span>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
