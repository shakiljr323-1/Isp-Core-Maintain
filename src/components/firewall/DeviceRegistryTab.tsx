import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Code2,
  Edit3,
  Plus,
  RefreshCw,
  Server,
  ShieldAlert,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { FIREWALL_VENDOR_ADAPTERS } from './firewallAdapters';
import type { FirewallDevice } from './types';

interface DeviceRegistryTabProps {
  devices: FirewallDevice[];
  testingDeviceId: string | null;
  onAddDevice: () => void;
  onEditDevice: (device: FirewallDevice) => void;
  onTestDevice: (device: FirewallDevice) => Promise<void>;
  onRequestDeleteDevice: (device: FirewallDevice) => void;
}

export const DeviceRegistryTab: React.FC<DeviceRegistryTabProps> = ({
  devices,
  testingDeviceId,
  onAddDevice,
  onEditDevice,
  onTestDevice,
  onRequestDeleteDevice,
}) => {
  const [expandedDriverId, setExpandedDriverId] = useState<string | null>(null);

  return (
    <div className="space-y-5">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-white">Managed Firewall Appliances</h3>
          <p className="text-xs text-slate-400">
            Add unlimited multi-vendor firewalls across POPs and upstream edges. Each device syncs independently via its vendor driver.
          </p>
        </div>
        <button
          type="button"
          onClick={onAddDevice}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add Firewall Device</span>
        </button>
      </div>

      {/* Empty State */}
      {devices.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#090f1d] p-10 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-800 bg-[#0d1527] text-slate-400">
            <Server className="h-5 w-5" />
          </div>
          <h4 className="text-sm font-semibold text-white">No Firewall Appliances Registered</h4>
          <p className="mx-auto max-w-md text-xs text-slate-400">
            Add your first OPNsense, FortiGate, pfSense, MikroTik RouterOS v7, Cisco, Juniper, Linux nftables, or Custom REST/SSH firewall to begin automated DDoS mitigation.
          </p>
          <button
            type="button"
            onClick={onAddDevice}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add First Firewall</span>
          </button>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {devices.map((device) => {
            const adapter = FIREWALL_VENDOR_ADAPTERS[device.vendor];
            const isTesting = testingDeviceId === device.id;
            const sessionPct = Math.min(
              100,
              Math.round((device.activeSessions / Math.max(1, device.maxSessions)) * 100)
            );
            const isDriverExpanded = expandedDriverId === device.id;
            const blockPreview = adapter.buildBlockPreview(device, '45.133.1.84');

            return (
              <div
                key={device.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-800/90 bg-[#090f1d] p-5 transition hover:border-slate-700"
              >
                <div className="space-y-4">
                  {/* Top Row: Name, Status & Actions */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className="font-semibold text-amber-300">{adapter.label}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {device.connectionMode === 'local_bridge' ? 'Local Bridge Agent' : 'Direct REST API'}
                        </span>
                      </div>
                      <h4 className="truncate text-lg font-bold text-white">{device.name}</h4>
                      <p className="text-xs text-slate-400">{device.role}</p>
                    </div>

                    <div className="shrink-0 text-right">
                      <div
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          device.status === 'Online'
                            ? 'text-emerald-400'
                            : device.status === 'Degraded'
                              ? 'text-amber-300'
                              : 'text-rose-400'
                        }`}
                      >
                        {device.status === 'Online' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : device.status === 'Degraded' ? (
                          <ShieldAlert className="h-3.5 w-3.5" />
                        ) : (
                          <WifiOff className="h-3.5 w-3.5" />
                        )}
                        <span>{device.status}</span>
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
                        {device.status === 'Online' ? `${device.latencyMs} ms` : 'Unreachable'}
                      </div>
                    </div>
                  </div>

                  {/* Technical Specification Strip */}
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-y border-slate-800/80 py-3 text-xs sm:grid-cols-3">
                    <div>
                      <div className="text-[11px] text-slate-500">Endpoint</div>
                      <div className="font-mono text-slate-200 tabular-nums">
                        {device.host}:{device.port}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Block List / Group</div>
                      <div className="truncate font-mono text-amber-200">{device.addressListName}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Auth Mode</div>
                      <div className="truncate font-mono text-slate-300">
                        {device.credentialsSummary.configured ? device.credentialsSummary.maskedHint : 'Not set'}
                      </div>
                    </div>
                    <div className="col-span-2 sm:col-span-3">
                      <div className="text-[11px] text-slate-500">Detected Firmware</div>
                      <div className="truncate font-mono text-slate-200">{device.firmwareVersion}</div>
                    </div>
                  </div>

                  {/* Telemetry Bars */}
                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>CPU Load</span>
                        <span className="font-mono font-semibold tabular-nums text-slate-200">
                          {device.cpuLoadPct}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full ${
                            device.cpuLoadPct > 80
                              ? 'bg-rose-500'
                              : device.cpuLoadPct > 55
                                ? 'bg-amber-400'
                                : 'bg-emerald-400'
                          }`}
                          style={{ width: `${Math.min(100, device.cpuLoadPct)}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>Sessions</span>
                        <span className="font-mono font-semibold tabular-nums text-slate-200">
                          {sessionPct}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-sky-400"
                          style={{ width: `${sessionPct}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">Dropped Traffic</div>
                      <div className="mt-1 font-mono text-xs font-semibold tabular-nums text-rose-300">
                        {device.droppedPps.toLocaleString()} pps
                      </div>
                    </div>
                  </div>

                  {/* Capabilities (Clean Unboxed Text Metadata) */}
                  <div className="text-[11px] leading-relaxed text-slate-400">
                    <span className="font-medium text-slate-300">Capabilities: </span>
                    {device.capabilities.join(' · ')}
                  </div>

                  {/* Optional Driver Command Inspection */}
                  {isDriverExpanded && (
                    <div className="space-y-2 rounded-xl border border-slate-800 bg-[#050811] p-3">
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span className="font-medium text-slate-200">Adapter Block Dispatch Preview</span>
                        <span className="font-mono">{blockPreview.transport}</span>
                      </div>
                      <div className="overflow-x-auto font-mono text-[11px] text-amber-200">
                        {blockPreview.endpointOrCommand}
                      </div>
                      {blockPreview.payload && (
                        <pre className="overflow-x-auto font-mono text-[11px] text-slate-300">
                          {blockPreview.payload}
                        </pre>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-4">
                  <button
                    type="button"
                    disabled={isTesting}
                    onClick={() => void onTestDevice(device)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    {isTesting ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Activity className="h-3.5 w-3.5" />
                    )}
                    <span>{isTesting ? 'Probing...' : 'Test Connection & Fetch Capabilities'}</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setExpandedDriverId(isDriverExpanded ? null : device.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white cursor-pointer"
                      title="Inspect generated driver command"
                    >
                      <Code2 className="h-3.5 w-3.5" />
                      <span>Driver</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditDevice(device)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteDevice(device)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/15 cursor-pointer"
                      aria-label={`Remove ${device.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
