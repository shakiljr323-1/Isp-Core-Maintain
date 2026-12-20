import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  Check,
  CheckCircle2,
  Copy,
  FileDiff,
  Flame,
  Fuel,
  Lock,
  Network,
  PhoneCall,
  Plus,
  Power,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Tv,
  Wrench,
} from 'lucide-react';
import { ispApi } from '../api/client';
import { IpsecVpnSuitePanel } from './IpsecVpnSuitePanel';
import {
  CgnatMappingSession,
  DdosAttackIncident,
  FeatureFlagKey,
  FeatureFlagsConfig,
  IpamSubnetBlock,
  IptvMulticastChannel,
  PopEnergyTelemetry,
  PopStation,
  PortalRole,
  RouterConfigDriftAudit,
  VoipSipTrunk,
} from '../types';

interface AdvancedCarrierSuiteProps {
  token: string;
  activeRole: PortalRole;
  popStations: PopStation[];
  onNotify: (msg: string) => void;
}

type CarrierTab = 'ddos' | 'ipam' | 'iptv-voip' | 'energy' | 'drift' | 'ipsec-vpn';

const TAB_FLAG_MAP: Partial<Record<CarrierTab, FeatureFlagKey>> = {
  ddos: 'ddosBgpShieldEnabled',
  ipam: 'ipamCgnatManagerEnabled',
  'iptv-voip': 'iptvVoipMonitorEnabled',
  energy: 'popEnergyFuelEnabled',
  drift: 'configDriftAuditorEnabled',
};

export const AdvancedCarrierSuite: React.FC<AdvancedCarrierSuiteProps> = ({
  token,
  activeRole,
  popStations,
  onNotify,
}) => {
  const canManageFlags = activeRole === 'system' || activeRole === 'admin';
  const canOperateNoc = activeRole === 'system' || activeRole === 'admin' || activeRole === 'noc';

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<CarrierTab>('ddos');
  const [flags, setFlags] = useState<FeatureFlagsConfig | null>(null);
  const [togglingKey, setTogglingKey] = useState<FeatureFlagKey | null>(null);

  const [ddosIncidents, setDdosIncidents] = useState<DdosAttackIncident[]>([]);
  const [ipamSubnets, setIpamSubnets] = useState<IpamSubnetBlock[]>([]);
  const [cgnatSessions, setCgnatSessions] = useState<CgnatMappingSession[]>([]);
  const [iptvChannels, setIptvChannels] = useState<IptvMulticastChannel[]>([]);
  const [voipTrunks, setVoipTrunks] = useState<VoipSipTrunk[]>([]);
  const [popEnergyUnits, setPopEnergyUnits] = useState<PopEnergyTelemetry[]>([]);
  const [routerDriftAudits, setRouterDriftAudits] = useState<RouterConfigDriftAudit[]>([]);

  // DDoS simulation form
  const [simPopId, setSimPopId] = useState<string>(popStations[0]?.id || 'pop-mirpur-01');
  const [simPrefix, setSimPrefix] = useState('103.145.120.92/32');
  const [simVector, setSimVector] = useState<DdosAttackIncident['attackVector']>('UDP Flood');
  const [simGbps, setSimGbps] = useState(18.5);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedCmdId, setCopiedCmdId] = useState<string | null>(null);

  // IPAM add subnet & CGNAT search
  const [newCidr, setNewCidr] = useState('');
  const [newPopId, setNewPopId] = useState<string>(popStations[0]?.id || 'pop-mirpur-01');
  const [newVlan, setNewVlan] = useState(250);
  const [newPurpose, setNewPurpose] = useState<IpamSubnetBlock['purpose']>('Corporate Static');
  const [newAssignedTo, setNewAssignedTo] = useState('');
  const [cgnatQuery, setCgnatQuery] = useState('');
  const [searchingCgnat, setSearchingCgnat] = useState(false);

  // Energy refuel liters
  const [refuelLiters, setRefuelLiters] = useState(80);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await ispApi.getCarrierOverview(token);
      setFlags(res.featureFlags);
      setDdosIncidents(res.ddosIncidents || []);
      setIpamSubnets(res.ipamSubnets || []);
      setCgnatSessions(res.cgnatSessions || []);
      setIptvChannels(res.iptvChannels || []);
      setVoipTrunks(res.voipTrunks || []);
      setPopEnergyUnits(res.popEnergyUnits || []);
      setRouterDriftAudits(res.routerDriftAudits || []);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load carrier suite');
    } finally {
      setLoading(false);
    }
  }, [token, onNotify]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleToggleFlag = async (key: FeatureFlagKey) => {
    if (!flags || !canManageFlags) return;
    setTogglingKey(key);
    try {
      const nextVal = !flags[key];
      const res = await ispApi.updateFeatureFlags(token, { [key]: nextVal });
      setFlags(res.featureFlags);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update feature switch');
    } finally {
      setTogglingKey(null);
    }
  };

  const handleSimulateDdos = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId('ddos-sim');
    try {
      const res = await ispApi.simulateDdosIncident(token, {
        popId: simPopId,
        targetPrefix: simPrefix.trim(),
        attackVector: simVector,
        peakGbps: simGbps,
      });
      onNotify(res.message);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to log DDoS alert');
    } finally {
      setBusyId(null);
    }
  };

  const handleMitigateDdos = async (
    id: string,
    action: 'rtbh-blackhole' | 'scrubbing' | 'release'
  ) => {
    setBusyId(id);
    try {
      const res = await ispApi.mitigateDdosIncident(token, id, action);
      onNotify(res.message);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Mitigation failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyCommand = (id: string, cmd: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(cmd);
    }
    setCopiedCmdId(id);
    onNotify('MikroTik BGP/RTBH command copied to clipboard.');
    setTimeout(() => setCopiedCmdId(null), 2000);
  };

  const handleCreateSubnet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCidr.trim()) return;
    setBusyId('ipam-add');
    try {
      const res = await ispApi.createIpamSubnet(token, {
        cidr: newCidr.trim(),
        popId: newPopId,
        vlanId: newVlan,
        purpose: newPurpose,
        assignedTo: newAssignedTo.trim() || 'Assigned POP Pool',
      });
      onNotify(res.message);
      setNewCidr('');
      setNewAssignedTo('');
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to register subnet');
    } finally {
      setBusyId(null);
    }
  };

  const handleAllocateIp = async (id: string, mode: 'allocate' | 'release') => {
    setBusyId(id);
    try {
      const res = await ispApi.allocateIpamSubnet(token, id, mode);
      onNotify(res.message);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'IP allocation failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleLookupCgnat = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchingCgnat(true);
    try {
      const res = await ispApi.lookupCgnatSessions(token, cgnatQuery.trim());
      setCgnatSessions(res.sessions);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'CGNAT lookup failed');
    } finally {
      setSearchingCgnat(false);
    }
  };

  const handleIptvAction = async (id: string, action: 'switch-encoder' | 'restart-stream') => {
    setBusyId(id);
    try {
      const res = await ispApi.runIptvChannelAction(token, id, action);
      onNotify(res.message);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'IPTV action failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleResetVoip = async (id: string) => {
    setBusyId(id);
    try {
      const res = await ispApi.resetVoipTrunk(token, id);
      onNotify(res.message);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'SIP trunk reset failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleEnergyAction = async (
    id: string,
    action: 'refuel' | 'solar-priority' | 'dg-test'
  ) => {
    setBusyId(id);
    try {
      const res = await ispApi.runPopEnergyAction(token, id, {
        action,
        liters: action === 'refuel' ? refuelLiters : undefined,
      });
      onNotify(res.message);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Energy action failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleFleetAudit = async () => {
    setBusyId('fleet-audit');
    try {
      const res = await ispApi.runFleetDriftAudit(token);
      setRouterDriftAudits(res.audits);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Fleet audit failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemediateDrift = async (id: string) => {
    setBusyId(id);
    try {
      const res = await ispApi.remediateRouterDrift(token, id);
      onNotify(res.message);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Auto-remediation failed');
    } finally {
      setBusyId(null);
    }
  };

  const tabs: Array<{
    id: CarrierTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    flagKey?: FeatureFlagKey;
  }> = [
    { id: 'ddos', label: 'DDoS & BGP RTBH Shield', icon: ShieldAlert, flagKey: 'ddosBgpShieldEnabled' },
    { id: 'ipam', label: 'IPv4/IPv6 IPAM & CGNAT', icon: Network, flagKey: 'ipamCgnatManagerEnabled' },
    { id: 'iptv-voip', label: 'IPTV Multicast & VoIP SIP', icon: Tv, flagKey: 'iptvVoipMonitorEnabled' },
    { id: 'energy', label: 'POP Solar / DG Fuel', icon: BatteryCharging, flagKey: 'popEnergyFuelEnabled' },
    { id: 'drift', label: 'MikroTik Config Drift', icon: FileDiff, flagKey: 'configDriftAuditorEnabled' },
    { id: 'ipsec-vpn', label: 'IPsec Site-to-Site VPN', icon: Lock },
  ];

  const activeFlagKey = TAB_FLAG_MAP[activeTab];
  const isCurrentEnabled = activeFlagKey && flags ? flags[activeFlagKey] : true;

  const activeAttacksCount = ddosIncidents.filter((d) => d.status === 'Active Attack').length;
  const lowFuelPopsCount = popEnergyUnits.filter(
    (u) => (u.dieselLevelLiters / Math.max(1, u.dieselTankCapacityLiters)) * 100 < 25
  ).length;
  const openDriftCount = routerDriftAudits.reduce(
    (acc, r) => acc + r.drifts.filter((d) => !d.remediated).length,
    0
  );

  const renderDisabledBanner = (moduleTitle: string, flagKey: FeatureFlagKey) => (
    <div className="noc-card rounded-xl border border-slate-800 p-8 text-center">
      <Power className="mx-auto h-8 w-8 text-slate-500" />
      <h3 className="mt-3 text-base font-semibold text-slate-100">
        {moduleTitle} is Manually Switched OFF
      </h3>
      <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-400">
        This carrier module is currently disabled in the Manual Feature Switchboard, and its backend endpoints
        are locked.
      </p>
      {canManageFlags && (
        <button
          type="button"
          disabled={togglingKey === flagKey}
          onClick={() => void handleToggleFlag(flagKey)}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
        >
          <Power className="h-3.5 w-3.5" />
          <span>{togglingKey === flagKey ? 'Enabling...' : 'Turn Module ON Now'}</span>
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header & Top Metrics */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-100">
            Carrier-Grade NOC Automation Suite
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            BGP Blackhole DDoS defense, IPv4/IPv6 IPAM & CGNAT trace, IPTV/VoIP QoS, POP Solar/DG fuel telemetry,
            and MikroTik Golden Config drift remediation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageFlags && flags && activeFlagKey && (
            <button
              type="button"
              disabled={togglingKey === activeFlagKey}
              onClick={() => void handleToggleFlag(activeFlagKey)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                isCurrentEnabled
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              <span>
                {togglingKey === activeFlagKey
                  ? 'Saving...'
                  : isCurrentEnabled
                    ? 'Module ON (Click to Turn OFF)'
                    : 'Module OFF (Click to Turn ON)'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0d1526] px-3 py-2 text-xs font-medium text-slate-300 hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] text-slate-400">Active DDoS Alerts</div>
          <div
            className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
              activeAttacksCount > 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {activeAttacksCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">BGP RTBH 65535:666 Ready</div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] text-slate-400">Managed IPAM Blocks</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {ipamSubnets.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">IPv4 /24 + CGNAT + IPv6 /48</div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] text-slate-400">IPTV Active Viewers</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {iptvChannels.reduce((acc, c) => acc + c.activeStbViewers, 0).toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {voipTrunks.reduce((acc, t) => acc + t.activeCalls, 0)} live VoIP SIP calls
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] text-slate-400">Low Diesel Fuel POPs</div>
          <div
            className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
              lowFuelPopsCount > 0 ? 'text-amber-400' : 'text-emerald-400'
            }`}
          >
            {lowFuelPopsCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {popEnergyUnits.reduce((acc, u) => acc + u.co2SavedKgMonth, 0)} kg CO₂ saved/mo
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] text-slate-400">Open Router Drifts</div>
          <div
            className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
              openDriftCount > 0 ? 'text-amber-400' : 'text-emerald-400'
            }`}
          >
            {openDriftCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Golden Profile ISP-SEC-2026.4</div>
        </div>
      </div>

      {/* Module Navigation Bar */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-[#0b1222] p-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const enabled = tab.flagKey && flags ? flags[tab.flagKey] : true;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'bg-cyan-500 font-semibold text-slate-950'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
              {!enabled && (
                <span
                  className={`font-mono text-[10px] ${active ? 'text-slate-900' : 'text-rose-400'}`}
                >
                  OFF
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: AUTOMATED DDoS & BGP BLACKHOLE (RTBH) SHIELD                */}
      {/* =================================================================== */}
      {activeTab === 'ddos' &&
        (!isCurrentEnabled ? (
          renderDisabledBanner('Automated DDoS & BGP Blackhole (RTBH) Shield', 'ddosBgpShieldEnabled')
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              {ddosIncidents.map((inc) => (
                <div key={inc.id} className="noc-card rounded-xl p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Flame
                          className={`h-4 w-4 ${
                            inc.status === 'Active Attack'
                              ? 'text-rose-400'
                              : inc.status === 'Mitigated'
                                ? 'text-emerald-400'
                                : 'text-amber-400'
                          }`}
                        />
                        <span className="font-mono text-sm font-bold text-slate-100">
                          {inc.targetPrefix}
                        </span>
                        <span className="text-xs font-semibold text-cyan-300">· {inc.attackVector}</span>
                      </div>
                      <div className="mt-1 text-xs text-slate-400">
                        {inc.popName} · Sources: {inc.sourceAsnSummary}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-mono text-base font-bold text-rose-300 tabular-nums">
                        {inc.peakGbps.toFixed(1)} Gbps · {inc.peakMpps.toFixed(2)} Mpps
                      </div>
                      <div
                        className={`mt-0.5 font-mono text-[11px] font-semibold ${
                          inc.status === 'Active Attack'
                            ? 'text-rose-400'
                            : inc.status === 'Mitigated'
                              ? 'text-emerald-400'
                              : 'text-amber-300'
                        }`}
                      >
                        {inc.status}
                        {inc.bgpCommunity ? ` (${inc.bgpCommunity})` : ''}
                      </div>
                    </div>
                  </div>

                  {inc.mitigationCommand && (
                    <div className="mt-3 rounded-lg border border-slate-800 bg-[#070d19] p-3">
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                          MikroTik ROS v7 BGP / Raw Filter Command
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCommand(inc.id, inc.mitigationCommand!)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300 hover:text-cyan-200"
                        >
                          {copiedCmdId === inc.id ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedCmdId === inc.id ? 'Copied' : 'Copy CLI'}</span>
                        </button>
                      </div>
                      <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-emerald-300">
                        {inc.mitigationCommand}
                      </pre>
                    </div>
                  )}

                  {canOperateNoc && (
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === inc.id}
                        onClick={() => void handleMitigateDdos(inc.id, 'rtbh-blackhole')}
                        className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/30 disabled:opacity-50"
                      >
                        Trigger BGP RTBH (65535:666)
                      </button>
                      <button
                        type="button"
                        disabled={busyId === inc.id}
                        onClick={() => void handleMitigateDdos(inc.id, 'scrubbing')}
                        className="rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/30 disabled:opacity-50"
                      >
                        Engage Raw Rate-Limit Scrub
                      </button>
                      <button
                        type="button"
                        disabled={busyId === inc.id}
                        onClick={() => void handleMitigateDdos(inc.id, 'release')}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:border-emerald-500/50 disabled:opacity-50"
                      >
                        Mark Mitigated & Release
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {canOperateNoc && (
              <form onSubmit={handleSimulateDdos} className="noc-card h-fit space-y-3 rounded-xl p-5 lg:col-span-4">
                <h3 className="text-sm font-semibold text-slate-100">Log Volumetric Attack / NOC Drill</h3>
                <p className="text-xs text-slate-400">
                  Register an incoming volumetric flood or simulate an RTBH BGP blackhole response drill.
                </p>
                <div>
                  <label className="block text-[11px] text-slate-400">Target POP</label>
                  <select
                    value={simPopId}
                    onChange={(e) => setSimPopId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 text-xs text-slate-100"
                  >
                    {popStations.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400">Target IP / Prefix</label>
                  <input
                    type="text"
                    required
                    value={simPrefix}
                    onChange={(e) => setSimPrefix(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 font-mono text-xs text-slate-100"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400">Vector</label>
                    <select
                      value={simVector}
                      onChange={(e) =>
                        setSimVector(e.target.value as DdosAttackIncident['attackVector'])
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-2.5 py-2 text-xs text-slate-100"
                    >
                      <option value="UDP Flood">UDP Flood</option>
                      <option value="SYN Flood">SYN Flood</option>
                      <option value="DNS Amplification">DNS Amplification</option>
                      <option value="NTP Reflection">NTP Reflection</option>
                      <option value="BGP Prefix Hijack">BGP Prefix Hijack</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400">Peak Gbps</label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      max="400"
                      value={simGbps}
                      onChange={(e) => setSimGbps(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 font-mono text-xs text-slate-100"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busyId === 'ddos-sim'}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
                >
                  <ShieldAlert className="h-4 w-4" />
                  <span>{busyId === 'ddos-sim' ? 'Logging Alert...' : 'Log Attack & Test RTBH'}</span>
                </button>
              </form>
            )}
          </div>
        ))}

      {/* =================================================================== */}
      {/* TAB 2: PUBLIC IPv4 / IPv6 IPAM & CGNAT POOL ORCHESTRATOR            */}
      {/* =================================================================== */}
      {activeTab === 'ipam' &&
        (!isCurrentEnabled ? (
          renderDisabledBanner('Public IPv4 / IPv6 IPAM & CGNAT Orchestrator', 'ipamCgnatManagerEnabled')
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="noc-card overflow-hidden rounded-xl lg:col-span-8">
                <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
                  <h3 className="text-sm font-semibold text-slate-100">
                    APNIC IPv4 / IPv6 & CGNAT Subnet Blocks
                  </h3>
                  <span className="font-mono text-xs text-slate-400">{ipamSubnets.length} pools</span>
                </div>
                <div className="divide-y divide-slate-800/70">
                  {ipamSubnets.map((sub) => {
                    const pct = Math.min(100, Math.round((sub.usedIps / Math.max(1, sub.totalIps)) * 100));
                    return (
                      <div key={sub.id} className="p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm font-bold text-cyan-300">
                                {sub.cidr}
                              </span>
                              <span className="font-mono text-[11px] text-slate-400">
                                VLAN {sub.vlanId} · GW {sub.gateway}
                              </span>
                            </div>
                            <div className="mt-0.5 text-xs text-slate-400">
                              {sub.popName} · {sub.purpose} — {sub.assignedTo}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className={`font-mono text-xs font-bold tabular-nums ${
                                pct >= 82 ? 'text-amber-400' : 'text-emerald-400'
                              }`}
                            >
                              {sub.usedIps.toLocaleString()} / {sub.totalIps.toLocaleString()} ({pct}%)
                            </span>
                            {canOperateNoc && (
                              <>
                                <button
                                  type="button"
                                  disabled={busyId === sub.id}
                                  onClick={() => void handleAllocateIp(sub.id, 'allocate')}
                                  className="rounded-md bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/25"
                                >
                                  +1 Allocate
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === sub.id}
                                  onClick={() => void handleAllocateIp(sub.id, 'release')}
                                  className="rounded-md border border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
                                >
                                  -1 Release
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full ${pct >= 82 ? 'bg-amber-400' : 'bg-cyan-400'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-slate-500">
                          <span>Next Free IP: {sub.nextFreeIp}</span>
                          <span>{sub.status}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {canManageFlags && (
                <form
                  onSubmit={handleCreateSubnet}
                  className="noc-card h-fit space-y-3 rounded-xl p-5 lg:col-span-4"
                >
                  <h3 className="text-sm font-semibold text-slate-100">Register New IPv4 / IPv6 Block</h3>
                  <div>
                    <label className="block text-[11px] text-slate-400">CIDR Prefix</label>
                    <input
                      type="text"
                      required
                      value={newCidr}
                      onChange={(e) => setNewCidr(e.target.value)}
                      placeholder="103.145.125.0/24 or 2406:b400:20::/48"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 font-mono text-xs text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400">POP Station</label>
                      <select
                        value={newPopId}
                        onChange={(e) => setNewPopId(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-2.5 py-2 text-xs text-slate-100"
                      >
                        {popStations.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400">VLAN ID</label>
                      <input
                        type="number"
                        value={newVlan}
                        onChange={(e) => setNewVlan(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 font-mono text-xs text-slate-100"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400">Purpose</label>
                    <select
                      value={newPurpose}
                      onChange={(e) =>
                        setNewPurpose(e.target.value as IpamSubnetBlock['purpose'])
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 text-xs text-slate-100"
                    >
                      <option value="Corporate Static">Corporate Static</option>
                      <option value="CGNAT Pool">CGNAT Pool</option>
                      <option value="BGP Infrastructure">BGP Infrastructure</option>
                      <option value="IPv6 Dual-Stack">IPv6 Dual-Stack</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400">Allocation Label</label>
                    <input
                      type="text"
                      value={newAssignedTo}
                      onChange={(e) => setNewAssignedTo(e.target.value)}
                      placeholder="e.g., Uttara Enterprise DIA Pool"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 text-xs text-slate-100"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busyId === 'ipam-add'}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add Subnet to IPAM</span>
                  </button>
                </form>
              )}
            </div>

            {/* CGNAT Reverse-Trace Lookup */}
            <div className="noc-card overflow-hidden rounded-xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    CGNAT Live Reverse-Trace Lookup (BTRC / Abuse Compliance)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Trace a Public NAT IP, Port Range, Private 100.64.x.x IP, or Subscriber User ID instantly.
                  </p>
                </div>
                <form onSubmit={handleLookupCgnat} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={cgnatQuery}
                    onChange={(e) => setCgnatQuery(e.target.value)}
                    placeholder="e.g. 103.145.120.250 or FC-1001"
                    className="w-60 rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-1.5 font-mono text-xs text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={searchingCgnat}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>Trace</span>
                  </button>
                </form>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 bg-[#0b1222] text-[11px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Public NAT IP & Ports</th>
                      <th className="px-4 py-3">Private CGNAT IP</th>
                      <th className="px-4 py-3">Subscriber</th>
                      <th className="px-4 py-3">Router / POP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {cgnatSessions.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-800/25">
                        <td className="px-4 py-3 font-mono text-cyan-300">
                          {s.publicIp}:{s.publicPortRange}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-200">{s.privateCgnatIp}</td>
                        <td className="px-4 py-3">
                          <span className="font-mono font-bold text-slate-100">{s.subscriberUserId}</span>{' '}
                          <span className="text-slate-400">· {s.subscriberName}</span>
                        </td>
                        <td className="px-4 py-3 text-slate-400">
                          {s.routerName} ({s.popName})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ))}

      {/* =================================================================== */}
      {/* TAB 3: REAL-TIME IPTV MULTICAST & VoIP SIP TRUNK MONITOR            */}
      {/* =================================================================== */}
      {activeTab === 'iptv-voip' &&
        (!isCurrentEnabled ? (
          renderDisabledBanner('IPTV Multicast & VoIP SIP Trunk Monitor', 'iptvVoipMonitorEnabled')
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* IPTV Multicast Channels */}
            <div className="noc-card overflow-hidden rounded-xl lg:col-span-7">
              <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <Tv className="h-4 w-4 text-cyan-400" />
                  <h3 className="text-sm font-semibold text-slate-100">
                    IGMPv3 Live IPTV Multicast Streams
                  </h3>
                </div>
                <span className="font-mono text-xs text-slate-400">{iptvChannels.length} channels</span>
              </div>
              <div className="divide-y divide-slate-800/70">
                {iptvChannels.map((ch) => (
                  <div key={ch.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-100">{ch.channelName}</span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {ch.multicastGroupIp}:{ch.udpPort}
                        </span>
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
                        {ch.bitrateMbps} Mbps · {ch.activeStbViewers} STBs · Loss{' '}
                        <span className={ch.packetLossPct > 0.1 ? 'text-rose-400' : 'text-emerald-400'}>
                          {ch.packetLossPct.toFixed(2)}%
                        </span>{' '}
                        · {ch.encoderSource}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-xs font-semibold ${
                          ch.status === 'Healthy' ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {ch.status}
                      </span>
                      {canOperateNoc && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === ch.id}
                            onClick={() => void handleIptvAction(ch.id, 'switch-encoder')}
                            className="rounded-md bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/25"
                          >
                            Switch Encoder
                          </button>
                          <button
                            type="button"
                            disabled={busyId === ch.id}
                            onClick={() => void handleIptvAction(ch.id, 'restart-stream')}
                            className="rounded-md border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white"
                          >
                            Restart
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* VoIP / IPTSP SIP Trunks */}
            <div className="noc-card overflow-hidden rounded-xl lg:col-span-5">
              <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <PhoneCall className="h-4 w-4 text-emerald-400" />
                  <h3 className="text-sm font-semibold text-slate-100">
                    IP-Telephony & ICX SIP Trunks
                  </h3>
                </div>
                <span className="font-mono text-xs text-slate-400">{voipTrunks.length} trunks</span>
              </div>
              <div className="divide-y divide-slate-800/70">
                {voipTrunks.map((tr) => (
                  <div key={tr.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-100">{tr.trunkName}</div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {tr.peerCarrier} · {tr.sipHost}
                        </div>
                      </div>
                      <span
                        className={`font-mono text-xs font-semibold ${
                          tr.status === 'Registered' ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {tr.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-2.5">
                        <div className="text-[10px] text-slate-500">Active Calls</div>
                        <div className="mt-0.5 font-mono font-bold text-slate-100 tabular-nums">
                          {tr.activeCalls}/{tr.maxChannels}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-2.5">
                        <div className="text-[10px] text-slate-500">Voice MOS</div>
                        <div
                          className={`mt-0.5 font-mono font-bold tabular-nums ${
                            tr.mosScore >= 4.0 ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {tr.mosScore.toFixed(2)} / 5
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-2.5">
                        <div className="text-[10px] text-slate-500">Jitter / ASR</div>
                        <div className="mt-0.5 font-mono font-bold text-cyan-300 tabular-nums">
                          {tr.jitterMs}ms · {tr.asrPct}%
                        </div>
                      </div>
                    </div>

                    {canOperateNoc && (
                      <button
                        type="button"
                        disabled={busyId === tr.id}
                        onClick={() => void handleResetVoip(tr.id)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/50"
                      >
                        <Radio className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Re-Register SIP Trunk & Clear Jitter Buffer</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}

      {/* =================================================================== */}
      {/* TAB 4: POP SOLAR / DG FUEL TELEMETRY & CARBON TRACKER               */}
      {/* =================================================================== */}
      {activeTab === 'energy' &&
        (!isCurrentEnabled ? (
          renderDisabledBanner('POP Solar/DG Fuel & Energy Telemetry', 'popEnergyFuelEnabled')
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0b1222] px-4 py-3">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <Fuel className="h-4 w-4 text-amber-400" />
                <span>Quick Refuel Amount (Liters @ ৳109/L):</span>
              </div>
              <input
                type="number"
                min={10}
                max={300}
                value={refuelLiters}
                onChange={(e) => setRefuelLiters(Number(e.target.value))}
                className="w-24 rounded-lg border border-slate-700 bg-[#0d1526] px-3 py-1.5 font-mono text-xs text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {popEnergyUnits.map((unit) => {
                const fuelPct = Math.round(
                  (unit.dieselLevelLiters / Math.max(1, unit.dieselTankCapacityLiters)) * 100
                );
                const lowFuel = fuelPct < 25;
                return (
                  <div key={unit.id} className="noc-card flex flex-col justify-between rounded-xl p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-slate-100">{unit.popName}</div>
                          <div className="mt-0.5 font-mono text-xs text-cyan-300">
                            Source: {unit.powerSource} · Grid {unit.gridVoltageV}V
                          </div>
                        </div>
                        {lowFuel && <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />}
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                        <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-3">
                          <div className="text-[11px] text-slate-400">Solar vs Load</div>
                          <div className="mt-1 font-mono font-bold text-emerald-400 tabular-nums">
                            {unit.solarInputKw} kW / {unit.loadKw} kW
                          </div>
                        </div>
                        <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-3">
                          <div className="text-[11px] text-slate-400">Lithium Battery</div>
                          <div
                            className={`mt-1 font-mono font-bold tabular-nums ${
                              unit.batterySocPct < 50 ? 'text-amber-400' : 'text-cyan-300'
                            }`}
                          >
                            {unit.batterySocPct}% ({unit.estBackupHours}h)
                          </div>
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">DG Diesel Tank</span>
                          <span
                            className={`font-mono font-bold tabular-nums ${
                              lowFuel ? 'text-rose-400' : 'text-slate-200'
                            }`}
                          >
                            {unit.dieselLevelLiters}L / {unit.dieselTankCapacityLiters}L ({fuelPct}%)
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full ${lowFuel ? 'bg-rose-500' : 'bg-amber-400'}`}
                            style={{ width: `${fuelPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between font-mono text-[11px] text-slate-400 tabular-nums">
                        <span>Fuel Spend: ৳{unit.monthlyFuelCostBdt.toLocaleString()}</span>
                        <span className="text-emerald-400">-{unit.co2SavedKgMonth} kg CO₂</span>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
                      <button
                        type="button"
                        disabled={busyId === unit.id}
                        onClick={() => void handleEnergyAction(unit.id, 'refuel')}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-amber-500/20 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/30"
                      >
                        <Fuel className="h-3.5 w-3.5" />
                        <span>+{refuelLiters}L Refuel</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === unit.id}
                        onClick={() => void handleEnergyAction(unit.id, 'solar-priority')}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                      >
                        <Sun className="h-3.5 w-3.5" />
                        <span>Solar Priority</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

      {/* =================================================================== */}
      {/* TAB 5: AUTOMATED MIKROTIK CONFIG DRIFT AUDITOR                      */}
      {/* =================================================================== */}
      {activeTab === 'drift' &&
        (!isCurrentEnabled ? (
          renderDisabledBanner('MikroTik Config Drift Auditor', 'configDriftAuditorEnabled')
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0b1222] px-4 py-3">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <ShieldCheck className="h-4 w-4 text-cyan-400" />
                <span>Golden Security & BGP Baseline:</span>
                <span className="font-mono font-bold text-cyan-300">ISP-SEC-2026.4</span>
              </div>
              {canOperateNoc && (
                <button
                  type="button"
                  disabled={busyId === 'fleet-audit'}
                  onClick={() => void handleFleetAudit()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
                >
                  <Activity className="h-3.5 w-3.5" />
                  <span>{busyId === 'fleet-audit' ? 'Auditing Fleet...' : 'Run Fleet-Wide Audit'}</span>
                </button>
              )}
            </div>

            <div className="space-y-4">
              {routerDriftAudits.map((audit) => {
                const pendingDrifts = audit.drifts.filter((d) => !d.remediated);
                return (
                  <div key={audit.id} className="noc-card rounded-xl p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-slate-100">
                            {audit.routerName}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            RouterOS v{audit.rosVersion}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">
                          {audit.popName} · Audited {new Date(audit.lastAuditedAt).toLocaleTimeString()}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div
                            className={`font-mono text-lg font-bold tabular-nums ${
                              audit.complianceScorePct === 100
                                ? 'text-emerald-400'
                                : audit.complianceScorePct >= 80
                                  ? 'text-amber-400'
                                  : 'text-rose-400'
                            }`}
                          >
                            {audit.complianceScorePct}% Compliant
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {pendingDrifts.length} open drift{pendingDrifts.length === 1 ? '' : 's'}
                          </div>
                        </div>

                        {canManageFlags && pendingDrifts.length > 0 && (
                          <button
                            type="button"
                            disabled={busyId === audit.id}
                            onClick={() => void handleRemediateDrift(audit.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
                          >
                            <Wrench className="h-3.5 w-3.5" />
                            <span>
                              {busyId === audit.id ? 'Pushing Baseline...' : 'Auto-Remediate All'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {audit.drifts.length === 0 || pendingDrifts.length === 0 ? (
                      <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>
                          All firewall, SSH, DNS, and BGP RPKI policies match Golden Baseline{' '}
                          {audit.goldenProfileVersion}.
                        </span>
                      </div>
                    ) : (
                      <div className="mt-4 space-y-3">
                        {pendingDrifts.map((d) => (
                          <div
                            key={d.ruleId}
                            className="rounded-lg border border-slate-800 bg-[#080f1d] p-3.5 text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-bold text-slate-200">
                                {d.ruleId} · {d.section}
                              </span>
                              <span
                                className={`font-mono text-[11px] font-bold ${
                                  d.severity === 'Critical' ? 'text-rose-400' : 'text-amber-400'
                                }`}
                              >
                                {d.severity}
                              </span>
                            </div>
                            <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                              <div className="rounded border border-emerald-500/25 bg-emerald-500/5 p-2.5">
                                <div className="text-[10px] font-semibold uppercase text-emerald-400">
                                  Expected Golden Rule
                                </div>
                                <code className="mt-1 block break-all font-mono text-[11px] text-emerald-200">
                                  {d.expectedGolden}
                                </code>
                              </div>
                              <div className="rounded border border-rose-500/25 bg-rose-500/5 p-2.5">
                                <div className="text-[10px] font-semibold uppercase text-rose-400">
                                  Live Router Drift
                                </div>
                                <code className="mt-1 block break-all font-mono text-[11px] text-rose-200">
                                  {d.actualRunning}
                                </code>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}

      {activeTab === 'ipsec-vpn' && (
        <IpsecVpnSuitePanel popStations={popStations} onNotify={onNotify} />
      )}
    </div>
  );
};
