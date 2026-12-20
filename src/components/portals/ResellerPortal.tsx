import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Cpu,
  CreditCard,
  FileScan,
  HardHat,
  MessageSquareText,
  Plus,
  Power,
  Radio,
  Receipt,
  RefreshCw,
  Router,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { ispApi, type CustomPanelRole } from '../../api/client';
import type { EnterpriseNavKey } from '../EnterpriseSidebar';
import { ResellerZtpAutoOnuPanel } from '../carrier-grade/ResellerZtpAutoOnuPanel';
import { ResellerCreditAndStatementPanel } from '../ResellerCreditAndStatementPanel';
import {
  BillingTransaction,
  PackagePlan,
  Subscriber,
  SupportTicket,
  WorkspaceData,
} from '../../types';

interface ResellerPortalProps {
  token: string | null;
  activeNav: EnterpriseNavKey;
  data: WorkspaceData;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  onOpenNewSubscriber?: () => void;
  onEditSubscriber?: (sub: Subscriber) => void;
  onOpenInvoice: (sub?: Subscriber | null, tx?: BillingTransaction | null) => void;
  onOpenAuth: () => void;
}

type ResellerTab = 'subscribers' | 'auto-onu-ztp' | 'provision' | 'linemen' | 'escalations' | 'wallet-sms';

function resolveTabFromNav(nav: EnterpriseNavKey): ResellerTab {
  if (nav === 'onu-discovery') return 'auto-onu-ztp';
  if (nav === 'add-customer') return 'provision';
  if (nav === 'ticket-create' || nav === 'tickets-all' || nav === 'tickets-my') return 'escalations';
  if (nav === 'sms-send' || nav === 'sms-report' || nav === 'reseller-payments') return 'wallet-sms';
  return 'subscribers';
}

export const ResellerPortal: React.FC<ResellerPortalProps> = ({
  token,
  activeNav,
  data,
  onRefresh,
  onNotify,
  onOpenInvoice,
  onOpenAuth,
}) => {
  const reseller = data.reseller;
  const zoneSubs = data.subscribers || [];
  const packages = useMemo(
    () => [...(data.packages || [])].sort((a, b) => a.speedMbps - b.speedMbps),
    [data.packages]
  );
  const splitters = data.splitters || [];
  const routers = data.routers || [];
  const olts = data.olts || [];
  const transactions = data.transactions || [];
  const smsLogs = data.smsLogs || [];
  const topUpRequests = data.resellerTopUpRequests || [];
  const linemen = data.resellerLinemen || [];
  const tickets = data.tickets || [];

  const [activeTab, setActiveTab] = useState<ResellerTab>(() => resolveTabFromNav(activeNav));
  useEffect(() => {
    setActiveTab(resolveTabFromNav(activeNav));
  }, [activeNav]);

  // Subscriber filters & multi-select bulk renewal
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Due' | 'Suspended' | 'weak'>('all');
  const [selectedSubIds, setSelectedSubIds] = useState<string[]>([]);
  const [bulkRenewing, setBulkRenewing] = useState(false);
  const [pollingSubId, setPollingSubId] = useState<string | null>(null);
  const [togglingSubId, setTogglingSubId] = useState<string | null>(null);

  // Instant Online Recharge Modal
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [rechargeAmount, setRechargeAmount] = useState('5000');
  const [rechargeGateway, setRechargeGateway] = useState<'bKash' | 'Nagad' | 'Rocket' | 'Wallet'>('bKash');
  const [rechargeMobile, setRechargeMobile] = useState(reseller?.phone || '01711000000');
  const [recharging, setRecharging] = useState(false);

  // Collect Payment inline state
  const [collectSub, setCollectSub] = useState<Subscriber | null>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectGateway, setCollectGateway] = useState<'Cash' | 'bKash' | 'Nagad'>('Cash');
  const [collecting, setCollecting] = useState(false);

  // 1-Click Provisioning Form State
  const [provName, setProvName] = useState('');
  const [provPhone, setProvPhone] = useState('');
  const [provAddress, setProvAddress] = useState('');
  const [provNid, setProvNid] = useState('');
  const [provConnType, setProvConnType] = useState<'PPPoE' | 'Static'>('PPPoE');
  const [provPkgId, setProvPkgId] = useState(packages[0]?.id || 'pkg-20');
  const [provPppoeUser, setProvPppoeUser] = useState('');
  const [provStaticIp, setProvStaticIp] = useState('');
  const [provSplitterId, setProvSplitterId] = useState(splitters[0]?.id || '');
  const [provSplitterPort, setProvSplitterPort] = useState('');
  const [provOnuMac, setProvOnuMac] = useState('');
  const [provOnuModel, setProvOnuModel] = useState('VSOL V2801SG');
  const [provisioning, setProvisioning] = useState(false);
  const [ocrStatus, setOcrStatus] = useState('');
  const [creditAutoFrozen, setCreditAutoFrozen] = useState(false);
  const [creditFreezeReason, setCreditFreezeReason] = useState('');

  useEffect(() => {
    if (!provPkgId && packages[0]?.id) setProvPkgId(packages[0].id);
  }, [packages, provPkgId]);

  useEffect(() => {
    if (!provSplitterId && splitters[0]?.id) setProvSplitterId(splitters[0].id);
  }, [splitters, provSplitterId]);

  // Local Lineman & Custom Reseller Role State
  const [lmName, setLmName] = useState('');
  const [lmUsername, setLmUsername] = useState('');
  const [lmPhone, setLmPhone] = useState('');
  const [lmArea, setLmArea] = useState(reseller?.zone || '');
  const [lmPassword, setLmPassword] = useState('lm2026');
  const [creatingLineman, setCreatingLineman] = useState(false);

  const [resellerRoles, setResellerRoles] = useState<CustomPanelRole[]>([]);
  const [resellerPermCatalog, setResellerPermCatalog] = useState<
    Array<{ key: string; label: string; description: string }>
  >([
    { key: 'view_subscribers', label: 'View Zone Subscribers', description: 'Inspect subscriber list & dBm' },
    { key: 'collect_bill', label: 'Collect Subscriber Bills', description: 'Record Cash/bKash payments' },
    { key: 'provision_customer', label: 'Provision New Customer', description: 'Activate new FTTx/PPPoE accounts' },
    { key: 'reboot_onu', label: 'Optical Diagnostics & Toggle', description: 'Run ONU check & suspend/unsuspend' },
    { key: 'manage_tickets', label: 'Manage & Escalate Tickets', description: 'Create & escalate LOS tickets' },
    { key: 'send_sms', label: 'Send Branded SMS', description: 'Trigger due reminders via Sender ID' },
  ]);
  const [allowResellerCustomRoles, setAllowResellerCustomRoles] = useState(true);
  const [selectedLmRoleId, setSelectedLmRoleId] = useState('');
  const [selectedLmPerms, setSelectedLmPerms] = useState<string[]>(['view_subscribers', 'manage_tickets']);
  const [showNewResRoleForm, setShowNewResRoleForm] = useState(false);
  const [newResRoleTitle, setNewResRoleTitle] = useState('');
  const [newResRoleCode, setNewResRoleCode] = useState('');
  const [newResRolePerms, setNewResRolePerms] = useState<string[]>([
    'view_subscribers',
    'collect_bill',
    'manage_tickets',
  ]);
  const [savingResRole, setSavingResRole] = useState(false);

  useEffect(() => {
    if (!token) return;
    void ispApi
      .getResellerCustomRoles(token)
      .then((res) => {
        setResellerRoles(res.roles || []);
        if (res.permissionCatalog?.length) setResellerPermCatalog(res.permissionCatalog);
        setAllowResellerCustomRoles(res.allowCreation);
      })
      .catch(() => {
        // non-fatal
      });
  }, [token]);

  // Physical Fiber Escalation Form State
  const [escUserId, setEscUserId] = useState(zoneSubs[0]?.userId || '');
  const [escCategory, setEscCategory] = useState<SupportTicket['category']>('LOS / Fiber Cut');
  const [escPriority, setEscPriority] = useState<'Critical' | 'Standard' | 'Corporate'>('Critical');
  const [escTargetTeam, setEscTargetTeam] = useState<'both' | 'noc' | 'engineer'>('both');
  const [escMessage, setEscMessage] = useState('');
  const [escalating, setEscalating] = useState(false);

  useEffect(() => {
    if (!escUserId && zoneSubs[0]?.userId) setEscUserId(zoneSubs[0].userId);
  }, [zoneSubs, escUserId]);

  // Branded SMS & Manual Top-Up Form State
  const [smsTarget, setSmsTarget] = useState('DUE_ALL');
  const [smsText, setSmsText] = useState(
    'Dear {NAME} ({USER_ID}), your {BRAND} broadband bill of ৳{DUE} is due. Please pay via bKash/Nagad to avoid disruption.'
  );
  const [sendingSms, setSendingSms] = useState(false);
  const [manualTopUpAmount, setManualTopUpAmount] = useState('10000');
  const [manualTopUpGw, setManualTopUpGw] = useState<'bKash' | 'Nagad' | 'Bank Transfer'>('bKash');
  const [manualTopUpTrx, setManualTopUpTrx] = useState('');
  const [manualTopUpNote, setManualTopUpNote] = useState('');
  const [submittingTopUp, setSubmittingTopUp] = useState(false);

  // Helpers
  function getWholesaleRate(pkg: PackagePlan): number {
    const custom = reseller?.wholesaleRates?.[pkg.id];
    if (typeof custom === 'number' && Number.isFinite(custom) && custom > 0) return Math.round(custom);
    const pct = reseller?.commissionPct ?? 15;
    return Math.max(50, Math.round(pkg.monthlyFee * (1 - pct / 100)));
  }

  function getSubWholesaleRate(sub: Subscriber): number {
    if (sub.wholesaleRateBdt && sub.wholesaleRateBdt > 0) return sub.wholesaleRateBdt;
    const matchedPkg =
      packages.find((p) => p.name === sub.packageName) ||
      packages.find((p) => p.speedMbps === sub.speedMbps);
    if (matchedPkg) return getWholesaleRate(matchedPkg);
    const pct = reseller?.commissionPct ?? 15;
    return Math.max(50, Math.round(sub.monthlyFee * (1 - pct / 100)));
  }

  const walletBalance = reseller?.walletBalance ?? 0;
  const overdraftLimit = reseller?.overdraftLimitBdt ?? 0;
  const overdraftRemaining = Math.max(0, Number((walletBalance + overdraftLimit).toFixed(2)));
  const totalProfitEarned = reseller?.totalProfitEarnedBdt ?? 0;
  const smsRate = reseller?.smsSellingPriceBdt ?? 0.45;
  const brandName = reseller?.resellerBrandName || reseller?.fullName || 'POP / MAC Reseller Portal';
  const senderId = reseller?.smsSenderId || 'FIBERNETBD';

  const activeCount = zoneSubs.filter((s) => s.status === 'Active').length;
  const dueCount = zoneSubs.filter((s) => s.dueAmount > 0).length;
  const weakOpticalCount = zoneSubs.filter(
    (s) => s.opticalHealth !== 'Optimal' || s.onuRxDbm <= -25.5
  ).length;

  const filteredSubs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return zoneSubs.filter((s) => {
      if (statusFilter === 'weak') {
        if (s.opticalHealth === 'Optimal' && s.onuRxDbm > -25.5) return false;
      } else if (statusFilter !== 'all' && s.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.userId.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.pppoeUsername.toLowerCase().includes(q) ||
        (s.nidNumber || '').toLowerCase().includes(q)
      );
    });
  }, [zoneSubs, searchQuery, statusFilter]);

  const selectedBulkPreview = useMemo(() => {
    const targets = zoneSubs.filter((s) => selectedSubIds.includes(s.id));
    const totalWholesale = targets.reduce((sum, s) => sum + getSubWholesaleRate(s), 0);
    const totalRetail = targets.reduce((sum, s) => sum + s.monthlyFee, 0);
    return {
      count: targets.length,
      totalWholesale,
      totalProfit: Math.max(0, totalRetail - totalWholesale),
    };
  }, [zoneSubs, selectedSubIds, packages, reseller]);

  const selectedProvPkg = packages.find((p) => p.id === provPkgId) || packages[0];
  const provWholesaleCost = selectedProvPkg ? getWholesaleRate(selectedProvPkg) : 0;
  const provEstimatedProfit = selectedProvPkg
    ? Math.max(0, selectedProvPkg.monthlyFee - provWholesaleCost)
    : 0;

  function toggleSelectSub(id: string) {
    setSelectedSubIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleSelectAllFiltered() {
    const filteredIds = filteredSubs.map((s) => s.id);
    const allSelected = filteredIds.length > 0 && filteredIds.every((id) => selectedSubIds.includes(id));
    if (allSelected) {
      setSelectedSubIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedSubIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  }

  // Simulated Auto-OCR NID extraction helper (file upload or 1-click NID autofill)
  function runNidOcr(fileName?: string) {
    const sampleNids = [
      { nid: '1992472819403', name: 'Tanvir Mahmud', addr: `House 14, Road 6, ${reseller?.zone || 'Mirpur 10'}` },
      { nid: '1988529104821', name: 'Nusrat Jahan', addr: `Flat 4B, Block C, ${reseller?.zone || 'Pallabi'}` },
      { nid: '1995318472910', name: 'Kamran Hossain', addr: `Plot 22, Avenue 3, ${reseller?.zone || 'Kazipara'}` },
    ];
    const pick = sampleNids[Math.floor(Math.random() * sampleNids.length)];
    setProvNid(pick.nid);
    if (!provName.trim()) setProvName(pick.name);
    if (!provAddress.trim()) setProvAddress(pick.addr);
    setOcrStatus(
      fileName
        ? `Auto-OCR extracted NID ${pick.nid} from "${fileName}"`
        : `Auto-OCR scanned Smart NID ${pick.nid} (${pick.name})`
    );
  }

  async function handleInstantRecharge(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onOpenAuth();
      return;
    }
    setRecharging(true);
    try {
      const res = await ispApi.resellerInstantRecharge(token, {
        amount: Number(rechargeAmount),
        gateway: rechargeGateway,
        mobileNumber: rechargeMobile.trim() || undefined,
      });
      onNotify(res.message);
      setRechargeOpen(false);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Instant recharge failed.');
    } finally {
      setRecharging(false);
    }
  }

  async function handleProvisionSubscriber(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onOpenAuth();
      return;
    }
    if (creditAutoFrozen) {
      onNotify(creditFreezeReason || 'Credit limit auto-freeze active. Recharge wallet to activate subscribers.');
      return;
    }
    if (!selectedProvPkg || !provSplitterId) {
      onNotify('Select a package plan and an assigned splitter box first.');
      return;
    }
    setProvisioning(true);
    try {
      const res = await ispApi.resellerProvisionSubscriber(token, {
        fullName: provName.trim(),
        phone: provPhone.trim(),
        address: provAddress.trim() || undefined,
        nidNumber: provNid.trim() || undefined,
        connectionType: provConnType,
        packageId: selectedProvPkg.id,
        pppoeUsername: provPppoeUser.trim() || undefined,
        staticIp: provConnType === 'Static' ? provStaticIp.trim() || undefined : undefined,
        splitterId: provSplitterId,
        splitterPort: provSplitterPort.trim() ? Number(provSplitterPort) : undefined,
        onuMac: provOnuMac.trim() || undefined,
        onuModel: provOnuModel.trim() || undefined,
      });
      onNotify(
        `Activated ${res.subscriber.userId} (${res.subscriber.fullName}) · Deducted ৳${res.wholesaleDeducted.toLocaleString()} wholesale · Profit +৳${res.profitEarned.toLocaleString()} · ${res.syncMessage}`
      );
      setProvName('');
      setProvPhone('');
      setProvAddress('');
      setProvNid('');
      setProvPppoeUser('');
      setProvStaticIp('');
      setProvSplitterPort('');
      setProvOnuMac('');
      setOcrStatus('');
      setActiveTab('subscribers');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Subscriber provisioning failed.');
    } finally {
      setProvisioning(false);
    }
  }

  async function handleBulkRenew() {
    if (!token) {
      onOpenAuth();
      return;
    }
    if (selectedSubIds.length === 0) return;
    setBulkRenewing(true);
    try {
      const res = await ispApi.resellerBulkRenew(token, { subscriberIds: selectedSubIds });
      onNotify(res.message);
      setSelectedSubIds([]);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Bulk renewal failed.');
    } finally {
      setBulkRenewing(false);
    }
  }

  async function handlePollLaser(sub: Subscriber) {
    if (!token) {
      onOpenAuth();
      return;
    }
    setPollingSubId(sub.id);
    try {
      const updated = await ispApi.pollSubscriberLaser(token, sub.id);
      onNotify(
        `Live ONU Poll ${updated.userId}: ${updated.onuRxDbm.toFixed(2)} dBm (${updated.opticalHealth})`
      );
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Laser poll failed.');
    } finally {
      setPollingSubId(null);
    }
  }

  async function handleToggleMikrotik(sub: Subscriber) {
    if (!token) {
      onOpenAuth();
      return;
    }
    setTogglingSubId(sub.id);
    try {
      const res = await ispApi.toggleSubscriberStatus(token, sub.id);
      onNotify(`${sub.userId} status -> ${res.subscriber.status}: ${res.syncMessage}`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'MikroTik toggle failed.');
    } finally {
      setTogglingSubId(null);
    }
  }

  async function handleCollectPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !collectSub) {
      onOpenAuth();
      return;
    }
    setCollecting(true);
    try {
      const res = await ispApi.resellerCollectPayment(token, {
        userId: collectSub.userId,
        amount: Number(collectAmount),
        gateway: collectGateway,
      });
      onNotify(
        `Collected ৳${res.transaction.amount.toLocaleString()} from ${collectSub.userId} · Commission +৳${res.commissionEarned.toLocaleString()}`
      );
      setCollectSub(null);
      setCollectAmount('');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Payment collection failed.');
    } finally {
      setCollecting(false);
    }
  }

  async function handleCreateLineman(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onOpenAuth();
      return;
    }
    setCreatingLineman(true);
    try {
      const roleObj = resellerRoles.find((r) => r.id === selectedLmRoleId);
      const lm = await ispApi.resellerCreateLineman(token, {
        fullName: lmName.trim(),
        username: lmUsername.trim().toLowerCase(),
        phone: lmPhone.trim(),
        area: lmArea.trim() || reseller?.zone || 'Assigned Zone',
        password: lmPassword.trim(),
        customRoleId: roleObj?.id,
        customRoleTitle: roleObj?.title,
        permissions: selectedLmPerms,
      });
      onNotify(`Created reseller team account @${lm.username} (${lm.customRoleTitle || 'Field Lineman'}).`);
      setLmName('');
      setLmUsername('');
      setLmPhone('');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create lineman sub-account.');
    } finally {
      setCreatingLineman(false);
    }
  }

  async function handleCreateResellerRole(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onOpenAuth();
      return;
    }
    setSavingResRole(true);
    try {
      const res = await ispApi.createResellerCustomRole(token, {
        title: newResRoleTitle.trim(),
        roleCode: newResRoleCode.trim() || undefined,
        permissions: newResRolePerms,
      });
      setResellerRoles(res.roles || []);
      setShowNewResRoleForm(false);
      setNewResRoleTitle('');
      setNewResRoleCode('');
      setSelectedLmRoleId(res.role.id);
      setSelectedLmPerms([...res.role.permissions]);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create custom reseller role.');
    } finally {
      setSavingResRole(false);
    }
  }

  async function handleDeleteResellerRole(id: string) {
    if (!token) return;
    try {
      const res = await ispApi.deleteResellerCustomRole(token, id);
      setResellerRoles(res.roles || []);
      if (selectedLmRoleId === id) setSelectedLmRoleId('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete custom role.');
    }
  }

  async function handleAssignMemberRole(memberId: string, roleId: string) {
    if (!token) return;
    try {
      const updated = await ispApi.resellerUpdateLinemanRole(token, memberId, { customRoleId: roleId });
      onNotify(`Assigned "${updated.customRoleTitle || 'Role'}" to @${updated.username}.`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update team member role.');
    }
  }

  async function handleToggleLineman(id: string) {
    if (!token) {
      onOpenAuth();
      return;
    }
    try {
      const updated = await ispApi.resellerToggleLineman(token, id);
      onNotify(`Lineman @${updated.username} is now ${updated.active ? 'Active' : 'Suspended'}.`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update lineman status.');
    }
  }

  async function handleDeleteLineman(id: string) {
    if (!token) {
      onOpenAuth();
      return;
    }
    try {
      await ispApi.resellerDeleteLineman(token, id);
      onNotify('Removed local lineman sub-account.');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to remove lineman.');
    }
  }

  async function handleEscalateTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onOpenAuth();
      return;
    }
    setEscalating(true);
    try {
      const res = await ispApi.resellerEscalateTicket(token, {
        userId: escUserId,
        category: escCategory,
        priority: escPriority,
        targetTeam: escTargetTeam,
        message: escMessage.trim(),
      });
      onNotify(res.message);
      setEscMessage('');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to escalate ticket.');
    } finally {
      setEscalating(false);
    }
  }

  async function handleSendBrandedSms(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onOpenAuth();
      return;
    }
    setSendingSms(true);
    try {
      const res = await ispApi.sendSms(token, {
        userId: smsTarget,
        message: smsText,
        channel: 'SMS',
      });
      onNotify(
        `Sent ${res.count} branded SMS via Sender ID "${res.senderId || senderId}" (Cost ৳${(res.totalCostBdt ?? 0).toFixed(2)}).`
      );
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'SMS dispatch failed.');
    } finally {
      setSendingSms(false);
    }
  }

  async function handleManualTopUpRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onOpenAuth();
      return;
    }
    setSubmittingTopUp(true);
    try {
      await ispApi.createResellerTopUpRequest(token, {
        amount: Number(manualTopUpAmount),
        gateway: manualTopUpGw,
        trxId: manualTopUpTrx.trim(),
        note: manualTopUpNote.trim() || undefined,
      });
      onNotify('Manual wallet top-up request submitted for /head approval.');
      setManualTopUpTrx('');
      setManualTopUpNote('');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to submit manual top-up request.');
    } finally {
      setSubmittingTopUp(false);
    }
  }

  const assignedRouter = routers[0];
  const assignedOlt = olts[0];
  const escSubObj = zoneSubs.find((s) => s.userId === escUserId);

  return (
    <div className="space-y-5">
      {/* White-Label Reseller Brand Header */}
      <div className="noc-card rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-500/35 bg-cyan-500/10">
              <Building2 className="h-5 w-5 text-cyan-400" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold text-slate-100">{brandName}</h2>
                <span className="font-mono text-xs font-semibold text-cyan-400">
                  {reseller?.employeeCode || 'RES-01'}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-slate-400">
                <span>Zone: {reseller?.zone || 'Assigned POP Zone'}</span>
                <span className="text-slate-600">·</span>
                <span>NAS: {assignedRouter?.name || 'POP MikroTik'}</span>
                <span className="text-slate-600">·</span>
                <span>
                  OLT: {assignedOlt?.name || 'Assigned OLT'} ({(reseller?.assignedOltPorts || ['GPON 0/1']).join(', ')})
                </span>
                <span className="text-slate-600">·</span>
                <span>VLAN {reseller?.vlanId ?? 2010}</span>
                <span className="text-slate-600">·</span>
                <span>
                  SMS Sender ID: <strong className="text-cyan-300">{senderId}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('provision')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-cyan-500/50 whitespace-nowrap"
            >
              <UserPlus className="h-3.5 w-3.5 text-cyan-400" />
              <span>1-Click Add Customer</span>
            </button>
            <button
              type="button"
              onClick={() => setRechargeOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>Add Balance via bKash / Nagad / Gateway</span>
            </button>
          </div>
        </div>
      </div>

      {/* Credit Limit Auto-Freeze Guard, Custom Retail Margin & Monthly Statement PDF */}
      <ResellerCreditAndStatementPanel
        token={token}
        resellerId={reseller?.id || 'res-1'}
        brandName={brandName}
        zone={reseller?.zone || 'Assigned POP Zone'}
        walletBalance={walletBalance}
        overdraftLimit={overdraftLimit}
        totalProfitEarned={totalProfitEarned}
        subscribers={zoneSubs}
        packages={packages}
        transactions={transactions}
        onNotify={onNotify}
        onAutoFreezeChange={(frozen, reason) => {
          setCreditAutoFrozen(frozen);
          setCreditFreezeReason(reason);
        }}
      />

      {/* Standalone Micro-ISP Plan Quota Bar */}
      {reseller?.isStandaloneMicroIsp && (
        <div className="noc-card rounded-xl border border-emerald-500/30 px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span className="font-mono font-bold text-emerald-300">
              {reseller.microIspPlan || 'Micro-ISP Plan'}
            </span>
            <span className="text-slate-600">·</span>
            <span className="font-mono tabular-nums text-slate-200">
              Subscribers: <strong>{zoneSubs.length}</strong> / {reseller.maxSubscribersLimit ?? 100}
            </span>
            <span className="text-slate-600">·</span>
            <span className="font-mono tabular-nums text-slate-200">
              Linemen: <strong>{linemen.length}</strong> / {reseller.maxLinemenLimit ?? 1}
            </span>
            <span className="text-slate-600">·</span>
            <span className="font-mono text-slate-400">
              Valid Until: <strong className="text-cyan-300">{reseller.subscriptionExpiresAt || 'Active'}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="h-2 w-36 overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full ${
                  zoneSubs.length >= (reseller.maxSubscribersLimit ?? 100) * 0.9
                    ? 'bg-rose-400'
                    : 'bg-emerald-400'
                }`}
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(4, Math.round((zoneSubs.length / Math.max(1, reseller.maxSubscribersLimit ?? 100)) * 100))
                  )}%`,
                }}
              />
            </div>
            <span className="font-mono text-[11px] tabular-nums text-slate-400">
              {Math.min(
                100,
                Math.round((zoneSubs.length / Math.max(1, reseller.maxSubscribersLimit ?? 100)) * 100)
              )}
              % Used
            </span>
          </div>
        </div>
      )}

      {/* 4-KPI Financial & Optical Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Current Wallet Balance</span>
            <Wallet className="h-4 w-4 text-cyan-400" />
          </div>
          <div
            className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
              walletBalance < 0 ? 'text-amber-300' : 'text-slate-100'
            }`}
          >
            ৳{walletBalance.toLocaleString()}
          </div>
          <div className="mt-1 flex items-center justify-between text-xs">
            <span className="text-slate-400">
              {walletBalance < 0 ? 'Using overdraft credit' : 'Ready for instant provisioning'}
            </span>
            <button
              type="button"
              onClick={() => setRechargeOpen(true)}
              className="font-semibold text-cyan-400 hover:text-cyan-300"
            >
              + Recharge
            </button>
          </div>
        </div>

        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Overdraft Credit Remaining</span>
            <CreditCard className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            ৳{overdraftRemaining.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-400 tabular-nums">
            Approved Overdraft Limit: ৳{overdraftLimit.toLocaleString()}
          </div>
        </div>

        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Total Profit Earned</span>
            <Activity className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            ৳{totalProfitEarned.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-400 tabular-nums">
            Retail-to-Wholesale spread &amp; {reseller?.commissionPct ?? 15}% split
          </div>
        </div>

        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Zone Subscribers &amp; Optical</span>
            <Radio className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {zoneSubs.length}
          </div>
          <div className="mt-1 font-mono text-xs tabular-nums">
            <span className="text-emerald-400">{activeCount} Active</span>
            <span className="mx-1.5 text-slate-600">·</span>
            <span className="text-amber-300">{dueCount} Due</span>
            <span className="mx-1.5 text-slate-600">·</span>
            <span className={weakOpticalCount > 0 ? 'text-rose-400' : 'text-slate-400'}>
              {weakOpticalCount} Weak dBm
            </span>
          </div>
        </div>
      </div>

      {/* Instant Online Recharge Modal */}
      {rechargeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <form
            onSubmit={handleInstantRecharge}
            className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0d1526] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-cyan-400" />
                <h3 className="font-display text-sm font-bold text-slate-100">
                  Instant Online Wallet Recharge
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRechargeOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Select Payment Gateway
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(['bKash', 'Nagad', 'Rocket', 'Wallet'] as const).map((gw) => (
                  <button
                    key={gw}
                    type="button"
                    onClick={() => setRechargeGateway(gw)}
                    className={`rounded-lg border py-2 text-xs font-bold transition ${
                      rechargeGateway === gw
                        ? 'border-cyan-500 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-700 bg-[#090d16] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {gw === 'Wallet' ? 'Card / SSL' : gw}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Quick Preset Amount (BDT)
              </label>
              <div className="grid grid-cols-4 gap-2 mb-2.5">
                {[2000, 5000, 10000, 25000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setRechargeAmount(String(amt))}
                    className={`rounded-lg border py-1.5 font-mono text-xs font-bold tabular-nums ${
                      Number(rechargeAmount) === amt
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-700 bg-[#090d16] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    ৳{amt.toLocaleString()}
                  </button>
                ))}
              </div>
              <input
                type="number"
                required
                min={100}
                max={500000}
                value={rechargeAmount}
                onChange={(e) => setRechargeAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-sm font-bold text-emerald-400 tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                Payer Mobile / Account Number
              </label>
              <input
                type="tel"
                required
                value={rechargeMobile}
                onChange={(e) => setRechargeMobile(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
              />
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3 text-xs flex items-center justify-between">
              <span className="text-slate-400">Projected Wallet Balance</span>
              <span className="font-mono font-bold text-emerald-400 tabular-nums">
                ৳{(walletBalance + (Number(rechargeAmount) || 0)).toLocaleString()}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRechargeOpen(false)}
                className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={recharging}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
              >
                <Zap className="h-3.5 w-3.5" />
                <span>{recharging ? 'Processing Gateway...' : `Credit ৳${Number(rechargeAmount || 0).toLocaleString()} Instantly`}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Segmented Workspace Navigation */}
      <div className="noc-card rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#090d16] p-1">
            {(
              [
                { id: 'subscribers' as ResellerTab, label: `Subscribers & Bulk Renew (${zoneSubs.length})`, icon: Users },
                { id: 'auto-onu-ztp' as ResellerTab, label: `Auto ONU ZTP (${(data.discoveredOnus || []).length})`, icon: Cpu },
                { id: 'provision' as ResellerTab, label: '1-Click Customer & ONU Provisioning', icon: UserPlus },
                { id: 'linemen' as ResellerTab, label: `Team & Custom Roles (${linemen.length})`, icon: HardHat },
                { id: 'escalations' as ResellerTab, label: `Fiber Escalations (${tickets.length})`, icon: ShieldAlert },
                { id: 'wallet-sms' as ResellerTab, label: 'Rate Card, Wallet & Branded SMS', icon: Receipt },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                    active
                      ? 'bg-cyan-500/20 text-cyan-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? 'text-cyan-400' : 'text-slate-500'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* TAB 1: ZONE SUBSCRIBERS, LIVE ONU dBm & MULTI-SELECT BULK RENEWAL */}
        {activeTab === 'subscribers' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search User ID, name, phone, PPPoE, NID..."
                  className="w-64 rounded-lg border border-slate-700 bg-[#090d16] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
                />
                <div className="flex items-center rounded-lg border border-slate-800 bg-[#090d16] p-0.5 text-xs">
                  {(
                    [
                      { k: 'all', label: 'All' },
                      { k: 'Active', label: 'Active' },
                      { k: 'Due', label: 'Due' },
                      { k: 'Suspended', label: 'Suspended' },
                      { k: 'weak', label: 'Weak dBm' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.k}
                      type="button"
                      onClick={() => setStatusFilter(f.k)}
                      className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                        statusFilter === f.k
                          ? 'bg-slate-800 text-cyan-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bulk Renewal Action Bar */}
              {selectedBulkPreview.count > 0 && (
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-cyan-500/40 bg-cyan-950/25 px-3.5 py-2 text-xs">
                  <span className="font-semibold text-cyan-200 tabular-nums">
                    {selectedBulkPreview.count} selected
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="font-mono text-slate-300 tabular-nums">
                    Wholesale Debit: <strong className="text-amber-300">৳{selectedBulkPreview.totalWholesale.toLocaleString()}</strong>
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="font-mono text-emerald-400 tabular-nums">
                    Profit: +৳{selectedBulkPreview.totalProfit.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    disabled={bulkRenewing}
                    onClick={() => void handleBulkRenew()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-cyan-600 px-3 py-1 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-60 whitespace-nowrap"
                  >
                    <RefreshCw className={`h-3 w-3 ${bulkRenewing ? 'animate-spin' : ''}`} />
                    <span>{bulkRenewing ? 'Renewing...' : `Bulk Renew (${selectedBulkPreview.count})`}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Inline Payment Collection Bar */}
            {collectSub && (
              <form
                onSubmit={handleCollectPayment}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/40 bg-emerald-950/15 p-3.5 text-xs"
              >
                <div>
                  <span className="font-semibold text-slate-100">
                    Collect Payment — {collectSub.fullName} ({collectSub.userId})
                  </span>
                  <span className="ml-2 font-mono text-amber-300 tabular-nums">
                    Current Due: ৳{collectSub.dueAmount.toLocaleString()}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    required
                    min={50}
                    max={100000}
                    value={collectAmount}
                    onChange={(e) => setCollectAmount(e.target.value)}
                    placeholder="Amount (৳)"
                    className="w-28 rounded border border-slate-700 bg-[#090d16] px-2.5 py-1.5 font-mono text-xs text-slate-100 tabular-nums"
                  />
                  <select
                    value={collectGateway}
                    onChange={(e) => setCollectGateway(e.target.value as 'Cash' | 'bKash' | 'Nagad')}
                    className="rounded border border-slate-700 bg-[#090d16] px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    <option value="Cash">Cash</option>
                    <option value="bKash">bKash</option>
                    <option value="Nagad">Nagad</option>
                  </select>
                  <button
                    type="submit"
                    disabled={collecting}
                    className="rounded bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    {collecting ? 'Recording...' : 'Confirm Collection'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCollectSub(null)}
                    className="rounded border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* Subscribers Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#090f1d] text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="w-9 px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={
                          filteredSubs.length > 0 &&
                          filteredSubs.every((s) => selectedSubIds.includes(s.id))
                        }
                        onChange={toggleSelectAllFiltered}
                        className="h-3.5 w-3.5 accent-cyan-500"
                      />
                    </th>
                    <th className="px-3 py-2.5 font-semibold">Subscriber / PPPoE</th>
                    <th className="px-3 py-2.5 font-semibold">Package &amp; Wholesale</th>
                    <th className="px-3 py-2.5 font-semibold">Live ONU dBm &amp; Splitter</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Due / Next Bill</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Zone Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredSubs.map((sub) => {
                    const checked = selectedSubIds.includes(sub.id);
                    const wsRate = getSubWholesaleRate(sub);
                    const sp = splitters.find((x) => x.id === sub.splitterId);
                    const opticalTone =
                      sub.opticalHealth === 'LOS / Critical' || sub.onuRxDbm <= -28
                        ? 'text-rose-400'
                        : sub.opticalHealth === 'Weak Signal' || sub.onuRxDbm <= -25.5
                          ? 'text-amber-300'
                          : 'text-emerald-400';

                    return (
                      <tr key={sub.id} className={checked ? 'bg-cyan-950/20' : 'hover:bg-slate-900/40'}>
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelectSub(sub.id)}
                            className="h-3.5 w-3.5 accent-cyan-500"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-100">{sub.fullName}</div>
                          <div className="font-mono text-[11px] text-slate-400">
                            <span className="text-cyan-400">{sub.userId}</span> · {sub.pppoeUsername} · {sub.phone}
                            {sub.nidNumber ? ` · NID ${sub.nidNumber}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-200">{sub.packageName}</div>
                          <div className="font-mono text-[11px] tabular-nums text-slate-400">
                            Retail ৳{sub.monthlyFee.toLocaleString()} ·{' '}
                            <span className="text-emerald-400">Buy ৳{wsRate.toLocaleString()}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <div>
                              {(() => {
                                const isCrit =
                                  sub.opticalHealth === 'LOS / Critical' || sub.onuRxDbm <= -27;
                                const isWarn =
                                  !isCrit &&
                                  (sub.opticalHealth === 'Weak Signal' || sub.onuRxDbm <= -24);
                                return (
                                  <div
                                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                                      isCrit
                                        ? 'border-rose-500/50 bg-rose-500/15 text-rose-200 shadow-[0_0_12px_-3px_rgba(244,63,94,0.55)] motion-safe:animate-pulse'
                                        : isWarn
                                          ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                                          : `border-transparent px-0 py-0 ${opticalTone}`
                                    }`}
                                  >
                                    {(isCrit || isWarn) && (
                                      <span className="relative flex h-1.5 w-1.5 shrink-0">
                                        <span
                                          className={`absolute inline-flex h-full w-full rounded-full opacity-75 motion-safe:animate-ping ${
                                            isCrit ? 'bg-rose-400' : 'bg-amber-400'
                                          }`}
                                        />
                                        <span
                                          className={`relative inline-flex h-1.5 w-1.5 rounded-full ${
                                            isCrit ? 'bg-rose-400' : 'bg-amber-400'
                                          }`}
                                        />
                                      </span>
                                    )}
                                    <span>
                                      {sub.onuRxDbm.toFixed(1)} dBm · {sub.opticalHealth}
                                    </span>
                                  </div>
                                );
                              })()}
                              <div className="font-mono text-[10px] text-slate-500">
                                {sp?.code || sub.splitterId} P{sub.splitterPort} · {sub.ponPort}
                              </div>
                            </div>
                            <button
                              type="button"
                              title="Poll Live ONU dBm"
                              disabled={pollingSubId === sub.id}
                              onClick={() => void handlePollLaser(sub)}
                              className="rounded border border-slate-700 bg-slate-800/80 px-1.5 py-1 text-[10px] font-semibold text-cyan-300 hover:border-cyan-500/50"
                            >
                              {pollingSubId === sub.id ? '...' : 'Poll'}
                            </button>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          <div className={sub.dueAmount > 0 ? 'font-bold text-amber-300' : 'text-emerald-400'}>
                            {sub.dueAmount > 0 ? `৳${sub.dueAmount.toLocaleString()}` : 'Paid'}
                          </div>
                          <div className="text-[10px] text-slate-500">{sub.nextBillingDate}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`font-mono text-[11px] font-bold ${
                              sub.status === 'Active'
                                ? 'text-emerald-400'
                                : sub.status === 'Due'
                                  ? 'text-amber-300'
                                  : 'text-rose-400'
                            }`}
                          >
                            {sub.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setCollectSub(sub);
                                setCollectAmount(String(sub.dueAmount > 0 ? sub.dueAmount : sub.monthlyFee));
                              }}
                              className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                            >
                              Collect
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenInvoice(sub)}
                              className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/40"
                            >
                              Invoice
                            </button>
                            <button
                              type="button"
                              disabled={togglingSubId === sub.id}
                              onClick={() => void handleToggleMikrotik(sub)}
                              title={sub.status === 'Suspended' ? 'Enable on MikroTik' : 'Suspend on MikroTik'}
                              className="rounded border border-slate-700 bg-slate-800 p-1 text-slate-300 hover:border-cyan-500/40"
                            >
                              <Power className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEscUserId(sub.userId);
                                setActiveTab('escalations');
                              }}
                              title="Escalate physical fiber issue to /noc & /engr"
                              className="rounded border border-rose-500/40 bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/20"
                            >
                              <AlertTriangle className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredSubs.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500">
                        No subscribers match your filter in this reseller zone.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: 1-CLICK CUSTOMER & ONU PROVISIONING */}
        {/* TAB: ZERO-TOUCH AUTO ONU PROVISIONING (RESELLER / SUB-RESELLER / MAC EXCLUSIVE) */}
        {activeTab === 'auto-onu-ztp' && (
          <ResellerZtpAutoOnuPanel
            token={token}
            onRefreshWorkspace={onRefresh}
            onNotify={onNotify}
            onOpenAuth={onOpenAuth}
          />
        )}

        {/* TAB 2: 1-CLICK PROVISIONING WITH NID OCR */}
        {activeTab === 'provision' && (
          <form onSubmit={handleProvisionSubscriber} className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              {/* Auto-OCR / Manual NID Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#090f1d] p-3.5">
                <div className="flex items-center gap-2.5">
                  <FileScan className="h-4 w-4 text-cyan-400" />
                  <div>
                    <div className="text-xs font-bold text-slate-100">
                      Customer KYC — Auto-OCR or Manual Smart NID Entry
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {ocrStatus || 'Upload Smart NID image or run 1-click Auto-OCR to prefill subscriber identity'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <label className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/50">
                    Upload NID Scan
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) runNidOcr(f.name);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => runNidOcr()}
                    className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
                  >
                    Auto-OCR NID
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Subscriber Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={provName}
                    onChange={(e) => setProvName(e.target.value)}
                    placeholder="e.g. Md. Rafiqul Islam"
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={provPhone}
                    onChange={(e) => setProvPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Smart NID / Passport Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={provNid}
                    onChange={(e) => setProvNid(e.target.value)}
                    placeholder="10 or 13/17 digit NID"
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Installation Address
                  </label>
                  <input
                    type="text"
                    value={provAddress}
                    onChange={(e) => setProvAddress(e.target.value)}
                    placeholder={`Flat / House / Road, ${reseller?.zone || 'Zone'}`}
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                  />
                </div>
              </div>

              {/* Network & Assigned Splitter / OLT PON Selection */}
              <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-4 space-y-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
                  PPPoE / Static IP &amp; Assigned OLT Splitter Port
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Connection Type</label>
                    <select
                      value={provConnType}
                      onChange={(e) => setProvConnType(e.target.value as 'PPPoE' | 'Static')}
                      className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                    >
                      <option value="PPPoE">PPPoE (Auto Secret)</option>
                      <option value="Static">Static IP (Simple Queue)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      {provConnType === 'Static' ? 'Static IP Address' : 'PPPoE Username (Auto if blank)'}
                    </label>
                    {provConnType === 'Static' ? (
                      <input
                        type="text"
                        value={provStaticIp}
                        onChange={(e) => setProvStaticIp(e.target.value)}
                        placeholder="103.145.120.88"
                        className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
                      />
                    ) : (
                      <input
                        type="text"
                        value={provPppoeUser}
                        onChange={(e) => setProvPppoeUser(e.target.value)}
                        placeholder="res01_rafiq1042"
                        className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
                      />
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Bandwidth Package *</label>
                    <select
                      value={provPkgId}
                      onChange={(e) => setProvPkgId(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                    >
                      {packages.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.speedMbps}M · Buy ৳{getWholesaleRate(p)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Assigned Splitter Box / OLT PON *
                    </label>
                    <select
                      required
                      value={provSplitterId}
                      onChange={(e) => setProvSplitterId(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
                    >
                      {splitters.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.code} ({sp.ponPort}) — {sp.locationAddress} [{sp.usedPorts}/{sp.totalPorts} used]
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Splitter Port (Auto if blank)</label>
                    <input
                      type="number"
                      min={1}
                      max={32}
                      value={provSplitterPort}
                      onChange={(e) => setProvSplitterPort(e.target.value)}
                      placeholder="Auto free port"
                      className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">ONU MAC Address</label>
                    <input
                      type="text"
                      value={provOnuMac}
                      onChange={(e) => setProvOnuMac(e.target.value)}
                      placeholder="E0:67:B3:AA:10:42"
                      className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] text-slate-400">ONU Model</label>
                    <input
                      type="text"
                      value={provOnuModel}
                      onChange={(e) => setProvOnuModel(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Live Wholesale Cost & MikroTik Provisioning Summary Sidebar */}
            <div className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 flex flex-col justify-between space-y-4 lg:col-span-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
                  <Router className="h-4 w-4 text-cyan-400" />
                  <span>Automated Wholesale Settlement</span>
                </div>
                <div className="space-y-2 border-y border-slate-800 py-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Selected Package</span>
                    <span className="font-semibold text-slate-100">
                      {selectedProvPkg?.speedMbps || 0} Mbps
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Customer Retail MRP</span>
                    <span className="font-mono text-slate-200 tabular-nums">
                      ৳{(selectedProvPkg?.monthlyFee ?? 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Your Wholesale Debit</span>
                    <span className="font-mono font-bold text-amber-300 tabular-nums">
                      -৳{provWholesaleCost.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Instant Profit Margin</span>
                    <span className="font-mono font-bold text-emerald-400 tabular-nums">
                      +৳{provEstimatedProfit.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Wallet + Overdraft Available</span>
                    <span className="font-mono font-semibold text-cyan-300 tabular-nums">
                      ৳{overdraftRemaining.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Target POP MikroTik</span>
                    <span className="font-mono text-[11px] text-slate-200">
                      {assignedRouter?.name || 'Auto POP NAS'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Branded Welcome SMS</span>
                    <span className="font-mono text-[11px] text-cyan-300">{senderId}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {overdraftRemaining < provWholesaleCost && (
                  <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-2.5 text-[11px] text-rose-300">
                    Wallet + Overdraft credit is below ৳{provWholesaleCost.toLocaleString()}. Use Instant Recharge to continue.
                  </div>
                )}
                <button
                  type="submit"
                  disabled={provisioning || overdraftRemaining < provWholesaleCost}
                  className="w-full rounded-lg bg-cyan-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
                >
                  {provisioning
                    ? 'Provisioning on POP MikroTik...'
                    : `Activate & Deduct ৳${provWholesaleCost.toLocaleString()}`}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* TAB 3: LOCAL TEAM, LINEMEN & CUSTOM ROLES */}
        {activeTab === 'linemen' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <form
              onSubmit={handleCreateLineman}
              className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 space-y-3 lg:col-span-5"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
                <HardHat className="h-4 w-4 text-cyan-400" />
                <span>Create Reseller Team / Lineman Login</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Issue zone-scoped team accounts with custom roles (e.g., Bill Collector, ONU Installer, or Support) — staff can log in using their username + password.
              </p>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Assign Custom Role Template
                </label>
                <select
                  value={selectedLmRoleId}
                  onChange={(e) => {
                    const rid = e.target.value;
                    setSelectedLmRoleId(rid);
                    const found = resellerRoles.find((r) => r.id === rid);
                    if (found) setSelectedLmPerms([...found.permissions]);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-cyan-200"
                >
                  <option value="">Standard Field Lineman (Custom Perms Below)</option>
                  {resellerRoles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.roleCode}: {r.title} ({r.permissions.length} perms)
                    </option>
                  ))}
                </select>
              </div>

              <input
                type="text"
                required
                value={lmName}
                onChange={(e) => setLmName(e.target.value)}
                placeholder="Full Name (e.g. Arif Hossain)"
                className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={lmUsername}
                  onChange={(e) => setLmUsername(e.target.value)}
                  placeholder="Username (lm_arif)"
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                />
                <input
                  type="password"
                  required
                  minLength={4}
                  value={lmPassword}
                  onChange={(e) => setLmPassword(e.target.value)}
                  placeholder="Password"
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="tel"
                  required
                  value={lmPhone}
                  onChange={(e) => setLmPhone(e.target.value)}
                  placeholder="Mobile (017XXXXXXXX)"
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                />
                <input
                  type="text"
                  required
                  value={lmArea}
                  onChange={(e) => setLmArea(e.target.value)}
                  placeholder="Assigned Sub-Area / Road"
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#090d16] p-2.5">
                <div className="mb-1.5 text-[10px] font-bold uppercase text-slate-400">
                  Team Permissions ({selectedLmPerms.length})
                </div>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {resellerPermCatalog.map((perm) => {
                    const checked = selectedLmPerms.includes(perm.key);
                    return (
                      <label
                        key={perm.key}
                        className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-300"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedLmPerms((prev) =>
                              prev.includes(perm.key)
                                ? prev.filter((k) => k !== perm.key)
                                : [...prev, perm.key]
                            )
                          }
                          className="accent-cyan-500"
                        />
                        <span className="truncate">{perm.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={creatingLineman}
                className="w-full rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-60"
              >
                {creatingLineman ? 'Creating...' : 'Create Team / Lineman Login'}
              </button>
            </form>

            <div className="space-y-4 lg:col-span-7">
              {/* Custom Reseller Roles Panel */}
              <div className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    <span>Reseller Custom Roles ({resellerRoles.length})</span>
                  </div>
                  {allowResellerCustomRoles && (
                    <button
                      type="button"
                      onClick={() => setShowNewResRoleForm((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{showNewResRoleForm ? 'Close' : '+ New Reseller Role'}</span>
                    </button>
                  )}
                </div>

                {showNewResRoleForm && (
                  <form
                    onSubmit={handleCreateResellerRole}
                    className="space-y-2.5 rounded-lg border border-emerald-500/35 bg-[#090d16] p-3 text-xs"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        required
                        value={newResRoleTitle}
                        onChange={(e) => setNewResRoleTitle(e.target.value)}
                        placeholder="Role Name (e.g. Night Fiber Support)"
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={newResRoleCode}
                        onChange={(e) => setNewResRoleCode(e.target.value.toUpperCase())}
                        placeholder="Code (e.g. RES-NIGHT)"
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-emerald-300"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                      {resellerPermCatalog.map((perm) => (
                        <label
                          key={perm.key}
                          className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-300"
                        >
                          <input
                            type="checkbox"
                            checked={newResRolePerms.includes(perm.key)}
                            onChange={() =>
                              setNewResRolePerms((prev) =>
                                prev.includes(perm.key)
                                  ? prev.filter((k) => k !== perm.key)
                                  : [...prev, perm.key]
                              )
                            }
                            className="accent-emerald-400"
                          />
                          <span className="truncate">{perm.label}</span>
                        </label>
                      ))}
                    </div>
                    <button
                      type="submit"
                      disabled={savingResRole}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                    >
                      {savingResRole ? 'Saving Role...' : 'Save Reseller Custom Role'}
                    </button>
                  </form>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {resellerRoles.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-start justify-between gap-2 rounded-lg border border-slate-800 bg-[#090d16] p-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-bold text-emerald-300">
                            {r.roleCode}
                          </span>
                          <span className="truncate font-semibold text-white">{r.title}</span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-400">
                          {r.permissions.length} perms ·{' '}
                          {r.ownerScopeId === 'global' ? 'Standard Template' : 'Your Custom Role'}
                        </div>
                      </div>
                      {r.ownerScopeId !== 'global' && !r.lockedByMasterOwner && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteResellerRole(r.id)}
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

              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Your Zone Team &amp; Linemen ({linemen.length})
                </div>
                {linemen.map((lm) => (
                  <div
                    key={lm.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#090f1d] p-3.5 text-xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-100">{lm.fullName}</span>
                        <span className="rounded border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
                          {lm.customRoleTitle || 'Field Lineman'}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                        <span className="text-cyan-400">@{lm.username}</span> · {lm.phone} · {lm.area}
                        {lm.permissions && ` · ${lm.permissions.length} perms`}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {resellerRoles.length > 0 && (
                        <select
                          value={lm.customRoleId || ''}
                          onChange={(e) => {
                            if (e.target.value) void handleAssignMemberRole(lm.id, e.target.value);
                          }}
                          className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200"
                          title="Assign Role"
                        >
                          <option value="">Switch Role...</option>
                          {resellerRoles.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.title}
                            </option>
                          ))}
                        </select>
                      )}
                      <span
                        className={`font-mono text-[11px] font-bold ${
                          lm.active ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {lm.active ? 'Active' : 'Suspended'}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleToggleLineman(lm.id)}
                        className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/40"
                      >
                        {lm.active ? 'Suspend' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteLineman(lm.id)}
                        className="rounded border border-rose-500/40 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                        title="Remove Lineman"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                {linemen.length === 0 && (
                  <div className="rounded-xl border border-slate-800 bg-[#090f1d] p-6 text-center text-xs text-slate-500">
                    No local team accounts created yet. Add your first team member on the left.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: PHYSICAL FIBER TICKET ESCALATION TO /noc & /engr */}
        {activeTab === 'escalations' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <form
              onSubmit={handleEscalateTicket}
              className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 space-y-3 lg:col-span-5"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
                <ShieldAlert className="h-4 w-4 text-rose-400" />
                <span>Escalate Physical Fiber Ticket to /noc &amp; /engr</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Automatically attaches subscriber&apos;s live ONU dBm reading, OLT PON port, and Splitter GPS coordinates.
              </p>

              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Zone Subscriber *</label>
                <select
                  required
                  value={escUserId}
                  onChange={(e) => setEscUserId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                >
                  {zoneSubs.map((s) => (
                    <option key={s.id} value={s.userId}>
                      {s.userId} — {s.fullName} ({s.onuRxDbm.toFixed(1)} dBm)
                    </option>
                  ))}
                </select>
                {escSubObj && (
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    Optical: <strong className="text-cyan-300">{escSubObj.onuRxDbm.toFixed(1)} dBm</strong> ·{' '}
                    {escSubObj.ponPort} · {splitters.find((sp) => sp.id === escSubObj.splitterId)?.code || escSubObj.splitterId}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Fault Category</label>
                  <select
                    value={escCategory}
                    onChange={(e) => setEscCategory(e.target.value as SupportTicket['category'])}
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                  >
                    <option value="LOS / Fiber Cut">LOS / Fiber Cut</option>
                    <option value="Slow Speed">High Attenuation / Slow Speed</option>
                    <option value="ONU Installation">ONU Activation / Config</option>
                    <option value="Router Setup">POP VLAN / Router Issue</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Priority</label>
                  <select
                    value={escPriority}
                    onChange={(e) => setEscPriority(e.target.value as 'Critical' | 'Standard' | 'Corporate')}
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                  >
                    <option value="Critical">Critical (Immediate)</option>
                    <option value="Standard">Standard</option>
                    <option value="Corporate">Corporate SLA</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Escalate Destination Desk</label>
                <select
                  value={escTargetTeam}
                  onChange={(e) => setEscTargetTeam(e.target.value as 'both' | 'noc' | 'engineer')}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                >
                  <option value="both">Both NOC (/noc) &amp; Field Engineering (/engr)</option>
                  <option value="noc">NOC Desk (/noc) Only</option>
                  <option value="engineer">Field Engineering (/engr) Only</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Physical Fault Notes *</label>
                <textarea
                  required
                  rows={3}
                  value={escMessage}
                  onChange={(e) => setEscMessage(e.target.value)}
                  placeholder="Describe fiber cut pole location, blinking red LOS LED, or splitter core issue..."
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>

              <button
                type="submit"
                disabled={escalating || zoneSubs.length === 0}
                className="w-full rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-60"
              >
                {escalating ? 'Escalating to NOC / Field...' : 'Escalate Ticket to /noc & /engr'}
              </button>
            </form>

            <div className="space-y-2.5 lg:col-span-7">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Escalated Zone Tickets ({tickets.length})
              </div>
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-slate-800 bg-[#090f1d] p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-mono">
                      <span className="font-bold text-cyan-400">{t.ticketNo}</span>
                      <span className="text-slate-600">·</span>
                      <span className={t.category === 'LOS / Fiber Cut' ? 'font-bold text-rose-400' : 'text-amber-300'}>
                        {t.category}
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-300">{t.userId}</span>
                    </div>
                    <span
                      className={`font-mono text-[11px] font-bold ${
                        t.status === 'Resolved'
                          ? 'text-emerald-400'
                          : t.status === 'In Progress'
                            ? 'text-cyan-300'
                            : 'text-amber-300'
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>
                  <div className="text-slate-200">{t.message}</div>
                  <div className="font-mono text-[11px] text-slate-500">
                    Assigned: {t.assignedTo}
                    {t.splitterCode ? ` · Splitter ${t.splitterCode}` : ''}
                    {' · '}
                    {new Date(t.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
              {tickets.length === 0 && (
                <div className="rounded-xl border border-slate-800 bg-[#090f1d] p-6 text-center text-xs text-slate-500">
                  No open escalations in your zone.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: CUSTOM WHOLESALE RATE CARD, BRANDED SMS & WALLET LEDGER */}
        {activeTab === 'wallet-sms' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Assigned Wholesale Rate Card */}
              <div className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 space-y-3 lg:col-span-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
                    <Receipt className="h-4 w-4 text-cyan-400" />
                    <span>Your Custom Wholesale Rate Card</span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    SMS Rate: <strong className="text-cyan-300">৳{smsRate.toFixed(2)}/SMS</strong>
                  </span>
                </div>
                <div className="overflow-x-auto rounded-lg border border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 bg-[#080d18] text-[11px] text-slate-400">
                        <th className="px-3 py-2 font-semibold">Package</th>
                        <th className="px-3 py-2 text-right font-semibold">Retail MRP</th>
                        <th className="px-3 py-2 text-right font-semibold">Wholesale</th>
                        <th className="px-3 py-2 text-right font-semibold">Your Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                      {packages.map((p) => {
                        const buy = getWholesaleRate(p);
                        const profit = Math.max(0, p.monthlyFee - buy);
                        return (
                          <tr key={p.id}>
                            <td className="px-3 py-2 font-sans font-medium text-slate-200">
                              {p.name} ({p.speedMbps}M)
                            </td>
                            <td className="px-3 py-2 text-right text-slate-400">৳{p.monthlyFee}</td>
                            <td className="px-3 py-2 text-right font-bold text-amber-300">৳{buy}</td>
                            <td className="px-3 py-2 text-right font-bold text-emerald-400">+৳{profit}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* White-Label Branded SMS Dispatch */}
              <form
                onSubmit={handleSendBrandedSms}
                className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 space-y-3 lg:col-span-6"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
                    <MessageSquareText className="h-4 w-4 text-cyan-400" />
                    <span>White-Label Branded SMS Dispatch</span>
                  </div>
                  <span className="font-mono text-[11px] text-cyan-300">
                    Sender ID: {senderId}
                  </span>
                </div>
                <select
                  value={smsTarget}
                  onChange={(e) => setSmsTarget(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                >
                  <option value="DUE_ALL">All Due Subscribers in My Zone ({dueCount})</option>
                  {zoneSubs.map((s) => (
                    <option key={s.id} value={s.userId}>
                      {s.userId} — {s.fullName} ({s.phone})
                    </option>
                  ))}
                </select>
                <textarea
                  rows={3}
                  required
                  value={smsText}
                  onChange={(e) => setSmsText(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>Tokens: {'{BRAND}'}, {'{NAME}'}, {'{USER_ID}'}, {'{DUE}'}</span>
                  <span className="font-mono text-amber-300 tabular-nums">
                    Est. Cost: ৳
                    {((smsTarget === 'DUE_ALL' ? Math.max(1, dueCount) : 1) * smsRate).toFixed(2)}
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={sendingSms}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{sendingSms ? 'Dispatching...' : `Send Branded SMS as ${senderId}`}</span>
                </button>

                {smsLogs.length > 0 && (
                  <div className="space-y-1.5 border-t border-slate-800 pt-2.5 max-h-36 overflow-y-auto">
                    {smsLogs.slice(0, 5).map((log) => (
                      <div key={log.id} className="rounded bg-[#080d18] px-2.5 py-1.5 text-[11px]">
                        <div className="flex justify-between font-mono text-[10px] text-slate-400">
                          <span className="text-cyan-300">{log.senderId || senderId} -&gt; {log.phone}</span>
                          <span>{log.gatewayStatus}</span>
                        </div>
                        <div className="truncate text-slate-300">{log.message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </form>
            </div>

            {/* Manual Top-Up Fallback + Recent Wallet Ledger */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <form
                onSubmit={handleManualTopUpRequest}
                className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 space-y-3 lg:col-span-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-100">Manual Bank / Agent Top-Up Request</span>
                  <button
                    type="button"
                    onClick={() => setRechargeOpen(true)}
                    className="text-[11px] font-semibold text-cyan-400 hover:text-cyan-300"
                  >
                    Use Instant Gateway instead
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="number"
                    required
                    min={500}
                    value={manualTopUpAmount}
                    onChange={(e) => setManualTopUpAmount(e.target.value)}
                    placeholder="Amount (৳)"
                    className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                  />
                  <select
                    value={manualTopUpGw}
                    onChange={(e) =>
                      setManualTopUpGw(e.target.value as 'bKash' | 'Nagad' | 'Bank Transfer')
                    }
                    className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                  >
                    <option value="bKash">bKash</option>
                    <option value="Nagad">Nagad</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={manualTopUpTrx}
                  onChange={(e) => setManualTopUpTrx(e.target.value)}
                  placeholder="Reference TrxID / Deposit Slip No"
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                />
                <input
                  type="text"
                  value={manualTopUpNote}
                  onChange={(e) => setManualTopUpNote(e.target.value)}
                  placeholder="Optional remark"
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
                <button
                  type="submit"
                  disabled={submittingTopUp}
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-cyan-500/50"
                >
                  {submittingTopUp ? 'Submitting...' : 'Submit for /head Verification'}
                </button>
              </form>

              <div className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 space-y-3 lg:col-span-7">
                <div className="text-xs font-bold text-slate-100">
                  Wallet Recharges &amp; Wholesale Billing Ledger ({transactions.length + topUpRequests.length})
                </div>
                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                  {transactions.slice(0, 12).map((tx) => (
                    <div
                      key={tx.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-mono text-[11px]">
                          <span className="font-bold text-cyan-300">{tx.trxId}</span>
                          <span className="text-slate-600">·</span>
                          <span className="text-slate-200">{tx.subscriberName}</span>
                        </div>
                        <div className="truncate text-[11px] text-slate-400">{tx.reason}</div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div
                          className={`font-bold ${
                            tx.adjustmentDirection === 'debit' ? 'text-amber-300' : 'text-emerald-400'
                          }`}
                        >
                          {tx.adjustmentDirection === 'debit' ? '-' : '+'}৳{tx.amount.toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-500">{tx.gateway}</div>
                      </div>
                    </div>
                  ))}
                  {transactions.length === 0 && (
                    <div className="py-6 text-center text-xs text-slate-500">
                      No billing transactions recorded yet.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
