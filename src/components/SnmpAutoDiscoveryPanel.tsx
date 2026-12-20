import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Cpu,
  Download,
  Loader2,
  Pencil,
  Radar,
  Router,
  Server,
  ShieldCheck,
  Wifi,
  X,
} from 'lucide-react';
import { ispApi } from '../api/client';
import type { MikrotikRouter, OltDevice, PopStation } from '../types';
import {
  buildPopCode,
  loadAutoPopRenameMap,
  resolveAutoPopName,
  saveAutoPopRenameMap,
  slugifyPopId,
} from '../utils/autoPopNameEngine';
import {
  loadLastSnmpResults,
  loadSnmpScanHistory,
  saveLastSnmpResults,
  saveSnmpScanHistory,
  simulateSnmpSubnetScan,
  SnmpDiscoveredDevice,
  SnmpDiscoveryScanHistory,
  SnmpVersion,
  validateCidrInput,
} from '../utils/snmpDiscoveryStore';

interface SnmpAutoDiscoveryPanelProps {
  token: string | null;
  popStations: PopStation[];
  existingRouters: MikrotikRouter[];
  existingOlts: OltDevice[];
  onRefresh: () => Promise<void> | void;
  onNotify: (msg: string) => void;
}

const SCAN_STAGES = [
  'Sweeping management CIDR subnet via ICMP...',
  'Probing SNMP sysObjectID & sysName OIDs...',
  'Identifying MikroTik RouterOS & OLT vendor MIBs...',
  'Auto-generating POP names from sysName & subnet fallback...',
];

export const SnmpAutoDiscoveryPanel: React.FC<SnmpAutoDiscoveryPanelProps> = ({
  token,
  popStations,
  existingRouters,
  existingOlts,
  onRefresh,
  onNotify,
}) => {
  const [cidr, setCidr] = useState('10.100.0.0/22');
  const [snmpVersion, setSnmpVersion] = useState<SnmpVersion>('v2c');
  const [community, setCommunity] = useState('public');
  const [v3User, setV3User] = useState('noc_snmp_ro');
  const [defaultPopId, setDefaultPopId] = useState<string>('AUTO');
  const [error, setError] = useState('');

  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stageText, setStageText] = useState('');

  const [results, setResults] = useState<SnmpDiscoveredDevice[]>(() => loadLastSnmpResults());
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [rowPopOverrides, setRowPopOverrides] = useState<Record<string, string>>({});
  const [editingPopRowId, setEditingPopRowId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [importing, setImporting] = useState(false);
  const [modeLabel, setModeLabel] = useState<'live-api' | 'demo-local'>('demo-local');
  const [history, setHistory] = useState<SnmpDiscoveryScanHistory[]>(() => loadSnmpScanHistory());

  const existingHosts = useMemo(() => {
    const routerHosts = new Set(existingRouters.map((r) => (r.host || '').trim()));
    const oltIps = new Set(existingOlts.map((o) => (o.ipAddress || '').trim()));
    return { routerHosts, oltIps };
  }, [existingRouters, existingOlts]);

  const effectivePopStations = useMemo<PopStation[]>(() => {
    if (popStations.length > 0) return popStations;
    return [
      {
        id: 'pop-mirpur-01',
        code: 'MPR-CORE-01',
        name: 'Mirpur-10 Core POP',
        zone: 'Mirpur / Pallabi',
        address: 'Mirpur 10, Dhaka',
        upsBackupHours: 10,
        routerId: 'rt-pop-02',
        oltCount: 2,
        status: 'Online',
      },
      {
        id: 'pop-uttara-01',
        code: 'UTR-POP-01',
        name: 'Uttara Sector-7 POP',
        zone: 'Uttara / Airport',
        address: 'Sector 7, Uttara, Dhaka',
        upsBackupHours: 8,
        routerId: 'rt-pop-03',
        oltCount: 2,
        status: 'Online',
      },
      {
        id: 'pop-gulshan-01',
        code: 'BNI-CORE-02',
        name: 'Banani-Gulshan Core POP',
        zone: 'Banani / Gulshan',
        address: 'Road 11, Banani, Dhaka',
        upsBackupHours: 12,
        routerId: 'rt-core-01',
        oltCount: 3,
        status: 'Online',
      },
      {
        id: 'pop-ctg-01',
        code: 'CTG-POP-01',
        name: 'Chattogram Agrabad POP',
        zone: 'Agrabad',
        address: 'Agrabad, Chattogram',
        upsBackupHours: 9,
        routerId: 'rt-pop-04',
        oltCount: 2,
        status: 'Online',
      },
    ];
  }, [popStations]);

  const selectablePopOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    for (const p of effectivePopStations) {
      map.set(p.id, { id: p.id, name: p.name });
    }
    for (const r of results) {
      if (r.suggestedPopId && r.suggestedPopName && !map.has(r.suggestedPopId)) {
        map.set(r.suggestedPopId, { id: r.suggestedPopId, name: r.suggestedPopName });
      }
    }
    return Array.from(map.values());
  }, [effectivePopStations, results]);

  const selectedDevices = useMemo(
    () => results.filter((d) => selectedIds[d.id] && !d.imported),
    [results, selectedIds]
  );

  const delay = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const check = validateCidrInput(cidr);
    if (!check.valid) {
      setError(check.error || 'Invalid CIDR');
      return;
    }

    setScanning(true);
    setProgress(8);
    setStageText(SCAN_STAGES[0]);
    try {
      for (let i = 0; i < SCAN_STAGES.length; i += 1) {
        setStageText(SCAN_STAGES[i]);
        setProgress(Math.min(92, (i + 1) * 23));
        await delay(240);
      }

      let discovered: SnmpDiscoveredDevice[] = [];
      let nextMode: 'live-api' | 'demo-local' = 'demo-local';

      try {
        const res = await ispApi.snmpDiscover(token, {
          cidr: check.normalized,
          snmpVersion,
          community: snmpVersion === 'v2c' ? community.trim() || 'public' : undefined,
          defaultPopId,
        });
        if (Array.isArray(res?.devices) && res.devices.length > 0) {
          discovered = res.devices.map((d) => {
            const auto = resolveAutoPopName({
              sysName: d.sysName,
              ipAddress: d.ip,
              explicitPopId: defaultPopId,
              existingPops: effectivePopStations,
            });
            return {
              ...d,
              suggestedPopId: auto.popId,
              suggestedPopName: auto.popName,
              popSource: auto.source,
              isAutoPop: auto.isAutoGenerated,
              needsRenameReview: auto.needsRenameReview,
              imported:
                d.kind === 'router'
                  ? existingHosts.routerHosts.has(d.ip)
                  : existingHosts.oltIps.has(d.ip),
            };
          });
          nextMode = res.mode === 'live-api' ? 'live-api' : 'demo-local';
        }
      } catch {
        discovered = simulateSnmpSubnetScan(
          check.normalized,
          snmpVersion,
          effectivePopStations,
          defaultPopId
        ).map((d) => ({
          ...d,
          imported:
            d.kind === 'router'
              ? existingHosts.routerHosts.has(d.ip)
              : existingHosts.oltIps.has(d.ip),
        }));
        nextMode = 'demo-local';
      }

      setProgress(100);
      const autoCount = discovered.filter((d) => d.isAutoPop).length;
      setStageText(
        `Completed: ${discovered.length} devices responded (${autoCount} auto-generated POP assignment(s)).`
      );
      setResults(discovered);
      saveLastSnmpResults(discovered);
      setModeLabel(nextMode);

      const nextSelected: Record<string, boolean> = {};
      const nextPops: Record<string, string> = {};
      for (const dev of discovered) {
        if (!dev.imported) nextSelected[dev.id] = true;
        nextPops[dev.id] = dev.suggestedPopId;
      }
      setSelectedIds(nextSelected);
      setRowPopOverrides(nextPops);

      const entry: SnmpDiscoveryScanHistory = {
        id: `scan-${Date.now()}`,
        cidr: check.normalized,
        snmpVersion,
        discoveredCount: discovered.length,
        routerCount: discovered.filter((d) => d.kind === 'router').length,
        oltCount: discovered.filter((d) => d.kind === 'olt').length,
        mode: nextMode,
        scannedAt: new Date().toISOString(),
      };
      const updatedHist = [entry, ...history].slice(0, 12);
      setHistory(updatedHist);
      saveSnmpScanHistory(updatedHist);
      onNotify(
        `SNMP${snmpVersion} scan found ${entry.routerCount} MikroTik router(s) and ${entry.oltCount} OLT(s) with smart POP grouping.`
      );
    } finally {
      setScanning(false);
    }
  };

  const handleSaveInlineRename = (dev: SnmpDiscoveredDevice) => {
    const clean = renameDraft.trim();
    if (!clean) {
      setEditingPopRowId(null);
      return;
    }
    const oldId = dev.suggestedPopId;
    const newId = slugifyPopId(clean);
    const renameMap = loadAutoPopRenameMap();
    renameMap[oldId] = clean;
    saveAutoPopRenameMap(renameMap);

    const updated = results.map((r) =>
      r.suggestedPopId === oldId
        ? {
            ...r,
            suggestedPopId: newId,
            suggestedPopName: clean,
            needsRenameReview: false,
          }
        : r
    );
    setResults(updated);
    saveLastSnmpResults(updated);
    setRowPopOverrides((prev) => {
      const next = { ...prev };
      for (const r of updated) {
        if (next[r.id] === oldId || r.suggestedPopId === newId) {
          next[r.id] = newId;
        }
      }
      return next;
    });
    setEditingPopRowId(null);
    setRenameDraft('');
    onNotify(`Renamed auto-generated POP "${dev.suggestedPopName}" → "${clean}".`);
  };

  const toggleAll = (checked: boolean) => {
    const next: Record<string, boolean> = {};
    for (const dev of results) {
      if (!dev.imported) next[dev.id] = checked;
    }
    setSelectedIds(next);
  };

  const handleImportSelected = async () => {
    if (selectedDevices.length === 0) {
      onNotify('Select at least one newly discovered device to import.');
      return;
    }
    setImporting(true);
    try {
      const effectiveToken = token || 'demo-local-token:snmp-import';
      const createdPops = new Map<string, PopStation>();
      let importedRouters = 0;
      let importedOlts = 0;
      let autoCreatedPopCount = 0;
      const importedSet = new Set<string>();

      for (const dev of selectedDevices) {
        const chosenPopId = rowPopOverrides[dev.id] || dev.suggestedPopId;
        let popObj =
          effectivePopStations.find((p) => p.id === chosenPopId) ||
          createdPops.get(chosenPopId);

        if (!popObj) {
          const targetName =
            selectablePopOptions.find((o) => o.id === chosenPopId)?.name ||
            dev.suggestedPopName ||
            'Unassigned POP';
          const newPop = await ispApi.createPop(effectiveToken, {
            code: buildPopCode(targetName),
            name: targetName,
            zone: targetName.replace(/\bPOP\b/gi, '').trim() || 'Auto-Discovered',
            address: `Auto-created from ${dev.sysName} (${dev.ip})`,
            upsBackupHours: 8,
            routerId: existingRouters[0]?.id || 'rt-core-01',
            oltCount: dev.kind === 'olt' ? 1 : 0,
            status: 'Online',
          });
          popObj = newPop;
          createdPops.set(chosenPopId, newPop);
          createdPops.set(newPop.id, newPop);
          autoCreatedPopCount += 1;
        }

        if (dev.kind === 'router') {
          await ispApi.addPopRouter(effectiveToken, {
            popId: popObj.id,
            name: dev.sysName,
            host: dev.ip,
            model: `${dev.vendor} ${dev.model}`,
            username: 'noc_snmp_ro',
            routerRole: dev.sysName.toUpperCase().includes('CORE') ? 'Core BGP' : 'PPPoE NAS',
          });
          importedRouters += 1;
        } else {
          await ispApi.addPopOlt(effectiveToken, {
            popId: popObj.id,
            name: dev.sysName,
            vendor: dev.vendor as OltDevice['vendor'],
            model: dev.model,
            ponType: dev.ponType || 'GPON',
            ipAddress: dev.ip,
            totalPonPorts: dev.totalPonPorts || 8,
            uplinkRouterId: existingRouters[0]?.id || 'rt-core-01',
            location: popObj.name,
          });
          importedOlts += 1;
        }
        importedSet.add(dev.id);
      }

      const updatedResults = results.map((d) =>
        importedSet.has(d.id) ? { ...d, imported: true } : d
      );
      setResults(updatedResults);
      saveLastSnmpResults(updatedResults);
      setSelectedIds({});

      await onRefresh();
      onNotify(
        `Imported ${importedRouters} router(s), ${importedOlts} OLT(s)` +
          (autoCreatedPopCount > 0 ? ` and auto-created ${autoCreatedPopCount} new POP(s).` : '.')
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Device import failed.');
    } finally {
      setImporting(false);
    }
  };

  const pendingCount = results.filter((r) => !r.imported).length;
  const allPendingSelected = pendingCount > 0 && selectedDevices.length === pendingCount;

  return (
    <div className="noc-card rounded-xl p-5 space-y-5 border border-slate-800 bg-[#0d1526]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/35 bg-cyan-500/10 text-cyan-300">
            <Radar className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-100">
              Auto-Discover Devices (SNMP Subnet Scanner)
            </h3>
            <p className="text-xs text-slate-400">
              Sweep CIDR subnets for MikroTik &amp; OLTs. Auto-creates POPs from <span className="font-mono text-cyan-300">sysName</span> (or subnet fallback <span className="font-mono text-amber-300">POP-10.100.2.x</span>) with 1-click inline rename.
            </p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider ${
            modeLabel === 'live-api'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {modeLabel === 'live-api' ? 'VPS SNMP API Ready' : 'Demo Mode (localStorage)'}
        </span>
      </div>

      {/* Scan Form */}
      <form onSubmit={handleScan} className="grid gap-3 md:grid-cols-12 items-end">
        <div className="md:col-span-3">
          <label className="mb-1 block text-[11px] font-semibold text-slate-300">
            Management Subnet / CIDR
          </label>
          <input
            type="text"
            value={cidr}
            onChange={(e) => setCidr(e.target.value)}
            placeholder="10.100.0.0/22"
            className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-[11px] font-semibold text-slate-300">
            SNMP Version
          </label>
          <select
            value={snmpVersion}
            onChange={(e) => setSnmpVersion(e.target.value as SnmpVersion)}
            className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
          >
            <option value="v2c">SNMP v2c</option>
            <option value="v3">SNMP v3 (USM)</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-[11px] font-semibold text-slate-300">
            {snmpVersion === 'v2c' ? 'Community String' : 'USM Username'}
          </label>
          {snmpVersion === 'v2c' ? (
            <input
              type="password"
              value={community}
              onChange={(e) => setCommunity(e.target.value)}
              placeholder="public"
              className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          ) : (
            <input
              type="text"
              value={v3User}
              onChange={(e) => setV3User(e.target.value)}
              placeholder="noc_snmp_ro"
              className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          )}
        </div>

        <div className="md:col-span-3">
          <label className="mb-1 block text-[11px] font-semibold text-slate-300">
            Default POP Assignment
          </label>
          <select
            value={defaultPopId}
            onChange={(e) => setDefaultPopId(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
          >
            <option value="AUTO">Smart Auto-Generate from sysName / Subnet</option>
            {effectivePopStations.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={scanning}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-60"
          >
            {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radar className="h-4 w-4" />}
            <span>{scanning ? 'Scanning...' : 'Scan Network'}</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Live Progress Bar */}
      {(scanning || progress > 0) && (
        <div className="space-y-1.5 rounded-lg border border-slate-800 bg-[#090d16] p-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-mono text-cyan-300">{stageText}</span>
            <span className="font-mono font-bold text-slate-200 tabular-nums">{progress}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Discovered Devices Preview Table */}
      {results.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-300">
              <strong className="text-white">{results.length}</strong> device(s) discovered ·{' '}
              <span className="text-cyan-300">
                {results.filter((d) => d.kind === 'router').length} Routers
              </span>{' '}
              ·{' '}
              <span className="text-emerald-300">
                {results.filter((d) => d.kind === 'olt').length} OLTs
              </span>
              {results.some((d) => d.needsRenameReview && !d.imported) && (
                <span className="ml-2 text-amber-300">
                  · Rename fallback POP(s) inline before import if needed
                </span>
              )}
            </div>
            <button
              type="button"
              disabled={importing || selectedDevices.length === 0}
              onClick={() => void handleImportSelected()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-50"
            >
              {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              <span>
                Import Selected to POPs ({selectedDevices.length})
              </span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#090d16] text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="w-10 px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={allPendingSelected}
                      disabled={pendingCount === 0}
                      onChange={(e) => toggleAll(e.target.checked)}
                      aria-label="Select all discovered devices"
                      className="rounded border-slate-600 accent-cyan-400"
                    />
                  </th>
                  <th className="px-3 py-2.5">IP Address</th>
                  <th className="px-3 py-2.5">Type &amp; Vendor</th>
                  <th className="px-3 py-2.5">Model</th>
                  <th className="px-3 py-2.5">sysName</th>
                  <th className="px-3 py-2.5">Uptime</th>
                  <th className="px-3 py-2.5">Auto / Target POP (Inline Rename)</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 bg-[#0b1220]">
                {results.map((dev) => {
                  const checked = Boolean(selectedIds[dev.id]) && !dev.imported;
                  const targetPopId = rowPopOverrides[dev.id] || dev.suggestedPopId;
                  const isEditing = editingPopRowId === dev.id;
                  return (
                    <tr key={dev.id} className="hover:bg-slate-800/35">
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={Boolean(dev.imported)}
                          onChange={(e) =>
                            setSelectedIds((prev) => ({ ...prev, [dev.id]: e.target.checked }))
                          }
                          aria-label={`Select ${dev.sysName}`}
                          className="rounded border-slate-600 accent-cyan-400"
                        />
                      </td>
                      <td className="px-3 py-2.5 font-mono text-cyan-300 tabular-nums">{dev.ip}</td>
                      <td className="px-3 py-2.5">
                        <div className="inline-flex items-center gap-1.5 font-medium text-slate-100">
                          {dev.kind === 'router' ? (
                            <Router className="h-3.5 w-3.5 text-cyan-400" />
                          ) : (
                            <Cpu className="h-3.5 w-3.5 text-emerald-400" />
                          )}
                          <span>{dev.vendor}</span>
                          <span className="text-[10px] uppercase text-slate-500">{dev.kind}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-slate-300">{dev.model}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-200">{dev.sysName}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-400 tabular-nums">
                        {dev.uptime}
                      </td>
                      <td className="px-3 py-2.5">
                        {isEditing ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              autoFocus
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveInlineRename(dev);
                                }
                                if (e.key === 'Escape') {
                                  setEditingPopRowId(null);
                                }
                              }}
                              placeholder="e.g. Gazipur POP"
                              className="w-36 rounded border border-cyan-500 bg-[#090d16] px-2 py-1 text-[11px] text-slate-100 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveInlineRename(dev)}
                              aria-label="Save POP name"
                              className="rounded bg-emerald-600 p-1 text-white hover:bg-emerald-500"
                            >
                              <Check className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPopRowId(null)}
                              aria-label="Cancel rename"
                              className="rounded bg-slate-700 p-1 text-slate-200 hover:bg-slate-600"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <div className="flex items-center gap-1">
                              <select
                                value={targetPopId}
                                disabled={Boolean(dev.imported)}
                                onChange={(e) =>
                                  setRowPopOverrides((prev) => ({ ...prev, [dev.id]: e.target.value }))
                                }
                                className={`rounded border bg-[#090d16] px-2 py-1 text-[11px] disabled:opacity-60 ${
                                  dev.needsRenameReview
                                    ? 'border-amber-500/60 text-amber-200'
                                    : 'border-slate-700 text-slate-200'
                                }`}
                              >
                                {selectablePopOptions.map((opt) => (
                                  <option key={opt.id} value={opt.id}>
                                    {opt.name}
                                  </option>
                                ))}
                              </select>
                              {!dev.imported && (
                                <button
                                  type="button"
                                  title="Rename auto-generated POP inline"
                                  onClick={() => {
                                    setEditingPopRowId(dev.id);
                                    setRenameDraft(
                                      selectablePopOptions.find((o) => o.id === targetPopId)?.name ||
                                        dev.suggestedPopName
                                    );
                                  }}
                                  className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-cyan-300"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                            {dev.popSource && (
                              <div className="text-[10px] font-mono">
                                {dev.popSource === 'subnet-fallback' ? (
                                  <span className="text-amber-300">
                                    Fallback subnet{dev.isAutoPop ? ' · Auto-Create' : ''}
                                  </span>
                                ) : dev.popSource === 'sysname' ? (
                                  <span className="text-cyan-400">
                                    sysName rule{dev.isAutoPop ? ' · Auto-Create' : ''}
                                  </span>
                                ) : (
                                  <span className="text-slate-500">Matched POP</span>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        {dev.imported ? (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Imported
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                            <Wifi className="h-3 w-3" />
                            Ready ({dev.latencyMs}ms)
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Recent Scan Runs */}
      {history.length > 0 && (
        <div className="border-t border-slate-800 pt-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Server className="h-3.5 w-3.5 text-cyan-400" />
            <span>Recent SNMP Discovery Scans</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {history.slice(0, 4).map((h) => (
              <div
                key={h.id}
                className="rounded-lg border border-slate-800 bg-[#090d16] px-2.5 py-1.5 font-mono text-[10px] text-slate-300"
              >
                <span className="text-cyan-300">{h.cidr}</span> · SNMP{h.snmpVersion} ·{' '}
                {h.routerCount}R/{h.oltCount}OLT
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
