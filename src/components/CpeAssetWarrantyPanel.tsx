import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Cpu,
  Download,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  CpeAssetStatus,
  CpeHardwareAssetRecord,
  portalOpsApi,
} from '../api/client';
import { Subscriber } from '../types';

interface CpeAssetWarrantyPanelProps {
  token: string | null;
  subscribers: Subscriber[];
  onNotify: (msg: string) => void;
}

const PREVIEW_ASSETS: CpeHardwareAssetRecord[] = [
  {
    id: 'cpe-prev-1',
    serialNo: 'VSOL-GPON-2026-8841',
    macAddress: '28:6C:07:A1:10:04',
    deviceType: 'XPON Dual-Band ONT',
    brandModel: 'VSOL V2802DAC Dual-Band',
    userId: 'FC-1001',
    subscriberName: 'Mahmudul Hasan',
    issuedDate: '2026-03-12',
    warrantyUntil: '2027-03-12',
    depositBdt: 1500,
    status: 'Installed (Active)',
    updatedBy: 'Field Engineer Team A',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'cpe-prev-2',
    serialNo: 'HW-EG8145V5-4410',
    macAddress: '4C:1F:CC:B4:22:19',
    deviceType: 'GPON ONU',
    brandModel: 'Huawei EG8145V5',
    userId: 'FC-1002',
    subscriberName: 'Nasreen Akter',
    issuedDate: '2025-11-05',
    warrantyUntil: '2026-11-05',
    depositBdt: 1200,
    status: 'RMA Repair',
    rmaNote: 'Optical port intermittent RX drop; sent to vendor RMA desk.',
    updatedBy: 'Field Engineer Team A',
    updatedAt: new Date().toISOString(),
  },
];

const ALL_STATUSES: CpeAssetStatus[] = [
  'Installed (Active)',
  'RMA Repair',
  'Replaced',
  'Returned to Store',
  'Unreturned (Risk)',
];

function statusTone(status: CpeAssetStatus): string {
  switch (status) {
    case 'Installed (Active)':
      return 'text-emerald-400';
    case 'RMA Repair':
      return 'text-amber-400';
    case 'Unreturned (Risk)':
      return 'text-rose-400';
    case 'Returned to Store':
      return 'text-cyan-300';
    default:
      return 'text-slate-300';
  }
}

export const CpeAssetWarrantyPanel: React.FC<CpeAssetWarrantyPanelProps> = ({
  token,
  subscribers,
  onNotify,
}) => {
  const [assets, setAssets] = useState<CpeHardwareAssetRecord[]>(PREVIEW_ASSETS);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | CpeAssetStatus>('ALL');
  const [showAddForm, setShowAddForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Add form state
  const [serialNo, setSerialNo] = useState('');
  const [macAddress, setMacAddress] = useState('');
  const [deviceType, setDeviceType] =
    useState<CpeHardwareAssetRecord['deviceType']>('XPON Dual-Band ONT');
  const [brandModel, setBrandModel] = useState('VSOL V2802DAC Dual-Band');
  const [userId, setUserId] = useState(subscribers[0]?.userId || 'FC-1001');
  const [warrantyUntil, setWarrantyUntil] = useState(
    new Date(Date.now() + 365 * 86400 * 1000).toISOString().slice(0, 10)
  );
  const [depositBdt, setDepositBdt] = useState('1500');
  const [rmaNote, setRmaNote] = useState('');
  const [qrModalAsset, setQrModalAsset] = useState<CpeHardwareAssetRecord | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (!qrModalAsset) {
      setQrDataUrl('');
      return;
    }
    const baseOrigin =
      typeof window !== 'undefined' ? window.location.origin : 'https://portal.alobd.com';
    const qrPayloadUrl = `${baseOrigin}/client?userId=${encodeURIComponent(
      qrModalAsset.userId
    )}&serial=${encodeURIComponent(qrModalAsset.serialNo)}&mac=${encodeURIComponent(
      qrModalAsset.macAddress
    )}`;
    void QRCode.toDataURL(qrPayloadUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [qrModalAsset]);

  const loadAssets = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const state = await portalOpsApi.getState(token);
      if (state.cpeAssets) setAssets(state.cpeAssets);
    } catch {
      // keep existing
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAssets();
  }, [loadAssets]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.serialNo.toLowerCase().includes(q) ||
        a.macAddress.toLowerCase().includes(q) ||
        a.userId.toLowerCase().includes(q) ||
        a.subscriberName.toLowerCase().includes(q) ||
        a.brandModel.toLowerCase().includes(q)
      );
    });
  }, [assets, search, statusFilter]);

  const summary = useMemo(() => {
    const active = assets.filter((a) => a.status === 'Installed (Active)').length;
    const rma = assets.filter((a) => a.status === 'RMA Repair').length;
    const risk = assets.filter((a) => a.status === 'Unreturned (Risk)').length;
    const depositTotal = assets
      .filter((a) => a.status === 'Installed (Active)' || a.status === 'Unreturned (Risk)')
      .reduce((sum, a) => sum + (a.depositBdt || 0), 0);
    return { active, rma, risk, depositTotal };
  }, [assets]);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!serialNo.trim() || !brandModel.trim() || !userId.trim()) {
      onNotify('Serial number, brand/model, and subscriber are required.');
      return;
    }
    if (!token) {
      const sub = subscribers.find((s) => s.userId === userId);
      const localItem: CpeHardwareAssetRecord = {
        id: `cpe-${Date.now()}`,
        serialNo: serialNo.trim().toUpperCase(),
        macAddress: macAddress.trim().toUpperCase() || sub?.onuMac || '28:6C:07:AA:BB:CC',
        deviceType,
        brandModel: brandModel.trim(),
        userId: userId.trim(),
        subscriberName: sub?.fullName || userId.trim(),
        issuedDate: new Date().toISOString().slice(0, 10),
        warrantyUntil,
        depositBdt: Number(depositBdt) || 0,
        status: 'Installed (Active)',
        rmaNote: rmaNote.trim() || undefined,
        updatedBy: 'Preview',
        updatedAt: new Date().toISOString(),
      };
      setAssets((prev) => [localItem, ...prev]);
      setSerialNo('');
      setMacAddress('');
      setRmaNote('');
      setShowAddForm(false);
      onNotify(`Registered ${localItem.brandModel} (${localItem.serialNo}) in preview mode.`);
      return;
    }

    setSaving(true);
    try {
      const res = await portalOpsApi.registerCpeAsset(token, {
        serialNo: serialNo.trim(),
        macAddress: macAddress.trim() || undefined,
        deviceType,
        brandModel: brandModel.trim(),
        userId: userId.trim(),
        warrantyUntil,
        depositBdt: Number(depositBdt) || 0,
        rmaNote: rmaNote.trim() || undefined,
      });
      setAssets(res.cpeAssets);
      setSerialNo('');
      setMacAddress('');
      setRmaNote('');
      setShowAddForm(false);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to register CPE hardware');
    } finally {
      setSaving(false);
    }
  }

  async function handleChangeStatus(asset: CpeHardwareAssetRecord, nextStatus: CpeAssetStatus) {
    if (!token) {
      setAssets((prev) =>
        prev.map((a) => (a.id === asset.id ? { ...a, status: nextStatus } : a))
      );
      onNotify(`Updated ${asset.serialNo} -> ${nextStatus} (preview).`);
      return;
    }
    setUpdatingId(asset.id);
    try {
      const res = await portalOpsApi.updateCpeAssetStatus(token, asset.id, {
        status: nextStatus,
      });
      setAssets(res.cpeAssets);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <section className="noc-card rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <Cpu className="h-4 w-4 text-cyan-400" />
            <span>ONU / Router Serial, Warranty &amp; RMA Hardware Tracker</span>
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Eliminate CPE hardware leakage — track serial/MAC issued per subscriber, warranty expiry, vendor RMA swaps, and recovery on disconnect.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showAddForm ? 'Close Form' : 'Issue ONU / Router'}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadAssets()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/40"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-3">
          <div className="text-[11px] text-slate-400">Installed Active CPE</div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
            {summary.active}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-3">
          <div className="text-[11px] text-slate-400">In Vendor RMA Repair</div>
          <div className="mt-1 font-mono text-xl font-bold text-amber-400 tabular-nums">
            {summary.rma}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-3">
          <div className="flex items-center gap-1 text-[11px] text-slate-400">
            <AlertTriangle className="h-3 w-3 text-rose-400" />
            <span>Unreturned (Recovery Risk)</span>
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-rose-400 tabular-nums">
            {summary.risk}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-3">
          <div className="text-[11px] text-slate-400">Held CPE Deposits</div>
          <div className="mt-1 font-mono text-xl font-bold text-cyan-300 tabular-nums">
            ৳{summary.depositTotal.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Add Form */}
      {showAddForm && (
        <form
          onSubmit={(e) => void handleRegister(e)}
          className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-cyan-500/30 bg-[#0b1222] p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div>
            <label className="block text-[11px] font-semibold text-slate-300">Serial Number *</label>
            <input
              type="text"
              required
              value={serialNo}
              onChange={(e) => setSerialNo(e.target.value)}
              placeholder="e.g. VSOL-GPON-2026-9910"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1.5 font-mono text-xs text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-300">MAC Address</label>
            <input
              type="text"
              value={macAddress}
              onChange={(e) => setMacAddress(e.target.value)}
              placeholder="Auto from subscriber ONU"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1.5 font-mono text-xs text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-300">Device Type</label>
            <select
              value={deviceType}
              onChange={(e) =>
                setDeviceType(e.target.value as CpeHardwareAssetRecord['deviceType'])
              }
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1.5 text-xs text-slate-100"
            >
              <option value="XPON Dual-Band ONT">XPON Dual-Band ONT</option>
              <option value="GPON ONU">GPON ONU</option>
              <option value="EPON ONU">EPON ONU</option>
              <option value="Wi-Fi Router">Wi-Fi Router</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-300">Brand &amp; Model *</label>
            <input
              type="text"
              required
              value={brandModel}
              onChange={(e) => setBrandModel(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1.5 text-xs text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-300">Assign Subscriber *</label>
            <select
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1.5 text-xs text-slate-100"
            >
              {subscribers.map((s) => (
                <option key={s.userId} value={s.userId}>
                  {s.userId} — {s.fullName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-300">Warranty Expiry</label>
            <input
              type="date"
              value={warrantyUntil}
              onChange={(e) => setWarrantyUntil(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1.5 font-mono text-xs text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-300">Security Deposit (৳)</label>
            <input
              type="number"
              min={0}
              max={50000}
              value={depositBdt}
              onChange={(e) => setDepositBdt(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1.5 font-mono text-xs text-slate-100"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={saving}
              className="w-full whitespace-nowrap rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {saving ? 'Registering...' : 'Save CPE Asset'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Status Filter */}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Serial, MAC, Subscriber ID or Model..."
            className="w-full rounded-lg border border-slate-700 bg-[#090d16] py-1.5 pl-8 pr-3 text-xs text-slate-100"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | CpeAssetStatus)}
          className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-1.5 text-xs text-slate-100"
        >
          <option value="ALL">All Statuses ({assets.length})</option>
          {ALL_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {/* Asset Table */}
      <div className="mt-3 overflow-x-auto rounded-lg border border-slate-800 bg-[#090d16]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 bg-[#0b1222] text-[11px] text-slate-400">
            <tr>
              <th className="px-3.5 py-2.5">Serial &amp; MAC</th>
              <th className="px-3.5 py-2.5">Hardware Model</th>
              <th className="px-3.5 py-2.5">Assigned Subscriber</th>
              <th className="px-3.5 py-2.5">Warranty / Deposit</th>
              <th className="px-3.5 py-2.5">Lifecycle / RMA Status</th>
              <th className="px-3.5 py-2.5 text-right">QR Sticker</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {filteredAssets.map((asset) => {
              const warrantyValid = new Date(asset.warrantyUntil).getTime() >= Date.now();
              return (
                <tr key={asset.id} className="hover:bg-slate-900/40">
                  <td className="px-3.5 py-2.5">
                    <div className="font-mono font-semibold text-cyan-300">{asset.serialNo}</div>
                    <div className="font-mono text-[11px] text-slate-400">{asset.macAddress}</div>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <div className="font-medium text-slate-100">{asset.brandModel}</div>
                    <div className="text-[11px] text-slate-400">{asset.deviceType}</div>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <div className="font-medium text-slate-200">{asset.subscriberName}</div>
                    <div className="font-mono text-[11px] text-slate-400">{asset.userId}</div>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <div className="flex items-center gap-1 font-mono text-[11px] tabular-nums">
                      {warrantyValid ? (
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Wrench className="h-3.5 w-3.5 text-amber-400" />
                      )}
                      <span className={warrantyValid ? 'text-slate-200' : 'text-amber-300'}>
                        Until {asset.warrantyUntil}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                      Deposit: ৳{asset.depositBdt.toLocaleString()}
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <select
                      value={asset.status}
                      disabled={updatingId === asset.id}
                      onChange={(e) =>
                        void handleChangeStatus(asset, e.target.value as CpeAssetStatus)
                      }
                      className={`rounded-md border border-slate-700 bg-[#0b1222] px-2 py-1 text-xs font-semibold ${statusTone(
                        asset.status
                      )}`}
                    >
                      {ALL_STATUSES.map((st) => (
                        <option key={st} value={st} className="text-slate-100">
                          {st}
                        </option>
                      ))}
                    </select>
                    {asset.rmaNote && (
                      <div className="mt-1 max-w-xs truncate text-[11px] text-slate-400" title={asset.rmaNote}>
                        {asset.rmaNote}
                      </div>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setQrModalAsset(asset)}
                      className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      <span>QR Card</span>
                    </button>
                  </td>
                </tr>
              );
            })}
            {filteredAssets.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-xs text-slate-500">
                  No CPE hardware assets match your filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {qrModalAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0b1220] p-5 text-xs text-slate-200 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="font-display text-sm font-bold text-slate-100">
                  ONU Warranty &amp; Customer Quick-Pay Sticker
                </h4>
                <p className="font-mono text-[11px] text-amber-300">
                  {qrModalAsset.serialNo} · {qrModalAsset.userId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrModalAsset(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Close QR modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {(() => {
              const matchedSub = subscribers.find((s) => s.userId === qrModalAsset.userId);
              const quickPayUrl = `${window.location.origin}/client?userId=${encodeURIComponent(
                qrModalAsset.userId
              )}`;
              return (
                <div className="mt-4 space-y-4">
                  <div className="flex flex-col items-center rounded-xl border border-slate-800 bg-white p-4 text-slate-900">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`QR Sticker for ${qrModalAsset.serialNo}`}
                        className="h-44 w-44 rounded-lg"
                      />
                    ) : (
                      <div className="flex h-44 w-44 items-center justify-center text-xs text-slate-500">
                        Generating QR...
                      </div>
                    )}
                    <div className="mt-2 text-center font-mono text-[11px] font-bold text-slate-900">
                      {qrModalAsset.brandModel} · {qrModalAsset.macAddress}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Scan for Live dBm, Warranty &amp; 1-Tap bKash/Nagad Pay
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-[#080d18] p-3 font-mono text-[11px]">
                    <div>
                      <div className="text-slate-400">Customer</div>
                      <div className="font-semibold text-slate-100">{qrModalAsset.subscriberName}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Optical Signal</div>
                      <div className="flex items-center gap-1 font-semibold text-emerald-400">
                        <Wifi className="h-3 w-3" />
                        <span>
                          {matchedSub ? `${matchedSub.onuRxDbm} dBm` : '-18.4 dBm'}
                        </span>
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Warranty Valid Until</div>
                      <div className="font-semibold text-amber-300">{qrModalAsset.warrantyUntil}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Deposit Held</div>
                      <div className="font-semibold text-cyan-300 tabular-nums">
                        ৳{qrModalAsset.depositBdt.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(quickPayUrl);
                        onNotify(`Copied Customer Quick-Pay link for ${qrModalAsset.userId}.`);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Pay Link</span>
                    </button>
                    {qrDataUrl && (
                      <a
                        href={qrDataUrl}
                        download={`CPE-QR-${qrModalAsset.serialNo}.png`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download QR Sticker</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </section>
  );
};
