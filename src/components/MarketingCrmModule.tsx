import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import {
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle2,
  Crosshair,
  Download,
  Edit3,
  FileSpreadsheet,
  Flame,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  Route,
  Search,
  Send,
  Tag,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ispApi } from '../api/client';
import {
  MarketingCheckIn,
  MarketingLead,
  MarketingLeadStatus,
  MarketingSmsCampaign,
  PortalRole,
  WorkspaceData,
} from '../types';
import { DHAKA_DEFAULT_CENTER, haversineMeters } from '../utils/geo';
import { MarketingPromoCommissionPanel } from './MarketingPromoCommissionPanel';
import { MarketingRouteMap } from './MarketingRouteMap';
import { MiniGpsMapPicker } from './MiniGpsMapPicker';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

export type MarketingSubTab = 'routes' | 'leads' | 'sms' | 'analytics' | 'promos';

interface MarketingCrmModuleProps {
  initialTab?: MarketingSubTab;
  role: PortalRole;
  marketingLevel?: 'officer' | 'leader';
  actorName: string;
  actorId?: string;
  token: string;
  data: WorkspaceData;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  onOpenAuth: () => void;
  onActivateLeadAsSubscriber?: (lead: MarketingLead) => void;
  onPreviewMutate?: (updater: (prev: WorkspaceData) => WorkspaceData) => void;
}

const LEAD_STATUSES: MarketingLeadStatus[] = [
  'Hot Lead — Ready to Take Line',
  'Warm — Next Month',
  'Cold / Not Interested',
  'Converted',
];

const SMS_PRESETS = [
  {
    label: '50% Off Month-End Flash',
    name: 'Month-End Free Install + 50% Off',
    offer: '৳500/mo (25 Mbps)',
    text: 'Dear {name}, switch to high-speed FTTH in {pop_area}! Free Installation + 1st Month 50% Discount starting at {offer_price}. Reply or call our POP hotline today!',
  },
  {
    label: 'Rival ISP Switcher Offer',
    name: 'Zero Migration Fee Switcher Drive',
    offer: '৳650/mo (40 Mbps)',
    text: 'Hello {name}! Tired of evening buffering in {pop_area}? Move to our fiber network with Zero Migration Fee & {offer_price} promo valid until month end.',
  },
  {
    label: 'BDIX + Gaming Low-Ping',
    name: 'Low-Ping Gaming & BDIX Fiber Push',
    offer: '৳800/mo (60 Mbps)',
    text: 'Hi {name}, Gigabit ONU + Direct BDIX & Singapore Gaming routing now ready in {pop_area} at {offer_price}. Book same-day fiber drop today!',
  },
];

function normalizePhoneClient(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('880') && digits.length >= 13) return `0${digits.slice(3, 13)}`;
  if (digits.startsWith('88') && digits.length >= 12) return digits.slice(2, 13);
  return digits.slice(-11);
}

interface ParsedBulkLeadRow {
  prospectName: string;
  phone: string;
  targetPopId: string;
  splitterBoxCode: string;
  currentIsp: string;
  status: string;
  remarks: string;
  buildingAddress: string;
}

/** Safe RFC-4180 CSV / Tab-Separated (Excel copy-paste) line parser */
function parseDelimitedText(text: string): ParsedBulkLeadRow[] {
  const cleanText = text.replace(/^\uFEFF/, '').trim();
  if (!cleanText) return [];
  const lines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const firstLine = lines[0];
  const delimiter = firstLine.includes('\t') ? '\t' : ',';

  const splitRow = (line: string): string[] => {
    const cols: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        cols.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cols.push(current.trim());
    return cols;
  };

  const rawRows = lines.map(splitRow);
  const firstRowLower = rawRows[0].map((c) => c.toLowerCase());
  const hasHeader = firstRowLower.some(
    (c) => c.includes('name') || c.includes('phone') || c.includes('mobile') || c.includes('pop')
  );

  const headers = hasHeader
    ? firstRowLower
    : ['name', 'phone', 'pop', 'splitter', 'current isp', 'status', 'remarks'];
  const dataRows = hasHeader ? rawRows.slice(1) : rawRows;

  return dataRows.map((cols) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] || '';
    });
    const pick = (...keys: string[]) => {
      for (const k of keys) {
        const foundKey = Object.keys(obj).find((ok) => ok.includes(k));
        if (foundKey && obj[foundKey]) return obj[foundKey];
      }
      return '';
    };
    return {
      prospectName: pick('prospect', 'name', 'customer', 'client') || cols[0] || '',
      phone: pick('phone', 'mobile', 'number', 'contact') || cols[1] || '',
      targetPopId: pick('pop', 'area', 'zone') || cols[2] || '',
      splitterBoxCode: pick('splitter', 'box', 'sq') || cols[3] || '',
      currentIsp: pick('isp', 'provider', 'rival') || cols[4] || '',
      status: pick('status', 'interest', 'stage') || cols[5] || 'Hot Lead — Ready to Take Line',
      remarks: pick('remark', 'note', 'comment') || cols[6] || '',
      buildingAddress: pick('address', 'building', 'flat') || '',
    };
  });
}

function statusTextClass(status: MarketingLeadStatus): string {
  if (status === 'Converted') return 'text-emerald-400';
  if (status === 'Hot Lead — Ready to Take Line') return 'text-amber-300';
  if (status === 'Warm — Next Month') return 'text-cyan-300';
  return 'text-slate-400';
}

export const MarketingCrmModule: React.FC<MarketingCrmModuleProps> = ({
  initialTab = 'routes',
  role,
  marketingLevel,
  actorName,
  actorId,
  token,
  data,
  onRefresh,
  onNotify,
  onOpenAuth,
  onActivateLeadAsSubscriber,
  onPreviewMutate,
}) => {
  const [activeTab, setActiveTab] = useState<MarketingSubTab>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const popStations = data.popStations || [];
  const splitters = data.splitters || [];
  const subscribers = data.subscribers || [];
  const checkIns = data.marketingCheckIns || [];
  const leads = data.marketingLeads || [];
  const campaigns = data.marketingCampaigns || [];
  const marketingStaff = useMemo(
    () => (data.staff || []).filter((s) => s.role === 'marketing'),
    [data.staff]
  );

  const effectiveLevel = marketingLevel || data.marketingLevel;
  const isSupervisor = role === 'system' || role === 'admin' || effectiveLevel === 'leader';
  const mktPerms = data.permissions;
  const hasMktPerm = (perm: 'mkt_add_leads' | 'mkt_upload_csv' | 'mkt_edit_remarks' | 'mkt_send_bulk_sms') => {
    if (isSupervisor) return true;
    if (!Array.isArray(mktPerms)) return perm !== 'mkt_send_bulk_sms';
    return mktPerms.includes(perm);
  };
  const canAddLeads = hasMktPerm('mkt_add_leads');
  const canUploadCsv = hasMktPerm('mkt_upload_csv');
  const canEditRemarks = hasMktPerm('mkt_edit_remarks');
  const canSendBulkSms = hasMktPerm('mkt_send_bulk_sms');

  // --- TAB 1: GPS CHECK-IN & ROUTE TRACKER STATE ---
  const [checkInPopId, setCheckInPopId] = useState(popStations[0]?.id || 'pop-mirpur-01');
  const [checkInArea, setCheckInArea] = useState('');
  const [checkInBuilding, setCheckInBuilding] = useState('');
  const [checkInLat, setCheckInLat] = useState(DHAKA_DEFAULT_CENTER.lat);
  const [checkInLng, setCheckInLng] = useState(DHAKA_DEFAULT_CENTER.lng);
  const [checkInMinutes, setCheckInMinutes] = useState(35);
  const [checkInLeadsCount, setCheckInLeadsCount] = useState(2);
  const [checkInNotes, setCheckInNotes] = useState('');
  const [checkInExecId, setCheckInExecId] = useState(actorId || marketingStaff[0]?.id || '');
  const [showMiniPinMap, setShowMiniPinMap] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);
  const [savingCheckIn, setSavingCheckIn] = useState(false);

  // Route map filters
  const availableDates = useMemo(() => {
    const set = new Set(checkIns.map((c) => c.checkInDate));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [checkIns]);
  const [routeDateFilter, setRouteDateFilter] = useState<string>('ALL');
  const [routeExecFilter, setRouteExecFilter] = useState<string>('ALL');
  const [routePopFilter, setRoutePopFilter] = useState<string>('ALL');

  // --- TAB 2: LEAD & PHONE COLLECTION STATE ---
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadPopId, setLeadPopId] = useState(popStations[0]?.id || 'pop-mirpur-01');
  const [leadSplitterId, setLeadSplitterId] = useState('');
  const [leadAddress, setLeadAddress] = useState('');
  const [leadCurrentIsp, setLeadCurrentIsp] = useState('');
  const [leadDesiredMbps, setLeadDesiredMbps] = useState('30');
  const [leadStatus, setLeadStatus] = useState<MarketingLeadStatus>('Hot Lead — Ready to Take Line');
  const [leadRemarks, setLeadRemarks] = useState('');
  const [savingLead, setSavingLead] = useState(false);

  // Bulk CSV / Excel paste importer
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkRawText, setBulkRawText] = useState('');
  const [bulkDefaultPopId, setBulkDefaultPopId] = useState(popStations[0]?.id || 'pop-mirpur-01');
  const [importingBulk, setImportingBulk] = useState(false);

  // Lead table filters & inline edit
  const [leadSearch, setLeadSearch] = useState('');
  const [leadStatusFilter, setLeadStatusFilter] = useState<'ALL' | MarketingLeadStatus>('ALL');
  const [leadPopFilter, setLeadPopFilter] = useState<string>('ALL');
  const [leadExecFilter, setLeadExecFilter] = useState<string>('ALL');
  const [editingLead, setEditingLead] = useState<MarketingLead | null>(null);
  const [editStatus, setEditStatus] = useState<MarketingLeadStatus>('Hot Lead — Ready to Take Line');
  const [editRemarks, setEditRemarks] = useState('');

  // --- TAB 3: BULK SMS CAMPAIGN STATE ---
  const [smsCampaignName, setSmsCampaignName] = useState(SMS_PRESETS[0].name);
  const [smsOfferPrice, setSmsOfferPrice] = useState(SMS_PRESETS[0].offer);
  const [smsTemplate, setSmsTemplate] = useState(SMS_PRESETS[0].text);
  const [smsTargetPop, setSmsTargetPop] = useState<string>('ALL');
  const [smsTargetStatus, setSmsTargetStatus] = useState<string>('Hot Lead — Ready to Take Line');
  const [smsUnconvertedOnly, setSmsUnconvertedOnly] = useState(true);
  const [smsMonthScope, setSmsMonthScope] = useState<'THIS_MONTH' | 'ALL_TIME'>('THIS_MONTH');
  const [sendingSms, setSendingSms] = useState(false);

  // --- TAB 4: CHARTS ---
  const funnelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const popSalesCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const funnelChartRef = useRef<Chart | null>(null);
  const popSalesChartRef = useRef<Chart | null>(null);

  // Live duplicate phone detector while typing
  const livePhoneCheck = useMemo(() => {
    const norm = normalizePhoneClient(leadPhone);
    if (norm.length < 10) return null;
    const dupLead = leads.find((l) => (l.normalizedPhone || normalizePhoneClient(l.phone)) === norm);
    const existingSub = subscribers.find((s) => normalizePhoneClient(s.phone) === norm);
    return { dupLead, existingSub };
  }, [leadPhone, leads, subscribers]);

  // Bulk parsed rows preview
  const bulkParsedRows = useMemo(() => {
    if (!bulkRawText.trim()) return [];
    const existingPhones = new Set(leads.map((l) => l.normalizedPhone || normalizePhoneClient(l.phone)));
    const seenInBatch = new Set<string>();
    return parseDelimitedText(bulkRawText).map((row) => {
      const norm = normalizePhoneClient(row.phone);
      const isValid = Boolean(row.prospectName && norm.length >= 10);
      const isDuplicate = isValid && (existingPhones.has(norm) || seenInBatch.has(norm));
      if (isValid) seenInBatch.add(norm);
      return { ...row, norm, isValid, isDuplicate };
    });
  }, [bulkRawText, leads]);

  // Filtered Leads list
  const filteredLeads = useMemo(() => {
    const q = leadSearch.trim().toLowerCase();
    return leads.filter((l) => {
      if (leadStatusFilter !== 'ALL' && l.status !== leadStatusFilter) return false;
      if (leadPopFilter !== 'ALL' && l.targetPopId !== leadPopFilter) return false;
      if (leadExecFilter !== 'ALL' && l.collectedById !== leadExecFilter) return false;
      if (!q) return true;
      return (
        l.prospectName.toLowerCase().includes(q) ||
        l.phone.toLowerCase().includes(q) ||
        l.targetPopName.toLowerCase().includes(q) ||
        l.currentIsp.toLowerCase().includes(q) ||
        l.remarks.toLowerCase().includes(q) ||
        (l.splitterBoxCode || '').toLowerCase().includes(q) ||
        (l.convertedUserId || '').toLowerCase().includes(q)
      );
    });
  }, [leads, leadSearch, leadStatusFilter, leadPopFilter, leadExecFilter]);

  // Matched SMS Audience
  const currentMonthPrefix = new Date().toISOString().slice(0, 7);
  const matchedSmsLeads = useMemo(() => {
    return leads.filter((l) => {
      if (smsTargetPop !== 'ALL' && l.targetPopId !== smsTargetPop) return false;
      if (smsUnconvertedOnly && l.status === 'Converted') return false;
      if (smsTargetStatus !== 'ALL' && l.status !== smsTargetStatus) return false;
      if (smsMonthScope === 'THIS_MONTH' && !l.collectedDate.startsWith(currentMonthPrefix)) return false;
      return true;
    });
  }, [leads, smsTargetPop, smsUnconvertedOnly, smsTargetStatus, smsMonthScope, currentMonthPrefix]);

  const smsSamplePreview = useMemo(() => {
    const sample = matchedSmsLeads[0] || {
      prospectName: 'Md. Tariqul Islam',
      targetPopName: 'Mirpur-10 Core POP',
    };
    return smsTemplate
      .split('{name}').join(sample.prospectName)
      .split('{pop_area}').join(sample.targetPopName)
      .split('{offer_price}').join(smsOfferPrice);
  }, [smsTemplate, smsOfferPrice, matchedSmsLeads]);

  const smsMetrics = useMemo(() => {
    const hasUnicode = /[^\u0000-\u007F]/.test(smsSamplePreview);
    const len = smsSamplePreview.length;
    const perPart = hasUnicode ? 70 : 160;
    const parts = Math.max(1, Math.ceil(len / perPart));
    return { hasUnicode, len, perPart, parts };
  }, [smsSamplePreview]);

  // Analytics & Conversion Funnel Metrics (auto-links matching subscriber phones too!)
  const analytics = useMemo(() => {
    const subPhoneMap = new Map(subscribers.map((s) => [normalizePhoneClient(s.phone), s]));
    const enrichedLeads = leads.map((l) => {
      const norm = l.normalizedPhone || normalizePhoneClient(l.phone);
      const matchedSub = subPhoneMap.get(norm);
      const isConverted = l.status === 'Converted' || Boolean(matchedSub);
      return {
        ...l,
        isConverted,
        linkedUserId: l.convertedUserId || matchedSub?.userId,
      };
    });

    const thisMonthLeads = enrichedLeads.filter((l) => l.collectedDate.startsWith(currentMonthPrefix));
    const scope = thisMonthLeads.length > 0 ? thisMonthLeads : enrichedLeads;
    const totalCollected = scope.length;
    const hotCount = scope.filter((l) => l.status === 'Hot Lead — Ready to Take Line').length;
    const warmCount = scope.filter((l) => l.status === 'Warm — Next Month').length;
    const coldCount = scope.filter((l) => l.status === 'Cold / Not Interested').length;
    const convertedCount = scope.filter((l) => l.isConverted).length;
    const conversionPct = totalCollected > 0 ? Number(((convertedCount / totalCollected) * 100).toFixed(1)) : 0;

    // Executive Leaderboard
    const execMap = new Map<
      string,
      {
        id: string;
        name: string;
        collected: number;
        hot: number;
        converted: number;
        spotsVisited: number;
        kmCovered: number;
      }
    >();

    for (const st of marketingStaff) {
      execMap.set(st.id, {
        id: st.id,
        name: st.fullName,
        collected: 0,
        hot: 0,
        converted: 0,
        spotsVisited: 0,
        kmCovered: 0,
      });
    }

    for (const l of scope) {
      const rec = execMap.get(l.collectedById) || {
        id: l.collectedById,
        name: l.collectedByName,
        collected: 0,
        hot: 0,
        converted: 0,
        spotsVisited: 0,
        kmCovered: 0,
      };
      rec.collected += 1;
      if (l.status === 'Hot Lead — Ready to Take Line') rec.hot += 1;
      if (l.isConverted) rec.converted += 1;
      execMap.set(l.collectedById, rec);
    }

    for (const c of checkIns) {
      const rec = execMap.get(c.executiveId);
      if (rec) {
        rec.spotsVisited += 1;
        rec.kmCovered = Number((rec.kmCovered + (c.distanceFromPrevKm || 0)).toFixed(2));
      }
    }

    const leaderboard = Array.from(execMap.values())
      .map((r) => ({
        ...r,
        convRate: r.collected > 0 ? Number(((r.converted / r.collected) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.converted - a.converted || b.hot - a.hot || b.collected - a.collected);

    // POP-by-POP breakdown
    const popMap = new Map<
      string,
      { popId: string; popName: string; collected: number; hot: number; converted: number }
    >();
    for (const l of scope) {
      const rec = popMap.get(l.targetPopId) || {
        popId: l.targetPopId,
        popName: l.targetPopName,
        collected: 0,
        hot: 0,
        converted: 0,
      };
      rec.collected += 1;
      if (l.status === 'Hot Lead — Ready to Take Line') rec.hot += 1;
      if (l.isConverted) rec.converted += 1;
      popMap.set(l.targetPopId, rec);
    }
    const popBreakdown = Array.from(popMap.values())
      .map((p) => ({
        ...p,
        convRate: p.collected > 0 ? Number(((p.converted / p.collected) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.converted - a.converted || b.collected - a.collected);

    return {
      totalCollected,
      hotCount,
      warmCount,
      coldCount,
      convertedCount,
      conversionPct,
      leaderboard,
      popBreakdown,
    };
  }, [leads, subscribers, marketingStaff, checkIns, currentMonthPrefix]);

  // Render Chart.js Funnel & POP Sales Charts when Analytics tab is active
  useEffect(() => {
    if (activeTab !== 'analytics') return;

    if (funnelCanvasRef.current) {
      funnelChartRef.current?.destroy();
      funnelChartRef.current = new Chart(funnelCanvasRef.current, {
        type: 'bar',
        data: {
          labels: ['Total Collected', 'Hot Prospects', 'Warm Follow-Up', 'Activated New IDs'],
          datasets: [
            {
              label: 'Prospects / Sales',
              data: [
                analytics.totalCollected,
                analytics.hotCount,
                analytics.warmCount,
                analytics.convertedCount,
              ],
              backgroundColor: ['#06b6d4', '#f59e0b', '#38bdf8', '#10b981'],
              borderRadius: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          indexAxis: 'y',
          plugins: {
            legend: { display: false },
          },
          scales: {
            x: {
              grid: { color: 'rgba(148,163,184,0.1)' },
              ticks: { color: '#94a3b8', precision: 0 },
            },
            y: {
              grid: { display: false },
              ticks: { color: '#e2e8f0', font: { size: 11 } },
            },
          },
        },
      });
    }

    if (popSalesCanvasRef.current) {
      popSalesChartRef.current?.destroy();
      popSalesChartRef.current = new Chart(popSalesCanvasRef.current, {
        type: 'bar',
        data: {
          labels: analytics.popBreakdown.map((p) => p.popName.replace(' POP', '')),
          datasets: [
            {
              label: 'Collected Leads',
              data: analytics.popBreakdown.map((p) => p.collected),
              backgroundColor: '#0ea5e9',
              borderRadius: 5,
            },
            {
              label: 'Hot Prospects',
              data: analytics.popBreakdown.map((p) => p.hot),
              backgroundColor: '#f59e0b',
              borderRadius: 5,
            },
            {
              label: 'Activated New IDs',
              data: analytics.popBreakdown.map((p) => p.converted),
              backgroundColor: '#10b981',
              borderRadius: 5,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              labels: { color: '#cbd5e1', boxWidth: 10, font: { size: 11 } },
            },
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: '#cbd5e1', font: { size: 11 } },
            },
            y: {
              grid: { color: 'rgba(148,163,184,0.1)' },
              ticks: { color: '#94a3b8', precision: 0 },
            },
          },
        },
      });
    }

    return () => {
      funnelChartRef.current?.destroy();
      popSalesChartRef.current?.destroy();
    };
  }, [activeTab, analytics]);

  // --- HANDLERS ---
  const handleAutoDetectGps = () => {
    if (!navigator.geolocation) {
      onNotify('Browser geolocation unavailable. Adjust pin on mini-map or enter Lat/Lng.');
      return;
    }
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCheckInLat(Number(pos.coords.latitude.toFixed(6)));
        setCheckInLng(Number(pos.coords.longitude.toFixed(6)));
        setDetectingGps(false);
        onNotify(
          `GPS locked: ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)} (±${Math.round(pos.coords.accuracy)}m)`
        );
      },
      () => {
        const pop = popStations.find((p) => p.id === checkInPopId);
        if (pop?.latitude && pop?.longitude) {
          setCheckInLat(Number((pop.latitude + (Math.random() - 0.5) * 0.006).toFixed(6)));
          setCheckInLng(Number((pop.longitude + (Math.random() - 0.5) * 0.006).toFixed(6)));
        }
        setDetectingGps(false);
        onNotify('GPS permission blocked in browser preview — snapped near selected POP (adjust pin if needed).');
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const handleSubmitCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInBuilding.trim()) {
      onNotify('Enter the Building / Market / Spot name before checking in.');
      return;
    }
    setSavingCheckIn(true);
    try {
      if (token) {
        const res = await ispApi.createMarketingCheckIn(token, {
          popId: checkInPopId,
          areaName: checkInArea.trim() || popStations.find((p) => p.id === checkInPopId)?.zone || 'Field Zone',
          buildingOrMarket: checkInBuilding.trim(),
          latitude: checkInLat,
          longitude: checkInLng,
          timeSpentMinutes: checkInMinutes,
          leadsCollectedHere: checkInLeadsCount,
          notes: checkInNotes.trim(),
          executiveId: isSupervisor ? checkInExecId : undefined,
        });
        onNotify(res.message);
        onRefresh();
      } else if (onPreviewMutate) {
        const pop = popStations.find((p) => p.id === checkInPopId);
        const exec = marketingStaff.find((s) => s.id === checkInExecId) || marketingStaff[0];
        const todayStr = new Date().toISOString().slice(0, 10);
        const prev = checkIns.find((c) => c.executiveId === (exec?.id || 'preview') && c.checkInDate === todayStr);
        const distKm = prev
          ? Number((haversineMeters(prev.latitude, prev.longitude, checkInLat, checkInLng) / 1000).toFixed(2))
          : 0;
        const nextCheckIn: MarketingCheckIn = {
          id: `mchk-prev-${Date.now()}`,
          executiveId: exec?.id || 'stf-mkt-01',
          executiveName: exec?.fullName || actorName,
          executiveUsername: exec?.username || 'mkt_preview',
          popId: checkInPopId,
          popName: pop?.name || 'Mirpur-10 Core POP',
          areaName: checkInArea.trim() || pop?.zone || 'Field Spot',
          buildingOrMarket: checkInBuilding.trim(),
          latitude: checkInLat,
          longitude: checkInLng,
          timeSpentMinutes: checkInMinutes,
          distanceFromPrevKm: distKm,
          leadsCollectedHere: checkInLeadsCount,
          notes: checkInNotes.trim(),
          checkInDate: todayStr,
          createdAt: new Date().toISOString(),
        };
        onPreviewMutate((p) => ({
          ...p,
          marketingCheckIns: [nextCheckIn, ...(p.marketingCheckIns || [])],
        }));
        onNotify(`Preview checked in at ${nextCheckIn.buildingOrMarket} (+${distKm} km). Sign in to persist.`);
      } else {
        onOpenAuth();
        return;
      }
      setCheckInBuilding('');
      setCheckInNotes('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save check-in.');
    } finally {
      setSavingCheckIn(false);
    }
  };

  const handleSubmitLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadName.trim() || normalizePhoneClient(leadPhone).length < 10) {
      onNotify('Enter Prospect Name and a valid 11-digit BD mobile number.');
      return;
    }
    if (livePhoneCheck?.dupLead) {
      onNotify(`Duplicate number blocked — already logged under ${livePhoneCheck.dupLead.prospectName}.`);
      return;
    }
    setSavingLead(true);
    try {
      if (token) {
        const res = await ispApi.createMarketingLead(token, {
          prospectName: leadName.trim(),
          phone: leadPhone.trim(),
          targetPopId: leadPopId,
          splitterBoxId: leadSplitterId || undefined,
          buildingAddress: leadAddress.trim() || undefined,
          currentIsp: leadCurrentIsp.trim() || 'None / Unknown',
          desiredSpeedMbps: Number(leadDesiredMbps) || undefined,
          status: leadStatus,
          remarks: leadRemarks.trim(),
        });
        onNotify(res.message);
        onRefresh();
      } else if (onPreviewMutate) {
        const pop = popStations.find((p) => p.id === leadPopId);
        const sp = splitters.find((s) => s.id === leadSplitterId);
        const norm = normalizePhoneClient(leadPhone);
        const matchedSub = subscribers.find((s) => normalizePhoneClient(s.phone) === norm);
        const nowIso = new Date().toISOString();
        const created: MarketingLead = {
          id: `mlead-prev-${Date.now()}`,
          prospectName: leadName.trim(),
          phone: leadPhone.trim(),
          normalizedPhone: norm,
          targetPopId: leadPopId,
          targetPopName: pop?.name || 'Mirpur-10 Core POP',
          splitterBoxId: sp?.id,
          splitterBoxCode: sp?.code,
          buildingAddress: leadAddress.trim() || undefined,
          currentIsp: leadCurrentIsp.trim() || 'None / Unknown',
          desiredSpeedMbps: Number(leadDesiredMbps) || undefined,
          status: matchedSub ? 'Converted' : leadStatus,
          remarks: leadRemarks.trim(),
          collectedById: actorId || marketingStaff[0]?.id || 'stf-mkt-01',
          collectedByName: actorName,
          collectedDate: nowIso.slice(0, 10),
          createdAt: nowIso,
          updatedAt: nowIso,
          convertedUserId: matchedSub?.userId,
          convertedSubscriberName: matchedSub?.fullName,
          convertedAt: matchedSub ? nowIso : undefined,
        };
        onPreviewMutate((p) => ({ ...p, marketingLeads: [created, ...(p.marketingLeads || [])] }));
        onNotify(`Preview saved lead ${created.prospectName}. Sign in to persist.`);
      } else {
        onOpenAuth();
        return;
      }
      setLeadName('');
      setLeadPhone('');
      setLeadAddress('');
      setLeadCurrentIsp('');
      setLeadRemarks('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save lead.');
    } finally {
      setSavingLead(false);
    }
  };

  const handleBulkFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setBulkRawText(String(reader.result || ''));
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const handleDownloadCsvTemplate = () => {
    const csv = [
      'Prospect Name,Phone Number,Target POP,Splitter Box,Current ISP,Status,Remarks,Building Address',
      'Rafiqul Islam,01711-908122,Mirpur-10 Core POP,SPL-M10-A,AmberIT Local,Hot Lead — Ready to Take Line,"Contract ends 25th, wants 30 Mbps",House 12 Road 5 Mirpur-10',
      'Sultana Begum,01819-334811,Uttara Sector-7 POP,SPL-UTR-7A,Local Cable,Warm — Next Month,"Call on 28th for 50% off offer",Flat 3B Sector-7 Uttara',
    ].join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'POP_Marketing_Leads_Template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCommitBulkImport = async () => {
    const validRows = bulkParsedRows.filter((r) => r.isValid && !r.isDuplicate);
    if (validRows.length === 0) {
      onNotify('No new valid prospect rows to import (all rows are duplicates or missing phone numbers).');
      return;
    }
    setImportingBulk(true);
    try {
      if (token) {
        const res = await ispApi.bulkImportMarketingLeads(token, {
          defaultPopId: bulkDefaultPopId,
          rows: validRows.map((r) => ({
            prospectName: r.prospectName,
            phone: r.phone,
            targetPopId: r.targetPopId,
            splitterBoxCode: r.splitterBoxCode,
            buildingAddress: r.buildingAddress,
            currentIsp: r.currentIsp,
            status: r.status,
            remarks: r.remarks,
          })),
        });
        onNotify(res.message);
        onRefresh();
      } else if (onPreviewMutate) {
        const nowIso = new Date().toISOString();
        const defPop = popStations.find((p) => p.id === bulkDefaultPopId) || popStations[0];
        const newLeads: MarketingLead[] = validRows.map((r, i) => ({
          id: `mlead-bprev-${Date.now()}-${i}`,
          prospectName: r.prospectName,
          phone: r.phone,
          normalizedPhone: r.norm,
          targetPopId: defPop?.id || bulkDefaultPopId,
          targetPopName: r.targetPopId || defPop?.name || 'Mirpur-10 Core POP',
          splitterBoxCode: r.splitterBoxCode || undefined,
          buildingAddress: r.buildingAddress || undefined,
          currentIsp: r.currentIsp || 'None / Unknown',
          status: r.status.toLowerCase().includes('warm')
            ? 'Warm — Next Month'
            : r.status.toLowerCase().includes('cold')
              ? 'Cold / Not Interested'
              : 'Hot Lead — Ready to Take Line',
          remarks: r.remarks,
          collectedById: actorId || 'stf-mkt-01',
          collectedByName: actorName,
          collectedDate: nowIso.slice(0, 10),
          createdAt: nowIso,
          updatedAt: nowIso,
        }));
        onPreviewMutate((p) => ({ ...p, marketingLeads: [...newLeads, ...(p.marketingLeads || [])] }));
        onNotify(`Preview imported ${newLeads.length} prospects. Sign in to save permanently.`);
      } else {
        onOpenAuth();
        return;
      }
      setBulkRawText('');
      setShowBulkModal(false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Bulk lead import failed.');
    } finally {
      setImportingBulk(false);
    }
  };

  const handleSaveEditLead = async () => {
    if (!editingLead) return;
    try {
      if (token) {
        const res = await ispApi.updateMarketingLead(token, editingLead.id, {
          status: editStatus,
          remarks: editRemarks,
        });
        onNotify(res.message);
        onRefresh();
      } else if (onPreviewMutate) {
        onPreviewMutate((p) => ({
          ...p,
          marketingLeads: (p.marketingLeads || []).map((l) =>
            l.id === editingLead.id
              ? { ...l, status: editStatus, remarks: editRemarks, updatedAt: new Date().toISOString() }
              : l
          ),
        }));
        onNotify(`Preview updated ${editingLead.prospectName}.`);
      } else {
        onOpenAuth();
        return;
      }
      setEditingLead(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update lead.');
    }
  };

  const handleDeleteLead = async (lead: MarketingLead) => {
    try {
      if (token) {
        await ispApi.deleteMarketingLead(token, lead.id);
        onNotify(`Removed lead ${lead.prospectName}.`);
        onRefresh();
      } else if (onPreviewMutate) {
        onPreviewMutate((p) => ({
          ...p,
          marketingLeads: (p.marketingLeads || []).filter((l) => l.id !== lead.id),
        }));
        onNotify(`Preview removed ${lead.prospectName}.`);
      } else {
        onOpenAuth();
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleSendBulkSms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupervisor) {
      onNotify('Only Team Leaders, NOC Admins, or Head of Operations can launch Bulk SMS campaigns.');
      return;
    }
    if (matchedSmsLeads.length === 0) {
      onNotify('No prospect phone numbers match your target filters.');
      return;
    }
    setSendingSms(true);
    try {
      if (token) {
        const res = await ispApi.sendMarketingBulkSms(token, {
          campaignName: smsCampaignName.trim() || 'Month-End Promo Blast',
          template: smsTemplate.trim(),
          offerPrice: smsOfferPrice.trim(),
          targetPopId: smsTargetPop,
          targetStatusFilter: smsTargetStatus,
          unconvertedOnly: smsUnconvertedOnly,
          monthScope: smsMonthScope,
        });
        onNotify(res.message);
        onRefresh();
      } else if (onPreviewMutate) {
        const popObj = smsTargetPop === 'ALL' ? null : popStations.find((p) => p.id === smsTargetPop);
        const created: MarketingSmsCampaign = {
          id: `mcamp-prev-${Date.now()}`,
          campaignName: smsCampaignName.trim() || 'Month-End Promo Blast',
          template: smsTemplate.trim(),
          offerPrice: smsOfferPrice.trim(),
          targetPopId: smsTargetPop,
          targetPopLabel: popObj ? popObj.name : 'All POP Zones',
          targetStatusFilter: smsTargetStatus === 'ALL' ? 'All Unconverted' : smsTargetStatus,
          unconvertedOnly: smsUnconvertedOnly,
          monthScope: smsMonthScope === 'THIS_MONTH' ? currentMonthPrefix : 'All Time',
          recipientCount: matchedSmsLeads.length,
          deliveredCount: matchedSmsLeads.length,
          failedCount: 0,
          samplePreview: smsSamplePreview,
          sentBy: actorName,
          sentByRole: role,
          createdAt: new Date().toISOString(),
        };
        onPreviewMutate((p) => ({
          ...p,
          marketingCampaigns: [created, ...(p.marketingCampaigns || [])],
        }));
        onNotify(`Preview sent Month-End SMS to ${matchedSmsLeads.length} prospects. Sign in to persist.`);
      } else {
        onOpenAuth();
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Bulk SMS dispatch failed.');
    } finally {
      setSendingSms(false);
    }
  };

  const insertSmsVariable = (variable: string) => {
    setSmsTemplate((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${variable}`);
  };

  return (
    <div className="space-y-6">
      {/* Top Executive Header + Segmented Navigation Tabs */}
      <div className="noc-card flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#0d1526] p-5">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display text-base font-bold text-slate-100">
              POP Marketing &amp; Field Sales CRM
            </h2>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>
              {isSupervisor
                ? 'Full Team Oversight · Live GPS Trails, Lead Pipeline & Bulk SMS Blaster'
                : 'Field Marketing Executive Mobile Console · Spot Check-In & Lead Capture'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-cyan-300 tabular-nums">
              {analytics.totalCollected} Leads · {analytics.hotCount} Hot · {analytics.convertedCount} Activated
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#090d16] p-1">
          {(
            [
              { key: 'routes', label: 'GPS Check-In & Routes', icon: Route },
              { key: 'leads', label: 'Leads & CSV Upload', icon: Phone },
              { key: 'sms', label: 'Month-End Bulk SMS', icon: Send },
              { key: 'analytics', label: 'Funnel & Leaderboard', icon: BarChart3 },
              { key: 'promos', label: 'Promos & Commissions', icon: Tag },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: LIVE FIELD MARKETING ROUTE & GPS CHECK-IN TRACKER              */}
      {/* ===================================================================== */}
      {activeTab === 'routes' && (
        <div className="space-y-6">
          {/* Mobile-Ready Field Check-In Form */}
          <form
            onSubmit={handleSubmitCheckIn}
            className="noc-card rounded-xl border border-slate-800 bg-[#0d1526] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-100">
                  Check-In at Spot / Building (GPS Activity Log)
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Field officers tap Check-In on mobile to stamp exact Lat/Long, POP Zone, Building/Market, and dwell time onto the daily travel route.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoDetectGps}
                  disabled={detectingGps}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap"
                >
                  {detectingGps ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Crosshair className="h-3.5 w-3.5" />
                  )}
                  <span>{detectingGps ? 'Locating GPS...' : 'Capture My Current GPS'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowMiniPinMap((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
                >
                  <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                  <span>{showMiniPinMap ? 'Hide Pin Map' : 'Fine-Tune Pin'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {isSupervisor && marketingStaff.length > 0 && (
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Marketing Executive
                  </label>
                  <select
                    value={checkInExecId}
                    onChange={(e) => setCheckInExecId(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                  >
                    {marketingStaff.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Target POP Zone
                </label>
                <select
                  value={checkInPopId}
                  onChange={(e) => {
                    const nextPop = popStations.find((p) => p.id === e.target.value);
                    setCheckInPopId(e.target.value);
                    if (nextPop?.latitude && nextPop?.longitude) {
                      setCheckInLat(nextPop.latitude);
                      setCheckInLng(nextPop.longitude);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                >
                  {popStations.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.city || p.zone})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Building / Market / Spot Name *
                </label>
                <input
                  type="text"
                  required
                  value={checkInBuilding}
                  onChange={(e) => setCheckInBuilding(e.target.value)}
                  placeholder="e.g. Shah Ali Plaza / Green View Tower"
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Area / Block / Road
                </label>
                <input
                  type="text"
                  value={checkInArea}
                  onChange={(e) => setCheckInArea(e.target.value)}
                  placeholder="e.g. Mirpur-10 Block-C"
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  GPS Latitude / Longitude
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    step="0.000001"
                    value={checkInLat}
                    onChange={(e) => setCheckInLat(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-cyan-300 tabular-nums"
                  />
                  <input
                    type="number"
                    step="0.000001"
                    value={checkInLng}
                    onChange={(e) => setCheckInLng(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-cyan-300 tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Time Spent (Minutes)
                </label>
                <input
                  type="number"
                  min={5}
                  max={480}
                  value={checkInMinutes}
                  onChange={(e) => setCheckInMinutes(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Leads Collected Here
                </label>
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={checkInLeadsCount}
                  onChange={(e) => setCheckInLeadsCount(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-1">
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Field Notes
                </label>
                <input
                  type="text"
                  value={checkInNotes}
                  onChange={(e) => setCheckInNotes(e.target.value)}
                  placeholder="e.g. Met caretaker, 12 flats ready"
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>
            </div>

            {showMiniPinMap && (
              <div className="pt-1">
                <MiniGpsMapPicker
                  latitude={checkInLat}
                  longitude={checkInLng}
                  pinLabel={checkInBuilding || checkInArea || 'Check-In Spot'}
                  onChange={(la, ln) => {
                    setCheckInLat(la);
                    setCheckInLng(ln);
                  }}
                />
              </div>
            )}

            <div className="flex items-center justify-end">
              <button
                type="submit"
                disabled={savingCheckIn}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-60 whitespace-nowrap"
              >
                <MapPin className="h-4 w-4" />
                <span>{savingCheckIn ? 'Recording GPS Check-In...' : 'Check-In at Spot / Building'}</span>
              </button>
            </div>
          </form>

          {/* Filter Bar for Team Leader & Head Oversight */}
          <div className="noc-card flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0d1526] px-5 py-3.5">
            <div className="text-xs font-semibold text-slate-200">
              Filter Field Travel Routes &amp; Activity Logs
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isSupervisor && (
                <select
                  value={routeExecFilter}
                  onChange={(e) => setRouteExecFilter(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-1.5 text-xs text-slate-100"
                >
                  <option value="ALL">All Marketing Executives</option>
                  {marketingStaff.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.fullName}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={routePopFilter}
                onChange={(e) => setRoutePopFilter(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-1.5 text-xs text-slate-100"
              >
                <option value="ALL">All POP Zones</option>
                {popStations.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <select
                value={routeDateFilter}
                onChange={(e) => setRouteDateFilter(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-1.5 font-mono text-xs text-slate-100"
              >
                <option value="ALL">All Dates</option>
                {availableDates.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <MarketingRouteMap
            checkIns={checkIns}
            popStations={popStations}
            selectedDate={routeDateFilter}
            selectedExecId={routeExecFilter}
            selectedPopId={routePopFilter}
          />
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: DAILY LEAD & PHONE COLLECTION + BULK EXCEL/CSV UPLOAD          */}
      {/* ===================================================================== */}
      {activeTab === 'leads' && (
        <div className="space-y-6">
          {/* Quick Single Lead Entry Form */}
          <form
            onSubmit={handleSubmitLead}
            className="noc-card rounded-xl border border-slate-800 bg-[#0d1526] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-100">
                  Quick Prospect Lead &amp; Phone Number Entry
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Automatic BD phone duplicate checker prevents double entry and auto-links newly created PPPoE/Corporate subscribers.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canUploadCsv && (
                  <>
                    <button
                      type="button"
                      onClick={handleDownloadCsvTemplate}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5 text-cyan-400" />
                      <span>Excel/CSV Template</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBulkModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Bulk Excel / CSV Upload</span>
                    </button>
                  </>
                )}
                {!canAddLeads && (
                  <span className="rounded-lg border border-amber-500/35 bg-amber-950/30 px-2.5 py-1.5 font-mono text-[11px] text-amber-300">
                    Lead Entry Locked by Team Leader
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Prospect Name *
                </label>
                <input
                  type="text"
                  required
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  placeholder="e.g. Md. Tariqul Islam"
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Mobile Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={leadPhone}
                  onChange={(e) => setLeadPhone(e.target.value)}
                  placeholder="01711-XXXXXX"
                  className={`w-full rounded-lg border bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100 ${
                    livePhoneCheck?.dupLead
                      ? 'border-rose-500'
                      : livePhoneCheck?.existingSub
                        ? 'border-emerald-500'
                        : 'border-slate-700'
                  }`}
                />
                {livePhoneCheck?.dupLead && (
                  <div className="mt-1 flex items-center gap-1 text-[11px] text-rose-400">
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                    <span>Duplicate! Already collected by {livePhoneCheck.dupLead.collectedByName.split('(')[0]}</span>
                  </div>
                )}
                {!livePhoneCheck?.dupLead && livePhoneCheck?.existingSub && (
                  <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-400">
                    <CheckCircle2 className="h-3 w-3 shrink-0" />
                    <span>Matches active customer {livePhoneCheck.existingSub.userId} (will auto-mark Converted)</span>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Target POP Zone *
                </label>
                <select
                  value={leadPopId}
                  onChange={(e) => setLeadPopId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                >
                  {popStations.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Nearest Splitter Box (Optional)
                </label>
                <select
                  value={leadSplitterId}
                  onChange={(e) => setLeadSplitterId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                >
                  <option value="">-- Select Splitter Box --</option>
                  {splitters.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.code} · {sp.locationAddress} ({sp.totalPorts - sp.usedPorts}/{sp.totalPorts} free)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Current ISP (if any)
                </label>
                <input
                  type="text"
                  value={leadCurrentIsp}
                  onChange={(e) => setLeadCurrentIsp(e.target.value)}
                  placeholder="e.g. AmberIT / Link3 / None"
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Interest Level / Status
                </label>
                <select
                  value={leadStatus}
                  onChange={(e) => setLeadStatus(e.target.value as MarketingLeadStatus)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                >
                  {LEAD_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Building / Flat Address
                </label>
                <input
                  type="text"
                  value={leadAddress}
                  onChange={(e) => setLeadAddress(e.target.value)}
                  placeholder="e.g. House 14, Flat 6B, Road 5"
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Desired Package (Mbps)
                </label>
                <input
                  type="number"
                  min={5}
                  max={10000}
                  value={leadDesiredMbps}
                  onChange={(e) => setLeadDesiredMbps(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Detailed Remarks / Follow-Up Note
                </label>
                <input
                  type="text"
                  value={leadRemarks}
                  onChange={(e) => setLeadRemarks(e.target.value)}
                  placeholder="e.g. Using rival ISP, contract ends 25th, wants 20 Mbps with free ONU"
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>
              <button
                type="submit"
                disabled={savingLead || Boolean(livePhoneCheck?.dupLead)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-5 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>{savingLead ? 'Saving Lead...' : 'Save Collected Lead'}</span>
              </button>
            </div>
          </form>

          {/* Collected Leads & Remarks Directory */}
          <div className="noc-card rounded-xl border border-slate-800 bg-[#0d1526] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-100">
                  Collected Prospects Directory ({filteredLeads.length})
                </h3>
                <p className="text-xs text-slate-400">
                  Filter by POP, Executive, or Interest Status; click Activate to open Add Customer and auto-convert.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                  <input
                    type="text"
                    value={leadSearch}
                    onChange={(e) => setLeadSearch(e.target.value)}
                    placeholder="Search name, phone, ISP, remark..."
                    className="w-56 rounded-lg border border-slate-700 bg-[#090d16] py-1.5 pl-8 pr-3 text-xs text-slate-100"
                  />
                </div>
                <select
                  value={leadPopFilter}
                  onChange={(e) => setLeadPopFilter(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1.5 text-xs text-slate-100"
                >
                  <option value="ALL">All POPs</option>
                  {popStations.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <select
                  value={leadStatusFilter}
                  onChange={(e) => setLeadStatusFilter(e.target.value as 'ALL' | MarketingLeadStatus)}
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1.5 text-xs text-slate-100"
                >
                  <option value="ALL">All Statuses</option>
                  {LEAD_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                {isSupervisor && (
                  <select
                    value={leadExecFilter}
                    onChange={(e) => setLeadExecFilter(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    <option value="ALL">All Officers</option>
                    {marketingStaff.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.fullName.split('(')[0].trim()}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 pr-3 font-medium">Prospect &amp; Phone</th>
                    <th className="py-2.5 pr-3 font-medium">Target POP / Splitter</th>
                    <th className="py-2.5 pr-3 font-medium">Current ISP &amp; Interest</th>
                    <th className="py-2.5 pr-3 font-medium">Remarks &amp; Field Officer</th>
                    <th className="py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredLeads.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-800/30">
                      <td className="py-3 pr-3 align-top">
                        <div className="font-semibold text-slate-100">{l.prospectName}</div>
                        <div className="mt-0.5 font-mono text-cyan-300 tabular-nums">{l.phone}</div>
                        {l.buildingAddress && (
                          <div className="mt-0.5 text-[11px] text-slate-500">{l.buildingAddress}</div>
                        )}
                      </td>
                      <td className="py-3 pr-3 align-top">
                        <div className="font-medium text-slate-200">{l.targetPopName}</div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                          {l.splitterBoxCode ? `Box ${l.splitterBoxCode}` : 'General POP Zone'}
                          {l.desiredSpeedMbps ? ` · Wants ${l.desiredSpeedMbps} Mbps` : ''}
                        </div>
                      </td>
                      <td className="py-3 pr-3 align-top">
                        <div className={`font-semibold ${statusTextClass(l.status)}`}>{l.status}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          Current ISP: {l.currentIsp || 'None'}
                        </div>
                        {l.convertedUserId && (
                          <div className="mt-0.5 font-mono text-[11px] font-bold text-emerald-400">
                            Activated ID: {l.convertedUserId}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-3 align-top max-w-xs">
                        <div className="text-slate-300">{l.remarks || '—'}</div>
                        <div className="mt-1 font-mono text-[10px] text-slate-500">
                          {l.collectedByName.split('(')[0].trim()} · {l.collectedDate}
                        </div>
                      </td>
                      <td className="py-3 text-right align-top">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {onActivateLeadAsSubscriber && l.status !== 'Converted' && (role === 'system' || role === 'admin') && (
                            <button
                              type="button"
                              onClick={() => onActivateLeadAsSubscriber(l)}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 whitespace-nowrap"
                              title="Open Add Customer prefilled with this prospect to auto-convert"
                            >
                              <UserPlus className="h-3 w-3" />
                              <span>Activate Line</span>
                            </button>
                          )}
                          {canEditRemarks && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingLead(l);
                                setEditStatus(l.status);
                                setEditRemarks(l.remarks);
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
                            >
                              <Edit3 className="h-3 w-3" />
                              <span>Edit</span>
                            </button>
                          )}
                          {isSupervisor && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteLead(l)}
                              className="rounded-md border border-rose-500/35 bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/20"
                              title="Delete Lead"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredLeads.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                        No collected leads match the active filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: MONTH-END 1-CLICK BULK SMS CAMPAIGN ENGINE                     */}
      {/* ===================================================================== */}
      {activeTab === 'sms' && (
        <div className="space-y-6">
          {!canSendBulkSms && (
            <div className="flex items-center gap-3 rounded-xl border border-amber-500/35 bg-amber-950/30 px-4 py-3 text-xs text-amber-200">
              <Lock className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Your Marketing Executive account does not currently have the{' '}
                <strong>Send Bulk SMS</strong> permission enabled by your Marketing Team Leader. You can review sent campaign delivery logs below.
              </span>
            </div>
          )}

          {canSendBulkSms && (
            <form
              onSubmit={handleSendBulkSms}
              className="noc-card rounded-xl border border-slate-800 bg-[#0d1526] p-5 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-100">
                    Month-End 1-Click Bulk SMS Blaster (Targeted Lead Campaigns)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Filter collected numbers by POP, Interest Level, or Unconverted status and dispatch personalized promo offers.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {SMS_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setSmsCampaignName(preset.name);
                        setSmsOfferPrice(preset.offer);
                        setSmsTemplate(preset.text);
                      }}
                      className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-300 hover:border-cyan-500/50 whitespace-nowrap"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Audience Targeting Controls */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Target POP Zone
                  </label>
                  <select
                    value={smsTargetPop}
                    onChange={(e) => setSmsTargetPop(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                  >
                    <option value="ALL">All POP Zones</option>
                    {popStations.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Lead Interest Segment
                  </label>
                  <select
                    value={smsTargetStatus}
                    onChange={(e) => setSmsTargetStatus(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                  >
                    <option value="ALL">All Unconverted Statuses</option>
                    <option value="Hot Lead — Ready to Take Line">Hot Leads Only</option>
                    <option value="Warm — Next Month">Warm — Next Month</option>
                    <option value="Cold / Not Interested">Cold / Re-engagement</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Collection Period
                  </label>
                  <select
                    value={smsMonthScope}
                    onChange={(e) => setSmsMonthScope(e.target.value as 'THIS_MONTH' | 'ALL_TIME')}
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                  >
                    <option value="THIS_MONTH">This Month ({currentMonthPrefix})</option>
                    <option value="ALL_TIME">All Collected Numbers</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <label className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-200">
                    <span>Exclude Already Converted</span>
                    <input
                      type="checkbox"
                      checked={smsUnconvertedOnly}
                      onChange={(e) => setSmsUnconvertedOnly(e.target.checked)}
                      className="h-4 w-4 accent-cyan-500"
                    />
                  </label>
                </div>
              </div>

              {/* Campaign Details & Template Variables */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-7">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                        Campaign Name
                      </label>
                      <input
                        type="text"
                        required
                        value={smsCampaignName}
                        onChange={(e) => setSmsCampaignName(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                        Promo Price Variable (&#123;offer_price&#125;)
                      </label>
                      <input
                        type="text"
                        value={smsOfferPrice}
                        onChange={(e) => setSmsOfferPrice(e.target.value)}
                        placeholder="৳500/mo (25 Mbps)"
                        className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-emerald-300"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[11px] font-semibold text-slate-400">
                        SMS Message Body (Insert Dynamic Variables)
                      </label>
                      <div className="flex items-center gap-1.5">
                        {['{name}', '{pop_area}', '{offer_price}'].map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => insertSmsVariable(v)}
                            className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-300 hover:bg-cyan-500/20"
                          >
                            + {v}
                          </button>
                        ))}
                      </div>
                    </div>
                    <textarea
                      rows={4}
                      required
                      value={smsTemplate}
                      onChange={(e) => setSmsTemplate(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                    <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-slate-400 tabular-nums">
                      <span>
                        Encoding: {smsMetrics.hasUnicode ? 'Unicode (Bangla/৳)' : 'GSM-7'} ·{' '}
                        {smsMetrics.len} chars ({smsMetrics.parts} SMS segment{smsMetrics.parts > 1 ? 's' : ''})
                      </span>
                      <span className="text-cyan-300">
                        Est. Credits: {matchedSmsLeads.length * smsMetrics.parts}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Live Audience Summary & SMS Handset Preview */}
                <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#090f1d] p-4 lg:col-span-5 space-y-3">
                  <div>
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                      <span className="text-xs font-bold text-slate-200">Live Personalized Preview</span>
                      <span className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                        {matchedSmsLeads.length} Recipients Matched
                      </span>
                    </div>
                    <div className="mt-3 rounded-lg border border-slate-800 bg-[#0d1526] p-3 text-xs leading-relaxed text-slate-200">
                      {smsSamplePreview}
                    </div>
                    {matchedSmsLeads.length > 0 && (
                      <div className="mt-3 text-[11px] text-slate-400">
                        Recipients include:{' '}
                        <span className="text-slate-200">
                          {matchedSmsLeads
                            .slice(0, 4)
                            .map((m) => `${m.prospectName} (${m.phone})`)
                            .join(', ')}
                          {matchedSmsLeads.length > 4 ? ` +${matchedSmsLeads.length - 4} more` : ''}
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={sendingSms || matchedSmsLeads.length === 0}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    <span>
                      {sendingSms
                        ? 'Dispatching Bulk SMS...'
                        : `Send 1-Click Promo SMS to ${matchedSmsLeads.length} Prospect${matchedSmsLeads.length === 1 ? '' : 's'}`}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Campaign Delivery Report Log */}
          <div className="noc-card rounded-xl border border-slate-800 bg-[#0d1526] p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-cyan-400" />
                <h3 className="font-display text-sm font-bold text-slate-100">
                  Bulk SMS Campaign Delivery Report Log
                </h3>
              </div>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {campaigns.length} campaigns
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 pr-3 font-medium">Campaign &amp; Target Audience</th>
                    <th className="py-2.5 pr-3 font-medium">Rendered Message Sample</th>
                    <th className="py-2.5 pr-3 font-medium text-right">Delivered / Sent</th>
                    <th className="py-2.5 text-right font-medium">Dispatched By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {campaigns.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-800/30">
                      <td className="py-3 pr-3 align-top">
                        <div className="font-semibold text-slate-100">{c.campaignName}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {c.targetPopLabel} · {c.targetStatusFilter} · {c.monthScope}
                        </div>
                      </td>
                      <td className="py-3 pr-3 align-top max-w-md text-slate-300">
                        {c.samplePreview}
                      </td>
                      <td className="py-3 pr-3 align-top text-right font-mono tabular-nums">
                        <div className="font-bold text-emerald-400">
                          {c.deliveredCount} / {c.recipientCount}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {c.failedCount > 0 ? `${c.failedCount} failed` : '100% delivered'}
                        </div>
                      </td>
                      <td className="py-3 align-top text-right">
                        <div className="font-medium text-slate-200">{c.sentBy}</div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {new Date(c.createdAt).toLocaleString()}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: MONTHLY SALES CONVERSION & FUNNEL ANALYTICS DASHBOARD          */}
      {/* ===================================================================== */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          {/* Executive KPI Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="noc-card rounded-xl border border-slate-800 bg-[#0d1526] p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Total Numbers Collected (This Month)</span>
                <Users className="h-4 w-4 text-cyan-400" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
                {analytics.totalCollected}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                Across {analytics.popBreakdown.length} active POP zones
              </div>
            </div>

            <div className="noc-card rounded-xl border border-slate-800 bg-[#0d1526] p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Hot Prospects (সম্ভাব্য লাইন নেওয়ার মতো)</span>
                <Flame className="h-4 w-4 text-amber-400" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-amber-300 tabular-nums">
                {analytics.hotCount}
              </div>
              <div className="mt-1 text-[11px] text-amber-300/80">
                Ready for same-week FTTH drop · {analytics.warmCount} warm next month
              </div>
            </div>

            <div className="noc-card rounded-xl border border-slate-800 bg-[#0d1526] p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Total New IDs Activated (মাস শেষে মোট নতুন আইডি)</span>
                <UserCheck className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                {analytics.convertedCount}
              </div>
              <div className="mt-1 text-[11px] text-emerald-400/85">
                Auto-verified via Add Customer phone match
              </div>
            </div>

            <div className="noc-card rounded-xl border border-slate-800 bg-[#0d1526] p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Monthly Sales Conversion Rate</span>
                <Award className="h-4 w-4 text-cyan-400" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
                {analytics.conversionPct}%
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                Top POP: {analytics.popBreakdown[0]?.popName || 'N/A'}
              </div>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="noc-card rounded-xl border border-slate-800 bg-[#0d1526] p-5 lg:col-span-5">
              <h3 className="font-display text-sm font-bold text-slate-100">
                Monthly Lead-to-Activation Sales Funnel
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Collected field numbers progressing into verified new PPPoE / Corporate IDs
              </p>
              <div className="mt-4 h-[250px]">
                <canvas ref={funnelCanvasRef} />
              </div>
            </div>

            <div className="noc-card rounded-xl border border-slate-800 bg-[#0d1526] p-5 lg:col-span-7">
              <h3 className="font-display text-sm font-bold text-slate-100">
                POP-Wise Lead Collection vs Actual New IDs Activated
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Compare which POP zone delivers the highest real subscriber activations
              </p>
              <div className="mt-4 h-[250px]">
                <canvas ref={popSalesCanvasRef} />
              </div>
            </div>
          </div>

          {/* Executive Sales Leaderboard & POP Breakdown */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="noc-card rounded-xl border border-slate-800 bg-[#0d1526] p-5 lg:col-span-7">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-amber-400" />
                  <h3 className="font-display text-sm font-bold text-slate-100">
                    Marketing Executive Leaderboard
                  </h3>
                </div>
                <span className="text-xs text-slate-400">Ranked by Activated IDs</span>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3 font-medium">Rank &amp; Officer</th>
                      <th className="py-2 pr-3 font-medium text-right">Collected</th>
                      <th className="py-2 pr-3 font-medium text-right">Hot Leads</th>
                      <th className="py-2 pr-3 font-medium text-right">Activated IDs</th>
                      <th className="py-2 pr-3 font-medium text-right">Conv. %</th>
                      <th className="py-2 text-right font-medium">Field Visits</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {analytics.leaderboard.map((row, idx) => (
                      <tr key={row.id} className="hover:bg-slate-800/30">
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-mono text-xs font-bold tabular-nums ${
                                idx === 0
                                  ? 'text-amber-300'
                                  : idx === 1
                                    ? 'text-cyan-300'
                                    : 'text-slate-400'
                              }`}
                            >
                              #{idx + 1}
                            </span>
                            <span className="font-semibold text-slate-100">{row.name}</span>
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono text-slate-200 tabular-nums">
                          {row.collected}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono text-amber-300 tabular-nums">
                          {row.hot}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono font-bold text-emerald-400 tabular-nums">
                          {row.converted}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono font-semibold text-cyan-300 tabular-nums">
                          {row.convRate}%
                        </td>
                        <td className="py-2.5 text-right font-mono text-slate-400 tabular-nums">
                          {row.spotsVisited} spots ({row.kmCovered} km)
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="noc-card rounded-xl border border-slate-800 bg-[#0d1526] p-5 lg:col-span-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="font-display text-sm font-bold text-slate-100">
                  POP Sales Performance Summary
                </h3>
                <span className="text-xs text-slate-400">Highest Sales First</span>
              </div>
              <div className="mt-3 space-y-3">
                {analytics.popBreakdown.map((pop) => (
                  <div
                    key={pop.popId}
                    className="rounded-lg border border-slate-800 bg-[#090f1d] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-100">{pop.popName}</span>
                      <span className="font-mono font-bold text-emerald-400 tabular-nums">
                        {pop.converted} New IDs ({pop.convRate}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-emerald-500"
                        style={{ width: `${Math.min(100, Math.max(8, pop.convRate))}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
                      <span>Collected: {pop.collected}</span>
                      <span className="text-amber-300">Hot Prospects: {pop.hot}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'promos' && (
        <MarketingPromoCommissionPanel
          token={token}
          leaderboard={analytics.leaderboard}
          isSupervisor={isSupervisor}
          onNotify={onNotify}
        />
      )}

      {/* BULK EXCEL / CSV UPLOAD MODAL */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-700 bg-[#0d1526] text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
                <h3 className="font-display text-sm font-bold">
                  Bulk Excel / CSV Lead Importer (Auto Duplicate Checker)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload CSV / TSV File</span>
                    <input
                      type="file"
                      accept=".csv,.tsv,.txt"
                      onChange={handleBulkFileUpload}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleDownloadCsvTemplate}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
                  >
                    <Download className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Download Template</span>
                  </button>
                </div>

                <select
                  value={bulkDefaultPopId}
                  onChange={(e) => setBulkDefaultPopId(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                >
                  {popStations.map((p) => (
                    <option key={p.id} value={p.id}>
                      Default POP: {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Or Paste Rows Directly from Microsoft Excel / Google Sheets (Name, Phone, POP, Splitter, Current ISP, Status, Remarks)
                </label>
                <textarea
                  rows={5}
                  value={bulkRawText}
                  onChange={(e) => setBulkRawText(e.target.value)}
                  placeholder={'Kamal Uddin, 01711-554422, Mirpur-10 Core POP, SPL-M10-A, Local Net, Hot Lead — Ready to Take Line, Wants 30 Mbps'}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] p-3 font-mono text-xs text-slate-100"
                />
              </div>

              {bulkParsedRows.length > 0 && (
                <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-xs">
                    <span className="font-semibold text-slate-200">
                      Parsed Preview ({bulkParsedRows.length} rows)
                    </span>
                    <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
                      <span className="text-emerald-400">
                        Valid New: {bulkParsedRows.filter((r) => r.isValid && !r.isDuplicate).length}
                      </span>
                      <span className="text-amber-400">
                        Duplicates: {bulkParsedRows.filter((r) => r.isDuplicate).length}
                      </span>
                      <span className="text-rose-400">
                        Invalid: {bulkParsedRows.filter((r) => !r.isValid).length}
                      </span>
                    </div>
                  </div>
                  <div className="max-h-36 overflow-y-auto divide-y divide-slate-800/70 text-[11px]">
                    {bulkParsedRows.slice(0, 12).map((row, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 py-1.5">
                        <span className="truncate text-slate-200">
                          {row.prospectName || '(No Name)'} ·{' '}
                          <span className="font-mono text-cyan-300">{row.phone || '(No Phone)'}</span>
                        </span>
                        <span
                          className={`shrink-0 font-mono font-semibold ${
                            !row.isValid
                              ? 'text-rose-400'
                              : row.isDuplicate
                                ? 'text-amber-400'
                                : 'text-emerald-400'
                          }`}
                        >
                          {!row.isValid ? 'Invalid' : row.isDuplicate ? 'Duplicate (Skip)' : 'Ready'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBulkModal(false)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={
                    importingBulk ||
                    bulkParsedRows.filter((r) => r.isValid && !r.isDuplicate).length === 0
                  }
                  onClick={() => void handleCommitBulkImport()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>
                    {importingBulk
                      ? 'Importing...'
                      : `Import ${bulkParsedRows.filter((r) => r.isValid && !r.isDuplicate).length} Valid Leads`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* INLINE EDIT LEAD MODAL */}
      {editingLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0d1526] p-5 text-slate-100 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-sm font-bold">{editingLead.prospectName}</h3>
                <p className="font-mono text-xs text-cyan-300">{editingLead.phone}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingLead(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Lead Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as MarketingLeadStatus)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                >
                  {LEAD_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Remarks / Follow-up Notes
                </label>
                <textarea
                  rows={3}
                  value={editRemarks}
                  onChange={(e) => setEditRemarks(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingLead(null)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSaveEditLead()}
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
