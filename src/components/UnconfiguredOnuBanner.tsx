import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Cpu, Radio, RefreshCw, Zap } from 'lucide-react';
import { ispApi } from '../api/client';
import { DiscoveredOnu, PackagePlan } from '../types';

interface UnconfiguredOnuBannerProps {
  discoveredOnus: DiscoveredOnu[];
  packages: PackagePlan[];
  token: string | null;
  onRefresh: () => void;
  onRequireAuth?: () => void;
}

export const UnconfiguredOnuBanner: React.FC<UnconfiguredOnuBannerProps> = ({
  discoveredOnus,
  packages,
  token,
  onRefresh,
  onRequireAuth,
}) => {
  const [expanded, setExpanded] = useState(discoveredOnus.length > 0);
  const [scanning, setScanning] = useState(false);
  const [provisioningId, setProvisioningId] = useState<string | null>(null);
  const [selectedPkgByOnu, setSelectedPkgByOnu] = useState<Record<string, string>>({});
  const [vlanByOnu, setVlanByOnu] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleScan = async () => {
    if (!token) {
      onRequireAuth?.();
      return;
    }
    setScanning(true);
    setNotice(null);
    try {
      const res = await ispApi.scanUnconfiguredOnus(token);
      setExpanded(true);
      setNotice({
        type: 'ok',
        text: `Auto-discovered ${res.discovered.vendorModel} (${res.discovered.serialNumber}) on ${res.discovered.oltName} ${res.discovered.ponPort} at ${res.discovered.detectedRxDbm} dBm.`,
      });
      onRefresh();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'OLT auto-discover scan failed.' });
    } finally {
      setScanning(false);
    }
  };

  const handleOneClickAuthorize = async (onu: DiscoveredOnu) => {
    if (!token) {
      onRequireAuth?.();
      return;
    }
    setProvisioningId(onu.id);
    setNotice(null);
    try {
      const packageId = selectedPkgByOnu[onu.id] || packages[2]?.id || packages[0]?.id;
      const vlanId = Number(vlanByOnu[onu.id] || onu.suggestedVlanId) || onu.suggestedVlanId;
      const res = await ispApi.provisionDiscoveredOnu(token, onu.id, {
        packageId,
        splitterId: onu.suggestedSplitterId,
        vlanId,
      });
      setNotice({
        type: 'ok',
        text: `Authorized ${onu.serialNumber} on ${onu.oltName} (VLAN ${vlanId}) -> Active User ${res.subscriber.userId} (${res.subscriber.packageName}).`,
      });
      onRefresh();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Zero-touch ONU authorization failed.' });
    } finally {
      setProvisioningId(null);
    }
  };

  return (
    <div className="rounded-xl border border-cyan-500/35 bg-[#0a1426] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-500/35 bg-cyan-500/15 text-cyan-300">
            <Radio className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-white">
                Unconfigured ONUs (Auto-Discover)
              </span>
              <span className="rounded bg-cyan-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-cyan-300">
                {discoveredOnus.length} pending
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-400">
              Zero-touch OLT provisioning: authorize new ONUs and push VLAN + speed profile in 1 click
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleScan}
            disabled={scanning}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`} />
            {scanning ? 'Scanning OLTs...' : 'Scan All OLTs'}
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white whitespace-nowrap"
          >
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {expanded ? 'Hide Queue' : 'View Queue'}
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`mx-4 mb-3 rounded-lg border px-3 py-2 text-xs ${
            notice.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {expanded && (
        <div className="border-t border-slate-800/90 bg-[#070b14] px-4 py-3">
          {discoveredOnus.length === 0 ? (
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>No unconfigured ONUs waiting in OLT autofind queue. Click &ldquo;Scan All OLTs&rdquo; to poll GPON/EPON ports.</span>
            </div>
          ) : (
            <div className="space-y-2">
              {discoveredOnus.map((onu) => {
                const defaultPkg = selectedPkgByOnu[onu.id] || packages[2]?.id || packages[0]?.id || '';
                const vlanVal = vlanByOnu[onu.id] ?? String(onu.suggestedVlanId);
                const busy = provisioningId === onu.id;
                return (
                  <div
                    key={onu.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0d1526] px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Cpu className="h-4 w-4 shrink-0 text-cyan-400" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-white">
                          <span className="font-semibold">{onu.serialNumber}</span>
                          <span className="text-slate-400">({onu.onuMac})</span>
                          <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] text-cyan-300">
                            {onu.oltName} · {onu.ponPort}
                          </span>
                          <span className="text-emerald-400 tabular-nums">{onu.detectedRxDbm} dBm</span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {onu.vendorModel} · Est. Fiber {onu.estimatedOltToSplitterMeters}m
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <div className="flex items-center gap-1">
                        <span className="font-mono text-[10px] text-slate-400">VLAN</span>
                        <input
                          type="number"
                          min={2}
                          max={4094}
                          value={vlanVal}
                          onChange={(e) => setVlanByOnu((prev) => ({ ...prev, [onu.id]: e.target.value }))}
                          className="w-16 rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs tabular-nums text-white"
                        />
                      </div>
                      <select
                        value={defaultPkg}
                        onChange={(e) =>
                          setSelectedPkgByOnu((prev) => ({ ...prev, [onu.id]: e.target.value }))
                        }
                        className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                      >
                        {packages.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.speedMbps} Mbps — {p.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleOneClickAuthorize(onu)}
                        disabled={busy}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Zap className="h-3.5 w-3.5" />
                        {busy ? 'Pushing Profile...' : '1-Click Authorize'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
