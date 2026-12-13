import React, { useEffect, useState } from 'react';
import {
  Activity,
  Ban,
  Cpu,
  Globe,
  Radio,
  Save,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { FIREWALL_VENDOR_ADAPTERS } from './firewallAdapters';
import type { DdosShieldConfig, FirewallDevice, FirewallTelemetrySummary } from './types';

interface DdosMitigationTabProps {
  summary: FirewallTelemetrySummary;
  devices: FirewallDevice[];
  selectedDeviceId: string;
  onSelectDeviceId: (id: string) => void;
  savingShield: boolean;
  onSaveShield: (deviceId: string, config: DdosShieldConfig) => Promise<void>;
}

export const DdosMitigationTab: React.FC<DdosMitigationTabProps> = ({
  summary,
  devices,
  selectedDeviceId,
  onSelectDeviceId,
  savingShield,
  onSaveShield,
}) => {
  const activeDevice =
    selectedDeviceId !== 'ALL'
      ? devices.find((d) => d.id === selectedDeviceId) || devices[0]
      : devices[0];

  const [draft, setDraft] = useState<DdosShieldConfig | null>(activeDevice?.ddosShield || null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (activeDevice) {
      setDraft({ ...activeDevice.ddosShield });
      setDirty(false);
    } else {
      setDraft(null);
      setDirty(false);
    }
  }, [activeDevice?.id, activeDevice?.updatedAt]);

  const updateField = <K extends keyof DdosShieldConfig>(key: K, value: DdosShieldConfig[K]) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
    setDirty(true);
  };

  const handleSave = async () => {
    if (!activeDevice || !draft) return;
    await onSaveShield(activeDevice.id, draft);
    setDirty(false);
  };

  return (
    <div className="space-y-6">
      {/* 4 Live Security & DDoS Telemetry Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Mitigated Attacks</span>
            <ShieldAlert className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
            {summary.activeMitigatedAttacks}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {summary.onlineDevices} of {summary.totalDevices} firewalls actively scrubbing
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Dropped PPS</span>
            <Activity className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-300">
            {summary.droppedPps.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Packets/sec dropped at edge RAW &amp; IPS filters
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Blocked IPs Count</span>
            <Ban className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
            {summary.blockedIpsCount.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Active IPv4 hosts &amp; CIDR subnets in drop tables
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Avg Firewall CPU / Sessions</span>
            <Cpu className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-white">
              {summary.avgCpuLoadPct}%
            </span>
            <span className="font-mono text-xs tabular-nums text-slate-400">
              · {(summary.totalActiveSessions / 1000).toFixed(1)}k sess
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full ${
                summary.avgCpuLoadPct > 80
                  ? 'bg-rose-500'
                  : summary.avgCpuLoadPct > 55
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
              }`}
              style={{ width: `${Math.min(100, summary.avgCpuLoadPct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* DDoS Shield & Auto-Mitigation Rules Panel */}
      {!activeDevice || !draft ? (
        <div className="rounded-2xl border border-slate-800 bg-[#090f1d] p-8 text-center text-sm text-slate-400">
          Add at least one firewall appliance in the Device Registry to configure DDoS Shield &amp; Auto-Mitigation policies.
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span className="font-semibold text-emerald-300">Per-Firewall Auto-Mitigation Policy</span>
                <span aria-hidden="true">·</span>
                <span>{FIREWALL_VENDOR_ADAPTERS[activeDevice.vendor].label}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{activeDevice.host}</span>
              </div>
              <h3 className="text-base font-bold text-white">
                DDoS Shield Rules · {activeDevice.name}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {devices.length > 1 && (
                <select
                  value={activeDevice.id}
                  onChange={(e) => onSelectDeviceId(e.target.value)}
                  aria-label="Choose firewall to edit DDoS Shield policy"
                  className="rounded-xl border border-slate-700 bg-[#060a14] px-3 py-2 text-xs font-medium text-slate-200 focus:border-amber-400 focus:outline-none"
                >
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({FIREWALL_VENDOR_ADAPTERS[d.vendor].shortLabel})
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                disabled={savingShield || !dirty}
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-45 whitespace-nowrap cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingShield ? 'Pushing Policy...' : dirty ? 'Save & Push Rules' : 'Policy Synced'}</span>
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* 1. SYN Flood Protection */}
            <div className="rounded-xl border border-slate-800/90 bg-[#060a14] p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                    <ShieldCheck className="h-4 w-4 text-amber-300" />
                    <span>SYN Flood Protection</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Activates SYN cookies / SYN proxy once half-open TCP handshake rate exceeds threshold.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.synFloodEnabled}
                  onClick={() => updateField('synFloodEnabled', !draft.synFloodEnabled)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer ${
                    draft.synFloodEnabled ? 'bg-emerald-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                      draft.synFloodEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-400">SYN Trigger Threshold (PPS)</span>
                <input
                  type="number"
                  min={100}
                  max={5000000}
                  disabled={!draft.synFloodEnabled}
                  value={draft.synFloodPpsThreshold}
                  onChange={(e) => updateField('synFloodPpsThreshold', Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2 font-mono text-xs tabular-nums text-white disabled:opacity-50 focus:border-amber-400 focus:outline-none"
                />
              </label>
            </div>

            {/* 2. UDP Amplification Shield */}
            <div className="rounded-xl border border-slate-800/90 bg-[#060a14] p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                    <Radio className="h-4 w-4 text-sky-400" />
                    <span>UDP Amplification Shield</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Drops spoofed DNS, NTP monlist, SSDP, and Memcached reflection bursts at ingress.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.udpAmplificationEnabled}
                  onClick={() => updateField('udpAmplificationEnabled', !draft.udpAmplificationEnabled)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer ${
                    draft.udpAmplificationEnabled ? 'bg-emerald-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                      draft.udpAmplificationEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-400">Protected UDP Ports (DNS/NTP/SSDP)</span>
                <input
                  type="text"
                  disabled={!draft.udpAmplificationEnabled}
                  value={draft.udpProtectedPorts}
                  onChange={(e) => updateField('udpProtectedPorts', e.target.value)}
                  placeholder="53, 123, 1900, 11211"
                  className="w-full rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2 font-mono text-xs text-white disabled:opacity-50 focus:border-amber-400 focus:outline-none"
                />
              </label>
            </div>

            {/* 3. ICMP Flood Rate-Limiting */}
            <div className="rounded-xl border border-slate-800/90 bg-[#060a14] p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                    <Activity className="h-4 w-4 text-emerald-400" />
                    <span>ICMP Flood Rate-Limiting</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Preserves NOC ping diagnostics while capping ping floods and fragmented echo packets.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.icmpFloodEnabled}
                  onClick={() => updateField('icmpFloodEnabled', !draft.icmpFloodEnabled)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer ${
                    draft.icmpFloodEnabled ? 'bg-emerald-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                      draft.icmpFloodEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-400">Max ICMP Rate Limit (PPS)</span>
                <input
                  type="number"
                  min={10}
                  max={500000}
                  disabled={!draft.icmpFloodEnabled}
                  value={draft.icmpRateLimitPps}
                  onChange={(e) => updateField('icmpRateLimitPps', Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2 font-mono text-xs tabular-nums text-white disabled:opacity-50 focus:border-amber-400 focus:outline-none"
                />
              </label>
            </div>

            {/* 4. GeoIP Country Filtering */}
            <div className="rounded-xl border border-slate-800/90 bg-[#060a14] p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                    <Globe className="h-4 w-4 text-amber-300" />
                    <span>GeoIP Country Filtering</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Restrict management ports (SSH/Winbox/HTTPS) to trusted countries such as BD only.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.geoIpEnabled}
                  onClick={() => updateField('geoIpEnabled', !draft.geoIpEnabled)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer ${
                    draft.geoIpEnabled ? 'bg-emerald-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                      draft.geoIpEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-400">Rule Mode</span>
                  <select
                    disabled={!draft.geoIpEnabled}
                    value={draft.geoIpMode}
                    onChange={(e) =>
                      updateField('geoIpMode', e.target.value === 'block_list' ? 'block_list' : 'allow_only')
                    }
                    className="w-full rounded-lg border border-slate-800 bg-[#0b1120] px-2.5 py-2 text-xs text-white disabled:opacity-50 focus:border-amber-400 focus:outline-none"
                  >
                    <option value="allow_only">Allow Only</option>
                    <option value="block_list">Block Listed</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-400">ISO Country Codes</span>
                  <input
                    type="text"
                    disabled={!draft.geoIpEnabled}
                    value={draft.geoIpCountries}
                    onChange={(e) => updateField('geoIpCountries', e.target.value.toUpperCase())}
                    placeholder="BD"
                    className="w-full rounded-lg border border-slate-800 bg-[#0b1120] px-2.5 py-2 font-mono text-xs text-white disabled:opacity-50 focus:border-amber-400 focus:outline-none"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-400">Admin Ports</span>
                  <input
                    type="text"
                    disabled={!draft.geoIpEnabled}
                    value={draft.geoIpProtectedPorts}
                    onChange={(e) => updateField('geoIpProtectedPorts', e.target.value)}
                    placeholder="22, 443, 8291"
                    className="w-full rounded-lg border border-slate-800 bg-[#0b1120] px-2.5 py-2 font-mono text-xs text-white disabled:opacity-50 focus:border-amber-400 focus:outline-none"
                  />
                </label>
              </div>
            </div>

            {/* 5. Auto-Blackhole (RTBH) Trigger */}
            <div className="rounded-xl border border-rose-500/30 bg-[#060a14] p-4 space-y-3 md:col-span-2">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                    <Zap className="h-4 w-4 text-rose-400" />
                    <span>Auto-Blackhole (RTBH) Trigger</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Automatically null-routes / adds target IP to <code className="font-mono text-amber-200">{activeDevice.addressListName}</code> when inbound volumetric traffic crosses either threshold.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.autoRtbhEnabled}
                  onClick={() => updateField('autoRtbhEnabled', !draft.autoRtbhEnabled)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer ${
                    draft.autoRtbhEnabled ? 'bg-rose-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                      draft.autoRtbhEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-400">Inbound Bandwidth Trigger (Mbps)</span>
                  <input
                    type="number"
                    min={50}
                    max={100000}
                    disabled={!draft.autoRtbhEnabled}
                    value={draft.autoRtbhThresholdMbps}
                    onChange={(e) => updateField('autoRtbhThresholdMbps', Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2 font-mono text-xs tabular-nums text-white disabled:opacity-50 focus:border-rose-400 focus:outline-none"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-400">Inbound Packet Rate Trigger (PPS)</span>
                  <input
                    type="number"
                    min={1000}
                    max={10000000}
                    disabled={!draft.autoRtbhEnabled}
                    value={draft.autoRtbhThresholdPps}
                    onChange={(e) => updateField('autoRtbhThresholdPps', Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2 font-mono text-xs tabular-nums text-white disabled:opacity-50 focus:border-rose-400 focus:outline-none"
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
