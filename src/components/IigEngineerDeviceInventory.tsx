import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Cable,
  Clock,
  Database,
  Download,
  Edit3,
  Layers,
  MapPin,
  Network,
  Plus,
  Radio,
  RotateCcw,
  Router,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import {
  buildNocInventoryCsv,
  getDefaultTotalPortsForCategory,
  getEngineerDeviceFilterGroup,
  getEngineerDevicesStorageKey,
  IIG_ENGINEER_DEVICE_CATEGORIES,
  IIG_ENGINEER_DEVICES_UPDATED_EVENT,
  IIG_ENGINEER_FILTER_TABS,
  IIG_ENGINEER_REDUNDANCY_MODES,
  IIG_ENGINEER_STATUSES,
  loadIigAsnPeers,
  loadIigEngineerDevices,
  loadIigIpamPools,
  normalizePortalScopeId,
  resetIigEngineerDevices,
  saveIigEngineerDevices,
  type IigEngineerDeviceCategory,
  type IigEngineerDeviceRecord,
  type IigEngineerDeviceStatus,
  type IigEngineerFilterGroup,
  type IigEngineerPortMapping,
  type IigEngineerRedundancyMode,
} from '../utils/iigInfrastructureCatalog';
import { iigInfraApi } from '../api/client';
import { auth } from '../firebase';
import { upsertCloudIigInfraPortal } from '../utils/firestoreCloudStore';
import { IigDevicePortMappingDrawer } from './IigDevicePortMappingDrawer';

export interface IigEngineerDeviceInventoryProps {
  portalId?: string;
  portalLabel?: string;
  engineerIdentity?: string;
  authToken?: string | null;
  devices?: IigEngineerDeviceRecord[];
  onDevicesChange?: (nextDevices: IigEngineerDeviceRecord[]) => void;
}

const CATEGORY_ICON: Record<
  IigEngineerDeviceCategory,
  React.ComponentType<{ className?: string }>
> = {
  'Optical Receiving/DWDM': Radio,
  'Core BGP Router': Router,
  '100G/400G Spine Switch': Network,
  'Anti-DDoS Scrubbing': ShieldCheck,
  'DPI/Compliance': Server,
  CGNAT: Layers,
  'CDN Cache': Database,
  'IXP Peering': Zap,
};

const STATUS_BADGE_CLASS: Record<IigEngineerDeviceStatus, string> = {
  Operational: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  Maintenance: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  Standby: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300',
  Offline: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
};

interface DeviceFormState {
  category: IigEngineerDeviceCategory;
  hostname: string;
  vendorModel: string;
  popLocation: string;
  capacity: string;
  managementIp: string;
  redundancyMode: IigEngineerRedundancyMode;
  status: IigEngineerDeviceStatus;
  engineerNotes: string;
}

const EMPTY_FORM_STATE: DeviceFormState = {
  category: 'Core BGP Router',
  hostname: '',
  vendorModel: '',
  popLocation: '',
  capacity: '',
  managementIp: '',
  redundancyMode: 'Active-Standby N+1',
  status: 'Operational',
  engineerNotes: '',
};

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

export const IigEngineerDeviceInventory: React.FC<IigEngineerDeviceInventoryProps> = ({
  portalId,
  portalLabel,
  engineerIdentity,
  authToken,
  devices: controlledDevices,
  onDevicesChange,
}) => {
  const resolvedPortalId = useMemo(() => normalizePortalScopeId(portalId), [portalId]);
  const resolvedPortalLabel = (portalLabel || '').trim() || 'Primary IIG / NTTN Portal';
  const resolvedEngineer =
    (engineerIdentity || '').trim() || 'System Engineer (Portal Session)';

  const isControlled = Boolean(controlledDevices && onDevicesChange);

  const [internalDevices, setInternalDevices] = useState<IigEngineerDeviceRecord[]>(() =>
    loadIigEngineerDevices(resolvedPortalId)
  );
  const [serverSyncState, setServerSyncState] = useState<'local' | 'syncing' | 'synced'>('local');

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
        const remoteDevices = res.snapshot?.devices;
        if (Array.isArray(remoteDevices) && remoteDevices.length > 0) {
          const saved = saveIigEngineerDevices(remoteDevices, resolvedPortalId);
          if (onDevicesChange) onDevicesChange(saved);
          else setInternalDevices(saved);
          setServerSyncState('synced');
        } else {
          const localCurrent = loadIigEngineerDevices(resolvedPortalId);
          iigInfraApi
            .savePortalSnapshot(authToken, resolvedPortalId, {
              devices: localCurrent,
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

  // Sync standalone mode only when portal scope changes or external portal-scoped save event fires
  useEffect(() => {
    if (isControlled) return;
    setInternalDevices(loadIigEngineerDevices(resolvedPortalId));

    const storageKey = getEngineerDevicesStorageKey(resolvedPortalId);
    const handleScopedUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ portalId?: string }>).detail;
      if (!detail?.portalId || detail.portalId === resolvedPortalId) {
        setInternalDevices(loadIigEngineerDevices(resolvedPortalId));
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (!event.key || event.key === storageKey) {
        setInternalDevices(loadIigEngineerDevices(resolvedPortalId));
      }
    };
    window.addEventListener(IIG_ENGINEER_DEVICES_UPDATED_EVENT, handleScopedUpdate);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(IIG_ENGINEER_DEVICES_UPDATED_EVENT, handleScopedUpdate);
      window.removeEventListener('storage', handleStorage);
    };
  }, [isControlled, resolvedPortalId]);

  const devices = controlledDevices ?? internalDevices;

  const persistDevicesToServerAndCloud = (saved: IigEngineerDeviceRecord[]) => {
    if (authToken) {
      setServerSyncState('syncing');
      iigInfraApi
        .savePortalSnapshot(authToken, resolvedPortalId, {
          devices: saved,
          updatedBy: resolvedEngineer,
        })
        .then(() => setServerSyncState('synced'))
        .catch(() => setServerSyncState('local'));
    }
    if (auth.currentUser) {
      void upsertCloudIigInfraPortal({
        portalId: resolvedPortalId,
        devices: saved,
        ipamPools: loadIigIpamPools(resolvedPortalId),
        asnPeers: loadIigAsnPeers(resolvedPortalId),
        updatedBy: resolvedEngineer,
      }).catch(() => {});
    }
  };

  const commitDevices = (nextList: IigEngineerDeviceRecord[]) => {
    const saved = saveIigEngineerDevices(nextList, resolvedPortalId);
    if (onDevicesChange) {
      onDevicesChange(saved);
    } else {
      setInternalDevices(saved);
    }
    persistDevicesToServerAndCloud(saved);
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<IigEngineerFilterGroup>('All');

  // Add / Edit Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDeviceId, setEditingDeviceId] = useState<string | null>(null);
  const [formState, setFormState] = useState<DeviceFormState>(EMPTY_FORM_STATE);
  const [formError, setFormError] = useState<string | null>(null);

  // Quick Change Status Popover State
  const [statusPickerDeviceId, setStatusPickerDeviceId] = useState<string | null>(null);

  // Delete Confirmation Modal State
  const [pendingDeleteDevice, setPendingDeleteDevice] =
    useState<IigEngineerDeviceRecord | null>(null);

  // Port Mapping Drawer State
  const [portDrawerDeviceId, setPortDrawerDeviceId] = useState<string | null>(null);

  const activePortDrawerDevice = useMemo(
    () => devices.find((d) => d.id === portDrawerDeviceId) || null,
    [devices, portDrawerDeviceId]
  );

  const countsByGroup = useMemo(() => {
    const counts: Record<IigEngineerFilterGroup, number> = {
      All: devices.length,
      'Optical / DWDM': 0,
      'Core BGP & Spine': 0,
      'Security (DDoS / DPI / CGNAT)': 0,
      'CDN Cache & Peering': 0,
    };
    devices.forEach((dev) => {
      const grp = getEngineerDeviceFilterGroup(dev.category);
      counts[grp] = (counts[grp] || 0) + 1;
    });
    return counts;
  }, [devices]);

  const filteredDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return devices.filter((dev) => {
      if (activeFilter !== 'All' && getEngineerDeviceFilterGroup(dev.category) !== activeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        dev.hostname.toLowerCase().includes(q) ||
        dev.vendorModel.toLowerCase().includes(q) ||
        dev.popLocation.toLowerCase().includes(q) ||
        (dev.managementIp || '').toLowerCase().includes(q) ||
        dev.category.toLowerCase().includes(q) ||
        dev.addedUpdatedBy.toLowerCase().includes(q)
      );
    });
  }, [devices, activeFilter, searchQuery]);

  const openAddModal = () => {
    setEditingDeviceId(null);
    setFormState(EMPTY_FORM_STATE);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (device: IigEngineerDeviceRecord) => {
    setEditingDeviceId(device.id);
    setFormState({
      category: device.category,
      hostname: device.hostname,
      vendorModel: device.vendorModel,
      popLocation: device.popLocation,
      capacity: device.capacity,
      managementIp: device.managementIp || '',
      redundancyMode: device.redundancyMode,
      status: device.status,
      engineerNotes: device.engineerNotes,
    });
    setFormError(null);
    setStatusPickerDeviceId(null);
    setModalOpen(true);
  };

  const handleSaveDevice = (e: React.FormEvent) => {
    e.preventDefault();
    const hostname = formState.hostname.trim();
    const vendorModel = formState.vendorModel.trim();
    const popLocation = formState.popLocation.trim();
    const capacity = formState.capacity.trim();
    const managementIp = formState.managementIp.trim();

    if (!hostname || !vendorModel || !popLocation || !capacity) {
      setFormError(
        'Device Hostname, Vendor & Model, PoP Location, and Capacity / Throughput are required.'
      );
      return;
    }

    const existingDevice = editingDeviceId
      ? devices.find((d) => d.id === editingDeviceId)
      : undefined;

    const nextRecord: IigEngineerDeviceRecord = {
      id: editingDeviceId || `eng-dev-${Date.now()}`,
      portalId: resolvedPortalId,
      category: formState.category,
      hostname,
      vendorModel,
      popLocation,
      capacity,
      managementIp: managementIp || undefined,
      redundancyMode: formState.redundancyMode,
      status: formState.status,
      engineerNotes: formState.engineerNotes.trim(),
      addedUpdatedBy: resolvedEngineer,
      updatedAt: new Date().toISOString(),
      totalPorts:
        existingDevice?.totalPorts || getDefaultTotalPortsForCategory(formState.category),
      ports: existingDevice?.ports ? existingDevice.ports : [],
    };

    const nextList = editingDeviceId
      ? devices.map((d) => (d.id === editingDeviceId ? nextRecord : d))
      : [nextRecord, ...devices];

    commitDevices(nextList);
    setModalOpen(false);
    setFormError(null);
  };

  const handleChangeDeviceStatus = (deviceId: string, nextStatus: IigEngineerDeviceStatus) => {
    const nextList = devices.map((dev) =>
      dev.id === deviceId
        ? {
            ...dev,
            status: nextStatus,
            addedUpdatedBy: resolvedEngineer,
            updatedAt: new Date().toISOString(),
          }
        : dev
    );
    commitDevices(nextList);
    setStatusPickerDeviceId(null);
  };

  const handleUpdateDevicePorts = (deviceId: string, nextPorts: IigEngineerPortMapping[]) => {
    const nextList = devices.map((dev) =>
      dev.id === deviceId
        ? {
            ...dev,
            ports: nextPorts,
            addedUpdatedBy: resolvedEngineer,
            updatedAt: new Date().toISOString(),
          }
        : dev
    );
    commitDevices(nextList);
  };

  const handleConfirmDelete = () => {
    if (!pendingDeleteDevice) return;
    if (portDrawerDeviceId === pendingDeleteDevice.id) {
      setPortDrawerDeviceId(null);
    }
    const nextList = devices.filter((d) => d.id !== pendingDeleteDevice.id);
    commitDevices(nextList);
    setPendingDeleteDevice(null);
  };

  const handleRestoreDefaults = () => {
    const defaults = resetIigEngineerDevices(resolvedPortalId);
    if (onDevicesChange) {
      onDevicesChange(defaults);
    } else {
      setInternalDevices(defaults);
    }
    persistDevicesToServerAndCloud(defaults);
    setActiveFilter('All');
    setSearchQuery('');
  };

  const handleExportCsv = () => {
    const csvContent = buildNocInventoryCsv(
      devices,
      resolvedPortalId,
      resolvedPortalLabel
    );
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `noc-inventory-${resolvedPortalId}-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      id="iig-engineer-provisioning"
      className="scroll-mt-24 border-t border-slate-800 pt-6 space-y-5"
    >
      {/* 1. Header & Primary Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-cyan-300">
              System Engineer Device Provisioning &amp; Inventory
            </span>
            <span className="text-slate-600">·</span>
            <span className="font-mono text-[11px] text-amber-300">
              Portal Scope: {resolvedPortalLabel} ({resolvedPortalId})
            </span>
          </div>
          <h4 className="text-base font-bold tracking-tight text-white sm:text-lg text-balance">
            IIG / NTTN Core Hardware Management
          </h4>
          <p className="max-w-3xl text-xs leading-relaxed text-slate-400">
            Provision core optical, BGP routing, scrubbing, and cache nodes isolated per tenant portal with automatic engineer audit stamps and flow-diagram counts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {authToken && (
            <button
              type="button"
              onClick={() => persistDevicesToServerAndCloud(devices)}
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
                    : 'Sync to Server'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={devices.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export NOC Inventory (CSV)</span>
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>+ Add New Device</span>
          </button>
        </div>
      </div>

      {/* Audit Context + Search & Category Filter Tabs */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-[#060a14] p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Device Name, Model, IP, or PoP..."
              aria-label="Search IIG core hardware devices"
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
              <strong className="text-white tabular-nums">{filteredDevices.length}</strong> of{' '}
              <strong className="text-amber-300 tabular-nums">{devices.length}</strong> devices
            </span>
            {devices.length === 0 && (
              <button
                type="button"
                onClick={handleRestoreDefaults}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0c111e] px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:border-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Restore Samples</span>
              </button>
            )}
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Core Hardware Inventory Filter Categories"
          className="flex flex-wrap items-center gap-1.5"
        >
          {IIG_ENGINEER_FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveFilter(tab)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-amber-400 bg-amber-400 text-slate-950'
                    : 'border-slate-800 bg-[#0c111e] text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                <span>{tab}</span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                    isActive ? 'bg-slate-950/15 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {countsByGroup[tab] ?? 0}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Device List / Cards View */}
      {filteredDevices.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredDevices.map((device) => {
            const CategoryIcon = CATEGORY_ICON[device.category] || Server;
            const statusClass =
              STATUS_BADGE_CLASS[device.status] || STATUS_BADGE_CLASS.Operational;
            const statusPickerOpen = statusPickerDeviceId === device.id;

            return (
              <article
                key={device.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-[#060a14] p-5 transition hover:border-slate-700"
              >
                <div className="space-y-3.5">
                  {/* Top Row: Icon + Hostname + Category + Status Badge */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-500/25 bg-cyan-500/10 text-cyan-300">
                        <CategoryIcon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-cyan-300 truncate">
                          {device.category}
                        </div>
                        <h5 className="mt-0.5 font-mono text-sm font-bold text-white truncate">
                          {device.hostname}
                        </h5>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span
                        className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold whitespace-nowrap ${statusClass}`}
                      >
                        {device.status}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-cyan-200 whitespace-nowrap">
                        <Cable className="h-2.5 w-2.5" />
                        <span>
                          {device.ports?.length ?? 0} /{' '}
                          {device.totalPorts || getDefaultTotalPortsForCategory(device.category)}{' '}
                          Ports Mapped
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Key Hardware Metadata */}
                  <dl className="grid gap-2.5 rounded-lg border border-slate-800/90 bg-[#0a1020] p-3.5 text-xs sm:grid-cols-2">
                    <div className="space-y-0.5">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Vendor &amp; Model
                      </dt>
                      <dd className="font-mono font-semibold text-white">{device.vendorModel}</dd>
                    </div>

                    <div className="space-y-0.5">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Capacity / Throughput
                      </dt>
                      <dd className="font-mono font-bold tabular-nums text-amber-300">
                        {device.capacity}
                      </dd>
                    </div>

                    <div className="space-y-0.5 sm:col-span-2 border-t border-slate-800/80 pt-2">
                      <dt className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        <MapPin className="h-3 w-3 text-cyan-300" />
                        <span>PoP / Data Center Location</span>
                      </dt>
                      <dd className="text-slate-200 font-medium">{device.popLocation}</dd>
                    </div>

                    <div className="space-y-0.5">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Redundancy Mode
                      </dt>
                      <dd className="font-mono text-[11px] text-emerald-300">
                        {device.redundancyMode}
                      </dd>
                    </div>

                    <div className="space-y-0.5">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Management / Loopback IP
                      </dt>
                      <dd className="font-mono text-[11px] tabular-nums text-slate-300">
                        {device.managementIp || 'Out-of-Band Unassigned'}
                      </dd>
                    </div>
                  </dl>

                  {device.engineerNotes && (
                    <div className="space-y-1 text-xs">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Engineer Notes &amp; Port Allocation
                      </div>
                      <p className="leading-relaxed text-slate-300">{device.engineerNotes}</p>
                    </div>
                  )}

                  {/* Audit Stamp: Added/Updated By & Last Updated Timestamp */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/70 bg-[#0a1020]/70 px-3 py-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-slate-300 min-w-0 truncate">
                      <UserCheck className="h-3 w-3 shrink-0 text-cyan-300" />
                      <span className="text-slate-500">Added/Updated By:</span>
                      <span className="font-medium text-white truncate">
                        {device.addedUpdatedBy}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] tabular-nums text-slate-400 shrink-0">
                      <Clock className="h-3 w-3 text-amber-300" />
                      <span>{formatAuditTimestamp(device.updatedAt)}</span>
                    </span>
                  </div>
                </div>

                {/* Quick Action Bar: [Edit], [Change Status], [Delete] */}
                <div className="space-y-2 border-t border-slate-800/80 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setStatusPickerDeviceId(null);
                          setPortDrawerDeviceId(device.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-bold text-cyan-200 transition hover:bg-cyan-500/20 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Cable className="h-3 w-3" />
                        <span>Manage Ports</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(device)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0c111e] px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:border-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setStatusPickerDeviceId((prev) => (prev === device.id ? null : device.id))
                        }
                        aria-expanded={statusPickerOpen}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                          statusPickerOpen
                            ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                            : 'border-slate-700 bg-[#0c111e] text-cyan-300 hover:border-cyan-400'
                        }`}
                      >
                        <Activity className="h-3 w-3" />
                        <span>Change Status</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPendingDeleteDevice(device)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0c111e] px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 transition hover:border-rose-500/50 hover:text-rose-300 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Delete</span>
                    </button>
                  </div>

                  {/* Quick Inline Status Selector */}
                  {statusPickerOpen && (
                    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0c111e] p-2">
                      <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Set Status:
                      </span>
                      {IIG_ENGINEER_STATUSES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleChangeDeviceStatus(device.id, st)}
                          className={`rounded-md border px-2 py-1 font-mono text-[10px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                            device.status === st
                              ? STATUS_BADGE_CLASS[st]
                              : 'border-slate-800 bg-[#060a14] text-slate-400 hover:border-slate-600 hover:text-white'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800 bg-[#060a14] px-6 py-10 text-center space-y-3">
          <p className="text-xs text-slate-400">
            No matching IIG/NTTN core hardware devices found for portal{' '}
            <span className="font-mono text-amber-300">{resolvedPortalId}</span>.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {(searchQuery || activeFilter !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveFilter('All');
                }}
                className="rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500 cursor-pointer"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={handleRestoreDefaults}
              className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 cursor-pointer"
            >
              Restore 4 Sample Devices
            </button>
          </div>
        </div>
      )}

      {/* 2. ADD / EDIT DEVICE MODAL (MANUAL SYSTEM ENGINEER FORM) */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="eng-device-modal-title"
        >
          <form
            onSubmit={handleSaveDevice}
            noValidate
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#0c111e] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <p className="text-[11px] font-mono font-semibold text-cyan-300">
                  Portal Scope: {resolvedPortalId} · Auditor: {resolvedEngineer}
                </p>
                <h5 id="eng-device-modal-title" className="text-lg font-bold text-white">
                  {editingDeviceId ? 'Edit Core Hardware Device' : 'Provision New Core Device'}
                </h5>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close device provisioning modal"
                className="rounded-lg border border-slate-800 bg-[#060a14] p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2 text-xs">
              {/* Device Category */}
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="eng-dev-category" className="font-semibold text-slate-200">
                  Device Category <span className="text-amber-300">*</span>
                </label>
                <select
                  id="eng-dev-category"
                  value={formState.category}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      category: e.target.value as IigEngineerDeviceCategory,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                >
                  {IIG_ENGINEER_DEVICE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Device Hostname / Label */}
              <div className="space-y-1">
                <label htmlFor="eng-dev-hostname" className="font-semibold text-slate-200">
                  Device Hostname / Label <span className="text-amber-300">*</span>
                </label>
                <input
                  id="eng-dev-hostname"
                  type="text"
                  required
                  value={formState.hostname}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, hostname: e.target.value }))
                  }
                  placeholder="e.g., DHK-CORE-BGP-01"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white placeholder:font-sans placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* Vendor & Model */}
              <div className="space-y-1">
                <label htmlFor="eng-dev-vendor" className="font-semibold text-slate-200">
                  Vendor &amp; Model <span className="text-amber-300">*</span>
                </label>
                <input
                  id="eng-dev-vendor"
                  type="text"
                  required
                  value={formState.vendorModel}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, vendorModel: e.target.value }))
                  }
                  placeholder="e.g., Juniper MX960 / Arbor TMS"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white placeholder:font-sans placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* PoP / Data Center Location */}
              <div className="space-y-1">
                <label htmlFor="eng-dev-pop" className="font-semibold text-slate-200">
                  PoP / Data Center Location <span className="text-amber-300">*</span>
                </label>
                <input
                  id="eng-dev-pop"
                  type="text"
                  required
                  value={formState.popLocation}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, popLocation: e.target.value }))
                  }
                  placeholder="e.g., Dhaka Mohakhali PoP"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* Capacity / Throughput */}
              <div className="space-y-1">
                <label htmlFor="eng-dev-capacity" className="font-semibold text-slate-200">
                  Capacity / Throughput <span className="text-amber-300">*</span>
                </label>
                <input
                  id="eng-dev-capacity"
                  type="text"
                  required
                  value={formState.capacity}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, capacity: e.target.value }))
                  }
                  placeholder="e.g., 400G / 2 Tbps Scrubbing"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white placeholder:font-sans placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* Management IP / Loopback IP */}
              <div className="space-y-1">
                <label
                  htmlFor="eng-dev-ip"
                  className="flex items-center justify-between font-semibold text-slate-200"
                >
                  <span>Management IP / Loopback IP</span>
                  <span className="font-normal text-slate-400">Optional</span>
                </label>
                <input
                  id="eng-dev-ip"
                  type="text"
                  value={formState.managementIp}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, managementIp: e.target.value }))
                  }
                  placeholder="e.g., 10.250.0.1"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white placeholder:font-sans placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* Redundancy Mode */}
              <div className="space-y-1">
                <label htmlFor="eng-dev-redundancy" className="font-semibold text-slate-200">
                  Redundancy Mode
                </label>
                <select
                  id="eng-dev-redundancy"
                  value={formState.redundancyMode}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      redundancyMode: e.target.value as IigEngineerRedundancyMode,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                >
                  {IIG_ENGINEER_REDUNDANCY_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode}
                    </option>
                  ))}
                </select>
              </div>

              {/* Status */}
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="eng-dev-status" className="font-semibold text-slate-200">
                  Operational Status
                </label>
                <select
                  id="eng-dev-status"
                  value={formState.status}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      status: e.target.value as IigEngineerDeviceStatus,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                >
                  {IIG_ENGINEER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {/* Engineer Notes / Port Allocation */}
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="eng-dev-notes" className="font-semibold text-slate-200">
                  Engineer Notes / Port Allocation
                </label>
                <textarea
                  id="eng-dev-notes"
                  rows={3}
                  value={formState.engineerNotes}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, engineerNotes: e.target.value }))
                  }
                  placeholder="Port channel bindings, ODF bay numbers, BGP session VLANs..."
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
                {editingDeviceId ? 'Update Device' : 'Save Device'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {pendingDeleteDevice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="eng-delete-confirm-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0c111e] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="font-mono text-[11px] font-bold text-rose-300">
                  Confirm Hardware Decommission
                </p>
                <h5 id="eng-delete-confirm-title" className="text-base font-bold text-white">
                  Delete {pendingDeleteDevice.hostname}?
                </h5>
              </div>
              <button
                type="button"
                onClick={() => setPendingDeleteDevice(null)}
                aria-label="Cancel deletion"
                className="rounded-lg border border-slate-800 bg-[#060a14] p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-slate-300">
              Remove{' '}
              <span className="font-mono font-semibold text-white">
                {pendingDeleteDevice.vendorModel}
              </span>{' '}
              at{' '}
              <span className="font-semibold text-cyan-300">
                {pendingDeleteDevice.popLocation}
              </span>{' '}
              from portal <span className="font-mono text-amber-300">{resolvedPortalId}</span>?
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDeleteDevice(null)}
                className="rounded-xl border border-slate-700 bg-[#060a14] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400 cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
      {/* INTERFACE / PORT MAPPING DRAWER */}
      {activePortDrawerDevice && (
        <IigDevicePortMappingDrawer
          device={activePortDrawerDevice}
          portalId={resolvedPortalId}
          portalLabel={resolvedPortalLabel}
          engineerIdentity={resolvedEngineer}
          onClose={() => setPortDrawerDeviceId(null)}
          onUpdatePorts={handleUpdateDevicePorts}
        />
      )}
    </div>
  );
};
