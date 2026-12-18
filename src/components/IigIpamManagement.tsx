import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Globe,
  Link2,
  Network,
  Plus,
  Radio,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  buildIpamAndAsnCsv,
  deriveIpamBlockAvailability,
  getAsnStorageKey,
  getIpamStorageKey,
  IIG_ASN_ROLES,
  IIG_ASN_SESSION_STATUSES,
  IIG_ASN_UPDATED_EVENT,
  IIG_IPAM_ALLOCATION_TYPES,
  IIG_IPAM_BGP_STATUSES,
  IIG_IPAM_RIR_SOURCES,
  IIG_IPAM_RPKI_STATUSES,
  IIG_IPAM_STATUS_FILTERS,
  IIG_IPAM_UPDATED_EVENT,
  loadIigAsnPeers,
  loadIigEngineerDevices,
  loadIigIpamPools,
  matchesIpamStatusFilter,
  normalizeAsnCode,
  normalizePortalScopeId,
  resetIigAsnPeers,
  resetIigIpamPools,
  saveIigAsnPeers,
  saveIigIpamPools,
  type IigAsnPeerRecord,
  type IigAsnRole,
  type IigAsnSessionStatus,
  type IigIpamAllocationType,
  type IigIpamBgpStatus,
  type IigIpamPoolRecord,
  type IigIpamRirSource,
  type IigIpamRpkiStatus,
  type IigIpamStatusFilter,
  type IigIpVersion,
} from '../utils/iigInfrastructureCatalog';
import { iigInfraApi } from '../api/client';
import { auth } from '../firebase';
import { upsertCloudIigInfraPortal } from '../utils/firestoreCloudStore';

export interface IigIpamManagementProps {
  portalId?: string;
  portalLabel?: string;
  engineerIdentity?: string;
  authToken?: string | null;
}

type IpamSubTab = 'pools' | 'asn';
type IpVersionFilter = 'All' | IigIpVersion;
type AsnRoleFilter = 'All' | IigAsnRole;
type AsnStatusFilter = 'All' | IigAsnSessionStatus;

const RPKI_BADGE_CLASS: Record<IigIpamRpkiStatus, string> = {
  Valid: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  'Not Found / Pending': 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  Invalid: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
};

const BGP_STATUS_TEXT_CLASS: Record<IigIpamBgpStatus, string> = {
  'Announced Globally': 'text-emerald-300',
  'Local / BDIX Only': 'text-cyan-300',
  'Not Announced': 'text-slate-400',
};

const ASN_SESSION_BADGE_CLASS: Record<IigAsnSessionStatus, string> = {
  Active: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  Provisioning: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  Suspended: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
};

interface IpamFormState {
  ipVersion: IigIpVersion;
  cidr: string;
  rirSource: IigIpamRirSource;
  allocationType: IigIpamAllocationType;
  assignedTo: string;
  originAsn: string;
  rpkiStatus: IigIpamRpkiStatus;
  bgpStatus: IigIpamBgpStatus;
  utilizationPercent: string;
  engineerNotes: string;
}

const EMPTY_IPAM_FORM: IpamFormState = {
  ipVersion: 'IPv4',
  cidr: '',
  rirSource: 'APNIC',
  allocationType: 'Downstream ISP Assignment',
  assignedTo: '',
  originAsn: 'AS138901',
  rpkiStatus: 'Valid',
  bgpStatus: 'Announced Globally',
  utilizationPercent: '0',
  engineerNotes: '',
};

interface AsnFormState {
  asnNumber: string;
  organizationName: string;
  asnRole: IigAsnRole;
  rirAndCountry: string;
  irrAsSetMacro: string;
  maxPrefixV4: string;
  maxPrefixV6: string;
  routingPolicyNote: string;
  nocEmail: string;
  sessionStatus: IigAsnSessionStatus;
}

const EMPTY_ASN_FORM: AsnFormState = {
  asnNumber: '',
  organizationName: '',
  asnRole: 'Downstream Customer ASN',
  rirAndCountry: 'APNIC - BD',
  irrAsSetMacro: '',
  maxPrefixV4: '250',
  maxPrefixV6: '64',
  routingPolicyNote: '',
  nocEmail: '',
  sessionStatus: 'Active',
};

function getNextBgpStatus(current: IigIpamBgpStatus): IigIpamBgpStatus {
  if (current === 'Announced Globally') return 'Local / BDIX Only';
  if (current === 'Local / BDIX Only') return 'Not Announced';
  return 'Announced Globally';
}

function getNextAsnSessionStatus(current: IigAsnSessionStatus): IigAsnSessionStatus {
  if (current === 'Active') return 'Provisioning';
  if (current === 'Provisioning') return 'Suspended';
  return 'Active';
}

function getUtilizationBarColor(percent: number): string {
  if (percent >= 90) return 'bg-rose-400';
  if (percent >= 70) return 'bg-amber-400';
  return 'bg-emerald-400';
}

function formatAuditTimestamp(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso || 'Just now';
  return dt.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const IigIpamManagement: React.FC<IigIpamManagementProps> = ({
  portalId,
  portalLabel,
  engineerIdentity,
  authToken,
}) => {
  const resolvedPortalId = useMemo(() => normalizePortalScopeId(portalId), [portalId]);
  const resolvedPortalLabel = (portalLabel || '').trim() || 'Primary IIG / NTTN Portal';
  const resolvedEngineer =
    (engineerIdentity || '').trim() || 'System Engineer (Portal Session)';

  const [activeSubTab, setActiveSubTab] = useState<IpamSubTab>('pools');
  const [serverSyncState, setServerSyncState] = useState<'local' | 'syncing' | 'synced'>('local');

  const [pools, setPools] = useState<IigIpamPoolRecord[]>(() =>
    loadIigIpamPools(resolvedPortalId)
  );
  const [asnPeers, setAsnPeers] = useState<IigAsnPeerRecord[]>(() =>
    loadIigAsnPeers(resolvedPortalId)
  );

  // One-time hydration from shared server store when authenticated (no polling)
  useEffect(() => {
    if (!authToken) {
      setServerSyncState('local');
      return;
    }
    let cancelled = false;
    setServerSyncState('syncing');
    iigInfraApi
      .getPortalSnapshot(authToken, resolvedPortalId)
      .then((res) => {
        if (cancelled) return;
        const remotePools = res.snapshot?.ipamPools;
        const remoteAsns = res.snapshot?.asnPeers;
        const hasRemote =
          (Array.isArray(remotePools) && remotePools.length > 0) ||
          (Array.isArray(remoteAsns) && remoteAsns.length > 0);
        if (hasRemote) {
          if (Array.isArray(remotePools) && remotePools.length > 0) {
            setPools(saveIigIpamPools(remotePools, resolvedPortalId));
          }
          if (Array.isArray(remoteAsns) && remoteAsns.length > 0) {
            setAsnPeers(saveIigAsnPeers(remoteAsns, resolvedPortalId));
          }
          setServerSyncState('synced');
        } else {
          iigInfraApi
            .savePortalSnapshot(authToken, resolvedPortalId, {
              ipamPools: loadIigIpamPools(resolvedPortalId),
              asnPeers: loadIigAsnPeers(resolvedPortalId),
              updatedBy: resolvedEngineer,
            })
            .then(() => {
              if (!cancelled) setServerSyncState('synced');
            })
            .catch(() => {
              if (!cancelled) setServerSyncState('local');
            });
        }
      })
      .catch(() => {
        if (!cancelled) setServerSyncState('local');
      });
    return () => {
      cancelled = true;
    };
  }, [authToken, resolvedPortalId]);

  // Event-driven portal-scoped sync (no auto-polling / no intervals)
  useEffect(() => {
    setPools(loadIigIpamPools(resolvedPortalId));
    setAsnPeers(loadIigAsnPeers(resolvedPortalId));

    const ipamKey = getIpamStorageKey(resolvedPortalId);
    const asnKey = getAsnStorageKey(resolvedPortalId);

    const handleScopedPoolUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ portalId?: string }>).detail;
      if (!detail?.portalId || detail.portalId === resolvedPortalId) {
        setPools(loadIigIpamPools(resolvedPortalId));
      }
    };
    const handleScopedAsnUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ portalId?: string }>).detail;
      if (!detail?.portalId || detail.portalId === resolvedPortalId) {
        setAsnPeers(loadIigAsnPeers(resolvedPortalId));
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (!event.key || event.key === ipamKey) {
        setPools(loadIigIpamPools(resolvedPortalId));
      }
      if (!event.key || event.key === asnKey) {
        setAsnPeers(loadIigAsnPeers(resolvedPortalId));
      }
    };

    window.addEventListener(IIG_IPAM_UPDATED_EVENT, handleScopedPoolUpdate);
    window.addEventListener(IIG_ASN_UPDATED_EVENT, handleScopedAsnUpdate);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(IIG_IPAM_UPDATED_EVENT, handleScopedPoolUpdate);
      window.removeEventListener(IIG_ASN_UPDATED_EVENT, handleScopedAsnUpdate);
      window.removeEventListener('storage', handleStorage);
    };
  }, [resolvedPortalId]);

  // IP Pool filters & modals
  const [searchQuery, setSearchQuery] = useState('');
  const [versionFilter, setVersionFilter] = useState<IpVersionFilter>('All');
  const [statusFilter, setStatusFilter] = useState<IigIpamStatusFilter>('All Statuses');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPoolId, setEditingPoolId] = useState<string | null>(null);
  const [formState, setFormState] = useState<IpamFormState>(EMPTY_IPAM_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDeletePool, setPendingDeletePool] = useState<IigIpamPoolRecord | null>(null);

  // ASN Registry filters & modals
  const [asnSearch, setAsnSearch] = useState('');
  const [asnRoleFilter, setAsnRoleFilter] = useState<AsnRoleFilter>('All');
  const [asnStatusFilter, setAsnStatusFilter] = useState<AsnStatusFilter>('All');
  const [asnModalOpen, setAsnModalOpen] = useState(false);
  const [editingAsnId, setEditingAsnId] = useState<string | null>(null);
  const [asnFormState, setAsnFormState] = useState<AsnFormState>(EMPTY_ASN_FORM);
  const [asnFormError, setAsnFormError] = useState<string | null>(null);
  const [pendingDeleteAsn, setPendingDeleteAsn] = useState<IigAsnPeerRecord | null>(null);

  const persistIpamToServerAndCloud = (
    nextPools: IigIpamPoolRecord[],
    nextAsns: IigAsnPeerRecord[]
  ) => {
    if (authToken) {
      setServerSyncState('syncing');
      iigInfraApi
        .savePortalSnapshot(authToken, resolvedPortalId, {
          ipamPools: nextPools,
          asnPeers: nextAsns,
          updatedBy: resolvedEngineer,
        })
        .then(() => setServerSyncState('synced'))
        .catch(() => setServerSyncState('local'));
    }
    if (auth.currentUser) {
      void upsertCloudIigInfraPortal({
        portalId: resolvedPortalId,
        devices: loadIigEngineerDevices(resolvedPortalId),
        ipamPools: nextPools,
        asnPeers: nextAsns,
        updatedBy: resolvedEngineer,
      }).catch(() => {});
    }
  };

  const commitPools = (nextList: IigIpamPoolRecord[]) => {
    const saved = saveIigIpamPools(nextList, resolvedPortalId);
    setPools(saved);
    persistIpamToServerAndCloud(saved, asnPeers);
  };

  const commitAsnPeers = (nextList: IigAsnPeerRecord[]) => {
    const saved = saveIigAsnPeers(nextList, resolvedPortalId);
    setAsnPeers(saved);
    persistIpamToServerAndCloud(pools, saved);
  };

  // Cross-reference: Linked IPv4 & IPv6 prefix counts per Origin ASN
  const linkedPrefixCountsByAsn = useMemo(() => {
    const counts = new Map<string, { v4: number; v6: number; total: number }>();
    pools.forEach((pool) => {
      const normalized = normalizeAsnCode(pool.originAsn);
      if (!normalized) return;
      const entry = counts.get(normalized) || { v4: 0, v6: 0, total: 0 };
      if (pool.ipVersion === 'IPv4') entry.v4 += 1;
      else entry.v6 += 1;
      entry.total += 1;
      counts.set(normalized, entry);
    });
    return counts;
  }, [pools]);

  // Summary KPI Strip Metrics
  const kpis = useMemo(() => {
    let ipv4Count = 0;
    let ipv6Count = 0;
    let allocatedCount = 0;
    let availableCount = 0;
    let rpkiValidCount = 0;

    pools.forEach((pool) => {
      if (pool.ipVersion === 'IPv4') ipv4Count += 1;
      else ipv6Count += 1;

      const avail = deriveIpamBlockAvailability(pool);
      if (avail === 'Allocated') allocatedCount += 1;
      else availableCount += 1;

      if (pool.rpkiStatus === 'Valid') rpkiValidCount += 1;
    });

    const activeAsnCount = asnPeers.filter((a) => a.sessionStatus === 'Active').length;

    return {
      total: pools.length,
      ipv4Count,
      ipv6Count,
      allocatedCount,
      availableCount,
      rpkiValidCount,
      totalAsns: asnPeers.length,
      activeAsnCount,
    };
  }, [pools, asnPeers]);

  const filteredPools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pools.filter((pool) => {
      if (versionFilter !== 'All' && pool.ipVersion !== versionFilter) return false;
      if (!matchesIpamStatusFilter(pool, statusFilter)) return false;
      if (!q) return true;
      return (
        pool.cidr.toLowerCase().includes(q) ||
        pool.assignedTo.toLowerCase().includes(q) ||
        pool.originAsn.toLowerCase().includes(q) ||
        pool.allocationType.toLowerCase().includes(q) ||
        pool.rirSource.toLowerCase().includes(q) ||
        pool.engineerNotes.toLowerCase().includes(q) ||
        pool.updatedBy.toLowerCase().includes(q)
      );
    });
  }, [pools, versionFilter, statusFilter, searchQuery]);

  const filteredAsns = useMemo(() => {
    const q = asnSearch.trim().toLowerCase();
    return asnPeers.filter((peer) => {
      if (asnRoleFilter !== 'All' && peer.asnRole !== asnRoleFilter) return false;
      if (asnStatusFilter !== 'All' && peer.sessionStatus !== asnStatusFilter) return false;
      if (!q) return true;
      return (
        peer.asnNumber.toLowerCase().includes(q) ||
        peer.organizationName.toLowerCase().includes(q) ||
        peer.asnRole.toLowerCase().includes(q) ||
        peer.rirAndCountry.toLowerCase().includes(q) ||
        peer.irrAsSetMacro.toLowerCase().includes(q) ||
        peer.routingPolicyNote.toLowerCase().includes(q) ||
        peer.nocEmail.toLowerCase().includes(q) ||
        peer.updatedBy.toLowerCase().includes(q)
      );
    });
  }, [asnPeers, asnRoleFilter, asnStatusFilter, asnSearch]);

  // Pool Form Handlers
  const openAddPoolModal = () => {
    setEditingPoolId(null);
    setFormState(EMPTY_IPAM_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditPoolModal = (pool: IigIpamPoolRecord) => {
    setEditingPoolId(pool.id);
    setFormState({
      ipVersion: pool.ipVersion,
      cidr: pool.cidr,
      rirSource: pool.rirSource,
      allocationType: pool.allocationType,
      assignedTo: pool.assignedTo,
      originAsn: pool.originAsn,
      rpkiStatus: pool.rpkiStatus,
      bgpStatus: pool.bgpStatus,
      utilizationPercent: String(pool.utilizationPercent),
      engineerNotes: pool.engineerNotes,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSavePool = (e: React.FormEvent) => {
    e.preventDefault();
    const cidr = formState.cidr.trim();
    const assignedTo = formState.assignedTo.trim();
    const originAsn = normalizeAsnCode(formState.originAsn) || 'AS138901';
    const numericUtil = Number(formState.utilizationPercent);

    if (!cidr) {
      setFormError('Prefix / CIDR Block is required (e.g., 103.248.16.0/22 or 2400:cb80::/32).');
      return;
    }

    if (formState.ipVersion === 'IPv4' && !/^\d{1,3}(\.\d{1,3}){3}\/\d{1,2}$/.test(cidr)) {
      setFormError('Enter a valid IPv4 CIDR block (e.g., 103.248.12.0/22).');
      return;
    }

    if (formState.ipVersion === 'IPv6' && (!cidr.includes(':') || !cidr.includes('/'))) {
      setFormError('Enter a valid IPv6 CIDR block (e.g., 2400:cb80::/32).');
      return;
    }

    if (Number.isNaN(numericUtil) || numericUtil < 0 || numericUtil > 100) {
      setFormError('Utilization % must be a number between 0 and 100.');
      return;
    }

    const nextRecord: IigIpamPoolRecord = {
      id: editingPoolId || `ipam-${Date.now()}`,
      portalId: resolvedPortalId,
      ipVersion: formState.ipVersion,
      cidr,
      rirSource: formState.rirSource,
      allocationType: formState.allocationType,
      assignedTo: assignedTo || 'Unassigned / Available Pool',
      originAsn,
      rpkiStatus: formState.rpkiStatus,
      bgpStatus: formState.bgpStatus,
      utilizationPercent: Math.round(numericUtil),
      engineerNotes: formState.engineerNotes.trim(),
      updatedBy: resolvedEngineer,
      updatedAt: new Date().toISOString(),
    };

    const nextList = editingPoolId
      ? pools.map((p) => (p.id === editingPoolId ? nextRecord : p))
      : [nextRecord, ...pools];

    commitPools(nextList);
    setModalOpen(false);
    setFormError(null);
  };

  const handleToggleBgpStatus = (poolId: string) => {
    const nextList = pools.map((p) =>
      p.id === poolId
        ? {
            ...p,
            bgpStatus: getNextBgpStatus(p.bgpStatus),
            updatedBy: resolvedEngineer,
            updatedAt: new Date().toISOString(),
          }
        : p
    );
    commitPools(nextList);
  };

  const handleConfirmDeletePool = () => {
    if (!pendingDeletePool) return;
    const nextList = pools.filter((p) => p.id !== pendingDeletePool.id);
    commitPools(nextList);
    setPendingDeletePool(null);
  };

  const handleRestoreDefaultPools = () => {
    const defaults = resetIigIpamPools(resolvedPortalId);
    setPools(defaults);
    persistIpamToServerAndCloud(defaults, asnPeers);
    setSearchQuery('');
    setVersionFilter('All');
    setStatusFilter('All Statuses');
  };

  // ASN Form Handlers
  const openAddAsnModal = () => {
    setEditingAsnId(null);
    setAsnFormState(EMPTY_ASN_FORM);
    setAsnFormError(null);
    setAsnModalOpen(true);
  };

  const openEditAsnModal = (peer: IigAsnPeerRecord) => {
    setEditingAsnId(peer.id);
    setAsnFormState({
      asnNumber: peer.asnNumber,
      organizationName: peer.organizationName,
      asnRole: peer.asnRole,
      rirAndCountry: peer.rirAndCountry,
      irrAsSetMacro: peer.irrAsSetMacro,
      maxPrefixV4: String(peer.maxPrefixV4),
      maxPrefixV6: String(peer.maxPrefixV6),
      routingPolicyNote: peer.routingPolicyNote,
      nocEmail: peer.nocEmail,
      sessionStatus: peer.sessionStatus,
    });
    setAsnFormError(null);
    setAsnModalOpen(true);
  };

  const handleSaveAsn = (e: React.FormEvent) => {
    e.preventDefault();
    const asnNumber = normalizeAsnCode(asnFormState.asnNumber);
    const organizationName = asnFormState.organizationName.trim();
    const maxV4 = Number(asnFormState.maxPrefixV4);
    const maxV6 = Number(asnFormState.maxPrefixV6);

    if (!asnNumber || !/^AS\d+$/.test(asnNumber)) {
      setAsnFormError('Enter a valid ASN Number (e.g., AS138901 or 2914).');
      return;
    }

    if (!organizationName) {
      setAsnFormError('Organization / ISP Name is required.');
      return;
    }

    if (Number.isNaN(maxV4) || maxV4 < 0 || Number.isNaN(maxV6) || maxV6 < 0) {
      setAsnFormError('IPv4 and IPv6 Max-Prefix limits must be non-negative numbers.');
      return;
    }

    const nextRecord: IigAsnPeerRecord = {
      id: editingAsnId || `asn-${Date.now()}`,
      portalId: resolvedPortalId,
      asnNumber,
      organizationName,
      asnRole: asnFormState.asnRole,
      rirAndCountry: asnFormState.rirAndCountry.trim() || 'APNIC - BD',
      irrAsSetMacro: asnFormState.irrAsSetMacro.trim().toUpperCase(),
      maxPrefixV4: Math.round(maxV4),
      maxPrefixV6: Math.round(maxV6),
      routingPolicyNote: asnFormState.routingPolicyNote.trim(),
      nocEmail: asnFormState.nocEmail.trim(),
      sessionStatus: asnFormState.sessionStatus,
      updatedBy: resolvedEngineer,
      updatedAt: new Date().toISOString(),
    };

    const nextList = editingAsnId
      ? asnPeers.map((a) => (a.id === editingAsnId ? nextRecord : a))
      : [nextRecord, ...asnPeers];

    commitAsnPeers(nextList);
    setAsnModalOpen(false);
    setAsnFormError(null);
  };

  const handleToggleAsnSession = (asnId: string) => {
    const nextList = asnPeers.map((a) =>
      a.id === asnId
        ? {
            ...a,
            sessionStatus: getNextAsnSessionStatus(a.sessionStatus),
            updatedBy: resolvedEngineer,
            updatedAt: new Date().toISOString(),
          }
        : a
    );
    commitAsnPeers(nextList);
  };

  const handleConfirmDeleteAsn = () => {
    if (!pendingDeleteAsn) return;
    const nextList = asnPeers.filter((a) => a.id !== pendingDeleteAsn.id);
    commitAsnPeers(nextList);
    setPendingDeleteAsn(null);
  };

  const handleRestoreDefaultAsns = () => {
    const defaults = resetIigAsnPeers(resolvedPortalId);
    setAsnPeers(defaults);
    persistIpamToServerAndCloud(pools, defaults);
    setAsnSearch('');
    setAsnRoleFilter('All');
    setAsnStatusFilter('All');
  };

  const handleInspectLinkedPrefixes = (asnNumber: string) => {
    setActiveSubTab('pools');
    setVersionFilter('All');
    setStatusFilter('All Statuses');
    setSearchQuery(asnNumber);
  };

  const handleExportIpamAndAsnCsv = () => {
    const csvContent = buildIpamAndAsnCsv(
      pools,
      asnPeers,
      resolvedPortalId,
      resolvedPortalLabel
    );
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `ipam-asn-registry-${resolvedPortalId}-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      id="iig-ipam-management"
      className="scroll-mt-24 border-t border-slate-800 pt-6 space-y-5"
    >
      {/* Header & Export / Add Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-cyan-300">
              Carrier Addressing, RPKI ROA &amp; BGP Peer Registry
            </span>
            <span className="text-slate-600">·</span>
            <span className="font-mono text-[11px] text-amber-300">
              Portal Scope: {resolvedPortalLabel} ({resolvedPortalId})
            </span>
          </div>
          <h4 className="text-base font-bold tracking-tight text-white sm:text-lg text-balance">
            IPv4 / IPv6 IP Pool, IPAM &amp; ASN Registry
          </h4>
          <p className="max-w-3xl text-xs leading-relaxed text-slate-400">
            Manage APNIC &amp; upstream CIDR allocations alongside Autonomous System numbers, IRR macros, and per-session BGP max-prefix policies isolated per tenant portal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {authToken && (
            <button
              type="button"
              onClick={() => persistIpamToServerAndCloud(pools, asnPeers)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[11px] font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                serverSyncState === 'synced'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-slate-700 bg-[#060a14] text-slate-300 hover:border-cyan-500/40'
              }`}
            >
              <RotateCcw className={`h-3 w-3 ${serverSyncState === 'syncing' ? 'animate-spin' : ''}`} />
              <span>
                {serverSyncState === 'synced'
                  ? 'Server Synced'
                  : serverSyncState === 'syncing'
                    ? 'Syncing...'
                    : 'Sync Server'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportIpamAndAsnCsv}
            disabled={pools.length === 0 && asnPeers.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export IPAM &amp; ASN (CSV)</span>
          </button>

          {activeSubTab === 'pools' ? (
            <button
              type="button"
              onClick={openAddPoolModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>+ Add IP Pool / Prefix</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={openAddAsnModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>+ Add ASN Record</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#060a14] p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-400">Total IPv4 Prefixes</div>
          <div className="font-mono text-xl font-bold tabular-nums text-white">
            {kpis.ipv4Count}
          </div>
          <div className="text-[11px] text-cyan-300">PA / PI &amp; P2P Blocks</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#060a14] p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-400">Total IPv6 Prefixes</div>
          <div className="font-mono text-xl font-bold tabular-nums text-amber-300">
            {kpis.ipv6Count}
          </div>
          <div className="text-[11px] text-slate-400">Dual-Stack Ready Supernets</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#060a14] p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-400">
            Allocated vs. Available Blocks
          </div>
          <div className="font-mono text-xl font-bold tabular-nums text-white">
            <span className="text-cyan-300">{kpis.allocatedCount}</span>
            <span className="mx-1.5 text-slate-600">/</span>
            <span className="text-emerald-400">{kpis.availableCount}</span>
          </div>
          <div className="text-[11px] text-slate-400">
            {kpis.allocatedCount} Allocated · {kpis.availableCount} Available / Reserve
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#060a14] p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-400">
            RPKI Valid &amp; Active ASNs
          </div>
          <div className="font-mono text-xl font-bold tabular-nums text-emerald-400">
            {kpis.rpkiValidCount}/{kpis.total} ROA · {kpis.activeAsnCount} ASN
          </div>
          <div className="text-[11px] text-slate-400">
            {kpis.totalAsns} BGP Peer Records Registered
          </div>
        </div>
      </div>

      {/* Paired Sub-Tab Switcher: IP Pools vs ASN & BGP Peer Registry */}
      <div
        role="tablist"
        aria-label="IPAM and ASN Registry Sub-Tabs"
        className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-[#060a14] p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'pools'}
          onClick={() => setActiveSubTab('pools')}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubTab === 'pools'
              ? 'bg-amber-400 text-slate-950'
              : 'text-slate-300 hover:bg-slate-900/70 hover:text-white'
          }`}
        >
          <Globe className="h-3.5 w-3.5 shrink-0" />
          <span>IP Pools / IPv4 &amp; IPv6 Prefixes</span>
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
              activeSubTab === 'pools'
                ? 'bg-slate-950/15 text-slate-950'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            {pools.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'asn'}
          onClick={() => setActiveSubTab('asn')}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubTab === 'asn'
              ? 'bg-amber-400 text-slate-950'
              : 'text-slate-300 hover:bg-slate-900/70 hover:text-white'
          }`}
        >
          <Network className="h-3.5 w-3.5 shrink-0" />
          <span>ASN &amp; BGP Peer Registry</span>
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
              activeSubTab === 'asn'
                ? 'bg-slate-950/15 text-slate-950'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            {asnPeers.length}
          </span>
        </button>
      </div>

      {/* ─── SUB-TAB 1: IPv4 / IPv6 IP POOL TABLE ─── */}
      {activeSubTab === 'pools' && (
        <div role="tabpanel" className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-[#060a14] p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by CIDR, Assigned Client/ISP, Origin ASN, PoP, or VLAN..."
                  aria-label="Search IPv4 and IPv6 IPAM pools"
                  className="w-full rounded-lg border border-slate-700 bg-[#0c111e] pl-9 pr-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-400">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                  <span>
                    Engineer: <strong className="text-white">{resolvedEngineer}</strong>
                  </span>
                </span>
                <span className="text-slate-700">|</span>
                <span>
                  Showing{' '}
                  <strong className="text-white tabular-nums">{filteredPools.length}</strong> of{' '}
                  <strong className="text-amber-300 tabular-nums">{pools.length}</strong> prefixes
                </span>
                {pools.length === 0 && (
                  <button
                    type="button"
                    onClick={handleRestoreDefaultPools}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0c111e] px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:border-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Restore Samples</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-t border-slate-800/80 pt-3">
              <div
                role="tablist"
                aria-label="Filter IP pools by protocol version"
                className="flex flex-wrap items-center gap-1.5"
              >
                {(['All', 'IPv4', 'IPv6'] as const).map((ver) => {
                  const active = versionFilter === ver;
                  return (
                    <button
                      key={ver}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setVersionFilter(ver)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-amber-400 text-slate-950'
                          : 'border-slate-800 bg-[#0c111e] text-slate-300 hover:border-slate-600 hover:text-white'
                      }`}
                    >
                      {ver}
                    </button>
                  );
                })}
              </div>

              <div
                role="tablist"
                aria-label="Filter IP pools by allocation and announcement status"
                className="flex flex-wrap items-center gap-1.5"
              >
                {IIG_IPAM_STATUS_FILTERS.map((st) => {
                  const active = statusFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setStatusFilter(st)}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-[#0c111e] text-slate-400 hover:border-slate-600 hover:text-white'
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {filteredPools.length > 0 ? (
            <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#060a14]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0a1020] text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="px-4 py-3">Prefix / CIDR</th>
                      <th className="px-4 py-3">Allocation Type</th>
                      <th className="px-4 py-3">Assigned Entity &amp; Notes</th>
                      <th className="px-4 py-3">Origin ASN</th>
                      <th className="px-4 py-3">Utilization</th>
                      <th className="px-4 py-3">RPKI / ROA</th>
                      <th className="px-4 py-3">BGP Status</th>
                      <th className="px-4 py-3">Audit Trail</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {filteredPools.map((pool) => {
                      const availability = deriveIpamBlockAvailability(pool);
                      return (
                        <tr key={pool.id} className="transition hover:bg-[#0b1222]">
                          <td className="px-4 py-3.5 align-top">
                            <div className="font-mono text-sm font-bold text-white whitespace-nowrap">
                              {pool.cidr}
                            </div>
                            <div className="mt-0.5 text-[11px] font-mono text-cyan-300">
                              {pool.ipVersion} · {pool.rirSource} · {availability}
                            </div>
                          </td>

                          <td className="px-4 py-3.5 align-top text-slate-200 font-medium whitespace-nowrap">
                            {pool.allocationType}
                          </td>

                          <td className="px-4 py-3.5 align-top max-w-xs">
                            <div className="font-medium text-white leading-snug">
                              {pool.assignedTo}
                            </div>
                            {pool.engineerNotes && (
                              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                                {pool.engineerNotes}
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-3.5 align-top font-mono font-bold text-amber-300 whitespace-nowrap">
                            {pool.originAsn}
                          </td>

                          <td className="px-4 py-3.5 align-top">
                            <div className="flex items-center gap-2.5">
                              <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-800 shrink-0">
                                <div
                                  className={`h-full rounded-full transition-all ${getUtilizationBarColor(
                                    pool.utilizationPercent
                                  )}`}
                                  style={{ width: `${pool.utilizationPercent}%` }}
                                />
                              </div>
                              <span className="font-mono text-xs font-bold tabular-nums text-white w-9 text-right">
                                {pool.utilizationPercent}%
                              </span>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 align-top">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold whitespace-nowrap ${
                                RPKI_BADGE_CLASS[pool.rpkiStatus]
                              }`}
                            >
                              {pool.rpkiStatus === 'Valid' ? (
                                <ShieldCheck className="h-3 w-3" />
                              ) : pool.rpkiStatus === 'Invalid' ? (
                                <ShieldAlert className="h-3 w-3" />
                              ) : (
                                <CheckCircle2 className="h-3 w-3" />
                              )}
                              <span>{pool.rpkiStatus}</span>
                            </span>
                          </td>

                          <td className="px-4 py-3.5 align-top">
                            <span
                              className={`font-mono text-[11px] font-semibold whitespace-nowrap ${
                                BGP_STATUS_TEXT_CLASS[pool.bgpStatus]
                              }`}
                            >
                              {pool.bgpStatus}
                            </span>
                          </td>

                          <td className="px-4 py-3.5 align-top max-w-[190px]">
                            <div className="text-[11px] font-medium text-slate-200 truncate" title={pool.updatedBy}>
                              {pool.updatedBy}
                            </div>
                            <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] tabular-nums text-slate-400 whitespace-nowrap">
                              <Clock className="h-2.5 w-2.5 text-amber-300" />
                              <span>{formatAuditTimestamp(pool.updatedAt)}</span>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 align-top text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditPoolModal(pool)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0c111e] px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:border-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Edit3 className="h-3 w-3" />
                                <span>Edit</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleToggleBgpStatus(pool.id)}
                                title="Cycle BGP Announcement State"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0c111e] px-2.5 py-1.5 text-[11px] font-semibold text-cyan-300 transition hover:border-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Radio className="h-3 w-3" />
                                <span>Toggle BGP</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setPendingDeletePool(pool)}
                                aria-label={`Delete prefix ${pool.cidr}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0c111e] px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 transition hover:border-rose-500/50 hover:text-rose-300 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-800 bg-[#060a14] px-6 py-10 text-center space-y-3">
              <Globe className="mx-auto h-6 w-6 text-slate-500" />
              <p className="text-xs text-slate-400">
                No matching IPv4 or IPv6 IPAM pools found for portal{' '}
                <span className="font-mono text-amber-300">{resolvedPortalId}</span>.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {(searchQuery || versionFilter !== 'All' || statusFilter !== 'All Statuses') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setVersionFilter('All');
                      setStatusFilter('All Statuses');
                    }}
                    className="rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500 cursor-pointer"
                  >
                    Clear IPAM Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleRestoreDefaultPools}
                  className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 cursor-pointer"
                >
                  Restore 3 Sample IP Pools
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── SUB-TAB 2: ASN & BGP PEER REGISTRY ─── */}
      {activeSubTab === 'asn' && (
        <div role="tabpanel" className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-[#060a14] p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={asnSearch}
                  onChange={(e) => setAsnSearch(e.target.value)}
                  placeholder="Search by ASN, ISP Name, AS-SET Macro, Policy, or Email..."
                  aria-label="Search ASN and BGP peers"
                  className="w-full rounded-lg border border-slate-700 bg-[#0c111e] pl-9 pr-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-400">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                  <span>
                    Engineer: <strong className="text-white">{resolvedEngineer}</strong>
                  </span>
                </span>
                <span className="text-slate-700">|</span>
                <span>
                  Showing{' '}
                  <strong className="text-white tabular-nums">{filteredAsns.length}</strong> of{' '}
                  <strong className="text-amber-300 tabular-nums">{asnPeers.length}</strong> ASNs
                </span>
                {asnPeers.length === 0 && (
                  <button
                    type="button"
                    onClick={handleRestoreDefaultAsns}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0c111e] px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:border-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Restore Samples</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-t border-slate-800/80 pt-3">
              <div
                role="tablist"
                aria-label="Filter ASN peers by role"
                className="flex flex-wrap items-center gap-1.5"
              >
                {(['All', ...IIG_ASN_ROLES] as const).map((roleOpt) => {
                  const active = asnRoleFilter === roleOpt;
                  return (
                    <button
                      key={roleOpt}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setAsnRoleFilter(roleOpt)}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-amber-400 text-slate-950'
                          : 'border-slate-800 bg-[#0c111e] text-slate-300 hover:border-slate-600 hover:text-white'
                      }`}
                    >
                      {roleOpt}
                    </button>
                  );
                })}
              </div>

              <div
                role="tablist"
                aria-label="Filter ASN peers by session status"
                className="flex flex-wrap items-center gap-1.5"
              >
                {(['All', ...IIG_ASN_SESSION_STATUSES] as const).map((st) => {
                  const active = asnStatusFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setAsnStatusFilter(st)}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-[#0c111e] text-slate-400 hover:border-slate-600 hover:text-white'
                      }`}
                    >
                      {st === 'All' ? 'All Sessions' : st}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {filteredAsns.length > 0 ? (
            <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#060a14]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1060px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0a1020] text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="px-4 py-3">ASN &amp; RIR</th>
                      <th className="px-4 py-3">Organization / ISP &amp; Role</th>
                      <th className="px-4 py-3">Linked IP Prefixes</th>
                      <th className="px-4 py-3">IRR / AS-SET &amp; Max-Prefix</th>
                      <th className="px-4 py-3">Routing Policy &amp; NOC</th>
                      <th className="px-4 py-3">Session Status</th>
                      <th className="px-4 py-3">Audit Trail</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {filteredAsns.map((peer) => {
                      const linked = linkedPrefixCountsByAsn.get(normalizeAsnCode(peer.asnNumber)) || {
                        v4: 0,
                        v6: 0,
                        total: 0,
                      };
                      return (
                        <tr key={peer.id} className="transition hover:bg-[#0b1222]">
                          {/* ASN & RIR */}
                          <td className="px-4 py-3.5 align-top">
                            <div className="font-mono text-sm font-bold text-amber-300 whitespace-nowrap">
                              {peer.asnNumber}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] text-cyan-300 whitespace-nowrap">
                              {peer.rirAndCountry}
                            </div>
                          </td>

                          {/* Organization & Role */}
                          <td className="px-4 py-3.5 align-top max-w-xs">
                            <div className="font-semibold text-white leading-snug">
                              {peer.organizationName}
                            </div>
                            <div className="mt-1 text-[11px] font-medium text-slate-400">
                              {peer.asnRole}
                            </div>
                          </td>

                          {/* Linked IPv4/IPv6 Prefixes Cross-Reference Badge */}
                          <td className="px-4 py-3.5 align-top">
                            {linked.total > 0 ? (
                              <button
                                type="button"
                                onClick={() => handleInspectLinkedPrefixes(peer.asnNumber)}
                                title={`View ${linked.total} linked IP Pool prefixes for ${peer.asnNumber}`}
                                className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] font-bold tabular-nums text-cyan-200 transition hover:bg-cyan-500/20 whitespace-nowrap cursor-pointer"
                              >
                                <Link2 className="h-3 w-3 shrink-0" />
                                <span>
                                  {linked.total} Linked ({linked.v4} v4 · {linked.v6} v6)
                                </span>
                              </button>
                            ) : (
                              <span className="inline-flex items-center rounded-md border border-slate-800 bg-[#0c111e] px-2.5 py-1 font-mono text-[10px] font-semibold tabular-nums text-slate-400 whitespace-nowrap">
                                0 Linked Prefixes
                              </span>
                            )}
                          </td>

                          {/* IRR / AS-SET & Max-Prefix Limits */}
                          <td className="px-4 py-3.5 align-top">
                            <div className="font-mono text-xs font-semibold text-white whitespace-nowrap">
                              {peer.irrAsSetMacro || 'No AS-SET'}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400 whitespace-nowrap">
                              Max v4: {peer.maxPrefixV4.toLocaleString()} · v6:{' '}
                              {peer.maxPrefixV6.toLocaleString()}
                            </div>
                          </td>

                          {/* Routing Policy & NOC Contact */}
                          <td className="px-4 py-3.5 align-top max-w-xs">
                            <p className="text-[11px] leading-relaxed text-slate-200">
                              {peer.routingPolicyNote || 'Standard BGP export policy'}
                            </p>
                            {peer.nocEmail && (
                              <div className="mt-1 font-mono text-[10px] text-cyan-300 truncate">
                                NOC: {peer.nocEmail}
                              </div>
                            )}
                          </td>

                          {/* Session Status */}
                          <td className="px-4 py-3.5 align-top">
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold whitespace-nowrap ${
                                ASN_SESSION_BADGE_CLASS[peer.sessionStatus]
                              }`}
                            >
                              {peer.sessionStatus}
                            </span>
                          </td>

                          {/* Audit Trail: Updated By & Last Updated */}
                          <td className="px-4 py-3.5 align-top max-w-[190px]">
                            <div className="text-[11px] font-medium text-slate-200 truncate" title={peer.updatedBy}>
                              {peer.updatedBy}
                            </div>
                            <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] tabular-nums text-slate-400 whitespace-nowrap">
                              <Clock className="h-2.5 w-2.5 text-amber-300" />
                              <span>{formatAuditTimestamp(peer.updatedAt)}</span>
                            </div>
                          </td>

                          {/* Row Actions */}
                          <td className="px-4 py-3.5 align-top text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditAsnModal(peer)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0c111e] px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:border-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Edit3 className="h-3 w-3" />
                                <span>Edit</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleToggleAsnSession(peer.id)}
                                title="Cycle BGP Session Status"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0c111e] px-2.5 py-1.5 text-[11px] font-semibold text-cyan-300 transition hover:border-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Activity className="h-3 w-3" />
                                <span>Status</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setPendingDeleteAsn(peer)}
                                aria-label={`Delete ASN ${peer.asnNumber}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0c111e] px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 transition hover:border-rose-500/50 hover:text-rose-300 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-800 bg-[#060a14] px-6 py-10 text-center space-y-3">
              <Network className="mx-auto h-6 w-6 text-slate-500" />
              <p className="text-xs text-slate-400">
                No matching ASN or BGP peer records found for portal{' '}
                <span className="font-mono text-amber-300">{resolvedPortalId}</span>.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {(asnSearch || asnRoleFilter !== 'All' || asnStatusFilter !== 'All') && (
                  <button
                    type="button"
                    onClick={() => {
                      setAsnSearch('');
                      setAsnRoleFilter('All');
                      setAsnStatusFilter('All');
                    }}
                    className="rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500 cursor-pointer"
                  >
                    Clear ASN Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleRestoreDefaultAsns}
                  className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 cursor-pointer"
                >
                  Restore 4 Sample ASN Records
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── MODAL: + ADD / EDIT IP POOL ─── */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ipam-modal-title"
        >
          <form
            onSubmit={handleSavePool}
            noValidate
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#0c111e] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <p className="text-[11px] font-mono font-semibold text-cyan-300">
                  Portal Scope: {resolvedPortalId} · Engineer: {resolvedEngineer}
                </p>
                <h5 id="ipam-modal-title" className="text-lg font-bold text-white">
                  {editingPoolId ? 'Edit IP Pool / Prefix' : '+ Add IP Pool / Prefix'}
                </h5>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close IPAM form modal"
                className="rounded-lg border border-slate-800 bg-[#060a14] p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2 text-xs">
              <div className="space-y-1.5 sm:col-span-2">
                <span className="block font-semibold text-slate-200">
                  IP Version <span className="text-amber-300">*</span>
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(['IPv4', 'IPv6'] as const).map((ver) => {
                    const checked = formState.ipVersion === ver;
                    return (
                      <label
                        key={ver}
                        className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 font-mono font-bold transition cursor-pointer ${
                          checked
                            ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                            : 'border-slate-700 bg-[#060a14] text-slate-400 hover:text-white'
                        }`}
                      >
                        <input
                          type="radio"
                          name="ipam-ip-version"
                          value={ver}
                          checked={checked}
                          onChange={() =>
                            setFormState((prev) => ({ ...prev, ipVersion: ver }))
                          }
                          className="accent-amber-400"
                        />
                        <span>{ver}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="ipam-cidr" className="font-semibold text-slate-200">
                  Prefix / CIDR Block <span className="text-amber-300">*</span>
                </label>
                <input
                  id="ipam-cidr"
                  type="text"
                  required
                  value={formState.cidr}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, cidr: e.target.value }))
                  }
                  placeholder={
                    formState.ipVersion === 'IPv6' ? '2400:cb80::/32' : '103.248.12.0/22'
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="ipam-rir" className="font-semibold text-slate-200">
                  RIR Source
                </label>
                <select
                  id="ipam-rir"
                  value={formState.rirSource}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      rirSource: e.target.value as IigIpamRirSource,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                >
                  {IIG_IPAM_RIR_SOURCES.map((rir) => (
                    <option key={rir} value={rir}>
                      {rir}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="ipam-alloc-type" className="font-semibold text-slate-200">
                  Allocation Type
                </label>
                <select
                  id="ipam-alloc-type"
                  value={formState.allocationType}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      allocationType: e.target.value as IigIpamAllocationType,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                >
                  {IIG_IPAM_ALLOCATION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="ipam-asn" className="font-semibold text-slate-200">
                  Origin ASN
                </label>
                <input
                  id="ipam-asn"
                  type="text"
                  value={formState.originAsn}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, originAsn: e.target.value }))
                  }
                  placeholder="e.g., AS138901"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white placeholder:font-sans placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="ipam-assigned" className="font-semibold text-slate-200">
                  Assigned To (Client / ISP Name or Internal Router/PoP)
                </label>
                <input
                  id="ipam-assigned"
                  type="text"
                  value={formState.assignedTo}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, assignedTo: e.target.value }))
                  }
                  placeholder="e.g., ABC Broadband ISP · Dhaka PoP VLAN 410 (or leave blank for Unassigned)"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="ipam-rpki" className="font-semibold text-slate-200">
                  RPKI / ROA Status
                </label>
                <select
                  id="ipam-rpki"
                  value={formState.rpkiStatus}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      rpkiStatus: e.target.value as IigIpamRpkiStatus,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                >
                  {IIG_IPAM_RPKI_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="ipam-bgp" className="font-semibold text-slate-200">
                  BGP Announcement Status
                </label>
                <select
                  id="ipam-bgp"
                  value={formState.bgpStatus}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      bgpStatus: e.target.value as IigIpamBgpStatus,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                >
                  {IIG_IPAM_BGP_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="ipam-util" className="font-semibold text-slate-200">
                  Utilization % (0–100)
                </label>
                <input
                  id="ipam-util"
                  type="number"
                  min={0}
                  max={100}
                  value={formState.utilizationPercent}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      utilizationPercent: e.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="ipam-notes" className="font-semibold text-slate-200">
                  Engineer Notes (IRR/RADB route-object or ticket reference)
                </label>
                <textarea
                  id="ipam-notes"
                  rows={3}
                  value={formState.engineerNotes}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, engineerNotes: e.target.value }))
                  }
                  placeholder="route:103.248.12.0/22@AS138901 · APNIC IRR verified · Ticket #NOC-4418..."
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            {formError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {formError}
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-700 bg-[#060a14] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                {editingPoolId ? 'Update IP Pool' : 'Save IP Pool'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── MODAL: + ADD / EDIT ASN RECORD ─── */}
      {asnModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="asn-modal-title"
        >
          <form
            onSubmit={handleSaveAsn}
            noValidate
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#0c111e] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <p className="text-[11px] font-mono font-semibold text-cyan-300">
                  Portal Scope: {resolvedPortalId} · Engineer: {resolvedEngineer}
                </p>
                <h5 id="asn-modal-title" className="text-lg font-bold text-white">
                  {editingAsnId ? 'Edit ASN & BGP Peer Record' : '+ Add / Edit ASN Record'}
                </h5>
              </div>
              <button
                type="button"
                onClick={() => setAsnModalOpen(false)}
                aria-label="Close ASN form modal"
                className="rounded-lg border border-slate-800 bg-[#060a14] p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2 text-xs">
              {/* 1. ASN Number */}
              <div className="space-y-1">
                <label htmlFor="asn-number" className="font-semibold text-slate-200">
                  ASN Number <span className="text-amber-300">*</span>
                </label>
                <input
                  id="asn-number"
                  type="text"
                  required
                  value={asnFormState.asnNumber}
                  onChange={(e) =>
                    setAsnFormState((prev) => ({ ...prev, asnNumber: e.target.value }))
                  }
                  placeholder="e.g., AS138901"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white placeholder:font-sans placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* 3. ASN Role */}
              <div className="space-y-1">
                <label htmlFor="asn-role" className="font-semibold text-slate-200">
                  ASN Role
                </label>
                <select
                  id="asn-role"
                  value={asnFormState.asnRole}
                  onChange={(e) =>
                    setAsnFormState((prev) => ({
                      ...prev,
                      asnRole: e.target.value as IigAsnRole,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                >
                  {IIG_ASN_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Organization / ISP Name */}
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="asn-org" className="font-semibold text-slate-200">
                  Organization / ISP Name <span className="text-amber-300">*</span>
                </label>
                <input
                  id="asn-org"
                  type="text"
                  required
                  value={asnFormState.organizationName}
                  onChange={(e) =>
                    setAsnFormState((prev) => ({ ...prev, organizationName: e.target.value }))
                  }
                  placeholder="e.g., ABC Broadband Nationwide ISP"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* 4. RIR & Country */}
              <div className="space-y-1">
                <label htmlFor="asn-rir" className="font-semibold text-slate-200">
                  RIR &amp; Country
                </label>
                <input
                  id="asn-rir"
                  type="text"
                  value={asnFormState.rirAndCountry}
                  onChange={(e) =>
                    setAsnFormState((prev) => ({ ...prev, rirAndCountry: e.target.value }))
                  }
                  placeholder="e.g., APNIC - BD, APNIC - SG"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white placeholder:font-sans placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* 5. IRR / AS-SET Macro */}
              <div className="space-y-1">
                <label htmlFor="asn-asset" className="font-semibold text-slate-200">
                  IRR / AS-SET Macro
                </label>
                <input
                  id="asn-asset"
                  type="text"
                  value={asnFormState.irrAsSetMacro}
                  onChange={(e) =>
                    setAsnFormState((prev) => ({ ...prev, irrAsSetMacro: e.target.value }))
                  }
                  placeholder="e.g., AS-MYIIG-CUSTOMERS"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white placeholder:font-sans placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* 6A. Max-Prefix Limit IPv4 */}
              <div className="space-y-1">
                <label htmlFor="asn-max-v4" className="font-semibold text-slate-200">
                  Max-Prefix Limit (IPv4)
                </label>
                <input
                  id="asn-max-v4"
                  type="number"
                  min={0}
                  value={asnFormState.maxPrefixV4}
                  onChange={(e) =>
                    setAsnFormState((prev) => ({ ...prev, maxPrefixV4: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* 6B. Max-Prefix Limit IPv6 */}
              <div className="space-y-1">
                <label htmlFor="asn-max-v6" className="font-semibold text-slate-200">
                  Max-Prefix Limit (IPv6)
                </label>
                <input
                  id="asn-max-v6"
                  type="number"
                  min={0}
                  value={asnFormState.maxPrefixV6}
                  onChange={(e) =>
                    setAsnFormState((prev) => ({ ...prev, maxPrefixV6: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* 8. PeeringDB / NOC Contact Email */}
              <div className="space-y-1">
                <label htmlFor="asn-email" className="font-semibold text-slate-200">
                  PeeringDB / NOC Contact Email
                </label>
                <input
                  id="asn-email"
                  type="email"
                  value={asnFormState.nocEmail}
                  onChange={(e) =>
                    setAsnFormState((prev) => ({ ...prev, nocEmail: e.target.value }))
                  }
                  placeholder="e.g., noc@peer-isp.net"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white placeholder:font-sans placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* 9. Session Status */}
              <div className="space-y-1">
                <label htmlFor="asn-status" className="font-semibold text-slate-200">
                  Session Status
                </label>
                <select
                  id="asn-status"
                  value={asnFormState.sessionStatus}
                  onChange={(e) =>
                    setAsnFormState((prev) => ({
                      ...prev,
                      sessionStatus: e.target.value as IigAsnSessionStatus,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                >
                  {IIG_ASN_SESSION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {/* 7. Routing Policy / Communities Note */}
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="asn-policy" className="font-semibold text-slate-200">
                  Routing Policy / Communities Note
                </label>
                <textarea
                  id="asn-policy"
                  rows={3}
                  value={asnFormState.routingPolicyNote}
                  onChange={(e) =>
                    setAsnFormState((prev) => ({ ...prev, routingPolicyNote: e.target.value }))
                  }
                  placeholder="e.g., No-Export to Upstream B, BDIX Local-Pref 200..."
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            {asnFormError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {asnFormError}
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => setAsnModalOpen(false)}
                className="rounded-xl border border-slate-700 bg-[#060a14] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                {editingAsnId ? 'Update ASN Record' : 'Save ASN Record'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL: IP POOL */}
      {pendingDeletePool && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ipam-delete-confirm-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0c111e] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="font-mono text-[11px] font-bold text-rose-300">
                  Confirm Prefix Removal
                </p>
                <h5 id="ipam-delete-confirm-title" className="text-base font-bold text-white">
                  Delete {pendingDeletePool.cidr}?
                </h5>
              </div>
              <button
                type="button"
                onClick={() => setPendingDeletePool(null)}
                aria-label="Cancel deletion"
                className="rounded-lg border border-slate-800 bg-[#060a14] p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-slate-300">
              Remove{' '}
              <span className="font-mono font-semibold text-white">
                {pendingDeletePool.ipVersion} ({pendingDeletePool.rirSource})
              </span>{' '}
              assigned to{' '}
              <span className="font-semibold text-cyan-300">
                {pendingDeletePool.assignedTo}
              </span>{' '}
              from portal <span className="font-mono text-amber-300">{resolvedPortalId}</span>?
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDeletePool(null)}
                className="rounded-xl border border-slate-700 bg-[#060a14] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeletePool}
                className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400 cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL: ASN RECORD */}
      {pendingDeleteAsn && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="asn-delete-confirm-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0c111e] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="font-mono text-[11px] font-bold text-rose-300">
                  Confirm ASN Peer Removal
                </p>
                <h5 id="asn-delete-confirm-title" className="text-base font-bold text-white">
                  Delete {pendingDeleteAsn.asnNumber}?
                </h5>
              </div>
              <button
                type="button"
                onClick={() => setPendingDeleteAsn(null)}
                aria-label="Cancel ASN deletion"
                className="rounded-lg border border-slate-800 bg-[#060a14] p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-slate-300">
              Remove{' '}
              <span className="font-mono font-semibold text-white">
                {pendingDeleteAsn.organizationName}
              </span>{' '}
              ({pendingDeleteAsn.asnRole}) from portal{' '}
              <span className="font-mono text-amber-300">{resolvedPortalId}</span>?
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDeleteAsn(null)}
                className="rounded-xl border border-slate-700 bg-[#060a14] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteAsn}
                className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400 cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
