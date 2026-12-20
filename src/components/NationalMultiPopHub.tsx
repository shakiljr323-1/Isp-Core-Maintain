import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  ArrowLeftRight,
  BatteryCharging,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  DatabaseBackup,
  GitMerge,
  Globe,
  HardDrive,
  Lock,
  Network,
  Pencil,
  PlusCircle,
  Radio,
  Router,
  Send,
  Server,
  ShieldCheck,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import { ispApi } from '../api/client';
import { BulkRouterSyncPanel, RadiusNasMappingPanel } from './NationalBulkOnboardingTabs';
import { SnmpAutoDiscoveryPanel } from './SnmpAutoDiscoveryPanel';
import {
  MassOutageAlert,
  MikrotikRouter,
  OltDevice,
  OpticalSplitter,
  PopBulkActionLog,
  PopFinancialSummary,
  PopStation,
  PortalRole,
  StaffAccount,
  Subscriber,
} from '../types';

type HubTab = 'matrix' | 'mikrotik' | 'olt-outages' | 'pnl' | 'bulk-sync' | 'radius-nas' | 'snmp-discover';

interface NationalMultiPopHubProps {
  token: string;
  activeRole: PortalRole;
  selectedPopId: string;
  onSelectPop: (popId: string) => void;
  assignedPopId?: string;
  assignedPopName?: string;
  popStations: PopStation[];
  routers: MikrotikRouter[];
  olts: OltDevice[];
  splitters: OpticalSplitter[];
  subscribers: Subscriber[];
  staff: StaffAccount[];
  popBulkLogs: PopBulkActionLog[];
  massOutageAlerts: MassOutageAlert[];
  onOpenAutoOnu: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export const NationalMultiPopHub: React.FC<NationalMultiPopHubProps> = ({
  token,
  activeRole,
  selectedPopId,
  onSelectPop,
  assignedPopId,
  assignedPopName,
  popStations,
  routers,
  olts,
  splitters,
  subscribers,
  staff,
  popBulkLogs,
  massOutageAlerts,
  onOpenAutoOnu,
  onRefresh,
  onNotify,
}) => {
  const [tab, setTab] = useState<HubTab>('matrix');
  const [expandedPops, setExpandedPops] = useState<Record<string, boolean>>({});
  const [popSummaries, setPopSummaries] = useState<PopFinancialSummary[]>([]);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Bulk Push Rule State
  const [ruleType, setRuleType] = useState<'Package Profile' | 'BDIX / CDN Queue Rule'>('BDIX / CDN Queue Rule');
  const [ruleName, setRuleName] = useState('BDIX-FTP-100M-FastPath');
  const [speedSpec, setSpeedSpec] = useState('100M/100M priority=2');

  // Add POP Router Form
  const [showAddRouter, setShowAddRouter] = useState(false);
  const [newRouterPopId, setNewRouterPopId] = useState(popStations[0]?.id || '');
  const [newRouterName, setNewRouterName] = useState('');
  const [newRouterHost, setNewRouterHost] = useState('');
  const [newRouterModel, setNewRouterModel] = useState('MikroTik CCR2116-12G-4S+');
  const [newRouterRole, setNewRouterRole] = useState<NonNullable<MikrotikRouter['routerRole']>>('PPPoE NAS');

  // Add POP OLT Form
  const [showAddOlt, setShowAddOlt] = useState(false);
  const [newOltPopId, setNewOltPopId] = useState(popStations[0]?.id || '');
  const [newOltName, setNewOltName] = useState('');
  const [newOltVendor, setNewOltVendor] = useState<OltDevice['vendor']>('Huawei');
  const [newOltModel, setNewOltModel] = useState('SmartAX MA5800-X7 (16-PON)');
  const [newOltPonType, setNewOltPonType] = useState<OltDevice['ponType']>('GPON');
  const [newOltIp, setNewOltIp] = useState('');
  const [newOltPorts, setNewOltPorts] = useState('8');

  // Inline POP Rename & Merge State
  const [renamingPopId, setRenamingPopId] = useState<string | null>(null);
  const [renamePopDraft, setRenamePopDraft] = useState('');
  const [mergingPopId, setMergingPopId] = useState<string | null>(null);
  const [mergeTargetPopId, setMergeTargetPopId] = useState<string>('');

  const canAdminPush = activeRole === 'system' || activeRole === 'admin';
  const canBackup = activeRole === 'system' || activeRole === 'admin' || activeRole === 'noc';

  const handleRenamePop = async (popId: string) => {
    const clean = renamePopDraft.trim();
    if (!clean) {
      setRenamingPopId(null);
      return;
    }
    setBusyAction(`rename-${popId}`);
    try {
      await ispApi.updatePop(token || 'demo-local-token:pop', popId, { name: clean });
      setRenamingPopId(null);
      setRenamePopDraft('');
      onNotify(`POP renamed to "${clean}".`);
      await onRefresh();
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Rename failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleMergePop = async (sourcePopId: string) => {
    if (!mergeTargetPopId || mergeTargetPopId === sourcePopId) {
      onNotify('Select a different target POP to merge into.');
      return;
    }
    setBusyAction(`merge-${sourcePopId}`);
    try {
      const res = await ispApi.mergePop(token || 'demo-local-token:pop', sourcePopId, mergeTargetPopId);
      setMergingPopId(null);
      setMergeTargetPopId('');
      onNotify(res.message || 'POP merged successfully.');
      await onRefresh();
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Merge failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const loadOverview = async () => {
    if (!token) return;
    setLoadingOverview(true);
    try {
      const res = await ispApi.getMultiPopOverview(token);
      setPopSummaries(res.pops || []);
    } catch {
      // Fallback to client-side computed summary if preview mode without token
    } finally {
      setLoadingOverview(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, [token, routers.length, olts.length, massOutageAlerts.length]);

  // Fallback summaries when viewing in unauthenticated preview mode
  const effectiveSummaries = useMemo<PopFinancialSummary[]>(() => {
    if (popSummaries.length > 0) {
      return selectedPopId === 'ALL'
        ? popSummaries
        : popSummaries.filter((p) => p.popId === selectedPopId);
    }
    const basePops =
      selectedPopId === 'ALL' ? popStations : popStations.filter((p) => p.id === selectedPopId);
    return basePops.map((pop, idx) => {
      const pRouters = routers.filter((r) => r.popId === pop.id);
      const pOlts = olts.filter((o) => o.popId === pop.id);
      const oltOnus = pOlts.reduce((acc, o) => acc + o.activeOnus, 0);
      const rev = Math.max(85000, oltOnus * 1050);
      const collected = Math.round(rev * 0.93);
      const bw = 65000 + pRouters.length * 18000;
      const df = 24000 + (idx % 3) * 8000;
      const pwr = 18000 + pOlts.length * 6500;
      const opex = bw + df + pwr;
      const net = collected - opex;
      return {
        popId: pop.id,
        popCode: pop.code,
        popName: pop.name,
        city: pop.city || pop.zone,
        status: pop.status,
        onlineRouters: pRouters.filter((r) => r.status === 'Connected').length,
        totalRouters: pRouters.length,
        activeOlts: pOlts.filter((o) => o.status === 'Online').length,
        totalOlts: pOlts.length,
        onlineOnus: oltOnus,
        offlineOnus: Math.max(1, Math.round(oltOnus * 0.015)),
        totalThroughputGbps: Number(
          pRouters.reduce((acc, r) => acc + (r.liveRxGbps || 0) + (r.liveTxGbps || 0), 0).toFixed(2)
        ),
        upsBackupHours: pop.upsBackupHours,
        acMainsStatus: pop.status === 'Battery Backup' ? 'Battery Backup' : 'Grid Online',
        batteryPct: pop.status === 'Battery Backup' ? 74 : 98,
        monthlyRevenueBdt: rev,
        collectedRevenueBdt: collected,
        bandwidthOpexBdt: bw,
        darkFiberOpexBdt: df,
        powerColoOpexBdt: pwr,
        totalOpexBdt: opex,
        netProfitBdt: net,
        profitMarginPct: collected > 0 ? Math.round((net / collected) * 1000) / 10 : 0,
        assignedStaffCount: staff.filter((s) => s.active && s.popId === pop.id).length,
      };
    });
  }, [popSummaries, popStations, routers, olts, staff, selectedPopId]);

  const visiblePops = useMemo(
    () => (selectedPopId === 'ALL' ? popStations : popStations.filter((p) => p.id === selectedPopId)),
    [popStations, selectedPopId]
  );

  const visibleRouters = useMemo(
    () => (selectedPopId === 'ALL' ? routers : routers.filter((r) => r.popId === selectedPopId)),
    [routers, selectedPopId]
  );

  const visibleOlts = useMemo(
    () => (selectedPopId === 'ALL' ? olts : olts.filter((o) => o.popId === selectedPopId)),
    [olts, selectedPopId]
  );

  const visibleAlerts = useMemo(
    () =>
      selectedPopId === 'ALL'
        ? massOutageAlerts
        : massOutageAlerts.filter((a) => a.popId === selectedPopId),
    [massOutageAlerts, selectedPopId]
  );

  const nationalTotals = useMemo(() => {
    const totalRouters = effectiveSummaries.reduce((a, p) => a + p.totalRouters, 0);
    const onlineRouters = effectiveSummaries.reduce((a, p) => a + p.onlineRouters, 0);
    const activeOlts = effectiveSummaries.reduce((a, p) => a + p.activeOlts, 0);
    const onlineOnus = effectiveSummaries.reduce((a, p) => a + p.onlineOnus, 0);
    const totalGbps = Number(
      effectiveSummaries.reduce((a, p) => a + p.totalThroughputGbps, 0).toFixed(1)
    );
    const activeOutages = visibleAlerts.filter((a) => a.status === 'Active').length;
    const totalCollected = effectiveSummaries.reduce((a, p) => a + p.collectedRevenueBdt, 0);
    const totalOpex = effectiveSummaries.reduce((a, p) => a + p.totalOpexBdt, 0);
    const netProfit = totalCollected - totalOpex;
    return {
      totalRouters,
      onlineRouters,
      activeOlts,
      onlineOnus,
      totalGbps,
      activeOutages,
      totalCollected,
      totalOpex,
      netProfit,
    };
  }, [effectiveSummaries, visibleAlerts]);

  const popNameById = (popId?: string) => {
    const p = popStations.find((x) => x.id === popId);
    return p ? `${p.code} · ${p.city || p.name}` : 'Unassigned POP';
  };

  const handleTriggerFailover = async (routerId: string) => {
    if (!token) {
      onNotify('Sign in to execute live MikroTik failover.');
      return;
    }
    setBusyAction(`failover-${routerId}`);
    try {
      const res = await ispApi.triggerRouterFailover(token, routerId);
      onNotify(res.message);
      await onRefresh();
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failover switch failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleBulkBackup = async () => {
    if (!token) {
      onNotify('Sign in to trigger bulk .rsc backup.');
      return;
    }
    setBusyAction('bulk-backup');
    try {
      const res = await ispApi.runBulkRouterBackup(token, selectedPopId);
      onNotify(res.message);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Bulk backup failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleBulkPush = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onNotify('Sign in as Head Ops or System Engineer to push global MikroTik rules.');
      return;
    }
    setBusyAction('bulk-push');
    try {
      const res = await ispApi.runBulkConfigPush(token, {
        popId: selectedPopId,
        ruleType,
        ruleName,
        speedSpec,
      });
      onNotify(res.message);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Bulk rule push failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddPopRouter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setBusyAction('add-router');
    try {
      const res = await ispApi.addPopRouter(token, {
        popId: newRouterPopId || popStations[0]?.id,
        name: newRouterName,
        host: newRouterHost,
        model: newRouterModel,
        username: 'noc_api',
        routerRole: newRouterRole,
      });
      onNotify(res.message);
      setNewRouterName('');
      setNewRouterHost('');
      setShowAddRouter(false);
      await onRefresh();
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not add router.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddPopOlt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setBusyAction('add-olt');
    try {
      const popId = newOltPopId || popStations[0]?.id;
      const uplink = routers.find((r) => r.popId === popId) || routers[0];
      const res = await ispApi.addPopOlt(token, {
        popId,
        name: newOltName,
        vendor: newOltVendor,
        model: newOltModel,
        ponType: newOltPonType,
        ipAddress: newOltIp,
        totalPonPorts: Number(newOltPorts) || 8,
        uplinkRouterId: uplink?.id || 'rt-core-01',
        location: `${popNameById(popId)} OLT Rack`,
      });
      onNotify(res.message);
      setNewOltName('');
      setNewOltIp('');
      setShowAddOlt(false);
      await onRefresh();
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not add OLT.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCorrelateOutages = async (simulateCause?: MassOutageAlert['cause']) => {
    if (!token) {
      onNotify('Sign in to run PON outage correlation.');
      return;
    }
    setBusyAction('correlate');
    try {
      const simPop =
        simulateCause
          ? selectedPopId !== 'ALL'
            ? selectedPopId
            : assignedPopId || popStations[0]?.id
          : undefined;
      const res = await ispApi.correlateMassOutages(
        token,
        simulateCause ? { simulatePopId: simPop, simulateCause } : {}
      );
      onNotify(res.message);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Outage scan failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAckOutage = async (alertId: string) => {
    if (!token) return;
    setBusyAction(`ack-${alertId}`);
    try {
      const res = await ispApi.acknowledgeMassOutage(token, alertId);
      onNotify(res.message);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to acknowledge outage.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-cyan-400">
            Unified National ISP Multi-POP Architecture
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            Multi-POP MikroTik, OLT & ONU Orchestrator
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {assignedPopName
              ? `POP-Locked Access: Managing routers, OLTs, and ONUs strictly inside ${assignedPopName}.`
              : selectedPopId === 'ALL'
                ? `National View across ${popStations.length} POPs · Click any POP card or use the top POP Switcher to isolate a single POP.`
                : `Filtered Scope: ${popNameById(selectedPopId)} · Showing only this POP's MikroTiks, OLTs, Splitters, ONUs & P&L.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedPopId !== 'ALL' && !assignedPopId && (
            <button
              type="button"
              onClick={() => onSelectPop('ALL')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
            >
              <Globe className="h-3.5 w-3.5" />
              Reset to All POPs
            </button>
          )}
          <div className="flex flex-wrap items-center rounded-lg border border-slate-800 bg-[#0d1526] p-1 text-xs">
            {(
              [
                { id: 'matrix', label: 'POP Matrix & Tree' },
                { id: 'mikrotik', label: `MikroTik Pool (${visibleRouters.length})` },
                { id: 'olt-outages', label: `OLT & Mass LOS (${visibleOlts.length})` },
                { id: 'pnl', label: 'POP P&L & RBAC' },
                { id: 'bulk-sync', label: 'Bulk Import & Sync' },
                { id: 'radius-nas', label: 'RADIUS NAS Mapping' },
                { id: 'snmp-discover', label: 'Auto-Discover (SNMP)' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-md px-3 py-1.5 font-medium transition ${
                  tab === item.id
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* National Unified KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active POP Nodes</span>
            <Server className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {effectiveSummaries.length}
          </div>
          <div className="mt-1 font-mono text-[11px] text-emerald-400">
            {assignedPopId ? 'POP-Locked Scope' : 'National Unified Portal'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>MikroTik Routers</span>
            <Router className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {nationalTotals.onlineRouters}
            <span className="text-sm font-normal text-slate-400">/{nationalTotals.totalRouters}</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
            {nationalTotals.totalGbps} Gbps live traffic
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Multi-Vendor OLTs</span>
            <Radio className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {nationalTotals.activeOlts}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400">
            VSOL · BDCOM · Huawei · ZTE · TBS
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Connected ONUs</span>
            <Cpu className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {nationalTotals.onlineOnus.toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400">
            {nationalTotals.activeOutages > 0 ? (
              <span className="text-rose-400">{nationalTotals.activeOutages} Mass LOS Alert(s)</span>
            ) : (
              'All PON trunks nominal'
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Monthly Net Profit</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              nationalTotals.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            ৳{(nationalTotals.netProfit / 100000).toFixed(2)}L
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
            Rev ৳{(nationalTotals.totalCollected / 100000).toFixed(2)}L · OpEx ৳
            {(nationalTotals.totalOpex / 100000).toFixed(2)}L
          </div>
        </div>
      </div>

      {/* TAB 1: POP LIVE HEALTH MATRIX & UNIFIED HIERARCHY TREE */}
      {tab === 'matrix' && (
        <div className="space-y-6">
          {/* POP-wise Live Health Matrix Cards */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">
                POP-Wise Live Health Matrix {loadingOverview ? '(Refreshing...)' : ''}
              </h3>
              <span className="text-xs text-slate-400">
                Click any POP card to isolate that POP globally across the portal
              </span>
            </div>
            <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
              {effectiveSummaries.map((pop) => {
                const isSelected = selectedPopId === pop.popId;
                const onBattery = pop.acMainsStatus !== 'Grid Online' || pop.status === 'Battery Backup';
                const isRenaming = renamingPopId === pop.popId;
                const isMerging = mergingPopId === pop.popId;
                return (
                  <div
                    key={pop.popId}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (!assignedPopId && !isRenaming && !isMerging) {
                        onSelectPop(isSelected ? 'ALL' : pop.popId);
                      }
                    }}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && !assignedPopId && !isRenaming && !isMerging) {
                        e.preventDefault();
                        onSelectPop(isSelected ? 'ALL' : pop.popId);
                      }
                    }}
                    className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                      isSelected
                        ? 'border-cyan-500 bg-cyan-950/25'
                        : 'border-slate-800 bg-[#0d1526] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 font-mono text-[11px]">
                          <span className="font-bold text-cyan-300">{pop.popCode}</span>
                          <span className="text-slate-600">·</span>
                          <span className={onBattery ? 'text-amber-400' : 'text-emerald-400'}>
                            {pop.status}
                          </span>
                        </div>
                        {isRenaming ? (
                          <div
                            className="mt-1 flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="text"
                              autoFocus
                              value={renamePopDraft}
                              onChange={(e) => setRenamePopDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void handleRenamePop(pop.popId);
                                if (e.key === 'Escape') setRenamingPopId(null);
                              }}
                              className="w-full rounded border border-cyan-500 bg-[#090d16] px-2 py-0.5 text-xs text-slate-100 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => void handleRenamePop(pop.popId)}
                              disabled={busyAction === `rename-${pop.popId}`}
                              className="rounded bg-emerald-600 p-1 text-white"
                            >
                              <Check className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingPopId(null)}
                              className="rounded bg-slate-700 p-1 text-slate-200"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="mt-0.5 truncate text-sm font-bold text-slate-100">
                            {pop.popName}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <span className="font-mono text-xs font-bold text-cyan-400 tabular-nums mr-1">
                          {pop.totalThroughputGbps} Gbps
                        </span>
                        {canAdminPush && (
                          <>
                            <button
                              type="button"
                              title="1-Click Rename POP"
                              onClick={() => {
                                setMergingPopId(null);
                                setRenamingPopId(pop.popId);
                                setRenamePopDraft(pop.popName);
                              }}
                              className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-cyan-300"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Merge devices into another POP"
                              onClick={() => {
                                setRenamingPopId(null);
                                setMergingPopId(isMerging ? null : pop.popId);
                                const firstOther = effectiveSummaries.find((x) => x.popId !== pop.popId);
                                setMergeTargetPopId(firstOther?.popId || '');
                              }}
                              className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-amber-300"
                            >
                              <GitMerge className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {isMerging && (
                      <div
                        className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-950/20 p-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          value={mergeTargetPopId}
                          onChange={(e) => setMergeTargetPopId(e.target.value)}
                          className="flex-1 rounded border border-slate-700 bg-[#090d16] px-2 py-1 text-[11px] text-slate-100"
                        >
                          {effectiveSummaries
                            .filter((x) => x.popId !== pop.popId)
                            .map((x) => (
                              <option key={x.popId} value={x.popId}>
                                Merge into: {x.popName}
                              </option>
                            ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleMergePop(pop.popId)}
                          disabled={busyAction === `merge-${pop.popId}`}
                          className="rounded bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                        >
                          Merge
                        </button>
                        <button
                          type="button"
                          onClick={() => setMergingPopId(null)}
                          className="rounded bg-slate-700 p-1 text-slate-200"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    )}

                    <div className="mt-3 grid grid-cols-4 gap-2 border-t border-slate-800/80 pt-3 font-mono text-[11px]">
                      <div>
                        <div className="text-slate-500">MikroTik</div>
                        <div className="font-bold text-slate-100 tabular-nums">
                          {pop.onlineRouters}/{pop.totalRouters}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">OLTs</div>
                        <div className="font-bold text-slate-100 tabular-nums">
                          {pop.activeOlts}/{pop.totalOlts}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">ONUs</div>
                        <div className="font-bold text-emerald-400 tabular-nums">
                          {pop.onlineOnus}
                          <span className="text-rose-400">/{pop.offlineOnus}</span>
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Power</div>
                        <div className={`font-bold tabular-nums ${onBattery ? 'text-amber-400' : 'text-emerald-400'}`}>
                          {pop.batteryPct}%
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <BatteryCharging className="h-3 w-3 text-slate-500" />
                        {pop.acMainsStatus} · {pop.upsBackupHours}h UPS
                      </span>
                      <span className="font-mono text-emerald-300 tabular-nums">
                        Margin {pop.profitMarginPct}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Unified Hierarchy Explorer: POP -> MikroTik -> OLT -> PON -> Splitter -> ONU */}
          <section className="rounded-xl border border-slate-800 bg-[#0d1526] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Network className="h-4 w-4 text-cyan-400" />
                <h3 className="text-sm font-semibold text-slate-100">
                  Unified Optical & IP Hierarchy (`POP → MikroTik → OLT → Splitter → ONU`)
                </h3>
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                Expand any POP to inspect its complete device tree
              </span>
            </div>

            <div className="space-y-3">
              {visiblePops.map((pop) => {
                const isExpanded = expandedPops[pop.id] ?? visiblePops.length <= 2;
                const pRouters = routers.filter((r) => r.popId === pop.id);
                const pOlts = olts.filter((o) => o.popId === pop.id);

                return (
                  <div key={pop.id} className="rounded-lg border border-slate-800 bg-[#090f1d]">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedPops((prev) => ({ ...prev, [pop.id]: !isExpanded }))
                      }
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-800/30"
                    >
                      <div className="flex items-center gap-2.5">
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4 text-cyan-400" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-slate-500" />
                        )}
                        <Server className="h-4 w-4 text-cyan-400" />
                        <span className="font-mono text-xs font-bold text-cyan-300">
                          {pop.code}
                        </span>
                        <span className="text-sm font-semibold text-slate-100">{pop.name}</span>
                        <span className="hidden text-xs text-slate-500 sm:inline">
                          · {pop.city || pop.zone}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {pRouters.length} MikroTik · {pOlts.length} OLT
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="space-y-3 border-t border-slate-800 px-4 py-3.5">
                        {pRouters.length === 0 && pOlts.length === 0 ? (
                          <div className="text-xs text-slate-500">
                            NTTN Aggregation / Transit POP — no local access OLT registered yet.
                          </div>
                        ) : (
                          pRouters.map((rt) => {
                            const childOlts = pOlts.filter((o) => o.uplinkRouterId === rt.id);
                            return (
                              <div
                                key={rt.id}
                                className="rounded-lg border border-slate-800/90 bg-[#0d1526] p-3.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <Router className="h-4 w-4 text-cyan-400" />
                                    <span className="font-bold text-slate-100">{rt.name}</span>
                                    <span className="font-mono text-[11px] text-cyan-300">
                                      {rt.routerRole || 'PPPoE NAS'}
                                    </span>
                                    <span className="font-mono text-[11px] text-slate-400">
                                      {rt.host} · {rt.model}
                                    </span>
                                  </div>
                                  <div className="font-mono text-[11px] text-slate-300 tabular-nums">
                                    CPU {rt.cpuLoad}% · RAM {rt.ramPct ?? 35}% ·{' '}
                                    <span className="text-emerald-400">
                                      {rt.activePppoeSessions} PPPoE
                                    </span>{' '}
                                    · {(rt.liveRxGbps ?? 0).toFixed(1)}G Rx
                                  </div>
                                </div>

                                {childOlts.length > 0 && (
                                  <div className="mt-3 space-y-2.5 pl-4 border-l border-slate-700/80">
                                    {childOlts.map((olt) => {
                                      const childSplitters = splitters.filter((sp) => sp.oltId === olt.id);
                                      return (
                                        <div
                                          key={olt.id}
                                          className="rounded-lg border border-slate-800 bg-[#090f1d] p-3"
                                        >
                                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                            <div className="flex items-center gap-2">
                                              <Radio className="h-3.5 w-3.5 text-emerald-400" />
                                              <span className="font-semibold text-slate-100">
                                                {olt.name}
                                              </span>
                                              <span className="font-mono text-[11px] text-amber-300">
                                                {olt.vendor} {olt.ponType}
                                              </span>
                                              <span className="font-mono text-[11px] text-slate-400">
                                                {olt.ipAddress}
                                              </span>
                                            </div>
                                            <div className="font-mono text-[11px] text-slate-300 tabular-nums">
                                              {olt.totalPonPorts} PON · {olt.activeOnus} ONUs · Tx +
                                              {olt.txPowerDbm} dBm · {olt.temperatureC ?? 40}°C
                                            </div>
                                          </div>

                                          {childSplitters.length > 0 && (
                                            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                                              {childSplitters.map((sp) => {
                                                const spSubs = subscribers.filter(
                                                  (sub) => sub.splitterId === sp.id
                                                );
                                                return (
                                                  <div
                                                    key={sp.id}
                                                    className="rounded border border-slate-800/80 bg-[#0d1526] px-3 py-2 text-[11px]"
                                                  >
                                                    <div className="flex items-center justify-between font-mono">
                                                      <span className="font-bold text-cyan-300">
                                                        {sp.code} ({sp.ponPort})
                                                      </span>
                                                      <span className="text-slate-400 tabular-nums">
                                                        {sp.usedPorts}/{sp.totalPorts} ports
                                                      </span>
                                                    </div>
                                                    <div className="mt-0.5 text-slate-400 truncate">
                                                      {sp.locationAddress}
                                                    </div>
                                                    {spSubs.length > 0 && (
                                                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                                                        {spSubs.slice(0, 4).map((sub) => (
                                                          <span
                                                            key={sub.id}
                                                            className={`font-mono text-[10px] ${
                                                              sub.opticalHealth === 'LOS / Critical'
                                                                ? 'text-rose-400'
                                                                : sub.opticalHealth === 'Weak Signal'
                                                                  ? 'text-amber-400'
                                                                  : 'text-emerald-400'
                                                            }`}
                                                          >
                                                            {sub.userId} ({sub.onuRxDbm}dBm)
                                                          </span>
                                                        ))}
                                                      </div>
                                                    )}
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: MULTI-MIKROTIK CENTRAL ORCHESTRATOR */}
      {tab === 'mikrotik' && (
        <div className="space-y-6">
          {/* Bulk Actions Bar */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4 lg:col-span-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                  <DatabaseBackup className="h-4 w-4 text-cyan-400" />
                  1-Click `.rsc` Config Vault
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {selectedPopId === 'ALL' ? 'All POPs' : popNameById(selectedPopId)}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Snapshot encrypted RouterOS `.rsc` & binary configs across all visible POP routers in one click.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!canBackup || busyAction === 'bulk-backup'}
                  onClick={handleBulkBackup}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                >
                  <DatabaseBackup className="h-3.5 w-3.5" />
                  {busyAction === 'bulk-backup'
                    ? 'Backing Up...'
                    : `Backup ${visibleRouters.length} Router(s)`}
                </button>
                {canAdminPush && (
                  <button
                    type="button"
                    onClick={() => setShowAddRouter((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50"
                  >
                    <PlusCircle className="h-3.5 w-3.5 text-cyan-400" />
                    Add POP MikroTik
                  </button>
                )}
              </div>
            </div>

            <form
              onSubmit={handleBulkPush}
              className="rounded-xl border border-slate-800 bg-[#0d1526] p-4 lg:col-span-8 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                  <Send className="h-4 w-4 text-emerald-400" />
                  Centralized Bulk Package Profile / BDIX Queue Push
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  Target: {visibleRouters.length} Router(s)
                </span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <select
                  value={ruleType}
                  onChange={(e) =>
                    setRuleType(e.target.value as 'Package Profile' | 'BDIX / CDN Queue Rule')
                  }
                  className="rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                >
                  <option value="BDIX / CDN Queue Rule">BDIX / CDN Queue Rule</option>
                  <option value="Package Profile">PPPoE Package Profile</option>
                </select>
                <input
                  type="text"
                  required
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                  placeholder="Profile / Queue Name"
                  className="rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
                <input
                  type="text"
                  required
                  value={speedSpec}
                  onChange={(e) => setSpeedSpec(e.target.value)}
                  placeholder="e.g. 100M/100M burst 120M"
                  className="rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  Pushes identical RouterOS queues/profiles simultaneously across selected POP MikroTiks.
                </span>
                <button
                  type="submit"
                  disabled={!canAdminPush || busyAction === 'bulk-push'}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {busyAction === 'bulk-push' ? 'Pushing...' : 'Push to Routers'}
                </button>
              </div>
            </form>
          </div>

          {/* Add POP MikroTik Inline Form */}
          {showAddRouter && canAdminPush && (
            <form
              onSubmit={handleAddPopRouter}
              className="rounded-xl border border-slate-800 bg-[#0d1526] p-4 space-y-3"
            >
              <div className="text-sm font-semibold text-slate-100">Add MikroTik Server to a POP</div>
              <div className="grid gap-3 md:grid-cols-5">
                <select
                  value={newRouterPopId}
                  onChange={(e) => setNewRouterPopId(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-2 text-xs text-slate-100"
                >
                  {popStations.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.city || p.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={newRouterName}
                  onChange={(e) => setNewRouterName(e.target.value)}
                  placeholder="Router Name (e.g. ALO-CCR-Sylhet-01)"
                  className="rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs text-slate-100"
                />
                <input
                  type="text"
                  required
                  value={newRouterHost}
                  onChange={(e) => setNewRouterHost(e.target.value)}
                  placeholder="Host IP (103.145.125.2)"
                  className="rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100"
                />
                <input
                  type="text"
                  value={newRouterModel}
                  onChange={(e) => setNewRouterModel(e.target.value)}
                  placeholder="Model"
                  className="rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs text-slate-100"
                />
                <select
                  value={newRouterRole}
                  onChange={(e) =>
                    setNewRouterRole(e.target.value as NonNullable<MikrotikRouter['routerRole']>)
                  }
                  className="rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-2 text-xs text-slate-100"
                >
                  <option value="PPPoE NAS">PPPoE NAS</option>
                  <option value="Core BGP">Core BGP</option>
                  <option value="Failover NAS">Failover NAS</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddRouter(false)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction === 'add-router'}
                  className="rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-bold text-slate-950"
                >
                  Save POP Router
                </button>
              </div>
            </form>
          )}

          {/* Multi-MikroTik Pool Table with Auto-Failover */}
          <div className="rounded-xl border border-slate-800 bg-[#0d1526]">
            <div className="border-b border-slate-800 px-4 py-3 text-xs font-semibold text-slate-200">
              POP-Bound MikroTik Pool & Auto-Failover Orchestration
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 font-mono text-[11px] uppercase text-slate-400">
                    <th className="px-4 py-3">POP & Router</th>
                    <th className="px-4 py-3">Role & IP</th>
                    <th className="px-4 py-3">CPU / RAM Load</th>
                    <th className="px-4 py-3 text-right">Throughput & PPPoE</th>
                    <th className="px-4 py-3">Failover & Backup</th>
                    <th className="px-4 py-3 text-right">Orchestrate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {visibleRouters.map((rt) => {
                    const highLoad = rt.cpuLoad >= 75;
                    const partner = routers.find((p) => p.id === rt.failoverPartnerId);
                    return (
                      <tr key={rt.id} className={highLoad ? 'bg-amber-950/15' : 'hover:bg-slate-800/20'}>
                        <td className="px-4 py-3">
                          <div className="font-mono text-[11px] font-bold text-cyan-300">
                            {popNameById(rt.popId)}
                          </div>
                          <div className="font-semibold text-slate-100">{rt.name}</div>
                          <div className="text-[11px] text-slate-400">{rt.model}</div>
                        </td>
                        <td className="px-4 py-3 font-mono">
                          <div className="text-slate-200">{rt.routerRole || 'PPPoE NAS'}</div>
                          <div className="text-[11px] text-slate-400">
                            {rt.host} · v{rt.rosVersion}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">
                          <div className={highLoad ? 'font-bold text-amber-400' : 'text-emerald-400'}>
                            CPU {rt.cpuLoad}% {highLoad ? '· Failover Ready' : ''}
                          </div>
                          <div className="text-[11px] text-slate-400">RAM {rt.ramPct ?? 35}%</div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          <div className="font-bold text-slate-100">
                            {(rt.liveRxGbps ?? 0).toFixed(1)}G ↓ / {(rt.liveTxGbps ?? 0).toFixed(1)}G ↑
                          </div>
                          <div className="text-[11px] text-cyan-300">
                            {rt.activePppoeSessions} active PPPoE
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[11px]">
                          <div
                            className={`font-mono font-semibold ${
                              rt.failoverActive ? 'text-amber-400' : 'text-emerald-400'
                            }`}
                          >
                            {rt.failoverActive
                              ? 'Failover Shifted'
                              : partner
                                ? `Paired: ${partner.identity}`
                                : 'Standalone'}
                          </div>
                          <div className="font-mono text-slate-500">
                            .rsc:{' '}
                            {rt.lastConfigBackupAt
                              ? new Date(rt.lastConfigBackupAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : 'Pending'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={busyAction === `failover-${rt.id}`}
                            onClick={() => handleTriggerFailover(rt.id)}
                            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition disabled:opacity-50 ${
                              rt.failoverActive
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                                : 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                            }`}
                          >
                            <ArrowLeftRight className="h-3.5 w-3.5" />
                            {rt.failoverActive ? 'Restore Primary' : 'Shift Failover'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bulk Operations History */}
          <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
            <div className="mb-3 text-xs font-semibold text-slate-200">
              Recent Multi-POP Orchestration Log
            </div>
            <div className="space-y-2">
              {popBulkLogs.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-[#090f1d] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-cyan-300">{log.actionType}</span>
                    <span className="mx-2 text-slate-600">·</span>
                    <span className="text-slate-200">{log.summary}</span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-400">
                    {log.executedBy} · {new Date(log.createdAt).toLocaleTimeString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MULTI-VENDOR OLT RACK & MASS LOS CORRELATOR */}
      {tab === 'olt-outages' && (
        <div className="space-y-6">
          {/* Mass LOS / Trunk Fiber Cut Correlator */}
          <section className="rounded-xl border border-rose-500/35 bg-rose-950/20 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertOctagon className="h-5 w-5 text-rose-400" />
                <div>
                  <h3 className="text-sm font-bold text-rose-100">
                    Mass LOS / Trunk Fiber Cut & Dying Gasp Correlator
                  </h3>
                  <p className="text-xs text-rose-200/80">
                    Automatically groups simultaneous multi-ONU drops on the same POP/PON port into 1 POP trunk outage alert instead of flooding NOC with individual tickets.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busyAction === 'correlate'}
                  onClick={() => handleCorrelateOutages()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
                >
                  <Activity className="h-3.5 w-3.5" />
                  Run Live PON Scan
                </button>
                <button
                  type="button"
                  disabled={busyAction === 'correlate'}
                  onClick={() => handleCorrelateOutages('Trunk Fiber Cut (LOS)')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                >
                  <Zap className="h-3.5 w-3.5" />
                  Simulate PON Trunk Cut
                </button>
              </div>
            </div>

            {visibleAlerts.length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-[#0d1526] p-4 text-xs text-emerald-400">
                No correlated mass PON outages detected in the active scope.
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0d1526] px-4 py-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono">
                        <span
                          className={`font-bold ${
                            alert.status === 'Active' ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          {alert.cause}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="text-cyan-300">{alert.popName}</span>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-200">
                          {alert.oltName} ({alert.ponPort})
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="font-bold text-amber-400 tabular-nums">
                          {alert.affectedOnuCount} ONUs Down
                        </span>
                      </div>
                      <p className="text-slate-400">{alert.summary}</p>
                    </div>

                    {alert.status === 'Active' ? (
                      <button
                        type="button"
                        disabled={busyAction === `ack-${alert.id}`}
                        onClick={() => handleAckOutage(alert.id)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-rose-500 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-rose-400 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Acknowledge Outage
                      </button>
                    ) : (
                      <span className="font-mono text-[11px] text-emerald-400">
                        Ack by {alert.acknowledgedBy}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Multi-Vendor OLT Rack Header & Add Form */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Multi-Vendor OLT Rack & PON Port Occupancy ({visibleOlts.length} OLTs)
              </h3>
              <p className="text-xs text-slate-400">
                Supports VSOL, BDCOM, Huawei, ZTE, C-Data & TBS OLTs across separate National POPs.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenAutoOnu}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
              >
                <Cpu className="h-3.5 w-3.5" />
                Zero-Touch Auto-ONU Discovery
              </button>
              {canAdminPush && (
                <button
                  type="button"
                  onClick={() => setShowAddOlt((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  Add POP OLT
                </button>
              )}
            </div>
          </div>

          {showAddOlt && canAdminPush && (
            <form
              onSubmit={handleAddPopOlt}
              className="rounded-xl border border-slate-800 bg-[#0d1526] p-4 space-y-3"
            >
              <div className="text-sm font-semibold text-slate-100">Register Multi-Vendor OLT under POP</div>
              <div className="grid gap-3 md:grid-cols-6">
                <select
                  value={newOltPopId}
                  onChange={(e) => setNewOltPopId(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-2 text-xs text-slate-100"
                >
                  {popStations.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.city || p.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={newOltName}
                  onChange={(e) => setNewOltName(e.target.value)}
                  placeholder="OLT Name"
                  className="rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs text-slate-100"
                />
                <select
                  value={newOltVendor}
                  onChange={(e) => setNewOltVendor(e.target.value as OltDevice['vendor'])}
                  className="rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-2 text-xs text-slate-100"
                >
                  {(['VSOL', 'BDCOM', 'Huawei', 'ZTE', 'C-Data', 'TBS'] as const).map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
                <select
                  value={newOltPonType}
                  onChange={(e) => setNewOltPonType(e.target.value as OltDevice['ponType'])}
                  className="rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-2 text-xs text-slate-100"
                >
                  <option value="GPON">GPON (128/port)</option>
                  <option value="EPON">EPON (64/port)</option>
                </select>
                <input
                  type="text"
                  required
                  value={newOltIp}
                  onChange={(e) => setNewOltIp(e.target.value)}
                  placeholder="Mgmt IP (172.16.60.2)"
                  className="rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100"
                />
                <input
                  type="number"
                  min={2}
                  max={32}
                  value={newOltPorts}
                  onChange={(e) => setNewOltPorts(e.target.value)}
                  placeholder="PON Ports"
                  className="rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddOlt(false)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction === 'add-olt'}
                  className="rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-bold text-slate-950"
                >
                  Register OLT
                </button>
              </div>
            </form>
          )}

          {/* OLT Rack Cards with Per-PON Occupancy Bars */}
          <div className="grid gap-4 lg:grid-cols-2">
            {visibleOlts.map((olt) => {
              const capPerPort = olt.ponPortCapacity || (olt.ponType === 'GPON' ? 128 : 64);
              const totalCapacity = olt.totalPonPorts * capPerPort;
              const occupancyPct = Math.min(100, Math.round((olt.activeOnus / Math.max(1, totalCapacity)) * 100));
              const uplink = routers.find((r) => r.id === olt.uplinkRouterId);
              const shownPorts = Math.min(8, olt.totalPonPorts);

              return (
                <div key={olt.id} className="rounded-xl border border-slate-800 bg-[#0d1526] p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-[11px] font-bold text-cyan-300">
                        {popNameById(olt.popId)} · {olt.vendor} {olt.ponType}
                      </div>
                      <h4 className="text-base font-bold text-slate-100">{olt.name}</h4>
                      <div className="font-mono text-[11px] text-slate-400">
                        {olt.model} · IP {olt.ipAddress} · Uplink: {uplink?.identity || olt.uplinkRouterId}
                      </div>
                    </div>
                    <div className="text-right font-mono text-xs">
                      <div className="font-bold text-emerald-400">Tx +{olt.txPowerDbm} dBm</div>
                      <div className="text-[11px] text-slate-400">{olt.temperatureC ?? 40}°C</div>
                    </div>
                  </div>

                  {/* PON Port Occupancy Grid */}
                  <div className="grid grid-cols-4 gap-2">
                    {Array.from({ length: shownPorts }, (_, idx) => {
                      const avgPerPort = Math.round(olt.activeOnus / Math.max(1, olt.totalPonPorts));
                      const portUsed = Math.min(
                        capPerPort,
                        Math.max(0, avgPerPort + ((idx % 3) - 1) * 5)
                      );
                      const pct = Math.round((portUsed / capPerPort) * 100);
                      return (
                        <div
                          key={idx}
                          className="rounded border border-slate-800 bg-[#090f1d] px-2 py-1.5 font-mono text-[10px]"
                        >
                          <div className="flex justify-between text-slate-400">
                            <span>P0/{idx + 1}</span>
                            <span className="text-slate-200 tabular-nums">
                              {portUsed}/{capPerPort}
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className={`h-full ${
                                pct >= 85 ? 'bg-amber-400' : 'bg-cyan-400'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-800 pt-2.5 font-mono text-[11px] text-slate-400">
                    <span>
                      Total Occupancy: <strong className="text-slate-100">{olt.activeOnus}</strong> /{' '}
                      {totalCapacity} ONUs ({occupancyPct}%)
                    </span>
                    <span className="text-emerald-400">{olt.status}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: POP-WISE FINANCIAL P&L & POP-LOCKED RBAC */}
      {tab === 'pnl' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-800 bg-[#0d1526]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  POP-Wise Financial Profitability (Revenue vs OpEx P&L)
                </h3>
                <p className="text-xs text-slate-400">
                  Automated monthly collection compared against IIG/Upstream bandwidth, Dark Fiber lease, and POP power/co-location costs.
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-400 tabular-nums">
                Net Margin:{' '}
                {nationalTotals.totalCollected > 0
                  ? Math.round((nationalTotals.netProfit / nationalTotals.totalCollected) * 1000) / 10
                  : 0}
                %
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 font-mono text-[11px] uppercase text-slate-400">
                    <th className="px-4 py-3">POP Station</th>
                    <th className="px-4 py-3 text-right">Collected Rev</th>
                    <th className="px-4 py-3 text-right">Bandwidth Cost</th>
                    <th className="px-4 py-3 text-right">Dark Fiber</th>
                    <th className="px-4 py-3 text-right">Power / Colo</th>
                    <th className="px-4 py-3 text-right">Net Profit</th>
                    <th className="px-4 py-3 text-right">POP Staff Lock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                  {effectiveSummaries.map((pop) => (
                    <tr key={pop.popId} className="hover:bg-slate-800/20">
                      <td className="px-4 py-3 font-sans">
                        <div className="font-mono text-[11px] font-bold text-cyan-300">
                          {pop.popCode}
                        </div>
                        <div className="font-semibold text-slate-100">{pop.popName}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-400">
                        ৳{pop.collectedRevenueBdt.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-300">
                        ৳{pop.bandwidthOpexBdt.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-300">
                        ৳{pop.darkFiberOpexBdt.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-300">
                        ৳{pop.powerColoOpexBdt.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div
                          className={`font-bold ${
                            pop.netProfitBdt >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {pop.netProfitBdt >= 0 ? '+' : '-'}৳
                          {Math.abs(pop.netProfitBdt).toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-400">{pop.profitMarginPct}% margin</div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="inline-flex items-center gap-1 text-slate-300">
                          <Lock className="h-3 w-3 text-amber-400" />
                          {pop.assignedStaffCount} assigned
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* POP-Locked RBAC Policy Matrix */}
          <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-100">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              POP-Scoped Staff RBAC Enforcement
            </div>
            <div className="grid gap-3 md:grid-cols-3 text-xs">
              <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5">
                <div className="font-mono font-bold text-cyan-300">Head Ops & System Engineer</div>
                <p className="mt-1 text-slate-400">
                  Full National All-POP access: switch between all POPs, push bulk `.rsc` backups/BDIX rules, register POP routers/OLTs, and inspect National P&L.
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5">
                <div className="font-mono font-bold text-emerald-300">NOC Operator</div>
                <p className="mt-1 text-slate-400">
                  Multi-POP monitoring, NAS failover switching, `.rsc` backups, and mass PON outage correlation across all regional POPs.
                </p>
              </div>
              <div className="rounded-lg border border-amber-500/30 bg-amber-950/15 p-3.5">
                <div className="font-mono font-bold text-amber-300">POP Field Engineer (POP-Locked)</div>
                <p className="mt-1 text-slate-300">
                  Strictly locked on the server to their assigned POP (`ENG-04 → Mirpur POP`, `ENG-05 → Uttara POP`). Cross-POP device commands are rejected (`403 Forbidden`).
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'bulk-sync' && (
        <BulkRouterSyncPanel token={token} onNotify={onNotify} />
      )}

      {tab === 'radius-nas' && (
        <RadiusNasMappingPanel
          token={token}
          popStations={popStations}
          onNotify={onNotify}
        />
      )}

      {tab === 'snmp-discover' && (
        <SnmpAutoDiscoveryPanel
          token={token || null}
          popStations={popStations}
          existingRouters={routers}
          existingOlts={olts}
          onRefresh={async () => {
            await onRefresh();
            await loadOverview();
          }}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};
