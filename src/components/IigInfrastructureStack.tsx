import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Building2,
  Cable,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Database,
  Layers,
  Lock,
  Network,
  Radio,
  Router,
  Server,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase';
import {
  getEngineerDevicesStorageKey,
  IIG_BANDWIDTH_FLOW_NODES,
  IIG_ENGINEER_DEVICES_UPDATED_EVENT,
  IIG_INFRA_CATEGORIES,
  IIG_INFRA_STORAGE_KEY,
  IIG_INFRA_UPDATED_EVENT,
  loadIigEngineerDevices,
  loadIigInfraDevices,
  normalizePortalScopeId,
  type IigBandwidthFlowNode,
  type IigEngineerDeviceRecord,
  type IigInfraCategoryId,
  type IigInfraDeviceNode,
  type IigInfraNodeStatus,
} from '../utils/iigInfrastructureCatalog';
import { IigEngineerDeviceInventory } from './IigEngineerDeviceInventory';
import { IigIpamManagement } from './IigIpamManagement';

export interface IigInfrastructureStackProps {
  portalId?: string;
  portalLabel?: string;
  engineerName?: string;
  authToken?: string | null;
}

const CATEGORY_ICON: Record<IigInfraCategoryId, React.ComponentType<{ className?: string }>> = {
  'optical-nttn': Radio,
  'core-routing': Router,
  'security-compliance': ShieldCheck,
  'cdn-peering': Database,
};

const NODE_ICON_BY_ID: Record<string, React.ComponentType<{ className?: string }>> = {
  'nttn-dwdm-otn': Layers,
  'nttn-roadm-edfa': Radio,
  'nttn-odf-handover': Cable,
  'core-bgp-routers': Router,
  'core-agg-spine': Network,
  'sec-antiddos-scrub': ShieldCheck,
  'sec-rpki-flowspec': Cpu,
  'sec-cgnat-dpi': Server,
  'cdn-local-clusters': Database,
  'cdn-bdix-peering': Zap,
};

const STATUS_BADGE_STYLE: Record<IigInfraNodeStatus, string> = {
  Operational: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  'Redundant N+1': 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300',
  Standby: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  Maintenance: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
};

const FLOW_ICON_BY_ID: Record<string, React.ComponentType<{ className?: string }>> = {
  'flow-submarine-itc': Cable,
  'flow-dwdm-otn': Radio,
  'flow-border-bgp': Router,
  'flow-antiddos-dpi': ShieldCheck,
  'flow-cdn-core-switch': Database,
  'flow-downstream-isp': Building2,
};

const FLOW_ACCENT_TEXT: Record<IigBandwidthFlowNode['accent'], string> = {
  cyan: 'text-cyan-300',
  amber: 'text-amber-300',
  emerald: 'text-emerald-300',
};

export const IigInfrastructureStack: React.FC<IigInfrastructureStackProps> = ({
  portalId,
  portalLabel,
  engineerName,
  authToken,
}) => {
  const resolvedPortalId = useMemo(() => normalizePortalScopeId(portalId), [portalId]);
  const [firebaseIdentity, setFirebaseIdentity] = useState<string>(() => {
    const user = auth.currentUser;
    if (!user) return '';
    return user.displayName && user.email
      ? `${user.displayName} (${user.email})`
      : user.email || user.displayName || '';
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      const next = user
        ? user.displayName && user.email
          ? `${user.displayName} (${user.email})`
          : user.email || user.displayName || ''
        : '';
      setFirebaseIdentity((prev) => (prev === next ? prev : next));
    });
    return unsubscribe;
  }, []);

  const resolvedEngineerIdentity = useMemo(() => {
    const trimmedName = (engineerName || '').trim();
    if (trimmedName && firebaseIdentity && !firebaseIdentity.includes(trimmedName)) {
      return `${trimmedName} · ${firebaseIdentity}`;
    }
    return trimmedName || firebaseIdentity || 'System Engineer (Portal Session)';
  }, [engineerName, firebaseIdentity]);

  const [devices, setDevices] = useState<IigInfraDeviceNode[]>(() => loadIigInfraDevices());
  const [engineerDevices, setEngineerDevices] = useState<IigEngineerDeviceRecord[]>(() =>
    loadIigEngineerDevices(resolvedPortalId)
  );
  const [activeCategory, setActiveCategory] = useState<IigInfraCategoryId>('optical-nttn');
  const [selectedFlowId, setSelectedFlowId] = useState<string>(IIG_BANDWIDTH_FLOW_NODES[0].id);

  // Sync portal-scoped engineer devices only on portal change or matching cross-tab/modal save event
  useEffect(() => {
    setEngineerDevices(loadIigEngineerDevices(resolvedPortalId));

    const storageKey = getEngineerDevicesStorageKey(resolvedPortalId);
    const handleScopedUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ portalId?: string }>).detail;
      if (!detail?.portalId || detail.portalId === resolvedPortalId) {
        setEngineerDevices(loadIigEngineerDevices(resolvedPortalId));
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (!event.key || event.key === storageKey) {
        setEngineerDevices(loadIigEngineerDevices(resolvedPortalId));
      }
    };
    window.addEventListener(IIG_ENGINEER_DEVICES_UPDATED_EVENT, handleScopedUpdate);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(IIG_ENGINEER_DEVICES_UPDATED_EVENT, handleScopedUpdate);
      window.removeEventListener('storage', handleStorage);
    };
  }, [resolvedPortalId]);

  // Event-only sync when local admin catalog modal updates (no polling, no timers)
  useEffect(() => {
    const syncFromLocalCatalog = () => {
      setDevices(loadIigInfraDevices());
    };
    const handleStorage = (event: StorageEvent) => {
      if (!event.key || event.key === IIG_INFRA_STORAGE_KEY) {
        syncFromLocalCatalog();
      }
    };
    window.addEventListener(IIG_INFRA_UPDATED_EVENT, syncFromLocalCatalog);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(IIG_INFRA_UPDATED_EVENT, syncFromLocalCatalog);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const countsByCategory = useMemo(() => {
    const counts: Record<IigInfraCategoryId, number> = {
      'optical-nttn': 0,
      'core-routing': 0,
      'security-compliance': 0,
      'cdn-peering': 0,
    };
    devices.forEach((node) => {
      counts[node.category] = (counts[node.category] || 0) + 1;
    });
    return counts;
  }, [devices]);

  const activeCategoryMeta = useMemo(
    () => IIG_INFRA_CATEGORIES.find((c) => c.id === activeCategory) || IIG_INFRA_CATEGORIES[0],
    [activeCategory]
  );

  const visibleNodes = useMemo(
    () => devices.filter((node) => node.category === activeCategory),
    [devices, activeCategory]
  );

  const gridColsClass =
    visibleNodes.length <= 2 ? 'grid gap-4 md:grid-cols-2' : 'grid gap-4 md:grid-cols-2 xl:grid-cols-3';

  const selectedFlowIndex = useMemo(() => {
    const idx = IIG_BANDWIDTH_FLOW_NODES.findIndex((n) => n.id === selectedFlowId);
    return idx >= 0 ? idx : 0;
  }, [selectedFlowId]);

  const activeFlowSummaryById = useMemo(() => {
    const active = engineerDevices.filter((d) => d.status === 'Operational');
    const opticalActive = active.filter(
      (d) => d.category === 'Optical Receiving/DWDM'
    ).length;
    const bgpActive = active.filter((d) => d.category === 'Core BGP Router').length;
    const spineActive = active.filter((d) => d.category === '100G/400G Spine Switch').length;
    const securityActive = active.filter(
      (d) =>
        d.category === 'Anti-DDoS Scrubbing' ||
        d.category === 'DPI/Compliance' ||
        d.category === 'CGNAT'
    ).length;
    const cdnPeeringActive = active.filter(
      (d) => d.category === 'CDN Cache' || d.category === 'IXP Peering'
    ).length;
    const cdnAndCoreActive = cdnPeeringActive + spineActive;
    const handoffActive = bgpActive + spineActive + active.filter((d) => d.category === 'IXP Peering').length;

    return {
      'flow-submarine-itc': {
        count: opticalActive,
        label: `${opticalActive} Active Optical Link${opticalActive === 1 ? '' : 's'}`,
      },
      'flow-dwdm-otn': {
        count: opticalActive,
        label: `${opticalActive} Active DWDM Node${opticalActive === 1 ? '' : 's'}`,
      },
      'flow-border-bgp': {
        count: bgpActive,
        label: `${bgpActive} Active BGP Router${bgpActive === 1 ? '' : 's'}`,
      },
      'flow-antiddos-dpi': {
        count: securityActive,
        label: `${securityActive} Active Anti-DDoS Node${securityActive === 1 ? '' : 's'}`,
      },
      'flow-cdn-core-switch': {
        count: cdnAndCoreActive,
        label: `${cdnAndCoreActive} Active Cache & Core`,
      },
      'flow-downstream-isp': {
        count: handoffActive,
        label: `${handoffActive} Active Handoff Node${handoffActive === 1 ? '' : 's'}`,
      },
    } as Record<string, { count: number; label: string }>;
  }, [engineerDevices]);

  const selectedFlowNode = IIG_BANDWIDTH_FLOW_NODES[selectedFlowIndex];
  const selectedFlowActiveMeta =
    activeFlowSummaryById[selectedFlowNode.id] || { count: 0, label: '0 Active Nodes' };
  const SelectedFlowIcon = FLOW_ICON_BY_ID[selectedFlowNode.id] || Network;

  return (
    <div
      id="iig-carrier-hardware"
      className="scroll-mt-24 rounded-2xl border border-slate-800 bg-[#0c111e] p-6 sm:p-8 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-slate-800 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-cyan-300">
            Carrier-Grade Hardware Plane · Optical, Routing, Scrubbing &amp; Cache Stack
          </p>
          <h3 className="text-lg font-bold tracking-tight text-white sm:text-xl text-balance">
            Carrier-Grade IIG &amp; NTTN Infrastructure
          </h3>
          <p className="max-w-3xl text-xs leading-relaxed text-slate-400">
            Dedicated transport, border BGP routing, inline security scrubbing, and localized OTT cache hardware powering international gateway operations.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-slate-300 shrink-0">
          <div>
            <span className="text-slate-500">Domains: </span>
            <span className="font-bold text-white">4</span>
          </div>
          <span className="text-slate-700">|</span>
          <div>
            <span className="text-slate-500">Deployed Nodes: </span>
            <span className="font-bold text-amber-300">{devices.length}</span>
          </div>
        </div>
      </div>

      {/* 4 Categorized Hardware Tabs */}
      <div
        role="tablist"
        aria-label="Carrier-Grade IIG and NTTN Infrastructure Categories"
        className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-[#060a14] p-1.5"
      >
        {IIG_INFRA_CATEGORIES.map((category) => {
          const Icon = CATEGORY_ICON[category.id];
          const isActive = activeCategory === category.id;
          const count = countsByCategory[category.id] || 0;
          return (
            <button
              key={category.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveCategory(category.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-900/70 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{category.label}</span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                  isActive
                    ? 'bg-slate-950/15 text-slate-950'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Category Brief */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>{activeCategoryMeta.description}</span>
        <span className="font-mono text-[11px] text-slate-500">
          Static Carrier Inventory · N+1 Chassis Redundancy
        </span>
      </div>

      {/* Hardware Device Cards */}
      {visibleNodes.length > 0 ? (
        <div role="tabpanel" className={gridColsClass}>
          {visibleNodes.map((node) => {
            const NodeIcon = NODE_ICON_BY_ID[node.id] || CATEGORY_ICON[node.category];
            const statusClass =
              STATUS_BADGE_STYLE[node.status] || STATUS_BADGE_STYLE.Operational;

            return (
              <article
                key={node.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-[#060a14] p-5 transition hover:border-slate-700"
              >
                <div className="space-y-4">
                  {/* Card Top: Icon + Title + Status Badge */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-400/10 text-amber-300">
                        <NodeIcon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold leading-snug text-white">
                          {node.name}
                        </h4>
                        {node.location && (
                          <p className="mt-0.5 text-[11px] text-slate-400 truncate">
                            {node.location}
                          </p>
                        )}
                      </div>
                    </div>

                    <span
                      className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold whitespace-nowrap shrink-0 ${statusClass}`}
                    >
                      {node.status}
                    </span>
                  </div>

                  {/* Vendor/Model & Capacity Grid */}
                  <dl className="grid gap-2.5 rounded-lg border border-slate-800/90 bg-[#0a1020] p-3.5 text-xs">
                    <div className="space-y-0.5">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Vendor / Model
                      </dt>
                      <dd className="font-mono text-xs font-semibold text-cyan-300">
                        {node.vendorModel}
                      </dd>
                    </div>
                    <div className="border-t border-slate-800/80 pt-2 space-y-0.5">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Capacity
                      </dt>
                      <dd className="font-mono text-xs font-bold tabular-nums text-amber-300">
                        {node.capacity}
                      </dd>
                    </div>
                  </dl>

                  {/* Operational Role */}
                  <div className="space-y-1 text-xs">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Infrastructure Role
                    </div>
                    <p className="leading-relaxed text-slate-300">{node.role}</p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800 bg-[#060a14] px-6 py-10 text-center text-xs text-slate-400">
          No hardware nodes configured in this category yet.
        </div>
      )}

      {/* END-TO-END BANDWIDTH & SECURITY FLOW DIAGRAM */}
      <div
        id="iig-bandwidth-security-flow"
        className="scroll-mt-24 border-t border-slate-800 pt-6 space-y-5"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-amber-300">
              Interactive Packet &amp; Clean-Pipe Path · Click Any Node for Specs
            </p>
            <h4 className="text-base font-bold tracking-tight text-white sm:text-lg text-balance">
              End-to-End Bandwidth &amp; Security Flow
            </h4>
          </div>
          <span className="font-mono text-[11px] tabular-nums text-emerald-400 shrink-0">
            6-Hop Inspection · N+1 Path Diversity
          </span>
        </div>

        {/* Responsive 6-Node CSS/SVG Flow Pipeline */}
        <div className="rounded-xl border border-slate-800 bg-[#060a14] p-4 sm:p-5 space-y-4">
          {/* Desktop Horizontal Optical Rail Header (xl+) */}
          <div className="hidden xl:block px-2 pt-1" aria-hidden="true">
            <svg viewBox="0 0 1100 32" className="w-full h-8 overflow-visible">
              <line
                x1="70"
                y1="16"
                x2="1030"
                y2="16"
                stroke="#1e293b"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <line
                x1="70"
                y1="16"
                x2={70 + selectedFlowIndex * 192}
                y2="16"
                stroke="#fbbf24"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {IIG_BANDWIDTH_FLOW_NODES.map((node, i) => {
                const cx = 70 + i * 192;
                const isSelected = i === selectedFlowIndex;
                const isPassed = i < selectedFlowIndex;
                return (
                  <g key={node.id}>
                    <circle
                      cx={cx}
                      cy={16}
                      r={isSelected ? 7 : 5}
                      fill={isSelected ? '#fbbf24' : '#060a14'}
                      stroke={isSelected || isPassed ? '#fbbf24' : '#22d3ee'}
                      strokeWidth="2.2"
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          <div
            role="list"
            aria-label="End-to-End Bandwidth and Security Packet Flow"
            className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] xl:items-stretch"
          >
            {IIG_BANDWIDTH_FLOW_NODES.map((node, idx) => {
              const Icon = FLOW_ICON_BY_ID[node.id] || Network;
              const isSelected = node.id === selectedFlowNode.id;
              const accentClass = FLOW_ACCENT_TEXT[node.accent];

              return (
                <React.Fragment key={node.id}>
                  <button
                    type="button"
                    role="listitem"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedFlowId(node.id)}
                    className={`group flex flex-col justify-between gap-3 rounded-xl border p-3.5 text-left transition cursor-pointer ${
                      isSelected
                        ? 'border-amber-400 bg-[#0d162c] ring-1 ring-amber-400/40'
                        : 'border-slate-800 bg-[#0c111e] hover:border-slate-600 hover:bg-[#10182b]'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono text-[10px] font-bold tabular-nums ${
                            isSelected ? 'text-amber-300' : 'text-slate-400'
                          }`}
                        >
                          HOP {node.step}
                        </span>
                        <div
                          className={`flex h-7 w-7 items-center justify-center rounded-lg border ${
                            isSelected
                              ? 'border-amber-400/50 bg-amber-400/15 text-amber-300'
                              : 'border-slate-800 bg-[#060a14]'
                          }`}
                        >
                          <Icon className={`h-3.5 w-3.5 ${isSelected ? 'text-amber-300' : accentClass}`} />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="text-xs font-bold leading-snug text-white">
                          {node.title}
                        </div>
                        <div className="text-[11px] leading-snug text-slate-400">
                          {node.shortSubtitle}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5 border-t border-slate-800/80 pt-2">
                      <div
                        className={`font-mono text-[10px] font-bold tabular-nums ${
                          (activeFlowSummaryById[node.id]?.count || 0) > 0
                            ? 'text-emerald-400'
                            : 'text-amber-300'
                        }`}
                      >
                        {activeFlowSummaryById[node.id]?.label || '0 Active Nodes'}
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                        <span className={isSelected ? 'font-bold text-amber-300' : 'text-cyan-300'}>
                          {isSelected ? 'Inspecting' : 'View Specs'}
                        </span>
                        <span className="text-slate-500">N+1</span>
                      </div>
                    </div>
                  </button>

                  {idx < IIG_BANDWIDTH_FLOW_NODES.length - 1 && (
                    <>
                      {/* Desktop Horizontal Directional SVG Arrow */}
                      <div
                        className="hidden xl:flex items-center justify-center px-0.5"
                        aria-hidden="true"
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                          <path
                            d="M4 12H19M19 12L14 7M19 12L14 17"
                            stroke={idx < selectedFlowIndex ? '#fbbf24' : '#22d3ee'}
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>

                      {/* Mobile Vertical Directional SVG Arrow (< sm) */}
                      <div
                        className="flex sm:hidden items-center justify-center py-0.5"
                        aria-hidden="true"
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                          <path
                            d="M12 4V19M12 19L7 14M12 19L17 14"
                            stroke={idx < selectedFlowIndex ? '#fbbf24' : '#22d3ee'}
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                    </>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Highlighted Node Detail Card */}
          <div
            aria-live="polite"
            className="rounded-xl border border-amber-400/35 bg-[#0a1122] p-5 space-y-4"
          >
            <div className="flex flex-col gap-3 border-b border-slate-800/90 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-400/15 text-amber-300">
                  <SelectedFlowIcon className="h-5 w-5" />
                </div>
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      Stage {selectedFlowNode.step} of 06
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono text-[11px] font-bold text-emerald-400 tabular-nums">
                      {selectedFlowActiveMeta.label}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono text-[11px] text-cyan-300">
                      {selectedFlowNode.hardwareHint}
                    </span>
                  </div>
                  <h5 className="text-base font-bold text-white">{selectedFlowNode.title}</h5>
                </div>
              </div>

              {/* Quick Hop Stepper */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={selectedFlowIndex === 0}
                  onClick={() =>
                    setSelectedFlowId(
                      IIG_BANDWIDTH_FLOW_NODES[Math.max(0, selectedFlowIndex - 1)].id
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#060a14] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-amber-400 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev Hop</span>
                </button>
                <button
                  type="button"
                  disabled={selectedFlowIndex === IIG_BANDWIDTH_FLOW_NODES.length - 1}
                  onClick={() =>
                    setSelectedFlowId(
                      IIG_BANDWIDTH_FLOW_NODES[
                        Math.min(IIG_BANDWIDTH_FLOW_NODES.length - 1, selectedFlowIndex + 1)
                      ].id
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#060a14] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-amber-400 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Next Hop</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              {/* Spec 1: Throughput */}
              <div className="rounded-lg border border-slate-800 bg-[#060a14] p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <Activity className="h-3.5 w-3.5 text-amber-300" />
                  <span>Throughput</span>
                </div>
                <div className="font-mono text-xs font-bold tabular-nums text-amber-300">
                  {selectedFlowNode.throughput}
                </div>
              </div>

              {/* Spec 2: Redundancy N+1 */}
              <div className="rounded-lg border border-slate-800 bg-[#060a14] p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <Layers className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Redundancy (N+1)</span>
                </div>
                <div className="font-mono text-xs font-semibold text-cyan-300">
                  {selectedFlowNode.redundancy}
                </div>
              </div>

              {/* Spec 3: Primary Security Role */}
              <div className="rounded-lg border border-slate-800 bg-[#060a14] p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <Lock className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Primary Security Role</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-200">
                  {selectedFlowNode.securityRole}
                </p>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
              <span>{selectedFlowNode.telemetryNote}</span>
              <span className="font-mono text-emerald-400">Clean-Pipe SLA Verified</span>
            </div>
          </div>
        </div>
      </div>

      {/* SYSTEM ENGINEER DEVICE PROVISIONING & INVENTORY */}
      <IigEngineerDeviceInventory
        portalId={resolvedPortalId}
        portalLabel={portalLabel}
        engineerIdentity={resolvedEngineerIdentity}
        authToken={authToken}
        devices={engineerDevices}
        onDevicesChange={setEngineerDevices}
      />

      {/* IPv4 / IPv6 IP POOL & IPAM MANAGEMENT */}
      <IigIpamManagement
        portalId={resolvedPortalId}
        portalLabel={portalLabel}
        engineerIdentity={resolvedEngineerIdentity}
        authToken={authToken}
      />
    </div>
  );
};

