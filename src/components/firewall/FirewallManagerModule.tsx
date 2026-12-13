import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Flame,
  Plus,
  Radio,
  Server,
  Shield,
  Terminal,
} from 'lucide-react';
import { ispApi } from '../../api/client';
import type {
  BlacklistDuration,
  BlacklistReason,
  DdosShieldConfig,
  FirewallDevice,
  FirewallOverviewPayload,
  SaveFirewallDevicePayload,
} from './types';
import { DdosMitigationTab } from './DdosMitigationTab';
import { DeviceRegistryTab } from './DeviceRegistryTab';
import { BlacklistManagerTab } from './BlacklistManagerTab';
import { ThreatAlertFeedTab } from './ThreatAlertFeedTab';
import { FirewallBridgeSetupTab } from './FirewallBridgeSetupTab';
import { FirewallDeviceModal } from './FirewallDeviceModal';

type FirewallTab = 'ddos' | 'devices' | 'blacklist' | 'threats' | 'bridge';

interface FirewallManagerModuleProps {
  token: string;
  onToast?: (msg: string) => void;
}

type ConfirmActionState =
  | {
      kind: 'delete-device';
      device: FirewallDevice;
    }
  | {
      kind: 'global-block';
      cidr: string;
      duration: BlacklistDuration;
      reason: BlacklistReason;
      activeCount: number;
    }
  | null;

export const FirewallManagerModule: React.FC<FirewallManagerModuleProps> = ({
  token,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<FirewallTab>('ddos');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('ALL');
  const [overview, setOverview] = useState<FirewallOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Action states
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState<FirewallDevice | null>(null);
  const [savingDevice, setSavingDevice] = useState(false);
  const [testingDeviceId, setTestingDeviceId] = useState<string | null>(null);
  const [savingShield, setSavingShield] = useState(false);
  const [blacklistBusy, setBlacklistBusy] = useState(false);
  const [simulatingThreat, setSimulatingThreat] = useState(false);
  const [savingBridge, setSavingBridge] = useState(false);
  const [testingBridge, setTestingBridge] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ConfirmActionState>(null);

  const loadOverview = useCallback(
    async (deviceFilter = selectedDeviceId) => {
      setLoading(true);
      setLoadError(null);
      try {
        const data = await ispApi.getFirewallOverview(token, deviceFilter);
        setOverview(data);
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Unable to load Firewall & DDoS Manager.');
      } finally {
        setLoading(false);
      }
    },
    [token, selectedDeviceId]
  );

  useEffect(() => {
    void loadOverview(selectedDeviceId);
  }, [selectedDeviceId, loadOverview]);

  const handleSaveDevice = async (payload: SaveFirewallDevicePayload) => {
    setSavingDevice(true);
    try {
      const res = await ispApi.saveFirewallDevice(token, payload);
      setOverview(res.overview);
      onToast?.(res.message);
    } finally {
      setSavingDevice(false);
    }
  };

  const handleTestDevice = async (device: FirewallDevice) => {
    setTestingDeviceId(device.id);
    try {
      const res = await ispApi.testFirewallDevice(token, device.id);
      setOverview(res.overview);
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Device connection test failed.');
    } finally {
      setTestingDeviceId(null);
    }
  };

  const handleSaveShield = async (deviceId: string, config: DdosShieldConfig) => {
    setSavingShield(true);
    try {
      const res = await ispApi.updateFirewallDdosShield(token, deviceId, config);
      setOverview(res.overview);
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Failed to update DDoS shield rules.');
    } finally {
      setSavingShield(false);
    }
  };

  const executeBlockIp = async (payload: {
    cidr: string;
    targetScope: 'ALL' | string;
    duration: BlacklistDuration;
    reason: BlacklistReason;
  }) => {
    setBlacklistBusy(true);
    try {
      const res = await ispApi.blockFirewallIp(token, payload);
      setOverview(res.overview);
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Failed to push IP block rule.');
    } finally {
      setBlacklistBusy(false);
    }
  };

  const handleRequestBlockIp = (payload: {
    cidr: string;
    targetScope: 'ALL' | string;
    duration: BlacklistDuration;
    reason: BlacklistReason;
  }) => {
    if (payload.targetScope === 'ALL') {
      const activeCount = (overview?.devices || []).filter((d) => d.status !== 'Offline').length;
      setConfirmAction({
        kind: 'global-block',
        cidr: payload.cidr,
        duration: payload.duration,
        reason: payload.reason,
        activeCount,
      });
      return;
    }
    void executeBlockIp(payload);
  };

  const handleExtendBlacklist = async (entryId: string, duration: BlacklistDuration) => {
    setBlacklistBusy(true);
    try {
      const res = await ispApi.extendFirewallBlacklist(token, entryId, duration);
      setOverview(res.overview);
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Failed to extend block rule.');
    } finally {
      setBlacklistBusy(false);
    }
  };

  const handleUnblockBlacklist = async (entryId: string) => {
    setBlacklistBusy(true);
    try {
      const res = await ispApi.unblockFirewallIp(token, entryId);
      setOverview(res.overview);
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Failed to unblock IP.');
    } finally {
      setBlacklistBusy(false);
    }
  };

  const handleSimulateThreat = async () => {
    setSimulatingThreat(true);
    try {
      const res = await ispApi.simulateFirewallThreat(token, selectedDeviceId);
      setOverview(res.overview);
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Failed to capture threat sample.');
    } finally {
      setSimulatingThreat(false);
    }
  };

  const handleSaveBridgeConfig = async (patch: {
    bridgeUrl?: string;
    syslogUdpPort?: number;
    portalWebhookUrl?: string;
    allowInsecureLanTls?: boolean;
    rotateSecret?: boolean;
  }) => {
    setSavingBridge(true);
    try {
      const res = await ispApi.updateFirewallBridgeConfig(token, patch);
      setOverview((prev) => (prev ? { ...prev, bridgeConfig: res.bridgeConfig } : prev));
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Failed to update bridge configuration.');
    } finally {
      setSavingBridge(false);
    }
  };

  const handleTestBridge = async (overrideUrl?: string) => {
    setTestingBridge(true);
    try {
      const res = await ispApi.testFirewallBridge(token, overrideUrl);
      setOverview((prev) => (prev ? { ...prev, bridgeConfig: res.bridgeConfig } : prev));
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Bridge connectivity test failed.');
    } finally {
      setTestingBridge(false);
    }
  };

  const handleConfirmDestructive = async () => {
    if (!confirmAction) return;
    const action = confirmAction;
    setConfirmAction(null);

    if (action.kind === 'delete-device') {
      try {
        const res = await ispApi.deleteFirewallDevice(token, action.device.id);
        setOverview(res.overview);
        if (selectedDeviceId === action.device.id) setSelectedDeviceId('ALL');
        onToast?.(res.message);
      } catch (err) {
        onToast?.(err instanceof Error ? err.message : 'Unable to remove firewall device.');
      }
      return;
    }

    if (action.kind === 'global-block') {
      await executeBlockIp({
        cidr: action.cidr,
        targetScope: 'ALL',
        duration: action.duration,
        reason: action.reason,
      });
    }
  };

  const devices = overview?.devices || [];

  return (
    <div className="neu-obsidian-canvas rounded-3xl p-4 sm:p-6 lg:p-7 space-y-6">
      {/* Header & Global Device Filter */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
              <Flame className="h-3.5 w-3.5" />
              <span>Multi-Vendor Perimeter Security &amp; DDoS Shield</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-300 tabular-nums">
              {overview ? `${overview.summary.onlineDevices}/${overview.summary.totalDevices} Online` : 'Loading...'}
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={
                overview?.bridgeConfig.status === 'Connected'
                  ? 'font-mono text-emerald-400'
                  : overview?.bridgeConfig.status === 'Offline'
                    ? 'font-mono text-rose-400'
                    : 'font-mono text-amber-300'
              }
            >
              Bridge: {overview?.bridgeConfig.status || 'Sandbox'}
            </span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            Universal Multi-Vendor Firewall &amp; DDoS Protection
          </h2>
        </div>

        {/* Device Filter + Quick Add */}
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedDeviceId}
            onChange={(e) => setSelectedDeviceId(e.target.value)}
            aria-label="Filter telemetry and logs by firewall appliance"
            className="rounded-xl border border-slate-800 bg-[#060a14] px-3.5 py-2 text-xs font-medium text-slate-200 focus:border-amber-400 focus:outline-none"
          >
            <option value="ALL">All Firewalls ({devices.length})</option>
            {devices.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.host})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setEditingDevice(null);
              setDeviceModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Firewall</span>
          </button>
        </div>
      </div>

      {/* Segmented Navigation Bar */}
      <div
        className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-[#060a14] p-1"
        role="tablist"
        aria-label="Firewall Manager sections"
      >
        {(
          [
            { id: 'ddos', label: 'DDoS Control Center', icon: Shield },
            { id: 'devices', label: `Firewalls (${devices.length})`, icon: Server },
            { id: 'blacklist', label: `IP Blacklist (${overview?.blacklist.length || 0})`, icon: Ban },
            { id: 'threats', label: 'Threat & IPS Feed', icon: Radio },
            { id: 'bridge', label: 'Bridge Setup', icon: Terminal },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                active ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Content Body */}
      {loadError ? (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-rose-200">Unable to load Firewall Manager</h3>
            <p className="text-xs text-rose-300/90">{loadError}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadOverview(selectedDeviceId)}
            className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : loading && !overview ? (
        <div className="grid gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-800/50" />
          ))}
        </div>
      ) : overview ? (
        <>
          {activeTab === 'ddos' && (
            <DdosMitigationTab
              summary={overview.summary}
              devices={overview.devices}
              selectedDeviceId={selectedDeviceId}
              onSelectDeviceId={setSelectedDeviceId}
              savingShield={savingShield}
              onSaveShield={handleSaveShield}
            />
          )}

          {activeTab === 'devices' && (
            <DeviceRegistryTab
              devices={overview.devices}
              testingDeviceId={testingDeviceId}
              onAddDevice={() => {
                setEditingDevice(null);
                setDeviceModalOpen(true);
              }}
              onEditDevice={(dev) => {
                setEditingDevice(dev);
                setDeviceModalOpen(true);
              }}
              onTestDevice={handleTestDevice}
              onRequestDeleteDevice={(dev) => setConfirmAction({ kind: 'delete-device', device: dev })}
            />
          )}

          {activeTab === 'blacklist' && (
            <BlacklistManagerTab
              devices={overview.devices}
              entries={overview.blacklist}
              busy={blacklistBusy}
              onRequestBlockIp={handleRequestBlockIp}
              onExtendEntry={handleExtendBlacklist}
              onUnblockEntry={handleUnblockBlacklist}
            />
          )}

          {activeTab === 'threats' && (
            <ThreatAlertFeedTab
              threats={overview.threats}
              simulating={simulatingThreat}
              onSimulateThreat={handleSimulateThreat}
              onQuickBlockAttacker={(ip, reason) =>
                handleRequestBlockIp({
                  cidr: ip,
                  targetScope: 'ALL',
                  duration: '24 Hours',
                  reason,
                })
              }
            />
          )}

          {activeTab === 'bridge' && (
            <FirewallBridgeSetupTab
              bridgeConfig={overview.bridgeConfig}
              devices={overview.devices}
              saving={savingBridge}
              testing={testingBridge}
              onSaveBridgeConfig={handleSaveBridgeConfig}
              onTestBridge={handleTestBridge}
            />
          )}
        </>
      ) : null}

      {/* Add / Edit Multi-Vendor Firewall Modal */}
      <FirewallDeviceModal
        open={deviceModalOpen}
        editingDevice={editingDevice}
        saving={savingDevice}
        onClose={() => {
          setDeviceModalOpen(false);
          setEditingDevice(null);
        }}
        onSave={handleSaveDevice}
      />

      {/* Destructive Action Confirmation Modal */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#090f1d] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white">
                  {confirmAction.kind === 'delete-device'
                    ? `Remove ${confirmAction.device.name}?`
                    : `Block ${confirmAction.cidr} Globally?`}
                </h3>
                <p className="text-xs leading-relaxed text-slate-400">
                  {confirmAction.kind === 'delete-device'
                    ? `This removes ${confirmAction.device.name} (${confirmAction.device.host}) from the Firewall Registry and stops future blacklist syncs to it.`
                    : `This will immediately push ${confirmAction.cidr} to all ${confirmAction.activeCount} active firewall appliances (${confirmAction.duration} · ${confirmAction.reason}). Verify this IP is not a core gateway or customer NAT pool.`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:border-slate-500 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDestructive()}
                className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400 cursor-pointer"
              >
                {confirmAction.kind === 'delete-device' ? 'Remove Appliance' : 'Confirm Global Block'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
