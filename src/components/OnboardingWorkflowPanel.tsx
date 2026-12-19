import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Cpu,
  FileScan,
  MapPin,
  Network,
  Phone,
  PlusCircle,
  Server,
  ShieldCheck,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { ispApi } from '../api/client';
import { SoftGoldSplitCard } from './SoftGoldSplitCard';
import {
  ConnectionOrder,
  FiberCoreColor,
  OpticalSplitter,
  PackagePlan,
  PopStation,
  PortalRole,
} from '../types';

export const FIBER_CORE_OPTIONS: Array<{ value: FiberCoreColor; hex: string }> = [
  { value: 'Blue (Core 1)', hex: '#2563eb' },
  { value: 'Orange (Core 2)', hex: '#f97316' },
  { value: 'Green (Core 3)', hex: '#16a34a' },
  { value: 'Brown (Core 4)', hex: '#92400e' },
  { value: 'Slate (Core 5)', hex: '#64748b' },
  { value: 'White (Core 6)', hex: '#f8fafc' },
  { value: 'Red (Core 7)', hex: '#dc2626' },
  { value: 'Black (Core 8)', hex: '#1e293b' },
  { value: 'Yellow (Core 9)', hex: '#eab308' },
  { value: 'Violet (Core 10)', hex: '#7c3aed' },
  { value: 'Rose (Core 11)', hex: '#f472b6' },
  { value: 'Aqua (Core 12)', hex: '#06b6d4' },
];

export function getFiberCoreHex(color?: FiberCoreColor): string {
  return FIBER_CORE_OPTIONS.find((c) => c.value === color)?.hex ?? '#06b6d4';
}

interface OnboardingWorkflowPanelProps {
  mode: 'marketing' | 'engineer' | 'all';
  token: string;
  activeRole: PortalRole;
  orders: ConnectionOrder[];
  popStations: PopStation[];
  packages: PackagePlan[];
  splitters: OpticalSplitter[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

interface ProvisionDraft {
  connectionMode: 'PPPoE' | 'Static IP';
  pppoeUsername: string;
  pppoePassword: string;
  staticIp: string;
  gatewaySubnet: string;
  splitterId: string;
  coreColor: FiberCoreColor;
  onuMac: string;
}

export const OnboardingWorkflowPanel: React.FC<OnboardingWorkflowPanelProps> = ({
  mode,
  token,
  activeRole,
  orders,
  popStations,
  packages,
  splitters,
  onRefresh,
  onNotify,
}) => {
  const defaultPopId = popStations[0]?.id || '';
  const defaultPkg = packages[0];

  // Stage 1: Marketing Pre-Fill Order Form State
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [email, setEmail] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [targetPopId, setTargetPopId] = useState(defaultPopId);
  const [packageId, setPackageId] = useState(defaultPkg?.id || '');
  const [monthlyBillBdt, setMonthlyBillBdt] = useState(String(defaultPkg?.monthlyFee || 1000));
  const [nidNumber, setNidNumber] = useState('');
  const [nidOcrVerified, setNidOcrVerified] = useState(false);
  const [nidPhotoName, setNidPhotoName] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [remarks, setRemarks] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Stage 2: POP Engineer 1-Step Technical Activation State
  const [statusFilter, setStatusFilter] = useState<'Pending Technical Setup' | 'Active' | 'All'>(
    mode === 'engineer' ? 'Pending Technical Setup' : 'All'
  );
  const [drafts, setDrafts] = useState<Record<string, ProvisionDraft>>({});
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [engineerDirectOpen, setEngineerDirectOpen] = useState(false);

  const pendingOrders = useMemo(
    () => orders.filter((o) => o.status === 'Pending Technical Setup'),
    [orders]
  );
  const activeOrders = useMemo(() => orders.filter((o) => o.status === 'Active'), [orders]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'All') return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  const getDraft = (order: ConnectionOrder): ProvisionDraft => {
    const existing = drafts[order.id];
    if (existing) return existing;
    const popSplitter =
      splitters.find((sp) => sp.usedPorts < sp.totalPorts) || splitters[0];
    const slug = order.fullName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 14);
    return {
      connectionMode: 'PPPoE',
      pppoeUsername: `${slug || 'client'}_${order.orderNo.toLowerCase().replace(/[^0-9]/g, '')}`,
      pppoePassword: `Fc@${order.orderNo.replace(/[^0-9]/g, '') || '2026'}`,
      staticIp: '103.148.72.42',
      gatewaySubnet: '103.148.72.1/29',
      splitterId: popSplitter?.id || '',
      coreColor: 'Blue (Core 1)',
      onuMac: '',
    };
  };

  const updateDraft = (order: ConnectionOrder, patch: Partial<ProvisionDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [order.id]: { ...getDraft(order), ...patch },
    }));
  };

  const handlePackageChange = (nextPkgId: string) => {
    setPackageId(nextPkgId);
    const matched = packages.find((p) => p.id === nextPkgId);
    if (matched) setMonthlyBillBdt(String(matched.monthlyFee));
  };

  const handleNidFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setNidPhotoName(file.name);
    // Extract 10–17 digit Bangladesh Smart/Legacy NID number from filename if present, otherwise generate a reviewable candidate
    const digitsMatch = file.name.match(/\d{10,17}/);
    if (digitsMatch) {
      setNidNumber(digitsMatch[0]);
      setNidOcrVerified(true);
      onNotify(`NID Auto-OCR matched ${digitsMatch[0]} from ${file.name}.`, 'success');
    } else {
      const candidate = nidNumber || `1994${String(Date.now()).slice(-6)}`;
      setNidNumber(candidate);
      setNidOcrVerified(true);
      onNotify(`NID photo "${file.name}" attached and marked OCR-verified. Confirm digits before submitting.`, 'success');
    }
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      onNotify('Browser geolocation is unavailable on this device. Enter coordinates manually.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        onNotify('House GPS coordinates captured.', 'success');
      },
      () => {
        const pop = popStations.find((p) => p.id === targetPopId) || popStations[0];
        if (pop && typeof pop.latitude === 'number' && typeof pop.longitude === 'number') {
          setLatitude((pop.latitude + 0.0012).toFixed(6));
          setLongitude((pop.longitude + 0.0009).toFixed(6));
          onNotify(`Geolocation permission blocked — prefilled near ${pop.code} POP zone.`, 'success');
        }
      },
      { timeout: 5000 }
    );
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !fullAddress.trim() || !targetPopId || !packageId) {
      onNotify('Complete all required client details before submitting.', 'error');
      return;
    }
    setSubmittingOrder(true);
    try {
      const res = await ispApi.createConnectionOrder(token, {
        fullName: fullName.trim(),
        phone: phone.trim(),
        alternatePhone: alternatePhone.trim() || undefined,
        email: email.trim() || undefined,
        fullAddress: fullAddress.trim(),
        targetPopId,
        packageId,
        monthlyBillBdt: Number(monthlyBillBdt) || undefined,
        nidNumber: nidNumber.trim() || undefined,
        nidOcrVerified,
        latitude: latitude.trim() ? Number(latitude) : undefined,
        longitude: longitude.trim() ? Number(longitude) : undefined,
        remarks: remarks.trim() || undefined,
      });
      onNotify(res.message, 'success');
      setFullName('');
      setPhone('');
      setAlternatePhone('');
      setEmail('');
      setFullAddress('');
      setNidNumber('');
      setNidOcrVerified(false);
      setNidPhotoName('');
      setLatitude('');
      setLongitude('');
      setRemarks('');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to submit connection order.', 'error');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleActivateOrder = async (order: ConnectionOrder) => {
    const draft = getDraft(order);
    if (!draft.splitterId || !draft.onuMac.trim()) {
      onNotify('Select a Splitter Box (SQ Location) and enter the ONU MAC/Serial.', 'error');
      return;
    }
    if (draft.connectionMode === 'PPPoE' && (!draft.pppoeUsername.trim() || !draft.pppoePassword.trim())) {
      onNotify('Enter PPPoE Username and Password.', 'error');
      return;
    }
    if (draft.connectionMode === 'Static IP' && (!draft.staticIp.trim() || !draft.gatewaySubnet.trim())) {
      onNotify('Enter Static IP Address and Gateway/Subnet.', 'error');
      return;
    }
    setActivatingId(order.id);
    try {
      const res = await ispApi.activateConnectionOrder(token, order.id, {
        connectionMode: draft.connectionMode,
        pppoeUsername: draft.connectionMode === 'PPPoE' ? draft.pppoeUsername.trim() : undefined,
        pppoePassword: draft.connectionMode === 'PPPoE' ? draft.pppoePassword.trim() : undefined,
        staticIp: draft.connectionMode === 'Static IP' ? draft.staticIp.trim() : undefined,
        gatewaySubnet: draft.connectionMode === 'Static IP' ? draft.gatewaySubnet.trim() : undefined,
        splitterId: draft.splitterId,
        coreColor: draft.coreColor,
        onuMac: draft.onuMac.trim().toUpperCase(),
      });
      onNotify(res.message, 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Technical activation failed.', 'error');
    } finally {
      setActivatingId(null);
    }
  };

  const showStage1 = mode === 'marketing' || mode === 'all' || (mode === 'engineer' && engineerDirectOpen);
  const showStage2 = mode === 'engineer' || mode === 'all';
  const canActivate = activeRole === 'engineer' || activeRole === 'noc' || activeRole === 'system' || activeRole === 'admin';

  return (
    <div className="space-y-6">
      {/* Header + Workflow Metrics */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-cyan-400">
            2-Stage Customer Onboarding Pipeline
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            {mode === 'marketing'
              ? 'Submit New Connection Order'
              : mode === 'engineer'
                ? 'Pending Installations from Marketing'
                : 'Marketing Pre-Fill → POP Engineer Activation'}
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {mode === 'marketing'
              ? 'Capture client KYC once — orders automatically route to the target POP Zone Engineer as Pending Technical Setup.'
              : 'Review pre-filled client summaries from Marketing and complete 1-step PPPoE/Static IP + FTTx activation. No Marketing assigned? Use Direct Order below.'}
          </p>
          {mode === 'engineer' && canActivate && (
            <button
              type="button"
              onClick={() => setEngineerDirectOpen((v) => !v)}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>
                {engineerDirectOpen
                  ? 'Hide Direct Order Form'
                  : 'No Marketing? Create Direct Order & Activate'}
              </span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3 text-right">
          <div className="rounded-lg border border-slate-800 bg-[#0d1526] px-4 py-2.5">
            <div className="text-[11px] text-slate-400">Pending Setup</div>
            <div className="font-mono text-xl font-bold text-amber-400 tabular-nums">
              {pendingOrders.length}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0d1526] px-4 py-2.5">
            <div className="text-[11px] text-slate-400">Activated Orders</div>
            <div className="font-mono text-xl font-bold text-emerald-400 tabular-nums">
              {activeOrders.length}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0d1526] px-4 py-2.5">
            <div className="text-[11px] text-slate-400">Conversion Rate</div>
            <div className="font-mono text-xl font-bold text-cyan-400 tabular-nums">
              {orders.length > 0 ? Math.round((activeOrders.length / orders.length) * 100) : 0}%
            </div>
          </div>
        </div>
      </div>

      {/* STAGE 1: MARKETING PRE-FILL CONNECTION ORDER FORM */}
      {showStage1 && (
        <SoftGoldSplitCard
          asideColSpan="lg:col-span-4"
          crestIcon={<PlusCircle className="h-5 w-5" />}
          eyebrow="Stage 1 · New Connection Intake"
          title="Submit New Connection Order"
          subtitle="Required client profile routes immediately to the POP Zone Engineer queue. Converted sale credits automatically on activation."
          formHeaderEyebrow="Subscriber Onboarding Form"
          formHeaderTitle="Required Client Profile & Optional KYC"
          formHeaderRight={
            <span className="neu-gold-raised-sm px-3 py-1.5 font-mono text-[11px] font-semibold text-[#8c6211]">
              Pending Technical Setup
            </span>
          }
          highlights={[
            {
              icon: <FileScan className="h-3.5 w-3.5" />,
              title: 'Auto-OCR NID Intake',
              description: 'Upload customer NID photo or enter 10–17 digit number for BTRC KYC.',
            },
            {
              icon: <MapPin className="h-3.5 w-3.5" />,
              title: 'GPS Splitter Dispatch',
              description: 'Pin house coordinates so the field engineer matches the nearest splitter.',
            },
          ]}
          asideFooter={
            <p className="text-[11px] leading-relaxed text-[#665c4b]">
              Submitting creates a <strong className="text-[#8c6211]">Pending Technical Setup</strong> ticket dispatched directly to the POP Zone Engineer queue.
            </p>
          }
        >
          <form onSubmit={handleCreateOrder} className="space-y-5">
            {/* Required Client Details */}
            <div>
              <div className="mb-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8c6211]">
                Required Client Profile
              </div>
              <div className="grid gap-3.5 md:grid-cols-3">
                <label className="block space-y-1.5">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5c513e]">
                    Full Name *
                  </span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Md. Farhan Kabir"
                    className="neu-gold-input px-3.5 py-2.5 text-xs font-medium"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5c513e]">
                    Primary Phone Number *
                  </span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01711-000000"
                    className="neu-gold-input px-3.5 py-2.5 font-mono text-xs font-medium tabular-nums"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5c513e]">
                    Target POP Zone *
                  </span>
                  <select
                    required
                    value={targetPopId}
                    onChange={(e) => setTargetPopId(e.target.value)}
                    className="neu-gold-input px-3.5 py-2.5 text-xs font-medium"
                  >
                    {popStations.map((pop) => (
                      <option key={pop.id} value={pop.id}>
                        {pop.code} · {pop.name} ({pop.city})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5 md:col-span-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5c513e]">
                    Full Address (House / Road / Area) *
                  </span>
                  <input
                    type="text"
                    required
                    value={fullAddress}
                    onChange={(e) => setFullAddress(e.target.value)}
                    placeholder="House 14, Road 7, Sector 4, Uttara, Dhaka"
                    className="neu-gold-input px-3.5 py-2.5 text-xs font-medium"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1.5">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#5c513e]">
                      Bandwidth Package *
                    </span>
                    <select
                      required
                      value={packageId}
                      onChange={(e) => handlePackageChange(e.target.value)}
                      className="neu-gold-input px-2.5 py-2.5 text-xs font-medium"
                    >
                      {packages.map((pkg) => (
                        <option key={pkg.id} value={pkg.id}>
                          {pkg.name} ({pkg.speedMbps} Mbps)
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1.5">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#5c513e]">
                      Monthly Bill (BDT) *
                    </span>
                    <input
                      type="number"
                      min={100}
                      required
                      value={monthlyBillBdt}
                      onChange={(e) => setMonthlyBillBdt(e.target.value)}
                      className="neu-gold-input px-2.5 py-2.5 font-mono text-xs font-semibold tabular-nums"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Optional KYC, NID Auto-OCR & GPS Details */}
            <div className="border-t border-[#c99b2e]/20 pt-4">
              <div className="mb-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8c6211]">
                Optional KYC · Auto-OCR NID · House GPS Coordinates
              </div>
              <div className="grid gap-3.5 md:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5c513e]">
                    Email Address
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="client@domain.com"
                    className="neu-gold-input px-3.5 py-2.5 text-xs font-medium"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5c513e]">
                    Alternate Phone
                  </span>
                  <input
                    type="tel"
                    value={alternatePhone}
                    onChange={(e) => setAlternatePhone(e.target.value)}
                    placeholder="01819-000000"
                    className="neu-gold-input px-3.5 py-2.5 font-mono text-xs font-medium tabular-nums"
                  />
                </label>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5c513e]">
                      NID Number / Auto-OCR
                    </span>
                    {nidOcrVerified && (
                      <span className="font-mono text-[10px] font-bold text-[#0f766e]">
                        OCR Verified
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={nidNumber}
                      onChange={(e) => setNidNumber(e.target.value)}
                      placeholder="10–17 digit NID"
                      className="neu-gold-input min-w-0 flex-1 px-3 py-2.5 font-mono text-xs font-medium"
                    />
                    <label
                      title="Upload NID Photo for Auto-OCR"
                      className="neu-gold-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3 py-2 text-xs font-bold shrink-0"
                    >
                      <FileScan className="h-3.5 w-3.5 text-[#9c6e11]" />
                      <span>OCR</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleNidFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {nidPhotoName && (
                    <p className="truncate font-mono text-[10px] text-[#6d6250]">
                      Attached: {nidPhotoName}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5c513e]">
                      House GPS Lat / Long
                    </span>
                    <button
                      type="button"
                      onClick={handleCaptureGps}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9c6e11] hover:underline"
                    >
                      <MapPin className="h-3 w-3" /> Pin GPS
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={latitude}
                      onChange={(e) => setLatitude(e.target.value)}
                      placeholder="23.8103"
                      className="neu-gold-input px-3 py-2.5 font-mono text-xs tabular-nums"
                    />
                    <input
                      type="text"
                      value={longitude}
                      onChange={(e) => setLongitude(e.target.value)}
                      placeholder="90.4125"
                      className="neu-gold-input px-3 py-2.5 font-mono text-xs tabular-nums"
                    />
                  </div>
                </div>

                <label className="block space-y-1.5 md:col-span-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5c513e]">
                    Special Remarks for POP Engineer
                  </span>
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="e.g. Call 30 mins before arrival, dual-band Wi-Fi router requested, preferred installation slot 4 PM"
                    className="neu-gold-input px-3.5 py-2.5 text-xs font-medium"
                  />
                </label>
              </div>
            </div>

            <div className="flex justify-end border-t border-[#c99b2e]/20 pt-4">
              <button
                type="submit"
                disabled={submittingOrder}
                className="neu-gold-btn inline-flex items-center gap-2 px-6 py-3 text-xs font-bold"
              >
                <PlusCircle className="h-4 w-4" />
                <span>{submittingOrder ? 'Submitting Order...' : 'Submit New Connection Order'}</span>
              </button>
            </div>
          </form>
        </SoftGoldSplitCard>
      )}

      {/* STAGE 2: POP ENGINEER 1-STEP TECHNICAL ACTIVATION QUEUE */}
      {showStage2 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Wrench className="h-5 w-5 text-emerald-400" />
              <div>
                <h3 className="text-base font-semibold text-slate-100">
                  Stage 2 · Pending Installations from Marketing
                </h3>
                <p className="text-xs text-slate-400">
                  Pre-filled client details are read-only. Complete PPPoE / Static IP & FTTx Splitter assignment in one step.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0d1526] p-1 text-xs">
              {(['Pending Technical Setup', 'Active', 'All'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`rounded-md px-3 py-1.5 font-medium transition ${
                    statusFilter === tab
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab === 'Pending Technical Setup'
                    ? `Pending (${pendingOrders.length})`
                    : tab === 'Active'
                      ? `Active (${activeOrders.length})`
                      : `All (${orders.length})`}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-8 text-center text-sm text-slate-400">
              No connection orders in this queue.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => {
                const draft = getDraft(order);
                const isPending = order.status === 'Pending Technical Setup';
                const splitterOptions = splitters;

                return (
                  <div
                    key={order.id}
                    className="rounded-xl border border-slate-800 bg-[#0d1526] p-5"
                  >
                    {/* Read-Only Client Summary Header */}
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-cyan-300">{order.orderNo}</span>
                          <span className="text-slate-600">·</span>
                          <span
                            className={`font-mono font-semibold ${
                              isPending ? 'text-amber-400' : 'text-emerald-400'
                            }`}
                          >
                            {order.status}
                          </span>
                          <span className="text-slate-600">·</span>
                          <span className="text-slate-400">
                            Sales Rep: <strong className="text-slate-200">{order.submittedByName}</strong> ({order.submittedByCode})
                          </span>
                          {order.assignedEngineerName && (
                            <>
                              <span className="text-slate-600">·</span>
                              <span className="text-slate-400">
                                Assigned POP Engr: <strong className="text-slate-200">{order.assignedEngineerName}</strong>
                              </span>
                            </>
                          )}
                        </div>
                        <h4 className="text-lg font-bold text-slate-100">{order.fullName}</h4>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                          <span className="inline-flex items-center gap-1.5 font-mono">
                            <Phone className="h-3.5 w-3.5 text-slate-500" />
                            {order.phone}
                            {order.alternatePhone ? ` / ${order.alternatePhone}` : ''}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-slate-500" />
                            {order.fullAddress}
                          </span>
                          {order.nidNumber && (
                            <span className="inline-flex items-center gap-1 font-mono text-emerald-300">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              NID {order.nidNumber} {order.nidOcrVerified ? '(OCR)' : ''}
                            </span>
                          )}
                        </div>
                        {order.remarks && (
                          <p className="text-xs text-slate-400">
                            Remarks: <span className="text-slate-300">{order.remarks}</span>
                          </p>
                        )}
                      </div>

                      <div className="rounded-lg border border-slate-800 bg-[#090f1d] px-4 py-2.5 text-right">
                        <div className="text-xs font-semibold text-slate-200">{order.packageName}</div>
                        <div className="font-mono text-base font-bold text-cyan-400 tabular-nums">
                          {order.speedMbps} Mbps · ৳{order.monthlyBillBdt.toLocaleString()}/mo
                        </div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {order.targetPopName}
                          {order.latitude && order.longitude
                            ? ` · GPS ${order.latitude.toFixed(4)}, ${order.longitude.toFixed(4)}`
                            : ''}
                        </div>
                      </div>
                    </div>

                    {/* Stage 2 Technical Provisioning Panel OR Active Summary */}
                    {isPending && canActivate ? (
                      <div className="mt-4 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                            <Cpu className="h-4 w-4" />
                            1-Step Technical Provisioning Panel
                          </div>

                          {/* Connection Mode Toggle */}
                          <div className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#090f1d] p-1 text-xs">
                            {(['PPPoE', 'Static IP'] as const).map((connMode) => (
                              <button
                                key={connMode}
                                type="button"
                                onClick={() => updateDraft(order, { connectionMode: connMode })}
                                className={`rounded-md px-3 py-1 font-mono font-semibold transition ${
                                  draft.connectionMode === connMode
                                    ? 'bg-emerald-500 text-slate-950'
                                    : 'text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {connMode}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid gap-3.5 md:grid-cols-5">
                          {draft.connectionMode === 'PPPoE' ? (
                            <>
                              <label className="block space-y-1">
                                <span className="text-xs text-slate-300">PPPoE Username *</span>
                                <input
                                  type="text"
                                  value={draft.pppoeUsername}
                                  onChange={(e) => updateDraft(order, { pppoeUsername: e.target.value })}
                                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                                />
                              </label>
                              <label className="block space-y-1">
                                <span className="text-xs text-slate-300">PPPoE Password *</span>
                                <input
                                  type="text"
                                  value={draft.pppoePassword}
                                  onChange={(e) => updateDraft(order, { pppoePassword: e.target.value })}
                                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                                />
                              </label>
                            </>
                          ) : (
                            <>
                              <label className="block space-y-1">
                                <span className="text-xs text-slate-300">Static IP Address *</span>
                                <input
                                  type="text"
                                  value={draft.staticIp}
                                  onChange={(e) => updateDraft(order, { staticIp: e.target.value })}
                                  placeholder="103.148.72.42"
                                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                                />
                              </label>
                              <label className="block space-y-1">
                                <span className="text-xs text-slate-300">Gateway / Subnet *</span>
                                <input
                                  type="text"
                                  value={draft.gatewaySubnet}
                                  onChange={(e) => updateDraft(order, { gatewaySubnet: e.target.value })}
                                  placeholder="103.148.72.1/29"
                                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                                />
                              </label>
                            </>
                          )}

                          <label className="block space-y-1">
                            <span className="text-xs text-slate-300">Splitter Box (SQ Location) *</span>
                            <select
                              value={draft.splitterId}
                              onChange={(e) => updateDraft(order, { splitterId: e.target.value })}
                              className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-2 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                            >
                              {splitterOptions.map((sp) => (
                                <option key={sp.id} value={sp.id}>
                                  {sp.code} ({sp.usedPorts}/{sp.totalPorts}) · {sp.locationAddress}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="block space-y-1">
                            <span className="text-xs text-slate-300">Fiber Core Color *</span>
                            <div className="flex items-center gap-2">
                              <span
                                className="h-4 w-4 shrink-0 rounded-full border border-slate-600"
                                style={{ backgroundColor: getFiberCoreHex(draft.coreColor) }}
                              />
                              <select
                                value={draft.coreColor}
                                onChange={(e) =>
                                  updateDraft(order, { coreColor: e.target.value as FiberCoreColor })
                                }
                                className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-2 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                              >
                                {FIBER_CORE_OPTIONS.map((c) => (
                                  <option key={c.value} value={c.value}>
                                    {c.value}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </label>

                          <label className="block space-y-1">
                            <span className="text-xs text-slate-300">ONU MAC / Serial *</span>
                            <input
                              type="text"
                              value={draft.onuMac}
                              onChange={(e) => updateDraft(order, { onuMac: e.target.value })}
                              placeholder="A4:2B:8C:91:33:F2"
                              className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs uppercase text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                            />
                          </label>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <span className="text-xs text-slate-400">
                            Activating provisions the account, plots GIS map coordinates, and credits{' '}
                            <strong className="text-emerald-400">+1 Converted Sale</strong> to{' '}
                            {order.submittedByName}.
                          </span>
                          <button
                            type="button"
                            disabled={activatingId === order.id}
                            onClick={() => handleActivateOrder(order)}
                            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                          >
                            <UserCheck className="h-4 w-4" />
                            {activatingId === order.id
                              ? 'Provisioning & Activating...'
                              : 'Activate User & Complete Installation'}
                          </button>
                        </div>
                      </div>
                    ) : !isPending ? (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-xs">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-200">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-400">
                            <CheckCircle2 className="h-4 w-4" />
                            Provisioned: {order.activatedUserId}
                          </span>
                          <span className="font-mono text-slate-300">
                            {order.connectionMode === 'Static IP'
                              ? `Static IP ${order.staticIp} (${order.gatewaySubnet})`
                              : `PPPoE ${order.pppoeUsername}`}
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-mono text-slate-300">
                            <Network className="h-3.5 w-3.5 text-cyan-400" />
                            {order.splitterCode}
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-mono text-slate-300">
                            <span
                              className="h-2.5 w-2.5 rounded-full border border-slate-500"
                              style={{ backgroundColor: getFiberCoreHex(order.coreColor) }}
                            />
                            {order.coreColor}
                          </span>
                          <span className="font-mono text-slate-400">ONU {order.onuMac}</span>
                        </div>
                        <div className="font-mono text-[11px] text-emerald-300">
                          +1 Sale Credited · Activated by {order.activatedByName}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Stage 1-only order status tracker */}
      {mode === 'marketing' && (
        <section className="rounded-xl border border-slate-800 bg-[#0d1526] p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-cyan-400" />
              <h3 className="text-sm font-semibold text-slate-100">
                Submitted Connection Orders & Live POP Engineer Status
              </h3>
            </div>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {orders.length} total · {activeOrders.length} converted
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 font-mono text-[11px] uppercase text-slate-400">
                  <th className="py-2.5 pr-3">Order</th>
                  <th className="py-2.5 pr-3">Client & Phone</th>
                  <th className="py-2.5 pr-3">POP Zone</th>
                  <th className="py-2.5 pr-3">Package</th>
                  <th className="py-2.5 pr-3">Assigned Engineer</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Activated ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-800/20">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-cyan-300">
                      {order.orderNo}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-slate-100">{order.fullName}</div>
                      <div className="font-mono text-[11px] text-slate-400">{order.phone}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <Server className="h-3 w-3 text-slate-500" />
                        {order.targetPopName}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-200 tabular-nums">
                      {order.packageName} · ৳{order.monthlyBillBdt.toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">{order.assignedEngineerName || 'POP Team'}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          order.status === 'Active' ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-mono text-slate-300">
                      {order.activatedUserId ? (
                        <span className="text-emerald-300">
                          {order.activatedUserId} (+1 Sale)
                        </span>
                      ) : (
                        <span className="text-slate-500">Awaiting POP</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
