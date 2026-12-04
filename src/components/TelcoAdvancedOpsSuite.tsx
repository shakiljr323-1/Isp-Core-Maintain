import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  FileSpreadsheet,
  GitBranch,
  HardDrive,
  Headphones,
  Lock,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Wrench,
} from 'lucide-react';
import { ispApi } from '../api/client';
import type {
  BtrcDistrictRow,
  BtrcSubmissionReport,
  BtrcTariffRow,
  FeatureFlagKey,
  FeatureFlagsConfig,
  FranchisePartnerAccount,
  HardwareRmaAsset,
  HardwareRmaStatus,
  HardwareRmaType,
  IspProfile,
  OltFirmwareRolloutJob,
  OtdrFaultEvent,
  PortalRole,
  RpkiPrefixRecord,
  TenantB2bTicket,
  TenantB2bTicketCategory,
} from '../types';

interface TelcoAdvancedOpsSuiteProps {
  token: string;
  role: PortalRole;
  onNotify?: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

type SubTabId = 'btrc' | 'otdr' | 'rpki' | 'firmware' | 'franchise' | 'rma' | 'b2b';

const TAB_META: Array<{
  id: SubTabId;
  label: string;
  flagKey: FeatureFlagKey;
  flagTitle: string;
}> = [
  { id: 'btrc', label: 'BTRC Compliance', flagKey: 'btrcCompliancePackEnabled', flagTitle: 'BTRC Monthly Compliance Pack' },
  { id: 'otdr', label: 'OTDR Fault Locator', flagKey: 'otdrFaultLocatorEnabled', flagTitle: 'OTDR Fiber-Cut Fault Locator' },
  { id: 'rpki', label: 'BGP RPKI Watchdog', flagKey: 'bgpRpkiWatchdogEnabled', flagTitle: 'BGP RPKI / ROA Watchdog' },
  { id: 'firmware', label: 'OLT Firmware Rollout', flagKey: 'oltFirmwareRolloutEnabled', flagTitle: 'OLT Bulk Firmware Scheduler' },
  { id: 'franchise', label: 'Franchise Settlement', flagKey: 'franchiseSettlementEnabled', flagTitle: 'Franchise Revenue-Share Engine' },
  { id: 'rma', label: 'Hardware RMA', flagKey: 'hardwareRmaTrackerEnabled', flagTitle: 'Hardware Serial & Warranty RMA' },
  { id: 'b2b', label: 'Vendor B2B Desk', flagKey: 'masterB2bSupportOverageEnabled', flagTitle: 'Vendor B2B Escalation Channel' },
];

export const TelcoAdvancedOpsSuite: React.FC<TelcoAdvancedOpsSuiteProps> = ({
  token,
  role,
  onNotify,
}) => {
  const canToggleFlags = role === 'system' || role === 'admin';
  const [activeTab, setActiveTab] = useState<SubTabId>('btrc');
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  const [featureFlags, setFeatureFlags] = useState<FeatureFlagsConfig | null>(null);
  const [ispProfile, setIspProfile] = useState<IspProfile | null>(null);
  const [btrcReports, setBtrcReports] = useState<BtrcSubmissionReport[]>([]);
  const [liveBtrc, setLiveBtrc] = useState<{
    totalActiveSubscribers: number;
    corporateSubscribers: number;
    retailSubscribers: number;
    totalIigGbps: number;
    totalBdixGbps: number;
    districtBreakdown: BtrcDistrictRow[];
    tariffSummary: BtrcTariffRow[];
  } | null>(null);
  const [otdrEvents, setOtdrEvents] = useState<OtdrFaultEvent[]>([]);
  const [rpkiPrefixes, setRpkiPrefixes] = useState<RpkiPrefixRecord[]>([]);
  const [firmwareJobs, setFirmwareJobs] = useState<OltFirmwareRolloutJob[]>([]);
  const [franchises, setFranchises] = useState<FranchisePartnerAccount[]>([]);
  const [rmaAssets, setRmaAssets] = useState<HardwareRmaAsset[]>([]);
  const [b2bTickets, setB2bTickets] = useState<TenantB2bTicket[]>([]);
  const [olts, setOlts] = useState<Array<{ id: string; name: string; vendor: string; popName: string }>>([]);
  const [fieldEngineers, setFieldEngineers] = useState<string[]>([]);

  // Print modals (rendered cleanly via window.print())
  const [printBtrcReport, setPrintBtrcReport] = useState<BtrcSubmissionReport | null>(null);
  const [printFranchise, setPrintFranchise] = useState<FranchisePartnerAccount | null>(null);

  // Module 1 form
  const [btrcMonth, setBtrcMonth] = useState(() => new Date().toISOString().slice(0, 7));

  // Module 2 state & form
  const [selectedOtdrId, setSelectedOtdrId] = useState<string>('');
  const [otdrOltId, setOtdrOltId] = useState<string>('');
  const [otdrPonPort, setOtdrPonPort] = useState('GPON 0/4');
  const [otdrSplitter, setOtdrSplitter] = useState('SPL-M10-B14 (1:16)');
  const [otdrDistance, setOtdrDistance] = useState('1650');
  const [otdrAffectedOnus, setOtdrAffectedOnus] = useState('12');
  const [otdrLocation, setOtdrLocation] = useState('');
  const [dispatchSelection, setDispatchSelection] = useState<Record<string, string>>({});

  // Module 3 form
  const [rpkiPrefix, setRpkiPrefix] = useState('');
  const [rpkiAsn, setRpkiAsn] = useState('AS139842');
  const [rpkiMaxLen, setRpkiMaxLen] = useState('24');

  // Module 4 form
  const [fwOltId, setFwOltId] = useState('');
  const [fwCurrent, setFwCurrent] = useState('V2.03.85R');
  const [fwTarget, setFwTarget] = useState('V2.03.94R-LTS');
  const [fwWindow, setFwWindow] = useState('02:30 – 04:30 BST (Off-Peak)');
  const [fwCanaryPct, setFwCanaryPct] = useState('20');

  // Module 5 form
  const [frName, setFrName] = useState('');
  const [frOwner, setFrOwner] = useState('');
  const [frPhone, setFrPhone] = useState('');
  const [frDistrict, setFrDistrict] = useState('Gazipur');
  const [frSplitPct, setFrSplitPct] = useState('70');
  const [frCreditLimit, setFrCreditLimit] = useState('250000');
  const [frMonthlyGross, setFrMonthlyGross] = useState('320000');

  // Module 6 form & filter
  const [rmaSearch, setRmaSearch] = useState('');
  const [rmaSerial, setRmaSerial] = useState('');
  const [rmaMac, setRmaMac] = useState('');
  const [rmaType, setRmaType] = useState<HardwareRmaType>('ONU');
  const [rmaVendor, setRmaVendor] = useState('VSOL Bangladesh Dist.');
  const [rmaModel, setRmaModel] = useState('');
  const [rmaPurchaseDate, setRmaPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rmaWarrantyMonths, setRmaWarrantyMonths] = useState('12');
  const [rmaAssignedSub, setRmaAssignedSub] = useState('');

  // Module 7 form (Tenant B2B Ticket to Master Owner)
  const [b2bSubject, setB2bSubject] = useState('');
  const [b2bCategory, setB2bCategory] = useState<TenantB2bTicketCategory>('License / Upgrade');
  const [b2bPriority, setB2bPriority] = useState<'Normal' | 'High' | 'Urgent'>('High');
  const [b2bDesc, setB2bDesc] = useState('');

  const pushNotice = useCallback(
    (text: string, tone: 'success' | 'error' = 'success') => {
      setBanner({ text, tone });
      onNotify?.(text, tone);
    },
    [onNotify]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await ispApi.getTelcoAdvancedOverview(token);
      setFeatureFlags(data.featureFlags);
      setIspProfile(data.ispProfile);
      setBtrcReports(data.btrcSubmissionReports || []);
      setLiveBtrc(data.liveBtrcSnapshot);
      setOtdrEvents(data.otdrFaultEvents || []);
      setRpkiPrefixes(data.rpkiPrefixes || []);
      setFirmwareJobs(data.oltFirmwareRollouts || []);
      setFranchises(data.franchiseAccounts || []);
      setRmaAssets(data.hardwareRmaAssets || []);
      setB2bTickets(data.tenantB2bTickets || []);
      setOlts(data.olts || []);
      setFieldEngineers(data.fieldEngineers || []);
      if (data.otdrFaultEvents?.length && !selectedOtdrId) {
        setSelectedOtdrId(data.otdrFaultEvents[0].id);
      }
      if (data.olts?.length && !otdrOltId) {
        setOtdrOltId(data.olts[0].id);
        setFwOltId(data.olts[0].id);
      }
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'Failed to load Telco Advanced Ops data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [token, selectedOtdrId, otdrOltId, pushNotice]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const currentTabMeta = useMemo(
    () => TAB_META.find((t) => t.id === activeTab) || TAB_META[0],
    [activeTab]
  );
  const isCurrentModuleEnabled = featureFlags ? Boolean(featureFlags[currentTabMeta.flagKey]) : true;

  const handleToggleModuleFlag = async (flagKey: FeatureFlagKey, label: string) => {
    if (!canToggleFlags || !featureFlags) return;
    const nextValue = !featureFlags[flagKey];
    setBusyKey(`flag-${flagKey}`);
    try {
      const res = await ispApi.updateFeatureFlags(token, { [flagKey]: nextValue });
      setFeatureFlags(res.featureFlags);
      pushNotice(`${label} switched ${nextValue ? 'ON' : 'OFF'}.`);
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'Failed to update toggle.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  // Module 1 Actions
  const handleGenerateBtrc = async () => {
    setBusyKey('btrc-gen');
    try {
      const res = await ispApi.generateBtrcReport(token, btrcMonth);
      setBtrcReports((prev) => [res.report, ...prev]);
      pushNotice(res.message);
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'Failed to generate BTRC pack.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSubmitBtrc = async (id: string) => {
    setBusyKey(`btrc-sub-${id}`);
    try {
      const res = await ispApi.submitBtrcReport(token, id);
      setBtrcReports((prev) => prev.map((r) => (r.id === id ? res.report : r)));
      pushNotice(res.message);
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'Failed to mark submitted.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleExportBtrcCsv = (report: BtrcSubmissionReport) => {
    const lines = [
      `BTRC Monthly Compliance Pack,${report.referenceNo}`,
      `Reporting Month,${report.reportingMonth}`,
      `ISP Name,"${ispProfile?.companyName || 'Alo Communications Limited'}"`,
      `Active Subscribers,${report.totalActiveSubscribers}`,
      `Retail Subscribers,${report.retailSubscribers}`,
      `Corporate Subscribers,${report.corporateSubscribers}`,
      `IIG Capacity (Gbps),${report.totalIigGbps}`,
      `BDIX Peering (Gbps),${report.totalBdixGbps}`,
      '',
      'District,POP Count,Active Users,Monthly Revenue (BDT)',
      ...report.districtBreakdown.map(
        (d) => `"${d.district}",${d.popCount},${d.activeUsers},${d.monthlyRevenueBdt}`
      ),
      '',
      'Package Name,Speed (Mbps),Monthly Fee (BDT),Subscribers',
      ...report.tariffSummary.map(
        (t) => `"${t.packageName}",${t.speedMbps},${t.monthlyFeeBdt},${t.subscriberCount}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BTRC-${report.reportingMonth}-${report.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushNotice(`Downloaded CSV pack for ${report.reportingMonth}.`);
  };

  // Module 2 Actions
  const handleRunOtdrScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('otdr-scan');
    try {
      const res = await ispApi.scanOtdrFault(token, {
        oltId: otdrOltId || olts[0]?.id || 'olt-mirpur-vsol-01',
        ponPort: otdrPonPort,
        splitterCode: otdrSplitter,
        affectedOnuCount: Number(otdrAffectedOnus) || 10,
        estimatedDistanceMeters: Number(otdrDistance) || 1500,
        probableLocation: otdrLocation.trim() || undefined,
      });
      setOtdrEvents((prev) => [res.fault, ...prev]);
      setSelectedOtdrId(res.fault.id);
      setOtdrLocation('');
      pushNotice(res.message);
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'OTDR scan failed.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDispatchOtdr = async (id: string) => {
    const eng = dispatchSelection[id] || fieldEngineers[0] || 'Emergency Splicing Crew #1';
    setBusyKey(`otdr-disp-${id}`);
    try {
      const res = await ispApi.dispatchOtdrEngineer(token, id, eng);
      setOtdrEvents((prev) => prev.map((f) => (f.id === id ? res.fault : f)));
      pushNotice(res.message);
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'Dispatch failed.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleResolveOtdr = async (id: string) => {
    setBusyKey(`otdr-res-${id}`);
    try {
      const res = await ispApi.resolveOtdrFault(token, id);
      setOtdrEvents((prev) => prev.map((f) => (f.id === id ? res.fault : f)));
      pushNotice(res.message);
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'Resolve failed.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  // Module 3 Actions
  const handleAddRpki = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rpkiPrefix.trim()) return;
    setBusyKey('rpki-add');
    try {
      const res = await ispApi.addRpkiPrefix(token, {
        prefix: rpkiPrefix.trim(),
        originAsn: rpkiAsn.trim() || 'AS139842',
        maxLength: Number(rpkiMaxLen) || 24,
      });
      setRpkiPrefixes((prev) => [res.record, ...prev]);
      setRpkiPrefix('');
      pushNotice(res.message);
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'Failed to add RPKI prefix.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRpkiScan = async () => {
    setBusyKey('rpki-scan');
    try {
      const res = await ispApi.runRpkiValidationScan(token);
      setRpkiPrefixes(res.rpkiPrefixes);
      pushNotice(res.message);
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'RPKI scan failed.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSimulateHijack = async (id: string) => {
    setBusyKey(`rpki-hijack-${id}`);
    try {
      const res = await ispApi.simulateRpkiHijack(token, id);
      setRpkiPrefixes((prev) => prev.map((p) => (p.id === id ? res.record : p)));
      pushNotice(res.message, 'error');
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'Simulation failed.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleMitigateHijack = async (id: string) => {
    setBusyKey(`rpki-mit-${id}`);
    try {
      const res = await ispApi.mitigateRpkiHijack(token, id);
      setRpkiPrefixes((prev) => prev.map((p) => (p.id === id ? res.record : p)));
      pushNotice(res.message);
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'Mitigation failed.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  // Module 4 Actions
  const handleScheduleFirmware = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fwTarget.trim()) return;
    setBusyKey('fw-add');
    try {
      const selectedOlt = olts.find((o) => o.id === fwOltId);
      const res = await ispApi.scheduleOltFirmwareRollout(token, {
        oltId: fwOltId || olts[0]?.id || 'olt-01',
        oltName: selectedOlt?.name,
        vendor: selectedOlt?.vendor,
        currentFirmware: fwCurrent.trim(),
        targetFirmware: fwTarget.trim(),
        maintenanceWindow: fwWindow.trim(),
        canaryBatchPct: Number(fwCanaryPct) || 20,
      });
      setFirmwareJobs((prev) => [res.job, ...prev]);
      pushNotice(res.message);
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'Failed to schedule rollout.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleFirmwareAction = async (id: string, action: 'advance' | 'rollback') => {
    setBusyKey(`fw-${action}-${id}`);
    try {
      const res = await ispApi.actionOltFirmwareRollout(token, id, action);
      setFirmwareJobs((prev) => prev.map((j) => (j.id === id ? res.job : j)));
      pushNotice(res.message);
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'Firmware action failed.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  // Module 5 Actions
  const handleAddFranchise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!frName.trim() || !frOwner.trim()) return;
    setBusyKey('fr-add');
    try {
      const res = await ispApi.addFranchisePartner(token, {
        franchiseName: frName.trim(),
        ownerName: frOwner.trim(),
        phone: frPhone.trim() || '01711-000000',
        district: frDistrict.trim(),
        revenueSharePct: Number(frSplitPct) || 70,
        creditLimitBdt: Number(frCreditLimit) || 200000,
        monthlyGrossBdt: Number(frMonthlyGross) || 300000,
      });
      setFranchises((prev) => [res.account, ...prev]);
      setFrName('');
      setFrOwner('');
      setFrPhone('');
      pushNotice(res.message);
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'Failed to add franchise.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSettleFranchise = async (id: string) => {
    setBusyKey(`fr-settle-${id}`);
    try {
      const res = await ispApi.settleFranchiseAccount(token, id);
      setFranchises((prev) => prev.map((f) => (f.id === id ? res.account : f)));
      pushNotice(res.message);
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'Settlement failed.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleFranchiseLock = async (acc: FranchisePartnerAccount) => {
    setBusyKey(`fr-lock-${acc.id}`);
    try {
      const nextStatus = acc.status === 'Auto-Locked' ? 'Active' : 'Auto-Locked';
      const res = await ispApi.updateFranchiseCredit(token, acc.id, { status: nextStatus });
      setFranchises((prev) => prev.map((f) => (f.id === acc.id ? res.account : f)));
      pushNotice(res.message);
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'Credit status update failed.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  // Module 6 Actions
  const handleAddRma = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rmaSerial.trim() || !rmaModel.trim()) return;
    setBusyKey('rma-add');
    try {
      const res = await ispApi.addHardwareRmaAsset(token, {
        serialNo: rmaSerial.trim(),
        macAddress: rmaMac.trim() || undefined,
        hardwareType: rmaType,
        vendorName: rmaVendor.trim(),
        model: rmaModel.trim(),
        purchaseDate: rmaPurchaseDate,
        warrantyMonths: Number(rmaWarrantyMonths) || 12,
        assignedSubscriberId: rmaAssignedSub.trim() || undefined,
      });
      setRmaAssets((prev) => [res.asset, ...prev]);
      setRmaSerial('');
      setRmaMac('');
      setRmaModel('');
      setRmaAssignedSub('');
      pushNotice(res.message);
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'Failed to register asset.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleUpdateRmaStatus = async (id: string, status: HardwareRmaStatus) => {
    setBusyKey(`rma-st-${id}`);
    try {
      const res = await ispApi.updateHardwareRmaStatus(token, id, { status });
      setRmaAssets((prev) => prev.map((a) => (a.id === id ? res.asset : a)));
      pushNotice(res.message);
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'RMA update failed.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  // Module 7 Action (Tenant B2B Ticket)
  const handleSubmitB2bTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!b2bSubject.trim() || !b2bDesc.trim()) return;
    setBusyKey('b2b-add');
    try {
      const res = await ispApi.submitTenantB2bTicket(token, {
        subject: b2bSubject.trim(),
        category: b2bCategory,
        priority: b2bPriority,
        description: b2bDesc.trim(),
      });
      setB2bTickets((prev) => [res.ticket, ...prev]);
      setB2bSubject('');
      setB2bDesc('');
      pushNotice(res.message);
    } catch (err) {
      pushNotice(err instanceof Error ? err.message : 'Failed to submit B2B ticket.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const activeOtdr = useMemo(
    () => otdrEvents.find((e) => e.id === selectedOtdrId) || otdrEvents[0] || null,
    [otdrEvents, selectedOtdrId]
  );

  const filteredRma = useMemo(() => {
    const q = rmaSearch.trim().toLowerCase();
    if (!q) return rmaAssets;
    return rmaAssets.filter(
      (a) =>
        a.serialNo.toLowerCase().includes(q) ||
        a.macAddress.toLowerCase().includes(q) ||
        a.model.toLowerCase().includes(q) ||
        a.vendorName.toLowerCase().includes(q) ||
        (a.assignedSubscriberId || '').toLowerCase().includes(q)
    );
  }, [rmaAssets, rmaSearch]);

  if (loading && !featureFlags) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#111827] p-8 text-center text-sm text-slate-400">
        Loading Carrier Intelligence, BTRC, OTDR, RPKI &amp; RMA Suite...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#111827] p-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan-400">
            National ISP Carrier Intelligence · Compliance · Hardware Lifecycle
          </p>
          <h1 className="mt-1 text-xl font-semibold text-white">
            BTRC Compliance, OTDR Fault Locator, BGP RPKI, OLT Firmware, Franchise &amp; RMA
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Every module below has an independent manual ON/OFF switch enforced on both UI and backend APIs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Sync Telemetry
        </button>
      </div>

      {banner && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-2.5 text-xs font-medium ${
            banner.tone === 'error'
              ? 'border-rose-500/40 bg-rose-950/40 text-rose-200'
              : 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="ml-4 text-[11px] text-slate-400 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Sub-Navigation Bar */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 pb-3">
        {TAB_META.map((tab) => {
          const enabled = featureFlags ? Boolean(featureFlags[tab.flagKey]) : true;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                active
                  ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-200'
                  : 'border-slate-800 bg-[#111827] text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-mono text-[10px] ${
                  enabled ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {enabled ? 'ON' : 'OFF'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Inline Manual ON/OFF Module Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0F1624] px-4 py-3">
        <div className="text-xs text-slate-300">
          <span className="font-semibold text-white">{currentTabMeta.flagTitle}</span>
          <span className="mx-2 text-slate-600">·</span>
          <span className={isCurrentModuleEnabled ? 'text-emerald-400' : 'text-rose-400'}>
            {isCurrentModuleEnabled ? 'Active (API & UI Enabled)' : 'Switched OFF (API returns HTTP 403)'}
          </span>
        </div>
        {canToggleFlags && (
          <button
            type="button"
            disabled={busyKey === `flag-${currentTabMeta.flagKey}`}
            onClick={() => void handleToggleModuleFlag(currentTabMeta.flagKey, currentTabMeta.flagTitle)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              isCurrentModuleEnabled
                ? 'border-rose-500/40 bg-rose-950/30 text-rose-200 hover:bg-rose-900/40'
                : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200 hover:bg-emerald-900/40'
            }`}
          >
            {isCurrentModuleEnabled ? 'Turn Module OFF' : 'Turn Module ON'}
          </button>
        )}
      </div>

      {/* Disabled Guard */}
      {!isCurrentModuleEnabled ? (
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-8 text-center">
          <p className="text-sm font-semibold text-white">
            {currentTabMeta.flagTitle} is manually switched OFF
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Enable it above or inside the Master Feature Switchboard to resume operations.
          </p>
        </div>
      ) : (
        <>
          {/* ==================== MODULE 1: BTRC COMPLIANCE PACK ==================== */}
          {activeTab === 'btrc' && (
            <div className="space-y-5">
              {liveBtrc && (
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">Live Active Users</p>
                    <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">
                      {liveBtrc.totalActiveSubscribers.toLocaleString()}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Retail {liveBtrc.retailSubscribers} · Corp {liveBtrc.corporateSubscribers}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">IIG Upstream Total</p>
                    <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-cyan-300">
                      {liveBtrc.totalIigGbps} Gbps
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Primary + Backup IIG</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">BDIX + Cache Peering</p>
                    <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-300">
                      {liveBtrc.totalBdixGbps} Gbps
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">BDIX · GGC · Meta</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">Districts Covered</p>
                    <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">
                      {liveBtrc.districtBreakdown.length}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Synced from live POP ledger</p>
                  </div>
                </div>
              )}

              {/* Generate New BTRC Pack */}
              <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-slate-800 bg-[#111827] p-5">
                <div>
                  <h2 className="text-sm font-semibold text-white">Generate Monthly BTRC Submission Pack</h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Compiles live district-wise subscriber counts, corporate vs. retail split, package tariffs, and IIG/BDIX capacity.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="month"
                    value={btrcMonth}
                    onChange={(e) => setBtrcMonth(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
                  />
                  <button
                    type="button"
                    disabled={busyKey === 'btrc-gen' || !canToggleFlags}
                    onClick={() => void handleGenerateBtrc()}
                    className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Generate Pack
                  </button>
                </div>
              </div>

              {/* Reports Archive Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#111827]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Month · Ref No</th>
                      <th className="px-4 py-3 text-right">Active Users</th>
                      <th className="px-4 py-3 text-right">IIG / BDIX</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-slate-200">
                    {btrcReports.map((rep) => (
                      <tr key={rep.id} className="hover:bg-slate-900/50">
                        <td className="px-4 py-3">
                          <div className="font-mono font-semibold text-white">{rep.reportingMonth}</div>
                          <div className="font-mono text-[11px] text-slate-400">{rep.referenceNo}</div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {rep.totalActiveSubscribers.toLocaleString()}
                          <div className="text-[11px] text-slate-400">
                            {rep.retailSubscribers} R · {rep.corporateSubscribers} C
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {rep.totalIigGbps}G / {rep.totalBdixGbps}G
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={
                              rep.status === 'Submitted to BTRC' ? 'text-emerald-400' : 'text-amber-300'
                            }
                          >
                            {rep.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleExportBtrcCsv(rep)}
                              className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-800"
                            >
                              <Download className="h-3 w-3" />
                              CSV
                            </button>
                            <button
                              type="button"
                              onClick={() => setPrintBtrcReport(rep)}
                              className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-800"
                            >
                              <Printer className="h-3 w-3" />
                              Print Sheet
                            </button>
                            {rep.status !== 'Submitted to BTRC' && canToggleFlags && (
                              <button
                                type="button"
                                disabled={busyKey === `btrc-sub-${rep.id}`}
                                onClick={() => void handleSubmitBtrc(rep.id)}
                                className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-500"
                              >
                                Mark Submitted
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== MODULE 2: OTDR FAULT LOCATOR ==================== */}
          {activeTab === 'otdr' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-7">
                {/* SVG OTDR Trace Graph */}
                {activeOtdr && (
                  <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-cyan-400">
                          OTDR Distance vs. Optical Power Trace (1550 nm)
                        </p>
                        <h3 className="mt-0.5 text-sm font-semibold text-white">
                          {activeOtdr.oltName} · {activeOtdr.ponPort} · {activeOtdr.splitterCode}
                        </h3>
                      </div>
                      <span className="font-mono text-xs text-rose-300">
                        Fault @ {(activeOtdr.estimatedDistanceMeters / 1000).toFixed(2)} km · {activeOtdr.attenuationDb} dB
                      </span>
                    </div>
                    <div className="mt-4 rounded-lg border border-slate-800 bg-[#0B0F19] p-3">
                      <svg viewBox="0 0 600 170" className="h-44 w-full">
                        {[30, 65, 100, 135].map((y) => (
                          <line key={y} x1="40" y1={y} x2="580" y2={y} stroke="#1e293b" strokeWidth="1" />
                        ))}
                        <text x="6" y="34" fill="#64748b" fontSize="10">-10dB</text>
                        <text x="6" y="69" fill="#64748b" fontSize="10">-20dB</text>
                        <text x="6" y="104" fill="#64748b" fontSize="10">-30dB</text>
                        <text x="6" y="139" fill="#64748b" fontSize="10">-40dB</text>
                        {(() => {
                          const maxKm = Math.max(3, Math.ceil((activeOtdr.estimatedDistanceMeters / 1000) * 1.4));
                          const cutX = 40 + ((activeOtdr.estimatedDistanceMeters / 1000) / maxKm) * 520;
                          const resolved = activeOtdr.status === 'Spliced & Resolved';
                          const tracePath = resolved
                            ? `M 40 35 L ${cutX - 10} 58 L ${cutX} 61 L 560 78`
                            : `M 40 35 L ${cutX - 10} 58 L ${cutX} 42 L ${cutX + 8} 135 L 560 138`;
                          return (
                            <>
                              <path
                                d={tracePath}
                                fill="none"
                                stroke={resolved ? '#10b981' : '#f43f5e'}
                                strokeWidth="2.5"
                              />
                              <line
                                x1={cutX}
                                y1="20"
                                x2={cutX}
                                y2="145"
                                stroke={resolved ? '#10b981' : '#fbbf24'}
                                strokeDasharray="4 4"
                                strokeWidth="1.5"
                              />
                              <circle cx={cutX} cy={resolved ? 61 : 42} r="4.5" fill={resolved ? '#10b981' : '#f43f5e'} />
                              <text x={Math.min(cutX + 8, 440)} y="28" fill="#e2e8f0" fontSize="11">
                                {resolved ? 'Splice OK' : `Cut: ${(activeOtdr.estimatedDistanceMeters / 1000).toFixed(2)} km`}
                              </text>
                              <text x="40" y="160" fill="#64748b" fontSize="10">0.0 km (OLT)</text>
                              <text x="290" y="160" fill="#64748b" fontSize="10">{(maxKm / 2).toFixed(1)} km</text>
                              <text x="530" y="160" fill="#64748b" fontSize="10">{maxKm.toFixed(1)} km</text>
                            </>
                          );
                        })()}
                      </svg>
                    </div>
                    <p className="mt-3 text-xs text-slate-300">
                      <span className="text-slate-400">Nearest TJ-Box:</span> {activeOtdr.nearestTjBox}
                      <span className="mx-2 text-slate-600">·</span>
                      <span className="text-slate-400">Probable Break:</span> {activeOtdr.probableLocation}
                    </p>
                  </div>
                )}

                {/* Fault Queue */}
                <div className="space-y-3">
                  {otdrEvents.map((evt) => (
                    <div
                      key={evt.id}
                      onClick={() => setSelectedOtdrId(evt.id)}
                      className={`cursor-pointer rounded-xl border p-4 transition ${
                        activeOtdr?.id === evt.id
                          ? 'border-cyan-500/60 bg-[#131C2E]'
                          : 'border-slate-800 bg-[#111827] hover:border-slate-700'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-semibold text-white">
                          {evt.oltName} · {evt.ponPort}
                        </div>
                        <span
                          className={`font-mono text-[11px] ${
                            evt.status === 'Spliced & Resolved'
                              ? 'text-emerald-400'
                              : evt.status === 'Dispatched'
                              ? 'text-amber-300'
                              : 'text-rose-400'
                          }`}
                        >
                          {evt.status} · {evt.affectedOnuCount} ONUs LOS
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {evt.nearestTjBox} · {(evt.estimatedDistanceMeters / 1000).toFixed(2)} km · {evt.attenuationDb} dB
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        {evt.status === 'Detected' && (
                          <>
                            <select
                              value={dispatchSelection[evt.id] || fieldEngineers[0] || 'Emergency Splicing Crew #1'}
                              onChange={(e) =>
                                setDispatchSelection((prev) => ({ ...prev, [evt.id]: e.target.value }))
                              }
                              className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
                            >
                              {(fieldEngineers.length ? fieldEngineers : ['Emergency Splicing Crew #1']).map((eng) => (
                                <option key={eng} value={eng}>
                                  {eng}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={busyKey === `otdr-disp-${evt.id}`}
                              onClick={() => void handleDispatchOtdr(evt.id)}
                              className="inline-flex items-center gap-1 rounded bg-cyan-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-cyan-500"
                            >
                              <Wrench className="h-3 w-3" />
                              Dispatch Crew
                            </button>
                          </>
                        )}
                        {evt.assignedEngineer && (
                          <span className="text-xs text-slate-300">Assigned: {evt.assignedEngineer}</span>
                        )}
                        {evt.status !== 'Spliced & Resolved' && (
                          <button
                            type="button"
                            disabled={busyKey === `otdr-res-${evt.id}`}
                            onClick={() => void handleResolveOtdr(evt.id)}
                            className="ml-auto inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-950/40 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-900/50"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Mark Spliced &amp; Resolved
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Run New OTDR Scan Form */}
              <form
                onSubmit={handleRunOtdrScan}
                className="h-fit space-y-3 rounded-xl border border-slate-800 bg-[#111827] p-5 lg:col-span-5"
              >
                <h3 className="text-sm font-semibold text-white">Correlate LOS Cluster &amp; Run OTDR Trace</h3>
                <p className="text-xs text-slate-400">
                  Simulate or log an OLT PON optical break to pinpoint distance from OLT and closest TJ-Box.
                </p>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Target OLT</label>
                  <select
                    value={otdrOltId}
                    onChange={(e) => setOtdrOltId(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                  >
                    {olts.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name} ({o.popName})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">PON Port</label>
                    <input
                      value={otdrPonPort}
                      onChange={(e) => setOtdrPonPort(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Splitter Code</label>
                    <input
                      value={otdrSplitter}
                      onChange={(e) => setOtdrSplitter(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Est. Distance (Meters)</label>
                    <input
                      type="number"
                      min={120}
                      max={24000}
                      value={otdrDistance}
                      onChange={(e) => setOtdrDistance(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Affected ONUs (LOS)</label>
                    <input
                      type="number"
                      min={1}
                      max={128}
                      value={otdrAffectedOnus}
                      onChange={(e) => setOtdrAffectedOnus(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Probable Street / Pole Landmark</label>
                  <input
                    value={otdrLocation}
                    onChange={(e) => setOtdrLocation(e.target.value)}
                    placeholder="e.g. Mirpur-12 Road-5 Electric Pole #18"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busyKey === 'otdr-scan'}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                >
                  <Activity className="h-3.5 w-3.5" />
                  Run OTDR Trace &amp; Pinpoint Break
                </button>
              </form>
            </div>
          )}

          {/* ==================== MODULE 3: BGP RPKI / ROA WATCHDOG ==================== */}
          {activeTab === 'rpki' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#111827] p-5">
                <div>
                  <h2 className="text-sm font-semibold text-white">APNIC RPKI ROA &amp; Prefix Hijack Watchdog</h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Monitors your ASN prefixes for unauthorized origin announcements and enforces ROV Drop mitigation.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyKey === 'rpki-scan'}
                  onClick={() => void handleRpkiScan()}
                  className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Run APNIC RPKI &amp; IRR Scan
                </button>
              </div>

              <form
                onSubmit={handleAddRpki}
                className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-[#111827] p-4 sm:grid-cols-4"
              >
                <input
                  value={rpkiPrefix}
                  onChange={(e) => setRpkiPrefix(e.target.value)}
                  placeholder="Prefix CIDR (e.g. 103.148.216.0/24)"
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
                  required
                />
                <input
                  value={rpkiAsn}
                  onChange={(e) => setRpkiAsn(e.target.value)}
                  placeholder="Origin ASN (AS139842)"
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
                  required
                />
                <input
                  type="number"
                  value={rpkiMaxLen}
                  onChange={(e) => setRpkiMaxLen(e.target.value)}
                  placeholder="MaxLength (24 or 48)"
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
                  required
                />
                <button
                  type="submit"
                  disabled={busyKey === 'rpki-add'}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/40 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Protected Prefix
                </button>
              </form>

              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#111827]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Prefix · Version</th>
                      <th className="px-4 py-3">Origin ASN · MaxLen</th>
                      <th className="px-4 py-3">ROA / IRR Status</th>
                      <th className="px-4 py-3">Hijack Watch</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-slate-200">
                    {rpkiPrefixes.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-900/50">
                        <td className="px-4 py-3 font-mono font-semibold text-white">
                          {rec.prefix} <span className="text-[11px] text-slate-400">· {rec.ipVersion}</span>
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {rec.originAsn} <span className="text-slate-400">/ max /{rec.maxLength}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={
                              rec.roaStatus === 'Valid'
                                ? 'text-emerald-400'
                                : rec.roaStatus === 'Invalid'
                                ? 'text-rose-400'
                                : 'text-amber-300'
                            }
                          >
                            ROA {rec.roaStatus}
                          </span>
                          <span className="mx-1.5 text-slate-600">·</span>
                          <span className="text-slate-400">{rec.irrRegistered ? 'IRR Synced' : 'IRR Missing'}</span>
                        </td>
                        <td className="px-4 py-3">
                          {rec.hijackAlert ? (
                            <span className="inline-flex items-center gap-1 font-medium text-rose-400">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Leak via {rec.rogueAsnDetected}
                            </span>
                          ) : rec.rovMitigated ? (
                            <span className="text-cyan-300">ROV Drop Enforced</span>
                          ) : (
                            <span className="text-emerald-400">Clean</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            {!rec.hijackAlert ? (
                              <button
                                type="button"
                                disabled={busyKey === `rpki-hijack-${rec.id}`}
                                onClick={() => void handleSimulateHijack(rec.id)}
                                className="rounded border border-amber-500/40 px-2.5 py-1 text-[11px] text-amber-200 hover:bg-amber-950/40"
                              >
                                Test Hijack Alert
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busyKey === `rpki-mit-${rec.id}`}
                                onClick={() => void handleMitigateHijack(rec.id)}
                                className="rounded bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500"
                              >
                                Enforce ROV Drop
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== MODULE 4: OLT FIRMWARE ROLLOUT ==================== */}
          {activeTab === 'firmware' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                {firmwareJobs.map((job) => (
                  <div key={job.id} className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-white">
                          {job.oltName} <span className="text-slate-400">· {job.vendor}</span>
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                          {job.currentFirmware} → <span className="text-cyan-300">{job.targetFirmware}</span>
                        </p>
                      </div>
                      <span
                        className={`font-mono text-xs ${
                          job.status === 'Completed'
                            ? 'text-emerald-400'
                            : job.status === 'Rolled Back'
                            ? 'text-rose-400'
                            : job.status === 'Canary Active'
                            ? 'text-amber-300'
                            : 'text-cyan-300'
                        }`}
                      >
                        {job.status} ({job.canaryBatchPct}%)
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full ${
                          job.status === 'Rolled Back'
                            ? 'bg-rose-500'
                            : job.status === 'Completed'
                            ? 'bg-emerald-500'
                            : 'bg-cyan-500'
                        }`}
                        style={{ width: `${job.canaryBatchPct}%` }}
                      />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span>
                        Window: {job.maintenanceWindow} · Backup Verified: {job.backupVerified ? 'Yes' : 'No'}
                      </span>
                      <div className="inline-flex items-center gap-2">
                        {(job.status === 'Scheduled' || job.status === 'Canary Active') && (
                          <button
                            type="button"
                            disabled={busyKey === `fw-advance-${job.id}`}
                            onClick={() => void handleFirmwareAction(job.id, 'advance')}
                            className="rounded bg-cyan-600 px-2.5 py-1 font-medium text-white hover:bg-cyan-500"
                          >
                            {job.status === 'Scheduled' ? 'Start Canary Batch' : 'Promote 100% Complete'}
                          </button>
                        )}
                        {job.status !== 'Rolled Back' && job.status !== 'Completed' && (
                          <button
                            type="button"
                            disabled={busyKey === `fw-rollback-${job.id}`}
                            onClick={() => void handleFirmwareAction(job.id, 'rollback')}
                            className="inline-flex items-center gap-1 rounded border border-rose-500/40 px-2.5 py-1 text-rose-200 hover:bg-rose-950/40"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Rollback
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleScheduleFirmware}
                className="h-fit space-y-3 rounded-xl border border-slate-800 bg-[#111827] p-5 lg:col-span-5"
              >
                <h3 className="text-sm font-semibold text-white">Schedule Safe Off-Peak OLT Firmware Upgrade</h3>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Select OLT</label>
                  <select
                    value={fwOltId}
                    onChange={(e) => setFwOltId(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                  >
                    {olts.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name} ({o.vendor})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Current Version</label>
                    <input
                      value={fwCurrent}
                      onChange={(e) => setFwCurrent(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Target Firmware</label>
                    <input
                      value={fwTarget}
                      onChange={(e) => setFwTarget(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Maintenance Window</label>
                    <input
                      value={fwWindow}
                      onChange={(e) => setFwWindow(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Canary Batch %</label>
                    <input
                      type="number"
                      min={5}
                      max={100}
                      value={fwCanaryPct}
                      onChange={(e) => setFwCanaryPct(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
                      required
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busyKey === 'fw-add'}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  <Cpu className="h-3.5 w-3.5" />
                  Schedule Verified Rollout
                </button>
              </form>
            </div>
          )}

          {/* ==================== MODULE 5: FRANCHISE SETTLEMENT ==================== */}
          {activeTab === 'franchise' && (
            <div className="space-y-5">
              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#111827]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Franchise / District</th>
                      <th className="px-4 py-3 text-right">Split (Partner/ISP)</th>
                      <th className="px-4 py-3 text-right">Monthly Gross · Payout</th>
                      <th className="px-4 py-3 text-right">Credit Used / Limit</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-slate-200">
                    {franchises.map((f) => {
                      const pct = Math.min(100, Math.round((f.usedCreditBdt / Math.max(1, f.creditLimitBdt)) * 100));
                      return (
                        <tr key={f.id} className="hover:bg-slate-900/50">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-white">{f.franchiseName}</div>
                            <div className="text-[11px] text-slate-400">
                              {f.ownerName} · {f.district} · {f.phone}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {f.revenueSharePct}% / {100 - f.revenueSharePct}%
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            ৳{f.monthlyGrossBdt.toLocaleString()}
                            <div className="text-[11px] text-emerald-400">
                              Payout ৳{f.franchisePayoutBdt.toLocaleString()}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            ৳{f.usedCreditBdt.toLocaleString()} / ৳{f.creditLimitBdt.toLocaleString()}
                            <div className="text-[11px] text-slate-400">{pct}% utilized</div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={
                                f.status === 'Auto-Locked'
                                  ? 'text-rose-400'
                                  : f.status === 'Credit Warning'
                                  ? 'text-amber-300'
                                  : 'text-emerald-400'
                              }
                            >
                              {f.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setPrintFranchise(f)}
                                className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-800"
                              >
                                <Printer className="h-3 w-3" />
                                Voucher
                              </button>
                              {canToggleFlags && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busyKey === `fr-settle-${f.id}`}
                                    onClick={() => void handleSettleFranchise(f.id)}
                                    className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-500"
                                  >
                                    Auto-Settle
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyKey === `fr-lock-${f.id}`}
                                    onClick={() => void handleToggleFranchiseLock(f)}
                                    className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-800"
                                  >
                                    {f.status === 'Auto-Locked' ? (
                                      <>
                                        <Unlock className="h-3 w-3 text-emerald-400" />
                                        Unlock
                                      </>
                                    ) : (
                                      <>
                                        <Lock className="h-3 w-3 text-rose-400" />
                                        Lock
                                      </>
                                    )}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {canToggleFlags && (
                <form
                  onSubmit={handleAddFranchise}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-[#111827] p-4 sm:grid-cols-4"
                >
                  <input
                    value={frName}
                    onChange={(e) => setFrName(e.target.value)}
                    placeholder="Franchise / Sub-ISP Name"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                    required
                  />
                  <input
                    value={frOwner}
                    onChange={(e) => setFrOwner(e.target.value)}
                    placeholder="Owner Name"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                    required
                  />
                  <input
                    value={frPhone}
                    onChange={(e) => setFrPhone(e.target.value)}
                    placeholder="Phone (017...)"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                  />
                  <input
                    value={frDistrict}
                    onChange={(e) => setFrDistrict(e.target.value)}
                    placeholder="District"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="number"
                    value={frSplitPct}
                    onChange={(e) => setFrSplitPct(e.target.value)}
                    placeholder="Partner Split %"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
                  />
                  <input
                    type="number"
                    value={frCreditLimit}
                    onChange={(e) => setFrCreditLimit(e.target.value)}
                    placeholder="Credit Limit BDT"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
                  />
                  <input
                    type="number"
                    value={frMonthlyGross}
                    onChange={(e) => setFrMonthlyGross(e.target.value)}
                    placeholder="Est. Monthly Gross BDT"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={busyKey === 'fr-add'}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
                  >
                    <GitBranch className="h-3.5 w-3.5" />
                    Add Franchise Partner
                  </button>
                </form>
              )}
            </div>
          )}

          {/* ==================== MODULE 6: HARDWARE SERIAL & RMA TRACKER ==================== */}
          {activeTab === 'rma' && (
            <div className="space-y-5">
              <form
                onSubmit={handleAddRma}
                className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-[#111827] p-4 sm:grid-cols-4"
              >
                <input
                  value={rmaSerial}
                  onChange={(e) => setRmaSerial(e.target.value)}
                  placeholder="Serial Number (e.g. VSOL2610992A)"
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
                  required
                />
                <input
                  value={rmaMac}
                  onChange={(e) => setRmaMac(e.target.value)}
                  placeholder="MAC Address"
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
                />
                <select
                  value={rmaType}
                  onChange={(e) => setRmaType(e.target.value as HardwareRmaType)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                >
                  <option value="ONU">ONU</option>
                  <option value="MikroTik Router">MikroTik Router</option>
                  <option value="OLT SFP">OLT SFP</option>
                  <option value="Media Converter">Media Converter</option>
                </select>
                <input
                  value={rmaModel}
                  onChange={(e) => setRmaModel(e.target.value)}
                  placeholder="Hardware Model"
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                  required
                />
                <input
                  value={rmaVendor}
                  onChange={(e) => setRmaVendor(e.target.value)}
                  placeholder="Vendor / Distributor"
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />
                <input
                  type="date"
                  value={rmaPurchaseDate}
                  onChange={(e) => setRmaPurchaseDate(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
                />
                <input
                  value={rmaAssignedSub}
                  onChange={(e) => setRmaAssignedSub(e.target.value)}
                  placeholder="Subscriber ID (Optional)"
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={busyKey === 'rma-add'}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  <HardDrive className="h-3.5 w-3.5" />
                  Register Serial Asset
                </button>
              </form>

              <div className="flex items-center justify-between gap-3">
                <input
                  value={rmaSearch}
                  onChange={(e) => setRmaSearch(e.target.value)}
                  placeholder="Search by Serial No, MAC, Model, Vendor or Subscriber ID..."
                  className="w-full max-w-md rounded-lg border border-slate-700 bg-[#111827] px-3 py-2 text-xs text-white"
                />
                <span className="font-mono text-xs text-slate-400">
                  {filteredRma.length} serialized units tracked
                </span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#111827]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Serial · MAC</th>
                      <th className="px-4 py-3">Type · Model · Vendor</th>
                      <th className="px-4 py-3">Warranty Expiry</th>
                      <th className="px-4 py-3">Assigned / RMA Ref</th>
                      <th className="px-4 py-3 text-right">Lifecycle Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-slate-200">
                    {filteredRma.map((asset) => {
                      const expired = new Date(asset.warrantyExpiresAt).getTime() < Date.now();
                      return (
                        <tr key={asset.id} className="hover:bg-slate-900/50">
                          <td className="px-4 py-3 font-mono">
                            <div className="font-semibold text-white">{asset.serialNo}</div>
                            <div className="text-[11px] text-slate-400">{asset.macAddress}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-white">
                              {asset.hardwareType} · {asset.model}
                            </div>
                            <div className="text-[11px] text-slate-400">{asset.vendorName}</div>
                          </td>
                          <td className="px-4 py-3 font-mono">
                            <span className={expired ? 'text-rose-400' : 'text-emerald-400'}>
                              {asset.warrantyExpiresAt}
                            </span>
                            <div className="text-[11px] text-slate-400">{asset.warrantyMonths}m warranty</div>
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-slate-300">
                            {asset.assignedSubscriberId || 'Warehouse Stock'}
                            {asset.rmaTicketNo && (
                              <div className="text-amber-300">{asset.rmaTicketNo}</div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <select
                              value={asset.status}
                              disabled={busyKey === `rma-st-${asset.id}`}
                              onChange={(e) =>
                                void handleUpdateRmaStatus(asset.id, e.target.value as HardwareRmaStatus)
                              }
                              className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                            >
                              <option value="In Warehouse">In Warehouse</option>
                              <option value="Deployed">Deployed</option>
                              <option value="RMA Sent to Vendor">RMA Sent to Vendor</option>
                              <option value="Replaced">Replaced</option>
                              <option value="Scrapped">Scrapped</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== MODULE 7 (TENANT SIDE): VENDOR B2B ESCALATION ==================== */}
          {activeTab === 'b2b' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                {b2bTickets.map((t) => (
                  <div key={t.id} className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">{t.subject}</span>
                      <span
                        className={`font-mono text-[11px] ${
                          t.status === 'Resolved'
                            ? 'text-emerald-400'
                            : t.status === 'In Progress'
                            ? 'text-cyan-300'
                            : 'text-amber-300'
                        }`}
                      >
                        {t.status} · {t.priority}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {t.category} · Submitted by {t.submittedBy}
                    </p>
                    <p className="mt-2 text-xs text-slate-300">{t.description}</p>
                    {t.vendorReply && (
                      <div className="mt-3 rounded-lg border border-cyan-500/30 bg-cyan-950/20 p-3 text-xs text-cyan-100">
                        <span className="font-semibold text-cyan-300">Master Owner Reply: </span>
                        {t.vendorReply}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleSubmitB2bTicket}
                className="h-fit space-y-3 rounded-xl border border-slate-800 bg-[#111827] p-5 lg:col-span-5"
              >
                <div className="flex items-center gap-2">
                  <Headphones className="h-4 w-4 text-cyan-400" />
                  <h3 className="text-sm font-semibold text-white">Escalate to Software Vendor (Master Owner)</h3>
                </div>
                <p className="text-xs text-slate-400">
                  Request ONU license capacity bursts, MikroTik/OLT sync assistance, custom SSL domains, or SaaS billing support.
                </p>
                {!canToggleFlags ? (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-3 text-xs text-amber-200">
                    <AlertTriangle className="mb-1 h-4 w-4" />
                    Only Head of Operations or System Engineer can submit B2B vendor escalation tickets.
                  </div>
                ) : (
                  <>
                    <input
                      value={b2bSubject}
                      onChange={(e) => setB2bSubject(e.target.value)}
                      placeholder="Ticket Subject"
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                      required
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <select
                        value={b2bCategory}
                        onChange={(e) => setB2bCategory(e.target.value as TenantB2bTicketCategory)}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                      >
                        <option value="License / Upgrade">License / Upgrade</option>
                        <option value="MikroTik / OLT Sync">MikroTik / OLT Sync</option>
                        <option value="Custom Domain / SSL">Custom Domain / SSL</option>
                        <option value="Billing / Invoice">Billing / Invoice</option>
                      </select>
                      <select
                        value={b2bPriority}
                        onChange={(e) => setB2bPriority(e.target.value as 'Normal' | 'High' | 'Urgent')}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                      >
                        <option value="Normal">Normal</option>
                        <option value="High">High</option>
                        <option value="Urgent">Urgent</option>
                      </select>
                    </div>
                    <textarea
                      rows={4}
                      value={b2bDesc}
                      onChange={(e) => setB2bDesc(e.target.value)}
                      placeholder="Describe your request for the Master Owner support team..."
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                      required
                    />
                    <button
                      type="submit"
                      disabled={busyKey === 'b2b-add'}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send B2B Ticket to Master Owner
                    </button>
                  </>
                )}
              </form>
            </div>
          )}
        </>
      )}

      {/* Printable BTRC Official Report Modal */}
      {printBtrcReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 text-slate-900">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Bangladesh Telecommunication Regulatory Commission (BTRC) — Monthly ISP Return
                </p>
                <h2 className="mt-1 text-lg font-bold">{ispProfile?.companyName || 'Alo Communications Limited'}</h2>
                <p className="font-mono text-xs text-slate-600">
                  Ref: {printBtrcReport.referenceNo} · Month: {printBtrcReport.reportingMonth}
                </p>
              </div>
              <div className="flex gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPrintBtrcReport(null)}
                  className="rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-700"
                >
                  Close
                </button>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
              <div className="rounded border border-slate-200 p-3">
                <div className="text-slate-500">Total Active Subscribers</div>
                <div className="mt-1 font-mono text-lg font-bold">{printBtrcReport.totalActiveSubscribers}</div>
              </div>
              <div className="rounded border border-slate-200 p-3">
                <div className="text-slate-500">IIG Upstream</div>
                <div className="mt-1 font-mono text-lg font-bold">{printBtrcReport.totalIigGbps} Gbps</div>
              </div>
              <div className="rounded border border-slate-200 p-3">
                <div className="text-slate-500">BDIX Peering</div>
                <div className="mt-1 font-mono text-lg font-bold">{printBtrcReport.totalBdixGbps} Gbps</div>
              </div>
            </div>
            <h3 className="mt-5 text-xs font-bold uppercase tracking-wider text-slate-600">District Breakdown</h3>
            <table className="mt-2 w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-300 text-left">
                  <th className="py-1.5">District</th>
                  <th className="py-1.5 text-right">POPs</th>
                  <th className="py-1.5 text-right">Active Users</th>
                  <th className="py-1.5 text-right">Monthly Revenue (BDT)</th>
                </tr>
              </thead>
              <tbody>
                {printBtrcReport.districtBreakdown.map((d) => (
                  <tr key={d.district} className="border-b border-slate-200">
                    <td className="py-1.5">{d.district}</td>
                    <td className="py-1.5 text-right font-mono">{d.popCount}</td>
                    <td className="py-1.5 text-right font-mono">{d.activeUsers}</td>
                    <td className="py-1.5 text-right font-mono">৳{d.monthlyRevenueBdt.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Printable Franchise Settlement Voucher Modal */}
      {printFranchise && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-xl rounded-xl bg-white p-6 text-slate-900">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Franchise / Sub-ISP Monthly Revenue-Share Settlement Voucher
                </p>
                <h2 className="mt-1 text-lg font-bold">{printFranchise.franchiseName}</h2>
                <p className="text-xs text-slate-600">
                  Owner: {printFranchise.ownerName} · {printFranchise.district} · Settled: {printFranchise.lastSettledMonth}
                </p>
              </div>
              <div className="flex gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPrintFranchise(null)}
                  className="rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-700"
                >
                  Close
                </button>
              </div>
            </div>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between border-b border-slate-100 py-2">
                <span>Monthly Gross Collections</span>
                <span className="font-mono font-semibold">৳{printFranchise.monthlyGrossBdt.toLocaleString()}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-2">
                <span>Franchise Share ({printFranchise.revenueSharePct}%)</span>
                <span className="font-mono font-bold text-emerald-700">
                  ৳{printFranchise.franchisePayoutBdt.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-2">
                <span>National ISP Core Net Share ({100 - printFranchise.revenueSharePct}%)</span>
                <span className="font-mono font-semibold">৳{printFranchise.ispNetShareBdt.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2">
                <span>Credit Limit Status</span>
                <span className="font-mono">
                  ৳{printFranchise.usedCreditBdt.toLocaleString()} / ৳{printFranchise.creditLimitBdt.toLocaleString()} ({printFranchise.status})
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
