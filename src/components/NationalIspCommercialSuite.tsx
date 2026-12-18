import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Activity,
  Building2,
  Check,
  Cloud,
  Copy,
  CreditCard,
  Download,
  FileCheck2,
  KeyRound,
  Layers,
  LogOut,
  MapPin,
  Network,
  Palette,
  Plus,
  RefreshCw,
  RotateCw,
  Server,
  ShieldCheck,
  Smartphone,
  Terminal,
  UploadCloud,
  WifiOff,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  nationalIspSuiteApi,
  type NationalIspSuiteOverviewResponse,
} from '../api/client';
import { auth, signInWithGoogleCloud, signOutFromGoogleCloud } from '../firebase';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import type { PortalRole } from '../types';
import {
  listCloudSuiteRecords,
  upsertCloudCorporateAccount,
  upsertCloudFieldWorkOrder,
  upsertCloudIspTenant,
  upsertCloudNttnLink,
} from '../utils/firestoreCloudStore';
import { PWAInstallButton } from './PWAInstallControls';

type SuiteTab = 'whitelabel' | 'corporate' | 'webhooks' | 'nttn-edge' | 'field-pwa';

const OFFLINE_FIELD_QUEUE_KEY = 'fibercore_field_offline_queue_v1';

interface NationalIspCommercialSuiteProps {
  token: string;
  role: PortalRole;
  initialTab?: SuiteTab;
  onApplyWhiteLabelBrand?: (brand: {
    brandName: string;
    accentColor: string;
    btrcLicenseNo: string;
    invoiceHeader: string;
  }) => void;
  onNotify?: (msg: string, tone?: 'success' | 'error') => void;
}

class SuiteErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { errorMessage: string | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { errorMessage: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { errorMessage: error?.message || 'Unexpected error in Commercial Suite.' };
  }

  render() {
    if (this.state.errorMessage) {
      return (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-6 text-xs text-rose-200">
          <div className="font-semibold text-rose-100">Commercial Suite Error</div>
          <p className="mt-1 font-mono text-[11px] opacity-90">{this.state.errorMessage}</p>
          <button
            type="button"
            onClick={() => this.setState({ errorMessage: null })}
            className="mt-3 rounded-lg border border-rose-400/40 px-3 py-1.5 font-semibold hover:bg-rose-500/20"
          >
            Reload Module
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-US')}`;
}

function downloadText(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

interface CorporateMrtgChartProps {
  account: NationalIspSuiteOverviewResponse['corporateAccounts'][number];
}

const CorporateMrtgChart: React.FC<CorporateMrtgChartProps> = ({ account }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const points = account.mrtg.points;
  const svgW = 560;
  const svgH = 150;
  const padX = 8;
  const padY = 14;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;
  const maxScale = Math.max(account.burstableMbps, account.mrtg.peakMbps * 1.15, 100);

  const coords = useMemo(() => {
    const denom = Math.max(1, points.length - 1);
    return points.map((pt, idx) => {
      const x = padX + (idx / denom) * plotW;
      const rxY = padY + plotH - (pt.rxMbps / maxScale) * plotH;
      const totalY = padY + plotH - (pt.totalMbps / maxScale) * plotH;
      return { x, rxY, totalY, pt };
    });
  }, [points, maxScale, padX, padY, plotW, plotH]);

  const p95Y = padY + plotH - (account.mrtg.p95Mbps / maxScale) * plotH;
  const cirY = padY + plotH - (account.committedMbps / maxScale) * plotH;

  const totalLine = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.totalY.toFixed(1)}`)
    .join(' ');
  const rxLine = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.rxY.toFixed(1)}`)
    .join(' ');
  const totalArea =
    coords.length > 0
      ? `${totalLine} L ${coords[coords.length - 1].x.toFixed(1)} ${(padY + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padY + plotH).toFixed(1)} Z`
      : '';

  const active = hoverIdx !== null && coords[hoverIdx] ? coords[hoverIdx] : coords[coords.length - 1];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-cyan-300">
            Total: {active ? `${active.pt.totalMbps} Mbps` : '--'}
          </span>
          <span className="text-emerald-300">
            RX: {active ? `${active.pt.rxMbps} Mbps` : '--'}
          </span>
          <span className="text-indigo-300">
            TX: {active ? `${active.pt.txMbps} Mbps` : '--'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-slate-400">
          <span className="text-amber-300">95th Pct: {account.mrtg.p95Mbps} Mbps</span>
          <span>CIR: {account.committedMbps} Mbps</span>
          <span>Window: {active ? `${active.pt.hourLabel} BST` : '24h'}</span>
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`MRTG 24-hour bandwidth utilization chart with 95th-percentile billing line for ${account.companyName}`}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            if (rect.width <= 0 || coords.length === 0) return;
            const rel = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            setHoverIdx(Math.round(rel * (coords.length - 1)));
          }}
          onMouseLeave={() => setHoverIdx(null)}
          className="block h-40 w-full cursor-crosshair rounded-lg bg-slate-950/90"
        >
          <defs>
            <linearGradient id={`mrtg-fill-${account.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal reference lines */}
          {[0.25, 0.5, 0.75].map((ratio) => {
            const y = padY + plotH * (1 - ratio);
            return (
              <line
                key={ratio}
                x1={padX}
                y1={y}
                x2={svgW - padX}
                y2={y}
                stroke="rgba(148,163,184,0.12)"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}

          {/* Committed CIR Threshold */}
          <line
            x1={padX}
            y1={cirY}
            x2={svgW - padX}
            y2={cirY}
            stroke="rgba(148,163,184,0.45)"
            strokeDasharray="4 4"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />

          {/* 95th Percentile Billing Line (Amber) */}
          <line
            x1={padX}
            y1={p95Y}
            x2={svgW - padX}
            y2={p95Y}
            stroke="#fbbf24"
            strokeDasharray="6 3"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
          />

          {/* Total Throughput Fill & Curve */}
          {totalArea && <path d={totalArea} fill={`url(#mrtg-fill-${account.id})`} />}
          {totalLine && (
            <path
              d={totalLine}
              fill="none"
              stroke="#22d3ee"
              strokeWidth={2}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          )}

          {/* RX Throughput Curve */}
          {rxLine && (
            <path
              d={rxLine}
              fill="none"
              stroke="#34d399"
              strokeWidth={1.5}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>

        {active && (
          <div className="pointer-events-none absolute inset-0">
            {hoverIdx !== null && (
              <div
                className="absolute bottom-2 top-2 w-px bg-slate-200/35"
                style={{ left: `${(active.x / svgW) * 100}%` }}
              />
            )}
            <div
              className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-950 bg-cyan-400"
              style={{
                left: `${(active.x / svgW) * 100}%`,
                top: `${(active.totalY / svgH) * 100}%`,
              }}
            />
          </div>
        )}
      </div>

      <div className="flex items-center justify-between font-mono text-[10px] text-slate-500 tabular-nums">
        <span>00:00</span>
        <span>06:00</span>
        <span>12:00 (Peak)</span>
        <span>18:00</span>
        <span>23:00</span>
      </div>
    </div>
  );
};

const NationalIspCommercialSuiteInner: React.FC<NationalIspCommercialSuiteProps> = ({
  token,
  role,
  initialTab = 'whitelabel',
  onApplyWhiteLabelBrand,
  onNotify,
}) => {
  const canConfigure = role === 'system' || role === 'admin';
  const isOnline = useOnlineStatus();

  const [activeTab, setActiveTab] = useState<SuiteTab>(initialTab);
  const [overview, setOverview] = useState<NationalIspSuiteOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Firebase Auth & Firestore live sync state
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudReady, setCloudReady] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudSyncedCounts, setCloudSyncedCounts] = useState<{
    tenants: number;
    corporate: number;
    nttn: number;
    fieldOrders: number;
  } | null>(null);

  // White-label tenant draft
  const [tenantBrand, setTenantBrand] = useState('');
  const [tenantDomain, setTenantDomain] = useState('');
  const [tenantAccent, setTenantAccent] = useState('#06b6d4');
  const [tenantBtrc, setTenantBtrc] = useState('');
  const [tenantTier, setTenantTier] = useState<'Regional ISP' | 'National ISP' | 'Carrier NISP'>('National ISP');
  const [tenantMaxSubs, setTenantMaxSubs] = useState('100000');
  const [tenantMaxPops, setTenantMaxPops] = useState('64');
  const [tenantBusy, setTenantBusy] = useState(false);

  // B2B Corporate selection + draft
  const [selectedCorpId, setSelectedCorpId] = useState('');
  const [corpName, setCorpName] = useState('');
  const [corpIndustry, setCorpIndustry] = useState('Banking & Finance');
  const [corpCircuit, setCorpCircuit] = useState('');
  const [corpCir, setCorpCir] = useState('1000');
  const [corpBranches, setCorpBranches] = useState('10');
  const [corpMonthlyBdt, setCorpMonthlyBdt] = useState('185000');
  const [corpBusy, setCorpBusy] = useState(false);

  // Live Payment Webhook simulator
  const [webhookProvider, setWebhookProvider] = useState<'bkash' | 'nagad' | 'sslcommerz'>('bkash');
  const [webhookSubscriber, setWebhookSubscriber] = useState('');
  const [webhookAmount, setWebhookAmount] = useState('1200');
  const [webhookBusy, setWebhookBusy] = useState(false);
  const [lastWebhookSig, setLastWebhookSig] = useState('');

  // NTTN Reconciliation + Edge Collector
  const [nttnVendor, setNttnVendor] = useState<'Summit' | 'Fiber@Home' | 'Bahon' | 'BTCL' | 'IIG'>('Summit');
  const [nttnCircuit, setNttnCircuit] = useState('');
  const [nttnPop, setNttnPop] = useState('');
  const [nttnCapGbps, setNttnCapGbps] = useState('20');
  const [nttnCostBdt, setNttnCostBdt] = useState('165000');
  const [nttnRevBdt, setNttnRevBdt] = useState('480000');
  const [nttnBusy, setNttnBusy] = useState(false);
  const [rotatedCollectorToken, setRotatedCollectorToken] = useState('');
  const [rotatingToken, setRotatingToken] = useState(false);
  const [copiedDocker, setCopiedDocker] = useState(false);

  // Field Technician Offline PWA Job Sheet
  const [offlineQueue, setOfflineQueue] = useState<
    NationalIspSuiteOverviewResponse['fieldOrders']
  >(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_FIELD_QUEUE_KEY);
      return raw ? (JSON.parse(raw) as NationalIspSuiteOverviewResponse['fieldOrders']) : [];
    } catch {
      return [];
    }
  });
  const [fwoTarget, setFwoTarget] = useState('');
  const [fwoZone, setFwoZone] = useState('Dhaka North');
  const [fwoTaskType, setFwoTaskType] = useState<
    'Fiber Cut Restore' | 'New ONU Install' | 'Splitter Swap' | 'POP Power Check'
  >('Fiber Cut Restore');
  const [fwoOnuMac, setFwoOnuMac] = useState('');
  const [fwoSplitterPort, setFwoSplitterPort] = useState('');
  const [fwoGps, setFwoGps] = useState('');
  const [fwoNotes, setFwoNotes] = useState('');
  const [fwoSyncBusy, setFwoSyncBusy] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setCloudUser(u);
      setCloudReady(true);
    });
    return unsub;
  }, []);

  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;
  const selectedCorpIdRef = useRef(selectedCorpId);
  selectedCorpIdRef.current = selectedCorpId;
  const webhookSubscriberRef = useRef(webhookSubscriber);
  webhookSubscriberRef.current = webhookSubscriber;

  const loadOverview = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError('');
    try {
      const data = await nationalIspSuiteApi.getOverview(token);
      setOverview(data);
      if (!selectedCorpIdRef.current && data.corporateAccounts.length > 0) {
        setSelectedCorpId(data.corporateAccounts[0].id);
      }
      if (!webhookSubscriberRef.current && data.subscriberTargets.length > 0) {
        const preferred =
          data.subscriberTargets.find((s) => s.status !== 'Active' || s.dueAmount > 0) ||
          data.subscriberTargets[0];
        setWebhookSubscriber(preferred.userId);
        setWebhookAmount(String(preferred.dueAmount > 0 ? preferred.dueAmount : preferred.monthlyFee || 1200));
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load National ISP Commercial Suite.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  // Persist offline field queue locally
  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_FIELD_QUEUE_KEY, JSON.stringify(offlineQueue));
    } catch {
      // Ignore storage quota errors
    }
  }, [offlineQueue]);

  // Auto-flush offline field job queue when device regains connectivity
  const handleSyncOfflineQueue = useCallback(async () => {
    if (!token || offlineQueue.length === 0 || !isOnline) return;
    setFwoSyncBusy(true);
    try {
      const res = await nationalIspSuiteApi.syncFieldOrders(
        token,
        offlineQueue.map((item) => ({ ...item, syncedFromOffline: true }))
      );
      if (cloudUser) {
        for (const order of offlineQueue) {
          await upsertCloudFieldWorkOrder(order);
        }
      }
      setOfflineQueue([]);
      setOverview((prev) => (prev ? { ...prev, fieldOrders: res.fieldOrders } : prev));
      onNotifyRef.current?.(res.message, 'success');
    } catch (err) {
      onNotifyRef.current?.(err instanceof Error ? err.message : 'Failed to flush offline queue.', 'error');
    } finally {
      setFwoSyncBusy(false);
    }
  }, [token, offlineQueue, isOnline, cloudUser]);

  useEffect(() => {
    if (isOnline && offlineQueue.length > 0 && token) {
      void handleSyncOfflineQueue();
    }
  }, [isOnline, offlineQueue.length, token, handleSyncOfflineQueue]);

  const handleSyncAllToFirestore = async () => {
    if (!cloudUser || !overview) return;
    setCloudSyncing(true);
    try {
      await Promise.all([
        ...overview.tenants.slice(0, 10).map((t) => upsertCloudIspTenant(t)),
        ...overview.corporateAccounts.slice(0, 10).map((c) => upsertCloudCorporateAccount(c)),
        ...overview.nttnLinks.slice(0, 10).map((n) => upsertCloudNttnLink(n)),
        ...overview.fieldOrders.slice(0, 10).map((f) => upsertCloudFieldWorkOrder(f)),
      ]);
      const [tList, cList, nList, fList] = await Promise.all([
        listCloudSuiteRecords('ispTenants'),
        listCloudSuiteRecords('corporateAccounts'),
        listCloudSuiteRecords('nttnLinks'),
        listCloudSuiteRecords('fieldWorkOrders'),
      ]);
      setCloudSyncedCounts({
        tenants: tList.length,
        corporate: cList.length,
        nttn: nList.length,
        fieldOrders: fList.length,
      });
      onNotify?.(
        `Synced ${tList.length + cList.length + nList.length + fList.length} enterprise records to Cloud Firestore.`,
        'success'
      );
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Cloud sync failed.', 'error');
    } finally {
      setCloudSyncing(false);
    }
  };

  const activeTenant = useMemo(() => {
    if (!overview) return null;
    return overview.tenants.find((t) => t.id === overview.activeTenantId) || overview.tenants[0] || null;
  }, [overview]);

  const selectedCorporate = useMemo(() => {
    if (!overview || overview.corporateAccounts.length === 0) return null;
    return (
      overview.corporateAccounts.find((c) => c.id === selectedCorpId) ||
      overview.corporateAccounts[0]
    );
  }, [overview, selectedCorpId]);

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !tenantBrand.trim()) return;
    setTenantBusy(true);
    try {
      const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const res = await nationalIspSuiteApi.createTenant(token, {
        brandName: tenantBrand.trim(),
        customDomain: tenantDomain.trim() || 'portal.isp.net.bd',
        accentColor: tenantAccent,
        btrcLicenseNo: tenantBtrc.trim(),
        invoiceHeader: `${tenantBrand.trim()} · Nationwide ISP & Corporate DIA`,
        licenseTier: tenantTier,
        maxSubscribers: Number(tenantMaxSubs) || 50000,
        maxPops: Number(tenantMaxPops) || 32,
        expiresAt,
        status: 'Active',
      });
      if (cloudUser) {
        await upsertCloudIspTenant(res.tenant);
      }
      setOverview((prev) =>
        prev ? { ...prev, tenants: [res.tenant, ...prev.tenants] } : prev
      );
      setTenantBrand('');
      setTenantDomain('');
      setTenantBtrc('');
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to create ISP tenant.', 'error');
    } finally {
      setTenantBusy(false);
    }
  };

  const handleApplyWhiteLabel = async (
    tenant: NationalIspSuiteOverviewResponse['tenants'][number]
  ) => {
    if (!token) return;
    try {
      const res = await nationalIspSuiteApi.setActiveTenant(token, tenant.id);
      setOverview((prev) => (prev ? { ...prev, activeTenantId: res.activeTenantId } : prev));
      onApplyWhiteLabelBrand?.({
        brandName: tenant.brandName,
        accentColor: tenant.accentColor,
        btrcLicenseNo: tenant.btrcLicenseNo,
        invoiceHeader: tenant.invoiceHeader,
      });
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to apply white-label profile.', 'error');
    }
  };

  const handleCreateCorporate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !corpName.trim()) return;
    setCorpBusy(true);
    try {
      const res = await nationalIspSuiteApi.createCorporateAccount(token, {
        companyName: corpName.trim(),
        industry: corpIndustry.trim() || 'Enterprise',
        circuitId: corpCircuit.trim(),
        committedMbps: Number(corpCir) || 500,
        burstableMbps: Math.round((Number(corpCir) || 500) * 1.5),
        slaTargetPct: 99.95,
        currentUptimePct: 99.97,
        branchesCount: Number(corpBranches) || 5,
        monthlyBdt: Number(corpMonthlyBdt) || 150000,
      });
      if (cloudUser) {
        await upsertCloudCorporateAccount(res.account);
      }
      setOverview((prev) =>
        prev ? { ...prev, corporateAccounts: [res.account, ...prev.corporateAccounts] } : prev
      );
      setSelectedCorpId(res.account.id);
      setCorpName('');
      setCorpCircuit('');
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to add corporate client.', 'error');
    } finally {
      setCorpBusy(false);
    }
  };

  const handleDownloadSlaCertificatePdf = (
    acct: NationalIspSuiteOverviewResponse['corporateAccounts'][number]
  ) => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    const issuer = activeTenant?.brandName || 'Alo Communications Ltd.';
    const btrc = activeTenant?.btrcLicenseNo || 'BTRC/LL/ISP-Nationwide';
    const monthLabel = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const slaMet = acct.currentUptimePct >= acct.slaTargetPct;
    const creditPct = slaMet ? 0 : acct.currentUptimePct >= acct.slaTargetPct - 0.1 ? 5 : 10;

    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 595, 96, 'F');
    doc.setTextColor(248, 250, 252);
    doc.setFontSize(18);
    doc.text(issuer, 40, 42);
    doc.setFontSize(10);
    doc.setTextColor(148, 163, 184);
    doc.text(`Monthly Enterprise SLA Uptime & 95th-Percentile Certificate · ${monthLabel}`, 40, 62);
    doc.text(`BTRC License: ${btrc}`, 40, 78);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(13);
    doc.text(`Client: ${acct.companyName}`, 40, 130);
    doc.setFontSize(10);
    doc.text(`Circuit ID: ${acct.circuitId}   |   Industry: ${acct.industry}   |   Branches: ${acct.branchesCount}`, 40, 148);

    autoTable(doc, {
      startY: 170,
      head: [['SLA Metric', 'Contracted Target', 'Observed Value', 'Compliance']],
      body: [
        [
          'Link Availability (Uptime)',
          `${acct.slaTargetPct.toFixed(2)}%`,
          `${acct.currentUptimePct.toFixed(2)}%`,
          slaMet ? 'COMPLIANT' : `SLA CREDIT (${creditPct}%)`,
        ],
        [
          '95th-Percentile Throughput',
          `${acct.committedMbps} Mbps CIR`,
          `${acct.mrtg.p95Mbps} Mbps`,
          acct.mrtg.p95Mbps <= acct.committedMbps ? 'WITHIN CIR' : 'BURST BILLED',
        ],
        [
          'Peak / Average Throughput',
          `${acct.burstableMbps} Mbps Max`,
          `${acct.mrtg.peakMbps} / ${acct.mrtg.avgMbps} Mbps`,
          'VERIFIED',
        ],
        [
          'Monthly Contract Value',
          formatBdt(acct.monthlyBdt),
          creditPct > 0 ? `Credit: ${formatBdt((acct.monthlyBdt * creditPct) / 100)}` : 'No Credit Due',
          'SETTLED',
        ],
      ],
      styles: { fontSize: 9, cellPadding: 8 },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    });

    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Generated automatically by ${issuer} Carrier NOC Telemetry Engine on ${new Date().toISOString().slice(0, 19)}Z.`,
      40,
      410
    );
    doc.save(`SLA-Certificate-${acct.circuitId}-${monthLabel.replace(/\s+/g, '-')}.pdf`);
    onNotify?.(`Downloaded SLA Uptime Certificate PDF for ${acct.companyName}.`, 'success');
  };

  const handleSimulateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !webhookSubscriber.trim()) return;
    setWebhookBusy(true);
    try {
      const res = await nationalIspSuiteApi.simulatePaymentWebhook(token, {
        provider: webhookProvider,
        subscriberQuery: webhookSubscriber.trim(),
        amountBdt: Number(webhookAmount) || 1000,
      });
      setLastWebhookSig(res.signaturePreview);
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              webhookEvents: [res.event, ...prev.webhookEvents],
              subscriberTargets: prev.subscriberTargets.map((s) =>
                s.id === res.subscriber.id
                  ? { ...s, status: res.subscriber.status, dueAmount: res.subscriber.dueAmount }
                  : s
              ),
            }
          : prev
      );
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Payment webhook failed.', 'error');
    } finally {
      setWebhookBusy(false);
    }
  };

  const handleDownloadMushak63Pdf = (
    evt: NationalIspSuiteOverviewResponse['webhookEvents'][number]
  ) => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    const issuer = activeTenant?.invoiceHeader || 'Alo Communications Ltd. · NBR Mushak 6.3 Tax Invoice';
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 595, 84, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15);
    doc.text('GOVERNMENT OF BANGLADESH — NBR MUSHAK 6.3 TAX INVOICE', 40, 38);
    doc.setFontSize(9.5);
    doc.setTextColor(148, 163, 184);
    doc.text(issuer, 40, 58);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
    doc.text(`Mushak Invoice No: ${evt.mushakInvoiceNo}`, 40, 114);
    doc.text(`Gateway TrxID: ${evt.provider.toUpperCase()} · ${evt.trxId}`, 40, 130);
    doc.text(`Subscriber: ${evt.subscriberName} (${evt.subscriberUserId} / ${evt.pppoeUsername})`, 40, 146);
    doc.text(`Auto-Reconnect Status: MikroTik / RADIUS CoA Active (${evt.latencyMs}ms)`, 40, 162);

    autoTable(doc, {
      startY: 185,
      head: [['Description', 'Net Value (BDT)', '5% ISP VAT (BDT)', 'Total Paid (BDT)']],
      body: [
        [
          `Monthly Broadband Internet Service (${evt.pppoeUsername})`,
          formatBdt(evt.netBdt),
          formatBdt(evt.vatBdt),
          formatBdt(evt.amountBdt),
        ],
      ],
      styles: { fontSize: 9.5, cellPadding: 8 },
      headStyles: { fillColor: [15, 23, 42] },
    });

    doc.save(`Mushak-6.3-${evt.mushakInvoiceNo}.pdf`);
    onNotify?.(`Downloaded Mushak 6.3 VAT Invoice ${evt.mushakInvoiceNo}.`, 'success');
  };

  const handleCreateNttnLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !nttnCircuit.trim() || !nttnPop.trim()) return;
    setNttnBusy(true);
    try {
      const res = await nationalIspSuiteApi.createNttnLink(token, {
        vendor: nttnVendor,
        circuitCode: nttnCircuit.trim(),
        popName: nttnPop.trim(),
        capacityGbps: Number(nttnCapGbps) || 10,
        monthlyCostBdt: Number(nttnCostBdt) || 100000,
        popRevenueBdt: Number(nttnRevBdt) || 250000,
        invoiceRef: `INV-${nttnVendor.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-5)}`,
        reconciliationStatus: 'Pending',
      });
      if (cloudUser) {
        await upsertCloudNttnLink(res.link);
      }
      setOverview((prev) =>
        prev ? { ...prev, nttnLinks: [res.link, ...prev.nttnLinks] } : prev
      );
      setNttnCircuit('');
      setNttnPop('');
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to add NTTN link.', 'error');
    } finally {
      setNttnBusy(false);
    }
  };

  const handleUpdateNttnStatus = async (
    linkId: string,
    status: 'Matched' | 'Disputed' | 'Pending'
  ) => {
    if (!token) return;
    try {
      const res = await nationalIspSuiteApi.updateNttnStatus(token, linkId, status);
      if (cloudUser) {
        await upsertCloudNttnLink(res.link);
      }
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              nttnLinks: prev.nttnLinks.map((l) => (l.id === linkId ? res.link : l)),
            }
          : prev
      );
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update reconciliation status.', 'error');
    }
  };

  const handleRotateCollector = async () => {
    if (!token) return;
    setRotatingToken(true);
    try {
      const res = await nationalIspSuiteApi.rotateEdgeCollectorToken(token);
      setRotatedCollectorToken(res.plaintextToken);
      setOverview((prev) =>
        prev ? { ...prev, edgeCollector: res.edgeCollector } : prev
      );
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to rotate collector token.', 'error');
    } finally {
      setRotatingToken(false);
    }
  };

  const dockerComposeYaml = useMemo(() => {
    const portalOrigin =
      typeof window !== 'undefined' ? window.location.origin : 'https://portal.alocomm.net.bd';
    const collectorId = overview?.edgeCollector.collectorId || 'noc-edge-bd-01';
    const tokenPlaceholder = rotatedCollectorToken || '<ROTATE_AND_PASTE_COLLECTOR_TOKEN>';
    return [
      `# FiberCore National ISP — Self-Hosted NOC Edge Collector`,
      `# Streams real MikroTik RouterOS API, Huawei/ZTE/VSOL OLT SNMP, FreeRADIUS SQL & BTRC Syslog`,
      `services:`,
      `  fibercore-edge-collector:`,
      `    image: ghcr.io/fibercore-isp/noc-edge-collector:latest`,
      `    container_name: ${collectorId}`,
      `    restart: unless-stopped`,
      `    network_mode: host`,
      `    environment:`,
      `      PORTAL_INGEST_URL: "${portalOrigin}/api/mikrotik/throughput"`,
      `      COLLECTOR_ID: "${collectorId}"`,
      `      COLLECTOR_BEARER_TOKEN: "${tokenPlaceholder}"`,
      `      MIKROTIK_API_SUBNET: "10.255.0.0/24"`,
      `      OLT_SNMP_COMMUNITY: "noc_ro_v2c"`,
      `      FREERADIUS_MYSQL_DSN: "radius:secret@tcp(127.0.0.1:3306)/radius"`,
      `      SYSLOG_NAT_UDP_PORT: "5140"`,
      `      POLL_INTERVAL_SECONDS: "5"`,
    ].join('\n');
  }, [overview, rotatedCollectorToken]);

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setFwoGps('23.8103, 90.4125 (Manual Fallback)');
      onNotify?.('GPS hardware unavailable; inserted Dhaka baseline coordinates.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFwoGps(`${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
        onNotify?.('Captured live field technician GPS coordinates.', 'success');
      },
      () => {
        setFwoGps('23.8103, 90.4125');
        onNotify?.('Location permission denied; using fallback coordinates.', 'error');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const handleSubmitFieldOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fwoTarget.trim()) return;
    const now = new Date().toISOString();
    const newOrder: NationalIspSuiteOverviewResponse['fieldOrders'][number] = {
      id: `fwo-${Date.now()}`,
      ticketCode: `FWO-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 899))}`,
      technicianName: role === 'engineer' ? 'Field Engineer (Mobile PWA)' : 'NOC Dispatch Desk',
      targetName: fwoTarget.trim(),
      zone: fwoZone.trim() || 'Dhaka Core',
      taskType: fwoTaskType,
      onuMac: fwoOnuMac.trim().toUpperCase() || 'PENDING-SCAN',
      splitterPort: fwoSplitterPort.trim() || 'SP-AUTO',
      gpsCoords: fwoGps.trim() || '23.8103, 90.4125',
      status: 'In Progress',
      notes: fwoNotes.trim() || 'Logged via Mobile Field Technician PWA.',
      syncedFromOffline: !isOnline,
      createdAt: now,
      updatedAt: now,
    };

    if (!isOnline || !token) {
      setOfflineQueue((prev) => [newOrder, ...prev]);
      onNotify?.('Offline detected — job sheet queued locally and will auto-sync on reconnect.', 'success');
    } else {
      setFwoSyncBusy(true);
      try {
        const res = await nationalIspSuiteApi.syncFieldOrders(token, [newOrder]);
        if (cloudUser) {
          await upsertCloudFieldWorkOrder(newOrder);
        }
        setOverview((prev) => (prev ? { ...prev, fieldOrders: res.fieldOrders } : prev));
        onNotify?.(res.message, 'success');
      } catch {
        setOfflineQueue((prev) => [newOrder, ...prev]);
        onNotify?.('Network interrupted — queued job sheet locally for retry.', 'error');
      } finally {
        setFwoSyncBusy(false);
      }
    }

    setFwoTarget('');
    setFwoOnuMac('');
    setFwoSplitterPort('');
    setFwoNotes('');
  };

  const nttnTotals = useMemo(() => {
    const links = overview?.nttnLinks || [];
    const totalCost = links.reduce((s, l) => s + l.monthlyCostBdt, 0);
    const totalRev = links.reduce((s, l) => s + l.popRevenueBdt, 0);
    const totalGbps = links.reduce((s, l) => s + l.capacityGbps, 0);
    const grossMarginPct =
      totalRev > 0 ? Math.round(((totalRev - totalCost) / totalRev) * 1000) / 10 : 0;
    return { totalCost, totalRev, totalGbps, grossMarginPct };
  }, [overview]);

  const webhookBaseUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/api/webhooks/payment` : '/api/webhooks/payment';

  return (
    <div className="space-y-6">
      {/* Header Bar + Cloud Database Sync & Installable PWA Controls */}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-400">
            National ISP Commercial Expansion · White-Label, B2B MRTG/SLA, Webhooks, NTTN &amp; Field PWA
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            National ISP Enterprise Commercial Suite
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Multi-ISP white-label licensing, corporate 95th-percentile MRTG &amp; SLA certificates,
            live HMAC payment auto-reconnect, NTTN margin reconciliation, Docker NOC collector, and
            offline-ready Field Technician PWA backed by Cloud Firestore.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <PWAInstallButton compact />

          {cloudReady && !cloudUser && (
            <button
              type="button"
              onClick={async () => {
                try {
                  const u = await signInWithGoogleCloud();
                  onNotify?.(`Connected Cloud Firestore sync as ${u.email || 'Operator'}.`, 'success');
                } catch (err) {
                  onNotify?.(err instanceof Error ? err.message : 'Google Cloud sign-in canceled.', 'error');
                }
              }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20"
            >
              <Cloud className="h-3.5 w-3.5" />
              Connect Cloud DB (Google)
            </button>
          )}

          {cloudUser && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={cloudSyncing || !overview}
                onClick={() => void handleSyncAllToFirestore()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
              >
                <UploadCloud className={`h-3.5 w-3.5 ${cloudSyncing ? 'animate-pulse' : ''}`} />
                {cloudSyncing ? 'Syncing Cloud...' : 'Sync to Cloud DB'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await signOutFromGoogleCloud();
                  setCloudSyncedCounts(null);
                  onNotify?.('Disconnected Cloud DB session.', 'success');
                }}
                title={`Signed in as ${cloudUser.email || cloudUser.uid}`}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                {cloudUser.email?.split('@')[0] || 'Cloud'}
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadOverview()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {loadError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
          {loadError}
        </div>
      )}

      {/* 4-Column Commercial Executive KPI Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-900/75 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <div className="p-4">
          <div className="text-xs text-slate-400">Active White-Label Brand</div>
          <div className="mt-1.5 truncate text-base font-bold text-slate-100">
            {activeTenant?.brandName || 'Alo Communications'}
          </div>
          <div className="mt-1 font-mono text-[11px] text-cyan-300 tabular-nums">
            {overview?.tenants.length ?? 0} Licensed ISP Tenants · {activeTenant?.licenseTier || 'Carrier NISP'}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-400">Corporate B2B DIA / MPLS</div>
          <div className="mt-1.5 font-mono text-base font-bold text-emerald-400 tabular-nums">
            {formatBdt(
              (overview?.corporateAccounts || []).reduce((s, c) => s + c.monthlyBdt, 0)
            )}
            <span className="ml-1 text-xs font-normal text-slate-400">/mo</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
            {overview?.corporateAccounts.length ?? 0} Enterprise Accounts · 95th-Pct MRTG Active
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-400">NTTN Capacity &amp; POP Margin</div>
          <div className="mt-1.5 font-mono text-base font-bold text-slate-100 tabular-nums">
            {nttnTotals.grossMarginPct.toFixed(1)}% Gross Margin
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
            {nttnTotals.totalGbps} Gbps Leased · Cost {formatBdt(nttnTotals.totalCost)}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-400">Cloud Sync &amp; Field PWA</div>
          <div className="mt-1.5 font-mono text-base font-bold text-cyan-300 tabular-nums">
            {cloudUser ? 'Cloud DB Linked' : 'Server Sync Live'}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
            {cloudSyncedCounts
              ? `${cloudSyncedCounts.tenants + cloudSyncedCounts.corporate + cloudSyncedCounts.nttn + cloudSyncedCounts.fieldOrders} Cloud Docs`
              : `${overview?.fieldOrders.length ?? 0} Field Jobs · ${offlineQueue.length} Offline Queued`}
          </div>
        </div>
      </div>

      {/* Segmented Navigation Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
        {(
          [
            { id: 'whitelabel', label: 'White-Label & Licensing', icon: Palette },
            { id: 'corporate', label: 'B2B Corporate (MRTG & SLA)', icon: Building2 },
            { id: 'webhooks', label: 'Payment Webhooks & CoA', icon: CreditCard },
            { id: 'nttn-edge', label: 'NTTN Bills & Docker Collector', icon: Network },
            { id: 'field-pwa', label: 'Field Technician PWA', icon: Smartphone },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'bg-slate-800 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: WHITE-LABEL & MULTI-ISP LICENSING */}
      {activeTab === 'whitelabel' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <form
            onSubmit={handleCreateTenant}
            className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/75 p-5 text-xs xl:col-span-5"
          >
            <div className="border-b border-slate-800 pb-3">
              <h2 className="text-sm font-semibold text-slate-100">
                Provision New Buyer ISP White-Label License
              </h2>
              <p className="mt-0.5 text-slate-400">
                Generate a cryptographically signed HMAC-SHA256 license key, brand palette, BTRC
                license stamp, and subscriber/POP entitlement caps.
              </p>
            </div>

            <div>
              <label className="block font-medium text-slate-300">Buyer ISP Brand Name</label>
              <input
                type="text"
                required
                disabled={!canConfigure}
                value={tenantBrand}
                onChange={(e) => setTenantBrand(e.target.value)}
                placeholder="e.g., SkyLink Nationwide Broadband Ltd."
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-300">Custom Portal Domain</label>
                <input
                  type="text"
                  disabled={!canConfigure}
                  value={tenantDomain}
                  onChange={(e) => setTenantDomain(e.target.value)}
                  placeholder="portal.skylink.net.bd"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300">Brand Accent Hex</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    disabled={!canConfigure}
                    value={tenantAccent}
                    onChange={(e) => setTenantAccent(e.target.value)}
                    className="h-9 w-11 cursor-pointer rounded border border-slate-700 bg-slate-950 p-1"
                  />
                  <input
                    type="text"
                    disabled={!canConfigure}
                    value={tenantAccent}
                    onChange={(e) => setTenantAccent(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-300">License Package Tier</label>
                <select
                  disabled={!canConfigure}
                  value={tenantTier}
                  onChange={(e) =>
                    setTenantTier(
                      e.target.value as 'Regional ISP' | 'National ISP' | 'Carrier NISP'
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                >
                  <option value="Regional ISP">Regional ISP</option>
                  <option value="National ISP">National ISP</option>
                  <option value="Carrier NISP">Carrier NISP</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-300">BTRC License Number</label>
                <input
                  type="text"
                  disabled={!canConfigure}
                  value={tenantBtrc}
                  onChange={(e) => setTenantBtrc(e.target.value)}
                  placeholder="BTRC/LL/ISP-Nationwide/..."
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-300">Max Subscribers Quota</label>
                <input
                  type="number"
                  min={100}
                  max={5000000}
                  disabled={!canConfigure}
                  value={tenantMaxSubs}
                  onChange={(e) => setTenantMaxSubs(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300">Max POP Stations</label>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  disabled={!canConfigure}
                  value={tenantMaxPops}
                  onChange={(e) => setTenantMaxPops(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!canConfigure || tenantBusy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" />
              {tenantBusy ? 'Signing License Key...' : 'Generate White-Label ISP License'}
            </button>
          </form>

          <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5 xl:col-span-7">
            <div className="border-b border-slate-800 pb-3">
              <h2 className="text-sm font-semibold text-slate-100">
                Licensed ISP Tenant Profiles ({overview?.tenants.length ?? 0})
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Click Apply Brand to preview any buyer ISP&apos;s white-label header, accent theme,
                and BTRC invoice identity live across the portal.
              </p>
            </div>

            <div className="mt-4 space-y-3">
              {(overview?.tenants || []).map((t) => {
                const isActive = overview?.activeTenantId === t.id;
                return (
                  <div
                    key={t.id}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/70 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: t.accentColor }}
                          aria-hidden="true"
                        />
                        <span className="text-sm font-semibold text-slate-100">{t.brandName}</span>
                        <span className="font-mono text-[11px] text-cyan-300">
                          · {t.licenseTier}
                        </span>
                        {isActive && (
                          <span className="font-mono text-[11px] font-semibold text-emerald-400">
                            · Active Brand
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {t.customDomain} · {t.btrcLicenseNo}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                        Key: {t.licenseKey} · Cap {t.maxSubscribers.toLocaleString()} subs / {t.maxPops} POPs · Exp {t.expiresAt}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(t.licenseKey);
                            onNotify?.(`Copied license key for ${t.brandName}.`, 'success');
                          } catch {
                            onNotify?.('Clipboard blocked.', 'error');
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:text-white"
                      >
                        <Copy className="h-3 w-3" />
                        Key
                      </button>
                      {canConfigure && (
                        <button
                          type="button"
                          disabled={isActive}
                          onClick={() => void handleApplyWhiteLabel(t)}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-45"
                        >
                          <Check className="h-3 w-3" />
                          {isActive ? 'Applied' : 'Apply Brand'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: B2B CORPORATE CLIENT PORTAL (95TH-PERCENTILE MRTG & SLA PDF) */}
      {activeTab === 'corporate' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/75 p-5 xl:col-span-8">
            <div className="flex flex-col gap-3 border-b border-slate-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Corporate B2B Portal · 95th-Percentile MRTG &amp; SLA Compliance
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Select a Bank, RMG, or Enterprise DIA/MPLS client to inspect live 24h MRTG
                  graphs and issue official monthly SLA Uptime Certificates.
                </p>
              </div>
              {selectedCorporate && (
                <button
                  type="button"
                  onClick={() => handleDownloadSlaCertificatePdf(selectedCorporate)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  <FileCheck2 className="h-3.5 w-3.5" />
                  Download SLA Certificate PDF
                </button>
              )}
            </div>

            {/* Client Selector Strip */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {(overview?.corporateAccounts || []).map((acct) => {
                const selected = selectedCorporate?.id === acct.id;
                const met = acct.currentUptimePct >= acct.slaTargetPct;
                return (
                  <button
                    key={acct.id}
                    type="button"
                    onClick={() => setSelectedCorpId(acct.id)}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      selected
                        ? 'border-cyan-500/60 bg-cyan-500/10'
                        : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                    }`}
                  >
                    <div className="truncate text-xs font-semibold text-slate-100">
                      {acct.companyName}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                      {acct.circuitId} · {acct.branchesCount} branches
                    </div>
                    <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums">
                      <span className={met ? 'text-emerald-400' : 'text-amber-400'}>
                        {acct.currentUptimePct.toFixed(2)}% {met ? 'SLA Met' : 'Credit Due'}
                      </span>
                      <span className="text-cyan-300">{acct.committedMbps}M</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedCorporate && (
              <div className="space-y-4 border-t border-slate-800 pt-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <div className="text-[11px] text-slate-400">95th-Pct Billing Rate</div>
                    <div className="mt-0.5 font-mono text-base font-bold text-amber-300 tabular-nums">
                      {selectedCorporate.mrtg.p95Mbps} Mbps
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Committed CIR / Burst</div>
                    <div className="mt-0.5 font-mono text-base font-bold text-slate-100 tabular-nums">
                      {selectedCorporate.committedMbps} / {selectedCorporate.burstableMbps}M
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Monthly SLA Uptime</div>
                    <div
                      className={`mt-0.5 font-mono text-base font-bold tabular-nums ${
                        selectedCorporate.currentUptimePct >= selectedCorporate.slaTargetPct
                          ? 'text-emerald-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {selectedCorporate.currentUptimePct.toFixed(2)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Monthly Contract</div>
                    <div className="mt-0.5 font-mono text-base font-bold text-cyan-300 tabular-nums">
                      {formatBdt(selectedCorporate.monthlyBdt)}
                    </div>
                  </div>
                </div>

                <CorporateMrtgChart account={selectedCorporate} />
              </div>
            )}
          </div>

          <form
            onSubmit={handleCreateCorporate}
            className="space-y-3.5 rounded-xl border border-slate-800 bg-slate-900/75 p-5 text-xs xl:col-span-4"
          >
            <div className="border-b border-slate-800 pb-3">
              <h2 className="text-sm font-semibold text-slate-100">Onboard Corporate DIA Client</h2>
              <p className="mt-0.5 text-slate-400">
                Create a B2B enterprise SLA account with automatic 95th-percentile MRTG metering.
              </p>
            </div>
            <div>
              <label className="block font-medium text-slate-300">Organization Name</label>
              <input
                type="text"
                required
                value={corpName}
                onChange={(e) => setCorpName(e.target.value)}
                placeholder="e.g., Prime Bank Head Office"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-300">Industry</label>
                <input
                  type="text"
                  value={corpIndustry}
                  onChange={(e) => setCorpIndustry(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300">Circuit ID</label>
                <input
                  type="text"
                  value={corpCircuit}
                  onChange={(e) => setCorpCircuit(e.target.value)}
                  placeholder="DIA-DHK-092"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block font-medium text-slate-300">CIR Mbps</label>
                <input
                  type="number"
                  min={10}
                  value={corpCir}
                  onChange={(e) => setCorpCir(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-slate-100 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300">Branches</label>
                <input
                  type="number"
                  min={1}
                  value={corpBranches}
                  onChange={(e) => setCorpBranches(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-slate-100 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300">BDT / Mo</label>
                <input
                  type="number"
                  min={1000}
                  value={corpMonthlyBdt}
                  onChange={(e) => setCorpMonthlyBdt(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-slate-100 tabular-nums"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={corpBusy}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {corpBusy ? 'Saving Account...' : 'Add Corporate Account'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: LIVE PAYMENT WEBHOOKS & ZERO-TOUCH AUTO-RECONNECT */}
      {activeTab === 'webhooks' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <form
            onSubmit={handleSimulateWebhook}
            className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/75 p-5 text-xs xl:col-span-5"
          >
            <div className="border-b border-slate-800 pb-3">
              <h2 className="text-sm font-semibold text-slate-100">
                Zero-Touch Payment Webhook &amp; MikroTik Auto-Reconnect
              </h2>
              <p className="mt-0.5 text-slate-400">
                Verifies HMAC-SHA256 gateway callback, clears due balance, sends MikroTik/RADIUS
                CoA reconnect, and generates NBR Mushak 6.3 VAT invoice automatically.
              </p>
            </div>

            <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/75 p-3 font-mono text-[11px]">
              <div className="text-slate-400">Live Production Webhook Endpoints (POST)</div>
              <div className="truncate text-cyan-300">{webhookBaseUrl}/bkash</div>
              <div className="truncate text-cyan-300">{webhookBaseUrl}/nagad</div>
              <div className="truncate text-cyan-300">{webhookBaseUrl}/sslcommerz</div>
              <div className="pt-1 text-[10px] text-slate-500">
                Header: <span className="text-slate-300">x-webhook-signature: sha256=&lt;HMAC&gt;</span> ·{' '}
                {overview?.webhookEnvConfigured
                  ? 'PAYMENT_WEBHOOK_SECRET configured'
                  : 'Using ephemeral preview HMAC secret'}
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-300">Payment Gateway</label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(['bkash', 'nagad', 'sslcommerz'] as const).map((prov) => (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => setWebhookProvider(prov)}
                    className={`rounded-lg border px-2.5 py-2 font-semibold uppercase transition-colors ${
                      webhookProvider === prov
                        ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-200'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {prov}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-300">Target Subscriber</label>
              <select
                value={webhookSubscriber}
                onChange={(e) => {
                  setWebhookSubscriber(e.target.value);
                  const found = overview?.subscriberTargets.find((s) => s.userId === e.target.value);
                  if (found) {
                    setWebhookAmount(
                      String(found.dueAmount > 0 ? found.dueAmount : found.monthlyFee || 1200)
                    );
                  }
                }}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                {(overview?.subscriberTargets || []).map((s) => (
                  <option key={s.id} value={s.userId}>
                    {s.userId} · {s.fullName} ({s.status}, Due {formatBdt(s.dueAmount)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-300">Payment Amount (BDT)</label>
              <input
                type="number"
                min={1}
                value={webhookAmount}
                onChange={(e) => setWebhookAmount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={webhookBusy || !webhookSubscriber}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <Zap className="h-4 w-4" />
              {webhookBusy
                ? 'Verifying HMAC & Reconnecting...'
                : 'Run Signed Webhook Auto-Reconnect'}
            </button>

            {lastWebhookSig && (
              <div className="font-mono text-[10px] text-emerald-400">
                Last HMAC Verified: {lastWebhookSig}
              </div>
            )}
          </form>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/75 xl:col-span-7">
            <div className="border-b border-slate-800 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-100">
                Live Auto-Reconnect &amp; Mushak 6.3 VAT Ledger ({overview?.webhookEvents.length ?? 0})
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Every settled webhook automatically reactivates PPPoE/RADIUS CoA and issues a
                downloadable NBR Mushak 6.3 VAT receipt.
              </p>
            </div>

            {(overview?.webhookEvents.length ?? 0) === 0 ? (
              <div className="px-5 py-12 text-center text-xs text-slate-400">
                No webhook settlements yet. Run a signed bKash, Nagad, or SSLCommerz test on the
                left to observe instant MikroTik CoA auto-reconnect.
              </div>
            ) : (
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                    <th className="px-4 py-3">Gateway &amp; TrxID</th>
                    <th className="px-4 py-3">Subscriber &amp; CoA</th>
                    <th className="px-4 py-3 text-right">Amount / 5% VAT</th>
                    <th className="px-4 py-3 text-right">Mushak 6.3</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {(overview?.webhookEvents || []).map((evt) => (
                    <tr key={evt.id} className="hover:bg-slate-800/35">
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold uppercase text-cyan-300">
                          {evt.provider} · {evt.trxId}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] text-emerald-400 tabular-nums">
                          HMAC Verified · {evt.latencyMs}ms
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-100">{evt.subscriberName}</div>
                        <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                          {evt.pppoeUsername} · {evt.previousStatus} → Active (CoA Sent)
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        <div className="font-semibold text-slate-100">{formatBdt(evt.amountBdt)}</div>
                        <div className="text-[10px] text-slate-400">
                          Net {formatBdt(evt.netBdt)} + VAT {formatBdt(evt.vatBdt)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDownloadMushak63Pdf(evt)}
                          className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20"
                        >
                          <Download className="h-3 w-3" />
                          {evt.mushakInvoiceNo}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: NTTN BILL RECONCILIATION & DOCKER NOC EDGE COLLECTOR */}
      {activeTab === 'nttn-edge' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/75 xl:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-5 py-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    NTTN &amp; Upstream Vendor Bill Reconciliation (Summit · Fiber@Home · Bahon · IIG)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Reconcile monthly NTTN/IIG circuit invoices against actual POP subscriber
                    revenue to spot negative-margin links immediately.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const header = 'Vendor,Circuit,POP,Capacity_Gbps,Cost_BDT,POP_Revenue_BDT,Margin_Pct,Status';
                    const rows = (overview?.nttnLinks || []).map((l) => {
                      const m =
                        l.popRevenueBdt > 0
                          ? (((l.popRevenueBdt - l.monthlyCostBdt) / l.popRevenueBdt) * 100).toFixed(1)
                          : '0.0';
                      return `${l.vendor},${l.circuitCode},"${l.popName}",${l.capacityGbps},${l.monthlyCostBdt},${l.popRevenueBdt},${m},${l.reconciliationStatus}`;
                    });
                    downloadText('nttn-reconciliation-report.csv', [header, ...rows].join('\n'));
                    onNotify?.('Exported NTTN Margin Reconciliation CSV.', 'success');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>

              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                    <th className="px-4 py-3">Vendor &amp; Circuit</th>
                    <th className="px-4 py-3">POP &amp; Capacity</th>
                    <th className="px-4 py-3 text-right">Cost vs POP Rev</th>
                    <th className="px-4 py-3 text-right">Margin</th>
                    <th className="px-4 py-3 text-right">Reconciliation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {(overview?.nttnLinks || []).map((link) => {
                    const marginPct =
                      link.popRevenueBdt > 0
                        ? ((link.popRevenueBdt - link.monthlyCostBdt) / link.popRevenueBdt) * 100
                        : 0;
                    const marginColor =
                      marginPct >= 50
                        ? 'text-emerald-400'
                        : marginPct >= 25
                          ? 'text-amber-300'
                          : 'text-rose-400';

                    return (
                      <tr key={link.id} className="hover:bg-slate-800/35">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-100">{link.vendor}</div>
                          <div className="mt-0.5 font-mono text-[11px] text-cyan-300">
                            {link.circuitCode}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-200">{link.popName}</div>
                          <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                            {link.capacityGbps} Gbps · {link.invoiceRef}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-[11px] tabular-nums">
                          <div className="text-rose-300">-{formatBdt(link.monthlyCostBdt)}</div>
                          <div className="text-emerald-300">+{formatBdt(link.popRevenueBdt)}</div>
                        </td>
                        <td className={`px-4 py-3 text-right font-mono font-bold tabular-nums ${marginColor}`}>
                          {marginPct.toFixed(1)}%
                        </td>
                        <td className="px-4 py-3 text-right">
                          <select
                            value={link.reconciliationStatus}
                            onChange={(e) =>
                              void handleUpdateNttnStatus(
                                link.id,
                                e.target.value as 'Matched' | 'Disputed' | 'Pending'
                              )
                            }
                            aria-label={`Reconciliation status for ${link.circuitCode}`}
                            className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[11px] text-slate-200 focus:border-cyan-500 focus:outline-none"
                          >
                            <option value="Matched">Matched</option>
                            <option value="Pending">Pending</option>
                            <option value="Disputed">Disputed</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <form
              onSubmit={handleCreateNttnLink}
              className="space-y-3.5 rounded-xl border border-slate-800 bg-slate-900/75 p-5 text-xs xl:col-span-4"
            >
              <div className="border-b border-slate-800 pb-3">
                <h2 className="text-sm font-semibold text-slate-100">Add NTTN / IIG Circuit</h2>
                <p className="mt-0.5 text-slate-400">
                  Log leased transmission capacity to compute real POP profitability.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-300">NTTN Vendor</label>
                  <select
                    value={nttnVendor}
                    onChange={(e) =>
                      setNttnVendor(
                        e.target.value as 'Summit' | 'Fiber@Home' | 'Bahon' | 'BTCL' | 'IIG'
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-slate-100"
                  >
                    <option value="Summit">Summit</option>
                    <option value="Fiber@Home">Fiber@Home</option>
                    <option value="Bahon">Bahon</option>
                    <option value="BTCL">BTCL</option>
                    <option value="IIG">IIG</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Capacity (Gbps)</label>
                  <input
                    type="number"
                    step="0.5"
                    min={0.5}
                    value={nttnCapGbps}
                    onChange={(e) => setNttnCapGbps(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-slate-100 tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-300">Circuit Code</label>
                <input
                  type="text"
                  required
                  value={nttnCircuit}
                  onChange={(e) => setNttnCircuit(e.target.value)}
                  placeholder="SCL-20G-DHK-RAJ-04"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300">Destination POP Name</label>
                <input
                  type="text"
                  required
                  value={nttnPop}
                  onChange={(e) => setNttnPop(e.target.value)}
                  placeholder="Rajshahi Shaheb Bazar POP"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-300">Monthly Cost (BDT)</label>
                  <input
                    type="number"
                    min={0}
                    value={nttnCostBdt}
                    onChange={(e) => setNttnCostBdt(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-slate-100 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">POP Revenue (BDT)</label>
                  <input
                    type="number"
                    min={0}
                    value={nttnRevBdt}
                    onChange={(e) => setNttnRevBdt(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-slate-100 tabular-nums"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={nttnBusy}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {nttnBusy ? 'Saving Circuit...' : 'Add NTTN Circuit'}
              </button>
            </form>
          </div>

          {/* Ready-to-Deploy Docker NOC Edge Collector */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
            <div className="flex flex-col gap-3 border-b border-slate-800 pb-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                  <Terminal className="h-4 w-4 text-cyan-400" />
                  Self-Hosted Docker NOC Edge Collector (MikroTik · OLT SNMP · FreeRADIUS · BTRC Syslog)
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Deploy this single container inside any ISP&apos;s local Ubuntu NOC server to
                  stream live MikroTik API, Huawei/ZTE/VSOL OLT optical power, and FreeRADIUS data
                  over HTTPS.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {canConfigure && (
                  <button
                    type="button"
                    disabled={rotatingToken}
                    onClick={() => void handleRotateCollector()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
                  >
                    <RotateCw className={`h-3.5 w-3.5 ${rotatingToken ? 'animate-spin' : ''}`} />
                    Rotate Bearer Token
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(dockerComposeYaml);
                      setCopiedDocker(true);
                      setTimeout(() => setCopiedDocker(false), 1800);
                      onNotify?.('Copied docker-compose.yml for NOC Edge Collector.', 'success');
                    } catch {
                      onNotify?.('Clipboard blocked.', 'error');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:border-cyan-500/50"
                >
                  {copiedDocker ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedDocker ? 'Copied' : 'Copy YAML'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadText('docker-compose.noc-collector.yml', dockerComposeYaml);
                    onNotify?.('Downloaded docker-compose.noc-collector.yml.', 'success');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Compose
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-slate-400">
              <span>
                Collector ID: <strong className="text-slate-200">{overview?.edgeCollector.collectorId || 'noc-edge-bd-01'}</strong> · Active Token: <strong className="text-cyan-300">{overview?.edgeCollector.tokenHint || 'fc_edge_...'}</strong>
              </span>
              <span>
                Run: <code className="text-emerald-300">docker compose -f docker-compose.noc-collector.yml up -d</code>
              </span>
            </div>

            <pre className="mt-3 max-h-[260px] overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-cyan-100">
              {dockerComposeYaml}
            </pre>
          </div>
        </div>
      )}

      {/* TAB 5: INSTALLABLE FIELD TECHNICIAN PWA (OFFLINE JOB SHEETS) */}
      {activeTab === 'field-pwa' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <form
            onSubmit={handleSubmitFieldOrder}
            className="space-y-3.5 rounded-xl border border-slate-800 bg-slate-900/75 p-5 text-xs xl:col-span-5"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Mobile Field Technician Offline Job Sheet
                </h2>
                <p className="mt-0.5 text-slate-400">
                  Log ONU MAC, splitter port, and GPS coordinates even without mobile internet —
                  queued jobs flush automatically when signal returns.
                </p>
              </div>
              <span
                className={`shrink-0 font-mono text-[11px] font-semibold ${
                  isOnline ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {isOnline ? 'Online' : 'Offline Queue'}
              </span>
            </div>

            <div>
              <label className="block font-medium text-slate-300">Customer / Splitter / POP Target</label>
              <input
                type="text"
                required
                value={fwoTarget}
                onChange={(e) => setFwoTarget(e.target.value)}
                placeholder="e.g., Banani Road 11 · Splitter SP-09"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-300">Field Task Type</label>
                <select
                  value={fwoTaskType}
                  onChange={(e) =>
                    setFwoTaskType(
                      e.target.value as
                        | 'Fiber Cut Restore'
                        | 'New ONU Install'
                        | 'Splitter Swap'
                        | 'POP Power Check'
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-slate-100"
                >
                  <option value="Fiber Cut Restore">Fiber Cut Restore</option>
                  <option value="New ONU Install">New ONU Install</option>
                  <option value="Splitter Swap">Splitter Swap</option>
                  <option value="POP Power Check">POP Power Check</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-300">Zone / Area</label>
                <input
                  type="text"
                  value={fwoZone}
                  onChange={(e) => setFwoZone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-300">ONU MAC / Serial</label>
                <input
                  type="text"
                  value={fwoOnuMac}
                  onChange={(e) => setFwoOnuMac(e.target.value)}
                  placeholder="F4:28:53:XX:YY:ZZ"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300">Splitter Port</label>
                <input
                  type="text"
                  value={fwoSplitterPort}
                  onChange={(e) => setFwoSplitterPort(e.target.value)}
                  placeholder="PON-0/3 · SP-09:P04"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-300">GPS Coordinates</label>
              <div className="mt-1 flex gap-2">
                <input
                  type="text"
                  value={fwoGps}
                  onChange={(e) => setFwoGps(e.target.value)}
                  placeholder="23.8103, 90.4125"
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleCaptureGps}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-medium text-cyan-300 hover:border-cyan-500/50"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  GPS Pin
                </button>
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-300">Splice / Optical Power Notes</label>
              <textarea
                rows={2}
                value={fwoNotes}
                onChange={(e) => setFwoNotes(e.target.value)}
                placeholder="e.g., Splice loss 0.04 dB, ONU RX -17.8 dBm verified."
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={fwoSyncBusy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <Wrench className="h-4 w-4" />
              {isOnline ? 'Log & Sync Field Job Sheet' : 'Save to Offline Queue'}
            </button>
          </form>

          <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/75 p-5 xl:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Field Work Orders &amp; Offline Sync Queue ({(overview?.fieldOrders.length ?? 0) + offlineQueue.length})
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Install this portal as a standalone Mobile PWA for field crews and subscribers.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {offlineQueue.length > 0 && (
                  <button
                    type="button"
                    disabled={!isOnline || fwoSyncBusy}
                    onClick={() => void handleSyncOfflineQueue()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    Flush {offlineQueue.length} Queued
                  </button>
                )}
                <PWAInstallButton compact />
              </div>
            </div>

            {offlineQueue.length > 0 && (
              <div className="rounded-lg border border-amber-500/35 bg-amber-950/25 px-3.5 py-2.5 text-xs text-amber-200">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <WifiOff className="h-3.5 w-3.5" />
                  {offlineQueue.length} offline job sheet{offlineQueue.length === 1 ? '' : 's'} waiting
                  for sync.
                </span>
              </div>
            )}

            <div className="space-y-3">
              {[...offlineQueue, ...(overview?.fieldOrders || [])].map((order) => (
                <div
                  key={order.id}
                  className="rounded-lg border border-slate-800 bg-slate-950/70 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-slate-100">
                      <span className="font-mono text-cyan-300">{order.ticketCode}</span> ·{' '}
                      {order.targetName}
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-emerald-400">
                      {order.status}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    {order.taskType} · {order.zone} · {order.technicianName}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                    ONU: {order.onuMac || 'N/A'} · Port: {order.splitterPort || 'N/A'} · GPS:{' '}
                    {order.gpsCoords || 'N/A'}
                  </div>
                  {order.notes && <p className="mt-1.5 text-slate-300">{order.notes}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const NationalIspCommercialSuite: React.FC<NationalIspCommercialSuiteProps> = (props) => (
  <SuiteErrorBoundary>
    <NationalIspCommercialSuiteInner {...props} />
  </SuiteErrorBoundary>
);
