import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Network,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Router,
  Save,
  Search,
  Server,
  Shield,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { bngApi } from '../api/client';
import type {
  BngDeploymentTopology,
  BngMappedZone,
  BngZoneCategory,
  CoreBngRouterNode,
  CoreBngVendor,
  PortalRole,
} from '../types';

interface CoreBngZoneManagerProps {
  token: string;
  role: PortalRole;
  onNotify?: (msg: string) => void;
}

const VENDORS: CoreBngVendor[] = [
  'MikroTik CCR',
  'Juniper MX',
  'Huawei NE/ME',
  'Cisco ASR/IOS-XR',
];

const TOPOLOGIES: BngDeploymentTopology[] = [
  'Central Core BNG',
  'POP Edge NAS',
  'Hybrid Core + Access',
];

const ZONE_CATEGORIES: BngZoneCategory[] = [
  'Own POP',
  'MAC Reseller',
  'Corporate Client',
];

const VENDOR_DEFAULT_MODELS: Record<CoreBngVendor, string> = {
  'MikroTik CCR': 'CCR2216-1G-12XS-2XQ',
  'Juniper MX': 'MX204 Universal Routing Platform',
  'Huawei NE/ME': 'NetEngine NE40E-M2K',
  'Cisco ASR/IOS-XR': 'ASR 9006 IOS-XR BNG',
};

const VENDOR_DEFAULT_UPLINKS: Record<CoreBngVendor, string> = {
  'MikroTik CCR': 'sfp28-1-core-trunk',
  'Juniper MX': 'xe-0/1/0',
  'Huawei NE/ME': '100GE0/1/0',
  'Cisco ASR/IOS-XR': 'Bundle-Ether10',
};

function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-US')}`;
}

function getCategoryStyle(category: BngZoneCategory): string {
  if (category === 'Own POP') return 'text-cyan-300';
  if (category === 'MAC Reseller') return 'text-amber-300';
  return 'text-emerald-300';
}

export const CoreBngZoneManager: React.FC<CoreBngZoneManagerProps> = ({
  token,
  role,
  onNotify,
}) => {
  const canMutate = role === 'system' || role === 'admin';
  const canManageSecret = role === 'system' || role === 'admin' || role === 'noc';

  const [nodes, setNodes] = useState<CoreBngRouterNode[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'zones' | 'script'>('zones');

  // Zone filters
  const [categoryFilter, setCategoryFilter] = useState<'All' | BngZoneCategory>('All');
  const [zoneSearch, setZoneSearch] = useState<string>('');

  // Script generator state
  const [scriptLoading, setScriptLoading] = useState<boolean>(false);
  const [scriptPayload, setScriptPayload] = useState<{
    routerId: string;
    routerName: string;
    vendor: CoreBngVendor;
    vpsPublicKey: string;
    filename: string;
    language: string;
    script: string;
  } | null>(null);
  const [copiedScript, setCopiedScript] = useState<boolean>(false);
  const [radiusSecretInput, setRadiusSecretInput] = useState<string>('');
  const [showRadiusSecret, setShowRadiusSecret] = useState<boolean>(false);
  const [savingSecret, setSavingSecret] = useState<boolean>(false);
  const [showModalRadiusSecret, setShowModalRadiusSecret] = useState<boolean>(false);

  // Register Core BNG modal
  const [showAddBngModal, setShowAddBngModal] = useState<boolean>(false);
  const [savingBng, setSavingBng] = useState<boolean>(false);
  const [bngForm, setBngForm] = useState<{
    name: string;
    vendor: CoreBngVendor;
    model: string;
    deploymentTopology: BngDeploymentTopology;
    mgmtIp: string;
    nasIdentifier: string;
    radiusServerIp: string;
    radiusAuthPort: number;
    radiusAcctPort: number;
    coaPort: number;
    uplinkInterface: string;
    wireguardEnabled: boolean;
    wireguardTunnelIp: string;
    wireguardEndpoint: string;
    wireguardListenPort: number;
    radiusSharedSecret: string;
  }>({
    name: '',
    vendor: 'MikroTik CCR',
    model: VENDOR_DEFAULT_MODELS['MikroTik CCR'],
    deploymentTopology: 'Central Core BNG',
    mgmtIp: '103.148.10.22',
    nasIdentifier: '',
    radiusServerIp: '10.250.0.1',
    radiusAuthPort: 1812,
    radiusAcctPort: 1813,
    coaPort: 3799,
    uplinkInterface: VENDOR_DEFAULT_UPLINKS['MikroTik CCR'],
    wireguardEnabled: true,
    wireguardTunnelIp: '10.250.0.14/30',
    wireguardEndpoint: 'gw.skilcoreoss.com:51820',
    wireguardListenPort: 51820,
    radiusSharedSecret: '',
  });

  // Manual Zone Builder form
  const [showZoneForm, setShowZoneForm] = useState<boolean>(false);
  const [savingZone, setSavingZone] = useState<boolean>(false);
  const [zoneForm, setZoneForm] = useState<{
    zoneName: string;
    category: BngZoneCategory;
    pppoeServiceName: string;
    vlanId: string;
    ipPoolCidr: string;
    billingOwnerLabel: string;
    autoBillingEnabled: boolean;
  }>({
    zoneName: '',
    category: 'Own POP',
    pppoeServiceName: '',
    vlanId: '240',
    ipPoolCidr: '100.64.24.0/22',
    billingOwnerLabel: '',
    autoBillingEnabled: true,
  });

  const [busyActionId, setBusyActionId] = useState<string>('');

  const loadNodes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await bngApi.listNodes(token);
      const list = res.nodes || [];
      setNodes(list);
      setSelectedNodeId((prev) => {
        if (prev && list.some((n) => n.id === prev)) return prev;
        return list[0]?.id || '';
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load Core BNG routers';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadNodes();
  }, [loadNodes]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || nodes[0] || null,
    [nodes, selectedNodeId]
  );

  // Load vendor script whenever selectedNode or its zones change
  const loadScript = useCallback(
    async (nodeId: string) => {
      if (!nodeId) {
        setScriptPayload(null);
        return;
      }
      setScriptLoading(true);
      try {
        const res = await bngApi.getScript(token, nodeId);
        setScriptPayload(res);
      } catch (err) {
        onNotify?.(err instanceof Error ? err.message : 'Failed to generate router script');
      } finally {
        setScriptLoading(false);
      }
    },
    [token, onNotify]
  );

  useEffect(() => {
    if (selectedNode?.id) {
      loadScript(selectedNode.id);
    }
  }, [selectedNode?.id, selectedNode?.zones.length, selectedNode?.updatedAt, loadScript]);

  // Global aggregate metrics
  const summary = useMemo(() => {
    let totalZones = 0;
    let ownPopCount = 0;
    let macResellerCount = 0;
    let corporateCount = 0;
    let totalSessions = 0;
    let totalRevenueBdt = 0;
    let totalThroughputMbps = 0;

    for (const node of nodes) {
      for (const z of node.zones) {
        totalZones += 1;
        if (z.category === 'Own POP') ownPopCount += 1;
        else if (z.category === 'MAC Reseller') macResellerCount += 1;
        else corporateCount += 1;
        totalSessions += z.activeSessions || 0;
        totalRevenueBdt += z.monthlyRevenueBdt || 0;
        totalThroughputMbps += z.liveThroughputMbps || 0;
      }
    }

    return {
      totalBngs: nodes.length,
      onlineBngs: nodes.filter((n) => n.status === 'Online').length,
      totalZones,
      ownPopCount,
      macResellerCount,
      corporateCount,
      totalSessions,
      totalRevenueBdt,
      totalThroughputGbps: (totalThroughputMbps / 1000).toFixed(2),
    };
  }, [nodes]);

  const filteredZones = useMemo(() => {
    if (!selectedNode) return [];
    const q = zoneSearch.trim().toLowerCase();
    return selectedNode.zones.filter((z) => {
      if (categoryFilter !== 'All' && z.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        z.zoneName.toLowerCase().includes(q) ||
        z.pppoeServiceName.toLowerCase().includes(q) ||
        z.ipPoolCidr.toLowerCase().includes(q) ||
        z.billingOwnerLabel.toLowerCase().includes(q) ||
        String(z.vlanId).includes(q)
      );
    });
  }, [selectedNode, categoryFilter, zoneSearch]);

  const handleVendorChange = (vendor: CoreBngVendor) => {
    setBngForm((prev) => ({
      ...prev,
      vendor,
      model: VENDOR_DEFAULT_MODELS[vendor],
      uplinkInterface: VENDOR_DEFAULT_UPLINKS[vendor],
    }));
  };

  const handleCreateBng = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canMutate) return;
    setSavingBng(true);
    try {
      const res = await bngApi.createNode(token, {
        name: bngForm.name.trim(),
        vendor: bngForm.vendor,
        model: bngForm.model.trim(),
        deploymentTopology: bngForm.deploymentTopology,
        mgmtIp: bngForm.mgmtIp.trim(),
        nasIdentifier: bngForm.nasIdentifier.trim() || undefined,
        radiusServerIp: bngForm.radiusServerIp.trim(),
        radiusAuthPort: Number(bngForm.radiusAuthPort) || 1812,
        radiusAcctPort: Number(bngForm.radiusAcctPort) || 1813,
        coaPort: Number(bngForm.coaPort) || 3799,
        uplinkInterface: bngForm.uplinkInterface.trim(),
        wireguardEnabled: bngForm.wireguardEnabled,
        wireguardTunnelIp: bngForm.wireguardTunnelIp.trim(),
        wireguardEndpoint: bngForm.wireguardEndpoint.trim(),
        wireguardListenPort: Number(bngForm.wireguardListenPort) || 51820,
        radiusSharedSecret: bngForm.radiusSharedSecret.trim() || undefined,
      });
      setNodes(res.nodes);
      setSelectedNodeId(res.node.id);
      setShowAddBngModal(false);
      setBngForm((prev) => ({ ...prev, name: '', nasIdentifier: '', radiusSharedSecret: '' }));
      setShowModalRadiusSecret(false);
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to register Core BNG');
    } finally {
      setSavingBng(false);
    }
  };

  const handleUpdateRouterSecret = async (clearSecret = false) => {
    if (!canManageSecret || !selectedNode) return;
    if (!clearSecret && !radiusSecretInput.trim()) {
      onNotify?.('Enter a RADIUS Shared Secret before saving, or use Clear.');
      return;
    }
    setSavingSecret(true);
    try {
      const res = await bngApi.updateNodeSecret(
        token,
        selectedNode.id,
        clearSecret ? { clear: true } : { radiusSharedSecret: radiusSecretInput.trim() }
      );
      setNodes(res.nodes);
      setRadiusSecretInput('');
      setShowRadiusSecret(false);
      await loadScript(selectedNode.id);
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update RADIUS shared secret');
    } finally {
      setSavingSecret(false);
    }
  };

  const handleDeleteBng = async (node: CoreBngRouterNode) => {
    if (!canMutate) return;
    setBusyActionId(node.id);
    try {
      const res = await bngApi.deleteNode(token, node.id);
      setNodes(res.nodes);
      if (selectedNodeId === node.id) {
        setSelectedNodeId(res.nodes[0]?.id || '');
      }
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to remove Core BNG');
    } finally {
      setBusyActionId('');
    }
  };

  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canMutate || !selectedNode) return;
    setSavingZone(true);
    try {
      const res = await bngApi.addZone(token, selectedNode.id, {
        zoneName: zoneForm.zoneName.trim(),
        category: zoneForm.category,
        pppoeServiceName: zoneForm.pppoeServiceName.trim(),
        vlanId: Number(zoneForm.vlanId),
        ipPoolCidr: zoneForm.ipPoolCidr.trim(),
        billingOwnerLabel: zoneForm.billingOwnerLabel.trim() || undefined,
        autoBillingEnabled: zoneForm.autoBillingEnabled,
      });
      setNodes(res.nodes);
      setZoneForm({
        zoneName: '',
        category: 'Own POP',
        pppoeServiceName: '',
        vlanId: String(Math.min(4090, (Number(zoneForm.vlanId) || 200) + 10)),
        ipPoolCidr: '100.64.28.0/22',
        billingOwnerLabel: '',
        autoBillingEnabled: true,
      });
      setShowZoneForm(false);
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to add mapped zone');
    } finally {
      setSavingZone(false);
    }
  };

  const handleToggleZoneAutoBilling = async (zone: BngMappedZone) => {
    if (!canMutate || !selectedNode) return;
    setBusyActionId(zone.id);
    try {
      const res = await bngApi.updateZone(token, selectedNode.id, zone.id, {
        autoBillingEnabled: !zone.autoBillingEnabled,
      });
      setNodes(res.nodes);
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update zone billing');
    } finally {
      setBusyActionId('');
    }
  };

  const handleToggleZoneStatus = async (zone: BngMappedZone) => {
    if (!canMutate || !selectedNode) return;
    setBusyActionId(zone.id);
    try {
      const nextStatus = zone.status === 'Active' ? 'Paused' : 'Active';
      const res = await bngApi.updateZone(token, selectedNode.id, zone.id, {
        status: nextStatus,
      });
      setNodes(res.nodes);
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update zone status');
    } finally {
      setBusyActionId('');
    }
  };

  const handleDeleteZone = async (zone: BngMappedZone) => {
    if (!canMutate || !selectedNode) return;
    setBusyActionId(zone.id);
    try {
      const res = await bngApi.deleteZone(token, selectedNode.id, zone.id);
      setNodes(res.nodes);
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to remove mapped zone');
    } finally {
      setBusyActionId('');
    }
  };

  const handleCopyScript = async () => {
    if (!scriptPayload?.script) return;
    try {
      await navigator.clipboard.writeText(scriptPayload.script);
      setCopiedScript(true);
      onNotify?.(`Copied ${scriptPayload.filename} to clipboard.`);
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      onNotify?.('Clipboard unavailable — please select and copy from the script box.');
    }
  };

  const handleDownloadScript = () => {
    if (!scriptPayload?.script) return;
    const blob = new Blob([scriptPayload.script], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = scriptPayload.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify?.(`Downloaded ${scriptPayload.filename}.`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-cyan-400">
            <Layers className="h-3.5 w-3.5" />
            <span>Multi-Vendor BNG / NAS Provisioning & Zone Billing</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            Core BNG & Manual Zone Mapping
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Register Juniper MX, MikroTik CCR, Huawei NE/ME, or Cisco ASR core routers, map Own POP, MAC Reseller, and Corporate VLAN/PPPoE zones, and export WireGuard + RADIUS scripts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadNodes}
            disabled={loading}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#0d1526] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-600 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Telemetry
          </button>

          {canMutate && (
            <button
              type="button"
              onClick={() => setShowAddBngModal(true)}
              className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <Plus className="h-4 w-4" />
              Register Core BNG / NAS
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Registered Core BNGs</span>
            <Router className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-slate-100">
              {summary.totalBngs}
            </span>
            <span className="font-mono text-xs text-emerald-400">
              {summary.onlineBngs} Online
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            MikroTik CCR · Juniper MX · Huawei · Cisco
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Mapped Zones</span>
            <Network className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-100">
            {summary.totalZones}
          </div>
          <div className="mt-1 flex items-center gap-3 font-mono text-[11px] tabular-nums">
            <span className="text-cyan-300">{summary.ownPopCount} POP</span>
            <span className="text-amber-300">{summary.macResellerCount} MAC</span>
            <span className="text-emerald-300">{summary.corporateCount} Corp</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Zone Sessions</span>
            <Activity className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-slate-100">
              {summary.totalSessions.toLocaleString('en-US')}
            </span>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {summary.totalThroughputGbps} Gbps
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Live PPPoE & VLAN-tagged subscriber pool
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Monthly Zone Billing</span>
            <Shield className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-100">
            {formatBdt(summary.totalRevenueBdt)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Allocated across POP, Reseller & DIA zones
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Core BNG Routers */}
        <div className="space-y-3 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Core Routers / BNG NAS ({nodes.length})
            </h2>
            {!canMutate && (
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                NOC Read-Only
              </span>
            )}
          </div>

          {loading && nodes.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-6 text-center text-sm text-slate-400">
              Loading Core BNG inventory...
            </div>
          ) : nodes.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-6 text-center text-sm text-slate-400">
              No Core BNG routers registered yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {nodes.map((node) => {
                const isSelected = selectedNode?.id === node.id;
                const totalNodeSessions = node.zones.reduce((s, z) => s + (z.activeSessions || 0), 0);
                return (
                  <div
                    key={node.id}
                    onClick={() => setSelectedNodeId(node.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedNodeId(node.id);
                      }
                    }}
                    className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                      isSelected
                        ? 'border-cyan-500/60 bg-[#0f1a2e]'
                        : 'border-slate-800 bg-[#0b1220] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Server className={`h-4 w-4 shrink-0 ${isSelected ? 'text-cyan-400' : 'text-slate-500'}`} />
                          <span className="truncate text-sm font-semibold text-slate-100">
                            {node.name}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-slate-400">
                          {node.vendor} · <span className="text-slate-500">{node.model}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`font-mono text-[11px] font-semibold ${
                            node.status === 'Online'
                              ? 'text-emerald-400'
                              : node.status === 'Degraded'
                                ? 'text-amber-400'
                                : 'text-cyan-300'
                          }`}
                        >
                          {node.status}
                        </span>
                        {canMutate && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteBng(node);
                            }}
                            disabled={busyActionId === node.id}
                            title="Delete Core BNG"
                            className="rounded p-1 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400 disabled:opacity-40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-800/80 pt-3 font-mono text-[11px] text-slate-400 tabular-nums">
                      <div>
                        <span className="block text-[10px] uppercase text-slate-500">Mgmt IP</span>
                        <span className="text-slate-200">{node.mgmtIp}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase text-slate-500">Topology</span>
                        <span className="text-slate-200">{node.deploymentTopology}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase text-slate-500">Zones / Sessions</span>
                        <span className="text-cyan-300">
                          {node.zones.length} zones · {totalNodeSessions.toLocaleString('en-US')}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase text-slate-500">CPU / WireGuard</span>
                        <span className="text-slate-200">
                          {node.cpuPct}% · {node.wireguardEnabled ? 'WG Active' : 'Direct'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Selected BNG Workspace */}
        <div className="space-y-4 lg:col-span-8">
          {!selectedNode ? (
            <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-8 text-center text-sm text-slate-400">
              Select a Core BNG router to inspect mapped zones and generate deployment scripts.
            </div>
          ) : (
            <>
              {/* Selected Router Technical Header */}
              <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-display text-lg font-bold text-slate-100">
                        {selectedNode.name}
                      </h2>
                      <span className="font-mono text-xs text-cyan-400">
                        {selectedNode.vendor}
                      </span>
                      <span className="text-xs text-slate-500">•</span>
                      <span className="font-mono text-xs text-slate-300">
                        NAS-ID: {selectedNode.nasIdentifier}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {selectedNode.model} — {selectedNode.deploymentTopology} via Uplink{' '}
                      <span className="font-mono text-slate-200">{selectedNode.uplinkInterface}</span>
                    </p>
                  </div>

                  {/* Mode Switcher Tabs */}
                  <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#060912] p-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('zones')}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        activeTab === 'zones'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Layers className="h-3.5 w-3.5" />
                      Mapped Zones ({selectedNode.zones.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('script')}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        activeTab === 'script'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Terminal className="h-3.5 w-3.5" />
                      1-Click WireGuard + RADIUS Script
                    </button>
                  </div>
                </div>

                {/* Spec strip */}
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800/80 pt-4 font-mono text-xs sm:grid-cols-4">
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">RADIUS Server</div>
                    <div className="mt-0.5 text-slate-200 tabular-nums">
                      {selectedNode.radiusServerIp}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Auth / Acct / CoA</div>
                    <div className="mt-0.5 text-slate-200 tabular-nums">
                      {selectedNode.radiusAuthPort} / {selectedNode.radiusAcctPort} / {selectedNode.coaPort}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">WireGuard Tunnel</div>
                    <div className="mt-0.5 text-cyan-300 tabular-nums">
                      {selectedNode.wireguardEnabled ? selectedNode.wireguardTunnelIp : 'Disabled'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">VPS Endpoint</div>
                    <div className="mt-0.5 truncate text-slate-300" title={selectedNode.wireguardEndpoint}>
                      {selectedNode.wireguardEnabled ? selectedNode.wireguardEndpoint : 'Direct LAN/MPLS'}
                    </div>
                  </div>
                </div>
              </div>

              {activeTab === 'zones' ? (
                <div className="space-y-4">
                  {/* Filter & Add Zone Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['All', ...ZONE_CATEGORIES] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategoryFilter(cat)}
                          className={`whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                            categoryFilter === cat
                              ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                              : 'border-slate-800 bg-[#0b1220] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                        <input
                          type="text"
                          value={zoneSearch}
                          onChange={(e) => setZoneSearch(e.target.value)}
                          placeholder="Search VLAN, CIDR, service..."
                          className="w-52 rounded-lg border border-slate-800 bg-[#060912] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                        />
                      </div>

                      {canMutate && (
                        <button
                          type="button"
                          onClick={() => setShowZoneForm((v) => !v)}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {showZoneForm ? 'Close Builder' : 'Map New Zone'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Manual Zone Builder Collapsible Form */}
                  {canMutate && showZoneForm && (
                    <form
                      onSubmit={handleCreateZone}
                      className="rounded-xl border border-cyan-500/40 bg-[#0d1629] p-5"
                    >
                      <div className="mb-4 flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-100">
                            Manual Zone Builder — {selectedNode.name}
                          </h3>
                          <p className="text-xs text-slate-400">
                            Bind an Own POP, MAC Reseller, or Corporate DIA circuit by PPPoE Service Name, VLAN ID, and IP Pool CIDR.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowZoneForm(false)}
                          className="rounded p-1 text-slate-400 hover:text-slate-200"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-300">
                            Zone Name *
                          </label>
                          <input
                            type="text"
                            required
                            value={zoneForm.zoneName}
                            onChange={(e) => setZoneForm({ ...zoneForm, zoneName: e.target.value })}
                            placeholder="e.g. Mirpur-10 Own POP"
                            className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-300">
                            Zone Category *
                          </label>
                          <select
                            value={zoneForm.category}
                            onChange={(e) =>
                              setZoneForm({ ...zoneForm, category: e.target.value as BngZoneCategory })
                            }
                            className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                          >
                            {ZONE_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-300">
                            PPPoE Service Name *
                          </label>
                          <input
                            type="text"
                            required
                            value={zoneForm.pppoeServiceName}
                            onChange={(e) =>
                              setZoneForm({ ...zoneForm, pppoeServiceName: e.target.value })
                            }
                            placeholder="e.g. svc-mirpur10-pop"
                            className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-300">
                            VLAN ID (1–4094) *
                          </label>
                          <input
                            type="number"
                            required
                            min={1}
                            max={4094}
                            value={zoneForm.vlanId}
                            onChange={(e) => setZoneForm({ ...zoneForm, vlanId: e.target.value })}
                            className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-300">
                            IP Pool (CIDR) *
                          </label>
                          <input
                            type="text"
                            required
                            value={zoneForm.ipPoolCidr}
                            onChange={(e) => setZoneForm({ ...zoneForm, ipPoolCidr: e.target.value })}
                            placeholder="e.g. 100.64.24.0/22"
                            className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-300">
                            Billing Owner / Reseller Label
                          </label>
                          <input
                            type="text"
                            value={zoneForm.billingOwnerLabel}
                            onChange={(e) =>
                              setZoneForm({ ...zoneForm, billingOwnerLabel: e.target.value })
                            }
                            placeholder="e.g. Direct ISP Billing or MAC Partner"
                            className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                          <input
                            type="checkbox"
                            checked={zoneForm.autoBillingEnabled}
                            onChange={(e) =>
                              setZoneForm({ ...zoneForm, autoBillingEnabled: e.target.checked })
                            }
                            className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-cyan-500"
                          />
                          Enable Automatic Zone-Wise RADIUS Billing & Expiry Enforcement
                        </label>

                        <button
                          type="submit"
                          disabled={savingZone}
                          className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {savingZone ? 'Mapping Zone...' : 'Add Zone & Sync Script'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Zone Table */}
                  <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0b1220]">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-800 bg-[#080e1a] text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          <tr>
                            <th className="px-4 py-3">Zone & Billing Owner</th>
                            <th className="px-4 py-3">Category</th>
                            <th className="px-4 py-3">PPPoE Service / VLAN</th>
                            <th className="px-4 py-3">IP Pool (CIDR)</th>
                            <th className="px-4 py-3 text-right">Sessions / Traffic</th>
                            <th className="px-4 py-3 text-right">Monthly Billing</th>
                            <th className="px-4 py-3 text-center">Auto-Billing</th>
                            <th className="px-4 py-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/80">
                          {filteredZones.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                                No zones match the current filter on {selectedNode.name}.
                              </td>
                            </tr>
                          ) : (
                            filteredZones.map((zone) => (
                              <tr key={zone.id} className="hover:bg-slate-800/30">
                                <td className="px-4 py-3">
                                  <div className="font-semibold text-slate-100">{zone.zoneName}</div>
                                  <div className="text-[11px] text-slate-500">
                                    {zone.billingOwnerLabel}
                                  </div>
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap">
                                  <span className={`font-medium ${getCategoryStyle(zone.category)}`}>
                                    {zone.category}
                                  </span>
                                  <div
                                    className={`font-mono text-[10px] ${
                                      zone.status === 'Active' ? 'text-emerald-400' : 'text-amber-400'
                                    }`}
                                  >
                                    {zone.status}
                                  </div>
                                </td>
                                <td className="px-4 py-3 font-mono whitespace-nowrap">
                                  <div className="text-slate-200">{zone.pppoeServiceName}</div>
                                  <div className="text-[11px] text-cyan-400 tabular-nums">
                                    VLAN {zone.vlanId}
                                  </div>
                                </td>
                                <td className="px-4 py-3 font-mono text-slate-300 tabular-nums whitespace-nowrap">
                                  {zone.ipPoolCidr}
                                </td>
                                <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                                  <div className="text-slate-100">
                                    {zone.activeSessions.toLocaleString('en-US')} online
                                  </div>
                                  <div className="text-[11px] text-slate-400">
                                    {zone.liveThroughputMbps.toLocaleString('en-US')} Mbps
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-right font-mono font-semibold text-slate-100 tabular-nums whitespace-nowrap">
                                  {formatBdt(zone.monthlyRevenueBdt)}
                                </td>
                                <td className="px-4 py-3 text-center whitespace-nowrap">
                                  {canMutate ? (
                                    <button
                                      type="button"
                                      disabled={busyActionId === zone.id}
                                      onClick={() => handleToggleZoneAutoBilling(zone)}
                                      className={`font-mono text-[11px] font-semibold underline-offset-4 hover:underline disabled:opacity-40 ${
                                        zone.autoBillingEnabled ? 'text-emerald-400' : 'text-slate-500'
                                      }`}
                                    >
                                      {zone.autoBillingEnabled ? 'Enabled' : 'Manual'}
                                    </button>
                                  ) : (
                                    <span
                                      className={`font-mono text-[11px] ${
                                        zone.autoBillingEnabled ? 'text-emerald-400' : 'text-slate-500'
                                      }`}
                                    >
                                      {zone.autoBillingEnabled ? 'Enabled' : 'Manual'}
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-right whitespace-nowrap">
                                  {canMutate ? (
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={busyActionId === zone.id}
                                        onClick={() => handleToggleZoneStatus(zone)}
                                        title={zone.status === 'Active' ? 'Pause zone' : 'Resume zone'}
                                        className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-cyan-300 disabled:opacity-40"
                                      >
                                        {zone.status === 'Active' ? (
                                          <PauseCircle className="h-4 w-4" />
                                        ) : (
                                          <PlayCircle className="h-4 w-4" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busyActionId === zone.id}
                                        onClick={() => handleDeleteZone(zone)}
                                        title="Delete mapped zone"
                                        className="rounded p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-400 disabled:opacity-40"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="font-mono text-[10px] text-slate-600">—</span>
                                  )}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : (
                /* 1-Click WireGuard + RADIUS + Zone Script Generator Panel */
                <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                        <Code2 className="h-4 w-4" />
                        <span>
                          {scriptPayload?.language || `${selectedNode.vendor} Provisioning Script`}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        Auto-generated from {selectedNode.name} with WireGuard VPN tunnel, FreeRADIUS Auth/Acct/CoA 3799, and all {selectedNode.zones.length} mapped VLAN/PPPoE/IP-Pool zones.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyScript}
                        disabled={!scriptPayload?.script}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#060912] px-3.5 py-2 text-xs font-medium text-slate-100 hover:border-cyan-500/60 hover:text-cyan-300 disabled:opacity-40"
                      >
                        {copiedScript ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy Script
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadScript}
                        disabled={!scriptPayload?.script}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-40"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download {scriptPayload?.filename || 'script'}
                      </button>
                    </div>
                  </div>

                  {scriptPayload && (
                    <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] font-mono text-slate-400">
                      <span>
                        File: <strong className="text-slate-200">{scriptPayload.filename}</strong>
                      </span>
                      <span>
                        VPS WireGuard Public Key:{' '}
                        <strong className="text-cyan-300">{scriptPayload.vpsPublicKey}</strong>
                      </span>
                    </div>
                  )}

                  {canManageSecret && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-slate-800 bg-[#080e1a] p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                        <KeyRound className="h-3.5 w-3.5 text-cyan-400" />
                        <span>RADIUS Shared Secret:</span>
                      </div>
                      <div className="relative min-w-[220px] flex-1">
                        <input
                          type={showRadiusSecret ? 'text' : 'password'}
                          value={radiusSecretInput}
                          onChange={(e) => setRadiusSecretInput(e.target.value)}
                          autoComplete="new-password"
                          placeholder="Leave blank or enter router RADIUS secret to inject into CLI script"
                          className="w-full rounded-lg border border-slate-700 bg-[#060912] py-1.5 pl-3 pr-8 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRadiusSecret((v) => !v)}
                          title={showRadiusSecret ? 'Hide secret' : 'Show secret'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                        >
                          {showRadiusSecret ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={savingSecret}
                        onClick={() => handleUpdateRouterSecret(false)}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                      >
                        <Save className="h-3.5 w-3.5" />
                        {savingSecret ? 'Updating...' : 'Save & Regenerate Script'}
                      </button>
                      <button
                        type="button"
                        disabled={savingSecret}
                        onClick={() => handleUpdateRouterSecret(true)}
                        className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:border-rose-500/50 hover:text-rose-300 disabled:opacity-50"
                      >
                        Clear
                      </button>
                    </div>
                  )}

                  <div className="mt-4 overflow-hidden rounded-lg border border-slate-800 bg-[#050810]">
                    {scriptLoading ? (
                      <div className="p-6 text-center font-mono text-xs text-slate-400">
                        Generating {selectedNode.vendor} CLI script...
                      </div>
                    ) : (
                      <pre className="max-h-[480px] overflow-auto p-4 font-mono text-xs leading-relaxed text-emerald-200/90">
                        {scriptPayload?.script || '# Select a router to generate configuration script'}
                      </pre>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Register Core Router / BNG NAS Modal */}
      {canMutate && showAddBngModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#0b1220] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-100">
                  Register Core Router / BNG NAS
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Add a Central Core BNG or POP Edge NAS to attach VLAN/PPPoE zones and generate WireGuard + RADIUS configs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddBngModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateBng} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Router Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={bngForm.name}
                    onChange={(e) => setBngForm({ ...bngForm, name: e.target.value })}
                    placeholder="e.g. Dhaka-Core-BNG-02"
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Hardware Vendor *
                  </label>
                  <select
                    value={bngForm.vendor}
                    onChange={(e) => handleVendorChange(e.target.value as CoreBngVendor)}
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    {VENDORS.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Chassis / Model
                  </label>
                  <input
                    type="text"
                    value={bngForm.model}
                    onChange={(e) => setBngForm({ ...bngForm, model: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Deployment Topology *
                  </label>
                  <select
                    value={bngForm.deploymentTopology}
                    onChange={(e) =>
                      setBngForm({
                        ...bngForm,
                        deploymentTopology: e.target.value as BngDeploymentTopology,
                      })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    {TOPOLOGIES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Management IPv4 *
                  </label>
                  <input
                    type="text"
                    required
                    value={bngForm.mgmtIp}
                    onChange={(e) => setBngForm({ ...bngForm, mgmtIp: e.target.value })}
                    placeholder="103.148.10.22"
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    NAS Identifier (Optional)
                  </label>
                  <input
                    type="text"
                    value={bngForm.nasIdentifier}
                    onChange={(e) => setBngForm({ ...bngForm, nasIdentifier: e.target.value })}
                    placeholder="Auto-generated from name"
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    RADIUS Server IP
                  </label>
                  <input
                    type="text"
                    value={bngForm.radiusServerIp}
                    onChange={(e) => setBngForm({ ...bngForm, radiusServerIp: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Uplink Trunk Interface
                  </label>
                  <input
                    type="text"
                    value={bngForm.uplinkInterface}
                    onChange={(e) => setBngForm({ ...bngForm, uplinkInterface: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Auth Port</label>
                  <input
                    type="number"
                    value={bngForm.radiusAuthPort}
                    onChange={(e) =>
                      setBngForm({ ...bngForm, radiusAuthPort: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Acct Port</label>
                  <input
                    type="number"
                    value={bngForm.radiusAcctPort}
                    onChange={(e) =>
                      setBngForm({ ...bngForm, radiusAcctPort: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">CoA Port</label>
                  <input
                    type="number"
                    value={bngForm.coaPort}
                    onChange={(e) => setBngForm({ ...bngForm, coaPort: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  RADIUS Shared Secret (Optional — leave blank if configuring later)
                </label>
                <div className="relative">
                  <input
                    type={showModalRadiusSecret ? 'text' : 'password'}
                    value={bngForm.radiusSharedSecret}
                    onChange={(e) =>
                      setBngForm({ ...bngForm, radiusSharedSecret: e.target.value })
                    }
                    autoComplete="new-password"
                    placeholder="Blank — enter router RADIUS shared secret manually"
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] py-2 pl-3 pr-9 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowModalRadiusSecret((v) => !v)}
                    title={showModalRadiusSecret ? 'Hide secret' : 'Show secret'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  >
                    {showModalRadiusSecret ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* WireGuard section */}
              <div className="rounded-xl border border-slate-800 bg-[#080e1a] p-4">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-200">
                  <input
                    type="checkbox"
                    checked={bngForm.wireguardEnabled}
                    onChange={(e) =>
                      setBngForm({ ...bngForm, wireguardEnabled: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-cyan-500"
                  />
                  Enable Encrypted WireGuard Management & RADIUS Tunnel
                </label>

                {bngForm.wireguardEnabled && (
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">
                        Router Tunnel IP
                      </label>
                      <input
                        type="text"
                        value={bngForm.wireguardTunnelIp}
                        onChange={(e) =>
                          setBngForm({ ...bngForm, wireguardTunnelIp: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#060912] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">
                        Cloud VPS Endpoint
                      </label>
                      <input
                        type="text"
                        value={bngForm.wireguardEndpoint}
                        onChange={(e) =>
                          setBngForm({ ...bngForm, wireguardEndpoint: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#060912] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Listen Port</label>
                      <input
                        type="number"
                        value={bngForm.wireguardListenPort}
                        onChange={(e) =>
                          setBngForm({ ...bngForm, wireguardListenPort: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#060912] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddBngModal(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBng}
                  className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {savingBng ? 'Registering...' : 'Register Core BNG'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
