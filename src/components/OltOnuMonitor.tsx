import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Ban,
  Calculator,
  Check,
  Download,
  Edit3,
  History,
  LayoutGrid,
  List,
  Lock,
  MapPin,
  Plus,
  Power,
  Radar,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  Terminal,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { ispApi, oltEmsApi } from '../api/client';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  OltAutoSyncLogEntry,
  OltDevice,
  OltVendorBrand,
  OltVendorPreset,
  OnuBlacklistEntry,
  OnuDisconnectReason,
  OpticalHealth,
  OpticalSfpTelemetry,
  OpticalSplitter,
  Subscriber,
} from '../types';
import {
  buildFallbackOltOptical,
  evaluateOltOpticalAlert,
  useOpticalAlertThresholds,
} from '../utils/opticalThresholdAlerts';
import {
  OpticalPowerCardAlert,
  OpticalThresholdSettingsBar,
} from './OpticalPowerAlertPanel';
import { FieldOpticalCalculatorsSuite } from './FieldOpticalCalculatorsSuite';
import { disconnectReasonTone, OnuRadarDrawer } from './OnuRadarDrawer';
import { OltFiberCutAnalyzerPanel } from './enterprise-noc/OltFiberCutAnalyzerPanel';
import { VirtualOtdrPinpointPanel } from './carrier-grade/VirtualOtdrPinpointPanel';
import {
  computeOltPortUtilization,
  OltPortUtilizationChart,
} from './OltPortUtilizationChart';

const FALLBACK_22_VENDORS: OltVendorBrand[] = [
  'HUAWEI',
  'VSOL',
  'BDCOM',
  'C-DATA',
  'ECOM',
  'ZTE',
  'DBC',
  'Syrotech',
  'Solitine',
  'HAISO',
  'OPTILINK',
  'NETLINK',
  'UBIQCOM',
  'OPTIFI-LINK',
  'FOCUSCOM',
  'CORELINK',
  'LightX',
  'HSGQ',
  'Phyhome',
  'TBS',
  'BDPON',
  'MikroTik Switch/Router',
];

interface OltOnuMonitorProps {
  olts: OltDevice[];
  splitters: OpticalSplitter[];
  subscribers: Subscriber[];
  token?: string;
  canRebootOnu?: boolean;
  canManageOlt?: boolean;
  onRefreshLaser: (sub: Subscriber) => Promise<void> | void;
  onRebootOnu: (sub: Subscriber) => Promise<void> | void;
  onPollOlt: (oltId: string) => Promise<void> | void;
  onLocateOnMap: (sub: Subscriber) => void;
  onRefresh?: () => void;
  onNotify?: (msg: string) => void;
  onRequireAuth?: () => void;
}

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function resolveDisconnectReason(sub: Subscriber): OnuDisconnectReason {
  if (sub.onuDisconnectReason) return sub.onuDisconnectReason;
  if (sub.status === 'Suspended') {
    return sub.disconnectReason === 'Fiber Cut / LOS' ? 'LOS / Fiber Cut' : 'Admin Disabled';
  }
  if (sub.opticalHealth === 'LOS / Critical' || sub.onuRxDbm <= -29) return 'LOS / Fiber Cut';
  return 'Online';
}

export const OltOnuMonitor: React.FC<OltOnuMonitorProps> = ({
  olts,
  splitters,
  subscribers,
  token,
  canRebootOnu = true,
  canManageOlt = true,
  onRefreshLaser,
  onRebootOnu,
  onPollOlt,
  onLocateOnMap,
  onRefresh,
  onNotify,
  onRequireAuth,
}) => {
  const { canPromptNative, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showPwaGuide, setShowPwaGuide] = useState(false);

  const [emsTab, setEmsTab] = useState<'monitor' | 'fiber-analyzer' | 'blacklist' | 'calculators' | 'sync-logs'>('monitor');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [vendorFilter, setVendorFilter] = useState<string>('All');
  const [healthFilter, setHealthFilter] = useState<'All' | OpticalHealth>('All');
  const [search, setSearch] = useState('');

  // Distance & Rx Power Range Sliders
  const [showRangeSliders, setShowRangeSliders] = useState(false);
  const [maxDistanceM, setMaxDistanceM] = useState<number>(20000);
  const [minRxDbm, setMinRxDbm] = useState<number>(-35);
  const [maxRxDbm, setMaxRxDbm] = useState<number>(-8);

  // EMS Backend State
  const [emsOlts, setEmsOlts] = useState<OltDevice[]>(olts);
  const [vendorPresets, setVendorPresets] = useState<OltVendorPreset[]>([]);
  const [onuBlacklist, setOnuBlacklist] = useState<OnuBlacklistEntry[]>([]);
  const [syncLogs, setSyncLogs] = useState<OltAutoSyncLogEntry[]>([]);

  // Busy flags
  const [busySubId, setBusySubId] = useState<string | null>(null);
  const [busyOltId, setBusyOltId] = useState<string | null>(null);
  const [busySync, setBusySync] = useState(false);
  const [busyBulkDelete, setBusyBulkDelete] = useState(false);

  // Bulk Select & Inline Description Editor
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false);
  const [editingDescId, setEditingDescId] = useState<string | null>(null);
  const [draftDesc, setDraftDesc] = useState('');

  // Deep ONU Radar Drawer
  const [radarSub, setRadarSub] = useState<Subscriber | null>(null);

  // Add/Edit 22+ Brand OLT Modal
  const [showOltModal, setShowOltModal] = useState(false);
  const [oltForm, setOltForm] = useState<{
    id?: string;
    name: string;
    vendor: OltVendorBrand;
    model: string;
    ponType: OltDevice['ponType'];
    ipAddress: string;
    totalPonPorts: number;
    txPowerDbm: number;
    location: string;
    consoleProtocol: NonNullable<OltDevice['consoleProtocol']>;
    consolePort: number;
    consoleUsername: string;
    consolePassword: string;
    firmwareVersion: string;
  }>({
    name: '',
    vendor: 'HUAWEI',
    model: 'MA5800-X7',
    ponType: 'GPON',
    ipAddress: '10.255.10.22',
    totalPonPorts: 16,
    txPowerDbm: 5.2,
    location: 'Dhaka Core POP Rack-02',
    consoleProtocol: 'SSH',
    consolePort: 22,
    consoleUsername: 'root',
    consolePassword: '',
    firmwareVersion: 'V800R021C10',
  });
  const [savingOlt, setSavingOlt] = useState(false);

  // 1-Click OLT Console Terminal Modal
  const [consoleState, setConsoleState] = useState<{
    olt: OltDevice;
    sessionId: string;
    prompt: string;
    lines: string[];
    quickCommands: string[];
  } | null>(null);
  const [consoleCmd, setConsoleCmd] = useState('');
  const [execBusy, setExecBusy] = useState(false);

  // Profile Import Modal (.json / .cfg)
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFormat, setImportFormat] = useState<'json' | 'cfg'>('json');
  const [importText, setImportText] = useState('');
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Blacklist Add Form
  const [blMac, setBlMac] = useState('');
  const [blOltId, setBlOltId] = useState('');
  const [blPonPort, setBlPonPort] = useState('GPON 0/1/1');
  const [blReason, setBlReason] = useState('Rogue optical chatter / unauthorized ONU clone');
  const [blBusy, setBlBusy] = useState(false);

  useEffect(() => {
    setEmsOlts(olts);
  }, [olts]);

  async function loadEmsOverview() {
    if (!token) return;
    try {
      const res = await oltEmsApi.getOverview(token);
      setEmsOlts(res.olts);
      setVendorPresets(res.vendorPresets);
      setOnuBlacklist(res.onuBlacklist);
      setSyncLogs(res.syncLogs);
      if (!blOltId && res.olts[0]) setBlOltId(res.olts[0].id);
    } catch {
      // keep prop fallback cleanly
    }
  }

  useEffect(() => {
    void loadEmsOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const activeOlts = emsOlts.length > 0 ? emsOlts : olts;

  // Real-time OLT PON laser & downstream optical power threshold alerts
  const [liveOltOpticalEnabled, setLiveOltOpticalEnabled] = useState(true);
  const [pollingOltOptical, setPollingOltOptical] = useState(false);
  const [oltOpticalSampleAt, setOltOpticalSampleAt] = useState<string | null>(null);
  const [liveOpticalByOlt, setLiveOpticalByOlt] = useState<Record<string, OpticalSfpTelemetry>>({});
  const [onlyDegradedOlts, setOnlyDegradedOlts] = useState(false);
  const {
    thresholds: opticalThresholds,
    updateThresholds: updateOpticalThresholds,
    resetThresholds: resetOpticalThresholds,
    ackedMap: opticalAckedMap,
    toggleAcknowledge: toggleOpticalAcknowledge,
  } = useOpticalAlertThresholds();

  const pollOltOpticalTelemetry = useCallback(async () => {
    if (!token) return;
    setPollingOltOptical(true);
    try {
      const snap = await ispApi.getMikrotikThroughput(token);
      setOltOpticalSampleAt(snap.sampledAt);
      const next: Record<string, OpticalSfpTelemetry> = {};
      Object.entries(snap.olts || {}).forEach(([oltId, metric]) => {
        if (metric.optical) next[oltId] = metric.optical;
      });
      setLiveOpticalByOlt(next);
    } catch {
      // Keep last known optical snapshot on transient failure
    } finally {
      setPollingOltOptical(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    void pollOltOpticalTelemetry();
    if (!liveOltOpticalEnabled) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      void pollOltOpticalTelemetry();
    }, 12000);
    return () => window.clearInterval(timer);
  }, [token, liveOltOpticalEnabled, pollOltOpticalTelemetry]);

  const oltOpticalSummary = useMemo(() => {
    const byId: Record<
      string,
      {
        optical: OpticalSfpTelemetry;
        evaluation: ReturnType<typeof evaluateOltOpticalAlert>;
      }
    > = {};
    let critical = 0;
    let warning = 0;
    let nominal = 0;

    activeOlts.forEach((olt, idx) => {
      const oltSubs = subscribers.filter((s) => s.oltId === olt.id);
      const optical =
        liveOpticalByOlt[olt.id] || buildFallbackOltOptical(olt, oltSubs, idx);
      const evaluation = evaluateOltOpticalAlert(olt, oltSubs, optical, opticalThresholds);
      byId[olt.id] = { optical, evaluation };
      if (evaluation.severity === 'critical') critical += 1;
      else if (evaluation.severity === 'warning') warning += 1;
      else nominal += 1;
    });

    return { byId, critical, warning, nominal };
  }, [activeOlts, subscribers, liveOpticalByOlt, opticalThresholds]);

  const visibleOlts = useMemo(() => {
    if (!onlyDegradedOlts) return activeOlts;
    return activeOlts.filter((olt) => {
      const ev = oltOpticalSummary.byId[olt.id]?.evaluation;
      return ev ? ev.severity !== 'nominal' : false;
    });
  }, [activeOlts, onlyDegradedOlts, oltOpticalSummary]);

  const oltPortUtilizationRows = useMemo(
    () => computeOltPortUtilization(activeOlts, splitters, subscribers),
    [activeOlts, splitters, subscribers]
  );

  const oltPortUtilizationById = useMemo(() => {
    const map: Record<string, (typeof oltPortUtilizationRows)[number]> = {};
    oltPortUtilizationRows.forEach((row) => {
      map[row.olt.id] = row;
    });
    return map;
  }, [oltPortUtilizationRows]);

  const availableVendors = useMemo(() => {
    const present = Array.from(new Set(activeOlts.map((o) => o.vendor)));
    return present.length > 0 ? present : ['VSOL', 'BDCOM', 'TBS'];
  }, [activeOlts]);

  const filtered = useMemo(() => {
    return subscribers.filter((s) => {
      const olt = activeOlts.find((o) => o.id === s.oltId);
      if (vendorFilter !== 'All' && olt?.vendor !== vendorFilter) return false;
      if (healthFilter !== 'All' && s.opticalHealth !== healthFilter) return false;
      const totalMeters = (s.oltToSplitterMeters || 0) + (s.splitterToOnuMeters || 0);
      if (totalMeters > maxDistanceM) return false;
      if (s.onuRxDbm < minRxDbm || s.onuRxDbm > maxRxDbm) return false;

      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.userId.toLowerCase().includes(q) ||
        s.pppoeUsername.toLowerCase().includes(q) ||
        s.onuMac.toLowerCase().includes(q) ||
        (s.onuDescription || '').toLowerCase().includes(q) ||
        (olt?.name.toLowerCase().includes(q) ?? false) ||
        (olt?.vendor.toLowerCase().includes(q) ?? false)
      );
    });
  }, [subscribers, activeOlts, vendorFilter, healthFilter, maxDistanceM, minRxDbm, maxRxDbm, search]);

  function applyVendorPreset(vendor: OltVendorBrand) {
    const preset = vendorPresets.find((p) => p.vendor === vendor);
    setOltForm((prev) => ({
      ...prev,
      vendor,
      model: preset?.sampleModels[0] || `${vendor}-GPON-8P`,
      ponType: preset?.defaultPonType || (vendor === 'MikroTik Switch/Router' ? 'Switch/Router' : 'GPON'),
      consoleProtocol:
        preset?.defaultProtocol || (vendor === 'MikroTik Switch/Router' ? 'RouterOS API' : 'SSH'),
      consolePort: preset?.defaultPort || (vendor === 'MikroTik Switch/Router' ? 8728 : 22),
      totalPonPorts: preset?.defaultPonPorts || 8,
    }));
  }

  async function handleSaveOlt(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onNotify?.('Sign in as System / Admin / NOC to save OLT hardware profiles.');
      onRequireAuth?.();
      return;
    }
    setSavingOlt(true);
    try {
      const res = await oltEmsApi.saveOlt(token, oltForm);
      setEmsOlts(res.olts);
      setShowOltModal(false);
      onNotify?.(res.message);
      onRefresh?.();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to save OLT');
    } finally {
      setSavingOlt(false);
    }
  }

  async function handleConsoleLogin(olt: OltDevice) {
    if (!token) {
      onNotify?.('Sign in as NOC / Engineer / System to open 1-Click encrypted OLT console.');
      onRequireAuth?.();
      return;
    }
    setBusyOltId(olt.id);
    try {
      const res = await oltEmsApi.consoleLogin(token, olt.id);
      setConsoleState({
        olt: res.olt,
        sessionId: res.sessionId,
        prompt: res.prompt,
        lines: res.bannerLines,
        quickCommands: res.quickCommands,
      });
      setConsoleCmd('');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : '1-Click console login failed');
    } finally {
      setBusyOltId(null);
    }
  }

  async function handleConsoleExec(cmdText: string) {
    if (!token || !consoleState || !cmdText.trim()) return;
    setExecBusy(true);
    try {
      const res = await oltEmsApi.consoleExec(token, consoleState.olt.id, cmdText.trim());
      setConsoleState((prev) =>
        prev
          ? {
              ...prev,
              lines: [...prev.lines, `${prev.prompt} ${res.command}`, ...res.outputLines],
            }
          : null
      );
      setConsoleCmd('');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Console command failed');
    } finally {
      setExecBusy(false);
    }
  }

  async function handleExportProfile(olt: OltDevice, format: 'json' | 'cfg') {
    if (!token) {
      onNotify?.('Sign in to export OLT profile backup.');
      onRequireAuth?.();
      return;
    }
    setBusyOltId(olt.id);
    try {
      const res = await oltEmsApi.exportProfile(token, olt.id, format);
      downloadTextFile(
        res.filename,
        res.content,
        format === 'json' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8'
      );
      onNotify?.(`Exported ${res.filename} (${format.toUpperCase()}) for instant backup & cloning.`);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Profile export failed');
    } finally {
      setBusyOltId(null);
    }
  }

  async function handleImportProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onNotify?.('Sign in as NOC / Admin / System to import an OLT profile.');
      onRequireAuth?.();
      return;
    }
    setImporting(true);
    try {
      const res = await oltEmsApi.importProfile(token, { format: importFormat, content: importText });
      setEmsOlts(res.olts);
      setShowImportModal(false);
      setImportText('');
      onNotify?.(res.message);
      onRefresh?.();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Profile import failed');
    } finally {
      setImporting(false);
    }
  }

  async function handleAutoSyncDescriptions(oltId = 'ALL') {
    if (!token) {
      onNotify?.('Sign in to run 1-Click Auto-Sync ONU Descriptions.');
      onRequireAuth?.();
      return;
    }
    setBusySync(true);
    try {
      const res = await oltEmsApi.autoSyncOnuDescriptions(token, oltId);
      setSyncLogs(res.syncLogs);
      onNotify?.(res.message);
      onRefresh?.();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Auto-Sync failed');
    } finally {
      setBusySync(false);
    }
  }

  async function handleSaveInlineDescription(sub: Subscriber) {
    if (!token) {
      onNotify?.('Sign in to edit ONU description.');
      onRequireAuth?.();
      return;
    }
    setBusySubId(sub.id);
    try {
      const res = await oltEmsApi.updateOnuDescription(token, sub.id, draftDesc);
      setEditingDescId(null);
      onNotify?.(res.message);
      onRefresh?.();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update ONU description');
    } finally {
      setBusySubId(null);
    }
  }

  async function handleBulkDeleteConfirm() {
    if (!token) {
      onNotify?.('Sign in as NOC / Admin / System for Bulk ONU Delete.');
      onRequireAuth?.();
      return;
    }
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setBusyBulkDelete(true);
    try {
      const res = await oltEmsApi.bulkDeleteOnus(token, ids);
      setSelectedIds(new Set());
      setConfirmBulkOpen(false);
      onNotify?.(res.message);
      onRefresh?.();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Bulk ONU Delete failed');
    } finally {
      setBusyBulkDelete(false);
    }
  }

  async function handleBlacklistSubscriber(sub: Subscriber) {
    if (!token) {
      onNotify?.('Sign in as NOC / Admin / System to blacklist an ONU.');
      onRequireAuth?.();
      return;
    }
    setBusySubId(sub.id);
    try {
      const res = await oltEmsApi.addBlacklist(token, {
        onuMac: sub.onuMac,
        oltId: sub.oltId,
        ponPort: sub.ponPort,
        reason: `Blocked from OLT EMS (${sub.userId} / ${sub.pppoeUsername})`,
        subscriberRef: sub.userId,
      });
      setOnuBlacklist(res.onuBlacklist);
      onNotify?.(res.message);
      onRefresh?.();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to blacklist ONU');
    } finally {
      setBusySubId(null);
    }
  }

  async function handleAddManualBlacklist(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onNotify?.('Sign in as NOC / Admin / System to add ONU blacklist entry.');
      onRequireAuth?.();
      return;
    }
    setBlBusy(true);
    try {
      const res = await oltEmsApi.addBlacklist(token, {
        onuMac: blMac,
        oltId: blOltId || activeOlts[0]?.id,
        ponPort: blPonPort,
        reason: blReason,
      });
      setOnuBlacklist(res.onuBlacklist);
      setBlMac('');
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to add blacklist entry');
    } finally {
      setBlBusy(false);
    }
  }

  async function handleRemoveBlacklist(entryId: string) {
    if (!token) return;
    setBlBusy(true);
    try {
      const res = await oltEmsApi.removeBlacklist(token, entryId);
      setOnuBlacklist(res.onuBlacklist);
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to unblock ONU');
    } finally {
      setBlBusy(false);
    }
  }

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

  async function handleInstallEmsApp() {
    if (canPromptNative) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') {
        onNotify?.('OLT EMS App installed on your device!');
      }
      return;
    }
    setShowPwaGuide(true);
  }

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((s) => selectedIds.has(s.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((s) => s.id)));
    }
  };

  const signalPct = (rx: number) => Math.max(4, Math.min(100, Math.round(((rx + 33) / 19) * 100)));
  const vendorListForForm = vendorPresets.length > 0 ? vendorPresets.map((p) => p.vendor) : FALLBACK_22_VENDORS;

  return (
    <div className="space-y-5">
      {/* Top Multi-Brand OLT EMS Toolbar */}
      <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>Multi-Brand OLT EMS</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-cyan-300">22+ OLT Vendors Supported</span>
              <span aria-hidden="true">·</span>
              <span>AES-256 Credential Vault</span>
            </div>
            <h2 className="mt-0.5 text-base font-bold text-white">
              Multi-Vendor OLT Chassis, Auto-Sync &amp; Deep ONU Diagnostics
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canManageOlt && (
              <button
                type="button"
                onClick={() => {
                  setOltForm({
                    name: '',
                    vendor: 'HUAWEI',
                    model: 'MA5800-X7',
                    ponType: 'GPON',
                    ipAddress: '10.255.10.25',
                    totalPonPorts: 16,
                    txPowerDbm: 5.2,
                    location: 'Core POP OLT Rack',
                    consoleProtocol: 'SSH',
                    consolePort: 22,
                    consoleUsername: 'root',
                    consolePassword: '',
                    firmwareVersion: 'V800R021C10',
                  });
                  setShowOltModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add OLT (22+ Brands)</span>
              </button>
            )}

            {canManageOlt && (
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/50 whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5 text-cyan-400" />
                <span>Import .JSON / .CFG</span>
              </button>
            )}

            <button
              type="button"
              disabled={busySync}
              onClick={() => void handleAutoSyncDescriptions('ALL')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50 whitespace-nowrap"
            >
              <Wand2 className={`h-3.5 w-3.5 ${busySync ? 'animate-spin' : ''}`} />
              <span>{busySync ? 'Syncing ONUs...' : '1-Click Auto-Sync Descriptions'}</span>
            </button>

            {!isInstalled && (
              <button
                type="button"
                onClick={() => void handleInstallEmsApp()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 whitespace-nowrap"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Install OLT EMS App</span>
              </button>
            )}
          </div>
        </div>

        {/* EMS Workspace Segmented Tabs */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-800 pt-3">
          {[
            { id: 'monitor', label: `OLT & ONU Monitor (${subscribers.length})`, icon: Server },
            { id: 'fiber-analyzer', label: 'Dying-Gasp & Fiber-Cut Analyzer', icon: Activity },
            { id: 'blacklist', label: `ONU Blacklist Manager (${onuBlacklist.length})`, icon: Ban },
            { id: 'calculators', label: 'Optical Power & Splitter Calculators', icon: Calculator },
            { id: 'sync-logs', label: `Auto-Sync Logs (${syncLogs.length})`, icon: History },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = emsTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setEmsTab(tab.id as typeof emsTab)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/35'
                    : 'text-slate-400 hover:text-slate-100 border border-transparent'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB: SMART DYING-GASP, VIRTUAL OTDR & PREDICTIVE FIBER-CUT ANALYZER */}
      {emsTab === 'fiber-analyzer' && (
        <div className="space-y-6">
          <VirtualOtdrPinpointPanel
            olts={emsOlts}
            splitters={splitters}
            subscribers={subscribers}
            onLocateOnMap={onLocateOnMap}
          />
          <OltFiberCutAnalyzerPanel
            olts={emsOlts}
            splitters={splitters}
            subscribers={subscribers}
            onInspectRadar={(sub) => setRadarSub(sub)}
            onLocateOnMap={onLocateOnMap}
          />
        </div>
      )}

      {/* TAB: OPTICAL POWER BUDGET & PON SPLITTER CALCULATORS */}
      {emsTab === 'calculators' && <FieldOpticalCalculatorsSuite />}

      {/* TAB: ONU BLACKLIST MANAGER */}
      {emsTab === 'blacklist' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleAddManualBlacklist}
            className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5 lg:col-span-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <ShieldAlert className="h-4 w-4 text-rose-400" />
              <span>Block Rogue ONU MAC / SN</span>
            </div>
            <p className="text-xs text-slate-400">
              Prevent rogue optical chatter or cloned ONU serials from registering on PON ports.
            </p>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">ONU MAC / GPON Serial</label>
              <input
                type="text"
                required
                value={blMac}
                onChange={(e) => setBlMac(e.target.value)}
                placeholder="AA:BB:CC:11:22:33"
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-rose-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Target OLT</label>
                <select
                  value={blOltId}
                  onChange={(e) => setBlOltId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-white"
                >
                  {activeOlts.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">PON Port</label>
                <input
                  type="text"
                  value={blPonPort}
                  onChange={(e) => setBlPonPort(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-2 font-mono text-xs text-white"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Block Reason</label>
              <input
                type="text"
                required
                value={blReason}
                onChange={(e) => setBlReason(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              disabled={blBusy || !canManageOlt}
              className="w-full rounded-lg bg-rose-600 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50"
            >
              {blBusy ? 'Adding...' : 'Add to OLT Blacklist'}
            </button>
          </form>

          <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5 lg:col-span-8">
            <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="text-sm font-bold text-white">Active ONU Blacklist Registry</div>
              <span className="font-mono text-xs text-rose-300 tabular-nums">
                {onuBlacklist.length} Blocked Device{onuBlacklist.length === 1 ? '' : 's'}
              </span>
            </div>
            {onuBlacklist.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No ONU MAC addresses are currently blacklisted.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3 font-medium">ONU MAC / SN</th>
                      <th className="py-2 pr-3 font-medium">OLT &amp; PON</th>
                      <th className="py-2 pr-3 font-medium">Reason</th>
                      <th className="py-2 pr-3 font-medium">Blocked By</th>
                      <th className="py-2 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {onuBlacklist.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2.5 pr-3 font-mono font-bold text-rose-300">{item.onuMac}</td>
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-slate-200">{item.oltName}</div>
                          <div className="font-mono text-[11px] text-slate-400">{item.ponPort}</div>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-300">{item.reason}</td>
                        <td className="py-2.5 pr-3 text-[11px] text-slate-400">
                          <div>{item.blockedBy}</div>
                          <div className="font-mono tabular-nums">
                            {new Date(item.blockedAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="py-2.5 text-right">
                          {canManageOlt && (
                            <button
                              type="button"
                              disabled={blBusy}
                              onClick={() => void handleRemoveBlacklist(item.id)}
                              className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:border-emerald-500/40"
                            >
                              Unblock
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: AUTO-SYNC EXECUTION HISTORY */}
      {emsTab === 'sync-logs' && (
        <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <div className="text-sm font-bold text-white">ONU Auto-Sync Description Push History</div>
              <div className="text-xs text-slate-400">
                Matches ONU MAC addresses with active MikroTik PPPoE/MAC-Reseller usernames and pushes{' '}
                <span className="font-mono text-cyan-300">CustID_Username_Phone_Zone</span> directly to OLT ports.
              </div>
            </div>
            <button
              type="button"
              disabled={busySync}
              onClick={() => void handleAutoSyncDescriptions('ALL')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>Run Auto-Sync Now</span>
            </button>
          </div>
          <div className="space-y-3">
            {syncLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-lg border border-slate-800 bg-[#080d18] p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="font-semibold text-white">
                    {log.oltName}{' '}
                    <span className="font-mono text-emerald-400">
                      · {log.pushedCount} ONUs Synced
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                    By {log.triggeredBy} · {new Date(log.executedAt).toLocaleString()}
                  </div>
                </div>
                <div className="rounded-md border border-slate-800/80 bg-[#050810] p-2.5 font-mono text-[11px] text-cyan-200 space-y-1">
                  {log.sampleCommands.map((cmd, idx) => (
                    <div key={idx} className="truncate">
                      $ {cmd}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: MAIN OLT & ONU MONITOR */}
      {emsTab === 'monitor' && (
        <>
          {/* Real-Time OLT Optical Power Threshold Alert Strip */}
          <OpticalThresholdSettingsBar
            scope="olt"
            criticalCount={oltOpticalSummary.critical}
            warningCount={oltOpticalSummary.warning}
            nominalCount={oltOpticalSummary.nominal}
            thresholds={opticalThresholds}
            onUpdateThresholds={updateOpticalThresholds}
            onResetThresholds={resetOpticalThresholds}
            showOnlyAlerts={onlyDegradedOlts}
            onToggleOnlyAlerts={() => setOnlyDegradedOlts((v) => !v)}
            liveEnabled={liveOltOpticalEnabled}
            onToggleLive={() => setLiveOltOpticalEnabled((v) => !v)}
            polling={pollingOltOptical}
            onPollNow={() => void pollOltOpticalTelemetry()}
            lastSampleAt={oltOpticalSampleAt}
          />

          {/* Visual OLT PON Port Utilization Breakdown Chart (Active vs Spare PON) */}
          <OltPortUtilizationChart
            rows={oltPortUtilizationRows}
            selectedOltName={search}
            pollingOltId={busyOltId}
            lastSampleAt={oltOpticalSampleAt}
            onSelectOlt={(olt, ponPortLabel) => {
              setVendorFilter(olt.vendor);
              setHealthFilter('All');
              setSearch(olt.name);
              if (ponPortLabel) {
                onNotify?.(`Filtered ONU view to ${olt.name} (${ponPortLabel}).`);
              }
            }}
          />

          {/* Multi-Brand OLT Chassis Strip */}
          {visibleOlts.length === 0 ? (
            <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] px-5 py-8 text-center text-xs text-slate-400">
              All OLT chassis are currently within optical power thresholds.{' '}
              <button
                type="button"
                onClick={() => setOnlyDegradedOlts(false)}
                className="font-semibold text-cyan-300 hover:underline"
              >
                Show all OLT chassis
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visibleOlts.map((olt) => {
                const opticalBundle = oltOpticalSummary.byId[olt.id];
                const opticalSeverity = opticalBundle?.evaluation.severity || 'nominal';
                const opticalAckedAt = opticalAckedMap[`olt:${olt.id}`];
                const cardBorderTone =
                  opticalSeverity === 'critical' && !opticalAckedAt
                    ? 'border-rose-500/55'
                    : opticalSeverity === 'warning' && !opticalAckedAt
                      ? 'border-amber-500/45'
                      : 'border-slate-800';

                return (
                  <div
                    key={olt.id}
                    className={`noc-card rounded-xl border bg-[#0b1220] p-4 transition-colors ${cardBorderTone}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10">
                          <Server className="h-4 w-4 text-cyan-400" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-bold text-slate-100">{olt.name}</span>
                            <span className="font-mono text-[11px] font-semibold text-cyan-400 shrink-0">
                              {olt.vendor}
                            </span>
                          </div>
                          <div className="truncate font-mono text-[11px] text-slate-400">
                            {olt.ipAddress} · {olt.model} · {olt.ponType} ({olt.totalPonPorts} PON)
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => triggerOltPoll(olt.id)}
                        disabled={busyOltId === olt.id}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/50 whitespace-nowrap shrink-0"
                      >
                        <RefreshCw className={`h-3 w-3 ${busyOltId === olt.id ? 'animate-spin' : ''}`} />
                        <span>Poll</span>
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-2.5 font-mono text-xs tabular-nums">
                      <span className="text-slate-400">
                        Tx: <strong className="text-emerald-400">+{olt.txPowerDbm.toFixed(1)} dBm</strong>
                      </span>
                      <span className="text-slate-400">
                        ONUs: <strong className="text-slate-100">{olt.activeOnus}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                        <Lock className="h-3 w-3" />
                        <span>{olt.consoleProtocol || 'SSH'} Vault</span>
                      </span>
                    </div>

                    {/* Per-Chassis Active vs Spare PON Utilization Micro-Bar */}
                    {oltPortUtilizationById[olt.id] && (
                      <div className="mt-2.5 space-y-1 font-mono text-[11px] tabular-nums">
                        <div className="flex items-center justify-between text-slate-400">
                          <span>
                            PON Ports:{' '}
                            <strong className="text-cyan-300">
                              {oltPortUtilizationById[olt.id].activePorts} Active
                            </strong>{' '}
                            / <strong className="text-emerald-400">{oltPortUtilizationById[olt.id].sparePorts} Spare</strong>
                          </span>
                          <span className="text-slate-300 font-semibold">
                            {oltPortUtilizationById[olt.id].utilizationPct}%
                          </span>
                        </div>
                        <div className="flex h-1.5 w-full overflow-hidden rounded bg-slate-800">
                          <div
                            className={`pon-bar-segment h-full bg-cyan-400 ${
                              busyOltId === olt.id || pollingOltOptical ? 'pon-bar-segment-pulse' : ''
                            }`}
                            style={{
                              width: `${(oltPortUtilizationById[olt.id].healthyActivePorts / oltPortUtilizationById[olt.id].totalPorts) * 100}%`,
                            }}
                          />
                          {oltPortUtilizationById[olt.id].degradedPorts > 0 && (
                            <div
                              className={`pon-bar-segment h-full bg-amber-400 ${
                                busyOltId === olt.id || pollingOltOptical ? 'pon-bar-segment-pulse' : ''
                              }`}
                              style={{
                                width: `${(oltPortUtilizationById[olt.id].degradedPorts / oltPortUtilizationById[olt.id].totalPorts) * 100}%`,
                              }}
                            />
                          )}
                        </div>
                      </div>
                    )}

                    {/* Real-Time Optical Power Threshold Alert Strip */}
                    {opticalBundle && (
                      <div className="mt-3">
                        <OpticalPowerCardAlert
                          mode="olt"
                          optical={opticalBundle.optical}
                          evaluation={opticalBundle.evaluation}
                          acknowledgedAt={opticalAckedAt}
                          onToggleAcknowledge={() => toggleOpticalAcknowledge(`olt:${olt.id}`)}
                          onInspectDegradedOnus={() => {
                            setVendorFilter(olt.vendor);
                            setHealthFilter(
                              (opticalBundle.evaluation.criticalOnuCount ?? 0) > 0
                                ? 'LOS / Critical'
                                : 'Weak Signal'
                            );
                            setSearch(olt.name);
                          }}
                        />
                      </div>
                    )}

                    {/* Seamless 1-Click Console Login + Export .JSON / .CFG */}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-800/70 pt-2.5">
                      <button
                        type="button"
                        disabled={busyOltId === olt.id}
                        onClick={() => void handleConsoleLogin(olt)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25 whitespace-nowrap"
                      >
                        <Terminal className="h-3 w-3" />
                        <span>1-Click Console</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExportProfile(olt, 'json')}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-semibold text-slate-300 hover:border-cyan-500/40 whitespace-nowrap"
                        title="Export OLT JSON profile for backup/cloning"
                      >
                        <Download className="h-3 w-3" />
                        <span>.JSON</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExportProfile(olt, 'cfg')}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-semibold text-slate-300 hover:border-cyan-500/40 whitespace-nowrap"
                        title="Export OLT CLI .cfg config backup"
                      >
                        <Download className="h-3 w-3" />
                        <span>.CFG</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleAutoSyncDescriptions(olt.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
                        title="Auto-Sync ONU descriptions on this OLT"
                      >
                        <Wand2 className="h-3 w-3" />
                        <span>Sync</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ONU Monitoring Grid + Range Sliders + Bulk Ops */}
          <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={vendorFilter}
                  onChange={(e) => setVendorFilter(e.target.value)}
                  aria-label="Filter by OLT vendor"
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1.5 text-xs font-semibold text-slate-200 focus:border-cyan-500 focus:outline-none"
                >
                  <option value="All">All OLT Brands ({activeOlts.length})</option>
                  {availableVendors.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>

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

                <button
                  type="button"
                  onClick={() => setShowRangeSliders((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                    showRangeSliders
                      ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-700 bg-[#090d16] text-slate-300 hover:border-cyan-500/40'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Distance &amp; Rx Sliders</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedIds.size > 0 && canManageOlt && (
                  <button
                    type="button"
                    onClick={() => setConfirmBulkOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-600/20 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-600/35 whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Bulk Delete ({selectedIds.size})</span>
                  </button>
                )}

                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search client, MAC, desc..."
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

            {/* Distance & Rx Power Range Sliders Bar */}
            {showRangeSliders && (
              <div className="mt-4 grid grid-cols-1 gap-4 rounded-lg border border-slate-800 bg-[#080d18] p-4 md:grid-cols-3">
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-slate-400">Max Fiber Distance</span>
                    <span className="font-mono font-bold text-cyan-300 tabular-nums">
                      &le; {maxDistanceM.toLocaleString()}m ({(maxDistanceM / 1000).toFixed(1)} km)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={200}
                    max={20000}
                    step={200}
                    value={maxDistanceM}
                    onChange={(e) => setMaxDistanceM(Number(e.target.value))}
                    className="h-1.5 w-full accent-cyan-400"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-slate-400">Min Optical Rx Power</span>
                    <span className="font-mono font-bold text-amber-300 tabular-nums">
                      &ge; {minRxDbm} dBm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-35}
                    max={-12}
                    step={0.5}
                    value={minRxDbm}
                    onChange={(e) => setMinRxDbm(Math.min(Number(e.target.value), maxRxDbm - 1))}
                    className="h-1.5 w-full accent-amber-400"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-slate-400">Max Optical Rx Power</span>
                    <span className="font-mono font-bold text-emerald-300 tabular-nums">
                      &le; {maxRxDbm} dBm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-30}
                    max={-8}
                    step={0.5}
                    value={maxRxDbm}
                    onChange={(e) => setMaxRxDbm(Math.max(Number(e.target.value), minRxDbm + 1))}
                    className="h-1.5 w-full accent-emerald-400"
                  />
                </div>
              </div>
            )}

            {viewMode === 'table' ? (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="w-8 py-2.5 pr-2">
                        <input
                          type="checkbox"
                          checked={allFilteredSelected}
                          onChange={toggleSelectAll}
                          aria-label="Select all filtered ONUs"
                          className="h-3.5 w-3.5 accent-cyan-500"
                        />
                      </th>
                      <th className="py-2.5 pr-3 font-medium">Client &amp; OLT Description</th>
                      <th className="py-2.5 pr-3 font-medium">ONU MAC &amp; Disconnect Reason</th>
                      <th className="py-2.5 pr-3 font-medium">OLT / PON / VLAN</th>
                      <th className="py-2.5 pr-3 font-medium">Optical Laser (Rx/Tx)</th>
                      <th className="py-2.5 pr-3 font-medium text-right">Distance</th>
                      <th className="py-2.5 text-right font-medium">EMS Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filtered.map((sub) => {
                      const olt = activeOlts.find((o) => o.id === sub.oltId);
                      const spl = splitters.find((sp) => sp.id === sub.splitterId);
                      const totalMeters = sub.oltToSplitterMeters + sub.splitterToOnuMeters;
                      const pct = signalPct(sub.onuRxDbm);
                      const disconnectReason = resolveDisconnectReason(sub);
                      const tone =
                        sub.opticalHealth === 'Optimal'
                          ? { text: 'text-emerald-400', bar: 'bg-emerald-500' }
                          : sub.opticalHealth === 'Weak Signal'
                            ? { text: 'text-amber-400', bar: 'bg-amber-500' }
                            : { text: 'text-rose-400', bar: 'bg-rose-500' };
                      const descDisplay =
                        sub.onuDescription ||
                        `${sub.userId}_${sub.pppoeUsername}_${sub.phone.replace(/[^0-9]/g, '').slice(-11)}`;

                      return (
                        <tr key={sub.id} className="hover:bg-slate-800/35">
                          <td className="py-3 pr-2">
                            <input
                              type="checkbox"
                              checked={selectedIds.has(sub.id)}
                              onChange={() => toggleSelectRow(sub.id)}
                              aria-label={`Select ONU ${sub.userId}`}
                              className="h-3.5 w-3.5 accent-cyan-500"
                            />
                          </td>
                          <td className="py-3 pr-3">
                            <div className="font-semibold text-slate-100">{sub.fullName}</div>
                            {editingDescId === sub.id ? (
                              <div className="mt-1 flex items-center gap-1">
                                <input
                                  type="text"
                                  value={draftDesc}
                                  onChange={(e) => setDraftDesc(e.target.value)}
                                  className="w-48 rounded border border-cyan-500/60 bg-[#050810] px-2 py-0.5 font-mono text-[11px] text-cyan-200 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  disabled={busySubId === sub.id}
                                  onClick={() => void handleSaveInlineDescription(sub)}
                                  className="rounded bg-emerald-600 p-1 text-white hover:bg-emerald-500"
                                  title="Save ONU Description"
                                >
                                  <Check className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingDescId(null)}
                                  className="rounded bg-slate-800 p-1 text-slate-300 hover:text-white"
                                  title="Cancel edit"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            ) : (
                              <div className="mt-0.5 flex items-center gap-1.5">
                                <span
                                  className="max-w-[230px] truncate font-mono text-[11px] text-cyan-400"
                                  title={descDisplay}
                                >
                                  {descDisplay}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingDescId(sub.id);
                                    setDraftDesc(descDisplay);
                                  }}
                                  className="text-slate-500 hover:text-cyan-300"
                                  title="Inline Edit ONU Description"
                                >
                                  <Edit3 className="h-3 w-3" />
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="py-3 pr-3 font-mono">
                            <div className="text-slate-200">{sub.onuMac}</div>
                            <div className="mt-0.5 text-[11px] font-sans">
                              <span className="text-slate-500">{sub.onuModel}</span>
                              <span className="mx-1.5 text-slate-700">·</span>
                              <span className={`font-semibold ${disconnectReasonTone(disconnectReason)}`}>
                                {disconnectReason}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 pr-3">
                            <div className="font-medium text-slate-200">
                              {olt?.name || 'OLT'} ({olt?.vendor})
                            </div>
                            <div className="font-mono text-[11px] text-slate-400">
                              {sub.ponPort} · V{sub.vlanId} · {spl?.code}
                            </div>
                          </td>
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-1.5 font-mono tabular-nums">
                              <Activity className={`h-3.5 w-3.5 ${tone.text}`} />
                              <span className={`font-bold ${tone.text}`}>
                                {sub.onuRxDbm.toFixed(2)} dBm
                              </span>
                              <span className="text-[11px] text-slate-500">
                                / +{sub.onuTxDbm.toFixed(1)}
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-slate-800">
                              <div className={`h-full ${tone.bar}`} style={{ width: `${pct}%` }} />
                            </div>
                          </td>
                          <td className="py-3 pr-3 text-right font-mono tabular-nums">
                            <div className="font-bold text-slate-100">{totalMeters.toLocaleString()}m</div>
                            <div className="text-[10px] text-slate-500">
                              {sub.oltToSplitterMeters}+{sub.splitterToOnuMeters}m
                            </div>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setRadarSub(sub)}
                                title="Open ONU Radar & Downstream MAC Table"
                                className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25 whitespace-nowrap"
                              >
                                <Radar className="h-3 w-3" />
                                <span>Radar</span>
                              </button>
                              <button
                                type="button"
                                disabled={busySubId === sub.id}
                                onClick={() => triggerRefresh(sub)}
                                title="Refresh Optical Power"
                                className="rounded-md border border-slate-700 bg-slate-800/80 p-1.5 text-slate-200 hover:border-cyan-500/50"
                              >
                                <RefreshCw className={`h-3 w-3 ${busySubId === sub.id ? 'animate-spin' : ''}`} />
                              </button>
                              {canRebootOnu && (
                                <button
                                  type="button"
                                  disabled={busySubId === sub.id}
                                  onClick={() => triggerReboot(sub)}
                                  title="Reboot ONU via OMCI"
                                  className="rounded-md border border-slate-700 bg-slate-800/80 p-1.5 text-amber-300 hover:border-amber-500/50"
                                >
                                  <Power className="h-3 w-3" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onLocateOnMap(sub)}
                                title="Locate on 3D & GIS Map"
                                className="rounded-md border border-slate-700 bg-slate-800/80 p-1.5 text-cyan-300 hover:border-cyan-500/50"
                              >
                                <MapPin className="h-3 w-3" />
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
                  const olt = activeOlts.find((o) => o.id === sub.oltId);
                  const totalMeters = sub.oltToSplitterMeters + sub.splitterToOnuMeters;
                  const pct = signalPct(sub.onuRxDbm);
                  const disconnectReason = resolveDisconnectReason(sub);
                  const tone =
                    sub.opticalHealth === 'Optimal'
                      ? { text: 'text-emerald-400', bar: 'bg-emerald-500' }
                      : sub.opticalHealth === 'Weak Signal'
                        ? { text: 'text-amber-400', bar: 'bg-amber-500' }
                        : { text: 'text-rose-400', bar: 'bg-rose-500' };

                  return (
                    <div key={sub.id} className="rounded-xl border border-slate-800 bg-[#090f1d] p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate font-mono text-xs font-bold text-cyan-400">
                            {sub.onuDescription || `${sub.userId}_${sub.pppoeUsername}`}
                          </div>
                          <div className="mt-0.5 text-sm font-bold text-slate-100">{sub.fullName}</div>
                        </div>
                        <span className={`font-mono text-[11px] font-bold shrink-0 ${disconnectReasonTone(disconnectReason)}`}>
                          {disconnectReason}
                        </span>
                      </div>

                      <div className="mt-3 space-y-1 font-mono text-[11px] text-slate-400">
                        <div>
                          MAC: <span className="text-slate-200">{sub.onuMac}</span>
                        </div>
                        <div>
                          OLT: <span className="text-slate-200">{olt?.name} ({olt?.vendor})</span> · {sub.ponPort}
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
                          onClick={() => setRadarSub(sub)}
                          className="flex-1 rounded-md border border-cyan-500/40 bg-cyan-500/15 py-1.5 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                        >
                          ONU Radar
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerRefresh(sub)}
                          className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200"
                        >
                          Poll
                        </button>
                        {canRebootOnu && (
                          <button
                            type="button"
                            onClick={() => triggerReboot(sub)}
                            className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300"
                          >
                            Reboot
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* Deep ONU Radar & MAC Table Slide-Over Drawer */}
      <OnuRadarDrawer
        subscriber={radarSub}
        token={token}
        canReboot={canRebootOnu}
        canBlacklist={canManageOlt}
        onClose={() => setRadarSub(null)}
        onReboot={onRebootOnu}
        onBlacklist={handleBlacklistSubscriber}
        onLocateOnMap={onLocateOnMap}
        onNotify={onNotify}
      />

      {/* MODAL 1: Add / Configure 22+ Multi-Brand OLT with AES-256 Encrypted Credentials */}
      {showOltModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <form
            onSubmit={handleSaveOlt}
            className="w-full max-w-xl rounded-2xl border border-slate-800 bg-[#0b1220] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">Register Multi-Brand OLT Chassis (22+ Vendors)</h3>
                <p className="text-xs text-slate-400">
                  Credentials are encrypted server-side (AES-256-GCM) for Seamless 1-Click Console Login.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowOltModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">OLT Brand / Vendor (22+)</label>
                <select
                  value={oltForm.vendor}
                  onChange={(e) => applyVendorPreset(e.target.value as OltVendorBrand)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                >
                  {vendorListForForm.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Chassis Model</label>
                <input
                  type="text"
                  required
                  value={oltForm.model}
                  onChange={(e) => setOltForm((p) => ({ ...p, model: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">OLT Hostname / Label</label>
                <input
                  type="text"
                  required
                  value={oltForm.name}
                  onChange={(e) => setOltForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Uttara-POP-Huawei-01"
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Management IPv4</label>
                <input
                  type="text"
                  required
                  value={oltForm.ipAddress}
                  onChange={(e) => setOltForm((p) => ({ ...p, ipAddress: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">PON Architecture</label>
                <select
                  value={oltForm.ponType}
                  onChange={(e) => setOltForm((p) => ({ ...p, ponType: e.target.value as OltDevice['ponType'] }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white"
                >
                  <option value="GPON">GPON</option>
                  <option value="EPON">EPON</option>
                  <option value="XPON">XPON Dual-Mode</option>
                  <option value="Switch/Router">MikroTik Switch/Router</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">PON Ports</label>
                  <input
                    type="number"
                    min={1}
                    max={128}
                    value={oltForm.totalPonPorts}
                    onChange={(e) => setOltForm((p) => ({ ...p, totalPonPorts: Number(e.target.value) }))}
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-2 font-mono text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Console Port</label>
                  <input
                    type="number"
                    min={1}
                    max={65535}
                    value={oltForm.consolePort}
                    onChange={(e) => setOltForm((p) => ({ ...p, consolePort: Number(e.target.value) }))}
                    className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-2 font-mono text-xs text-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Console Username</label>
                <input
                  type="text"
                  value={oltForm.consoleUsername}
                  onChange={(e) => setOltForm((p) => ({ ...p, consoleUsername: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Console Password (AES-256 Vault)
                </label>
                <input
                  type="password"
                  value={oltForm.consolePassword}
                  onChange={(e) => setOltForm((p) => ({ ...p, consolePassword: e.target.value }))}
                  placeholder="Encrypted on server"
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => setShowOltModal(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingOlt}
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
              >
                {savingOlt ? 'Encrypting & Saving...' : 'Save OLT to EMS'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 2: Seamless 1-Click Encrypted OLT Console Terminal */}
      {consoleState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
          <div className="flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-cyan-500/40 bg-[#050810] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 bg-[#0b1220] px-5 py-3">
              <div className="flex items-center gap-2 text-xs">
                <Terminal className="h-4 w-4 text-cyan-400" />
                <span className="font-bold text-white">
                  {consoleState.olt.vendor} {consoleState.olt.name} ({consoleState.olt.ipAddress})
                </span>
                <span className="font-mono text-emerald-400">· {consoleState.sessionId}</span>
              </div>
              <button
                type="button"
                onClick={() => setConsoleState(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="h-80 overflow-y-auto p-4 font-mono text-xs leading-relaxed text-emerald-300 space-y-1">
              {consoleState.lines.map((line, i) => (
                <div key={i} className="whitespace-pre-wrap break-all">
                  {line}
                </div>
              ))}
            </div>

            <div className="border-t border-slate-800 bg-[#090f1d] px-4 py-3 space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {consoleState.quickCommands.map((qc) => (
                  <button
                    key={qc}
                    type="button"
                    disabled={execBusy}
                    onClick={() => void handleConsoleExec(qc)}
                    className="rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-cyan-300 hover:border-cyan-500/50"
                  >
                    {qc}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleConsoleExec(consoleCmd);
                }}
                className="flex items-center gap-2"
              >
                <span className="font-mono text-xs text-cyan-400 shrink-0">{consoleState.prompt}</span>
                <input
                  type="text"
                  value={consoleCmd}
                  onChange={(e) => setConsoleCmd(e.target.value)}
                  placeholder="Enter OLT CLI command..."
                  className="flex-1 rounded-lg border border-slate-700 bg-[#050810] px-3 py-1.5 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={execBusy || !consoleCmd.trim()}
                  className="rounded-lg bg-cyan-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
                >
                  Run
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Import OLT Profile (.json / .cfg) */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <form
            onSubmit={handleImportProfile}
            className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0b1220] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">Import / Clone OLT Profile (.JSON / .CFG)</h3>
                <p className="text-xs text-slate-400">
                  Upload or paste an exported OLT profile to restore or clone a chassis instantly.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center rounded-lg border border-slate-800 bg-[#070b14] p-1">
                {(['json', 'cfg'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setImportFormat(fmt)}
                    className={`rounded-md px-3 py-1 text-xs font-semibold uppercase ${
                      importFormat === fmt ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400'
                    }`}
                  >
                    .{fmt}
                  </button>
                ))}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.cfg,.txt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.name.toLowerCase().endsWith('.cfg')) setImportFormat('cfg');
                  else setImportFormat('json');
                  const reader = new FileReader();
                  reader.onload = () => setImportText(String(reader.result || ''));
                  reader.readAsText(file);
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:border-cyan-500/50"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Choose File</span>
              </button>
            </div>

            <textarea
              rows={8}
              required
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={
                importFormat === 'json'
                  ? '{"name":"Banani-CData-02","vendor":"C-DATA","model":"FD1616GS","ponType":"GPON","ipAddress":"10.255.20.14","totalPonPorts":16}'
                  : 'hostname Banani-VSOL-02\nvendor VSOL\nmodel V1600G2-B\npon-type GPON\nmanagement-ip 10.255.20.15\ntotal-pon-ports 16'
              }
              className="w-full rounded-lg border border-slate-700 bg-[#050810] p-3 font-mono text-xs text-cyan-200 focus:border-cyan-500 focus:outline-none"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={importing}
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
              >
                {importing ? 'Importing...' : 'Import & Clone OLT'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 4: Confirm Bulk ONU Delete */}
      {confirmBulkOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#0b1220] p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-white">
              Confirm Bulk ONU Deregistration ({selectedIds.size})
            </h3>
            <p className="text-xs text-slate-300">
              This will deregister and remove <strong>{selectedIds.size}</strong> selected ONU record(s) from the OLT PON ports and log the action to the NOC Audit Trail.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmBulkOpen(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyBulkDelete}
                onClick={() => void handleBulkDeleteConfirm()}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                {busyBulkDelete ? 'Deregistering...' : 'Delete Selected ONUs'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: Install OLT EMS App Guide (Android / iOS / Desktop) */}
      {showPwaGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0b1220] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Install OLT EMS App (Android / Desktop)</h3>
              <button
                type="button"
                onClick={() => setShowPwaGuide(false)}
                className="rounded p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {isIOS
                ? 'On iPhone / iPad Safari: tap the Share button at the bottom bar and select "Add to Home Screen" for full-screen Field Technician OLT EMS mode.'
                : 'In Chrome or Edge on Android / Windows / macOS: open the browser menu (⋮) and choose "Install app" or click the install icon in the address bar for standalone OLT EMS access.'}
            </p>
            <button
              type="button"
              onClick={() => setShowPwaGuide(false)}
              className="w-full rounded-lg bg-cyan-600 py-2 text-xs font-bold text-white hover:bg-cyan-500"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
