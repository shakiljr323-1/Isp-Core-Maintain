import React, { useMemo, useState } from 'react';
import {
  Activity,
  LayoutGrid,
  List,
  MapPin,
  Power,
  RefreshCw,
  Search,
  Server,
} from 'lucide-react';
import { OltDevice, OpticalHealth, OpticalSplitter, Subscriber } from '../types';

interface OltOnuMonitorProps {
  olts: OltDevice[];
  splitters: OpticalSplitter[];
  subscribers: Subscriber[];
  canRebootOnu?: boolean;
  onRefreshLaser: (sub: Subscriber) => Promise<void> | void;
  onRebootOnu: (sub: Subscriber) => Promise<void> | void;
  onPollOlt: (oltId: string) => Promise<void> | void;
  onLocateOnMap: (sub: Subscriber) => void;
}

export const OltOnuMonitor: React.FC<OltOnuMonitorProps> = ({
  olts,
  splitters,
  subscribers,
  canRebootOnu = true,
  onRefreshLaser,
  onRebootOnu,
  onPollOlt,
  onLocateOnMap,
}) => {
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [vendorFilter, setVendorFilter] = useState<'All' | 'VSOL' | 'BDCOM' | 'TBS'>('All');
  const [healthFilter, setHealthFilter] = useState<'All' | OpticalHealth>('All');
  const [search, setSearch] = useState('');
  const [busySubId, setBusySubId] = useState<string | null>(null);
  const [busyOltId, setBusyOltId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return subscribers.filter((s) => {
      const olt = olts.find((o) => o.id === s.oltId);
      if (vendorFilter !== 'All' && olt?.vendor !== vendorFilter) return false;
      if (healthFilter !== 'All' && s.opticalHealth !== healthFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.userId.toLowerCase().includes(q) ||
        s.pppoeUsername.toLowerCase().includes(q) ||
        s.onuMac.toLowerCase().includes(q) ||
        (olt?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [subscribers, olts, vendorFilter, healthFilter, search]);

  async function triggerRefresh(sub: Subscriber) {
    setBusySubId(sub.id);
    try {
      await onRefreshLaser(sub);
    } finally {
      setBusySubId(null);
    }
  }

  async function triggerReboot(sub: Subscriber) {
    setBusySubId(sub.id);
    try {
      await onRebootOnu(sub);
    } finally {
      setBusySubId(null);
    }
  }

  async function triggerOltPoll(oltId: string) {
    setBusyOltId(oltId);
    try {
      await onPollOlt(oltId);
    } finally {
      setBusyOltId(null);
    }
  }

  const signalPct = (rx: number) => Math.max(4, Math.min(100, Math.round(((rx + 33) / 19) * 100)));

  return (
    <div className="space-y-5">
      {/* Multi-Vendor OLT Chassis Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {olts.map((olt) => (
          <div key={olt.id} className="noc-card rounded-xl p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10">
                  <Server className="h-4 w-4 text-cyan-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-100">{olt.name}</span>
                    <span className="font-mono text-[11px] font-semibold text-cyan-400">
                      {olt.vendor}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-400">
                    {olt.ipAddress} · {olt.ponType} ({olt.totalPonPorts} PON)
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => triggerOltPoll(olt.id)}
                disabled={busyOltId === olt.id}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/50 whitespace-nowrap"
              >
                <RefreshCw className={`h-3 w-3 ${busyOltId === olt.id ? 'animate-spin' : ''}`} />
                <span>Poll PON</span>
              </button>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-2.5 font-mono text-xs tabular-nums">
              <span className="text-slate-400">
                Tx: <strong className="text-emerald-400">+{olt.txPowerDbm.toFixed(1)} dBm</strong>
              </span>
              <span className="text-slate-400">
                ONUs: <strong className="text-slate-100">{olt.activeOnus}</strong>
              </span>
              <span className="text-emerald-400">{olt.status}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Filters + View Switcher */}
      <div className="noc-card rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-slate-800 bg-[#090d16] p-1">
              {(['All', 'VSOL', 'BDCOM', 'TBS'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVendorFilter(v)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                    vendorFilter === v
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>

            <div className="flex items-center rounded-lg border border-slate-800 bg-[#090d16] p-1">
              {(['All', 'Optimal', 'Weak Signal', 'LOS / Critical'] as const).map((hf) => (
                <button
                  key={hf}
                  type="button"
                  onClick={() => setHealthFilter(hf)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                    healthFilter === hf
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {hf === 'Weak Signal' ? 'Warning' : hf === 'LOS / Critical' ? 'LOS' : hf}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search client, MAC, PPPoE..."
                className="w-56 rounded-lg border border-slate-700 bg-[#090d16] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center rounded-lg border border-slate-800 bg-[#090d16] p-1">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`rounded-md p-1.5 ${
                  viewMode === 'table' ? 'bg-slate-800 text-cyan-300' : 'text-slate-400'
                }`}
                aria-label="Table view"
              >
                <List className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`rounded-md p-1.5 ${
                  viewMode === 'grid' ? 'bg-slate-800 text-cyan-300' : 'text-slate-400'
                }`}
                aria-label="Grid view"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {viewMode === 'table' ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">Client & PPPoE</th>
                  <th className="py-2.5 pr-3 font-medium">ONU MAC & Model</th>
                  <th className="py-2.5 pr-3 font-medium">OLT / PON / VLAN</th>
                  <th className="py-2.5 pr-3 font-medium">Optical Laser (Rx/Tx dBm)</th>
                  <th className="py-2.5 pr-3 font-medium text-right">Fiber Distance</th>
                  <th className="py-2.5 text-right font-medium">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((sub) => {
                  const olt = olts.find((o) => o.id === sub.oltId);
                  const spl = splitters.find((sp) => sp.id === sub.splitterId);
                  const totalMeters = sub.oltToSplitterMeters + sub.splitterToOnuMeters;
                  const pct = signalPct(sub.onuRxDbm);
                  const tone =
                    sub.opticalHealth === 'Optimal'
                      ? { text: 'text-emerald-400', bar: 'bg-emerald-500' }
                      : sub.opticalHealth === 'Weak Signal'
                        ? { text: 'text-amber-400', bar: 'bg-amber-500' }
                        : { text: 'text-rose-400', bar: 'bg-rose-500' };

                  return (
                    <tr key={sub.id} className="hover:bg-slate-800/35">
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-slate-100">{sub.fullName}</div>
                        <div className="font-mono text-[11px] text-cyan-400">
                          {sub.userId} · {sub.pppoeUsername}
                        </div>
                      </td>
                      <td className="py-3 pr-3 font-mono">
                        <div className="text-slate-200">{sub.onuMac}</div>
                        <div className="text-[11px] text-slate-500">{sub.onuModel}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-medium text-slate-200">
                          {olt?.name || 'OLT'} ({olt?.vendor})
                        </div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {sub.ponPort} · VLAN {sub.vlanId} · {spl?.code}
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2 font-mono tabular-nums">
                          <Activity className={`h-3.5 w-3.5 ${tone.text}`} />
                          <span className={`font-bold ${tone.text}`}>
                            {sub.onuRxDbm.toFixed(2)} dBm
                          </span>
                          <span className="text-[11px] text-slate-500">
                            / +{sub.onuTxDbm.toFixed(1)}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-32 overflow-hidden rounded-full bg-slate-800">
                          <div className={`h-full ${tone.bar}`} style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono tabular-nums">
                        <div className="font-bold text-slate-100">{totalMeters.toLocaleString()}m</div>
                        <div className="text-[10px] text-slate-500">
                          {sub.oltToSplitterMeters}m + {sub.splitterToOnuMeters}m
                        </div>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busySubId === sub.id}
                            onClick={() => triggerRefresh(sub)}
                            title="Refresh Optical Power"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/50"
                          >
                            <RefreshCw className={`h-3 w-3 ${busySubId === sub.id ? 'animate-spin' : ''}`} />
                            <span>Refresh</span>
                          </button>
                          {canRebootOnu && (
                            <button
                              type="button"
                              disabled={busySubId === sub.id}
                              onClick={() => triggerReboot(sub)}
                              title="Reboot ONU via OMCI"
                              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] font-semibold text-amber-300 hover:border-amber-500/50"
                            >
                              <Power className="h-3 w-3" />
                              <span>Reboot</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onLocateOnMap(sub)}
                            title="Locate on 3D & GIS Map"
                            className="inline-flex items-center gap-1 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20"
                          >
                            <MapPin className="h-3 w-3" />
                            <span>Map</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((sub) => {
              const olt = olts.find((o) => o.id === sub.oltId);
              const totalMeters = sub.oltToSplitterMeters + sub.splitterToOnuMeters;
              const pct = signalPct(sub.onuRxDbm);
              const tone =
                sub.opticalHealth === 'Optimal'
                  ? { text: 'text-emerald-400', bar: 'bg-emerald-500' }
                  : sub.opticalHealth === 'Weak Signal'
                    ? { text: 'text-amber-400', bar: 'bg-amber-500' }
                    : { text: 'text-rose-400', bar: 'bg-rose-500' };

              return (
                <div key={sub.id} className="rounded-xl border border-slate-800 bg-[#090f1d] p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-mono text-xs font-bold text-cyan-400">
                        {sub.userId} · {sub.pppoeUsername}
                      </div>
                      <div className="mt-0.5 text-sm font-bold text-slate-100">{sub.fullName}</div>
                    </div>
                    <span className={`font-mono text-xs font-bold ${tone.text}`}>
                      {sub.opticalHealth}
                    </span>
                  </div>

                  <div className="mt-3 space-y-1 font-mono text-[11px] text-slate-400">
                    <div>
                      MAC: <span className="text-slate-200">{sub.onuMac}</span>
                    </div>
                    <div>
                      OLT: <span className="text-slate-200">{olt?.name}</span> · {sub.ponPort} · VLAN {sub.vlanId}
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="flex justify-between font-mono text-xs tabular-nums">
                      <span className={`font-bold ${tone.text}`}>Rx {sub.onuRxDbm.toFixed(2)} dBm</span>
                      <span className="text-slate-300">{totalMeters.toLocaleString()}m</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div className={`h-full ${tone.bar}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-slate-800 pt-3">
                    <button
                      type="button"
                      onClick={() => triggerRefresh(sub)}
                      className="flex-1 rounded-md border border-slate-700 bg-slate-800 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/40"
                    >
                      Refresh dBm
                    </button>
                    {canRebootOnu && (
                      <button
                        type="button"
                        onClick={() => triggerReboot(sub)}
                        className="flex-1 rounded-md border border-slate-700 bg-slate-800 py-1.5 text-[11px] font-semibold text-amber-300 hover:border-amber-500/40"
                      >
                        Reboot ONU
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onLocateOnMap(sub)}
                      className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-300"
                    >
                      Map
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
