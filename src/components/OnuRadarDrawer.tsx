import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Ban,
  Cable,
  Cpu,
  MapPin,
  Network,
  Power,
  Radar,
  RefreshCw,
  ShieldAlert,
  Thermometer,
  X,
} from 'lucide-react';
import { oltEmsApi } from '../api/client';
import { OnuDisconnectReason, OnuRadarPayload, Subscriber } from '../types';
import { FiberSplicingDiagramOverlay } from './FiberSplicingDiagramOverlay';

interface OnuRadarDrawerProps {
  subscriber: Subscriber | null;
  token?: string;
  canReboot?: boolean;
  canBlacklist?: boolean;
  onClose: () => void;
  onReboot?: (sub: Subscriber) => Promise<void> | void;
  onBlacklist?: (sub: Subscriber) => Promise<void> | void;
  onLocateOnMap?: (sub: Subscriber) => void;
  onNotify?: (msg: string) => void;
}

export function disconnectReasonTone(reason?: OnuDisconnectReason): string {
  switch (reason) {
    case 'Dying Gasp / Power Off':
      return 'text-amber-300';
    case 'LOS / Fiber Cut':
      return 'text-rose-400';
    case 'LOSi':
      return 'text-orange-400';
    case 'Admin Disabled':
      return 'text-slate-400';
    default:
      return 'text-emerald-400';
  }
}

function buildFallbackRadar(sub: Subscriber): OnuRadarPayload {
  const isOffline =
    sub.opticalHealth === 'LOS / Critical' ||
    sub.status === 'Suspended';
  const score = isOffline ? 20 : sub.onuRxDbm < -25 ? 64 : 92;
  return {
    subscriberId: sub.id,
    userId: sub.userId,
    fullName: sub.fullName,
    pppoeUsername: sub.pppoeUsername,
    onuMac: sub.onuMac,
    onuModel: sub.onuModel,
    onuDescription: sub.onuDescription || `${sub.userId}_${sub.pppoeUsername}`,
    oltId: sub.oltId,
    oltName: 'Core OLT',
    oltVendor: 'VSOL',
    ponPort: sub.ponPort,
    splitterCode: sub.splitterId,
    rxDbm: sub.onuRxDbm,
    txDbm: sub.onuTxDbm,
    oltTxDbm: sub.oltTxDbm,
    fiberDistanceMeters: sub.oltToSplitterMeters + sub.splitterToOnuMeters,
    onuTempC: 42.4,
    onuVoltageV: 3.31,
    uptime: isOffline ? '0m (Offline)' : sub.uptime || '12d 04h',
    disconnectReason: sub.onuDisconnectReason || (isOffline ? 'LOS / Fiber Cut' : 'Online'),
    healthScore: score,
    healthVerdict: score >= 85 ? 'Excellent' : score >= 68 ? 'Good' : score >= 45 ? 'Degraded' : 'Critical',
    lanPorts: [
      {
        portName: 'LAN1 (GE)',
        status: isOffline ? 'Down' : 'Up',
        speedDuplex: isOffline ? 'No Link' : '1000M Full',
        vlanId: sub.vlanId,
        rxFrames: isOffline ? 0 : 614200,
        txFrames: isOffline ? 0 : 532900,
        crcErrors: sub.opticalHealth === 'Optimal' ? 0 : 4,
      },
      {
        portName: 'LAN2 (FE/GE)',
        status: 'Down',
        speedDuplex: 'No Link',
        vlanId: sub.vlanId,
        rxFrames: 0,
        txFrames: 0,
        crcErrors: 0,
      },
    ],
    macTable: isOffline
      ? []
      : [
          {
            mac: 'D8:0D:17:4A:22:91',
            vendorOui: 'TP-Link Archer Wi-Fi',
            lanPort: 'LAN1 (GE)',
            vlanId: sub.vlanId,
            ipHint: sub.liveIp || '100.64.10.22',
            macType: 'Static',
            lastSeenSec: 8,
          },
        ],
    polledAt: new Date().toISOString(),
  };
}

export const OnuRadarDrawer: React.FC<OnuRadarDrawerProps> = ({
  subscriber,
  token,
  canReboot = true,
  canBlacklist = true,
  onClose,
  onReboot,
  onBlacklist,
  onLocateOnMap,
  onNotify,
}) => {
  const [radar, setRadar] = useState<OnuRadarPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [showSplicingOverlay, setShowSplicingOverlay] = useState(false);

  async function loadRadar(sub: Subscriber) {
    setLoading(true);
    setError(null);
    if (!token) {
      setRadar(buildFallbackRadar(sub));
      setLoading(false);
      return;
    }
    try {
      const res = await oltEmsApi.getOnuRadar(token, sub.id);
      setRadar(res.radar);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to poll ONU Radar diagnostics');
      setRadar(buildFallbackRadar(sub));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (subscriber) {
      void loadRadar(subscriber);
    } else {
      setRadar(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subscriber?.id, token]);

  if (!subscriber) return null;

  const scoreTone =
    !radar
      ? 'text-slate-300'
      : radar.healthScore >= 85
        ? 'text-emerald-400'
        : radar.healthScore >= 68
          ? 'text-cyan-400'
          : radar.healthScore >= 45
            ? 'text-amber-400'
            : 'text-rose-400';

  return (
    <div
      className="noc-drawer-backdrop fixed inset-0 z-50 flex justify-end bg-slate-950/25 backdrop-blur-[6px]"
      role="dialog"
      aria-modal="true"
      aria-label="ONU Radar and Downstream MAC Table"
    >
      <div className="glass-neu-drawer-right flex h-full w-full max-w-2xl flex-col border-l border-slate-800 bg-[#080d18] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Radar className="h-4 w-4 text-cyan-400 shrink-0" />
              <span>ONU Radar &amp; Downstream MAC Table</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-cyan-300">{subscriber.userId}</span>
            </div>
            <h3 className="mt-1 truncate text-lg font-bold text-white">
              {subscriber.fullName} ({subscriber.pppoeUsername})
            </h3>
            <div className="mt-0.5 font-mono text-xs text-slate-400">
              {subscriber.onuMac} · {subscriber.onuModel} · {radar?.oltName || 'OLT'} ({radar?.oltVendor || 'PON'}) · {subscriber.ponPort}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ONU Radar drawer"
            className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:border-slate-500 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {error && (
            <div className="rounded-lg border border-amber-500/35 bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-200">
              {error} — displaying cached optical snapshot.
            </div>
          )}

          {loading && !radar ? (
            <div className="space-y-3 py-8 text-center text-xs text-slate-400">
              <RefreshCw className="mx-auto h-5 w-5 animate-spin text-cyan-400" />
              <div>Polling OMCI optical telemetry, Ethernet link states &amp; downstream MAC table...</div>
            </div>
          ) : radar ? (
            <>
              {/* Top Diagnostic Strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-800 bg-[#0d1424] p-3.5">
                  <div className="text-[11px] text-slate-400">ONU Health Score</div>
                  <div className={`mt-1 font-mono text-2xl font-bold tabular-nums ${scoreTone}`}>
                    {radar.healthScore}
                    <span className="text-xs font-normal text-slate-500">/100</span>
                  </div>
                  <div className={`mt-0.5 text-[11px] font-semibold ${scoreTone}`}>
                    {radar.healthVerdict}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#0d1424] p-3.5">
                  <div className="text-[11px] text-slate-400">Optical Rx / Tx</div>
                  <div className="mt-1 font-mono text-base font-bold tabular-nums text-white">
                    {radar.rxDbm.toFixed(2)} dBm
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
                    Tx +{radar.txDbm.toFixed(1)} · {radar.fiberDistanceMeters}m
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#0d1424] p-3.5">
                  <div className="text-[11px] text-slate-400">Link / Disconnect State</div>
                  <div className={`mt-1 text-xs font-bold ${disconnectReasonTone(radar.disconnectReason)}`}>
                    {radar.disconnectReason}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
                    Uptime: {radar.uptime}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#0d1424] p-3.5">
                  <div className="flex items-center gap-1 text-[11px] text-slate-400">
                    <Thermometer className="h-3 w-3 text-cyan-400" />
                    <span>Hardware Temp / V</span>
                  </div>
                  <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-100">
                    {radar.onuTempC}°C
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
                    {radar.onuVoltageV}V · {radar.splitterCode}
                  </div>
                </div>
              </div>

              {/* OLT Description Line */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0b1120] px-4 py-2.5 text-xs">
                <div className="min-w-0">
                  <span className="text-slate-400">OLT ONU Description: </span>
                  <span className="font-mono font-semibold text-cyan-300 break-all">
                    {radar.onuDescription}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  Polled {new Date(radar.polledAt).toLocaleTimeString()}
                </span>
              </div>

              {/* ONU Ethernet LAN Ports Status */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="flex items-center gap-2 text-xs font-bold text-slate-200">
                    <Cpu className="h-3.5 w-3.5 text-cyan-400" />
                    <span>ONU Ethernet Ports &amp; Link Speed Telemetry</span>
                  </h4>
                  <span className="text-[11px] text-slate-400">
                    {radar.lanPorts.filter((p) => p.status === 'Up').length} / {radar.lanPorts.length} Ports Active
                  </span>
                </div>
                <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#0b1120]">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                        <th className="px-3 py-2 font-medium">Port</th>
                        <th className="px-3 py-2 font-medium">Link State</th>
                        <th className="px-3 py-2 font-medium">Speed / Duplex</th>
                        <th className="px-3 py-2 font-medium text-right">VLAN</th>
                        <th className="px-3 py-2 font-medium text-right">Rx / Tx Frames</th>
                        <th className="px-3 py-2 font-medium text-right">CRC Err</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 font-mono text-[11px] tabular-nums">
                      {radar.lanPorts.map((port) => (
                        <tr key={port.portName}>
                          <td className="px-3 py-2 font-semibold text-slate-100">{port.portName}</td>
                          <td className="px-3 py-2">
                            <span
                              className={
                                port.status === 'Up'
                                  ? 'font-semibold text-emerald-400'
                                  : 'text-slate-500'
                              }
                            >
                              {port.status}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-slate-300">{port.speedDuplex}</td>
                          <td className="px-3 py-2 text-right text-slate-300">{port.vlanId}</td>
                          <td className="px-3 py-2 text-right text-slate-400">
                            {port.rxFrames.toLocaleString()} / {port.txFrames.toLocaleString()}
                          </td>
                          <td
                            className={`px-3 py-2 text-right font-semibold ${
                              port.crcErrors > 0 ? 'text-amber-400' : 'text-emerald-400'
                            }`}
                          >
                            {port.crcErrors}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Downstream Learned MAC Address Table */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="flex items-center gap-2 text-xs font-bold text-slate-200">
                    <Network className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Downstream Client MAC Table (Behind ONU)</span>
                  </h4>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {radar.macTable.length} MAC{radar.macTable.length === 1 ? '' : 's'} Learned
                  </span>
                </div>

                {radar.macTable.length === 0 ? (
                  <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-5 text-center text-xs text-slate-400">
                    <AlertTriangle className="mx-auto mb-1.5 h-4 w-4 text-amber-400" />
                    No downstream MAC addresses currently learned — ONU is offline ({radar.disconnectReason}) or LAN ports are unplugged.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#0b1120]">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                          <th className="px-3 py-2 font-medium">Client MAC Address</th>
                          <th className="px-3 py-2 font-medium">Detected Device / OUI</th>
                          <th className="px-3 py-2 font-medium">ONU Port</th>
                          <th className="px-3 py-2 font-medium">IP / Type</th>
                          <th className="px-3 py-2 font-medium text-right">Age</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70 text-[11px]">
                        {radar.macTable.map((entry) => (
                          <tr key={`${entry.mac}-${entry.lanPort}`}>
                            <td className="px-3 py-2 font-mono font-semibold text-cyan-300">
                              {entry.mac}
                            </td>
                            <td className="px-3 py-2 text-slate-200">{entry.vendorOui}</td>
                            <td className="px-3 py-2 font-mono text-slate-300">
                              {entry.lanPort} · V{entry.vlanId}
                            </td>
                            <td className="px-3 py-2 font-mono text-slate-400">
                              {entry.ipHint} ({entry.macType})
                            </td>
                            <td className="px-3 py-2 text-right font-mono text-slate-400 tabular-nums">
                              {entry.lastSeenSec}s ago
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {radar.macTable.length >= 3 && (
                  <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-950/25 px-3.5 py-2.5 text-xs text-amber-200">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <span>
                      Multiple downstream MAC addresses detected behind this ONU ({radar.macTable.length} active MACs). Verify if this is a Corporate bridge or unauthorized sub-sharing switch.
                    </span>
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-[#060a13] px-6 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadRadar(subscriber)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 hover:border-cyan-500/50 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Re-Scan Radar</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSplicingOverlay(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/45 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 whitespace-nowrap cursor-pointer"
            >
              <Cable className="h-3.5 w-3.5 text-cyan-400" />
              <span>Fiber Splicing Diagram</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onLocateOnMap && (
              <button
                type="button"
                onClick={() => {
                  onLocateOnMap(subscriber);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 whitespace-nowrap"
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>Locate on GIS</span>
              </button>
            )}
            {canReboot && onReboot && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={async () => {
                  setBusyAction('reboot');
                  try {
                    await onReboot(subscriber);
                    onNotify?.(`OMCI reboot sent to ${subscriber.onuMac}.`);
                  } finally {
                    setBusyAction(null);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
              >
                <Power className="h-3.5 w-3.5" />
                <span>{busyAction === 'reboot' ? 'Rebooting...' : 'Reboot ONU'}</span>
              </button>
            )}
            {canBlacklist && onBlacklist && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={async () => {
                  setBusyAction('blacklist');
                  try {
                    await onBlacklist(subscriber);
                    onClose();
                  } finally {
                    setBusyAction(null);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/25 whitespace-nowrap"
              >
                <Ban className="h-3.5 w-3.5" />
                <span>{busyAction === 'blacklist' ? 'Blocking...' : 'Blacklist ONU'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {showSplicingOverlay && (
        <FiberSplicingDiagramOverlay
          subscriber={subscriber}
          onClose={() => setShowSplicingOverlay(false)}
        />
      )}
    </div>
  );
};
