import React, { useMemo, useState } from 'react';
import {
  Activity,
  Cable,
  Check,
  Download,
  Edit3,
  Plus,
  Power,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildDevicePortMapCsv,
  getDefaultTotalPortsForCategory,
  IIG_PORT_LINK_TYPES,
  IIG_PORT_SPEED_OPTICS,
  IIG_PORT_STATUSES,
  type IigEngineerDeviceRecord,
  type IigEngineerPortMapping,
  type IigPortLinkType,
  type IigPortSpeedOptic,
  type IigPortStatus,
} from '../utils/iigInfrastructureCatalog';

export interface IigDevicePortMappingDrawerProps {
  device: IigEngineerDeviceRecord;
  portalId: string;
  portalLabel: string;
  engineerIdentity: string;
  onClose: () => void;
  onUpdatePorts: (deviceId: string, nextPorts: IigEngineerPortMapping[]) => void;
}

type LinkTypeFilterOption =
  | 'All'
  | 'Upstream Transit'
  | 'Downstream ISP/Client'
  | 'IXP Peering'
  | 'CDN Cache'
  | 'Internal Backbone / Trunk';

const LINK_FILTER_TABS: readonly { label: string; value: LinkTypeFilterOption }[] = [
  { label: 'All Links', value: 'All' },
  { label: 'Upstream', value: 'Upstream Transit' },
  { label: 'Downstream', value: 'Downstream ISP/Client' },
  { label: 'Peering', value: 'IXP Peering' },
  { label: 'CDN Cache', value: 'CDN Cache' },
  { label: 'Internal Backbone', value: 'Internal Backbone / Trunk' },
];

const PORT_STATUS_BADGE: Record<IigPortStatus, string> = {
  'Up / Active': 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  Down: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  Reserved: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300',
  Maintenance: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
};

const LINK_TYPE_BADGE: Record<IigPortLinkType, string> = {
  'Upstream Transit': 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200',
  'Downstream ISP/Client': 'border-amber-500/30 bg-amber-500/10 text-amber-200',
  'IXP Peering': 'border-violet-500/30 bg-violet-500/10 text-violet-200',
  'CDN Cache': 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200',
  'Internal Backbone / Trunk': 'border-slate-700 bg-slate-800/80 text-slate-200',
};

interface PortFormState {
  portName: string;
  linkType: IigPortLinkType;
  connectedEntity: string;
  peerAsn: string;
  vlanAndSubnet: string;
  speedOptic: IigPortSpeedOptic;
  committedCapacity: string;
  opticalPowerNote: string;
  status: IigPortStatus;
}

const EMPTY_PORT_FORM: PortFormState = {
  portName: '',
  linkType: 'Upstream Transit',
  connectedEntity: '',
  peerAsn: '',
  vlanAndSubnet: '',
  speedOptic: '100G QSFP28',
  committedCapacity: '',
  opticalPowerNote: '',
  status: 'Up / Active',
};

export const IigDevicePortMappingDrawer: React.FC<IigDevicePortMappingDrawerProps> = ({
  device,
  portalId,
  portalLabel,
  engineerIdentity,
  onClose,
  onUpdatePorts,
}) => {
  const ports = useMemo(() => device.ports || [], [device.ports]);
  const totalPortBudget =
    device.totalPorts || getDefaultTotalPortsForCategory(device.category);

  const [linkFilter, setLinkFilter] = useState<LinkTypeFilterOption>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | IigPortStatus>('All');
  const [portSearch, setPortSearch] = useState('');

  // Form open/edit state
  const [formOpen, setFormOpen] = useState(false);
  const [editingPortId, setEditingPortId] = useState<string | null>(null);
  const [formState, setFormState] = useState<PortFormState>(EMPTY_PORT_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  // Inline delete confirm ID (no window.confirm)
  const [confirmDeletePortId, setConfirmDeletePortId] = useState<string | null>(null);

  const activePortCount = useMemo(
    () => ports.filter((p) => p.status === 'Up / Active').length,
    [ports]
  );

  const filteredPorts = useMemo(() => {
    const q = portSearch.trim().toLowerCase();
    return ports.filter((port) => {
      if (linkFilter !== 'All' && port.linkType !== linkFilter) return false;
      if (statusFilter !== 'All' && port.status !== statusFilter) return false;
      if (!q) return true;
      return (
        port.portName.toLowerCase().includes(q) ||
        port.connectedEntity.toLowerCase().includes(q) ||
        (port.peerAsn || '').toLowerCase().includes(q) ||
        port.vlanAndSubnet.toLowerCase().includes(q) ||
        port.speedOptic.toLowerCase().includes(q) ||
        port.committedCapacity.toLowerCase().includes(q)
      );
    });
  }, [ports, linkFilter, statusFilter, portSearch]);

  const openAddPortForm = () => {
    setEditingPortId(null);
    setFormState(EMPTY_PORT_FORM);
    setFormError(null);
    setConfirmDeletePortId(null);
    setFormOpen(true);
  };

  const openEditPortForm = (port: IigEngineerPortMapping) => {
    setEditingPortId(port.id);
    setFormState({
      portName: port.portName,
      linkType: port.linkType,
      connectedEntity: port.connectedEntity,
      peerAsn: port.peerAsn || '',
      vlanAndSubnet: port.vlanAndSubnet,
      speedOptic: port.speedOptic,
      committedCapacity: port.committedCapacity,
      opticalPowerNote: port.opticalPowerNote || '',
      status: port.status,
    });
    setFormError(null);
    setConfirmDeletePortId(null);
    setFormOpen(true);
  };

  const handleSavePort = (e: React.FormEvent) => {
    e.preventDefault();
    const portName = formState.portName.trim();
    const connectedEntity = formState.connectedEntity.trim();

    if (!portName || !connectedEntity) {
      setFormError('Port / Interface Name and Connected Entity / Peer Name are required.');
      return;
    }

    const nextEntry: IigEngineerPortMapping = {
      id: editingPortId || `port-${Date.now()}`,
      portName,
      linkType: formState.linkType,
      connectedEntity,
      peerAsn: formState.peerAsn.trim() || undefined,
      vlanAndSubnet: formState.vlanAndSubnet.trim() || 'Untagged / Point-to-Point',
      speedOptic: formState.speedOptic,
      committedCapacity: formState.committedCapacity.trim() || 'Unmetered / Best Effort',
      opticalPowerNote: formState.opticalPowerNote.trim() || undefined,
      status: formState.status,
      updatedBy: engineerIdentity,
      updatedAt: new Date().toISOString(),
    };

    const nextPorts = editingPortId
      ? ports.map((p) => (p.id === editingPortId ? nextEntry : p))
      : [nextEntry, ...ports];

    onUpdatePorts(device.id, nextPorts);
    setFormOpen(false);
    setEditingPortId(null);
    setFormError(null);
  };

  const handleTogglePortUpDown = (portId: string) => {
    const nextPorts = ports.map((p) => {
      if (p.id !== portId) return p;
      const toggled: IigPortStatus = p.status === 'Up / Active' ? 'Down' : 'Up / Active';
      return {
        ...p,
        status: toggled,
        updatedBy: engineerIdentity,
        updatedAt: new Date().toISOString(),
      };
    });
    onUpdatePorts(device.id, nextPorts);
  };

  const handleDeletePort = (portId: string) => {
    const nextPorts = ports.filter((p) => p.id !== portId);
    onUpdatePorts(device.id, nextPorts);
    setConfirmDeletePortId(null);
    if (editingPortId === portId) {
      setFormOpen(false);
      setEditingPortId(null);
    }
  };

  const handleExportDevicePortsCsv = () => {
    const csvContent = buildDevicePortMapCsv(device, portalId, portalLabel);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeHost = device.hostname.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `${safeHost}-port-map-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="port-mapping-drawer-title"
    >
      {/* Clickable backdrop area */}
      <div className="hidden flex-1 sm:block" onClick={onClose} aria-hidden="true" />

      {/* Slide-over Port Mapping Drawer */}
      <div className="flex h-full w-full max-w-4xl flex-col border-l border-slate-800 bg-[#080d1a] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex flex-col gap-3 border-b border-slate-800 bg-[#0c111e] px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span className="inline-flex items-center gap-1 text-cyan-300 font-semibold">
                <Cable className="h-3.5 w-3.5" />
                <span>Interface / Port Mapping</span>
              </span>
              <span className="text-slate-600">·</span>
              <span className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-bold tabular-nums text-amber-300">
                {ports.length} / {totalPortBudget} Ports Mapped
              </span>
              <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-bold tabular-nums text-emerald-300">
                {activePortCount} Up / Active
              </span>
            </div>
            <h5
              id="port-mapping-drawer-title"
              className="font-mono text-base font-bold text-white sm:text-lg truncate"
            >
              {device.hostname} — {device.vendorModel}
            </h5>
            <p className="text-xs text-slate-400 truncate">
              {device.popLocation} · Portal:{' '}
              <span className="font-mono text-slate-300">{portalId}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportDevicePortsCsv}
              disabled={ports.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV Export</span>
            </button>

            <button
              type="button"
              onClick={openAddPortForm}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>+ Add Port</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Interface / Port Mapping drawer"
              className="rounded-xl border border-slate-700 bg-[#060a14] p-2 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* + ADD / EDIT PORT MANUAL FORM */}
          {formOpen && (
            <form
              onSubmit={handleSavePort}
              noValidate
              className="rounded-2xl border border-amber-500/35 bg-[#0c111e] p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                    System Engineer Interface Provisioning
                  </p>
                  <h6 className="text-sm font-bold text-white">
                    {editingPortId ? 'Edit Mapped Port / Interface' : '+ Add New Port Mapping'}
                  </h6>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setFormError(null);
                  }}
                  aria-label="Cancel port form"
                  className="rounded-lg border border-slate-800 bg-[#060a14] p-1.5 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                {/* 1. Port / Interface Name */}
                <div className="space-y-1">
                  <label htmlFor="port-name" className="font-semibold text-slate-200">
                    Port / Interface Name <span className="text-amber-300">*</span>
                  </label>
                  <input
                    id="port-name"
                    type="text"
                    required
                    value={formState.portName}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, portName: e.target.value }))
                    }
                    placeholder="e.g., et-0/0/1, 100GE1/0/4"
                    className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white placeholder:font-sans placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                {/* 2. Direction / Link Type */}
                <div className="space-y-1">
                  <label htmlFor="port-link-type" className="font-semibold text-slate-200">
                    Direction / Link Type
                  </label>
                  <select
                    id="port-link-type"
                    value={formState.linkType}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        linkType: e.target.value as IigPortLinkType,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                  >
                    {IIG_PORT_LINK_TYPES.map((lt) => (
                      <option key={lt} value={lt}>
                        {lt}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 3. Connected Entity / Peer Name */}
                <div className="space-y-1">
                  <label htmlFor="port-peer" className="font-semibold text-slate-200">
                    Connected Entity / Peer Name <span className="text-amber-300">*</span>
                  </label>
                  <input
                    id="port-peer"
                    type="text"
                    required
                    value={formState.connectedEntity}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, connectedEntity: e.target.value }))
                    }
                    placeholder="e.g., NTT Singapore, ABC ISP"
                    className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                {/* 4. Peer ASN (optional) */}
                <div className="space-y-1">
                  <label
                    htmlFor="port-asn"
                    className="flex items-center justify-between font-semibold text-slate-200"
                  >
                    <span>Peer ASN</span>
                    <span className="font-normal text-slate-400">Optional</span>
                  </label>
                  <input
                    id="port-asn"
                    type="text"
                    value={formState.peerAsn}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, peerAsn: e.target.value }))
                    }
                    placeholder="e.g., AS2914"
                    className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white placeholder:font-sans placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                {/* 5. VLAN ID & Interface IP / Subnet */}
                <div className="space-y-1 sm:col-span-2 lg:col-span-2">
                  <label htmlFor="port-vlan" className="font-semibold text-slate-200">
                    VLAN ID &amp; Interface IP / Subnet
                  </label>
                  <input
                    id="port-vlan"
                    type="text"
                    value={formState.vlanAndSubnet}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, vlanAndSubnet: e.target.value }))
                    }
                    placeholder="e.g., VLAN 405 | 103.x.x.1/30"
                    className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white placeholder:font-sans placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                {/* 6. Port Speed & Optic Type */}
                <div className="space-y-1">
                  <label htmlFor="port-speed" className="font-semibold text-slate-200">
                    Port Speed &amp; Optic Type
                  </label>
                  <select
                    id="port-speed"
                    value={formState.speedOptic}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        speedOptic: e.target.value as IigPortSpeedOptic,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                  >
                    {IIG_PORT_SPEED_OPTICS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 7. Committed / Allocated Capacity */}
                <div className="space-y-1">
                  <label htmlFor="port-capacity" className="font-semibold text-slate-200">
                    Committed / Allocated Capacity
                  </label>
                  <input
                    id="port-capacity"
                    type="text"
                    value={formState.committedCapacity}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, committedCapacity: e.target.value }))
                    }
                    placeholder="e.g., 20 Gbps"
                    className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white placeholder:font-sans placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                {/* 8. Optical Rx/Tx Power Note */}
                <div className="space-y-1">
                  <label
                    htmlFor="port-optical-power"
                    className="flex items-center justify-between font-semibold text-slate-200"
                  >
                    <span>Optical Rx/Tx Power Note</span>
                    <span className="font-normal text-slate-400">Optional</span>
                  </label>
                  <input
                    id="port-optical-power"
                    type="text"
                    value={formState.opticalPowerNote}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, opticalPowerNote: e.target.value }))
                    }
                    placeholder="e.g., -4.2 dBm"
                    className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white placeholder:font-sans placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                {/* 9. Port Status */}
                <div className="space-y-1">
                  <label htmlFor="port-status" className="font-semibold text-slate-200">
                    Port Status
                  </label>
                  <select
                    id="port-status"
                    value={formState.status}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        status: e.target.value as IigPortStatus,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                  >
                    {IIG_PORT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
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
                  onClick={() => {
                    setFormOpen(false);
                    setFormError(null);
                  }}
                  className="rounded-xl border border-slate-700 bg-[#060a14] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
                >
                  {editingPortId ? 'Update Port Mapping' : 'Save Port Mapping'}
                </button>
              </div>
            </form>
          )}

          {/* Filter & Search Bar inside Drawer */}
          <div className="space-y-3 rounded-xl border border-slate-800 bg-[#0c111e] p-3.5">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={portSearch}
                  onChange={(e) => setPortSearch(e.target.value)}
                  placeholder="Filter ports by interface, peer, ASN, VLAN, or IP..."
                  aria-label="Search mapped ports"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] pl-9 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="port-status-filter"
                  className="text-[11px] font-semibold text-slate-400 whitespace-nowrap"
                >
                  Status:
                </label>
                <select
                  id="port-status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'All' | IigPortStatus)}
                  className="rounded-lg border border-slate-700 bg-[#060a14] px-2.5 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                >
                  <option value="All">All Statuses</option>
                  {IIG_PORT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {LINK_FILTER_TABS.map((tab) => {
                const isActive = linkFilter === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setLinkFilter(tab.value)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-800 bg-[#060a14] text-slate-400 hover:border-slate-600 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Configured Port Entries List / Sub-table */}
          {filteredPorts.length > 0 ? (
            <div className="space-y-3">
              {filteredPorts.map((port) => {
                const isUp = port.status === 'Up / Active';
                const confirmingDelete = confirmDeletePortId === port.id;

                return (
                  <div
                    key={port.id}
                    className="rounded-xl border border-slate-800 bg-[#0c111e] p-4 space-y-3 transition hover:border-slate-700"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold text-white">
                            {port.portName}
                          </span>
                          <span
                            className={`rounded border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                              LINK_TYPE_BADGE[port.linkType]
                            }`}
                          >
                            {port.linkType}
                          </span>
                          <span className="rounded border border-slate-700 bg-[#060a14] px-2 py-0.5 font-mono text-[10px] text-slate-300 whitespace-nowrap">
                            {port.speedOptic}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-cyan-200">
                            {port.connectedEntity}
                          </span>
                          {port.peerAsn && (
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                              {port.peerAsn}
                            </span>
                          )}
                        </div>
                      </div>

                      <span
                        className={`self-start rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold whitespace-nowrap shrink-0 ${
                          PORT_STATUS_BADGE[port.status]
                        }`}
                      >
                        {port.status}
                      </span>
                    </div>

                    <dl className="grid gap-2 rounded-lg border border-slate-800/80 bg-[#060a14] p-3 text-xs sm:grid-cols-3">
                      <div className="space-y-0.5">
                        <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          VLAN &amp; Interface IP
                        </dt>
                        <dd className="font-mono text-[11px] text-slate-200 break-all">
                          {port.vlanAndSubnet || 'Unassigned'}
                        </dd>
                      </div>

                      <div className="space-y-0.5">
                        <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Allocated Capacity
                        </dt>
                        <dd className="font-mono text-[11px] font-bold tabular-nums text-amber-300">
                          {port.committedCapacity || 'Best Effort'}
                        </dd>
                      </div>

                      <div className="space-y-0.5">
                        <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Optical Rx/Tx Power
                        </dt>
                        <dd className="font-mono text-[11px] tabular-nums text-emerald-300">
                          {port.opticalPowerNote || 'Not Measured'}
                        </dd>
                      </div>
                    </dl>

                    {/* Row Actions: Toggle Up/Down, Edit, Delete */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleTogglePortUpDown(port.id)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                            isUp
                              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200 hover:border-rose-400/50 hover:text-rose-200'
                              : 'border-slate-700 bg-[#060a14] text-cyan-300 hover:border-emerald-400 hover:text-emerald-200'
                          }`}
                        >
                          <Power className="h-3 w-3" />
                          <span>{isUp ? 'Set Down' : 'Set Up / Active'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditPortForm(port)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#060a14] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:border-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                      </div>

                      {confirmingDelete ? (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-rose-300">Remove interface?</span>
                          <button
                            type="button"
                            onClick={() => handleDeletePort(port.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-500 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-400 cursor-pointer"
                          >
                            <Check className="h-3 w-3" />
                            <span>Confirm</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePortId(null)}
                            className="rounded-lg border border-slate-700 bg-[#060a14] px-2 py-1 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePortId(port.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#060a14] px-2.5 py-1 text-[11px] font-semibold text-slate-400 transition hover:border-rose-500/50 hover:text-rose-300 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-800 bg-[#0c111e] px-6 py-10 text-center space-y-3">
              <Activity className="mx-auto h-6 w-6 text-slate-500" />
              <p className="text-xs text-slate-400">
                {ports.length === 0
                  ? `No interfaces mapped yet on ${device.hostname}. Click "+ Add Port" to document upstream, peering, or client handoffs.`
                  : 'No ports match your current link type, status, or search filter.'}
              </p>
              {ports.length === 0 ? (
                <button
                  type="button"
                  onClick={openAddPortForm}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>+ Add First Port</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setLinkFilter('All');
                    setStatusFilter('All');
                    setPortSearch('');
                  }}
                  className="rounded-lg border border-slate-700 bg-[#060a14] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500 cursor-pointer"
                >
                  Clear Port Filters
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
