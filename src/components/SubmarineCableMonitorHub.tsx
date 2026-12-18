import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Activity,
  AlertTriangle,
  Anchor,
  ArrowRightLeft,
  Building2,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  CreditCard,
  DollarSign,
  Download,
  Eye,
  FileText,
  Globe,
  Layers,
  Lock,
  Network,
  PackagePlus,
  Plus,
  Radio,
  RefreshCw,
  Send,
  ShieldCheck,
  Ship,
  Sparkles,
  Unlock,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import { portalOpsApi, type SubmarineAddonPackageRecord } from '../api/client';
import type { PortalRole } from '../types';

interface SubmarineCableMonitorHubProps {
  token: string;
  role: PortalRole;
  brandName?: string;
  onNotify: (msg: string) => void;
  onRefreshWorkspace?: () => void;
  onOpenAuth?: () => void;
}

type SubseaTabKey =
  | 'subsea-map'
  | 'consortium-ledger'
  | 'protection-rfo'
  | 'mnc-billing'
  | 'buyer-portal';

type MncCurrency = 'USD' | 'SGD' | 'EUR' | 'AED' | 'BDT';

interface SubseaCableRoute {
  id: string;
  name: string;
  systemCode: string;
  clsPair: string;
  direction: 'Eastbound' | 'Westbound' | 'Terrestrial ITC';
  capacityTbps: number;
  ownedSharePct: number;
  ownedMiu: number;
  litGbps: number;
  latencyMs: number;
  pfeVoltageKv: number;
  osnrDb: number;
  lengthKm: number;
  repeaterCount: number;
  status: 'Operational' | 'Degraded' | 'Shunt Fault';
  faultKm?: number;
  repairShip?: string;
  repairEtaHours?: number;
  coordinates: [number, number][];
  repeaters: Array<{
    id: string;
    label: string;
    kmFromCls: number;
    lat: number;
    lng: number;
    pfeKv: number;
    tempC: number;
    osnrDb: number;
  }>;
}

interface ConsortiumShareLease {
  id: string;
  cableName: string;
  buyerName: string;
  buyerCountry: string;
  route: string;
  waveSpeedGbps: 10 | 40 | 100 | 400;
  protectionMode: 'Protected 1+1' | 'Unprotected Wet' | 'Diversity Trio';
  contractType: '15-Yr IRU' | 'Consortium MIU' | 'Annual Lease';
  iruCapexUsd: number;
  annualOmUsd: number;
  monthlyRevenueUsd: number;
  crossConnectUsd: number;
  status: 'Active' | 'Pending Turn-Up';
}

interface PopLatencyPair {
  id: string;
  corridor: string;
  primaryPath: string;
  rttMs: number;
  jitterMs: number;
  lossPct: number;
  slaTargetMs: number;
}

const FX_RATES_FROM_USD: Record<MncCurrency, { symbol: string; rate: number; label: string }> = {
  USD: { symbol: '$', rate: 1, label: 'USD ($)' },
  SGD: { symbol: 'S$', rate: 1.34, label: 'SGD (S$)' },
  EUR: { symbol: '€', rate: 0.92, label: 'EUR (€)' },
  AED: { symbol: 'AED ', rate: 3.67, label: 'AED' },
  BDT: { symbol: '৳', rate: 119.5, label: 'BDT (৳)' },
};

const LANDING_STATIONS: Array<{
  id: string;
  name: string;
  country: string;
  lat: number;
  lng: number;
  cables: string;
}> = [
  { id: 'cls-cox', name: "Cox's Bazar CLS", country: 'Bangladesh', lat: 21.4272, lng: 92.0058, cables: 'SMW-4 · SMW-6' },
  { id: 'cls-kua', name: 'Kuakata CLS', country: 'Bangladesh', lat: 21.8167, lng: 90.1167, cables: 'SMW-5 Primary' },
  { id: 'cls-chn', name: 'Chennai CLS', country: 'India', lat: 13.0827, lng: 80.2707, cables: 'SMW-4 · i2i · BBG' },
  { id: 'cls-sin', name: 'Tuas / Singapore CLS', country: 'Singapore', lat: 1.2966, lng: 103.6361, cables: 'SMW-5 · SMW-6 · Equinix SG1' },
  { id: 'cls-bom', name: 'Mumbai CLS', country: 'India', lat: 19.076, lng: 72.8777, cables: 'SMW-4 · AAE-1' },
  { id: 'cls-fuj', name: 'Fujairah CLS', country: 'UAE', lat: 25.1288, lng: 56.3265, cables: 'SMW-5 · PEACE · AAE-1' },
  { id: 'cls-mrs', name: 'Marseille CLS', country: 'France', lat: 43.2965, lng: 5.3698, cables: 'SMW-5 · SMW-6 · Europe Hub' },
];

const INITIAL_SUBSEA_ROUTES: SubseaCableRoute[] = [
  {
    id: 'smw-5',
    name: 'SEA-ME-WE 5 (Eastbound)',
    systemCode: 'SMW5-BD-SG',
    clsPair: 'Kuakata CLS <-> Tuas / Singapore',
    direction: 'Eastbound',
    capacityTbps: 24.0,
    ownedSharePct: 4.5,
    ownedMiu: 18,
    litGbps: 800,
    latencyMs: 36.2,
    pfeVoltageKv: 10.4,
    osnrDb: 21.8,
    lengthKm: 3180,
    repeaterCount: 42,
    status: 'Operational',
    repairShip: 'CS Fu Hai (Singapore Depot)',
    repairEtaHours: 38,
    coordinates: [
      [21.8167, 90.1167],
      [17.4, 92.4],
      [11.5, 96.2],
      [6.2, 99.1],
      [3.1, 100.8],
      [1.2966, 103.6361],
    ],
    repeaters: [
      { id: 'rep-5a', label: 'SMW5-REP-09 (Bay of Bengal)', kmFromCls: 520, lat: 17.4, lng: 92.4, pfeKv: 10.4, tempC: 4.2, osnrDb: 22.1 },
      { id: 'rep-5b', label: 'SMW5-BU-04 (Andaman Branch)', kmFromCls: 1380, lat: 11.5, lng: 96.2, pfeKv: 10.2, tempC: 4.6, osnrDb: 21.6 },
      { id: 'rep-5c', label: 'SMW5-REP-31 (Malacca Strait)', kmFromCls: 2460, lat: 3.1, lng: 100.8, pfeKv: 9.9, tempC: 7.4, osnrDb: 21.2 },
    ],
  },
  {
    id: 'smw-6',
    name: 'SEA-ME-WE 6 (High-Cap West)',
    systemCode: 'SMW6-BD-EU',
    clsPair: "Cox's Bazar <-> Chennai <-> Marseille",
    direction: 'Westbound',
    capacityTbps: 126.0,
    ownedSharePct: 3.25,
    ownedMiu: 24,
    litGbps: 1200,
    latencyMs: 142.8,
    pfeVoltageKv: 12.1,
    osnrDb: 23.4,
    lengthKm: 11420,
    repeaterCount: 138,
    status: 'Operational',
    repairShip: 'CS Cable Retriever (Sri Lanka)',
    repairEtaHours: 54,
    coordinates: [
      [21.4272, 92.0058],
      [16.2, 85.8],
      [13.0827, 80.2707],
      [7.2, 77.5],
      [12.8, 63.0],
      [25.1288, 56.3265],
      [14.2, 42.5],
      [31.2, 32.3],
      [43.2965, 5.3698],
    ],
    repeaters: [
      { id: 'rep-6a', label: 'SMW6-REP-12 (East India Basin)', kmFromCls: 890, lat: 16.2, lng: 85.8, pfeKv: 12.1, tempC: 3.8, osnrDb: 23.8 },
      { id: 'rep-6b', label: 'SMW6-BU-07 (Arabian Sea Hub)', kmFromCls: 3940, lat: 12.8, lng: 63.0, pfeKv: 11.8, tempC: 4.1, osnrDb: 22.9 },
      { id: 'rep-6c', label: 'SMW6-REP-96 (Mediterranean Leg)', kmFromCls: 9420, lat: 34.8, lng: 18.6, pfeKv: 11.4, tempC: 13.2, osnrDb: 22.3 },
    ],
  },
  {
    id: 'itc-div',
    name: 'ITC Terrestrial Diversity',
    systemCode: 'ITC-BN-IN',
    clsPair: 'Dhaka <-> Benapole <-> Kolkata <-> Chennai',
    direction: 'Terrestrial ITC',
    capacityTbps: 8.0,
    ownedSharePct: 10.0,
    ownedMiu: 12,
    litGbps: 400,
    latencyMs: 42.5,
    pfeVoltageKv: 0,
    osnrDb: 24.5,
    lengthKm: 1920,
    repeaterCount: 16,
    status: 'Operational',
    coordinates: [
      [23.8103, 90.4125],
      [23.04, 88.9],
      [22.5726, 88.3639],
      [17.7, 83.3],
      [13.0827, 80.2707],
    ],
    repeaters: [
      { id: 'rep-itc1', label: 'Benapole Cross-Border OADM', kmFromCls: 245, lat: 23.04, lng: 88.9, pfeKv: 0, tempC: 26.0, osnrDb: 25.1 },
    ],
  },
];

const INITIAL_SHARES: ConsortiumShareLease[] = [
  {
    id: 'shr-01',
    cableName: 'SEA-ME-WE 5',
    buyerName: 'Singtel Global Carrier Desk',
    buyerCountry: 'Singapore',
    route: 'Dhaka -> Tuas (Equinix SG1)',
    waveSpeedGbps: 100,
    protectionMode: 'Protected 1+1',
    contractType: '15-Yr IRU',
    iruCapexUsd: 210000,
    annualOmUsd: 8400,
    monthlyRevenueUsd: 4850,
    crossConnectUsd: 350,
    status: 'Active',
  },
  {
    id: 'shr-02',
    cableName: 'SEA-ME-WE 6',
    buyerName: 'Cloudflare / Edge PoP Asia',
    buyerCountry: 'United States / SG',
    route: "Cox's Bazar -> Singapore SG2",
    waveSpeedGbps: 400,
    protectionMode: 'Diversity Trio',
    contractType: 'Consortium MIU',
    iruCapexUsd: 460000,
    annualOmUsd: 16500,
    monthlyRevenueUsd: 11200,
    crossConnectUsd: 600,
    status: 'Active',
  },
  {
    id: 'shr-03',
    cableName: 'SEA-ME-WE 5',
    buyerName: 'Standard Chartered Regional Hub',
    buyerCountry: 'UAE / UK',
    route: 'Dhaka -> Fujairah -> Marseille',
    waveSpeedGbps: 40,
    protectionMode: 'Protected 1+1',
    contractType: 'Annual Lease',
    iruCapexUsd: 0,
    annualOmUsd: 3200,
    monthlyRevenueUsd: 3400,
    crossConnectUsd: 280,
    status: 'Active',
  },
  {
    id: 'shr-04',
    cableName: 'ITC Terrestrial + SMW-6',
    buyerName: 'Bharti Airtel Wholesale B2B',
    buyerCountry: 'India',
    route: 'Dhaka -> Chennai CLS',
    waveSpeedGbps: 100,
    protectionMode: 'Protected 1+1',
    contractType: 'Annual Lease',
    iruCapexUsd: 0,
    annualOmUsd: 4100,
    monthlyRevenueUsd: 2950,
    crossConnectUsd: 220,
    status: 'Pending Turn-Up',
  },
];

const INITIAL_LATENCIES: PopLatencyPair[] = [
  { id: 'lat-1', corridor: 'Dhaka Core <-> Singapore (SG1)', primaryPath: 'SEA-ME-WE 5 East', rttMs: 36.2, jitterMs: 0.4, lossPct: 0.0, slaTargetMs: 42 },
  { id: 'lat-2', corridor: 'Dhaka Core <-> Chennai CLS', primaryPath: 'ITC Terrestrial + SMW6', rttMs: 41.8, jitterMs: 0.6, lossPct: 0.0, slaTargetMs: 48 },
  { id: 'lat-3', corridor: 'Dhaka Core <-> Fujairah (UAE)', primaryPath: 'SEA-ME-WE 6 West', rttMs: 89.4, jitterMs: 0.9, lossPct: 0.01, slaTargetMs: 98 },
  { id: 'lat-4', corridor: 'Dhaka Core <-> Marseille (FR)', primaryPath: 'SEA-ME-WE 6 Express', rttMs: 142.8, jitterMs: 1.2, lossPct: 0.01, slaTargetMs: 155 },
  { id: 'lat-5', corridor: 'Singapore SG1 <-> Tokyo TY2', primaryPath: 'Partner Subsea Mesh', rttMs: 68.5, jitterMs: 0.5, lossPct: 0.0, slaTargetMs: 75 },
];

const SHARES_STORAGE_KEY = 'fibercore_subsea_shares_v1';
const ADDON_LOCAL_KEY = 'fibercore_submarine_addon_v1';

export const SubmarineCableMonitorHub: React.FC<SubmarineCableMonitorHubProps> = ({
  token,
  role,
  brandName = 'FiberCore Carrier OSS',
  onNotify,
  onRefreshWorkspace,
  onOpenAuth,
}) => {
  const isHeadOrSystem = role === 'system' || role === 'admin';

  // Add-On Request Package State
  const [addon, setAddon] = useState<SubmarineAddonPackageRecord>(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = JSON.parse(window.localStorage.getItem(ADDON_LOCAL_KEY) || 'null');
        if (cached && typeof cached === 'object') return cached;
      } catch {
        // Ignore parse failure
      }
    }
    return {
      enabled: false,
      requestStatus: 'Not Requested',
      packageName: 'Submarine Cable & Multinational Carrier Suite (Extra Add-On)',
      priceBdt: 35000,
      priceUsd: 320,
      preferredCurrency: 'USD',
      selectedCapabilities: [
        'Global Subsea CLS GIS Map & Repeater Faults',
        'Consortium Share, MIU & 15-25yr IRU Ledger',
        'Wet-to-Dry BGP Protection & RFO SLA Engine',
        'Multi-Currency (USD/SGD/EUR/AED/BDT) SWIFT Billing',
        'White-Label MNC Buyer Self-Portal',
      ],
      updatedAt: new Date().toISOString(),
    };
  });
  const [addonBusy, setAddonBusy] = useState(false);
  const [previewUnlocked, setPreviewUnlocked] = useState(false);

  // Subsea Suite Interactive State
  const [activeTab, setActiveTab] = useState<SubseaTabKey>('subsea-map');
  const [routes, setRoutes] = useState<SubseaCableRoute[]>(INITIAL_SUBSEA_ROUTES);
  const [selectedRouteId, setSelectedRouteId] = useState<string>('smw-5');
  const [currency, setCurrency] = useState<MncCurrency>('USD');
  const [activeBgpPrimary, setActiveBgpPrimary] = useState<'Eastbound' | 'Westbound' | 'Terrestrial ITC'>('Eastbound');
  const [bgpFailoverLog, setBgpFailoverLog] = useState<string[]>([
    '02:15 UTC · BGP Local-Pref 220 active on SEA-ME-WE 5 (Kuakata -> Singapore, 36.2ms)',
    '01:40 UTC · Automated optical OSNR telemetry check passed across 42 repeaters',
  ]);
  const [latencies, setLatencies] = useState<PopLatencyPair[]>(INITIAL_LATENCIES);
  const [probingLatency, setProbingLatency] = useState(false);

  // Consortium Shares CRUD state
  const [shares, setShares] = useState<ConsortiumShareLease[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const parsed = JSON.parse(window.localStorage.getItem(SHARES_STORAGE_KEY) || 'null');
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        // Ignore parse failure
      }
    }
    return INITIAL_SHARES;
  });
  const [showAddShareModal, setShowAddShareModal] = useState(false);
  const [newBuyerName, setNewBuyerName] = useState('');
  const [newBuyerCountry, setNewBuyerCountry] = useState('Singapore');
  const [newCableName, setNewCableName] = useState('SEA-ME-WE 5');
  const [newRoutePath, setNewRoutePath] = useState('Dhaka -> Singapore SG1');
  const [newWaveSpeed, setNewWaveSpeed] = useState<10 | 40 | 100 | 400>(100);
  const [newContractType, setNewContractType] = useState<'15-Yr IRU' | 'Consortium MIU' | 'Annual Lease'>('15-Yr IRU');
  const [newProtection, setNewProtection] = useState<'Protected 1+1' | 'Unprotected Wet' | 'Diversity Trio'>('Protected 1+1');
  const [newMonthlyUsd, setNewMonthlyUsd] = useState('4800');
  const [newIruCapexUsd, setNewIruCapexUsd] = useState('180000');

  // RFO Report Modal
  const [rfoModalRoute, setRfoModalRoute] = useState<SubseaCableRoute | null>(null);
  const [copiedRfo, setCopiedRfo] = useState(false);

  // Extra Package Request Form state (inside Buyer/Request tab & Head Gate)
  const [reqCurrency, setReqCurrency] = useState<MncCurrency>('USD');
  const [reqNotes, setReqNotes] = useState('Enable Submarine Cable GIS Map, MIU/IRU ledger, and Multi-Currency MNC Buyer portal.');
  const [reqCapabilities, setReqCapabilities] = useState<string[]>([
    'Global Subsea CLS GIS Map & Repeater Faults',
    'Consortium Share, MIU & 15-25yr IRU Ledger',
    'Wet-to-Dry BGP Protection & RFO SLA Engine',
    'Multi-Currency (USD/SGD/EUR/AED/BDT) SWIFT Billing',
    'White-Label MNC Buyer Self-Portal',
  ]);

  // Leaflet map refs
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const leafletLayerRef = useRef<L.LayerGroup | null>(null);

  const loadAddonStatus = useCallback(async () => {
    try {
      const res = await portalOpsApi.getSubmarineAddon();
      setAddon(res.addon);
      setReqCurrency(res.addon.preferredCurrency || 'USD');
      setCurrency(res.addon.preferredCurrency || 'USD');
      try {
        window.localStorage.setItem(ADDON_LOCAL_KEY, JSON.stringify(res.addon));
      } catch {
        // Ignore storage error
      }
    } catch {
      // Keep local cache cleanly
    }
  }, []);

  useEffect(() => {
    void loadAddonStatus();
  }, [loadAddonStatus]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SHARES_STORAGE_KEY, JSON.stringify(shares));
    } catch {
      // Ignore storage error
    }
  }, [shares]);

  const isModuleUnlocked = addon.enabled || previewUnlocked;
  const selectedRoute = useMemo(
    () => routes.find((r) => r.id === selectedRouteId) || routes[0],
    [routes, selectedRouteId]
  );

  // Render Leaflet Global Subsea Map when tab === 'subsea-map' & unlocked
  useEffect(() => {
    if (!isModuleUnlocked || activeTab !== 'subsea-map') {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
        leafletLayerRef.current = null;
      }
      return;
    }

    const container = mapContainerRef.current;
    if (!container) return;

    if (!leafletMapRef.current) {
      const map = L.map(container, {
        center: [16.5, 76.0],
        zoom: 3,
        minZoom: 2,
        maxZoom: 9,
        zoomControl: true,
        attributionControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        className: 'noc-osm-dark-tiles',
        attribution: '&copy; OpenStreetMap · FiberCore Subsea GIS',
      }).addTo(map);

      const group = L.layerGroup().addTo(map);
      leafletMapRef.current = map;
      leafletLayerRef.current = group;

      setTimeout(() => {
        map.invalidateSize();
      }, 150);
    }

    const layerGroup = leafletLayerRef.current;
    if (!layerGroup) return;
    layerGroup.clearLayers();

    // Draw Submarine Cable Polylines
    routes.forEach((rt) => {
      const isSelected = rt.id === selectedRouteId;
      const color =
        rt.status === 'Shunt Fault'
          ? '#f43f5e'
          : rt.status === 'Degraded'
            ? '#f59e0b'
            : rt.direction === 'Eastbound'
              ? '#10b981'
              : rt.direction === 'Westbound'
                ? '#22d3ee'
                : '#a78bfa';

      const line = L.polyline(rt.coordinates, {
        color,
        weight: isSelected ? 4.5 : 2.8,
        opacity: isSelected ? 0.96 : 0.72,
        dashArray: rt.status === 'Shunt Fault' ? '8, 8' : rt.direction === 'Terrestrial ITC' ? '5, 5' : undefined,
      }).addTo(layerGroup);

      line.bindTooltip(
        `<div style="font-size:11px"><strong>${rt.name}</strong><br/>Status: ${rt.status} · ${rt.latencyMs} ms<br/>Owned: ${rt.ownedSharePct}% (${rt.ownedMiu} MIU)</div>`,
        { sticky: true, className: 'noc-leaflet-tooltip' }
      );
      line.on('click', () => setSelectedRouteId(rt.id));

      // Draw Repeaters / Branching Units
      rt.repeaters.forEach((rep) => {
        const repMarker = L.circleMarker([rep.lat, rep.lng], {
          radius: 5,
          color: rt.status === 'Shunt Fault' ? '#fb7185' : '#38bdf8',
          fillColor: '#090d16',
          fillOpacity: 0.95,
          weight: 2,
        }).addTo(layerGroup);

        repMarker.bindTooltip(
          `<div style="font-size:11px"><strong>${rep.label}</strong><br/>${rep.kmFromCls} km from CLS · OSNR ${rep.osnrDb} dB<br/>PFE: ${rep.pfeKv} kV · Water: ${rep.tempC}&deg;C</div>`,
          { className: 'noc-leaflet-tooltip' }
        );
      });

      // Draw Fault Marker if Shunt Fault Active
      if (rt.status === 'Shunt Fault' && rt.coordinates.length >= 2) {
        const midIdx = Math.min(rt.coordinates.length - 1, Math.floor(rt.coordinates.length / 2));
        const faultCoord = rt.coordinates[midIdx];
        const faultMarker = L.circleMarker(faultCoord, {
          radius: 9,
          color: '#f43f5e',
          fillColor: '#e11d48',
          fillOpacity: 0.85,
          weight: 2.5,
        }).addTo(layerGroup);
        faultMarker.bindTooltip(
          `<div style="font-size:11px;color:#fda4af"><strong>COTDR SHUNT FAULT</strong><br/>${rt.name} at ${rt.faultKm || 740} km<br/>Repair Ship: ${rt.repairShip || 'CS Fu Hai'} (ETA ${rt.repairEtaHours || 38}h)</div>`,
          { permanent: isSelected, direction: 'top', className: 'noc-leaflet-tooltip' }
        );
      }
    });

    // Draw Landing Station Markers
    LANDING_STATIONS.forEach((cls) => {
      const marker = L.circleMarker([cls.lat, cls.lng], {
        radius: 6.5,
        color: '#f59e0b',
        fillColor: '#0f172a',
        fillOpacity: 0.95,
        weight: 2.5,
      }).addTo(layerGroup);

      marker.bindTooltip(
        `<div style="font-size:11px"><strong>${cls.name} (${cls.country})</strong><br/>Systems: ${cls.cables}</div>`,
        { className: 'noc-leaflet-tooltip' }
      );
    });
  }, [isModuleUnlocked, activeTab, routes, selectedRouteId]);

  useEffect(() => {
    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
        leafletLayerRef.current = null;
      }
    };
  }, []);

  const formatMoney = (usdAmount: number): string => {
    const fx = FX_RATES_FROM_USD[currency];
    const converted = usdAmount * fx.rate;
    return `${fx.symbol}${Math.round(converted).toLocaleString()}`;
  };

  const portfolioStats = useMemo(() => {
    const totalOwnedMiu = routes.reduce((s, r) => s + r.ownedMiu, 0);
    const totalLitGbps = routes.reduce((s, r) => s + r.litGbps, 0);
    const totalMonthlyRevUsd = shares.reduce((s, l) => s + l.monthlyRevenueUsd + l.crossConnectUsd, 0);
    const totalAnnualOmUsd = shares.reduce((s, l) => s + l.annualOmUsd, 0);
    const totalIruCapexUsd = shares.reduce((s, l) => s + l.iruCapexUsd, 0);
    const monthlyNetUsd = Math.round(
      totalMonthlyRevUsd - totalAnnualOmUsd / 12 - totalIruCapexUsd / (15 * 12)
    );
    const faultCount = routes.filter((r) => r.status !== 'Operational').length;
    return {
      totalOwnedMiu,
      totalLitGbps,
      totalMonthlyRevUsd,
      monthlyNetUsd,
      faultCount,
    };
  }, [routes, shares]);

  async function handleToggleAddon(nextEnabled: boolean) {
    if (!token) {
      const next: SubmarineAddonPackageRecord = {
        ...addon,
        enabled: nextEnabled,
        requestStatus: nextEnabled ? 'Included' : 'Not Requested',
        updatedAt: new Date().toISOString(),
      };
      setAddon(next);
      try {
        window.localStorage.setItem(ADDON_LOCAL_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      onNotify(
        nextEnabled
          ? 'Preview Mode: Included Submarine Cable Extra Add-On in active package.'
          : 'Preview Mode: Excluded Submarine Cable Extra Add-On.'
      );
      return;
    }

    setAddonBusy(true);
    try {
      const res = await portalOpsApi.toggleSubmarineAddon(token, {
        enabled: nextEnabled,
        preferredCurrency: reqCurrency,
      });
      setAddon(res.addon);
      try {
        window.localStorage.setItem(ADDON_LOCAL_KEY, JSON.stringify(res.addon));
      } catch {
        // Ignore
      }
      onNotify(res.message);
      onRefreshWorkspace?.();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to toggle extra package.');
    } finally {
      setAddonBusy(false);
    }
  }

  async function handleSubmitExtraRequest(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!token) {
      const next: SubmarineAddonPackageRecord = {
        ...addon,
        requestStatus: 'Pending Approval',
        preferredCurrency: reqCurrency,
        selectedCapabilities: reqCapabilities,
        notes: reqNotes.trim(),
        requestedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setAddon(next);
      try {
        window.localStorage.setItem(ADDON_LOCAL_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      onNotify('Preview: Extra Request Package queued for Head Portal approval.');
      return;
    }

    setAddonBusy(true);
    try {
      const res = await portalOpsApi.requestSubmarineAddon(token, {
        preferredCurrency: reqCurrency,
        selectedCapabilities: reqCapabilities,
        notes: reqNotes.trim(),
      });
      setAddon(res.addon);
      try {
        window.localStorage.setItem(ADDON_LOCAL_KEY, JSON.stringify(res.addon));
      } catch {
        // Ignore
      }
      onNotify(res.message);
      onRefreshWorkspace?.();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Request submission failed.');
    } finally {
      setAddonBusy(false);
    }
  }

  function handleSimulateFault(routeId: string) {
    setRoutes((prev) =>
      prev.map((rt) => {
        if (rt.id !== routeId) return rt;
        if (rt.status === 'Operational') {
          const faultKm = Math.round(rt.lengthKm * 0.42);
          onNotify(
            `COTDR Alert: Shunt fault detected on ${rt.name} (${faultKm} km). Auto-protecting via Diversity Path.`
          );
          if (rt.direction === activeBgpPrimary) {
            const fallbackDir = rt.direction === 'Eastbound' ? 'Terrestrial ITC' : 'Eastbound';
            setActiveBgpPrimary(fallbackDir);
            setBgpFailoverLog((logs) => [
              `${new Date().toISOString().slice(11, 16)} UTC · AUTO-FAILOVER: ${rt.name} shunt fault @ ${faultKm}km -> Shifted BGP Local-Pref 240 to ${fallbackDir} (48ms switch)`,
              ...logs.slice(0, 7),
            ]);
          }
          return {
            ...rt,
            status: 'Shunt Fault',
            faultKm,
            pfeVoltageKv: Number((rt.pfeVoltageKv * 0.45).toFixed(1)),
            osnrDb: Number((rt.osnrDb - 5.2).toFixed(1)),
          };
        }
        onNotify(`Cleared shunt fault on ${rt.name}. Optical PFE & OSNR restored.`);
        return {
          ...rt,
          status: 'Operational',
          faultKm: undefined,
          pfeVoltageKv: rt.direction === 'Terrestrial ITC' ? 0 : 10.8,
          osnrDb: 22.4,
        };
      })
    );
  }

  function handleSwitchBgpPath(dir: 'Eastbound' | 'Westbound' | 'Terrestrial ITC') {
    setActiveBgpPrimary(dir);
    setBgpFailoverLog((logs) => [
      `${new Date().toISOString().slice(11, 16)} UTC · Manual Policy Switch: BGP Local-Pref 250 pinned to ${dir} Corridor (0 packet drop)`,
      ...logs.slice(0, 7),
    ]);
    onNotify(`Shifted international IIG BGP Local-Pref to ${dir} corridor.`);
  }

  function handleProbeGlobalLatency() {
    setProbingLatency(true);
    setTimeout(() => {
      setLatencies((prev) =>
        prev.map((row) => ({
          ...row,
          rttMs: Number((row.rttMs + (Math.random() * 0.8 - 0.4)).toFixed(1)),
          jitterMs: Number(Math.max(0.2, row.jitterMs + (Math.random() * 0.2 - 0.1)).toFixed(1)),
        }))
      );
      setProbingLatency(false);
      onNotify('Refreshed global POP-to-POP RTT & jitter probes across 5 international corridors.');
    }, 550);
  }

  function handleCreateShare(e: React.FormEvent) {
    e.preventDefault();
    if (!newBuyerName.trim()) return;
    const item: ConsortiumShareLease = {
      id: `shr-${Date.now()}`,
      cableName: newCableName,
      buyerName: newBuyerName.trim(),
      buyerCountry: newBuyerCountry.trim() || 'Singapore',
      route: newRoutePath.trim() || 'Dhaka -> Singapore SG1',
      waveSpeedGbps: newWaveSpeed,
      protectionMode: newProtection,
      contractType: newContractType,
      iruCapexUsd: newContractType === '15-Yr IRU' ? Number(newIruCapexUsd) || 180000 : 0,
      annualOmUsd: newWaveSpeed >= 100 ? 8500 : 3200,
      monthlyRevenueUsd: Number(newMonthlyUsd) || 4500,
      crossConnectUsd: 350,
      status: 'Active',
    };
    setShares((prev) => [item, ...prev]);
    setNewBuyerName('');
    setShowAddShareModal(false);
    onNotify(`Provisioned ${newWaveSpeed}G wavelength lease for ${item.buyerName}.`);
  }

  const CAPABILITY_OPTIONS = [
    'Global Subsea CLS GIS Map & Repeater Faults',
    'Consortium Share, MIU & 15-25yr IRU Ledger',
    'Wet-to-Dry BGP Protection & RFO SLA Engine',
    'Multi-Currency (USD/SGD/EUR/AED/BDT) SWIFT Billing',
    'White-Label MNC Buyer Self-Portal',
  ];

  return (
    <div className="space-y-6">
      {/* Head Portal Extra Add-On Request Package Control Banner */}
      <section className="noc-card rounded-2xl border border-cyan-500/30 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-bold text-amber-300">EXTRA ENTERPRISE ADD-ON</span>
              <span className="text-slate-500">·</span>
              <span className="font-mono text-slate-400">Head Portal Request Package</span>
              <span className="text-slate-500">·</span>
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  addon.enabled
                    ? 'text-emerald-400'
                    : addon.requestStatus === 'Pending Approval'
                      ? 'text-amber-300'
                      : 'text-cyan-300'
                }`}
              >
                {addon.enabled ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <PackagePlus className="h-3.5 w-3.5" />
                )}
                <span>
                  {addon.enabled
                    ? 'Included & Active in Tenant Plan'
                    : addon.requestStatus === 'Pending Approval'
                      ? 'Request Pending Head Approval'
                      : 'Available on Request (+৳35,000/mo · $320/mo)'}
                </span>
              </span>
            </div>
            <h2 className="font-display text-base font-bold text-slate-100">
              Submarine Cable Monitoring, Consortium Share (MIU/IRU) &amp; Multinational Carrier Suite
            </h2>
            <p className="text-xs text-slate-400 max-w-3xl">
              Optional commercial add-on for international IIGs, submarine cable consortium shareholders, and multinational wholesale carriers. Include it cleanly per customer/tenant in Head Portal or submit an activation request below.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isHeadOrSystem && (
              <>
                <button
                  type="button"
                  disabled={addonBusy}
                  onClick={() => void handleToggleAddon(!addon.enabled)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    addon.enabled
                      ? 'border border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                      : 'bg-emerald-600 text-white hover:bg-emerald-500'
                  }`}
                >
                  {addon.enabled ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                  <span>
                    {addonBusy
                      ? 'Updating...'
                      : addon.enabled
                        ? 'Exclude Add-On from Plan'
                        : 'Include & Activate in Head Portal'}
                  </span>
                </button>
                {!addon.enabled && (
                  <button
                    type="button"
                    onClick={() => setPreviewUnlocked((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 whitespace-nowrap shrink-0"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{previewUnlocked ? 'Hide Live Demo' : 'Preview Full Console'}</span>
                  </button>
                )}
              </>
            )}

            {!addon.enabled && (
              <button
                type="button"
                disabled={addonBusy}
                onClick={() => void handleSubmitExtraRequest()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/25 whitespace-nowrap shrink-0"
              >
                <PackagePlus className="h-3.5 w-3.5" />
                <span>
                  {addon.requestStatus === 'Pending Approval'
                    ? 'Resend Request Package'
                    : 'Request Extra Package'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* If locked and not previewing, show commercial Add-On Request Package Gate */}
        {!isModuleUnlocked && (
          <div className="grid grid-cols-1 gap-5 border-t border-slate-800 pt-4 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              <div className="text-xs font-bold text-slate-200">
                Included Multinational Capabilities when Enabled in Head Portal:
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {CAPABILITY_OPTIONS.map((cap) => {
                  const checked = reqCapabilities.includes(cap);
                  return (
                    <label
                      key={cap}
                      className={`flex items-start gap-2 rounded-lg border p-3 text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'border-cyan-500/40 bg-cyan-500/10 text-slate-100'
                          : 'border-slate-800 bg-[#080d18] text-slate-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setReqCapabilities((prev) =>
                            prev.includes(cap) ? prev.filter((c) => c !== cap) : [...prev, cap]
                          )
                        }
                        className="mt-0.5 accent-cyan-500"
                      />
                      <span>{cap}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={(e) => void handleSubmitExtraRequest(e)}
              className="space-y-3 rounded-xl border border-slate-800 bg-[#080d18] p-4 lg:col-span-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-100">
                  Submit Extra Add-On Request
                </span>
                <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                  +$320/mo · ৳35,000/mo
                </span>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400">
                  Preferred Settlement Currency
                </label>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {(['USD', 'SGD', 'EUR', 'AED', 'BDT'] as const).map((cur) => (
                    <button
                      key={cur}
                      type="button"
                      onClick={() => setReqCurrency(cur)}
                      className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-bold whitespace-nowrap ${
                        reqCurrency === cur
                          ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-300'
                          : 'border-slate-700 bg-[#0b1220] text-slate-400'
                      }`}
                    >
                      {cur}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400">
                  Consortium / Multinational Buyer Notes
                </label>
                <textarea
                  rows={2}
                  value={reqNotes}
                  onChange={(e) => setReqNotes(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1220] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {!token && onOpenAuth ? (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="text-xs font-semibold text-cyan-400 hover:underline"
                  >
                    Sign in as Head/System to sync live
                  </button>
                ) : (
                  <span className="font-mono text-[11px] text-slate-500">
                    Billed as Extra Request Package
                  </span>
                )}
                <button
                  type="submit"
                  disabled={addonBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-60 whitespace-nowrap"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Queue Request in Head Portal</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </section>

      {/* Main 5-Module Submarine Cable & MNC Carrier Console */}
      {isModuleUnlocked && (
        <>
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <div className="noc-card rounded-xl p-4">
              <div className="text-[11px] text-slate-400">Owned Subsea Equity</div>
              <div className="mt-1.5 font-mono text-xl font-bold text-cyan-300 tabular-nums">
                {portfolioStats.totalOwnedMiu} MIU
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">SMW-5 · SMW-6 · ITC</div>
            </div>
            <div className="noc-card rounded-xl p-4">
              <div className="text-[11px] text-slate-400">Lit DWDM Capacity</div>
              <div className="mt-1.5 font-mono text-xl font-bold text-emerald-400 tabular-nums">
                {(portfolioStats.totalLitGbps / 1000).toFixed(2)} Tbps
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">100G / 400G Lambdas</div>
            </div>
            <div className="noc-card rounded-xl p-4">
              <div className="text-[11px] text-slate-400">Subsea Lease MRC</div>
              <div className="mt-1.5 font-mono text-xl font-bold text-slate-100 tabular-nums">
                {formatMoney(portfolioStats.totalMonthlyRevUsd)}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">Active Currency: {currency}</div>
            </div>
            <div className="noc-card rounded-xl p-4">
              <div className="text-[11px] text-slate-400">Net Margin After IRU/O&amp;M</div>
              <div className="mt-1.5 font-mono text-xl font-bold text-amber-300 tabular-nums">
                {formatMoney(portfolioStats.monthlyNetUsd)}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">15-Yr CAPEX Amortized</div>
            </div>
            <div className="noc-card rounded-xl p-4">
              <div className="text-[11px] text-slate-400">Wet-Segment Health</div>
              <div
                className={`mt-1.5 font-mono text-xl font-bold tabular-nums ${
                  portfolioStats.faultCount > 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {portfolioStats.faultCount > 0
                  ? `${portfolioStats.faultCount} Shunt Fault`
                  : '100% Optimal'}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">Primary BGP: {activeBgpPrimary}</div>
            </div>
          </div>

          {/* Sub-Navigation & Live Currency Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#090d16] p-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                { id: 'subsea-map', label: 'Subsea GIS & Repeaters', icon: Globe },
                { id: 'consortium-ledger', label: 'Consortium MIU & IRU Ledger', icon: Layers },
                { id: 'protection-rfo', label: 'Wet-to-Dry Failover & RFO', icon: ArrowRightLeft },
                { id: 'mnc-billing', label: 'Multi-Currency & RTT Matrix', icon: DollarSign },
                { id: 'buyer-portal', label: 'MNC Buyer Portal & Package', icon: Building2 },
              ] as const).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === tab.id
                        ? 'bg-cyan-600 text-white'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 px-2">
              <span className="text-[11px] text-slate-400">Currency:</span>
              {(['USD', 'SGD', 'EUR', 'AED', 'BDT'] as const).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setCurrency(cur)}
                  className={`rounded-md px-2 py-1 font-mono text-[11px] font-bold transition-colors whitespace-nowrap ${
                    currency === cur
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  {cur}
                </button>
              ))}
            </div>
          </div>

          {/* TAB 1: GLOBAL SUBSEA GIS MAP & REPEATER FAULT TELEMETRY */}
          {activeTab === 'subsea-map' && (
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              <div className="noc-card rounded-xl p-4 space-y-3 xl:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
                      <Waves className="h-4 w-4 text-cyan-400" />
                      <span>Global Submarine Cable &amp; CLS Map (Keyless GIS)</span>
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Click any subsea route or repeater node to inspect PFE voltage, optical OSNR &amp; COTDR shunt distance
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
                    <span className="text-emerald-400">● Eastbound (SMW-5)</span>
                    <span className="text-cyan-400">● Westbound (SMW-6)</span>
                    <span className="text-violet-400">● ITC Terrestrial</span>
                    <span className="text-rose-400">● Shunt Fault</span>
                  </div>
                </div>
                <div
                  ref={mapContainerRef}
                  className="h-[440px] w-full overflow-hidden rounded-xl border border-slate-800 bg-[#070c17]"
                />
              </div>

              <div className="space-y-4 xl:col-span-4">
                {routes.map((rt) => {
                  const isFault = rt.status === 'Shunt Fault';
                  const isSel = rt.id === selectedRoute.id;
                  return (
                    <div
                      key={rt.id}
                      onClick={() => setSelectedRouteId(rt.id)}
                      className={`noc-card cursor-pointer rounded-xl p-4 space-y-2.5 transition-all ${
                        isSel ? 'border-cyan-500/60 ring-1 ring-cyan-500/30' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-slate-100">{rt.name}</div>
                          <div className="font-mono text-[11px] text-slate-400">{rt.clsPair}</div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 font-mono text-[11px] font-bold whitespace-nowrap ${
                            isFault ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          {isFault ? <AlertTriangle className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                          <span>{rt.status}</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-800 bg-[#080d18] p-2.5 font-mono text-[11px] tabular-nums">
                        <div>
                          <div className="text-slate-500">Share</div>
                          <div className="font-bold text-cyan-300">{rt.ownedSharePct}%</div>
                        </div>
                        <div>
                          <div className="text-slate-500">OSNR</div>
                          <div className={`font-bold ${rt.osnrDb < 18 ? 'text-rose-400' : 'text-emerald-400'}`}>
                            {rt.osnrDb} dB
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">RTT</div>
                          <div className="font-bold text-slate-100">{rt.latencyMs} ms</div>
                        </div>
                      </div>

                      {isFault && (
                        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200 space-y-1">
                          <div className="flex items-center gap-1.5 font-bold text-rose-300">
                            <Ship className="h-3.5 w-3.5" />
                            <span>COTDR Fault @ {rt.faultKm} km · {rt.repairShip}</span>
                          </div>
                          <div className="font-mono text-[10px]">
                            PFE Voltage dropped to {rt.pfeVoltageKv} kV · Vessel ETA {rt.repairEtaHours}h
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSimulateFault(rt.id);
                          }}
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                            isFault
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                              : 'border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                          }`}
                        >
                          <Zap className="h-3 w-3" />
                          <span>{isFault ? 'Clear Fault & Restore' : 'Simulate Shunt Fault'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRfoModalRoute(rt);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
                        >
                          <FileText className="h-3 w-3" />
                          <span>RFO Report</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: CONSORTIUM SHARE, MIU & IRU DWDM LEDGER */}
          {activeTab === 'consortium-ledger' && (
            <section className="noc-card rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-100">
                    Submarine Consortium Share (MIU), 15–25 Yr IRU &amp; DWDM Wavelength Leases
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Track consortium equity slices, upfront IRU CAPEX amortization, O&amp;M consortium dues, and multinational 10G–400G wave margins
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddShareModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-cyan-500 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Provision Wave / IRU Lease</span>
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#080d18]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 bg-[#0b1220] text-[11px] text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Buyer &amp; Corridor</th>
                      <th className="px-4 py-3">Cable &amp; Contract</th>
                      <th className="px-4 py-3">Wave / Protection</th>
                      <th className="px-4 py-3 text-right">IRU CAPEX / O&amp;M</th>
                      <th className="px-4 py-3 text-right">Monthly MRC ({currency})</th>
                      <th className="px-4 py-3">Turn-Up Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {shares.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-900/40">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-100">{item.buyerName}</div>
                          <div className="font-mono text-[11px] text-slate-400">
                            {item.route} · {item.buyerCountry}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-cyan-300">{item.cableName}</div>
                          <div className="font-mono text-[11px] text-slate-400">{item.contractType}</div>
                        </td>
                        <td className="px-4 py-3 font-mono">
                          <div className="font-bold text-slate-100">{item.waveSpeedGbps}G DWDM</div>
                          <div className="text-[11px] text-emerald-400">{item.protectionMode}</div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          <div className="text-slate-200">{formatMoney(item.iruCapexUsd)}</div>
                          <div className="text-[11px] text-slate-400">
                            O&amp;M: {formatMoney(item.annualOmUsd)}/yr
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-emerald-400 tabular-nums">
                          {formatMoney(item.monthlyRevenueUsd + item.crossConnectUsd)}
                          <div className="text-[10px] font-normal text-slate-500">
                            incl. CLS cross-connect
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-mono text-[11px] font-bold ${
                              item.status === 'Active' ? 'text-emerald-400' : 'text-amber-300'
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB 3: WET-TO-DRY AUTO-PROTECTION & RFO ENGINE */}
          {activeTab === 'protection-rfo' && (
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              <div className="noc-card rounded-xl p-6 space-y-4 xl:col-span-7">
                <div className="border-b border-slate-800 pb-3">
                  <h3 className="font-display text-sm font-bold text-slate-100">
                    Wet-to-Dry Automated BGP Rerouting &amp; Diversity Matrix
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Shift international IIG &amp; corporate wave transit between Eastbound, Westbound, and Terrestrial ITC paths with zero session drops
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {(['Eastbound', 'Westbound', 'Terrestrial ITC'] as const).map((dir) => {
                    const routeObj = routes.find((r) => r.direction === dir);
                    const isPrimary = activeBgpPrimary === dir;
                    const isHealthy = routeObj?.status === 'Operational';
                    return (
                      <div
                        key={dir}
                        className={`rounded-xl border p-4 space-y-3 ${
                          isPrimary
                            ? 'border-emerald-500/60 bg-emerald-500/10'
                            : 'border-slate-800 bg-[#080d18]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-100">{dir}</span>
                          <span
                            className={`font-mono text-[10px] font-bold ${
                              isPrimary ? 'text-emerald-300' : 'text-slate-400'
                            }`}
                          >
                            {isPrimary ? 'ACTIVE PRIMARY' : 'STANDBY'}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-slate-300">
                          {routeObj?.name} · {routeObj?.latencyMs} ms
                        </div>
                        <div className="font-mono text-[11px]">
                          Health:{' '}
                          <span className={isHealthy ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                            {routeObj?.status}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={isPrimary}
                          onClick={() => handleSwitchBgpPath(dir)}
                          className={`w-full rounded-lg py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                            isPrimary
                              ? 'bg-emerald-600/30 text-emerald-200 cursor-default'
                              : 'bg-cyan-600 text-white hover:bg-cyan-500'
                          }`}
                        >
                          {isPrimary ? 'Serving Live Traffic' : 'Pin BGP Local-Pref 250'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="noc-card rounded-xl p-6 space-y-4 xl:col-span-5">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h3 className="font-display text-sm font-bold text-slate-100">
                    BGP Failover Audit &amp; Carrier RFO Export
                  </h3>
                  <button
                    type="button"
                    onClick={() => setRfoModalRoute(selectedRoute)}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Open RFO Report</span>
                  </button>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {bgpFailoverLog.map((entry, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2.5 font-mono text-[11px] text-slate-300"
                    >
                      {entry}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: MULTINATIONAL BILLING & POP-TO-POP LATENCY */}
          {activeTab === 'mnc-billing' && (
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              <div className="noc-card rounded-xl p-6 space-y-4 xl:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-100">
                      Global POP-to-POP RTT, Jitter &amp; SLA Benchmark Matrix
                    </h3>
                    <p className="text-xs text-slate-400">
                      Real-time latency probe across international submarine landing corridors
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={probingLatency}
                    onClick={handleProbeGlobalLatency}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${probingLatency ? 'animate-spin' : ''}`} />
                    <span>{probingLatency ? 'Probing...' : 'Probe Corridors'}</span>
                  </button>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#080d18]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 bg-[#0b1220] text-[11px] text-slate-400">
                      <tr>
                        <th className="px-3.5 py-2.5">Corridor</th>
                        <th className="px-3.5 py-2.5">Active Subsea Path</th>
                        <th className="px-3.5 py-2.5 text-right">RTT</th>
                        <th className="px-3.5 py-2.5 text-right">Jitter</th>
                        <th className="px-3.5 py-2.5 text-right">SLA Compliance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                      {latencies.map((row) => {
                        const withinSla = row.rttMs <= row.slaTargetMs;
                        return (
                          <tr key={row.id}>
                            <td className="px-3.5 py-2.5 font-sans font-semibold text-slate-100">
                              {row.corridor}
                            </td>
                            <td className="px-3.5 py-2.5 text-[11px] text-cyan-300">
                              {row.primaryPath}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-bold text-emerald-400">
                              {row.rttMs} ms
                            </td>
                            <td className="px-3.5 py-2.5 text-right text-slate-300">
                              {row.jitterMs} ms
                            </td>
                            <td className="px-3.5 py-2.5 text-right">
                              <span className={withinSla ? 'text-emerald-400' : 'text-amber-300'}>
                                &le; {row.slaTargetMs} ms ({withinSla ? 'PASS' : 'WARN'})
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="noc-card rounded-xl p-6 space-y-4 xl:col-span-5">
                <div className="border-b border-slate-800 pb-3">
                  <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
                    <CreditCard className="h-4 w-4 text-amber-400" />
                    <span>Cross-Border SWIFT / Wire / LC Settlements</span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Converted dynamically at live rate ({FX_RATES_FROM_USD[currency].label})
                  </p>
                </div>
                <div className="space-y-2.5">
                  {shares.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#080d18] p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-100">{s.buyerName}</div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {s.waveSpeedGbps}G {s.cableName} · SWIFT/TT Wire
                        </div>
                      </div>
                      <div className="text-right font-mono font-bold text-emerald-400 tabular-nums shrink-0">
                        {formatMoney(s.monthlyRevenueUsd + s.crossConnectUsd)}/mo
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: WHITE-LABEL MNC BUYER PORTAL & EXTRA ADD-ON PACKAGE */}
          {activeTab === 'buyer-portal' && (
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              <div className="noc-card rounded-xl p-6 space-y-4 xl:col-span-7">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
                      <ShieldCheck className="h-4 w-4 text-emerald-400" />
                      <span>White-Label Multinational Buyer Self-Portal Preview</span>
                    </h3>
                    <p className="text-xs text-slate-400">
                      What global carrier &amp; hyperscaler buyers see under {brandName}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-emerald-400">
                    MEF 3.0 · 99.99% SLA
                  </span>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#080d18] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-100">
                        {shares[0]?.buyerName || 'Singtel Global Carrier Desk'}
                      </div>
                      <div className="font-mono text-[11px] text-cyan-300">
                        Circuit ID: CID-SMW5-100G-0091 · {shares[0]?.route}
                      </div>
                    </div>
                    <div className="font-mono text-xs font-bold text-emerald-400">
                      100.00% Uptime (30d)
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
                    <div className="rounded-lg border border-slate-800 bg-[#0b1220] p-2.5">
                      <div className="text-slate-500">Protection</div>
                      <div className="font-bold text-slate-100">1+1 East/West</div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-[#0b1220] p-2.5">
                      <div className="text-slate-500">Live Optical Rx</div>
                      <div className="font-bold text-emerald-400">-11.4 dBm</div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-[#0b1220] p-2.5">
                      <div className="text-slate-500">Next SWIFT Inv.</div>
                      <div className="font-bold text-amber-300">
                        {formatMoney((shares[0]?.monthlyRevenueUsd || 4850) + 350)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="noc-card rounded-xl p-6 space-y-4 xl:col-span-5">
                <div className="border-b border-slate-800 pb-3">
                  <h3 className="font-display text-sm font-bold text-slate-100">
                    Head Portal Extra Package Control
                  </h3>
                  <p className="text-xs text-slate-400">
                    Control whether this customer tenant gets the Submarine Cable Add-On included
                  </p>
                </div>
                <div className="space-y-2 text-xs text-slate-300">
                  <div>
                    Status:{' '}
                    <span className="font-mono font-bold text-cyan-300">
                      {addon.enabled ? 'Included in Tenant Plan' : addon.requestStatus}
                    </span>
                  </div>
                  <div>
                    Standard Add-On Price:{' '}
                    <span className="font-mono font-bold text-amber-300">
                      ৳{addon.priceBdt.toLocaleString()}/mo (${addon.priceUsd}/mo)
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  {isHeadOrSystem && (
                    <button
                      type="button"
                      disabled={addonBusy}
                      onClick={() => void handleToggleAddon(!addon.enabled)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-white whitespace-nowrap ${
                        addon.enabled
                          ? 'bg-rose-600 hover:bg-rose-500'
                          : 'bg-emerald-600 hover:bg-emerald-500'
                      }`}
                    >
                      {addon.enabled ? <Lock className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                      <span>{addon.enabled ? 'Exclude Add-On' : 'Include Add-On Now'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={addonBusy}
                    onClick={() => void handleSubmitExtraRequest()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-bold text-cyan-300 hover:bg-cyan-500/20 whitespace-nowrap"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Log Request Order in Head Portal</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal: Provision New 10G–400G Consortium / IRU Wave Lease */}
      {showAddShareModal && (
        <div className="noc-drawer-backdrop fixed inset-0 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateShare}
            className="noc-card w-full max-w-lg rounded-2xl border border-cyan-500/40 bg-[#0b1220] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h4 className="font-display text-sm font-bold text-slate-100">
                Provision Consortium Wave / IRU Lease
              </h4>
              <button
                type="button"
                onClick={() => setShowAddShareModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div>
                <label className="block font-semibold text-slate-300">Multinational Buyer Name</label>
                <input
                  type="text"
                  required
                  value={newBuyerName}
                  onChange={(e) => setNewBuyerName(e.target.value)}
                  placeholder="e.g. Telstra International"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-300">Country / Hub</label>
                <input
                  type="text"
                  value={newBuyerCountry}
                  onChange={(e) => setNewBuyerCountry(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-300">Subsea Cable System</label>
                <select
                  value={newCableName}
                  onChange={(e) => setNewCableName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-slate-100"
                >
                  <option value="SEA-ME-WE 5">SEA-ME-WE 5</option>
                  <option value="SEA-ME-WE 6">SEA-ME-WE 6</option>
                  <option value="PEACE / Westbound">PEACE / Westbound</option>
                  <option value="ITC Terrestrial + SMW-6">ITC Terrestrial + SMW-6</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-300">Corridor Route</label>
                <input
                  type="text"
                  value={newRoutePath}
                  onChange={(e) => setNewRoutePath(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-300">Wave Capacity</label>
                <select
                  value={newWaveSpeed}
                  onChange={(e) => setNewWaveSpeed(Number(e.target.value) as 10 | 40 | 100 | 400)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-slate-100"
                >
                  <option value={10}>10G Wave</option>
                  <option value={40}>40G Wave</option>
                  <option value={100}>100G Lambda</option>
                  <option value={400}>400G Spectrum</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-300">Protection</label>
                <select
                  value={newProtection}
                  onChange={(e) =>
                    setNewProtection(
                      e.target.value as 'Protected 1+1' | 'Unprotected Wet' | 'Diversity Trio'
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-slate-100"
                >
                  <option value="Protected 1+1">Protected 1+1</option>
                  <option value="Diversity Trio">Diversity Trio</option>
                  <option value="Unprotected Wet">Unprotected Wet</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-300">Contract Type</label>
                <select
                  value={newContractType}
                  onChange={(e) =>
                    setNewContractType(
                      e.target.value as '15-Yr IRU' | 'Consortium MIU' | 'Annual Lease'
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-slate-100"
                >
                  <option value="15-Yr IRU">15-Yr IRU</option>
                  <option value="Consortium MIU">Consortium MIU</option>
                  <option value="Annual Lease">Annual Lease</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-300">Monthly MRC (USD)</label>
                <input
                  type="number"
                  min={100}
                  value={newMonthlyUsd}
                  onChange={(e) => setNewMonthlyUsd(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-slate-100 tabular-nums"
                />
              </div>
            </div>
            {newContractType === '15-Yr IRU' && (
              <div className="text-xs">
                <label className="block font-semibold text-slate-300">Upfront IRU CAPEX (USD)</label>
                <input
                  type="number"
                  min={0}
                  value={newIruCapexUsd}
                  onChange={(e) => setNewIruCapexUsd(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-slate-100 tabular-nums"
                />
              </div>
            )}
            <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => setShowAddShareModal(false)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500"
              >
                Save Lease
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Carrier RFO & SLA Credit Report */}
      {rfoModalRoute && (() => {
        const isFault = rfoModalRoute.status === 'Shunt Fault';
        const rfoText = [
          `CARRIER REASON FOR OUTAGE (RFO) & SLA COMPLIANCE REPORT`,
          `Operator: ${brandName}`,
          `System: ${rfoModalRoute.name} (${rfoModalRoute.systemCode})`,
          `Segment: ${rfoModalRoute.clsPair}`,
          `Status: ${rfoModalRoute.status} | Protection Switch: 48ms Auto-BGP (${activeBgpPrimary})`,
          isFault
            ? `Root Cause: Subsea COTDR Shunt Fault detected @ ${rfoModalRoute.faultKm} km from CLS. Repair Ship ${rfoModalRoute.repairShip} dispatched (ETA ${rfoModalRoute.repairEtaHours}h).`
            : `Root Cause: Scheduled optical OSNR & PFE preventive verification (Nominal ${rfoModalRoute.osnrDb} dB).`,
          `SLA Standing: 99.99% Protected Path Preserved (SLA Credit Due: $0.00)`,
          `Issued At: ${new Date().toISOString()}`,
        ].join('\n');

        return (
          <div className="noc-drawer-backdrop fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="noc-card w-full max-w-lg rounded-2xl border border-amber-500/40 bg-[#0b1220] p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h4 className="font-display text-sm font-bold text-slate-100">
                  Formal Carrier RFO Report — {rfoModalRoute.systemCode}
                </h4>
                <button
                  type="button"
                  onClick={() => setRfoModalRoute(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <pre className="whitespace-pre-wrap rounded-xl border border-slate-800 bg-[#070b14] p-4 font-mono text-[11px] leading-relaxed text-slate-200">
                {rfoText}
              </pre>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(rfoText);
                    setCopiedRfo(true);
                    setTimeout(() => setCopiedRfo(false), 1800);
                    onNotify('Copied Carrier RFO report to clipboard.');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  {copiedRfo ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedRfo ? 'Copied!' : 'Copy Formal RFO'}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
