import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  Activity,
  Calendar,
  Check,
  Cloud,
  Edit3,
  FileText,
  Globe,
  Inbox,
  Layers,
  Lock,
  Mail,
  Network,
  Plus,
  RefreshCw,
  Save,
  Search,
  Server,
  ShieldCheck,
  Sliders,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { iigCmsApi } from '../api/client';
import { auth, signInWithGoogleCloud, signOutFromGoogleCloud } from '../firebase';
import type {
  IigB2bQuoteInquiry,
  IigCmsConnectorConfig,
  IigMaintenanceRfoEvent,
  IigPopLatencyItem,
  IigPopRouteCategory,
  IigQuickStatConfig,
  IigQuoteStatus,
  IigSectionConfig,
  IigServiceAccentColor,
  IigServiceIconKey,
  IigServicePackageItem,
  PortalRole,
} from '../types';
import {
  listCloudSuiteRecords,
  upsertCloudIigPopLatency,
  upsertCloudIigQuoteRequest,
  upsertCloudIigSectionConfig,
  upsertCloudIigService,
} from '../utils/firestoreCloudStore';
import {
  IIG_INFRA_CATEGORIES,
  loadIigInfraDevices,
  resetIigInfraDevices,
  saveIigInfraDevices,
  type IigInfraCategoryId,
  type IigInfraDeviceNode,
  type IigInfraNodeStatus,
} from '../utils/iigInfrastructureCatalog';
import { IigEngineerDeviceInventory } from './IigEngineerDeviceInventory';
import { IigIpamManagement } from './IigIpamManagement';
import { IigLoaBgpModal } from './IigLoaBgpModal';

type ManagerTab =
  | 'section-config'
  | 'quotes'
  | 'services'
  | 'pops'
  | 'hardware'
  | 'ipam'
  | 'connectors';
type QuoteFilterStatus = 'All' | IigQuoteStatus;

interface IigCmsManagerPanelProps {
  token: string | null;
  role: PortalRole;
  portalId?: string;
  portalLabel?: string;
  engineerName?: string;
  defaultTab?: ManagerTab;
  canManageDelete?: boolean;
  onNotify?: (message: string, tone?: 'success' | 'error') => void;
  onOpenAuth?: () => void;
}

const QUOTE_STATUS_LIST: IigQuoteStatus[] = [
  'New',
  'In Review',
  'LOA Issued',
  'Quoted',
  'Provisioned',
  'Archived',
];

const ICON_MAP: Record<IigServiceIconKey, React.ComponentType<{ className?: string }>> = {
  network: Network,
  globe: Globe,
  zap: Zap,
  shield: ShieldCheck,
};

const STATUS_BADGE_CLASS: Record<IigQuoteStatus, string> = {
  New: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  'In Review': 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
  'LOA Issued': 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300',
  Quoted: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  Provisioned: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
  Archived: 'border-slate-700 bg-slate-800/70 text-slate-400',
};

export const IigCmsManagerPanel: React.FC<IigCmsManagerPanelProps> = ({
  token,
  role,
  portalId,
  portalLabel,
  engineerName,
  defaultTab,
  canManageDelete,
  onNotify,
  onOpenAuth,
}) => {
  const [activeTab, setActiveTab] = useState<ManagerTab>(defaultTab || 'quotes');
  const [loading, setLoading] = useState(false);
  const [services, setServices] = useState<IigServicePackageItem[]>([]);
  const [pops, setPops] = useState<IigPopLatencyItem[]>([]);
  const [quotes, setQuotes] = useState<IigB2bQuoteInquiry[]>([]);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string>('');

  // Section Controls & Hero Copy State
  const [sectionConfig, setSectionConfig] = useState<IigSectionConfig>({
    id: 'primary-iig-section',
    isSectionVisible: true,
    showIigPortalButton: true,
    showRedundancyDiagram: true,
    showQuoteForm: true,
    showLookingGlass: true,
    showPeeringPolicy: true,
    showBackboneMap: true,
    showColocationDarkFiber: true,
    showComplianceSla: true,
    showCoverageFinder: true,
    showMaintenanceRfo: true,
    showMrcCalculator: true,
    eyebrow: 'Carrier Backbone · Subsea & Terrestrial ITC Infrastructure',
    headline: 'International Internet Gateway (IIG)',
    subtitle:
      'High-capacity wholesale IP Transit powered by redundant submarine cables (SMW-4, SMW-5) and terrestrial ITC routes with 99.99% SLA.',
    quickStats: [
      { label: 'Availability Guarantee', value: '99.99% Uptime', detail: 'Redundant SMW-4, SMW-5 & ITC paths' },
      { label: 'Transit Architecture', value: 'Tier-1 Global Upstreams', detail: 'Arelion · NTT · TATA · Hurricane Electric' },
      { label: 'Engineering Operations', value: '24/7 NOC Support', detail: 'Proactive BGP & optical telemetry desk' },
      { label: 'Protocol Readiness', value: 'Dual-Stack IPv4/IPv6', detail: 'RPKI strict ROA & full global tables' },
    ],
    updatedAt: '',
    updatedBy: 'SYSTEM',
  });
  const [savingSectionConfig, setSavingSectionConfig] = useState(false);

  // Connectors & Maintenance/RFO State
  const [connectors, setConnectors] = useState<IigCmsConnectorConfig>({
    lookingGlassMode: 'simulated',
    lookingGlassProxyUrl: '',
    peeringDbLiveEnabled: true,
    autoEmailEnabled: true,
    nocNotifyEmail: 'noc-wholesale@fibercore-iig.net',
    updatedAt: '',
    updatedBy: 'SYSTEM',
  });
  const [savingConnectors, setSavingConnectors] = useState(false);
  const [maintenanceEvents, setMaintenanceEvents] = useState<IigMaintenanceRfoEvent[]>([]);
  const [maintForm, setMaintForm] = useState({
    kind: 'Planned Maintenance' as 'Planned Maintenance' | 'Incident RFO',
    title: '',
    affectedPath: 'Kuakata CLS (SMW-5) -> Singapore Equinix SG1',
    windowStart: '',
    windowEnd: '',
    impactSummary: '',
    rootCause: '',
  });
  const [savingMaint, setSavingMaint] = useState(false);
  const [sendingLoaId, setSendingLoaId] = useState<string | null>(null);
  const [loaModalQuote, setLoaModalQuote] = useState<IigB2bQuoteInquiry | null>(null);

  // Cloud Firestore Sync State
  const [cloudUser, setCloudUser] = useState<FirebaseUser | null>(auth.currentUser);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudCounts, setCloudCounts] = useState<{
    services: number;
    pops: number;
    quotes: number;
  } | null>(null);

  // Quotes Filter & Review Drawer State
  const [quoteStatusFilter, setQuoteStatusFilter] = useState<QuoteFilterStatus>('All');
  const [quoteSearch, setQuoteSearch] = useState('');
  const [reviewingQuote, setReviewingQuote] = useState<IigB2bQuoteInquiry | null>(null);
  const [reviewStatus, setReviewStatus] = useState<IigQuoteStatus>('In Review');
  const [reviewNotes, setReviewNotes] = useState('');
  const [savingQuote, setSavingQuote] = useState(false);

  // Service Form Modal State
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [svcTitle, setSvcTitle] = useState('');
  const [svcSubtitle, setSvcSubtitle] = useState('');
  const [svcTierLabel, setSvcTierLabel] = useState('Tier-1 Full BGP');
  const [svcSlaCommitment, setSvcSlaCommitment] = useState('99.99% SLA');
  const [svcIconKey, setSvcIconKey] = useState<IigServiceIconKey>('network');
  const [svcAccent, setSvcAccent] = useState<IigServiceAccentColor>('amber');
  const [svcSpecsText, setSvcSpecsText] = useState('');
  const [svcSortOrder, setSvcSortOrder] = useState(1);
  const [svcActive, setSvcActive] = useState(true);
  const [savingService, setSavingService] = useState(false);

  // PoP Form Modal State
  const [popModalOpen, setPopModalOpen] = useState(false);
  const [editingPopId, setEditingPopId] = useState<string | null>(null);
  const [popName, setPopName] = useState('');
  const [popFacility, setPopFacility] = useState('');
  const [popRouteType, setPopRouteType] = useState('');
  const [popCategory, setPopCategory] = useState<IigPopRouteCategory>('Submarine');
  const [popBackupPath, setPopBackupPath] = useState('');
  const [popLatencyMs, setPopLatencyMs] = useState(35);
  const [popJitter, setPopJitter] = useState('< 0.5ms');
  const [popSlaTarget, setPopSlaTarget] = useState('99.99%');
  const [popSortOrder, setPopSortOrder] = useState(1);
  const [popActive, setPopActive] = useState(true);
  const [savingPop, setSavingPop] = useState(false);

  // Inline latency quick edit map
  const [latencyDrafts, setLatencyDrafts] = useState<Record<string, number>>({});

  // Local Carrier Hardware Stack Catalog State (Zero-polling / LocalStorage)
  const [infraDevices, setInfraDevices] = useState<IigInfraDeviceNode[]>(() =>
    loadIigInfraDevices()
  );
  const [infraFilterCat, setInfraFilterCat] = useState<'all' | IigInfraCategoryId>('all');
  const [infraModalOpen, setInfraModalOpen] = useState(false);
  const [editingInfraId, setEditingInfraId] = useState<string | null>(null);
  const [infraCategory, setInfraCategory] = useState<IigInfraCategoryId>('optical-nttn');
  const [infraName, setInfraName] = useState('');
  const [infraVendorModel, setInfraVendorModel] = useState('');
  const [infraCapacity, setInfraCapacity] = useState('');
  const [infraRole, setInfraRole] = useState('');
  const [infraStatus, setInfraStatus] = useState<IigInfraNodeStatus>('Operational');
  const [infraLocation, setInfraLocation] = useState('');

  const canDelete = canManageDelete ?? (role === 'system' || role === 'admin');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
    });
    return unsub;
  }, []);

  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  const loadWorkspace = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await iigCmsApi.getAdminWorkspace(token);
      if (data.sectionConfig) {
        setSectionConfig({
          ...data.sectionConfig,
          showLookingGlass: data.sectionConfig.showLookingGlass !== false,
          showPeeringPolicy: data.sectionConfig.showPeeringPolicy !== false,
          showBackboneMap: data.sectionConfig.showBackboneMap !== false,
          showColocationDarkFiber: data.sectionConfig.showColocationDarkFiber !== false,
          showComplianceSla: data.sectionConfig.showComplianceSla !== false,
          showCoverageFinder: data.sectionConfig.showCoverageFinder !== false,
          showMaintenanceRfo: data.sectionConfig.showMaintenanceRfo !== false,
          showMrcCalculator: data.sectionConfig.showMrcCalculator !== false,
        });
      }
      if (data.connectors) setConnectors(data.connectors);
      if (data.maintenanceEvents) setMaintenanceEvents(data.maintenanceEvents);
      setServices(data.services);
      setPops(data.pops);
      setQuotes(data.quotes);
      setLastUpdatedAt(data.updatedAt);
      const nextDrafts: Record<string, number> = {};
      data.pops.forEach((p) => {
        nextDrafts[p.id] = p.avgLatencyMs;
      });
      setLatencyDrafts(nextDrafts);
    } catch (err) {
      onNotifyRef.current?.(
        err instanceof Error ? err.message : 'Failed to load IIG CMS workspace.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const metrics = useMemo(() => {
    const activeServices = services.filter((s) => s.isActive).length;
    const activePops = pops.filter((p) => p.isActive);
    const minLatency =
      activePops.length > 0 ? Math.min(...activePops.map((p) => p.avgLatencyMs)) : 0;
    const openQuotes = quotes.filter((q) => q.status === 'New' || q.status === 'In Review').length;
    const requestedGbps = quotes
      .filter((q) => q.status !== 'Archived')
      .reduce((acc, q) => acc + Number(q.requiredCapacityGbps || 0), 0);
    return {
      activeServices,
      activePopsCount: activePops.length,
      minLatency,
      openQuotes,
      requestedGbps,
    };
  }, [services, pops, quotes]);

  const filteredQuotes = useMemo(() => {
    const q = quoteSearch.trim().toLowerCase();
    return quotes.filter((item) => {
      if (quoteStatusFilter !== 'All' && item.status !== quoteStatusFilter) return false;
      if (!q) return true;
      return (
        item.companyName.toLowerCase().includes(q) ||
        item.contactName.toLowerCase().includes(q) ||
        item.businessEmail.toLowerCase().includes(q) ||
        item.referenceId.toLowerCase().includes(q) ||
        (item.asnNumber || '').toLowerCase().includes(q) ||
        item.preferredPop.toLowerCase().includes(q)
      );
    });
  }, [quotes, quoteStatusFilter, quoteSearch]);

  const handleSyncToFirestore = async () => {
    if (!cloudUser) return;
    setCloudSyncing(true);
    try {
      await Promise.all([
        upsertCloudIigSectionConfig(sectionConfig),
        ...services.slice(0, 25).map((s) => upsertCloudIigService(s)),
        ...pops.slice(0, 25).map((p) => upsertCloudIigPopLatency(p)),
        ...quotes.slice(0, 25).map((qt) => upsertCloudIigQuoteRequest(qt)),
      ]);
      const [svcDocs, popDocs, qtDocs] = await Promise.all([
        listCloudSuiteRecords('iigServices'),
        listCloudSuiteRecords('iigPopLatencies'),
        listCloudSuiteRecords('iigQuoteRequests'),
      ]);
      setCloudCounts({
        services: svcDocs.length,
        pops: popDocs.length,
        quotes: qtDocs.length,
      });
      onNotify?.(
        `Synced IIG section config, ${svcDocs.length} services, ${popDocs.length} PoP rows, and ${qtDocs.length} quotes to Cloud Firestore.`,
        'success'
      );
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'Firestore sync failed.',
        'error'
      );
    } finally {
      setCloudSyncing(false);
    }
  };

  // --- Section Config & Visibility Handlers ---
  const handleToggleSectionFlag = async (
    field:
      | 'isSectionVisible'
      | 'showIigPortalButton'
      | 'showRedundancyDiagram'
      | 'showQuoteForm'
      | 'showLookingGlass'
      | 'showPeeringPolicy'
      | 'showBackboneMap'
      | 'showColocationDarkFiber'
      | 'showComplianceSla'
      | 'showCoverageFinder'
      | 'showMaintenanceRfo'
      | 'showMrcCalculator'
  ) => {
    if (!token) return;
    const nextValue = sectionConfig[field] === false ? true : !sectionConfig[field];
    setSectionConfig((prev) => ({ ...prev, [field]: nextValue }));
    try {
      const res = await iigCmsApi.updateSectionConfig(token, { [field]: nextValue });
      setSectionConfig(res.sectionConfig);
      if (cloudUser) {
        await upsertCloudIigSectionConfig(res.sectionConfig);
      }
      onNotify?.(res.message, 'success');
    } catch (err) {
      setSectionConfig((prev) => ({ ...prev, [field]: !nextValue }));
      onNotify?.(err instanceof Error ? err.message : 'Failed to update visibility toggle.', 'error');
    }
  };

  const handleUpdateQuickStatField = (
    idx: number,
    key: keyof IigQuickStatConfig,
    value: string
  ) => {
    setSectionConfig((prev) => ({
      ...prev,
      quickStats: prev.quickStats.map((stat, i) =>
        i === idx ? { ...stat, [key]: value } : stat
      ),
    }));
  };

  const handleSaveSectionConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!sectionConfig.headline.trim() || !sectionConfig.subtitle.trim()) {
      onNotify?.('Hero headline and subtitle are required.', 'error');
      return;
    }
    setSavingSectionConfig(true);
    try {
      const res = await iigCmsApi.updateSectionConfig(token, {
        isSectionVisible: sectionConfig.isSectionVisible,
        showIigPortalButton: sectionConfig.showIigPortalButton,
        showRedundancyDiagram: sectionConfig.showRedundancyDiagram,
        showQuoteForm: sectionConfig.showQuoteForm,
        showLookingGlass: sectionConfig.showLookingGlass !== false,
        showPeeringPolicy: sectionConfig.showPeeringPolicy !== false,
        showBackboneMap: sectionConfig.showBackboneMap !== false,
        showColocationDarkFiber: sectionConfig.showColocationDarkFiber !== false,
        showComplianceSla: sectionConfig.showComplianceSla !== false,
        showCoverageFinder: sectionConfig.showCoverageFinder !== false,
        showMaintenanceRfo: sectionConfig.showMaintenanceRfo !== false,
        showMrcCalculator: sectionConfig.showMrcCalculator !== false,
        eyebrow: sectionConfig.eyebrow.trim(),
        headline: sectionConfig.headline.trim(),
        subtitle: sectionConfig.subtitle.trim(),
        quickStats: sectionConfig.quickStats,
      });
      setSectionConfig(res.sectionConfig);
      setLastUpdatedAt(res.sectionConfig.updatedAt);
      if (cloudUser) {
        await upsertCloudIigSectionConfig(res.sectionConfig);
      }
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to save IIG section settings.', 'error');
    } finally {
      setSavingSectionConfig(false);
    }
  };

  const handleSendLoaEmail = async (quote: IigB2bQuoteInquiry) => {
    if (!token) return;
    setSendingLoaId(quote.id);
    try {
      const res = await iigCmsApi.sendQuoteLoa(token, quote.id);
      setQuotes(res.quotes);
      if (cloudUser) {
        await upsertCloudIigQuoteRequest(res.quote);
      }
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to send LOA email.', 'error');
    } finally {
      setSendingLoaId(null);
    }
  };

  const handleSaveConnectors = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingConnectors(true);
    try {
      const res = await iigCmsApi.updateConnectors(token, {
        lookingGlassMode: connectors.lookingGlassMode,
        lookingGlassProxyUrl: connectors.lookingGlassProxyUrl.trim(),
        peeringDbLiveEnabled: connectors.peeringDbLiveEnabled,
        autoEmailEnabled: connectors.autoEmailEnabled,
        nocNotifyEmail: connectors.nocNotifyEmail.trim(),
      });
      setConnectors(res.connectors);
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update connectors.', 'error');
    } finally {
      setSavingConnectors(false);
    }
  };

  const handleCreateMaintEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingMaint(true);
    try {
      const res = await iigCmsApi.createMaintenanceEvent(token, {
        kind: maintForm.kind,
        title: maintForm.title.trim(),
        affectedPath: maintForm.affectedPath.trim(),
        windowStart: maintForm.windowStart.trim() || new Date().toISOString(),
        windowEnd: maintForm.windowEnd.trim() || new Date(Date.now() + 3600000).toISOString(),
        impactSummary: maintForm.impactSummary.trim(),
        rootCause: maintForm.rootCause.trim() || undefined,
      });
      setMaintenanceEvents(res.maintenanceEvents);
      setMaintForm({
        kind: 'Planned Maintenance',
        title: '',
        affectedPath: 'Kuakata CLS (SMW-5) -> Singapore Equinix SG1',
        windowStart: '',
        windowEnd: '',
        impactSummary: '',
        rootCause: '',
      });
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to create event.', 'error');
    } finally {
      setSavingMaint(false);
    }
  };

  // --- Quote Review Handlers ---
  const openReviewQuote = (quote: IigB2bQuoteInquiry) => {
    setReviewingQuote(quote);
    setReviewStatus(quote.status);
    setReviewNotes(quote.adminNotes || '');
  };

  const handleSaveQuoteReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !reviewingQuote) return;
    setSavingQuote(true);
    try {
      const res = await iigCmsApi.updateQuote(token, reviewingQuote.id, {
        status: reviewStatus,
        adminNotes: reviewNotes,
      });
      setQuotes(res.quotes);
      if (cloudUser) {
        await upsertCloudIigQuoteRequest(res.quote);
      }
      setReviewingQuote(null);
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update quote.', 'error');
    } finally {
      setSavingQuote(false);
    }
  };

  const handleDeleteQuote = async (id: string) => {
    if (!token || !canDelete) return;
    try {
      const res = await iigCmsApi.deleteQuote(token, id);
      setQuotes(res.quotes);
      if (reviewingQuote?.id === id) setReviewingQuote(null);
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to delete quote.', 'error');
    }
  };

  // --- Service Package Handlers ---
  const openCreateService = () => {
    setEditingServiceId(null);
    setSvcTitle('');
    setSvcSubtitle('');
    setSvcTierLabel('Wholesale Carrier');
    setSvcSlaCommitment('99.99% SLA');
    setSvcIconKey('network');
    setSvcAccent('amber');
    setSvcSpecsText('Full dual-stack BGP routing\nAutomatic submarine + ITC failover');
    setSvcSortOrder(services.length + 1);
    setSvcActive(true);
    setServiceModalOpen(true);
  };

  const openEditService = (svc: IigServicePackageItem) => {
    setEditingServiceId(svc.id);
    setSvcTitle(svc.title);
    setSvcSubtitle(svc.subtitle);
    setSvcTierLabel(svc.tierLabel);
    setSvcSlaCommitment(svc.slaCommitment);
    setSvcIconKey(svc.iconKey);
    setSvcAccent(svc.accentColor);
    setSvcSpecsText(svc.specs.join('\n'));
    setSvcSortOrder(svc.sortOrder);
    setSvcActive(svc.isActive);
    setServiceModalOpen(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const specs = svcSpecsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    if (!svcTitle.trim() || !svcSubtitle.trim() || specs.length === 0) {
      onNotify?.('Title, subtitle, and at least one bullet spec are required.', 'error');
      return;
    }

    setSavingService(true);
    try {
      const payload = {
        title: svcTitle.trim(),
        subtitle: svcSubtitle.trim(),
        tierLabel: svcTierLabel.trim(),
        slaCommitment: svcSlaCommitment.trim(),
        iconKey: svcIconKey,
        accentColor: svcAccent,
        specs,
        sortOrder: Number(svcSortOrder) || 1,
        isActive: svcActive,
      };
      const res = editingServiceId
        ? await iigCmsApi.updateService(token, editingServiceId, payload)
        : await iigCmsApi.createService(token, payload);
      setServices(res.services);
      if (cloudUser) {
        await upsertCloudIigService(res.service);
      }
      setServiceModalOpen(false);
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to save IIG service.', 'error');
    } finally {
      setSavingService(false);
    }
  };

  const handleToggleServiceActive = async (svc: IigServicePackageItem) => {
    if (!token) return;
    try {
      const res = await iigCmsApi.updateService(token, svc.id, { isActive: !svc.isActive });
      setServices(res.services);
      if (cloudUser) {
        await upsertCloudIigService(res.service);
      }
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update service.', 'error');
    }
  };

  const handleDeleteService = async (id: string) => {
    if (!token || !canDelete) return;
    try {
      const res = await iigCmsApi.deleteService(token, id);
      setServices(res.services);
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to delete service.', 'error');
    }
  };

  // --- PoP Latency Handlers ---
  const openCreatePop = () => {
    setEditingPopId(null);
    setPopName('');
    setPopFacility('');
    setPopRouteType('Submarine (SMW-5 / Express)');
    setPopCategory('Submarine');
    setPopBackupPath('Terrestrial ITC Protection');
    setPopLatencyMs(42);
    setPopJitter('< 0.6ms');
    setPopSlaTarget('99.99%');
    setPopSortOrder(pops.length + 1);
    setPopActive(true);
    setPopModalOpen(true);
  };

  const openEditPop = (pop: IigPopLatencyItem) => {
    setEditingPopId(pop.id);
    setPopName(pop.popName);
    setPopFacility(pop.facility);
    setPopRouteType(pop.routeType);
    setPopCategory(pop.routeCategory);
    setPopBackupPath(pop.backupPath);
    setPopLatencyMs(pop.avgLatencyMs);
    setPopJitter(pop.jitter);
    setPopSlaTarget(pop.slaTarget);
    setPopSortOrder(pop.sortOrder);
    setPopActive(pop.isActive);
    setPopModalOpen(true);
  };

  const handleSavePop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!popName.trim() || !popFacility.trim() || !popRouteType.trim()) {
      onNotify?.('PoP name, facility, and route type are required.', 'error');
      return;
    }

    setSavingPop(true);
    try {
      const payload = {
        popName: popName.trim(),
        facility: popFacility.trim(),
        routeType: popRouteType.trim(),
        routeCategory: popCategory,
        backupPath: popBackupPath.trim(),
        avgLatencyMs: Number(popLatencyMs) || 35,
        jitter: popJitter.trim(),
        slaTarget: popSlaTarget.trim(),
        sortOrder: Number(popSortOrder) || 1,
        isActive: popActive,
      };
      const res = editingPopId
        ? await iigCmsApi.updatePop(token, editingPopId, payload)
        : await iigCmsApi.createPop(token, payload);
      setPops(res.pops);
      setLatencyDrafts((prev) => ({ ...prev, [res.pop.id]: res.pop.avgLatencyMs }));
      if (cloudUser) {
        await upsertCloudIigPopLatency(res.pop);
      }
      setPopModalOpen(false);
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to save PoP latency.', 'error');
    } finally {
      setSavingPop(false);
    }
  };

  const handleQuickLatencySave = async (pop: IigPopLatencyItem) => {
    if (!token) return;
    const nextMs = Number(latencyDrafts[pop.id]);
    if (!Number.isFinite(nextMs) || nextMs < 1 || nextMs > 1000) {
      onNotify?.('Latency must be between 1 and 1000 ms.', 'error');
      return;
    }
    try {
      const res = await iigCmsApi.updatePop(token, pop.id, { avgLatencyMs: nextMs });
      setPops(res.pops);
      if (cloudUser) {
        await upsertCloudIigPopLatency(res.pop);
      }
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update latency.', 'error');
    }
  };

  const handleDeletePop = async (id: string) => {
    if (!token || !canDelete) return;
    try {
      const res = await iigCmsApi.deletePop(token, id);
      setPops(res.pops);
      onNotify?.(res.message, 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to delete PoP.', 'error');
    }
  };

  // --- Local Carrier Hardware Stack Handlers (Static / Local Modal, Zero Rate-Limit Impact) ---
  const openCreateInfraDevice = () => {
    setEditingInfraId(null);
    setInfraCategory('optical-nttn');
    setInfraName('');
    setInfraVendorModel('');
    setInfraCapacity('');
    setInfraRole('');
    setInfraStatus('Operational');
    setInfraLocation('');
    setInfraModalOpen(true);
  };

  const openEditInfraDevice = (node: IigInfraDeviceNode) => {
    setEditingInfraId(node.id);
    setInfraCategory(node.category);
    setInfraName(node.name);
    setInfraVendorModel(node.vendorModel);
    setInfraCapacity(node.capacity);
    setInfraRole(node.role);
    setInfraStatus(node.status);
    setInfraLocation(node.location || '');
    setInfraModalOpen(true);
  };

  const handleSaveInfraDevice = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !infraName.trim() ||
      !infraVendorModel.trim() ||
      !infraCapacity.trim() ||
      !infraRole.trim()
    ) {
      onNotify?.('Device name, vendor/model, capacity, and role are required.', 'error');
      return;
    }
    const nextNode: IigInfraDeviceNode = {
      id: editingInfraId || `infra-${Date.now()}`,
      category: infraCategory,
      name: infraName.trim(),
      vendorModel: infraVendorModel.trim(),
      capacity: infraCapacity.trim(),
      role: infraRole.trim(),
      status: infraStatus,
      location: infraLocation.trim() || undefined,
    };
    const nextList = editingInfraId
      ? infraDevices.map((d) => (d.id === editingInfraId ? nextNode : d))
      : [...infraDevices, nextNode];
    const saved = saveIigInfraDevices(nextList);
    setInfraDevices(saved);
    setInfraModalOpen(false);
    onNotify?.(
      editingInfraId
        ? `Updated hardware node "${nextNode.name}" in IIG catalog.`
        : `Added hardware node "${nextNode.name}" to IIG catalog.`,
      'success'
    );
  };

  const handleDeleteInfraDevice = (id: string) => {
    if (!canDelete) return;
    const nextList = infraDevices.filter((d) => d.id !== id);
    const saved = saveIigInfraDevices(nextList);
    setInfraDevices(saved);
    onNotify?.('Removed hardware node from IIG infrastructure catalog.', 'success');
  };

  const handleResetInfraDefaults = () => {
    const defaults = resetIigInfraDevices();
    setInfraDevices(defaults);
    onNotify?.('Restored default carrier-grade IIG & NTTN hardware nodes.', 'success');
  };

  if (!token) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/10">
          <Lock className="h-6 w-6 text-amber-300" />
        </div>
        <h3 className="text-lg font-bold text-white">
          Admin Sign-In Required for IIG Schema Management
        </h3>
        <p className="mx-auto max-w-md text-xs text-slate-400">
          Authenticate with a System, Admin, or NOC account to edit live IIG wholesale packages, update Global PoP latency metrics, and review incoming ISP quote inquiries.
        </p>
        {onOpenAuth && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
          >
            Sign In to Admin Session
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Firestore Cloud Schema Bar */}
      <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-amber-300">
              Structured IIG CMS · Website &amp; Firestore Synced Schema
            </p>
            <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              IIG Services, PoP Latency &amp; B2B Quote Manager
            </h2>
            <p className="text-xs text-slate-400">
              Changes made to IIG packages and PoP latency rows update the public website&apos;s IIG Gateway showcase immediately. Last schema sync:{' '}
              <span className="font-mono text-slate-300">
                {lastUpdatedAt ? new Date(lastUpdatedAt).toLocaleString() : 'Live'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadWorkspace()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#060a14] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            {cloudUser ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleSyncToFirestore()}
                  disabled={cloudSyncing}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Cloud className="h-3.5 w-3.5" />
                  <span>
                    {cloudSyncing ? 'Syncing Firestore...' : 'Sync Schema to Firestore'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void signOutFromGoogleCloud()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#060a14] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:text-white whitespace-nowrap shrink-0"
                >
                  <span>Sign Out Cloud ({cloudUser.email})</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogleCloud()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/20 whitespace-nowrap shrink-0"
              >
                <Cloud className="h-3.5 w-3.5" />
                <span>Connect Google Cloud Firestore</span>
              </button>
            )}
          </div>
        </div>

        {/* Summary Metrics Strip */}
        <div className="grid gap-3 border-t border-slate-800 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-[#060a14] p-3.5">
            <div className="text-[11px] font-medium text-slate-400">Active IIG Packages</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
              {metrics.activeServices} / {services.length}
            </div>
            <div className="mt-0.5 text-[11px] text-cyan-300">
              Rendered live on landing grid
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#060a14] p-3.5">
            <div className="text-[11px] font-medium text-slate-400">Global PoPs · Fastest RTT</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-400">
              {metrics.activePopsCount} PoPs · ~{metrics.minLatency}ms
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              Submarine + Terrestrial ITC matrix
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#060a14] p-3.5">
            <div className="text-[11px] font-medium text-slate-400">Open B2B Quote Inquiries</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-300">
              {metrics.openQuotes} Pending
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              Total logged: {quotes.length} inquiries
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#060a14] p-3.5">
            <div className="text-[11px] font-medium text-slate-400">Pipeline Requested Commit</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
              {metrics.requestedGbps.toLocaleString()} Gbps
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              {cloudCounts
                ? `Firestore: ${cloudCounts.services} svc · ${cloudCounts.pops} pop · ${cloudCounts.quotes} qt`
                : 'Active wholesale demand'}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-4">
          {(
            [
              { id: 'section-config', label: 'Section Controls & Hero', icon: Sliders },
              { id: 'quotes', label: `Incoming B2B Quotes (${quotes.length})`, icon: Inbox },
              { id: 'services', label: `IIG Services List (${services.length})`, icon: Network },
              { id: 'pops', label: `Global PoP Latency Table (${pops.length})`, icon: Activity },
              { id: 'hardware', label: `Carrier Hardware Stack (${infraDevices.length})`, icon: Layers },
              { id: 'ipam', label: 'IPAM & ASN Registry', icon: Globe },
              { id: 'connectors', label: `Connectors & RFO (${maintenanceEvents.length})`, icon: Server },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-amber-400 text-slate-950'
                    : 'border border-slate-800 bg-[#060a14] text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 0: SECTION VISIBILITY CONTROLS, HERO BANNER & QUICK STATS */}
      {activeTab === 'section-config' && (
        <form
          onSubmit={handleSaveSectionConfig}
          className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-white">
                Public IIG Section Visibility &amp; Hero Banner Controls
              </h3>
              <p className="text-xs text-slate-400">
                Turn website sub-sections On/Off instantly and customize the public IIG Hero headline, summary, and quick stats strip.
              </p>
            </div>
            <span
              className={`rounded-lg border px-3 py-1 text-xs font-bold ${
                sectionConfig.isSectionVisible
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
              }`}
            >
              {sectionConfig.isSectionVisible ? 'LIVE ON PUBLIC SITE' : 'SECTION HIDDEN'}
            </span>
          </div>

          {/* Master & Sub-Section Visibility Switches */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                {
                  key: 'isSectionVisible',
                  title: 'Entire IIG Section',
                  desc: 'Show/hide the complete International Internet Gateway block on the public homepage.',
                },
                {
                  key: 'showIigPortalButton',
                  title: 'Carrier Portal CTA',
                  desc: 'Show/hide the "Open IIG Carrier Portal" action button in the Hero banner.',
                },
                {
                  key: 'showRedundancyDiagram',
                  title: 'Redundancy Diagram',
                  desc: 'Show/hide the 4-stage SMW-4/5 & Terrestrial ITC SVG flow diagram.',
                },
                {
                  key: 'showQuoteForm',
                  title: 'B2B Wholesale Quote Form',
                  desc: 'Show/hide the interactive 1G–100G BGP quote form & Hero quote button.',
                },
                {
                  key: 'showLookingGlass',
                  title: 'Public Looking Glass',
                  desc: 'Show/hide the live multi-PoP BGP path, Ping & Traceroute diagnostic terminal.',
                },
                {
                  key: 'showPeeringPolicy',
                  title: 'PeeringDB & BGP Policy',
                  desc: 'Show/hide AS138901, RPKI ROV policy, BGP community tags & CDN cache matrix.',
                },
                {
                  key: 'showBackboneMap',
                  title: 'NTTN & Subsea Topology Map',
                  desc: 'Show/hide the interactive 8-division DWDM backbone & Kuakata/Cox CLS ring map.',
                },
                {
                  key: 'showColocationDarkFiber',
                  title: 'Colocation & Dark Fiber',
                  desc: 'Show/hide Carrier Rackspace, Cross-Connects & 100G/400G DWDM Wavelengths.',
                },
                {
                  key: 'showComplianceSla',
                  title: 'BTRC Compliance & 24/7 NOC',
                  desc: 'Show/hide regulatory licenses, 99.99% SLA credit tiers & 3-tier escalation matrix.',
                },
                {
                  key: 'showCoverageFinder',
                  title: '64-District Coverage Finder',
                  desc: 'Show/hide the searchable 64-district Bangladesh NTTN & IIG fiber POP coverage matrix.',
                },
                {
                  key: 'showMaintenanceRfo',
                  title: 'Maintenance Calendar & RFO',
                  desc: 'Show/hide the live Planned Maintenance window schedule & Carrier Incident RFO Archive.',
                },
                {
                  key: 'showMrcCalculator',
                  title: 'Wholesale MRC Calculator',
                  desc: 'Show/hide the interactive 95th-percentile USD/BDT & term-discount calculator inside quotes.',
                },
              ] as const
            ).map((toggleItem) => {
              const enabled = sectionConfig[toggleItem.key] !== false;
              return (
                <div
                  key={toggleItem.key}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-[#060a14] p-4"
                >
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-white">{toggleItem.title}</div>
                    <p className="text-[11px] leading-relaxed text-slate-400">
                      {toggleItem.desc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleSectionFlag(toggleItem.key)}
                    className={`w-full rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                      enabled
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                        : 'border-slate-700 bg-slate-800/80 text-slate-400 hover:text-white'
                    }`}
                  >
                    {enabled ? 'Enabled · Visible' : 'Disabled · Hidden'}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Hero Banner Copy */}
          <div className="grid gap-4 rounded-xl border border-slate-800 bg-[#060a14] p-5 text-xs sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="iig-cfg-eyebrow" className="font-semibold text-slate-200">
                Hero Eyebrow Label
              </label>
              <input
                id="iig-cfg-eyebrow"
                type="text"
                value={sectionConfig.eyebrow}
                onChange={(e) =>
                  setSectionConfig((prev) => ({ ...prev, eyebrow: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="iig-cfg-headline" className="font-semibold text-slate-200">
                Hero Headline
              </label>
              <input
                id="iig-cfg-headline"
                type="text"
                required
                value={sectionConfig.headline}
                onChange={(e) =>
                  setSectionConfig((prev) => ({ ...prev, headline: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="iig-cfg-subtitle" className="font-semibold text-slate-200">
                Hero Subtitle
              </label>
              <textarea
                id="iig-cfg-subtitle"
                rows={2}
                required
                value={sectionConfig.subtitle}
                onChange={(e) =>
                  setSectionConfig((prev) => ({ ...prev, subtitle: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Quick Stats Bar Editor */}
          <div className="space-y-3">
            <div className="text-xs font-bold text-slate-200">
              Hero Quick Stats Bar (4 Cards)
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {sectionConfig.quickStats.map((stat, idx) => (
                <div
                  key={idx}
                  className="grid gap-2.5 rounded-xl border border-slate-800 bg-[#060a14] p-4 text-xs"
                >
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-400">
                        Stat #{idx + 1} Label
                      </label>
                      <input
                        type="text"
                        value={stat.label}
                        onChange={(e) =>
                          handleUpdateQuickStatField(idx, 'label', e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-2.5 py-1.5 text-white focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-400">
                        Stat #{idx + 1} Headline Value
                      </label>
                      <input
                        type="text"
                        value={stat.value}
                        onChange={(e) =>
                          handleUpdateQuickStatField(idx, 'value', e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-2.5 py-1.5 font-mono font-semibold text-amber-300 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-400">
                      Supporting Detail
                    </label>
                    <input
                      type="text"
                      value={stat.detail}
                      onChange={(e) =>
                        handleUpdateQuickStatField(idx, 'detail', e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-2.5 py-1.5 text-slate-300 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
            <span className="text-xs text-slate-400">
              Last modified by{' '}
              <span className="font-mono text-slate-200">{sectionConfig.updatedBy || 'SYSTEM'}</span>
            </span>
            <button
              type="submit"
              disabled={savingSectionConfig}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{savingSectionConfig ? 'Saving Config...' : 'Save Hero & Quick Stats'}</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 1: INCOMING B2B QUOTE REQUESTS */}
      {activeTab === 'quotes' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['All', ...QUOTE_STATUS_LIST] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setQuoteStatusFilter(status)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    quoteStatusFilter === status
                      ? 'bg-cyan-400 text-slate-950'
                      : 'border border-slate-800 bg-[#060a14] text-slate-400 hover:text-white'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={quoteSearch}
                onChange={(e) => setQuoteSearch(e.target.value)}
                placeholder="Search company, ASN, email..."
                className="w-full rounded-xl border border-slate-700 bg-[#060a14] py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-3 pr-3 font-semibold">Reference</th>
                  <th className="py-3 pr-3 font-semibold">Company / ISP &amp; Contact</th>
                  <th className="py-3 pr-3 font-semibold">Service · Capacity</th>
                  <th className="py-3 pr-3 font-semibold">Preferred PoP · ASN</th>
                  <th className="py-3 pr-3 font-semibold">Status</th>
                  <th className="py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredQuotes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      No matching B2B quote inquiries found.
                    </td>
                  </tr>
                ) : (
                  filteredQuotes.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 pr-3 align-top">
                        <div className="font-mono font-bold text-cyan-300">{item.referenceId}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {new Date(item.submittedAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="py-3.5 pr-3 align-top">
                        <div className="font-bold text-white">{item.companyName}</div>
                        <div className="mt-0.5 text-slate-300">
                          {item.contactName} · {item.businessEmail}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                          {item.phoneNumber}
                        </div>
                        {item.adminNotes && (
                          <div className="mt-1 text-[11px] text-amber-200/90">
                            Note: {item.adminNotes}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 pr-3 align-top whitespace-nowrap">
                        <div className="font-semibold text-white">{item.serviceType}</div>
                        <div className="mt-0.5 font-mono font-bold tabular-nums text-amber-300">
                          {item.requiredCapacityGbps} Gbps CIR
                        </div>
                        {typeof item.estimatedMonthlyUsd === 'number' && item.estimatedMonthlyUsd > 0 && (
                          <div className="mt-0.5 font-mono text-[11px] text-emerald-300">
                            ~${item.estimatedMonthlyUsd.toLocaleString()}/mo · {item.contractTermMonths || 12}m
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 pr-3 align-top">
                        <div className="text-slate-200">{item.preferredPop}</div>
                        <div className="mt-0.5 font-mono text-[11px] text-cyan-300">
                          {item.asnNumber || 'No ASN provided'}
                        </div>
                      </td>
                      <td className="py-3.5 pr-3 align-top whitespace-nowrap">
                        <span
                          className={`inline-block rounded-md border px-2.5 py-1 text-[11px] font-semibold ${STATUS_BADGE_CLASS[item.status]}`}
                        >
                          {item.status}
                        </span>
                        {item.emailDispatchStatus && (
                          <div className="mt-1 text-[10px] text-slate-400">
                            {item.emailDispatchStatus}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setLoaModalQuote(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-300 transition hover:bg-cyan-500/20"
                          >
                            <FileText className="h-3 w-3" />
                            <span>LOA &amp; BGP</span>
                          </button>
                          <button
                            type="button"
                            disabled={sendingLoaId === item.id}
                            onClick={() => void handleSendLoaEmail(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50"
                          >
                            <Mail className="h-3 w-3" />
                            <span>{sendingLoaId === item.id ? 'Sending...' : 'Email LOA'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openReviewQuote(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#060a14] px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:border-amber-400"
                          >
                            <Edit3 className="h-3 w-3" />
                            <span>Review</span>
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteQuote(item.id)}
                              aria-label={`Delete quote ${item.referenceId}`}
                              className="inline-flex items-center rounded-lg border border-slate-800 bg-[#060a14] p-1.5 text-slate-400 transition hover:border-rose-500/40 hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: MANAGE IIG SERVICES & PACKAGES */}
      {activeTab === 'services' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-white">
                Manageable IIG Service Packages
              </h3>
              <p className="text-xs text-slate-400">
                Add new carrier offerings, update bullet specs, or pause visibility on the website.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateService}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Add IIG Package</span>
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {services.map((svc) => {
              const Icon = ICON_MAP[svc.iconKey] || Network;
              return (
                <div
                  key={svc.id}
                  className={`rounded-xl border bg-[#060a14] p-5 flex flex-col justify-between gap-4 ${
                    svc.isActive ? 'border-slate-800' : 'border-slate-800/60 opacity-65'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                          <span className="text-cyan-300">#{svc.sortOrder}</span>
                          <span className="text-slate-400">{svc.tierLabel}</span>
                          <span className="text-emerald-400">{svc.slaCommitment}</span>
                        </div>
                        <h4 className="mt-1 text-base font-bold text-white">{svc.title}</h4>
                        <p className="mt-0.5 text-xs text-slate-400">{svc.subtitle}</p>
                      </div>
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-[#0c111e]">
                        <Icon className="h-4 w-4 text-amber-300" />
                      </div>
                    </div>

                    <ul className="space-y-1.5 border-t border-slate-800/80 pt-3">
                      {svc.specs.map((sp) => (
                        <li key={sp} className="flex items-start gap-2 text-xs text-slate-300">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>{sp}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                    <button
                      type="button"
                      onClick={() => void handleToggleServiceActive(svc)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                        svc.isActive
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : 'border-slate-700 bg-slate-800 text-slate-400'
                      }`}
                    >
                      {svc.isActive ? 'Visible on Site' : 'Hidden Draft'}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditService(svc)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:border-amber-400"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Edit</span>
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteService(svc.id)}
                          aria-label={`Delete service ${svc.title}`}
                          className="inline-flex items-center rounded-lg border border-slate-800 bg-[#0c111e] p-1.5 text-slate-400 transition hover:border-rose-500/40 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: GLOBAL POP LATENCY MATRIX EDITOR */}
      {activeTab === 'pops' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-white">
                Global PoP Latency &amp; Route Matrix
              </h3>
              <p className="text-xs text-slate-400">
                Adjust PoP average latency (ms) inline or edit full route/failover specifications.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreatePop}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Add Global PoP</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-3 pr-3 font-semibold">PoP Name &amp; Facility</th>
                  <th className="py-3 pr-3 font-semibold">Route Type &amp; Failover</th>
                  <th className="py-3 pr-3 font-semibold">Latency (ms) Quick Edit</th>
                  <th className="py-3 pr-3 font-semibold">Jitter · SLA</th>
                  <th className="py-3 pr-3 font-semibold">Status</th>
                  <th className="py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {pops.map((pop) => (
                  <tr key={pop.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 pr-3">
                      <div className="font-bold text-white">{pop.popName}</div>
                      <div className="text-[11px] text-slate-400">{pop.facility}</div>
                    </td>
                    <td className="py-3.5 pr-3">
                      <div
                        className={`inline-flex items-center gap-1 font-medium ${
                          pop.routeCategory === 'Submarine' ? 'text-cyan-300' : 'text-amber-300'
                        }`}
                      >
                        <Layers className="h-3 w-3 shrink-0" />
                        <span>{pop.routeType}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">Backup: {pop.backupPath}</div>
                    </td>
                    <td className="py-3.5 pr-3">
                      <div className="inline-flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          max={1000}
                          value={latencyDrafts[pop.id] ?? pop.avgLatencyMs}
                          onChange={(e) =>
                            setLatencyDrafts((prev) => ({
                              ...prev,
                              [pop.id]: Number(e.target.value),
                            }))
                          }
                          aria-label={`Latency ms for ${pop.popName}`}
                          className="w-20 rounded-lg border border-slate-700 bg-[#060a14] px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-emerald-300 focus:border-amber-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleQuickLatencySave(pop)}
                          className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300 transition hover:bg-emerald-500/25 whitespace-nowrap shrink-0"
                        >
                          Update ms
                        </button>
                      </div>
                    </td>
                    <td className="py-3.5 pr-3 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                      {pop.jitter} · {pop.slaTarget}
                    </td>
                    <td className="py-3.5 pr-3 whitespace-nowrap">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          pop.isActive
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : 'border-slate-700 bg-slate-800 text-slate-400'
                        }`}
                      >
                        {pop.isActive ? 'Active' : 'Hidden'}
                      </span>
                    </td>
                    <td className="py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditPop(pop)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#060a14] px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:border-amber-400"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDeletePop(pop.id)}
                            aria-label={`Delete PoP ${pop.popName}`}
                            className="inline-flex items-center rounded-lg border border-slate-800 bg-[#060a14] p-1.5 text-slate-400 transition hover:border-rose-500/40 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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

      {/* TAB 4: LIVE CONNECTORS (LOOKING GLASS, PEERINGDB, AUTO-EMAIL) & MAINTENANCE/RFO CALENDAR */}
      {activeTab === 'connectors' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveConnectors}
            className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-bold text-white">
                  Live Looking Glass Proxy, PeeringDB &amp; Quote Email Dispatch Settings
                </h3>
                <p className="text-xs text-slate-400">
                  Route public Looking Glass probes via an external SSRF-checked FRR/Bird proxy URL and configure Resend notification defaults.
                </p>
              </div>
              <button
                type="submit"
                disabled={savingConnectors}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingConnectors ? 'Saving...' : 'Save Connector Policy'}</span>
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 text-xs">
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-200">Looking Glass Execution Mode</label>
                <select
                  value={connectors.lookingGlassMode}
                  onChange={(e) =>
                    setConnectors((prev) => ({
                      ...prev,
                      lookingGlassMode: e.target.value as 'simulated' | 'frr-http-proxy',
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                >
                  <option value="simulated">Built-in Telemetry Engine</option>
                  <option value="frr-http-proxy">External FRR / Bird HTTP Proxy</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-200">
                  FRR / Bird Proxy Endpoint URL (HTTPS/HTTP Public Only)
                </label>
                <input
                  type="url"
                  value={connectors.lookingGlassProxyUrl}
                  onChange={(e) =>
                    setConnectors((prev) => ({ ...prev, lookingGlassProxyUrl: e.target.value }))
                  }
                  placeholder="https://lg-proxy.yourdomain.com/query"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-200">NOC Alert &amp; Quote CC Email</label>
                <input
                  type="email"
                  value={connectors.nocNotifyEmail}
                  onChange={(e) =>
                    setConnectors((prev) => ({ ...prev, nocNotifyEmail: e.target.value }))
                  }
                  placeholder="noc-wholesale@fibercore-iig.net"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="flex flex-col justify-end gap-2">
                <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={connectors.peeringDbLiveEnabled}
                    onChange={(e) =>
                      setConnectors((prev) => ({
                        ...prev,
                        peeringDbLiveEnabled: e.target.checked,
                      }))
                    }
                    className="accent-amber-400"
                  />
                  <span>Enable Live PeeringDB ASN Sync</span>
                </label>
                <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={connectors.autoEmailEnabled}
                    onChange={(e) =>
                      setConnectors((prev) => ({
                        ...prev,
                        autoEmailEnabled: e.target.checked,
                      }))
                    }
                    className="accent-amber-400"
                  />
                  <span>Enable Automated Quote &amp; LOA Email Dispatch (Resend)</span>
                </label>
              </div>
            </div>
          </form>

          {/* Maintenance Calendar & Incident RFO Publisher */}
          <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-5">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-4">
              <Calendar className="h-4 w-4 text-amber-400" />
              <div>
                <h3 className="text-base font-bold text-white">
                  Planned Maintenance Calendar &amp; Incident RFO Archive
                </h3>
                <p className="text-xs text-slate-400">
                  Notices published here appear immediately in the public IIG section transparency feed.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleCreateMaintEvent}
              className="grid gap-3 rounded-xl border border-slate-800 bg-[#060a14] p-4 sm:grid-cols-2 lg:grid-cols-3 text-xs"
            >
              <select
                value={maintForm.kind}
                onChange={(e) =>
                  setMaintForm((prev) => ({
                    ...prev,
                    kind: e.target.value as 'Planned Maintenance' | 'Incident RFO',
                  }))
                }
                className="rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 text-white"
              >
                <option value="Planned Maintenance">Planned Maintenance</option>
                <option value="Incident RFO">Incident RFO</option>
              </select>
              <input
                type="text"
                required
                value={maintForm.title}
                onChange={(e) => setMaintForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Event title (e.g. SMW-5 Repeater Cutover)"
                className="rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 text-white"
              />
              <input
                type="text"
                required
                value={maintForm.affectedPath}
                onChange={(e) =>
                  setMaintForm((prev) => ({ ...prev, affectedPath: e.target.value }))
                }
                placeholder="Affected route / PoP"
                className="rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 text-white"
              />
              <input
                type="text"
                value={maintForm.windowStart}
                onChange={(e) =>
                  setMaintForm((prev) => ({ ...prev, windowStart: e.target.value }))
                }
                placeholder="Window Start ISO or Date (Optional)"
                className="rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 font-mono text-white"
              />
              <input
                type="text"
                value={maintForm.windowEnd}
                onChange={(e) => setMaintForm((prev) => ({ ...prev, windowEnd: e.target.value }))}
                placeholder="Window End ISO or Date (Optional)"
                className="rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 font-mono text-white"
              />
              <input
                type="text"
                required
                value={maintForm.impactSummary}
                onChange={(e) =>
                  setMaintForm((prev) => ({ ...prev, impactSummary: e.target.value }))
                }
                placeholder="Impact / Protection switchover summary"
                className="rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 text-white"
              />
              <input
                type="text"
                value={maintForm.rootCause}
                onChange={(e) => setMaintForm((prev) => ({ ...prev, rootCause: e.target.value }))}
                placeholder="Root cause (for RFOs)"
                className="sm:col-span-2 rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 text-white"
              />
              <button
                type="submit"
                disabled={savingMaint}
                className="rounded-lg bg-amber-400 px-4 py-2 font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60"
              >
                {savingMaint ? 'Publishing...' : 'Publish Maintenance / RFO'}
              </button>
            </form>

            <div className="space-y-3">
              {maintenanceEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-[#060a14] p-4 sm:flex-row sm:items-center sm:justify-between text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-cyan-300">{ev.eventCode}</span>
                      <span className="rounded border border-slate-700 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                        {ev.kind}
                      </span>
                      <span className="font-bold text-white">{ev.title}</span>
                    </div>
                    <div className="text-slate-400">
                      {ev.affectedPath} · {ev.impactSummary}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={ev.status}
                      onChange={async (e) => {
                        if (!token) return;
                        const status = e.target.value as IigMaintenanceRfoEvent['status'];
                        try {
                          const res = await iigCmsApi.updateMaintenanceEvent(token, ev.id, {
                            status,
                          });
                          setMaintenanceEvents(res.maintenanceEvents);
                          onNotify?.(res.message, 'success');
                        } catch (err) {
                          onNotify?.(
                            err instanceof Error ? err.message : 'Status update failed.',
                            'error'
                          );
                        }
                      }}
                      className="rounded-lg border border-slate-700 bg-[#0c111e] px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="Scheduled">Scheduled</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!token) return;
                          try {
                            const res = await iigCmsApi.deleteMaintenanceEvent(token, ev.id);
                            setMaintenanceEvents(res.maintenanceEvents);
                            onNotify?.(res.message, 'success');
                          } catch (err) {
                            onNotify?.(
                              err instanceof Error ? err.message : 'Delete failed.',
                              'error'
                            );
                          }
                        }}
                        className="rounded-lg border border-slate-800 bg-[#0c111e] p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3B: CARRIER-GRADE IIG & NTTN HARDWARE STACK (LOCAL STATIC ARRAY / NO POLLING) */}
      {activeTab === 'hardware' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-white">
                Carrier-Grade IIG &amp; NTTN Infrastructure Inventory
              </h3>
              <p className="text-xs text-slate-400">
                Manage the 4 categorized hardware tabs shown on the public IIG section. Stored cleanly in local browser storage with zero auto-polling or API rate-limit overhead.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleResetInfraDefaults}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#060a14] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Reset Defaults</span>
              </button>
              <button
                type="button"
                onClick={openCreateInfraDevice}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Hardware Node</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setInfraFilterCat('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                infraFilterCat === 'all'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'border border-slate-800 bg-[#060a14] text-slate-300 hover:text-white'
              }`}
            >
              All ({infraDevices.length})
            </button>
            {IIG_INFRA_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setInfraFilterCat(cat.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  infraFilterCat === cat.id
                    ? 'bg-cyan-400 text-slate-950'
                    : 'border border-slate-800 bg-[#060a14] text-slate-300 hover:text-white'
                }`}
              >
                {cat.shortLabel} ({infraDevices.filter((d) => d.category === cat.id).length})
              </button>
            ))}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {infraDevices
              .filter((d) => infraFilterCat === 'all' || d.category === infraFilterCat)
              .map((node) => {
                const catMeta = IIG_INFRA_CATEGORIES.find((c) => c.id === node.category);
                return (
                  <div
                    key={node.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-[#060a14] p-4 text-xs"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                            {catMeta?.label || node.category}
                          </span>
                          <h4 className="mt-0.5 text-sm font-bold text-white">{node.name}</h4>
                        </div>
                        <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300 whitespace-nowrap shrink-0">
                          {node.status}
                        </span>
                      </div>

                      <div className="space-y-1 rounded-lg border border-slate-800/80 bg-[#0c111e] p-2.5">
                        <div className="flex flex-wrap justify-between gap-2">
                          <span className="text-slate-400">Vendor/Model:</span>
                          <span className="font-mono font-semibold text-white">
                            {node.vendorModel}
                          </span>
                        </div>
                        <div className="flex flex-wrap justify-between gap-2">
                          <span className="text-slate-400">Capacity:</span>
                          <span className="font-mono font-bold text-amber-300">
                            {node.capacity}
                          </span>
                        </div>
                      </div>

                      <p className="text-slate-300 leading-relaxed">{node.role}</p>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                      <span className="text-[11px] text-slate-500 truncate">
                        {node.location || 'Primary IIG / NTTN Core'}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditInfraDevice(node)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0c111e] px-2.5 py-1 text-[11px] font-semibold text-white hover:border-amber-400"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteInfraDevice(node.id)}
                            aria-label={`Delete ${node.name}`}
                            className="inline-flex items-center rounded-lg border border-slate-800 bg-[#0c111e] p-1 text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>

          <IigEngineerDeviceInventory
            portalId={portalId}
            portalLabel={portalLabel}
            authToken={token}
            engineerIdentity={
              engineerName ||
              (cloudUser?.displayName && cloudUser?.email
                ? `${cloudUser.displayName} (${cloudUser.email})`
                : cloudUser?.email || `${role.toUpperCase()} System Engineer`)
            }
          />
        </div>
      )}

      {/* TAB 4B: IPv4 / IPv6 IP POOL & IPAM MANAGEMENT */}
      {activeTab === 'ipam' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6">
          <IigIpamManagement
            portalId={portalId}
            portalLabel={portalLabel}
            authToken={token}
            engineerIdentity={
              engineerName ||
              (cloudUser?.displayName && cloudUser?.email
                ? `${cloudUser.displayName} (${cloudUser.email})`
                : cloudUser?.email || `${role.toUpperCase()} System Engineer`)
            }
          />
        </div>
      )}

      {/* MODAL: ADD / EDIT CARRIER HARDWARE NODE */}
      {infraModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveInfraDevice}
            className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0c111e] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-lg font-bold text-white">
                {editingInfraId ? 'Edit IIG Hardware Node' : 'Add IIG Hardware Node'}
              </h4>
              <button
                type="button"
                onClick={() => setInfraModalOpen(false)}
                className="rounded-lg border border-slate-800 bg-[#060a14] p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="space-y-1 sm:col-span-2">
                <label className="font-semibold text-slate-200">Hardware Category Tab</label>
                <select
                  value={infraCategory}
                  onChange={(e) => setInfraCategory(e.target.value as IigInfraCategoryId)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                >
                  {IIG_INFRA_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="font-semibold text-slate-200">Device / Subsystem Name</label>
                <input
                  type="text"
                  required
                  value={infraName}
                  onChange={(e) => setInfraName(e.target.value)}
                  placeholder="e.g., DWDM / OTN Systems"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-200">Vendor / Model</label>
                <input
                  type="text"
                  required
                  value={infraVendorModel}
                  onChange={(e) => setInfraVendorModel(e.target.value)}
                  placeholder="e.g., Huawei OSN 9800, Ciena 6500"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-200">Capacity</label>
                <input
                  type="text"
                  required
                  value={infraCapacity}
                  onChange={(e) => setInfraCapacity(e.target.value)}
                  placeholder="e.g., 100G / 400G Lambdas"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-200">Status Badge</label>
                <select
                  value={infraStatus}
                  onChange={(e) => setInfraStatus(e.target.value as IigInfraNodeStatus)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                >
                  <option value="Operational">Operational</option>
                  <option value="Redundant N+1">Redundant N+1</option>
                  <option value="Standby">Standby</option>
                  <option value="Maintenance">Maintenance</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-200">Facility / PoP (Optional)</label>
                <input
                  type="text"
                  value={infraLocation}
                  onChange={(e) => setInfraLocation(e.target.value)}
                  placeholder="e.g., Dhaka Core · Kuakata CLS"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="font-semibold text-slate-200">Infrastructure Role</label>
                <textarea
                  rows={3}
                  required
                  value={infraRole}
                  onChange={(e) => setInfraRole(e.target.value)}
                  placeholder="Describe packet/optical role inside the IIG or NTTN backbone..."
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setInfraModalOpen(false)}
                className="rounded-xl border border-slate-700 bg-[#060a14] px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                {editingInfraId ? 'Update Hardware Node' : 'Add Hardware Node'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: REVIEW B2B QUOTE */}
      {reviewingQuote && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveQuoteReview}
            className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0c111e] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs font-bold text-cyan-300">
                  {reviewingQuote.referenceId}
                </p>
                <h4 className="text-lg font-bold text-white">{reviewingQuote.companyName}</h4>
              </div>
              <button
                type="button"
                onClick={() => setReviewingQuote(null)}
                className="rounded-lg border border-slate-800 bg-[#060a14] p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-[#060a14] p-3.5 text-xs">
              <div>
                <div className="text-slate-400">Contact</div>
                <div className="font-semibold text-white">{reviewingQuote.contactName}</div>
              </div>
              <div>
                <div className="text-slate-400">Email · Phone</div>
                <div className="text-slate-200">{reviewingQuote.businessEmail}</div>
                <div className="font-mono text-slate-400">{reviewingQuote.phoneNumber}</div>
              </div>
              <div>
                <div className="text-slate-400">Service &amp; Commit</div>
                <div className="font-mono font-bold text-amber-300">
                  {reviewingQuote.serviceType} · {reviewingQuote.requiredCapacityGbps} Gbps
                </div>
              </div>
              <div>
                <div className="text-slate-400">PoP · ASN</div>
                <div className="text-white">{reviewingQuote.preferredPop}</div>
                <div className="font-mono text-cyan-300">
                  {reviewingQuote.asnNumber || 'No ASN'}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="quote-status-select" className="block text-xs font-semibold text-slate-200">
                Workflow Status
              </label>
              <select
                id="quote-status-select"
                value={reviewStatus}
                onChange={(e) => setReviewStatus(e.target.value as IigQuoteStatus)}
                className="w-full rounded-xl border border-slate-700 bg-[#060a14] px-3.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
              >
                {QUOTE_STATUS_LIST.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="quote-admin-notes" className="block text-xs font-semibold text-slate-200">
                Carrier Engineering &amp; Commercial Notes
              </label>
              <textarea
                id="quote-admin-notes"
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="LOA status, cross-connect cabinet ID, rate quote..."
                className="w-full rounded-xl border border-slate-700 bg-[#060a14] px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReviewingQuote(null)}
                className="rounded-xl border border-slate-700 bg-[#060a14] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingQuote}
                className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60"
              >
                {savingQuote ? 'Saving...' : 'Save Inquiry Update'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD / EDIT IIG SERVICE PACKAGE */}
      {serviceModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveService}
            className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0c111e] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-lg font-bold text-white">
                {editingServiceId ? 'Edit IIG Package' : 'Add New IIG Package'}
              </h4>
              <button
                type="button"
                onClick={() => setServiceModalOpen(false)}
                className="rounded-lg border border-slate-800 bg-[#060a14] p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="space-y-1 sm:col-span-2">
                <label className="font-semibold text-slate-200">Package Title</label>
                <input
                  type="text"
                  required
                  value={svcTitle}
                  onChange={(e) => setSvcTitle(e.target.value)}
                  placeholder="e.g., Dedicated Sovereign IPLC"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="font-semibold text-slate-200">Subtitle</label>
                <input
                  type="text"
                  required
                  value={svcSubtitle}
                  onChange={(e) => setSvcSubtitle(e.target.value)}
                  placeholder="Short positioning statement"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-200">Tier Label</label>
                <input
                  type="text"
                  value={svcTierLabel}
                  onChange={(e) => setSvcTierLabel(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-200">SLA Commitment</label>
                <input
                  type="text"
                  value={svcSlaCommitment}
                  onChange={(e) => setSvcSlaCommitment(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-200">Icon</label>
                <select
                  value={svcIconKey}
                  onChange={(e) => setSvcIconKey(e.target.value as IigServiceIconKey)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white"
                >
                  <option value="network">Network / BGP</option>
                  <option value="globe">Globe / Subsea</option>
                  <option value="zap">Peering / CDN</option>
                  <option value="shield">Shield / Anti-DDoS</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-200">Accent &amp; Order</label>
                <div className="flex gap-2">
                  <select
                    value={svcAccent}
                    onChange={(e) => setSvcAccent(e.target.value as IigServiceAccentColor)}
                    className="flex-1 rounded-lg border border-slate-700 bg-[#060a14] px-2.5 py-2 text-white"
                  >
                    <option value="amber">Amber</option>
                    <option value="cyan">Cyan</option>
                    <option value="emerald">Emerald</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={svcSortOrder}
                    onChange={(e) => setSvcSortOrder(Number(e.target.value))}
                    className="w-20 rounded-lg border border-slate-700 bg-[#060a14] px-2.5 py-2 font-mono text-white"
                  />
                </div>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="font-semibold text-slate-200">
                  Bullet Specifications (one per line)
                </label>
                <textarea
                  rows={4}
                  required
                  value={svcSpecsText}
                  onChange={(e) => setSvcSpecsText(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 sm:col-span-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={svcActive}
                  onChange={(e) => setSvcActive(e.target.checked)}
                  className="accent-amber-400"
                />
                <span>Display publicly on IIG Website Section</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setServiceModalOpen(false)}
                className="rounded-xl border border-slate-700 bg-[#060a14] px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingService}
                className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60"
              >
                {savingService ? 'Saving...' : editingServiceId ? 'Update Package' : 'Create Package'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD / EDIT POP LATENCY ENTRY */}
      {popModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSavePop}
            className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0c111e] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-lg font-bold text-white">
                {editingPopId ? 'Edit PoP Latency Entry' : 'Add Global PoP Entry'}
              </h4>
              <button
                type="button"
                onClick={() => setPopModalOpen(false)}
                className="rounded-lg border border-slate-800 bg-[#060a14] p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-200">PoP Name</label>
                <input
                  type="text"
                  required
                  value={popName}
                  onChange={(e) => setPopName(e.target.value)}
                  placeholder="e.g., Frankfurt"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-200">Data Center Facility</label>
                <input
                  type="text"
                  required
                  value={popFacility}
                  onChange={(e) => setPopFacility(e.target.value)}
                  placeholder="e.g., Equinix FR5 / DE-CIX"
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-200">Route Category</label>
                <select
                  value={popCategory}
                  onChange={(e) => setPopCategory(e.target.value as IigPopRouteCategory)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white"
                >
                  <option value="Submarine">Submarine</option>
                  <option value="ITC Backup">ITC Backup</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-200">Average Latency (ms)</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={1000}
                  value={popLatencyMs}
                  onChange={(e) => setPopLatencyMs(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="font-semibold text-slate-200">Primary Route Type Label</label>
                <input
                  type="text"
                  required
                  value={popRouteType}
                  onChange={(e) => setPopRouteType(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="font-semibold text-slate-200">Failover Diversity Path</label>
                <input
                  type="text"
                  value={popBackupPath}
                  onChange={(e) => setPopBackupPath(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-200">Jitter</label>
                <input
                  type="text"
                  value={popJitter}
                  onChange={(e) => setPopJitter(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-200">SLA Target &amp; Order</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={popSlaTarget}
                    onChange={(e) => setPopSlaTarget(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-700 bg-[#060a14] px-2.5 py-2 font-mono text-white"
                  />
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={popSortOrder}
                    onChange={(e) => setPopSortOrder(Number(e.target.value))}
                    className="w-20 rounded-lg border border-slate-700 bg-[#060a14] px-2.5 py-2 font-mono text-white"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 sm:col-span-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={popActive}
                  onChange={(e) => setPopActive(e.target.checked)}
                  className="accent-amber-400"
                />
                <span>Display publicly on Global PoP Latency Table</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPopModalOpen(false)}
                className="rounded-xl border border-slate-700 bg-[#060a14] px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPop}
                className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60"
              >
                {savingPop ? 'Saving...' : editingPopId ? 'Update PoP' : 'Create PoP'}
              </button>
            </div>
          </form>
        </div>
      )}

      {loaModalQuote && (
        <IigLoaBgpModal
          open={Boolean(loaModalQuote)}
          onClose={() => setLoaModalQuote(null)}
          referenceId={loaModalQuote.referenceId}
          companyName={loaModalQuote.companyName}
          contactName={loaModalQuote.contactName}
          asnNumber={loaModalQuote.asnNumber}
          serviceType={loaModalQuote.serviceType}
          capacityGbps={loaModalQuote.requiredCapacityGbps}
          preferredPop={loaModalQuote.preferredPop}
        />
      )}
    </div>
  );
};
