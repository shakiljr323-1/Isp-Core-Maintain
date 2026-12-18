import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  IigB2bQuoteInquiry,
  IigPopLatencyItem,
  IigSectionConfig,
  IigServicePackageItem,
  LiveTvCategory,
  LiveTvChannelItem,
} from '../types';

export type CloudSuiteCollection =
  | 'ispTenants'
  | 'corporateAccounts'
  | 'nttnLinks'
  | 'fieldWorkOrders'
  | 'tvCustomChannels'
  | 'tvViewerPrefs'
  | 'iigServices'
  | 'iigPopLatencies'
  | 'iigQuoteRequests'
  | 'iigSectionConfig';

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `doc-${Date.now()}`;
}

export async function listCloudSuiteRecords<T extends Record<string, unknown>>(
  collectionName: CloudSuiteCollection
): Promise<Array<T & { id: string }>> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const q = query(
      collection(db, collectionName),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as T),
      id: d.id,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

function clampMin(value: string, minLen: number, maxLen: number, fallback: string): string {
  const trimmed = String(value || '').trim().slice(0, maxLen);
  if (trimmed.length >= minLen) return trimmed;
  return fallback.slice(0, maxLen);
}

export async function upsertCloudIspTenant(payload: {
  id: string;
  brandName: string;
  customDomain: string;
  accentColor: string;
  btrcLicenseNo: string;
  invoiceHeader: string;
  licenseTier: 'Regional ISP' | 'National ISP' | 'Carrier NISP';
  maxSubscribers: number;
  maxPops: number;
  licenseKey: string;
  status: 'Active' | 'Trial' | 'Suspended';
  expiresAt: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const docId = sanitizeDocId(payload.id);
  const ref = doc(db, 'ispTenants', docId);
  const path = `ispTenants/${docId}`;
  const mutableFields = {
    brandName: clampMin(payload.brandName, 2, 100, 'ISP Tenant'),
    customDomain: String(payload.customDomain || '').trim().slice(0, 140),
    accentColor: /^#[0-9a-fA-F]{6}$/.test(payload.accentColor) ? payload.accentColor : '#06b6d4',
    btrcLicenseNo: String(payload.btrcLicenseNo || '').trim().slice(0, 80),
    invoiceHeader: String(payload.invoiceHeader || '').trim().slice(0, 180),
    licenseTier: payload.licenseTier,
    maxSubscribers: Math.max(100, Math.min(5000000, Math.round(payload.maxSubscribers))),
    maxPops: Math.max(1, Math.min(5000, Math.round(payload.maxPops))),
    licenseKey: clampMin(payload.licenseKey, 8, 80, 'FC-LICENSE-0001'),
    status: payload.status,
    expiresAt: clampMin(payload.expiresAt, 8, 32, '2027-12-31'),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        ...mutableFields,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudCorporateAccount(payload: {
  id: string;
  companyName: string;
  industry: string;
  circuitId: string;
  committedMbps: number;
  burstableMbps: number;
  p95Mbps: number;
  slaTargetPct: number;
  currentUptimePct: number;
  branchesCount: number;
  monthlyBdt: number;
  status: 'Active' | 'Degraded' | 'Maintenance';
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const docId = sanitizeDocId(payload.id);
  const ref = doc(db, 'corporateAccounts', docId);
  const path = `corporateAccounts/${docId}`;
  const mutableFields = {
    companyName: clampMin(payload.companyName, 2, 120, 'Corporate Client'),
    industry: String(payload.industry || '').trim().slice(0, 60),
    committedMbps: Math.max(1, Math.min(1000000, Number(payload.committedMbps))),
    burstableMbps: Math.max(1, Math.min(1000000, Number(payload.burstableMbps))),
    p95Mbps: Math.max(0, Math.min(1000000, Number(payload.p95Mbps))),
    slaTargetPct: Math.max(90, Math.min(100, Number(payload.slaTargetPct))),
    currentUptimePct: Math.max(0, Math.min(100, Number(payload.currentUptimePct))),
    branchesCount: Math.max(1, Math.min(5000, Math.round(payload.branchesCount))),
    monthlyBdt: Math.max(0, Math.min(500000000, Math.round(payload.monthlyBdt))),
    status: payload.status,
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        ...mutableFields,
        circuitId: clampMin(payload.circuitId, 2, 64, 'DIA-CKT-01'),
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudNttnLink(payload: {
  id: string;
  vendor: 'Summit' | 'Fiber@Home' | 'Bahon' | 'BTCL' | 'IIG';
  circuitCode: string;
  popName: string;
  capacityGbps: number;
  monthlyCostBdt: number;
  popRevenueBdt: number;
  invoiceRef: string;
  reconciliationStatus: 'Matched' | 'Disputed' | 'Pending';
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const docId = sanitizeDocId(payload.id);
  const ref = doc(db, 'nttnLinks', docId);
  const path = `nttnLinks/${docId}`;
  const mutableFields = {
    vendor: payload.vendor,
    circuitCode: clampMin(payload.circuitCode, 2, 80, 'NTTN-CKT-01'),
    popName: clampMin(payload.popName, 2, 80, 'Dhaka PoP'),
    capacityGbps: Math.max(0.1, Math.min(10000, Number(payload.capacityGbps))),
    monthlyCostBdt: Math.max(0, Math.min(500000000, Math.round(payload.monthlyCostBdt))),
    popRevenueBdt: Math.max(0, Math.min(500000000, Math.round(payload.popRevenueBdt))),
    invoiceRef: String(payload.invoiceRef || '').trim().slice(0, 80),
    reconciliationStatus: payload.reconciliationStatus,
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        ...mutableFields,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudFieldWorkOrder(payload: {
  id: string;
  ticketCode: string;
  technicianName: string;
  targetName: string;
  zone: string;
  taskType: 'Fiber Cut Restore' | 'New ONU Install' | 'Splitter Swap' | 'POP Power Check';
  onuMac: string;
  splitterPort: string;
  gpsCoords: string;
  status: 'Assigned' | 'In Progress' | 'Completed';
  notes: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const docId = sanitizeDocId(payload.id);
  const ref = doc(db, 'fieldWorkOrders', docId);
  const path = `fieldWorkOrders/${docId}`;
  const mutableUpdateFields = {
    onuMac: String(payload.onuMac || '').trim().slice(0, 32),
    splitterPort: String(payload.splitterPort || '').trim().slice(0, 32),
    gpsCoords: String(payload.gpsCoords || '').trim().slice(0, 64),
    status: payload.status,
    notes: String(payload.notes || '').trim().slice(0, 500),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      if (existingSnap.data()?.status === 'Completed') {
        return;
      }
      await updateDoc(ref, mutableUpdateFields);
    } else {
      await setDoc(ref, {
        ticketCode: clampMin(payload.ticketCode, 2, 48, 'FWO-001'),
        technicianName: clampMin(payload.technicianName, 2, 80, 'Field Engineer'),
        targetName: clampMin(payload.targetName, 2, 120, 'Zone Link'),
        zone: String(payload.zone || '').trim().slice(0, 80),
        taskType: payload.taskType,
        ...mutableUpdateFields,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudSuiteRecord(
  collectionName: CloudSuiteCollection,
  docId: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const cleanId = sanitizeDocId(docId);
  const path = `${collectionName}/${cleanId}`;
  try {
    await deleteDoc(doc(db, collectionName, cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listCloudTvCustomChannels(): Promise<LiveTvChannelItem[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const q = query(
      collection(db, 'tvCustomChannels'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        channelNo: Number(data.channelNo) || 501,
        name: String(data.name || 'Custom Channel'),
        category: (data.category as LiveTvCategory) || 'Custom',
        logoUrl: data.logoUrl ? String(data.logoUrl) : undefined,
        streamUrl: String(data.streamUrl || ''),
        quality: (data.quality as LiveTvChannelItem['quality']) || 'FHD 1080p',
        currentProgram: String(data.currentProgram || 'Cloud Synced Channel'),
        nextProgram: String(data.nextProgram || '24/7 Live Feed'),
        isOnline: true,
        language: String(data.language || 'English · Bangla'),
        addedAt: new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tvCustomChannels');
  }
}

export async function upsertCloudTvCustomChannel(channel: LiveTvChannelItem): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  if (!/^https?:\/\//i.test(channel.streamUrl)) return;
  const docId = sanitizeDocId(channel.id);
  const ref = doc(db, 'tvCustomChannels', docId);
  const path = `tvCustomChannels/${docId}`;
  const mutableFields = {
    channelNo: Math.max(1, Math.min(99999, Math.round(Number(channel.channelNo) || 501))),
    name: clampMin(channel.name, 1, 72, 'Custom Channel'),
    category: channel.category,
    logoUrl: (channel.logoUrl || '').trim().slice(0, 500),
    streamUrl: channel.streamUrl.trim().slice(0, 1024),
    quality: channel.quality,
    currentProgram: (channel.currentProgram || 'Cloud Synced Channel').trim().slice(0, 80),
    nextProgram: (channel.nextProgram || '24/7 Live Feed').trim().slice(0, 80),
    language: (channel.language || 'English · Bangla').trim().slice(0, 40),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        ...mutableFields,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudTvCustomChannel(channelId: string): Promise<void> {
  return deleteCloudSuiteRecord('tvCustomChannels', channelId);
}

export interface CloudTvViewerPrefs {
  favoriteIds: string[];
  lastChannelId: string;
  volume: number;
}

export async function getCloudTvViewerPrefs(): Promise<CloudTvViewerPrefs | null> {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  const docId = sanitizeDocId(uid);
  const path = `tvViewerPrefs/${docId}`;
  try {
    const snap = await getDoc(doc(db, 'tvViewerPrefs', docId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      favoriteIds: Array.isArray(data.favoriteIds) ? data.favoriteIds.map(String).slice(0, 100) : [],
      lastChannelId: String(data.lastChannelId || ''),
      volume: Number.isFinite(Number(data.volume)) ? Math.max(0, Math.min(100, Number(data.volume))) : 80,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function upsertCloudTvViewerPrefs(prefs: CloudTvViewerPrefs): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const docId = sanitizeDocId(uid);
  const ref = doc(db, 'tvViewerPrefs', docId);
  const path = `tvViewerPrefs/${docId}`;
  const mutableFields = {
    favoriteIds: prefs.favoriteIds.slice(0, 100).map((s) => String(s).slice(0, 128)),
    lastChannelId: String(prefs.lastChannelId || '').slice(0, 128),
    volume: Math.max(0, Math.min(100, Math.round(Number(prefs.volume) || 80))),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        ...mutableFields,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudIigService(service: IigServicePackageItem): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const docId = sanitizeDocId(service.id);
  const ref = doc(db, 'iigServices', docId);
  const path = `iigServices/${docId}`;
  const cleanedSpecs = (service.specs || [])
    .slice(0, 8)
    .map((s) => String(s || '').trim().slice(0, 180))
    .filter(Boolean);
  const mutableFields = {
    title: clampMin(service.title, 2, 90, 'IIG Service'),
    subtitle: clampMin(service.subtitle, 2, 220, 'Carrier Service'),
    iconKey: service.iconKey,
    accentColor: service.accentColor,
    specs: cleanedSpecs.length > 0 ? cleanedSpecs : ['Carrier-grade IIG route'],
    tierLabel: String(service.tierLabel || '').trim().slice(0, 48),
    slaCommitment: String(service.slaCommitment || '').trim().slice(0, 48),
    sortOrder: Math.max(1, Math.min(999, Math.round(Number(service.sortOrder) || 1))),
    isActive: Boolean(service.isActive),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        ...mutableFields,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudIigPopLatency(pop: IigPopLatencyItem): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const docId = sanitizeDocId(pop.id);
  const ref = doc(db, 'iigPopLatencies', docId);
  const path = `iigPopLatencies/${docId}`;
  const latencyMs = Math.max(1, Math.min(1000, Math.round(Number(pop.avgLatencyMs) || 35)));
  const mutableFields = {
    popName: clampMin(pop.popName, 2, 80, 'PoP'),
    facility: clampMin(pop.facility, 2, 140, 'Data Center'),
    routeType: clampMin(pop.routeType, 2, 90, 'Submarine'),
    routeCategory: pop.routeCategory,
    backupPath: String(pop.backupPath || '').trim().slice(0, 120),
    avgLatencyMs: latencyMs,
    avgLatency: `~${latencyMs}ms`.slice(0, 24),
    jitter: String(pop.jitter || '').trim().slice(0, 32),
    slaTarget: String(pop.slaTarget || '').trim().slice(0, 24),
    sortOrder: Math.max(1, Math.min(999, Math.round(Number(pop.sortOrder) || 1))),
    isActive: Boolean(pop.isActive),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        ...mutableFields,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudIigQuoteRequest(quote: IigB2bQuoteInquiry): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const docId = sanitizeDocId(quote.id);
  const ref = doc(db, 'iigQuoteRequests', docId);
  const path = `iigQuoteRequests/${docId}`;
  const createPayload = {
    referenceId: clampMin(quote.referenceId, 4, 32, 'IIG-QT-001'),
    companyName: clampMin(quote.companyName, 2, 120, 'Partner ISP'),
    contactName: clampMin(quote.contactName, 2, 100, 'Technical Contact'),
    businessEmail: clampMin(quote.businessEmail, 5, 160, 'noc@isp.net'),
    phoneNumber: clampMin(quote.phoneNumber, 7, 40, '01700000000'),
    asnNumber: (quote.asnNumber || '').trim().slice(0, 24),
    serviceType: quote.serviceType,
    requiredCapacityGbps: Math.max(
      1,
      Math.min(1000, Math.round(Number(quote.requiredCapacityGbps) || 10))
    ),
    preferredPop: clampMin(quote.preferredPop, 2, 120, 'Dhaka PoP'),
    status: quote.status,
    adminNotes: (quote.adminNotes || '').trim().slice(0, 800),
    ...(typeof quote.estimatedMonthlyUsd === 'number' && Number.isFinite(quote.estimatedMonthlyUsd)
      ? { estimatedMonthlyUsd: Math.max(0, Math.min(10000000, Math.round(quote.estimatedMonthlyUsd))) }
      : {}),
    ...(quote.protectionMode ? { protectionMode: quote.protectionMode } : {}),
    ...(quote.contractTermMonths ? { contractTermMonths: quote.contractTermMonths } : {}),
    ...(quote.burstPolicy ? { burstPolicy: quote.burstPolicy } : {}),
    ...(quote.emailDispatchStatus
      ? { emailDispatchStatus: quote.emailDispatchStatus.trim().slice(0, 120) }
      : {}),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      if (existingSnap.data()?.status === 'Archived') {
        return;
      }
      await updateDoc(ref, {
        status: createPayload.status,
        adminNotes: createPayload.adminNotes,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...createPayload,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudIigSectionConfig(config: IigSectionConfig): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const docId = sanitizeDocId(config.id || 'primary-iig-section');
  const ref = doc(db, 'iigSectionConfig', docId);
  const path = `iigSectionConfig/${docId}`;
  const cleanedStats = (config.quickStats || [])
    .slice(0, 6)
    .map((stat) => ({
      label: String(stat.label || 'Metric').trim().slice(0, 60),
      value: String(stat.value || 'Active').trim().slice(0, 80),
      detail: String(stat.detail || '').trim().slice(0, 120),
    }))
    .filter((stat) => stat.label.length > 0 && stat.value.length > 0);
  const safeStats =
    cleanedStats.length > 0
      ? cleanedStats
      : [
          {
            label: 'Availability Guarantee',
            value: '99.99% Uptime',
            detail: 'Redundant SMW-4, SMW-5 & ITC paths',
          },
        ];

  const mutableFields = {
    isSectionVisible: Boolean(config.isSectionVisible),
    showIigPortalButton: Boolean(config.showIigPortalButton),
    showRedundancyDiagram: Boolean(config.showRedundancyDiagram),
    showQuoteForm: Boolean(config.showQuoteForm),
    showLookingGlass: config.showLookingGlass !== false,
    showPeeringPolicy: config.showPeeringPolicy !== false,
    showBackboneMap: config.showBackboneMap !== false,
    showColocationDarkFiber: config.showColocationDarkFiber !== false,
    showComplianceSla: config.showComplianceSla !== false,
    showCoverageFinder: config.showCoverageFinder !== false,
    showMaintenanceRfo: config.showMaintenanceRfo !== false,
    showMrcCalculator: config.showMrcCalculator !== false,
    eyebrow: clampMin(config.eyebrow || '', 2, 100, 'Carrier Backbone'),
    headline: clampMin(config.headline || '', 2, 120, 'International Internet Gateway (IIG)'),
    subtitle: clampMin(config.subtitle || '', 4, 320, 'High-capacity wholesale IP Transit.'),
    quickStats: safeStats,
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        ...mutableFields,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getCloudIigInfraPortal(portalId: string): Promise<{
  portalId: string;
  devices: unknown[];
  ipamPools: unknown[];
  asnPeers: unknown[];
  updatedBy: string;
} | null> {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  const docId = sanitizeDocId(portalId || 'primary-iig-portal');
  const ref = doc(db, 'iigInfraPortals', docId);
  const path = `iigInfraPortals/${docId}`;
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      portalId: String(data.portalId || docId),
      devices: Array.isArray(data.devices) ? data.devices : [],
      ipamPools: Array.isArray(data.ipamPools) ? data.ipamPools : [],
      asnPeers: Array.isArray(data.asnPeers) ? data.asnPeers : [],
      updatedBy: String(data.updatedBy || 'Cloud Sync'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function upsertCloudIigInfraPortal(params: {
  portalId: string;
  devices: unknown[];
  ipamPools: unknown[];
  asnPeers: unknown[];
  updatedBy: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const docId = sanitizeDocId(params.portalId || 'primary-iig-portal');
  const ref = doc(db, 'iigInfraPortals', docId);
  const path = `iigInfraPortals/${docId}`;
  const mutableFields = {
    devices: params.devices.slice(0, 300),
    ipamPools: params.ipamPools.slice(0, 400),
    asnPeers: params.asnPeers.slice(0, 300),
    updatedBy: clampMin(params.updatedBy || 'System Engineer', 2, 120, 'System Engineer'),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        portalId: clampMin(params.portalId || 'primary-iig-portal', 2, 80, 'primary-iig-portal'),
        ...mutableFields,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}



