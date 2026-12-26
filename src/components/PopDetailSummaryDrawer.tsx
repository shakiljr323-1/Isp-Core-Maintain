import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BatteryCharging,
  Box,
  Cable,
  CheckCircle2,
  Cpu,
  MapPin,
  Navigation,
  Phone,
  PlusCircle,
  Radio,
  RefreshCw,
  Router,
  Server,
  Target,
  Users,
  Video,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { ispApi, pop360Api, type Pop360SummaryPayload } from '../api/client';
import type { ConnectionOrder, FiberCoreColor, MarketingLead, PortalRole } from '../types';
import { PopFiberMapPanel } from './PopFiberMapPanel';
import { PopAttendanceSalaryTab } from './PopAttendanceSalaryTab';

interface PopDetailSummaryDrawerProps {
  popId: string | null;
  token: string;
  activeRole: PortalRole;
  onClose: () => void;
  onDrillSubscribers: (popId: string) => void;
  onRefreshParent?: () => void;
  onNotify?: (msg: string) => void;
}

const CORE_COLORS: FiberCoreColor[] = [
  'Blue (Core 1)',
  'Orange (Core 2)',
  'Green (Core 3)',
  'Brown (Core 4)',
  'Slate (Core 5)',
  'Red (Core 7)',
];

function fmtBdt(n: number): string {
  return `৳${Math.round(n || 0).toLocaleString('en-BD')}`;
}

export const PopDetailSummaryDrawer: React.FC<PopDetailSummaryDrawerProps> = ({
  popId,
  token,
  activeRole,
  onClose,
  onDrillSubscribers,
  onRefreshParent,
  onNotify,
}) => {
  const [summary, setSummary] = useState<Pop360SummaryPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<'overview' | 'fiber-map' | 'camera' | 'tracking' | 'attendance' | 'sales' | 'activate'>('overview');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Camera auto-connect state (System / Admin / Head)
  const [linkCamId, setLinkCamId] = useState('');
  const [newCamName, setNewCamName] = useState('');
  const [newCamProtocol, setNewCamProtocol] = useState<'RTSP' | 'HLS'>('HLS');
  const [newCamUrl, setNewCamUrl] = useState('');

  // IP Assignment & Go-Live form state per order
  const [orderDrafts, setOrderDrafts] = useState<
    Record<
      string,
      {
        mode: 'PPPoE' | 'Static IP';
        pppoeUser: string;
        pppoePass: string;
        staticIp: string;
        gateway: string;
        splitterId: string;
        coreColor: FiberCoreColor;
        onuMac: string;
      }
    >
  >({});

  // Standalone Engineer Direct Order form (when Marketing isn't present or lead conversion)
  const [directName, setDirectName] = useState('');
  const [directPhone, setDirectPhone] = useState('');
  const [directAddress, setDirectAddress] = useState('');
  const [directPkgId, setDirectPkgId] = useState('');
  const [directRemarks, setDirectRemarks] = useState('');

  const canManageCameras = activeRole === 'system' || activeRole === 'admin';
  const canActivate =
    activeRole === 'system' ||
    activeRole === 'admin' ||
    activeRole === 'engineer' ||
    activeRole === 'noc';

  const loadSummary = useCallback(async () => {
    if (!popId || !token) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await pop360Api.getSummary(token, popId);
      setSummary(res);
      if (res.packages[0]?.id) {
        setDirectPkgId((prev) => prev || res.packages[0].id);
      }
      if (res.availableCamerasToLink[0]?.id) {
        setLinkCamId((prev) => prev || res.availableCamerasToLink[0].id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load POP 360 summary.');
    } finally {
      setLoading(false);
    }
  }, [popId, token]);

  useEffect(() => {
    if (popId) {
      setTab('overview');
      void loadSummary();
    } else {
      setSummary(null);
    }
  }, [popId, loadSummary]);

  if (!popId) return null;

  const getDraft = (order: ConnectionOrder) => {
    if (orderDrafts[order.id]) return orderDrafts[order.id];
    const defaultSplitter = summary?.splitters[0]?.id || '';
    const slug = order.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 14) || 'user';
    const num = order.orderNo.replace(/[^0-9]/g, '') || '2026';
    return {
      mode: 'PPPoE' as const,
      pppoeUser: `${slug}_${num}`,
      pppoePass: `Alo@${num}`,
      staticIp: '103.148.72.55',
      gateway: '103.148.72.1/29',
      splitterId: defaultSplitter,
      coreColor: 'Blue (Core 1)' as FiberCoreColor,
      onuMac: '',
    };
  };

  const updateDraft = (
    order: ConnectionOrder,
    patch: Partial<(typeof orderDrafts)[string]>
  ) => {
    setOrderDrafts((prev) => ({
      ...prev,
      [order.id]: { ...getDraft(order), ...patch },
    }));
  };

  async function handleLinkExistingCamera() {
    if (!summary || !linkCamId) return;
    setBusyKey('link-cam');
    try {
      const res = await pop360Api.autoConnectCamera(token, summary.pop.id, {
        existingCameraId: linkCamId,
      });
      onNotify?.(res.message);
      await loadSummary();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Camera link failed.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRegisterCamera(e: React.FormEvent) {
    e.preventDefault();
    if (!summary || !newCamUrl.trim()) return;
    setBusyKey('new-cam');
    try {
      const res = await pop360Api.autoConnectCamera(token, summary.pop.id, {
        name: newCamName.trim() || `${summary.pop.code} Live Rack Camera`,
        protocol: newCamProtocol,
        streamUrl: newCamUrl.trim(),
      });
      setNewCamName('');
      setNewCamUrl('');
      onNotify?.(res.message);
      await loadSummary();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Camera registration failed.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleCreateDirectOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!summary || !directName.trim() || !directPhone.trim() || !directAddress.trim() || !directPkgId) {
      onNotify?.('Name, phone, address, and package are required.');
      return;
    }
    setBusyKey('direct-order');
    try {
      const res = await ispApi.createConnectionOrder(token, {
        fullName: directName.trim(),
        phone: directPhone.trim(),
        fullAddress: directAddress.trim(),
        targetPopId: summary.pop.id,
        packageId: directPkgId,
        remarks:
          directRemarks.trim() ||
          (summary.hasMarketingAssigned
            ? 'Created from POP 360 Summary Drawer'
            : 'Direct Engineer intake (no Marketing assigned on this POP)'),
      });
      setDirectName('');
      setDirectPhone('');
      setDirectAddress('');
      setDirectRemarks('');
      onNotify?.(res.message);
      await loadSummary();
      onRefreshParent?.();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to create order.');
    } finally {
      setBusyKey(null);
    }
  }

  function handlePrefillFromLead(lead: MarketingLead) {
    setDirectName(lead.prospectName);
    setDirectPhone(lead.phone);
    setDirectAddress(lead.buildingAddress || `${summary?.pop.name || ''} zone`);
    setDirectRemarks(`Converted from Marketing Lead (${lead.collectedByName}): ${lead.remarks || 'Requested broadband'}`);
    setTab('activate');
  }

  async function handleActivateOrder(order: ConnectionOrder) {
    const d = getDraft(order);
    if (d.mode === 'PPPoE' && (!d.pppoeUser.trim() || !d.pppoePass.trim())) {
      onNotify?.('PPPoE username and password are required.');
      return;
    }
    if (d.mode === 'Static IP' && (!d.staticIp.trim() || !d.gateway.trim())) {
      onNotify?.('Static IP and gateway subnet are required.');
      return;
    }
    setBusyKey(order.id);
    try {
      const res = await ispApi.activateConnectionOrder(token, order.id, {
        connectionMode: d.mode,
        pppoeUsername: d.mode === 'PPPoE' ? d.pppoeUser.trim() : undefined,
        pppoePassword: d.mode === 'PPPoE' ? d.pppoePass.trim() : undefined,
        staticIp: d.mode === 'Static IP' ? d.staticIp.trim() : undefined,
        gatewaySubnet: d.mode === 'Static IP' ? d.gateway.trim() : undefined,
        splitterId: d.splitterId || summary?.splitters[0]?.id || '',
        coreColor: d.coreColor,
        onuMac: d.onuMac.trim() || 'AUTO:ONU:0000',
      });
      onNotify?.(res.message);
      await loadSummary();
      onRefreshParent?.();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Activation failed.');
    } finally {
      setBusyKey(null);
    }
  }

  const pendingOrders = (summary?.connectionOrders || []).filter(
    (o) => o.status === 'Pending Technical Setup'
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-sm">
      <div
        className={`flex h-full w-full flex-col border-l border-slate-800 bg-[#070d18] shadow-2xl transition-[max-width] duration-200 ${
          tab === 'fiber-map' ? 'max-w-6xl' : 'max-w-4xl'
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 bg-[#0c1424] px-5 py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-300">
                {summary?.pop.code || 'POP'}
              </span>
              <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                {summary?.pop.status || 'Loading'}
              </span>
              {summary && (
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-amber-300">
                  <Video className="h-3 w-3" />
                  {summary.cameras.length} Camera{summary.cameras.length === 1 ? '' : 's'} Auto-Connected
                </span>
              )}
            </div>
            <h2 className="truncate text-lg font-bold text-white">
              {summary?.pop.name || 'Loading POP 360° Summary…'}
            </h2>
            {summary && (
              <p className="text-xs text-slate-400">
                {summary.pop.address} · {summary.pop.zone} · UPS Backup {summary.pop.upsBackupHours}h
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void loadSummary()}
              disabled={loading}
              className="rounded-lg border border-slate-700 bg-[#080d18] p-2 text-slate-300 hover:border-cyan-400/50 hover:text-white"
              title="Refresh live POP telemetry"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 bg-[#080d18] p-2 text-slate-300 hover:border-rose-400/50 hover:text-white"
              title="Close POP summary"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-800 bg-[#091120] px-5 py-2.5">
          {([
            { id: 'overview', label: 'Summary & Stock', icon: Box },
            { id: 'fiber-map', label: 'Fiber Map & TJ', icon: Cable },
            { id: 'camera', label: `Live Camera (${summary?.cameras.length || 0})`, icon: Video },
            { id: 'tracking', label: `Staff Tracking (${summary?.assignedStaff.length || 0})`, icon: Navigation },
            { id: 'attendance', label: 'Attendance & Salary', icon: Users },
            { id: 'sales', label: `Sales Queries (${summary?.salesQueries.length || 0})`, icon: Target },
            { id: 'activate', label: `IP Assign & Go Live (${pendingOrders.length})`, icon: Zap },
          ] as const).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  tab === t.id
                    ? 'bg-cyan-500 text-slate-950'
                    : 'border border-slate-800 bg-[#0c1424] text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {errorMsg && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          {loading && !summary ? (
            <div className="py-12 text-center font-mono text-xs text-slate-400">
              Auto-connecting POP telemetry, cameras, stock &amp; live staff GPS…
            </div>
          ) : summary ? (
            <>
              {/* TAB 1: OVERVIEW & STOCK */}
              {tab === 'overview' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-3">
                      <div className="font-mono text-[10px] uppercase text-slate-400">Online Users</div>
                      <div className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
                        {summary.subscriberKpis.online} / {summary.subscriberKpis.total}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-3">
                      <div className="font-mono text-[10px] uppercase text-slate-400">Unpaid / Due</div>
                      <div className="mt-1 font-mono text-xl font-bold text-amber-300 tabular-nums">
                        {fmtBdt(summary.subscriberKpis.totalDueBdt)}
                      </div>
                      <div className="text-[10px] text-slate-500">{summary.subscriberKpis.unpaid} users due</div>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-3">
                      <div className="font-mono text-[10px] uppercase text-slate-400">LOS / Optical</div>
                      <div className="mt-1 font-mono text-xl font-bold text-rose-400 tabular-nums">
                        {summary.subscriberKpis.losAlerts}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-3">
                      <div className="font-mono text-[10px] uppercase text-slate-400">Stock Value</div>
                      <div className="mt-1 font-mono text-xl font-bold text-cyan-300 tabular-nums">
                        {fmtBdt(summary.stockSummary.stockValueBdt)}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {summary.stockSummary.remainingUnits} units · {summary.stockSummary.lowStockCount} low
                      </div>
                    </div>
                  </div>

                  {/* Router, OLT & Power Summary */}
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-bold text-white">
                          <Router className="h-4 w-4 text-cyan-400" />
                          <span>Core Router &amp; Power</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onDrillSubscribers(summary.pop.id);
                          }}
                          className="text-[11px] font-semibold text-cyan-400 hover:underline"
                        >
                          View All Users →
                        </button>
                      </div>
                      {summary.router ? (
                        <div className="text-xs text-slate-300 space-y-1 font-mono">
                          <div>{summary.router.name} ({summary.router.host})</div>
                          <div className="text-[11px] text-slate-400">
                            Status: <span className="text-emerald-400">{summary.router.status}</span> · CPU {summary.router.cpuLoad}% · Sessions {summary.router.activeSessions}
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs text-slate-500">No router mapped directly.</div>
                      )}
                      {summary.powerStatus && (
                        <div className="flex items-center gap-2 border-t border-slate-800 pt-2 text-[11px] text-amber-300 font-mono">
                          <BatteryCharging className="h-3.5 w-3.5" />
                          <span>
                            {summary.powerStatus.acMainsStatus} · Battery {summary.powerStatus.batteryChargePct}% ({summary.powerStatus.acVoltageV}V)
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-4 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-white">
                        <Server className="h-4 w-4 text-indigo-400" />
                        <span>OLTs Attached ({summary.olts.length})</span>
                      </div>
                      {summary.olts.length === 0 ? (
                        <div className="text-xs text-slate-500">No OLT devices matched this POP.</div>
                      ) : (
                        <div className="space-y-1.5">
                          {summary.olts.map((o) => (
                            <div
                              key={o.id}
                              className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#070d18] px-3 py-1.5 text-xs"
                            >
                              <span className="text-slate-200">{o.name} <span className="text-[10px] text-slate-500">({o.vendor})</span></span>
                              <span className="font-mono text-[10px] text-emerald-400">
                                {o.activeOnus} ONUs · {o.losCount} LOS
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* POP Stock & Inventory Table */}
                  <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-bold text-white">
                        <Box className="h-4 w-4 text-amber-400" />
                        <span>POP Stock &amp; Equipment ({summary.stockItems.length} SKUs)</span>
                      </div>
                      {!summary.hasMarketingAssigned && (
                        <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                          No Marketing Assigned — Engineer Handles Full Activation
                        </span>
                      )}
                    </div>
                    {summary.stockItems.length === 0 ? (
                      <div className="py-4 text-center text-xs text-slate-500">
                        No stock items allocated to this POP yet.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-800 font-mono text-[10px] uppercase text-slate-400">
                            <tr>
                              <th className="py-2 pr-3">Item / Category</th>
                              <th className="py-2 pr-3 text-right">Total</th>
                              <th className="py-2 pr-3 text-right">Used</th>
                              <th className="py-2 pr-3 text-right">In Stock</th>
                              <th className="py-2 text-right">Value</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/70">
                            {summary.stockItems.map((it) => (
                              <tr key={it.id} className="hover:bg-slate-900/40">
                                <td className="py-2 pr-3">
                                  <div className="font-semibold text-white">{it.name}</div>
                                  <div className="font-mono text-[10px] text-slate-400">
                                    {it.category} {it.assignedToName ? `· ${it.assignedToName}` : ''}
                                  </div>
                                </td>
                                <td className="py-2 pr-3 text-right font-mono text-slate-300">
                                  {it.totalStock} {it.unit}
                                </td>
                                <td className="py-2 pr-3 text-right font-mono text-slate-400">
                                  {it.usedQty}
                                </td>
                                <td className="py-2 pr-3 text-right font-mono font-bold">
                                  <span className={it.lowStock ? 'text-rose-400' : 'text-emerald-400'}>
                                    {it.remainingQty} {it.lowStock ? 'LOW' : ''}
                                  </span>
                                </td>
                                <td className="py-2 text-right font-mono text-cyan-300">
                                  {fmtBdt(it.remainingQty * it.unitCostBdt)}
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

              {/* TAB 1B: NETWORK FIBER MAP, TJ, SPLITTER & DAILY MOVEMENT TRACK */}
              {tab === 'fiber-map' && (
                <PopFiberMapPanel
                  popId={summary.pop.id}
                  token={token}
                  activeRole={activeRole}
                  onNotify={onNotify}
                />
              )}

              {/* TAB 2: LIVE CAMERA (AUTO-CONNECT) */}
              {tab === 'camera' && (
                <div className="space-y-4">
                  {summary.cameras.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-700 bg-[#0c1424] p-6 text-center space-y-1.5">
                      <Video className="mx-auto h-7 w-7 text-slate-500" />
                      <div className="text-sm font-semibold text-white">No Camera Connected to {summary.pop.name} Yet</div>
                      <p className="text-xs text-slate-400">
                        System, Admin, or Head can auto-connect an existing camera or register a new RTSP/HLS stream below.
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                      {summary.cameras.map((cam) => (
                        <div key={cam.id} className="overflow-hidden rounded-xl border border-slate-800 bg-[#0c1424]">
                          <div className="relative flex h-40 flex-col justify-between bg-gradient-to-br from-slate-900 via-[#081224] to-slate-950 p-3">
                            <div className="flex items-center justify-between">
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                AUTO-CONNECTED · {cam.status}
                              </span>
                              <span className="rounded border border-slate-700 bg-slate-950/70 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                                {cam.protocol} · {cam.resolution}
                              </span>
                            </div>
                            <div className="text-center font-mono text-[10px] text-slate-400">
                              <Radio className="mx-auto mb-1 h-6 w-6 text-cyan-500/70" />
                              <div>Live Feed Bridge Ready</div>
                              <div className="truncate px-2 text-slate-500">{cam.streamUrl}</div>
                            </div>
                            <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                              <span>{cam.fps} fps · {cam.bitrateKbps} kbps</span>
                              <span>PTZ {cam.panDeg}° / {cam.tiltDeg}° / {cam.zoomLevel}x</span>
                            </div>
                          </div>
                          <div className="p-3">
                            <div className="font-semibold text-white text-xs">{cam.name}</div>
                            <div className="text-[11px] text-slate-400">{cam.location}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {canManageCameras && (
                    <div className="grid gap-4 md:grid-cols-2">
                      {summary.availableCamerasToLink.length > 0 && (
                        <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-4 space-y-2.5">
                          <div className="text-xs font-bold text-white">Auto-Connect Existing Camera</div>
                          <select
                            value={linkCamId}
                            onChange={(e) => setLinkCamId(e.target.value)}
                            className="w-full rounded-lg border border-slate-700 bg-[#070d18] px-3 py-2 text-xs text-white"
                          >
                            {summary.availableCamerasToLink.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} ({c.location})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={busyKey === 'link-cam'}
                            onClick={() => void handleLinkExistingCamera()}
                            className="w-full rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                          >
                            Auto-Connect to {summary.pop.code}
                          </button>
                        </div>
                      )}

                      <form
                        onSubmit={(e) => void handleRegisterCamera(e)}
                        className="rounded-xl border border-slate-800 bg-[#0c1424] p-4 space-y-2.5"
                      >
                        <div className="text-xs font-bold text-white">Register New POP Camera Stream</div>
                        <input
                          type="text"
                          value={newCamName}
                          onChange={(e) => setNewCamName(e.target.value)}
                          placeholder={`${summary.pop.code} Rack Room Camera`}
                          className="w-full rounded-lg border border-slate-700 bg-[#070d18] px-3 py-1.5 text-xs text-white"
                        />
                        <div className="flex gap-2">
                          <select
                            value={newCamProtocol}
                            onChange={(e) => setNewCamProtocol(e.target.value as 'RTSP' | 'HLS')}
                            className="rounded-lg border border-slate-700 bg-[#070d18] px-2 py-1.5 text-xs text-white"
                          >
                            <option value="HLS">HLS</option>
                            <option value="RTSP">RTSP</option>
                          </select>
                          <input
                            type="text"
                            required
                            value={newCamUrl}
                            onChange={(e) => setNewCamUrl(e.target.value)}
                            placeholder="https://.../index.m3u8 or rtsp://..."
                            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#070d18] px-3 py-1.5 font-mono text-xs text-white"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={busyKey === 'new-cam'}
                          className="w-full rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
                        >
                          Add &amp; Auto-Connect Stream
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: ASSIGNED MARKETING & ENGINEER LIVE TRACKING & MOVEMENT */}
              {tab === 'tracking' && (
                <div className="space-y-3">
                  {summary.assignedStaff.length === 0 ? (
                    <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-6 text-center text-xs text-slate-400">
                      No staff members are currently assigned to {summary.pop.name}.
                    </div>
                  ) : (
                    summary.assignedStaff.map((stf) => (
                      <div key={stf.id} className="rounded-xl border border-slate-800 bg-[#0c1424] p-4 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Users className="h-4 w-4 text-cyan-400" />
                              <span className="font-bold text-white text-sm">{stf.fullName}</span>
                              <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] uppercase text-amber-300">
                                {stf.staffTier || stf.role}
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-400 font-mono">
                              <span>{stf.employeeCode}</span>
                              <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{stf.phone}</span>
                              <span>{stf.openTickets} open tickets</span>
                            </div>
                          </div>
                          {stf.liveGps ? (
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-1 font-mono text-[10px] font-bold text-emerald-300">
                              <Activity className="h-3 w-3" />
                              {stf.liveGps.geofenceStatus} · {stf.liveGps.speedKmh} km/h · {stf.liveGps.batteryPct}%
                            </span>
                          ) : (
                            <span className="rounded bg-slate-800 px-2 py-1 font-mono text-[10px] text-slate-400">
                              No live GPS ping
                            </span>
                          )}
                        </div>

                        {stf.liveGps && (
                          <div className="rounded-lg border border-slate-800 bg-[#070d18] p-3 text-xs space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-cyan-300 font-mono text-[11px]">
                                <MapPin className="h-3.5 w-3.5" />
                                {stf.liveGps.lat.toFixed(5)}, {stf.liveGps.lng.toFixed(5)} · {stf.liveGps.nearestPop}
                              </span>
                              <span className="font-mono text-[10px] text-slate-500">
                                {stf.liveGps.lastPingAt.slice(0, 16).replace('T', ' ')}
                              </span>
                            </div>
                            <div className="text-slate-300">Current Task: {stf.liveGps.currentTask}</div>
                            {stf.liveGps.trail.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {stf.liveGps.trail.map((pt, i) => (
                                  <span
                                    key={i}
                                    className="rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400"
                                  >
                                    #{i + 1} {pt.lat.toFixed(3)},{pt.lng.toFixed(3)} ({pt.at.slice(11, 16)})
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {stf.recentWorkLogs.length > 0 && (
                          <div className="space-y-1">
                            <div className="font-mono text-[10px] uppercase text-slate-500">Recent Movement / Work Logs</div>
                            {stf.recentWorkLogs.map((wl) => (
                              <div key={wl.id} className="text-[11px] text-slate-300 flex items-center justify-between">
                                <span className="truncate">{wl.summary}</span>
                                <span className="shrink-0 font-mono text-[10px] text-slate-500 ml-2">{wl.date}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* TAB 4: SALES QUERIES & MARKETING LEADS */}
              {tab === 'sales' && (
                <div className="space-y-3">
                  {summary.salesQueries.length === 0 ? (
                    <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-6 text-center text-xs text-slate-400">
                      No marketing sales queries for {summary.pop.name} yet.
                    </div>
                  ) : (
                    summary.salesQueries.map((lead) => (
                      <div key={lead.id} className="rounded-xl border border-slate-800 bg-[#0c1424] p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-white text-sm">{lead.prospectName}</span>
                            <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                              {lead.status}
                            </span>
                            {lead.desiredSpeedMbps && (
                              <span className="font-mono text-[10px] text-amber-300">
                                {lead.desiredSpeedMbps} Mbps
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-[11px] text-slate-400">
                            {lead.phone} · {lead.buildingAddress || summary.pop.zone} · By {lead.collectedByName}
                          </div>
                          {lead.remarks && <div className="text-xs text-slate-300">{lead.remarks}</div>}
                        </div>
                        {canActivate && (
                          <button
                            type="button"
                            onClick={() => handlePrefillFromLead(lead)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                          >
                            <Zap className="h-3.5 w-3.5" />
                            <span>Assign IP &amp; Go Live</span>
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* TAB 5: IP ASSIGN & GO LIVE (WITH ENGINEER STANDALONE FALLBACK) */}
              {tab === 'activate' && (
                <div className="space-y-5">
                  {/* Pending Marketing Orders for this POP */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      <Wrench className="h-4 w-4 text-amber-400" />
                      <span>Pending Technical Setup ({pendingOrders.length})</span>
                    </div>
                    {pendingOrders.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-700 bg-[#0c1424] p-4 text-xs text-slate-400">
                        No pending Marketing orders awaiting IP assignment on {summary.pop.name}.
                      </div>
                    ) : (
                      pendingOrders.map((order) => {
                        const d = getDraft(order);
                        return (
                          <div key={order.id} className="rounded-xl border border-slate-800 bg-[#0c1424] p-4 space-y-3">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-bold text-cyan-300">{order.orderNo}</span>
                                  <span className="font-bold text-white text-sm">{order.fullName}</span>
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {order.phone} · {order.fullAddress} · {order.packageName} ({fmtBdt(order.monthlyBillBdt)}/mo)
                                </div>
                              </div>
                              <span className="rounded bg-amber-400/15 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                                Submitted by {order.submittedByName}
                              </span>
                            </div>

                            {canActivate && (
                              <div className="grid gap-2 sm:grid-cols-4 rounded-lg border border-slate-800 bg-[#070d18] p-3">
                                <select
                                  value={d.mode}
                                  onChange={(e) => updateDraft(order, { mode: e.target.value as 'PPPoE' | 'Static IP' })}
                                  className="rounded border border-slate-700 bg-[#0c1424] px-2 py-1.5 text-xs text-white"
                                >
                                  <option value="PPPoE">PPPoE</option>
                                  <option value="Static IP">Static IP</option>
                                </select>
                                {d.mode === 'PPPoE' ? (
                                  <>
                                    <input
                                      type="text"
                                      value={d.pppoeUser}
                                      onChange={(e) => updateDraft(order, { pppoeUser: e.target.value })}
                                      placeholder="PPPoE Username"
                                      className="rounded border border-slate-700 bg-[#0c1424] px-2 py-1.5 font-mono text-xs text-white"
                                    />
                                    <input
                                      type="text"
                                      value={d.pppoePass}
                                      onChange={(e) => updateDraft(order, { pppoePass: e.target.value })}
                                      placeholder="PPPoE Password"
                                      className="rounded border border-slate-700 bg-[#0c1424] px-2 py-1.5 font-mono text-xs text-white"
                                    />
                                  </>
                                ) : (
                                  <>
                                    <input
                                      type="text"
                                      value={d.staticIp}
                                      onChange={(e) => updateDraft(order, { staticIp: e.target.value })}
                                      placeholder="Static IP"
                                      className="rounded border border-slate-700 bg-[#0c1424] px-2 py-1.5 font-mono text-xs text-white"
                                    />
                                    <input
                                      type="text"
                                      value={d.gateway}
                                      onChange={(e) => updateDraft(order, { gateway: e.target.value })}
                                      placeholder="Gateway/CIDR"
                                      className="rounded border border-slate-700 bg-[#0c1424] px-2 py-1.5 font-mono text-xs text-white"
                                    />
                                  </>
                                )}
                                <input
                                  type="text"
                                  value={d.onuMac}
                                  onChange={(e) => updateDraft(order, { onuMac: e.target.value })}
                                  placeholder="ONU MAC (optional)"
                                  className="rounded border border-slate-700 bg-[#0c1424] px-2 py-1.5 font-mono text-xs text-white"
                                />
                                <select
                                  value={d.splitterId}
                                  onChange={(e) => updateDraft(order, { splitterId: e.target.value })}
                                  className="rounded border border-slate-700 bg-[#0c1424] px-2 py-1.5 text-xs text-white sm:col-span-2"
                                >
                                  {summary.splitters.map((sp) => (
                                    <option key={sp.id} value={sp.id}>
                                      {sp.name} ({sp.usedPorts}/{sp.totalPorts})
                                    </option>
                                  ))}
                                </select>
                                <select
                                  value={d.coreColor}
                                  onChange={(e) => updateDraft(order, { coreColor: e.target.value as FiberCoreColor })}
                                  className="rounded border border-slate-700 bg-[#0c1424] px-2 py-1.5 text-xs text-white"
                                >
                                  {CORE_COLORS.map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  disabled={busyKey === order.id}
                                  onClick={() => void handleActivateOrder(order)}
                                  className="inline-flex items-center justify-center gap-1 rounded bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>{busyKey === order.id ? 'Activating…' : 'Go Live'}</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Standalone Engineer Direct Order (when no Marketing assigned!) */}
                  {canActivate && (
                    <form
                      onSubmit={(e) => void handleCreateDirectOrder(e)}
                      className="rounded-xl border border-cyan-500/30 bg-[#0c1424] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
                          <PlusCircle className="h-4 w-4" />
                          <span>No Marketing? Engineer Direct Create → IP Assign → Live</span>
                        </div>
                        {!summary.hasMarketingAssigned && (
                          <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                            Standalone Mode Active
                          </span>
                        )}
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <input
                          type="text"
                          required
                          value={directName}
                          onChange={(e) => setDirectName(e.target.value)}
                          placeholder="Customer Full Name *"
                          className="rounded-lg border border-slate-700 bg-[#070d18] px-3 py-2 text-xs text-white"
                        />
                        <input
                          type="text"
                          required
                          value={directPhone}
                          onChange={(e) => setDirectPhone(e.target.value)}
                          placeholder="Mobile Number *"
                          className="rounded-lg border border-slate-700 bg-[#070d18] px-3 py-2 font-mono text-xs text-white"
                        />
                        <input
                          type="text"
                          required
                          value={directAddress}
                          onChange={(e) => setDirectAddress(e.target.value)}
                          placeholder="Full Installation Address *"
                          className="rounded-lg border border-slate-700 bg-[#070d18] px-3 py-2 text-xs text-white"
                        />
                        <select
                          value={directPkgId}
                          onChange={(e) => setDirectPkgId(e.target.value)}
                          className="rounded-lg border border-slate-700 bg-[#070d18] px-3 py-2 text-xs text-white"
                        >
                          {summary.packages.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} — {p.speedMbps} Mbps ({fmtBdt(p.monthlyFee)})
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        type="text"
                        value={directRemarks}
                        onChange={(e) => setDirectRemarks(e.target.value)}
                        placeholder="Remarks / Lead source note (optional)"
                        className="w-full rounded-lg border border-slate-700 bg-[#070d18] px-3 py-2 text-xs text-white"
                      />
                      <button
                        type="submit"
                        disabled={busyKey === 'direct-order'}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                      >
                        <Cpu className="h-3.5 w-3.5" />
                        <span>{busyKey === 'direct-order' ? 'Creating…' : 'Create Order for IP Assignment'}</span>
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* TAB: POP ATTENDANCE & ESTIMATED AUTO-SALARY */}
              {tab === 'attendance' && (
                <PopAttendanceSalaryTab
                  popId={summary.pop.id}
                  token={token}
                  onNotify={onNotify}
                />
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
