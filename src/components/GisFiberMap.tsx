import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Activity,
  AlertTriangle,
  Box,
  Building2,
  Cable,
  Calculator,
  Download,
  Globe,
  Home,
  Layers,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Moon,
  Navigation,
  Network,
  Radio,
  Route,
  Router,
  Server,
  Share2,
  Ticket,
  UserCheck,
  Waypoints,
  Wifi,
  X,
} from 'lucide-react';
import {
  BackboneRoute,
  CorporateTunnelLink,
  FieldAsset,
  OltDevice,
  OpticalHealth,
  OpticalSplitter,
  PopStation,
  StaffAttendancePayroll,
  Subscriber,
  SupportTicket,
  TransmissionCarrier,
  WholesalePartnerLink,
} from '../types';
import {
  DHAKA_DEFAULT_CENTER,
  formatDistanceMeters,
  getOltCoords,
  getSplitterPortStats,
  getSubscriberCoords,
  haversineMeters,
  isValidLatLng,
} from '../utils/geo';
import {
  computeFiberSplicingAnalysis,
  FiberSplicingDiagramOverlay,
} from './FiberSplicingDiagramOverlay';
import { CoreLinkTelemetryGraph } from './CoreLinkTelemetryGraph';
import {
  buildNetworkKml,
  downloadTextFile,
  evaluateFtthFeasibility,
  type ImportedGeoFeature,
} from '../utils/fttxGeoExport';
import {
  buildFiberPathTrace,
  type FiberTraceHop,
  type OpticalWavelengthNm,
  traceStatusColor,
} from '../utils/fiberPathTrace';
import { FiberPathTracePanel } from './FiberPathTracePanel';

export type GisLayerMode = 'all' | 'backbone' | 'ftth' | 'tunnels';

export interface GisFiberMapProps {
  olts: OltDevice[];
  splitters: OpticalSplitter[];
  subscribers: Subscriber[];
  popStations?: PopStation[];
  backboneRoutes?: BackboneRoute[];
  corporateTunnels?: CorporateTunnelLink[];
  wholesaleLinks?: WholesalePartnerLink[];
  fieldAssets?: FieldAsset[];
  staffPayroll?: StaffAttendancePayroll[];
  tickets?: SupportTicket[];
  initialLayerMode?: GisLayerMode;
  highlightedSplitterId?: string | null;
  highlightedSubId?: string | null;
  highlightedBackboneId?: string | null;
  highlightedTunnelId?: string | null;
  highlightedWholesaleId?: string | null;
  highlightedAssetId?: string | null;
  onSelectOnu?: (sub: Subscriber) => void;
  onOpenTjSplice?: (asset: FieldAsset) => void;
  onOpenTr069?: (userId: string) => void;
  pickWaypointActive?: boolean;
  onPickWaypointCoords?: (lat: number, lng: number) => void;
  importedGeoFeatures?: ImportedGeoFeature[];
  feasibilityPin?: { lat: number; lng: number } | null;
  onFeasibilityPinChange?: (pin: { lat: number; lng: number } | null) => void;
  onOpenFttxSuite?: (tab?: 'feasibility' | 'kml') => void;
}

type MapFocus =
  | { kind: 'olt'; id: string }
  | { kind: 'splitter'; id: string }
  | { kind: 'onu'; id: string }
  | { kind: 'backbone'; id: string }
  | { kind: 'pop'; id: string }
  | { kind: 'tunnel'; id: string }
  | { kind: 'wholesale'; id: string }
  | { kind: 'asset'; id: string }
  | { kind: 'engineer'; id: string }
  | { kind: 'ticket'; id: string };

type BaseLayerMode = 'dark' | 'osm' | 'satellite';

const FREE_TILE_LAYERS = {
  darkBase: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri World Dark Gray Canvas',
  },
  darkReference: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Labels &copy; Esri Reference',
  },
  osm: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors (Dark NOC Filter)',
  },
  satelliteImagery: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri World Imagery',
  },
  satelliteLabels: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Labels &copy; Esri Reference',
  },
};

function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function healthStrokeColor(health: OpticalHealth): string {
  if (health === 'Optimal') return '#10b981';
  if (health === 'Weak Signal') return '#f59e0b';
  return '#ef4444';
}

function carrierStrokeColor(carrier: TransmissionCarrier, status: BackboneRoute['status']): string {
  if (status === 'Fiber Cut') return '#ef4444';
  if (carrier === 'Summit Communications (NTTN)') return '#a855f7';
  if (carrier === 'Fiber@Home (NTTN)') return '#f59e0b';
  return '#06b6d4';
}

export const GisFiberMap: React.FC<GisFiberMapProps> = ({
  olts,
  splitters,
  subscribers,
  popStations = [],
  backboneRoutes = [],
  corporateTunnels = [],
  wholesaleLinks = [],
  fieldAssets = [],
  staffPayroll = [],
  tickets = [],
  initialLayerMode = 'all',
  highlightedSplitterId,
  highlightedSubId,
  highlightedBackboneId,
  highlightedTunnelId,
  highlightedWholesaleId,
  highlightedAssetId,
  onSelectOnu,
  onOpenTjSplice,
  onOpenTr069,
  pickWaypointActive = false,
  onPickWaypointCoords,
  importedGeoFeatures = [],
  feasibilityPin,
  onFeasibilityPinChange,
  onOpenFttxSuite,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileGroupRef = useRef<L.LayerGroup | null>(null);
  const linesLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const hasFittedInitialRef = useRef(false);
  const pickActiveRef = useRef(pickWaypointActive);
  const pickCbRef = useRef(onPickWaypointCoords);

  const [feasibilityMode, setFeasibilityMode] = useState(false);
  const [localFeasibilityPin, setLocalFeasibilityPin] = useState<{ lat: number; lng: number } | null>(null);
  const activeFeasibilityPin = feasibilityPin !== undefined ? feasibilityPin : localFeasibilityPin;
  const feasibilityModeRef = useRef(feasibilityMode);
  const feasibilityCbRef = useRef(onFeasibilityPinChange);

  useEffect(() => {
    feasibilityModeRef.current = feasibilityMode;
    feasibilityCbRef.current = onFeasibilityPinChange;
  }, [feasibilityMode, onFeasibilityPinChange]);

  useEffect(() => {
    pickActiveRef.current = pickWaypointActive;
    pickCbRef.current = onPickWaypointCoords;
  }, [pickWaypointActive, onPickWaypointCoords]);

  // Default to Dark NOC Mode (CartoDB Dark Matter — 100% free, zero API key)
  const [baseLayer, setBaseLayer] = useState<BaseLayerMode>('dark');
  const [layerMode, setLayerMode] = useState<GisLayerMode>(initialLayerMode);
  const [showOnus, setShowOnus] = useState(true);
  const [showFieldAssets, setShowFieldAssets] = useState(true);
  const [showFieldRadar, setShowFieldRadar] = useState(true);
  const [showSplicingOverlay, setShowSplicingOverlay] = useState(false);
  const [traceMode, setTraceMode] = useState(false);
  const [tracedSubId, setTracedSubId] = useState<string | null>(null);
  const [traceWavelength, setTraceWavelength] = useState<OpticalWavelengthNm>(1490);
  const [activeTraceHopId, setActiveTraceHopId] = useState<string | null>(null);
  const traceModeRef = useRef(traceMode);

  useEffect(() => {
    traceModeRef.current = traceMode;
  }, [traceMode]);
  const [selected, setSelected] = useState<MapFocus | null>(() => {
    if (highlightedAssetId) return { kind: 'asset', id: highlightedAssetId };
    if (highlightedBackboneId) return { kind: 'backbone', id: highlightedBackboneId };
    if (highlightedTunnelId) return { kind: 'tunnel', id: highlightedTunnelId };
    if (highlightedWholesaleId) return { kind: 'wholesale', id: highlightedWholesaleId };
    if (highlightedSubId) return { kind: 'onu', id: highlightedSubId };
    if (highlightedSplitterId) return { kind: 'splitter', id: highlightedSplitterId };
    if (initialLayerMode === 'backbone' && backboneRoutes[0]) {
      return { kind: 'backbone', id: backboneRoutes[0].id };
    }
    if (initialLayerMode === 'tunnels' && corporateTunnels[0]) {
      return { kind: 'tunnel', id: corporateTunnels[0].id };
    }
    return backboneRoutes[0]
      ? { kind: 'backbone', id: backboneRoutes[0].id }
      : splitters[0]
        ? { kind: 'splitter', id: splitters[0].id }
        : null;
  });

  // Sync external focus props
  useEffect(() => {
    if (highlightedAssetId) {
      setLayerMode((prev) => (prev === 'backbone' ? 'all' : prev));
      setShowFieldAssets(true);
      setSelected({ kind: 'asset', id: highlightedAssetId });
    } else if (highlightedBackboneId) {
      setLayerMode((prev) => (prev === 'ftth' ? 'all' : prev));
      setSelected({ kind: 'backbone', id: highlightedBackboneId });
    } else if (highlightedTunnelId) {
      setLayerMode((prev) => (prev === 'ftth' ? 'all' : prev));
      setSelected({ kind: 'tunnel', id: highlightedTunnelId });
    } else if (highlightedWholesaleId) {
      setLayerMode((prev) => (prev === 'ftth' ? 'all' : prev));
      setSelected({ kind: 'wholesale', id: highlightedWholesaleId });
    } else if (highlightedSubId) {
      setLayerMode((prev) => (prev === 'backbone' ? 'all' : prev));
      setSelected({ kind: 'onu', id: highlightedSubId });
    } else if (highlightedSplitterId) {
      setLayerMode((prev) => (prev === 'backbone' ? 'all' : prev));
      setSelected({ kind: 'splitter', id: highlightedSplitterId });
    }
  }, [
    highlightedAssetId,
    highlightedBackboneId,
    highlightedTunnelId,
    highlightedWholesaleId,
    highlightedSubId,
    highlightedSplitterId,
  ]);

  const showBackboneLayer = layerMode === 'all' || layerMode === 'backbone';
  const showFtthLayer = layerMode === 'all' || layerMode === 'ftth';
  const showTunnelLayer = layerMode === 'all' || layerMode === 'tunnels';

  // Resolved GPS coordinates for FTTH nodes
  const oltCoordMap = useMemo(() => {
    const map = new Map<string, { olt: OltDevice; lat: number; lng: number }>();
    olts.forEach((o, idx) => {
      const c = getOltCoords(o, idx);
      map.set(o.id, { olt: o, lat: c.lat, lng: c.lng });
    });
    return map;
  }, [olts]);

  const splitterCoordMap = useMemo(() => {
    const map = new Map<string, { splitter: OpticalSplitter; lat: number; lng: number }>();
    splitters.forEach((sp, idx) => {
      const valid = isValidLatLng(sp.latitude, sp.longitude);
      map.set(sp.id, {
        splitter: sp,
        lat: valid ? sp.latitude : DHAKA_DEFAULT_CENTER.lat + idx * 0.004,
        lng: valid ? sp.longitude : DHAKA_DEFAULT_CENTER.lng + idx * 0.004,
      });
    });
    return map;
  }, [splitters]);

  const subscriberCoordMap = useMemo(() => {
    const map = new Map<string, { sub: Subscriber; lat: number; lng: number; isEstimated: boolean }>();
    subscribers.forEach((sub) => {
      const sp = splitters.find((x) => x.id === sub.splitterId);
      const c = getSubscriberCoords(sub, sp);
      map.set(sub.id, { sub, lat: c.lat, lng: c.lng, isEstimated: c.isEstimated });
    });
    return map;
  }, [subscribers, splitters]);

  // Compute live end-to-end OLT -> (TJ Closure) -> Splitter -> ONU attenuation trace
  const activeFiberTrace = useMemo(() => {
    if (!traceMode || !tracedSubId) return null;
    const subNode = subscriberCoordMap.get(tracedSubId);
    if (!subNode) return null;
    const spNode = splitterCoordMap.get(subNode.sub.splitterId) || null;
    const oltNode =
      (spNode ? oltCoordMap.get(spNode.splitter.oltId) : oltCoordMap.get(subNode.sub.oltId)) ||
      oltCoordMap.values().next().value ||
      null;
    return buildFiberPathTrace({
      subscriber: subNode.sub,
      subCoords: { lat: subNode.lat, lng: subNode.lng },
      splitter: spNode,
      olt: oltNode,
      fieldAssets,
      wavelengthNm: traceWavelength,
    });
  }, [traceMode, tracedSubId, subscriberCoordMap, splitterCoordMap, oltCoordMap, fieldAssets, traceWavelength]);

  const fitTracedPath = (targetTrace = activeFiberTrace) => {
    const map = mapRef.current;
    if (!map || !targetTrace || targetTrace.hops.length === 0) return;
    const pts: L.LatLngExpression[] = targetTrace.hops.map((h) => [h.lat, h.lng]);
    if (pts.length >= 2) {
      map.fitBounds(L.latLngBounds(pts), { padding: [72, 72], maxZoom: 16, animate: true });
    } else {
      map.setView(pts[0], 15, { animate: true });
    }
  };

  const startTraceForSubscriber = (subId: string) => {
    setFeasibilityMode(false);
    setLayerMode((prev) => (prev === 'backbone' || prev === 'tunnels' ? 'all' : prev));
    setShowOnus(true);
    setTraceMode(true);
    setTracedSubId(subId);
    setActiveTraceHopId(null);
    setSelected({ kind: 'onu', id: subId });
  };

  const toggleTraceMode = () => {
    if (traceMode) {
      setTraceMode(false);
      setActiveTraceHopId(null);
      return;
    }
    setFeasibilityMode(false);
    setLayerMode((prev) => (prev === 'backbone' || prev === 'tunnels' ? 'all' : prev));
    setShowOnus(true);
    setTraceMode(true);
    if (!tracedSubId) {
      const preferred =
        (selected?.kind === 'onu' ? subscribers.find((s) => s.id === selected.id) : null) ||
        subscribers.find((s) => s.opticalHealth === 'LOS / Critical') ||
        subscribers.find((s) => s.opticalHealth === 'Weak Signal') ||
        subscribers[0] ||
        null;
      if (preferred) {
        setTracedSubId(preferred.id);
        setSelected({ kind: 'onu', id: preferred.id });
      }
    }
  };

  const handleFocusTraceHop = (hop: FiberTraceHop) => {
    setActiveTraceHopId(hop.id);
    const map = mapRef.current;
    if (map && isValidLatLng(hop.lat, hop.lng)) {
      map.setView([hop.lat, hop.lng], 16, { animate: true });
    }
  };

  useEffect(() => {
    if (activeFiberTrace && !activeTraceHopId) {
      const t = window.setTimeout(() => fitTracedPath(activeFiberTrace), 60);
      return () => window.clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFiberTrace?.subscriber.id, traceMode]);

  const fitActiveBounds = (targetMode: GisLayerMode = layerMode) => {
    const map = mapRef.current;
    if (!map) return;
    const pts: L.LatLngExpression[] = [];

    if (targetMode === 'backbone' || targetMode === 'all') {
      backboneRoutes.forEach((r) => {
        r.waypoints.forEach((wp) => {
          if (isValidLatLng(wp.lat, wp.lng)) pts.push([wp.lat, wp.lng]);
        });
      });
      popStations.forEach((p) => {
        if (isValidLatLng(p.latitude, p.longitude)) pts.push([p.latitude!, p.longitude!]);
      });
    }
    if (targetMode === 'tunnels' || targetMode === 'all') {
      corporateTunnels.forEach((t) => {
        if (isValidLatLng(t.localIspPopLat, t.localIspPopLng)) pts.push([t.localIspPopLat, t.localIspPopLng]);
        if (isValidLatLng(t.branchLat, t.branchLng)) pts.push([t.branchLat, t.branchLng]);
      });
      wholesaleLinks.forEach((w) => {
        if (isValidLatLng(w.latitude, w.longitude)) pts.push([w.latitude, w.longitude]);
      });
    }
    if (targetMode === 'ftth' || (targetMode === 'all' && pts.length === 0)) {
      oltCoordMap.forEach((v) => pts.push([v.lat, v.lng]));
      splitterCoordMap.forEach((v) => pts.push([v.lat, v.lng]));
      if (showFieldAssets) {
        fieldAssets.forEach((fa) => {
          if (isValidLatLng(fa.latitude, fa.longitude)) pts.push([fa.latitude, fa.longitude]);
        });
      }
      if (showOnus) {
        subscriberCoordMap.forEach((v) => pts.push([v.lat, v.lng]));
      }
    }

    if (pts.length >= 2) {
      map.fitBounds(L.latLngBounds(pts), {
        padding: [44, 44],
        maxZoom: targetMode === 'ftth' ? 16 : 13,
      });
    } else if (pts.length === 1) {
      map.setView(pts[0], 13);
    } else {
      map.setView([DHAKA_DEFAULT_CENTER.lat, DHAKA_DEFAULT_CENTER.lng], 7);
    }
  };

  // Initialize Leaflet map once (centered on Bangladesh [23.8103, 90.4125], maxZoom 19)
  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [23.8103, 90.4125],
      zoom: 7,
      maxZoom: 19,
      zoomControl: true,
      attributionControl: true,
    });

    const tileGroup = L.layerGroup().addTo(map);
    L.tileLayer(FREE_TILE_LAYERS.darkBase.url, {
      maxZoom: 16,
      maxNativeZoom: 16,
      attribution: FREE_TILE_LAYERS.darkBase.attribution,
    }).addTo(tileGroup);
    L.tileLayer(FREE_TILE_LAYERS.darkReference.url, {
      maxZoom: 16,
      maxNativeZoom: 16,
      attribution: FREE_TILE_LAYERS.darkReference.attribution,
      opacity: 0.92,
    }).addTo(tileGroup);

    const linesLayer = L.layerGroup().addTo(map);
    const markersLayer = L.layerGroup().addTo(map);

    map.on('click', (ev: L.LeafletMouseEvent) => {
      const lat = Number(ev.latlng.lat.toFixed(6));
      const lng = Number(ev.latlng.lng.toFixed(6));
      if (pickActiveRef.current && pickCbRef.current) {
        pickCbRef.current(lat, lng);
        return;
      }
      if (feasibilityModeRef.current) {
        const pin = { lat, lng };
        setLocalFeasibilityPin(pin);
        feasibilityCbRef.current?.(pin);
        setSelected(null);
      }
    });

    mapRef.current = map;
    tileGroupRef.current = tileGroup;
    linesLayerRef.current = linesLayer;
    markersLayerRef.current = markersLayer;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      tileGroupRef.current = null;
      linesLayerRef.current = null;
      markersLayerRef.current = null;
      hasFittedInitialRef.current = false;
    };
  }, []);

  // Switch tile basemap cleanly (Esri Dark Gray Canvas / OSM Dark NOC Filter / Esri Satellite Hybrid)
  useEffect(() => {
    const tileGroup = tileGroupRef.current;
    if (!tileGroup) return;
    tileGroup.clearLayers();

    if (baseLayer === 'dark') {
      L.tileLayer(FREE_TILE_LAYERS.darkBase.url, {
        maxZoom: 19,
        maxNativeZoom: 16,
        attribution: FREE_TILE_LAYERS.darkBase.attribution,
      }).addTo(tileGroup);
      L.tileLayer(FREE_TILE_LAYERS.darkReference.url, {
        maxZoom: 19,
        maxNativeZoom: 16,
        attribution: FREE_TILE_LAYERS.darkReference.attribution,
        opacity: 0.92,
      }).addTo(tileGroup);
    } else if (baseLayer === 'osm') {
      L.tileLayer(FREE_TILE_LAYERS.osm.url, {
        maxZoom: 19,
        attribution: FREE_TILE_LAYERS.osm.attribution,
        className: 'noc-osm-dark-tiles',
      }).addTo(tileGroup);
    } else {
      L.tileLayer(FREE_TILE_LAYERS.satelliteImagery.url, {
        maxZoom: 19,
        attribution: FREE_TILE_LAYERS.satelliteImagery.attribution,
      }).addTo(tileGroup);
      L.tileLayer(FREE_TILE_LAYERS.satelliteLabels.url, {
        maxZoom: 19,
        attribution: FREE_TILE_LAYERS.satelliteLabels.attribution,
        opacity: 0.92,
      }).addTo(tileGroup);
    }
  }, [baseLayer]);

  // Fit bounds once when coordinates first populate
  useEffect(() => {
    if (hasFittedInitialRef.current) return;
    const total =
      backboneRoutes.length +
      popStations.length +
      oltCoordMap.size +
      splitterCoordMap.size +
      subscriberCoordMap.size;
    if (total > 0 && mapRef.current) {
      hasFittedInitialRef.current = true;
      window.setTimeout(() => {
        fitActiveBounds(layerMode);
      }, 180);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backboneRoutes.length, popStations.length, oltCoordMap.size, splitterCoordMap.size]);

  // Pan/zoom smoothly when user selects an entity
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selected) return;

    if (selected.kind === 'backbone') {
      const route = backboneRoutes.find((r) => r.id === selected.id);
      if (route && route.waypoints.length >= 2) {
        const pts: L.LatLngExpression[] = route.waypoints.map((wp) => [wp.lat, wp.lng]);
        map.fitBounds(L.latLngBounds(pts), { padding: [54, 54], maxZoom: 11, animate: true });
      }
    } else if (selected.kind === 'pop') {
      const pop = popStations.find((p) => p.id === selected.id);
      if (pop && isValidLatLng(pop.latitude, pop.longitude)) {
        map.setView([pop.latitude!, pop.longitude!], 11, { animate: true });
      }
    } else if (selected.kind === 'tunnel') {
      const tun = corporateTunnels.find((t) => t.id === selected.id);
      if (tun) {
        const pts: L.LatLngExpression[] = [
          [tun.localIspPopLat, tun.localIspPopLng],
          [tun.branchLat, tun.branchLng],
        ];
        map.fitBounds(L.latLngBounds(pts), { padding: [70, 70], maxZoom: 14, animate: true });
      }
    } else if (selected.kind === 'wholesale') {
      const whl = wholesaleLinks.find((w) => w.id === selected.id);
      if (whl && isValidLatLng(whl.latitude, whl.longitude)) {
        const pts: L.LatLngExpression[] = [[whl.latitude, whl.longitude]];
        const pop = popStations.find((p) => p.id === whl.popId);
        if (pop && isValidLatLng(pop.latitude, pop.longitude)) {
          pts.push([pop.latitude!, pop.longitude!]);
        }
        if (pts.length >= 2) {
          map.fitBounds(L.latLngBounds(pts), { padding: [64, 64], maxZoom: 14, animate: true });
        } else {
          map.setView(pts[0], 13, { animate: true });
        }
      }
    } else if (selected.kind === 'onu') {
      const subNode = subscriberCoordMap.get(selected.id);
      if (!subNode) return;
      const pts: L.LatLngExpression[] = [[subNode.lat, subNode.lng]];
      const spNode = splitterCoordMap.get(subNode.sub.splitterId);
      if (spNode) {
        pts.push([spNode.lat, spNode.lng]);
        const oltNode = oltCoordMap.get(spNode.splitter.oltId);
        if (oltNode) pts.push([oltNode.lat, oltNode.lng]);
      }
      if (pts.length >= 2) {
        map.fitBounds(L.latLngBounds(pts), { padding: [64, 64], maxZoom: 16, animate: true });
      } else {
        map.panTo(pts[0], { animate: true });
      }
    } else if (selected.kind === 'splitter') {
      const spNode = splitterCoordMap.get(selected.id);
      if (!spNode) return;
      const pts: L.LatLngExpression[] = [[spNode.lat, spNode.lng]];
      subscribers.forEach((s) => {
        if (s.splitterId === spNode.splitter.id) {
          const sn = subscriberCoordMap.get(s.id);
          if (sn) pts.push([sn.lat, sn.lng]);
        }
      });
      if (pts.length >= 2) {
        map.fitBounds(L.latLngBounds(pts), { padding: [64, 64], maxZoom: 16, animate: true });
      } else {
        map.setView([spNode.lat, spNode.lng], 15, { animate: true });
      }
    } else if (selected.kind === 'olt') {
      const oltNode = oltCoordMap.get(selected.id);
      if (oltNode) {
        map.setView([oltNode.lat, oltNode.lng], 14, { animate: true });
      }
    } else if (selected.kind === 'asset') {
      const fa = fieldAssets.find((a) => a.id === selected.id);
      if (fa && isValidLatLng(fa.latitude, fa.longitude)) {
        map.setView([fa.latitude, fa.longitude], 16, { animate: true });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.kind, selected?.id]);

  // Render all active layers cleanly
  useEffect(() => {
    const linesLayer = linesLayerRef.current;
    const markersLayer = markersLayerRef.current;
    if (!linesLayer || !markersLayer) return;

    linesLayer.clearLayers();
    markersLayer.clearLayers();

    const activeOltIds = new Set<string>();
    const activeSplitterIds = new Set<string>();
    const activeSubIds = new Set<string>();
    const hasFtthFocus = selected?.kind === 'olt' || selected?.kind === 'splitter' || selected?.kind === 'onu';

    if (selected?.kind === 'olt') {
      activeOltIds.add(selected.id);
      splitters.forEach((sp) => {
        if (sp.oltId === selected.id) {
          activeSplitterIds.add(sp.id);
          subscribers.forEach((s) => {
            if (s.splitterId === sp.id) activeSubIds.add(s.id);
          });
        }
      });
    } else if (selected?.kind === 'splitter') {
      const sp = splitters.find((x) => x.id === selected.id);
      if (sp) {
        activeSplitterIds.add(sp.id);
        activeOltIds.add(sp.oltId);
        subscribers.forEach((s) => {
          if (s.splitterId === sp.id) activeSubIds.add(s.id);
        });
      }
    } else if (selected?.kind === 'onu') {
      const sub = subscribers.find((x) => x.id === selected.id);
      if (sub) {
        activeSubIds.add(sub.id);
        activeSplitterIds.add(sub.splitterId);
        const sp = splitters.find((x) => x.id === sub.splitterId);
        if (sp) activeOltIds.add(sp.oltId);
        else activeOltIds.add(sub.oltId);
      }
    }

    // ==================== LAYER A: NATIONAL NTTN BACKBONE & DISTRICT POPS ====================
    if (showBackboneLayer) {
      backboneRoutes.forEach((route) => {
        if (route.waypoints.length < 2) return;
        const coords: L.LatLngExpression[] = route.waypoints.map((w) => [w.lat, w.lng]);
        const color = carrierStrokeColor(route.carrier, route.status);
        const isSelected = selected?.kind === 'backbone' && selected.id === route.id;
        const dimmed = selected?.kind === 'backbone' && !isSelected;

        // Soft cyber-NOC glow halo under every NTTN backbone route
        L.polyline(coords, {
          color,
          weight: isSelected ? 13 : 9,
          opacity: dimmed ? 0.08 : isSelected ? 0.28 : 0.16,
          interactive: false,
        }).addTo(linesLayer);

        const baseWeight = isSelected ? 6 : 4.5;
        const baseOpacity = dimmed ? 0.3 : 0.94;
        const line = L.polyline(coords, {
          color,
          weight: baseWeight,
          opacity: baseOpacity,
          dashArray: route.status === 'Fiber Cut' ? '12 7' : route.status === 'Degraded' ? '8 4' : undefined,
          className: 'gis-fiber-interactive-line',
        }).addTo(linesLayer);

        // Subtle animated optical carrier pulse along active NTTN backbone routes
        if (route.status !== 'Fiber Cut' && !dimmed) {
          L.polyline(coords, {
            color: '#e0f2fe',
            weight: isSelected ? 2 : 1.5,
            opacity: isSelected ? 0.68 : 0.42,
            dashArray: '6 18',
            className: 'gis-fiber-active-pulse',
            interactive: false,
          }).addTo(linesLayer);
        }

        const routeCities = route.waypoints.map((w) => w.city).join(' → ');
        const loadPct = route.capacityGbps > 0 ? Math.round((route.currentLoadGbps / route.capacityGbps) * 100) : 0;
        const statusTone =
          route.status === 'Fiber Cut'
            ? '#f87171'
            : route.status === 'Degraded'
              ? '#fbbf24'
              : '#34d399';
        line.bindTooltip(
          `<div style="font-family:var(--font-mono);font-size:10px;line-height:1.45;min-width:190px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:2px;">
              <strong style="color:#f8fafc;">${escapeHtml(route.name)}</strong>
              <span style="color:${statusTone};font-weight:700;">${escapeHtml(route.status)}</span>
            </div>
            <div style="color:#94a3b8;">${escapeHtml(route.carrier)} · ${escapeHtml(route.linkId)}</div>
            <div style="color:#cbd5e1;">${escapeHtml(routeCities)}</div>
            <div style="margin-top:3px;padding-top:3px;border-top:1px solid rgba(51,65,85,0.7);color:#67e8f9;">
              ${route.distanceKm.toFixed(1)} km · Load ${route.currentLoadGbps.toFixed(1)}/${route.capacityGbps}G (${loadPct}%) · ${route.latencyMs}ms
            </div>
          </div>`,
          { sticky: true, className: 'noc-leaflet-tooltip' }
        );
        line.on('mouseover', () => {
          line.setStyle({ weight: baseWeight + 2, opacity: 1 });
          line.bringToFront();
        });
        line.on('mouseout', () => {
          line.setStyle({ weight: baseWeight, opacity: baseOpacity });
        });
        line.on('click', () => setSelected({ kind: 'backbone', id: route.id }));

        // Glowing NTTN Backbone Waypoint markers (non-POP transit cities)
        route.waypoints.forEach((wp) => {
          if (wp.popId && popStations.some((p) => p.id === wp.popId)) return;
          const wpIcon = L.divIcon({
            className: 'noc-waypoint-marker',
            html: `<div style="transform:translate(-50%,-50%);opacity:${dimmed ? 0.35 : 1};display:flex;align-items:center;gap:4px;cursor:pointer;">
              <div style="width:11px;height:11px;border-radius:9999px;background:${color};border:2px solid #090d16;box-shadow:0 0 10px ${color},0 0 4px #ffffff88;"></div>
              <span style="background:rgba(9,13,22,0.88);border:1px solid ${color}88;color:#e2e8f0;font-family:var(--font-mono);font-size:8.5px;font-weight:700;padding:1px 4px;border-radius:4px;white-space:nowrap;">${escapeHtml(wp.city)}</span>
            </div>`,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          });
          const wpMarker = L.marker([wp.lat, wp.lng], {
            icon: wpIcon,
            zIndexOffset: isSelected ? 420 : 210,
          }).addTo(markersLayer);
          wpMarker.bindTooltip(
            `<div style="font-family:var(--font-mono);font-size:10px;"><strong>${escapeHtml(wp.city)}</strong><br/>NTTN Waypoint · ${escapeHtml(route.carrier)}</div>`,
            { direction: 'top', offset: [0, -8], className: 'noc-leaflet-tooltip' }
          );
          wpMarker.on('click', () => setSelected({ kind: 'backbone', id: route.id }));
        });
      });

      // Glowing Core / District POP Office Markers
      popStations.forEach((pop) => {
        if (!isValidLatLng(pop.latitude, pop.longitude)) return;
        const isSelected = selected?.kind === 'pop' && selected.id === pop.id;
        const popColor =
          pop.status === 'Online' ? '#38bdf8' : pop.status === 'Battery Backup' ? '#f59e0b' : '#ef4444';
        const capShort = pop.capacityLabel ? pop.capacityLabel.split(' ')[0] : '10G';

        const icon = L.divIcon({
          className: 'noc-pop-marker',
          html: `<div style="transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div style="display:flex;align-items:center;gap:5px;background:#081020;border:2px solid ${isSelected ? '#22d3ee' : popColor};border-radius:8px;padding:3px 7px;box-shadow:0 0 ${isSelected ? 18 : 12}px ${popColor}88,0 4px 14px rgba(0,0,0,0.85);white-space:nowrap;">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="${popColor}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2" y="3" width="20" height="7" rx="1.5"/><rect x="2" y="14" width="20" height="7" rx="1.5"/>
                <line x1="6" y1="6.5" x2="6.01" y2="6.5"/><line x1="6" y1="17.5" x2="6.01" y2="17.5"/>
              </svg>
              <span style="font-family:var(--font-mono);font-size:10px;font-weight:700;color:#f8fafc;">${escapeHtml(pop.city || pop.code)}</span>
              <span style="font-family:var(--font-mono);font-size:9px;font-weight:700;color:#67e8f9;background:rgba(6,182,212,0.2);padding:0 4px;border-radius:3px;">${escapeHtml(capShort)}</span>
            </div>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const marker = L.marker([pop.latitude!, pop.longitude!], {
          icon,
          zIndexOffset: isSelected ? 600 : 350,
        }).addTo(markersLayer);

        marker.bindTooltip(
          `<div style="font-family:var(--font-mono);font-size:10px;">
            <strong>${escapeHtml(pop.code)} · ${escapeHtml(pop.name)}</strong><br/>
            ${escapeHtml(pop.coreRouterName || 'Core PE')} · BGP: ${escapeHtml(pop.bgpStatus || 'Established')} · OSPF: ${escapeHtml(pop.ospfStatus || 'Full')}<br/>
            Capacity: ${escapeHtml(pop.capacityLabel || '40G QSFP+')} · MAC Uplinks: ${pop.activeMacUplinks ?? 0} · ${pop.latencyMs ?? 1.5}ms
          </div>`,
          { direction: 'top', offset: [0, -14], className: 'noc-leaflet-tooltip' }
        );
        marker.on('click', () => setSelected({ kind: 'pop', id: pop.id }));
      });
    }

    // ==================== LAYER B: CORPORATE 3RD-PARTY TUNNELS & WHOLESALE ISP ====================
    if (showTunnelLayer) {
      const dhakaCoreLat = 23.8069;
      const dhakaCoreLng = 90.3687;

      corporateTunnels.forEach((tun) => {
        if (!isValidLatLng(tun.localIspPopLat, tun.localIspPopLng) || !isValidLatLng(tun.branchLat, tun.branchLng)) {
          return;
        }
        const isSelected = selected?.kind === 'tunnel' && selected.id === tun.id;
        const tunColor =
          tun.overlayStatus === 'Tunnel Up'
            ? '#ec4899'
            : tun.overlayStatus === 'Degraded'
              ? '#f59e0b'
              : '#ef4444';

        // Virtual overlay path from Dhaka Core -> Local ISP POP (subtle dashed magenta)
        L.polyline(
          [
            [dhakaCoreLat, dhakaCoreLng],
            [tun.localIspPopLat, tun.localIspPopLng],
          ],
          {
            color: tunColor,
            weight: isSelected ? 3.5 : 2,
            opacity: isSelected ? 0.85 : 0.42,
            dashArray: '6 8',
          }
        )
          .on('click', () => setSelected({ kind: 'tunnel', id: tun.id }))
          .addTo(linesLayer);

        // Last-Mile Access path: Local ISP POP -> Corporate Branch
        const lastMile = L.polyline(
          [
            [tun.localIspPopLat, tun.localIspPopLng],
            [tun.branchLat, tun.branchLng],
          ],
          {
            color: tunColor,
            weight: isSelected ? 5 : 3,
            opacity: 0.95,
            dashArray: '4 4',
          }
        ).addTo(linesLayer);

        lastMile.bindTooltip(
          `<div style="font-family:var(--font-mono);font-size:10px;">
            <strong>${escapeHtml(tun.clientName)}</strong> (${escapeHtml(tun.tunnelProtocol)})<br/>
            Last-Mile: ${escapeHtml(tun.localIspName)} (${escapeHtml(tun.lastMileType)})<br/>
            Underlay: ${escapeHtml(tun.underlayStatus)} (${tun.underlayPingMs}ms) · Overlay: ${escapeHtml(tun.overlayStatus)}
          </div>`,
          { sticky: true, className: 'noc-leaflet-tooltip' }
        );
        lastMile.on('click', () => setSelected({ kind: 'tunnel', id: tun.id }));

        // Local ISP POP pin
        const ispPin = L.circleMarker([tun.localIspPopLat, tun.localIspPopLng], {
          radius: isSelected ? 6 : 4.5,
          color: '#f472b6',
          weight: 2,
          fillColor: '#090d16',
          fillOpacity: 1,
        }).addTo(markersLayer);
        ispPin.bindTooltip(
          `<div style="font-family:var(--font-mono);font-size:10px;"><strong>3rd-Party Local ISP POP</strong><br/>${escapeHtml(tun.localIspPopLabel)}</div>`,
          { direction: 'top', offset: [0, -6], className: 'noc-leaflet-tooltip' }
        );
        ispPin.on('click', () => setSelected({ kind: 'tunnel', id: tun.id }));

        // Corporate Branch marker
        const branchIcon = L.divIcon({
          className: 'noc-tunnel-marker',
          html: `<div style="transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div style="display:flex;align-items:center;gap:4px;background:#1e0b1d;border:2px solid ${tunColor};border-radius:7px;padding:3px 6px;box-shadow:0 3px 12px rgba(0,0,0,0.8);white-space:nowrap;">
              <span style="font-family:var(--font-mono);font-size:9px;font-weight:700;color:#fbcfe8;">${escapeHtml(tun.tunnelProtocol)}</span>
              <span style="font-family:var(--font-mono);font-size:9px;color:#f8fafc;">${escapeHtml(tun.branchCity)}</span>
            </div>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        const branchMarker = L.marker([tun.branchLat, tun.branchLng], {
          icon: branchIcon,
          zIndexOffset: isSelected ? 580 : 320,
        }).addTo(markersLayer);
        branchMarker.on('click', () => setSelected({ kind: 'tunnel', id: tun.id }));
      });

      // Wholesale / Secondary Partner ISP Markers
      wholesaleLinks.forEach((whl) => {
        if (!isValidLatLng(whl.latitude, whl.longitude)) return;
        const isSelected = selected?.kind === 'wholesale' && selected.id === whl.id;
        const color = whl.failoverActive ? '#ef4444' : '#10b981';

        const pop = popStations.find((p) => p.id === whl.popId);
        if (pop && isValidLatLng(pop.latitude, pop.longitude)) {
          const whlCoords: L.LatLngExpression[] = [
            [pop.latitude!, pop.longitude!],
            [whl.latitude, whl.longitude],
          ];
          const whlWeight = isSelected ? 4.5 : 3;
          const whlLine = L.polyline(whlCoords, {
            color,
            weight: whlWeight,
            opacity: 0.9,
            dashArray: whl.failoverActive ? '8 5' : undefined,
            className: 'gis-fiber-interactive-line',
          }).addTo(linesLayer);

          if (!whl.failoverActive) {
            L.polyline(whlCoords, {
              color: '#d1fae5',
              weight: 1.4,
              opacity: 0.45,
              dashArray: '5 18',
              className: 'gis-fiber-active-pulse',
              interactive: false,
            }).addTo(linesLayer);
          }

          whlLine.bindTooltip(
            `<div style="font-family:var(--font-mono);font-size:10px;line-height:1.45;min-width:190px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:2px;">
                <strong style="color:#f8fafc;">${escapeHtml(pop.code)} &rarr; ${escapeHtml(whl.partnerName)}</strong>
                <span style="color:${color};font-weight:700;">${whl.failoverActive ? 'Failover' : 'Active'}</span>
              </div>
              <div style="color:#67e8f9;">${escapeHtml(whl.deliveryType)} · Rx ${whl.onuRxDbm.toFixed(1)} dBm · ${whl.fiberDistanceKm} km</div>
              <div style="color:#94a3b8;">Live: ${whl.liveRxMbps}/${whl.liveTxMbps} Mbps · ${escapeHtml(whl.ipBlock)}</div>
            </div>`,
            { sticky: true, className: 'noc-leaflet-tooltip' }
          );
          whlLine.on('mouseover', () => {
            whlLine.setStyle({ weight: whlWeight + 1.8, opacity: 1 });
            whlLine.bringToFront();
          });
          whlLine.on('mouseout', () => {
            whlLine.setStyle({ weight: whlWeight, opacity: 0.9 });
          });
          whlLine.on('click', () => setSelected({ kind: 'wholesale', id: whl.id }));
        }

        const whlIcon = L.divIcon({
          className: 'noc-wholesale-marker',
          html: `<div style="transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div style="display:flex;align-items:center;gap:4px;background:#081c18;border:2px solid ${color};border-radius:7px;padding:3px 6px;box-shadow:0 3px 12px rgba(0,0,0,0.8);white-space:nowrap;">
              <span style="font-family:var(--font-mono);font-size:9px;font-weight:700;color:${whl.failoverActive ? '#fca5a5' : '#6ee7b7'};">${whl.failoverActive ? 'FAILOVER' : 'WHL'}</span>
              <span style="font-family:var(--font-mono);font-size:9px;color:#f8fafc;">${escapeHtml(whl.partnerName.split(' ')[0])}</span>
            </div>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const whlMarker = L.marker([whl.latitude, whl.longitude], {
          icon: whlIcon,
          zIndexOffset: isSelected ? 590 : 330,
        }).addTo(markersLayer);
        whlMarker.bindTooltip(
          `<div style="font-family:var(--font-mono);font-size:10px;">
            <strong>${escapeHtml(whl.partnerName)}</strong> (${escapeHtml(whl.failoverRole)})<br/>
            ${escapeHtml(whl.deliveryType)} · Rx ${whl.onuRxDbm.toFixed(1)} dBm · ${whl.fiberDistanceKm} km<br/>
            Live: ${whl.liveRxMbps}/${whl.liveTxMbps} Mbps · ${escapeHtml(whl.ipBlock)}
          </div>`,
          { direction: 'top', offset: [0, -12], className: 'noc-leaflet-tooltip' }
        );
        whlMarker.on('click', () => setSelected({ kind: 'wholesale', id: whl.id }));
      });
    }

    // ==================== LAYER C: FTTH ACCESS (OLT -> SPLITTER -> CUSTOMER ONUs) ====================
    if (showFtthLayer) {
      // 1. OLT -> Splitter Box Polylines
      splitterCoordMap.forEach(({ splitter, lat, lng }) => {
        const parentOlt = oltCoordMap.get(splitter.oltId) || oltCoordMap.values().next().value;
        if (!parentOlt) return;

        const subsOnSpl = subscribers.filter((s) => s.splitterId === splitter.id);
        const hasLos = subsOnSpl.some((s) => s.opticalHealth === 'LOS / Critical');
        const hasWeak = subsOnSpl.some((s) => s.opticalHealth === 'Weak Signal');
        const baseColor = hasLos ? '#ef4444' : hasWeak ? '#f59e0b' : '#06b6d4';

        const isHighlighted = !hasFtthFocus || activeSplitterIds.has(splitter.id);
        const gpsTrunkMeters = haversineMeters(parentOlt.lat, parentOlt.lng, lat, lng);
        const otdrTrunkMeters = Math.round(splitter.trunkDistanceKm * 1000);
        const trunkStats = getSplitterPortStats(splitter, subscribers);
        const activeTrunkOnus = subsOnSpl.filter((s) => s.status === 'Active' && s.opticalHealth !== 'LOS / Critical').length;
        const avgRx =
          subsOnSpl.length > 0
            ? subsOnSpl.reduce((sum, s) => sum + s.onuRxDbm, 0) / subsOnSpl.length
            : null;
        const estTrunkLossDb = Number((splitter.trunkDistanceKm * 0.35 + 0.5).toFixed(2));
        const trunkBaseWeight = hasFtthFocus && isHighlighted ? 5 : 3.5;
        const trunkBaseOpacity = isHighlighted ? 0.92 : 0.22;

        // Soft optical glow halo for active PON trunks
        if (isHighlighted) {
          L.polyline(
            [
              [parentOlt.lat, parentOlt.lng],
              [lat, lng],
            ],
            {
              color: baseColor,
              weight: hasFtthFocus ? 10 : 7.5,
              opacity: hasFtthFocus ? 0.26 : 0.14,
              interactive: false,
            }
          ).addTo(linesLayer);
        }

        const line = L.polyline(
          [
            [parentOlt.lat, parentOlt.lng],
            [lat, lng],
          ],
          {
            color: baseColor,
            weight: trunkBaseWeight,
            opacity: trunkBaseOpacity,
            dashArray: hasLos ? '10 6' : undefined,
            className: 'gis-fiber-interactive-line',
          }
        ).addTo(linesLayer);

        // Subtle live optical pulse along active OLT -> Splitter PON trunk lines
        if (!hasLos && isHighlighted && parentOlt.olt.status !== 'Offline') {
          L.polyline(
            [
              [parentOlt.lat, parentOlt.lng],
              [lat, lng],
            ],
            {
              color: hasWeak ? '#fef3c7' : '#cffafe',
              weight: hasFtthFocus ? 2 : 1.5,
              opacity: hasFtthFocus ? 0.72 : 0.45,
              dashArray: '5 19',
              className: 'gis-fiber-active-pulse',
              interactive: false,
            }
          ).addTo(linesLayer);
        }

        const trunkStatusLabel = hasLos ? 'LOS Alert' : hasWeak ? 'Weak Signal' : 'Optimal Active';
        line.bindTooltip(
          `<div style="font-family:var(--font-mono);font-size:10px;line-height:1.45;min-width:205px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:2px;">
              <strong style="color:#f8fafc;">${escapeHtml(parentOlt.olt.name)} &rarr; ${escapeHtml(splitter.code)}</strong>
              <span style="color:${baseColor};font-weight:700;">${trunkStatusLabel}</span>
            </div>
            <div style="color:#67e8f9;">PON Port: ${escapeHtml(splitter.ponPort)} · Ratio ${escapeHtml(splitter.ratio)} (${trunkStats.used}/${trunkStats.total})</div>
            <div style="color:#cbd5e1;">OTDR Trunk: ${escapeHtml(formatDistanceMeters(otdrTrunkMeters))} · GPS: ${escapeHtml(formatDistanceMeters(gpsTrunkMeters))}</div>
            <div style="margin-top:3px;padding-top:3px;border-top:1px solid rgba(51,65,85,0.7);color:#94a3b8;">
              OLT Tx: +${parentOlt.olt.txPowerDbm.toFixed(1)} dBm · Est. Loss: -${estTrunkLossDb} dB${avgRx !== null ? ` · Avg Rx: ${avgRx.toFixed(1)} dBm` : ''}<br/>
              Active ONUs: ${activeTrunkOnus}/${subsOnSpl.length} · Click to inspect splitter
            </div>
          </div>`,
          { sticky: true, className: 'noc-leaflet-tooltip' }
        );
        line.on('mouseover', () => {
          line.setStyle({ weight: trunkBaseWeight + 2, opacity: 1 });
          line.bringToFront();
        });
        line.on('mouseout', () => {
          line.setStyle({ weight: trunkBaseWeight, opacity: trunkBaseOpacity });
        });
        line.on('click', () => setSelected({ kind: 'splitter', id: splitter.id }));
      });

      // 2. Thin Glowing Drop-Cable Polylines: Splitter -> Customer Homes (Green/Amber/Red by live ONU dBm)
      if (showOnus) {
        subscriberCoordMap.forEach(({ sub, lat, lng }) => {
          const spNode = splitterCoordMap.get(sub.splitterId);
          if (!spNode) return;

          const color = healthStrokeColor(sub.opticalHealth);
          const isHighlighted = !hasFtthFocus || activeSubIds.has(sub.id);
          const gpsDropMeters = haversineMeters(spNode.lat, spNode.lng, lat, lng);
          const dropBaseWeight = hasFtthFocus && isHighlighted ? 3.2 : 2.2;
          const dropBaseOpacity = isHighlighted ? 0.94 : 0.22;
          const isLiveDrop = sub.status === 'Active' && sub.opticalHealth !== 'LOS / Critical';

          // Soft neon glow under-stroke for fiber drop cables
          if (isHighlighted) {
            L.polyline(
              [
                [spNode.lat, spNode.lng],
                [lat, lng],
              ],
              {
                color,
                weight: hasFtthFocus ? 7.5 : 5.5,
                opacity: 0.2,
                interactive: false,
              }
            ).addTo(linesLayer);
          }

          const dropLine = L.polyline(
            [
              [spNode.lat, spNode.lng],
              [lat, lng],
            ],
            {
              color,
              weight: dropBaseWeight,
              opacity: dropBaseOpacity,
              dashArray: sub.opticalHealth === 'LOS / Critical' ? '6 5' : undefined,
              className: 'gis-fiber-interactive-line',
            }
          ).addTo(linesLayer);

          // Subtle downstream optical pulse on active drop fiber links
          if (isLiveDrop && isHighlighted) {
            L.polyline(
              [
                [spNode.lat, spNode.lng],
                [lat, lng],
              ],
              {
                color: sub.opticalHealth === 'Weak Signal' ? '#fef3c7' : '#d1fae5',
                weight: 1.3,
                opacity: hasFtthFocus ? 0.65 : 0.36,
                dashArray: '4 20',
                className: 'gis-fiber-active-pulse-drop',
                interactive: false,
              }
            ).addTo(linesLayer);
          }

          dropLine.bindTooltip(
            `<div style="font-family:var(--font-mono);font-size:10px;line-height:1.45;min-width:200px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:2px;">
                <strong style="color:#f8fafc;">${escapeHtml(spNode.splitter.code)} P#${sub.splitterPort} &rarr; ${escapeHtml(sub.userId)}</strong>
                <span style="color:${color};font-weight:700;">${escapeHtml(sub.opticalHealth)}</span>
              </div>
              <div style="color:#cbd5e1;">${escapeHtml(sub.fullName)} · ${escapeHtml(sub.packageName)} (${sub.speedMbps}M)</div>
              <div style="color:#67e8f9;">PON: ${escapeHtml(spNode.splitter.ponPort)} · Rx ${sub.onuRxDbm.toFixed(2)} dBm / Tx ${sub.onuTxDbm.toFixed(1)} dBm</div>
              <div style="margin-top:3px;padding-top:3px;border-top:1px solid rgba(51,65,85,0.7);color:#94a3b8;">
                Live: ${sub.currentRxMbps}/${sub.currentTxMbps} Mbps · Drop: ${sub.splitterToOnuMeters}m (GPS ${escapeHtml(formatDistanceMeters(gpsDropMeters))})
              </div>
            </div>`,
            { sticky: true, className: 'noc-leaflet-tooltip' }
          );
          dropLine.on('mouseover', () => {
            dropLine.setStyle({ weight: dropBaseWeight + 1.8, opacity: 1 });
            dropLine.bringToFront();
          });
          dropLine.on('mouseout', () => {
            dropLine.setStyle({ weight: dropBaseWeight, opacity: dropBaseOpacity });
          });
          dropLine.on('click', () => {
            if (traceModeRef.current) {
              setTracedSubId(sub.id);
              setActiveTraceHopId(null);
            }
            setSelected({ kind: 'onu', id: sub.id });
          });
        });
      }

      // 2b. TJ Boxes (Splice Closures) & Poles feeder trace + Glowing SVG Markers
      if (showFieldAssets) {
        fieldAssets.forEach((fa) => {
          if (!isValidLatLng(fa.latitude, fa.longitude)) return;
          const isSelected = selected?.kind === 'asset' && selected.id === fa.id;
          const isTj = fa.kind === 'TJ Box';
          const statusColor =
            fa.status === 'Damaged'
              ? '#ef4444'
              : fa.status === 'Needs Splice Check'
                ? '#f59e0b'
                : isTj
                  ? '#818cf8'
                  : '#fbbf24';

          // Link TJ Box / Pole to its associated Splitter Box if present
          if (fa.splitterId) {
            const spNode = splitterCoordMap.get(fa.splitterId);
            if (spNode) {
              L.polyline(
                [
                  [fa.latitude, fa.longitude],
                  [spNode.lat, spNode.lng],
                ],
                {
                  color: statusColor,
                  weight: isSelected ? 3 : 1.8,
                  opacity: isSelected ? 0.9 : 0.55,
                  dashArray: '4 4',
                }
              )
                .on('click', () => setSelected({ kind: 'asset', id: fa.id }))
                .addTo(linesLayer);
            }
          }

          const svgGlyph = isTj
            ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="${statusColor}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 12h8"/><circle cx="8" cy="12" r="1.5" fill="${statusColor}"/><circle cx="16" cy="12" r="1.5" fill="${statusColor}"/></svg>`
            : `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="${statusColor}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20"/><path d="M6 6h12"/><path d="M8 10h8"/><path d="M9 22h6"/></svg>`;

          const assetIcon = L.divIcon({
            className: 'noc-field-asset-marker',
            html: `<div style="transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;cursor:pointer;">
              <div style="display:flex;align-items:center;gap:4px;background:#0a1020;border:2px solid ${statusColor};border-radius:${isTj ? '7px' : '9999px'};padding:2px 6px;box-shadow:0 0 ${isSelected ? 16 : 10}px ${statusColor}88,0 3px 10px rgba(0,0,0,0.85);white-space:nowrap;">
                ${svgGlyph}
                <span style="font-family:var(--font-mono);font-size:9px;font-weight:700;color:#f8fafc;">${escapeHtml(fa.code)}</span>
                ${isTj ? `<span style="font-family:var(--font-mono);font-size:8px;font-weight:700;color:${statusColor};">${fa.usedCores}/${fa.coreCount}C</span>` : ''}
              </div>
            </div>`,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          });

          const assetMarker = L.marker([fa.latitude, fa.longitude], {
            icon: assetIcon,
            zIndexOffset: isSelected ? 520 : 255,
          }).addTo(markersLayer);

          assetMarker.bindTooltip(
            `<div style="font-family:var(--font-mono);font-size:10px;">
              <strong>${escapeHtml(fa.kind)}: ${escapeHtml(fa.code)}</strong><br/>
              ${escapeHtml(fa.name)}<br/>
              Cores: ${fa.usedCores}/${fa.coreCount}C · Status: ${escapeHtml(fa.status)}
            </div>`,
            { direction: 'top', offset: [0, -12], className: 'noc-leaflet-tooltip' }
          );
          assetMarker.on('click', () => setSelected({ kind: 'asset', id: fa.id }));
        });
      }

      // 3. Glowing OLT Core Tower Markers with Active PON Port Pulse & Rich Hover Telemetry
      oltCoordMap.forEach(({ olt, lat, lng }) => {
        const isSelected = selected?.kind === 'olt' && selected.id === olt.id;
        const isHighlighted = !hasFtthFocus || activeOltIds.has(olt.id);
        const oltSplitters = splitters.filter((sp) => sp.oltId === olt.id);
        const oltSubs = subscribers.filter(
          (s) => s.oltId === olt.id || oltSplitters.some((sp) => sp.id === s.splitterId)
        );
        const activePonPortsSet = new Set(oltSplitters.map((sp) => sp.ponPort));
        const activePonCount = Math.min(
          olt.totalPonPorts,
          Math.max(activePonPortsSet.size, olt.status === 'Online' ? Math.min(olt.totalPonPorts, Math.ceil(olt.activeOnus / 32)) : 0)
        );
        const losCountOnOlt = oltSubs.filter((s) => s.opticalHealth === 'LOS / Critical').length;
        const weakCountOnOlt = oltSubs.filter((s) => s.opticalHealth === 'Weak Signal').length;
        const pulseColor =
          olt.status === 'Offline'
            ? '#ef4444'
            : olt.status === 'Degraded' || losCountOnOlt > 0
              ? '#f59e0b'
              : '#22d3ee';
        const border = isSelected ? '#22d3ee' : pulseColor;

        const icon = L.divIcon({
          className: 'noc-olt-marker',
          html: `<div style="transform:translate(-50%,-50%);opacity:${isHighlighted ? 1 : 0.4};display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div class="gis-pon-pulse-wrap gis-pon-marker-card" style="--gis-pulse-color:${pulseColor};border-radius:10px;">
              ${olt.status !== 'Offline' ? `<span class="gis-pon-pulse-ring"></span>` : ''}
              <div style="position:relative;width:34px;height:34px;border-radius:10px;background:#0a162b;border:2px solid ${border};display:flex;align-items:center;justify-content:center;box-shadow:0 0 ${isSelected ? 18 : 12}px ${border}88,0 4px 14px rgba(0,0,0,0.8);">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="${border}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="2" fill="${border}"/>
                  <path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/>
                  <path d="M12 14v7"/><path d="M9 21h6"/>
                </svg>
              </div>
            </div>
            <div style="margin-top:3px;display:flex;align-items:center;gap:4px;background:#090d16;border:1px solid ${border}88;color:#e0f2fe;font-family:var(--font-mono);font-size:8.5px;font-weight:700;padding:1px 5px;border-radius:4px;white-space:nowrap;">
              <span class="gis-pon-port-dot" style="--gis-pulse-color:${pulseColor};width:5px;height:5px;"></span>
              <span>${escapeHtml(olt.vendor)} OLT</span>
              <span style="color:#67e8f9;">${activePonCount}/${olt.totalPonPorts} PON</span>
            </div>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const ponListLabel =
          activePonPortsSet.size > 0
            ? Array.from(activePonPortsSet).slice(0, 4).map(escapeHtml).join(', ')
            : `${activePonCount} active slots`;

        const marker = L.marker([lat, lng], { icon, zIndexOffset: isSelected ? 480 : 280 }).addTo(markersLayer);
        marker.bindTooltip(
          `<div style="font-family:var(--font-mono);font-size:10px;line-height:1.45;min-width:210px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:2px;">
              <strong style="color:#f8fafc;">${escapeHtml(olt.name)}</strong>
              <span style="color:${pulseColor};font-weight:700;">${escapeHtml(olt.status)}</span>
            </div>
            <div style="color:#94a3b8;">${escapeHtml(olt.vendor)} ${escapeHtml(olt.model)} · ${escapeHtml(olt.ponType)} · ${escapeHtml(olt.ipAddress)}</div>
            <div style="color:#67e8f9;margin-top:2px;">
              PON Ports: <strong>${activePonCount}/${olt.totalPonPorts} Active</strong> (${ponListLabel})
            </div>
            <div style="margin-top:3px;padding-top:3px;border-top:1px solid rgba(51,65,85,0.7);color:#cbd5e1;">
              Tx Power: +${olt.txPowerDbm.toFixed(1)} dBm · Active ONUs: ${olt.activeOnus} · Splitters: ${oltSplitters.length}<br/>
              Health: ${losCountOnOlt > 0 ? `<span style="color:#f87171;">${losCountOnOlt} LOS</span>` : '<span style="color:#34d399;">0 LOS</span>'} · ${weakCountOnOlt > 0 ? `<span style="color:#fbbf24;">${weakCountOnOlt} Weak</span>` : '0 Weak'}
            </div>
          </div>`,
          { direction: 'top', offset: [0, -18], className: 'noc-leaflet-tooltip' }
        );
        marker.on('click', () => setSelected({ kind: 'olt', id: olt.id }));
      });

      // 4. Glowing Splitter Box (PON Port Distribution Junction) Markers with Pulse & Hover Telemetry
      splitterCoordMap.forEach(({ splitter, lat, lng }) => {
        const stats = getSplitterPortStats(splitter, subscribers);
        const isSelected = selected?.kind === 'splitter' && selected.id === splitter.id;
        const isHighlighted = !hasFtthFocus || activeSplitterIds.has(splitter.id);
        const parentOlt = oltCoordMap.get(splitter.oltId);
        const subsOnSpl = subscribers.filter((s) => s.splitterId === splitter.id);
        const splLos = subsOnSpl.filter((s) => s.opticalHealth === 'LOS / Critical').length;
        const splWeak = subsOnSpl.filter((s) => s.opticalHealth === 'Weak Signal').length;
        const splAvgRx =
          subsOnSpl.length > 0
            ? subsOnSpl.reduce((sum, s) => sum + s.onuRxDbm, 0) / subsOnSpl.length
            : null;
        const pulseColor =
          splLos > 0 || stats.isFull
            ? '#ef4444'
            : splWeak > 0
              ? '#f59e0b'
              : '#34d399';
        const border = isSelected ? '#34d399' : stats.isFull || splLos > 0 ? '#ef4444' : splWeak > 0 ? '#f59e0b' : '#06b6d4';

        const icon = L.divIcon({
          className: 'noc-splitter-marker',
          html: `<div style="transform:translate(-50%,-50%);opacity:${isHighlighted ? 1 : 0.35};display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div class="gis-pon-pulse-wrap gis-pon-marker-card" style="--gis-pulse-color:${pulseColor};border-radius:8px;">
              ${stats.used > 0 && isHighlighted ? `<span class="gis-pon-pulse-ring"></span>` : ''}
              <div style="position:relative;display:flex;align-items:center;gap:4px;background:#0c1a2e;border:2px solid ${border};border-radius:7px;padding:3px 6px;box-shadow:0 0 ${isSelected ? 16 : 11}px ${border}88,0 4px 12px rgba(0,0,0,0.82);white-space:nowrap;">
                <span class="gis-pon-port-dot" style="--gis-pulse-color:${pulseColor};"></span>
                <span style="font-family:var(--font-mono);font-size:9.5px;font-weight:700;color:#f1f5f9;">${escapeHtml(splitter.code)}</span>
                <span style="font-family:var(--font-mono);font-size:8.5px;font-weight:700;padding:1px 4px;border-radius:3px;background:${stats.isFull ? 'rgba(239,68,68,0.22)' : 'rgba(16,185,129,0.22)'};color:${stats.isFull ? '#fca5a5' : '#6ee7b7'};">${stats.used}/${stats.total}</span>
              </div>
            </div>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const marker = L.marker([lat, lng], {
          icon,
          zIndexOffset: isSelected ? 450 : 240,
        }).addTo(markersLayer);
        marker.bindTooltip(
          `<div style="font-family:var(--font-mono);font-size:10px;line-height:1.45;min-width:210px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:2px;">
              <strong style="color:#f8fafc;">${escapeHtml(splitter.code)} · ${escapeHtml(splitter.name)}</strong>
              <span style="color:${pulseColor};font-weight:700;">${stats.isFull ? 'FULL' : `${stats.free} Free`}</span>
            </div>
            <div style="color:#67e8f9;">
              ${escapeHtml(parentOlt?.olt.name || 'Core OLT')} · PON ${escapeHtml(splitter.ponPort)} · ${escapeHtml(splitter.ratio)}
            </div>
            <div style="color:#cbd5e1;">
              Ports: <strong>${stats.used}/${stats.total}</strong> used · Trunk: ${splitter.trunkDistanceKm.toFixed(2)} km · Pole ${escapeHtml(splitter.poleNumber || 'N/A')}
            </div>
            <div style="margin-top:3px;padding-top:3px;border-top:1px solid rgba(51,65,85,0.7);color:#94a3b8;">
              ${splAvgRx !== null ? `Avg ONU Rx: ${splAvgRx.toFixed(1)} dBm · ` : ''}${splLos > 0 ? `<span style="color:#f87171;">${splLos} LOS</span>` : '<span style="color:#34d399;">0 LOS</span>'} · ${splWeak} Weak
            </div>
          </div>`,
          { direction: 'top', offset: [0, -14], className: 'noc-leaflet-tooltip' }
        );
        marker.on('click', () => setSelected({ kind: 'splitter', id: splitter.id }));
      });

      // 5. Glowing Customer Home / ONU Markers with Subtle Pulse & Rich Hover Telemetry
      if (showOnus) {
        subscriberCoordMap.forEach(({ sub, lat, lng }) => {
          const isSelected = selected?.kind === 'onu' && selected.id === sub.id;
          const isHighlighted = !hasFtthFocus || activeSubIds.has(sub.id);
          const color = healthStrokeColor(sub.opticalHealth);
          const parentSplitter = splitterCoordMap.get(sub.splitterId)?.splitter;
          const showPulse = isHighlighted && (isSelected || sub.opticalHealth !== 'Optimal' || sub.status === 'Active');

          const icon = L.divIcon({
            className: 'noc-onu-marker',
            html: `<div style="transform:translate(-50%,-50%);opacity:${isHighlighted ? 1 : 0.28};display:flex;flex-direction:column;align-items:center;cursor:pointer;">
              <div class="gis-pon-pulse-wrap gis-pon-marker-card" style="--gis-pulse-color:${color};border-radius:7px;">
                ${showPulse ? `<span class="gis-pon-pulse-ring"></span>` : ''}
                <div style="position:relative;width:${isSelected ? 26 : 21}px;height:${isSelected ? 26 : 21}px;border-radius:6px;background:#090d16;border:2px solid ${color};display:flex;align-items:center;justify-content:center;box-shadow:0 0 ${isSelected ? 15 : 9}px ${color}99,0 2px 10px rgba(0,0,0,0.85);">
                  <svg width="${isSelected ? 14 : 11}" height="${isSelected ? 14 : 11}" viewBox="0 0 24 24" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/>
                    <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                  </svg>
                </div>
              </div>
              ${
                isSelected || (selected?.kind === 'splitter' && activeSubIds.has(sub.id))
                  ? `<div style="margin-top:2px;background:#090d16;border:1px solid ${color};color:#f8fafc;font-family:var(--font-mono);font-size:9px;font-weight:700;padding:1px 4px;border-radius:4px;white-space:nowrap;">${escapeHtml(sub.userId)}</div>`
                  : ''
              }
            </div>`,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          });

          const marker = L.marker([lat, lng], {
            icon,
            zIndexOffset: isSelected ? 500 : 180,
          }).addTo(markersLayer);
          marker.bindTooltip(
            `<div style="font-family:var(--font-mono);font-size:10px;line-height:1.45;min-width:195px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:2px;">
                <strong style="color:#f8fafc;">${escapeHtml(sub.userId)} · ${escapeHtml(sub.fullName)}</strong>
                <span style="color:${color};font-weight:700;">${escapeHtml(sub.opticalHealth)}</span>
              </div>
              <div style="color:#67e8f9;">
                ${escapeHtml(parentSplitter?.code || 'Splitter')} P#${sub.splitterPort} · PON ${escapeHtml(sub.ponPort || parentSplitter?.ponPort || '0/1')}
              </div>
              <div style="color:#cbd5e1;">
                Rx: <strong>${sub.onuRxDbm.toFixed(2)} dBm</strong> · Tx: ${sub.onuTxDbm.toFixed(1)} dBm · ${escapeHtml(sub.onuModel)}
              </div>
              <div style="margin-top:3px;padding-top:3px;border-top:1px solid rgba(51,65,85,0.7);color:#94a3b8;">
                ${escapeHtml(sub.packageName)} (${sub.speedMbps}M) · Live ${sub.currentRxMbps}/${sub.currentTxMbps} Mbps · ${escapeHtml(sub.status)}
              </div>
            </div>`,
            { direction: 'top', offset: [0, -14], className: 'noc-leaflet-tooltip' }
          );
          marker.on('click', () => {
            if (traceModeRef.current) {
              setTracedSubId(sub.id);
              setActiveTraceHopId(null);
            }
            setSelected({ kind: 'onu', id: sub.id });
          });
        });
      }
    }

    // =========================================================================
    // LAYER 4: LIVE FIELD ENGINEER GPS RADAR & OPEN TICKET DISPATCH LINES
    // =========================================================================
    if (showFieldRadar && (staffPayroll.length > 0 || tickets.length > 0)) {
      const activeEngineers = staffPayroll.filter(
        (eng) =>
          eng.role === 'engineer' &&
          isValidLatLng(eng.lastCheckInLat, eng.lastCheckInLng)
      );

      // Build subscriber lookup by userId for open tickets
      const subCoordByUserId = new Map<string, { lat: number; lng: number; sub: Subscriber }>();
      subscriberCoordMap.forEach((entry) => {
        subCoordByUserId.set(entry.sub.userId.toUpperCase(), entry);
      });

      const openTickets = tickets.filter((t) => t.status !== 'Resolved');

      // Plot open tickets & nearest engineer dispatch line
      openTickets.forEach((t) => {
        const subCoord = subCoordByUserId.get(t.userId.toUpperCase());
        if (!subCoord) return;
        const tLat = subCoord.lat + 0.00028;
        const tLng = subCoord.lng + 0.00028;
        const isSelected = selected?.kind === 'ticket' && selected.id === t.id;

        // Find nearest live field engineer
        let nearestEng: StaffAttendancePayroll | null = null;
        let nearestMeters = Number.POSITIVE_INFINITY;
        for (const eng of activeEngineers) {
          const d = haversineMeters(tLat, tLng, eng.lastCheckInLat, eng.lastCheckInLng);
          if (d < nearestMeters) {
            nearestMeters = d;
            nearestEng = eng;
          }
        }

        if (nearestEng) {
          const dispatchLine = L.polyline(
            [
              [nearestEng.lastCheckInLat, nearestEng.lastCheckInLng],
              [tLat, tLng],
            ],
            {
              color: isSelected ? '#fbbf24' : '#f59e0b',
              weight: isSelected ? 2.8 : 1.7,
              opacity: isSelected ? 0.95 : 0.65,
              dashArray: '5, 6',
            }
          ).addTo(linesLayer);

          dispatchLine.bindTooltip(
            `<div style="font-family:var(--font-mono);font-size:10px;">
              <strong>Nearest Dispatch: ${escapeHtml(nearestEng.staffName)}</strong><br/>
              Ticket ${escapeHtml(t.ticketNo)} · ${formatDistanceMeters(nearestMeters)} away
            </div>`,
            { sticky: true, className: 'noc-leaflet-tooltip' }
          );
          dispatchLine.on('click', () => setSelected({ kind: 'ticket', id: t.id }));
        }

        const ticketBorder = t.category === 'LOS / Fiber Cut' ? '#f43f5e' : '#f59e0b';
        const ticketIcon = L.divIcon({
          className: 'noc-ticket-marker',
          html: `<div style="transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div style="display:flex;align-items:center;gap:4px;background:#1e0b11;border:2px solid ${ticketBorder};border-radius:7px;padding:2px 6px;box-shadow:0 0 ${isSelected ? 16 : 10}px ${ticketBorder}99,0 3px 10px rgba(0,0,0,0.85);white-space:nowrap;">
              <span style="font-family:var(--font-mono);font-size:9px;font-weight:800;color:#fde68a;">! ${escapeHtml(t.ticketNo)}</span>
            </div>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const tMarker = L.marker([tLat, tLng], {
          icon: ticketIcon,
          zIndexOffset: isSelected ? 640 : 420,
        }).addTo(markersLayer);

        tMarker.bindTooltip(
          `<div style="font-family:var(--font-mono);font-size:10px;">
            <strong>Open Ticket ${escapeHtml(t.ticketNo)}</strong><br/>
            ${escapeHtml(t.subscriberName)} (${escapeHtml(t.userId)})<br/>
            ${escapeHtml(t.category)} · ${escapeHtml(t.status)}
            ${nearestEng ? `<br/>Nearest Eng: ${escapeHtml(nearestEng.staffName)} (${formatDistanceMeters(nearestMeters)})` : ''}
          </div>`,
          { direction: 'top', offset: [0, -10], className: 'noc-leaflet-tooltip' }
        );
        tMarker.on('click', () => setSelected({ kind: 'ticket', id: t.id }));
      });

      // Plot Live Field Engineers GPS Pins
      activeEngineers.forEach((eng) => {
        const isSelected = selected?.kind === 'engineer' && selected.id === eng.id;
        const border = isSelected ? '#34d399' : '#10b981';

        const engIcon = L.divIcon({
          className: 'noc-engineer-marker',
          html: `<div style="transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div style="width:${isSelected ? 32 : 28}px;height:${isSelected ? 32 : 28}px;border-radius:9999px;background:#052e2b;border:2px solid ${border};display:flex;align-items:center;justify-content:center;box-shadow:0 0 ${isSelected ? 18 : 12}px ${border}aa,0 4px 12px rgba(0,0,0,0.85);">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#6ee7b7" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <polyline points="16 11 18 13 22 9"/>
              </svg>
            </div>
            <div style="margin-top:2px;background:#042f2e;border:1px solid ${border};color:#a7f3d0;font-family:var(--font-mono);font-size:8.5px;font-weight:700;padding:1px 5px;border-radius:4px;white-space:nowrap;">
              ENG · ${escapeHtml(eng.staffName.split(' ')[0])}
            </div>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const eMarker = L.marker([eng.lastCheckInLat, eng.lastCheckInLng], {
          icon: engIcon,
          zIndexOffset: isSelected ? 660 : 480,
        }).addTo(markersLayer);

        eMarker.bindTooltip(
          `<div style="font-family:var(--font-mono);font-size:10px;">
            <strong>Field Engineer: ${escapeHtml(eng.staffName)}</strong><br/>
            Zone: ${escapeHtml(eng.zone)} · ${escapeHtml(eng.lastCheckInLocation || 'On Duty')}<br/>
            GPS: ${eng.lastCheckInLat.toFixed(5)}, ${eng.lastCheckInLng.toFixed(5)}
          </div>`,
          { direction: 'top', offset: [0, -14], className: 'noc-leaflet-tooltip' }
        );
        eMarker.on('click', () => setSelected({ kind: 'engineer', id: eng.id }));
      });
    }

    // 7. IMPORTED KML / GEOJSON SURVEY ROUTES & WAYPOINTS
    if (importedGeoFeatures.length > 0) {
      importedGeoFeatures.forEach((feat) => {
        if (feat.geometryType === 'LineString' && feat.coordinates.length >= 2) {
          const latlngs: L.LatLngExpression[] = feat.coordinates.map((c) => [c.lat, c.lng]);
          const line = L.polyline(latlngs, {
            color: '#f59e0b',
            weight: 3.5,
            dashArray: '8, 6',
            opacity: 0.92,
          }).addTo(linesLayer);
          line.bindTooltip(
            `<div style="font-size:11px;line-height:1.4">
              <strong>KML Survey: ${escapeHtml(feat.name)}</strong><br/>
              Length: ${feat.lengthMeters}m · Source: ${escapeHtml(feat.sourceFile)}
            </div>`,
            { sticky: true, className: 'noc-leaflet-tooltip' }
          );
        } else if (feat.geometryType === 'Point' && feat.coordinates[0]) {
          const pt = feat.coordinates[0];
          const icon = L.divIcon({
            className: 'noc-kml-pin',
            html: `<div style="width:14px;height:14px;border-radius:3px;transform:rotate(45deg);background:#f59e0b;border:2px solid #fffbeb;box-shadow:0 0 10px rgba(245,158,11,0.8);"></div>`,
            iconSize: [14, 14],
            iconAnchor: [7, 7],
          });
          L.marker([pt.lat, pt.lng], { icon })
            .addTo(markersLayer)
            .bindTooltip(
              `<div style="font-size:11px;line-height:1.4">
                <strong>Survey Pin: ${escapeHtml(feat.name)}</strong><br/>
                ${escapeHtml(feat.description || feat.sourceFile)}
              </div>`,
              { direction: 'top', offset: [0, -10], className: 'noc-leaflet-tooltip' }
            );
        }
      });
    }

    // 8. 1-CLICK FTTH FEASIBILITY PIN & NEAREST FREE-PORT SPLITTER LINE
    if (activeFeasibilityPin && isValidLatLng(activeFeasibilityPin.lat, activeFeasibilityPin.lng)) {
      const feas = evaluateFtthFeasibility(
        activeFeasibilityPin.lat,
        activeFeasibilityPin.lng,
        splitters,
        subscribers,
        olts
      );
      const best = feas.bestCandidate;
      const pinColor = best?.verdict === 'Feasible' ? '#10b981' : best?.verdict === 'Marginal Signal' ? '#f59e0b' : '#ef4444';

      if (best) {
        L.polyline(
          [
            [activeFeasibilityPin.lat, activeFeasibilityPin.lng],
            [best.lat, best.lng],
          ],
          {
            color: pinColor,
            weight: 3,
            dashArray: '6, 6',
            opacity: 0.95,
          }
        )
          .addTo(linesLayer)
          .bindTooltip(
            `<div style="font-size:11px;line-height:1.4">
              <strong>FTTH Feasibility Drop → ${escapeHtml(best.splitter.code)}</strong><br/>
              Routed: ${best.routedDropMeters}m · Predicted Rx: ${best.predictedRxDbm.toFixed(2)} dBm (${escapeHtml(best.verdict)})
            </div>`,
            { sticky: true, className: 'noc-leaflet-tooltip' }
          );
      }

      const pinIcon = L.divIcon({
        className: 'noc-feas-pin',
        html: `<div style="width:18px;height:18px;border-radius:9999px;background:${pinColor};border:2.5px solid #ffffff;box-shadow:0 0 14px ${pinColor};"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      L.marker([activeFeasibilityPin.lat, activeFeasibilityPin.lng], { icon: pinIcon })
        .addTo(markersLayer)
        .bindTooltip(
          `<div style="font-size:11px;line-height:1.4">
            <strong>New Connection Feasibility Pin</strong><br/>
            ${best ? `Nearest: ${escapeHtml(best.splitter.code)} (${best.routedDropMeters}m) · Est. ৳${feas.bom?.totalBdt.toLocaleString()}` : 'No splitter found'}
          </div>`,
          { direction: 'top', offset: [0, -12], className: 'noc-leaflet-tooltip' }
        );
    }

    // 9. INTERACTIVE END-TO-END OLT -> TJ -> SPLITTER -> ONU FIBER PATH TRACE OVERLAY
    if (activeFiberTrace) {
      activeFiberTrace.segments.forEach((seg) => {
        const segColor = traceStatusColor(seg.status);
        const coords: L.LatLngExpression[] = [seg.from, seg.to];

        // Wide translucent attenuation halo
        L.polyline(coords, {
          color: segColor,
          weight: 14,
          opacity: 0.24,
          interactive: false,
        }).addTo(linesLayer);

        // Primary highlighted fiber span stroke
        const mainSpan = L.polyline(coords, {
          color: segColor,
          weight: 5.5,
          opacity: 0.98,
        }).addTo(linesLayer);

        // Animated optical downstream/upstream light pulse overlay
        L.polyline(coords, {
          color: '#f8fafc',
          weight: 2.2,
          opacity: 0.82,
          dashArray: '8 16',
          className: 'noc-fiber-trace-flow',
          interactive: false,
        }).addTo(linesLayer);

        const segTooltip = `<div style="font-family:var(--font-mono);font-size:10.5px;line-height:1.45;">
          <strong>${escapeHtml(seg.label)}</strong><br/>
          ${escapeHtml(seg.cableSpec)}<br/>
          Span: ${escapeHtml(formatDistanceMeters(seg.otdrMeters))} (GPS ${escapeHtml(formatDistanceMeters(seg.gpsMeters))})<br/>
          Segment Loss: <strong>-${seg.totalSegmentLossDb.toFixed(2)} dB</strong>${seg.anomalyLossDb > 0.1 ? ` (incl. -${seg.anomalyLossDb.toFixed(2)} dB anomaly)` : ''}<br/>
          Signal: ${seg.powerStartDbm >= 0 ? '+' : ''}${seg.powerStartDbm.toFixed(2)} dBm &rarr; ${seg.powerEndDbm >= 0 ? '+' : ''}${seg.powerEndDbm.toFixed(2)} dBm
        </div>`;

        mainSpan.bindTooltip(segTooltip, { sticky: true, className: 'noc-leaflet-tooltip' });
        mainSpan.on('click', () => {
          const toHop = activeFiberTrace.hops.find((h) => h.id === seg.toHopId);
          if (toHop) setActiveTraceHopId(toHop.id);
        });

        // Inline midpoint attenuation callout directly on the traced span
        const midIcon = L.divIcon({
          className: 'noc-trace-mid-label',
          html: `<div style="transform:translate(-50%,-50%);cursor:pointer;background:#070d1b;border:1.5px solid ${segColor};border-radius:6px;padding:2px 6px;box-shadow:0 4px 12px rgba(0,0,0,0.88);white-space:nowrap;font-family:var(--font-mono);font-size:9.5px;font-weight:700;color:#f8fafc;font-variant-numeric:tabular-nums;">
            <span style="color:${segColor};">-${seg.totalSegmentLossDb.toFixed(2)} dB</span>
            <span style="color:#64748b;margin:0 3px;">·</span>
            <span style="color:#cbd5e1;">${escapeHtml(formatDistanceMeters(seg.otdrMeters))}</span>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const midMarker = L.marker(seg.midpoint, {
          icon: midIcon,
          zIndexOffset: 880,
        }).addTo(markersLayer);
        midMarker.bindTooltip(segTooltip, { direction: 'top', offset: [0, -10], className: 'noc-leaflet-tooltip' });
        midMarker.on('click', () => {
          const toHop = activeFiberTrace.hops.find((h) => h.id === seg.toHopId);
          if (toHop) setActiveTraceHopId(toHop.id);
        });
      });

      // Numbered Hop Markers with live optical power (dBm) badges along the traced path
      activeFiberTrace.hops.forEach((hop) => {
        const hopColor = traceStatusColor(hop.status);
        const isFocused = activeTraceHopId === hop.id;
        const kindTag =
          hop.kind === 'olt'
            ? 'OLT'
            : hop.kind === 'tj'
              ? 'TJ'
              : hop.kind === 'splitter'
                ? 'SPL'
                : 'ONU';
        const pwrText = `${hop.powerOutDbm >= 0 ? '+' : ''}${hop.powerOutDbm.toFixed(1)} dBm`;

        const hopIcon = L.divIcon({
          className: 'noc-trace-hop-marker',
          html: `<div style="transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div style="display:flex;align-items:center;gap:5px;background:#070d1b;border:2px solid ${isFocused ? '#22d3ee' : hopColor};border-radius:8px;padding:3px 7px;box-shadow:0 0 ${isFocused ? 20 : 12}px ${isFocused ? '#22d3ee' : hopColor}99,0 4px 14px rgba(0,0,0,0.92);white-space:nowrap;font-family:var(--font-mono);font-variant-numeric:tabular-nums;">
              <span style="font-size:9px;font-weight:800;color:#070d1b;background:${hopColor};padding:0 4px;border-radius:3px;">0${hop.stepNumber} ${kindTag}</span>
              <span style="font-size:10px;font-weight:700;color:#f8fafc;">${pwrText}</span>
            </div>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const hopMarker = L.marker([hop.lat, hop.lng], {
          icon: hopIcon,
          zIndexOffset: isFocused ? 980 : 920,
        }).addTo(markersLayer);

        hopMarker.bindTooltip(
          `<div style="font-family:var(--font-mono);font-size:10.5px;line-height:1.45;">
            <strong>0${hop.stepNumber}. ${escapeHtml(hop.label)}</strong><br/>
            ${escapeHtml(hop.spec)}<br/>
            In: ${hop.powerInDbm >= 0 ? '+' : ''}${hop.powerInDbm.toFixed(2)} dBm &rarr; Out: <strong>${hop.powerOutDbm >= 0 ? '+' : ''}${hop.powerOutDbm.toFixed(2)} dBm</strong> (-${hop.nodeLossDb.toFixed(2)} dB)
          </div>`,
          { direction: 'top', offset: [0, -14], className: 'noc-leaflet-tooltip' }
        );
        hopMarker.on('click', () => setActiveTraceHopId(hop.id));
      });
    }
  }, [
    showBackboneLayer,
    showFtthLayer,
    showTunnelLayer,
    backboneRoutes,
    popStations,
    corporateTunnels,
    wholesaleLinks,
    fieldAssets,
    showFieldAssets,
    showFieldRadar,
    staffPayroll,
    tickets,
    oltCoordMap,
    splitterCoordMap,
    subscriberCoordMap,
    olts,
    splitters,
    subscribers,
    showOnus,
    selected,
    importedGeoFeatures,
    activeFeasibilityPin,
    activeFiberTrace,
    activeTraceHopId,
  ]);

  // Resolve current selected entity for Inspector Panel
  const selectedBackbone =
    selected?.kind === 'backbone' ? backboneRoutes.find((r) => r.id === selected.id) || null : null;
  const selectedPop =
    selected?.kind === 'pop' ? popStations.find((p) => p.id === selected.id) || null : null;
  const selectedTunnel =
    selected?.kind === 'tunnel' ? corporateTunnels.find((t) => t.id === selected.id) || null : null;
  const selectedWholesale =
    selected?.kind === 'wholesale' ? wholesaleLinks.find((w) => w.id === selected.id) || null : null;
  const selectedOlt =
    selected?.kind === 'olt' ? olts.find((o) => o.id === selected.id) || null : null;
  const selectedSplitter =
    selected?.kind === 'splitter' ? splitters.find((sp) => sp.id === selected.id) || null : null;
  const selectedOnu =
    selected?.kind === 'onu' ? subscribers.find((s) => s.id === selected.id) || null : null;
  const selectedAsset =
    selected?.kind === 'asset' ? fieldAssets.find((a) => a.id === selected.id) || null : null;
  const selectedEngineer =
    selected?.kind === 'engineer' ? staffPayroll.find((e) => e.id === selected.id) || null : null;
  const selectedTicket =
    selected?.kind === 'ticket' ? tickets.find((t) => t.id === selected.id) || null : null;

  const splitterDetails = useMemo(() => {
    if (!selectedSplitter) return null;
    const stats = getSplitterPortStats(selectedSplitter, subscribers);
    const spCoord = splitterCoordMap.get(selectedSplitter.id);
    const parentOltEntry = oltCoordMap.get(selectedSplitter.oltId) || oltCoordMap.values().next().value;
    const connected = subscribers
      .filter((s) => s.splitterId === selectedSplitter.id)
      .sort((a, b) => a.splitterPort - b.splitterPort)
      .map((s) => {
        const subCoord = subscriberCoordMap.get(s.id);
        const gpsDrop =
          spCoord && subCoord
            ? haversineMeters(spCoord.lat, spCoord.lng, subCoord.lat, subCoord.lng)
            : 0;
        return { sub: s, gpsDrop, subCoord };
      });

    const otdrTrunkMeters = Math.round(selectedSplitter.trunkDistanceKm * 1000);
    const totalOtdrDropMeters = connected.reduce((sum, item) => sum + item.sub.splitterToOnuMeters, 0);
    const gpsTrunkMeters =
      spCoord && parentOltEntry
        ? haversineMeters(parentOltEntry.lat, parentOltEntry.lng, spCoord.lat, spCoord.lng)
        : 0;

    return {
      stats,
      parentOlt: parentOltEntry?.olt || null,
      connected,
      otdrTrunkMeters,
      totalOtdrDropMeters,
      totalOtdrCableMeters: otdrTrunkMeters + totalOtdrDropMeters,
      gpsTrunkMeters,
    };
  }, [selectedSplitter, subscribers, splitterCoordMap, oltCoordMap, subscriberCoordMap]);

  const onuDetails = useMemo(() => {
    if (!selectedOnu) return null;
    const subCoord = subscriberCoordMap.get(selectedOnu.id);
    const spNode = splitterCoordMap.get(selectedOnu.splitterId);
    const oltNode =
      (spNode ? oltCoordMap.get(spNode.splitter.oltId) : oltCoordMap.get(selectedOnu.oltId)) ||
      oltCoordMap.values().next().value;

    const gpsHomeToSplitter =
      subCoord && spNode ? haversineMeters(subCoord.lat, subCoord.lng, spNode.lat, spNode.lng) : 0;
    const gpsSplitterToOlt =
      spNode && oltNode ? haversineMeters(spNode.lat, spNode.lng, oltNode.lat, oltNode.lng) : 0;

    const splicing = computeFiberSplicingAnalysis(
      selectedOnu,
      spNode?.splitter || null,
      oltNode?.olt || null
    );

    return {
      subCoord,
      splitter: spNode?.splitter || null,
      olt: oltNode?.olt || null,
      gpsHomeToSplitter,
      gpsSplitterToOlt,
      gpsTotalRouteMeters: gpsHomeToSplitter + gpsSplitterToOlt,
      otdrTotalMeters: selectedOnu.oltToSplitterMeters + selectedOnu.splitterToOnuMeters,
      splicing,
    };
  }, [selectedOnu, subscriberCoordMap, splitterCoordMap, oltCoordMap]);

  useEffect(() => {
    setShowSplicingOverlay(false);
  }, [selectedOnu?.id]);

  const mapFeasibility = useMemo(() => {
    if (!activeFeasibilityPin || !isValidLatLng(activeFeasibilityPin.lat, activeFeasibilityPin.lng)) {
      return null;
    }
    return evaluateFtthFeasibility(
      activeFeasibilityPin.lat,
      activeFeasibilityPin.lng,
      splitters,
      subscribers,
      olts
    );
  }, [activeFeasibilityPin, splitters, subscribers, olts]);

  return (
    <div className="noc-card overflow-hidden rounded-xl">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0b1120] px-5 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <Navigation className="h-4 w-4 text-emerald-400" />
            <h3 className="font-display text-sm font-bold text-slate-100">
              National NISP Backbone, NTTN &amp; FTTH GIS Topology Map (Bangladesh)
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Multi-city NTTN routes, District POPs, 3rd-party Corporate Tunnels, Wholesale ISP uplinks &amp; FTTH ONUs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Layer Filter Segmented Control */}
          <div className="inline-flex items-center rounded-lg border border-slate-700 bg-[#090d16] p-0.5">
            {(
              [
                ['all', 'All Layers'],
                ['backbone', 'Backbone & POPs'],
                ['ftth', 'FTTH Access'],
                ['tunnels', 'Tunnels & Wholesale'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setLayerMode(mode);
                  window.setTimeout(() => fitActiveBounds(mode), 50);
                }}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  layerMode === mode
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {showFtthLayer && (
            <>
              <button
                type="button"
                onClick={() => setShowFieldAssets((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  showFieldAssets
                    ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300'
                    : 'border-slate-700 bg-slate-800/60 text-slate-400'
                }`}
              >
                <Waypoints className="h-3 w-3" />
                <span>TJ &amp; Poles</span>
              </button>
              <button
                type="button"
                onClick={() => setShowOnus((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  showOnus
                    ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                    : 'border-slate-700 bg-slate-800/60 text-slate-400'
                }`}
              >
                <Layers className="h-3 w-3" />
                <span>Homes</span>
              </button>
            </>
          )}

          {(staffPayroll.length > 0 || tickets.length > 0) && (
            <button
              type="button"
              onClick={() => setShowFieldRadar((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                showFieldRadar
                  ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-800/60 text-slate-400'
              }`}
            >
              <UserCheck className="h-3 w-3" />
              <span>Field GPS Radar</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleTraceMode}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              traceMode
                ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                : 'border-slate-700 bg-slate-800/70 text-slate-200 hover:border-cyan-400/50'
            }`}
          >
            <Route className="h-3 w-3 text-cyan-400" />
            <span>{traceMode ? 'Fiber Trace: ON' : 'Fiber Path Trace'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTraceMode(false);
              setFeasibilityMode((v) => !v);
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              feasibilityMode
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-700 bg-slate-800/70 text-slate-200 hover:border-emerald-400/50'
            }`}
          >
            <MapPin className="h-3 w-3 text-emerald-400" />
            <span>{feasibilityMode ? 'Feasibility Pin: ON' : 'Feasibility Check'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const kml = buildNetworkKml({ olts, splitters, subscribers, fieldAssets, backboneRoutes });
              downloadTextFile('ALOBD_FTTx_GIS.kml', kml, 'application/vnd.google-earth.kml+xml');
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:border-amber-400/50 whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3 w-3 text-amber-400" />
            <span>KML</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelected(null);
              fitActiveBounds(layerMode);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap cursor-pointer"
          >
            <Maximize2 className="h-3 w-3 text-cyan-400" />
            <span>Fit</span>
          </button>
        </div>
      </div>

      {pickWaypointActive && (
        <div className="flex items-center justify-between border-b border-cyan-500/40 bg-cyan-950/40 px-5 py-2 text-xs text-cyan-200">
          <span className="font-semibold">
            Waypoint Pin Mode Active — click anywhere on the Bangladesh map to capture exact GPS Lat/Long into the route builder.
          </span>
        </div>
      )}

      {feasibilityMode && !pickWaypointActive && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-500/40 bg-emerald-950/35 px-5 py-2 text-xs text-emerald-200">
          <span className="font-semibold">
            1-Click FTTH Feasibility Mode Active — click any customer house/road on the map to locate the nearest free-port splitter, check ONU Rx dBm, and calculate installation BOM.
          </span>
          {activeFeasibilityPin && (
            <button
              type="button"
              onClick={() => {
                setLocalFeasibilityPin(null);
                onFeasibilityPinChange?.(null);
              }}
              className="rounded border border-emerald-400/40 bg-emerald-900/40 px-2 py-0.5 text-[11px] font-semibold text-emerald-100 hover:bg-emerald-800/50 cursor-pointer"
            >
              Clear Pin
            </button>
          )}
        </div>
      )}

      {traceMode && !pickWaypointActive && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/40 bg-cyan-950/35 px-5 py-2 text-xs text-cyan-100">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
            <span className="font-sans font-semibold text-cyan-200">
              End-to-End Fiber Path Trace Active
            </span>
            {activeFiberTrace ? (
              <>
                <span className="text-slate-500" aria-hidden="true">·</span>
                <span>
                  {activeFiberTrace.olt?.name || 'OLT'} &rarr;{' '}
                  {activeFiberTrace.tjClosure ? `${activeFiberTrace.tjClosure.code} → ` : ''}
                  {activeFiberTrace.splitter?.code || 'Splitter'} &rarr;{' '}
                  {activeFiberTrace.subscriber.userId}
                </span>
                <span className="text-slate-500" aria-hidden="true">·</span>
                <span>Loss -{activeFiberTrace.totalAttenuationDb.toFixed(2)} dB</span>
                <span className="text-slate-500" aria-hidden="true">·</span>
                <span>Rx {activeFiberTrace.measuredOnuRxDbm.toFixed(2)} dBm</span>
              </>
            ) : (
              <span className="font-sans text-slate-300">
                Click any customer ONU on the map to trace full OLT-to-ONU attenuation.
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {activeFiberTrace && (
              <button
                type="button"
                onClick={() => fitTracedPath(activeFiberTrace)}
                className="rounded border border-cyan-400/40 bg-cyan-900/40 px-2 py-0.5 text-[11px] font-semibold text-cyan-100 hover:bg-cyan-800/50 cursor-pointer whitespace-nowrap"
              >
                Fit Traced Path
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setTraceMode(false);
                setActiveTraceHopId(null);
              }}
              className="rounded border border-slate-600 bg-slate-800/70 px-2 py-0.5 text-[11px] font-semibold text-slate-200 hover:text-white cursor-pointer whitespace-nowrap"
            >
              Exit Trace
            </button>
          </div>
        </div>
      )}

      {/* Main Split View: Leaflet Canvas + Inspector Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className={`relative bg-[#070c17] lg:col-span-8 ${pickWaypointActive || feasibilityMode ? 'cursor-crosshair' : ''}`}>
          <div ref={mapContainerRef} className="h-[540px] w-full z-0" />

          {/* Floating Top-Right 100% Free Multi-Layer Tile Switcher (Dark NOC / Street / Satellite Hybrid) */}
          <div className="absolute right-3 top-3 z-[400] flex items-center gap-0.5 rounded-lg border border-slate-700/90 bg-[#090d16]/95 p-1 shadow-xl backdrop-blur-sm">
            <button
              type="button"
              onClick={() => setBaseLayer('dark')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                baseLayer === 'dark' ? 'bg-cyan-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Moon className="h-3 w-3" />
              <span>Dark NOC</span>
            </button>
            <button
              type="button"
              onClick={() => setBaseLayer('osm')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                baseLayer === 'osm' ? 'bg-cyan-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <MapIcon className="h-3 w-3" />
              <span>Street</span>
            </button>
            <button
              type="button"
              onClick={() => setBaseLayer('satellite')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                baseLayer === 'satellite' ? 'bg-cyan-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Globe className="h-3 w-3" />
              <span>Satellite Hybrid</span>
            </button>
          </div>

          {/* Carrier & Health Legend */}
          <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-3 rounded-lg border border-slate-700/90 bg-[#090d16]/95 px-3 py-1.5 text-[10px] text-slate-300 shadow-lg">
            {showBackboneLayer && (
              <>
                <span className="inline-flex items-center gap-1.5 text-purple-300">
                  <span className="h-1.5 w-4 rounded-full bg-purple-500" />
                  <span>Summit NTTN</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-amber-300">
                  <span className="h-1.5 w-4 rounded-full bg-amber-500" />
                  <span>Fiber@Home NTTN</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-cyan-300">
                  <span className="h-1.5 w-4 rounded-full bg-cyan-500" />
                  <span>Own Core</span>
                </span>
              </>
            )}
            {showTunnelLayer && (
              <>
                <span className="inline-flex items-center gap-1.5 text-pink-300">
                  <span className="h-1.5 w-4 border-t-2 border-dashed border-pink-500" />
                  <span>Corporate Tunnel</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-emerald-300">
                  <span className="h-2 w-2 rounded-sm border border-emerald-400 bg-emerald-500/30" />
                  <span>Wholesale ISP</span>
                </span>
              </>
            )}
            {showFtthLayer && (
              <>
                <span className="inline-flex items-center gap-1.5 text-indigo-300">
                  <span className="h-2 w-2 rounded-sm border border-indigo-400 bg-indigo-500/30" />
                  <span>TJ Closure</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-amber-300">
                  <span className="h-2 w-2 rounded-full border border-amber-400 bg-amber-500/30" />
                  <span>Pole</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-emerald-300">
                  <span className="h-1.5 w-3.5 rounded-full bg-emerald-500" />
                  <span>Optimal dBm</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-rose-300">
                  <span className="h-1.5 w-4 border-t-2 border-dashed border-rose-500" />
                  <span>LOS / Cut</span>
                </span>
              </>
            )}
          </div>
        </div>

        {/* Docked Node, Backbone Segment, Fiber Path Trace & Tunnel Inspector */}
        <div className="flex flex-col justify-between border-t border-slate-800 bg-[#0b1222] p-4 lg:col-span-4 lg:border-l lg:border-t-0">
          {traceMode ? (
            <>
              <FiberPathTracePanel
                subscribers={subscribers}
                trace={activeFiberTrace}
                wavelengthNm={traceWavelength}
                activeHopId={activeTraceHopId}
                onChangeWavelength={setTraceWavelength}
                onSelectSubscriber={(subId) => {
                  setTracedSubId(subId);
                  setActiveTraceHopId(null);
                  setSelected({ kind: 'onu', id: subId });
                }}
                onFocusHop={handleFocusTraceHop}
                onFitPath={() => fitTracedPath(activeFiberTrace)}
                onOpenSplicingDiagram={() => setShowSplicingOverlay(true)}
                onOpenOnuDiagnostics={onSelectOnu}
                onClose={() => {
                  setTraceMode(false);
                  setActiveTraceHopId(null);
                }}
              />
              {showSplicingOverlay && activeFiberTrace && (
                <FiberSplicingDiagramOverlay
                  subscriber={activeFiberTrace.subscriber}
                  splitter={activeFiberTrace.splitter}
                  olt={activeFiberTrace.olt}
                  onClose={() => setShowSplicingOverlay(false)}
                />
              )}
            </>
          ) : selectedBackbone ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Network className="h-4 w-4 text-purple-400 shrink-0" />
                  <div>
                    <div className="font-mono text-[11px] font-bold text-cyan-400">
                      {selectedBackbone.linkId} · {selectedBackbone.capacityGbps}G Backbone
                    </div>
                    <h4 className="text-sm font-bold text-slate-100">{selectedBackbone.name}</h4>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-1.5 rounded-lg border border-slate-800 bg-[#090f1d] p-3 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Transmission Carrier</span>
                  <span className="font-semibold text-purple-300 text-right">
                    {selectedBackbone.carrier}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Lambda / Channel ID</span>
                  <span className="font-mono text-slate-200">{selectedBackbone.lambdaId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Route Distance</span>
                  <span className="font-mono font-bold text-cyan-300 tabular-nums">
                    {selectedBackbone.distanceKm.toFixed(1)} km
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Latency / Packet Loss</span>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {selectedBackbone.latencyMs.toFixed(1)} ms · {selectedBackbone.packetLossPct.toFixed(2)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Link Status</span>
                  <span
                    className={`font-mono font-bold ${
                      selectedBackbone.status === 'Operational'
                        ? 'text-emerald-400'
                        : selectedBackbone.status === 'Degraded'
                          ? 'text-amber-400'
                          : 'text-rose-400'
                    }`}
                  >
                    {selectedBackbone.status}
                  </span>
                </div>

                {/* Live Traffic Load Bar */}
                <div className="border-t border-slate-800 pt-2">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Active Traffic Load</span>
                    <span className="font-mono font-bold text-cyan-300 tabular-nums">
                      {selectedBackbone.currentLoadGbps.toFixed(1)} / {selectedBackbone.capacityGbps} Gbps (
                      {Math.round((selectedBackbone.currentLoadGbps / selectedBackbone.capacityGbps) * 100)}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full ${
                        selectedBackbone.currentLoadGbps / selectedBackbone.capacityGbps > 0.8
                          ? 'bg-amber-400'
                          : 'bg-cyan-400'
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((selectedBackbone.currentLoadGbps / selectedBackbone.capacityGbps) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <CoreLinkTelemetryGraph route={selectedBackbone} />

              <div>
                <div className="mb-1.5 text-xs font-semibold text-slate-300">
                  Cities &amp; Waypoints Passed Through ({selectedBackbone.waypoints.length})
                </div>
                <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                  {selectedBackbone.waypoints.map((wp, idx) => (
                    <div
                      key={`${wp.city}-${idx}`}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0f172a] px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-[10px] text-cyan-400 mr-1.5">#{idx + 1}</span>
                        <span className="font-semibold text-slate-100">{wp.city}</span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {wp.lat.toFixed(4)}, {wp.lng.toFixed(4)}
                      </span>
                    </div>
                  ))}
                </div>
                {selectedBackbone.notes && (
                  <p className="mt-2 text-[11px] text-slate-400">{selectedBackbone.notes}</p>
                )}
              </div>
            </div>
          ) : selectedPop ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Server className="h-4 w-4 text-sky-400 shrink-0" />
                  <div>
                    <div className="font-mono text-[11px] font-bold text-sky-400">
                      {selectedPop.code} · {selectedPop.capacityLabel || '40G QSFP+'}
                    </div>
                    <h4 className="text-sm font-bold text-slate-100">{selectedPop.name}</h4>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-1.5 rounded-lg border border-slate-800 bg-[#090f1d] p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Core PE Router</span>
                  <span className="font-mono font-semibold text-slate-100">
                    {selectedPop.coreRouterName || 'CCR2116-PE'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">BGP / OSPF Status</span>
                  <span className="font-mono font-bold text-emerald-400">
                    {selectedPop.bgpStatus || 'Established'} / {selectedPop.ospfStatus || 'Full'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">NTTN Co-Location Host</span>
                  <span className="text-purple-300 font-semibold text-right">
                    {selectedPop.carrierHost || 'Own Core'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Active MAC / Reseller Uplinks</span>
                  <span className="font-mono font-bold text-cyan-300 tabular-nums">
                    {selectedPop.activeMacUplinks ?? 0} VLANs
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">RTT Latency / Loss</span>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {(selectedPop.latencyMs ?? 1.5).toFixed(1)} ms · {(selectedPop.packetLossPct ?? 0).toFixed(2)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Power / UPS Backup</span>
                  <span
                    className={`font-mono font-semibold ${
                      selectedPop.status === 'Online' ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {selectedPop.status} ({selectedPop.upsBackupHours}h)
                  </span>
                </div>
                <div className="pt-1 text-[11px] text-slate-400">{selectedPop.address}</div>
              </div>
            </div>
          ) : selectedTunnel ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-pink-400 shrink-0" />
                  <div>
                    <div className="font-mono text-[11px] font-bold text-pink-400">
                      {selectedTunnel.circuitId} · {selectedTunnel.tunnelProtocol}
                    </div>
                    <h4 className="text-sm font-bold text-slate-100">{selectedTunnel.clientName}</h4>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-2.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Layer 1: Underlay
                  </div>
                  <div
                    className={`mt-1 font-mono text-xs font-bold ${
                      selectedTunnel.underlayStatus === 'Reachable'
                        ? 'text-emerald-400'
                        : selectedTunnel.underlayStatus === 'High Latency'
                          ? 'text-amber-400'
                          : 'text-rose-400'
                    }`}
                  >
                    {selectedTunnel.underlayStatus}
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-slate-400 tabular-nums">
                    {selectedTunnel.underlayPingMs} ms · {selectedTunnel.underlayPacketLossPct}% loss
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-2.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Layer 2: Overlay
                  </div>
                  <div
                    className={`mt-1 font-mono text-xs font-bold ${
                      selectedTunnel.overlayStatus === 'Tunnel Up'
                        ? 'text-emerald-400'
                        : selectedTunnel.overlayStatus === 'Degraded'
                          ? 'text-amber-400'
                          : 'text-rose-400'
                    }`}
                  >
                    {selectedTunnel.overlayStatus}
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-cyan-300 tabular-nums">
                    Rx {selectedTunnel.liveRxMbps} / Tx {selectedTunnel.liveTxMbps} Mbps
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 rounded-lg border border-slate-800 bg-[#090f1d] p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">3rd-Party Last-Mile ISP</span>
                  <span className="font-semibold text-slate-100">{selectedTunnel.localIspName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Access Type / Endpoint</span>
                  <span className="font-mono text-slate-200">
                    {selectedTunnel.lastMileType} · {selectedTunnel.lastMileEndpoint}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Core Interface / CIR-MIR</span>
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {selectedTunnel.tunnelInterfaceName} ({selectedTunnel.cirMbps}/{selectedTunnel.mirMbps}M)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Local ISP POP GPS</span>
                  <span className="font-mono text-slate-300 tabular-nums">
                    {selectedTunnel.localIspPopLat.toFixed(4)}, {selectedTunnel.localIspPopLng.toFixed(4)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Client Branch GPS</span>
                  <span className="font-mono text-pink-300 tabular-nums">
                    {selectedTunnel.branchLat.toFixed(4)}, {selectedTunnel.branchLng.toFixed(4)}
                  </span>
                </div>
              </div>
            </div>
          ) : selectedWholesale ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Share2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <div>
                    <div className="font-mono text-[11px] font-bold text-emerald-400">
                      {selectedWholesale.circuitId} · {selectedWholesale.failoverRole}
                    </div>
                    <h4 className="text-sm font-bold text-slate-100">{selectedWholesale.partnerName}</h4>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {selectedWholesale.failoverActive && (
                <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/30 p-2.5 text-xs text-rose-200">
                  <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
                  <span>Primary link DOWN — traffic shifted to our ONU/SFP uplink!</span>
                </div>
              )}

              <div className="space-y-1.5 rounded-lg border border-slate-800 bg-[#090f1d] p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Delivery Interface</span>
                  <span className="font-semibold text-slate-100">{selectedWholesale.deliveryType}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">ONU Rx Power / Fiber</span>
                  <span className="font-mono font-bold text-emerald-400 tabular-nums">
                    {selectedWholesale.onuRxDbm.toFixed(2)} dBm · {selectedWholesale.fiberDistanceKm.toFixed(2)} km
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">BGP ASN &amp; IP Block</span>
                  <span className="font-mono text-cyan-300">
                    {selectedWholesale.bgpAsn || 'Static'} · {selectedWholesale.ipBlock}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">VLAN &amp; Live Throughput</span>
                  <span className="font-mono text-slate-200 tabular-nums">
                    V{selectedWholesale.vlanId} · {selectedWholesale.liveRxMbps}/{selectedWholesale.liveTxMbps} Mbps
                  </span>
                </div>
              </div>
            </div>
          ) : selectedSplitter && splitterDetails ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Box className="h-4 w-4 text-emerald-400 shrink-0" />
                  <div>
                    <div className="font-mono text-[11px] font-bold text-cyan-400">
                      {selectedSplitter.code} · {selectedSplitter.ratio}
                    </div>
                    <h4 className="text-sm font-bold text-slate-100">{selectedSplitter.name}</h4>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">GPS Coordinates</span>
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {selectedSplitter.latitude.toFixed(5)}, {selectedSplitter.longitude.toFixed(5)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Port Occupancy</span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      splitterDetails.stats.isFull ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {splitterDetails.stats.used}/{splitterDetails.stats.total} Used (
                    {splitterDetails.stats.free} Free)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Cable Distance</span>
                  <span className="font-mono font-bold text-cyan-300 tabular-nums">
                    {formatDistanceMeters(splitterDetails.totalOtdrCableMeters)}
                  </span>
                </div>
              </div>

              <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {splitterDetails.connected.map(({ sub, gpsDrop }) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSelected({ kind: 'onu', id: sub.id })}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-[#0f172a] px-2.5 py-2 text-left hover:border-cyan-500/45"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate font-mono text-xs font-semibold text-slate-100">
                        P#{sub.splitterPort} · {sub.userId} · {sub.fullName}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                        OTDR {sub.splitterToOnuMeters}m · GPS {formatDistanceMeters(gpsDrop)}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-bold text-emerald-400 tabular-nums">
                      {sub.onuRxDbm.toFixed(1)} dBm
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : selectedOnu && onuDetails ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Home className="h-4 w-4 text-cyan-400 shrink-0" />
                  <div>
                    <div className="font-mono text-[11px] font-bold text-cyan-400">
                      {selectedOnu.userId} · Port #{selectedOnu.splitterPort}
                    </div>
                    <h4 className="text-sm font-bold text-slate-100">{selectedOnu.fullName}</h4>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-emerald-400">GPS Distance</div>
                  <div className="mt-1 font-mono text-sm font-bold text-emerald-300 tabular-nums">
                    {formatDistanceMeters(onuDetails.gpsTotalRouteMeters)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-cyan-400">OLT OTDR</div>
                  <div className="mt-1 font-mono text-sm font-bold text-cyan-300 tabular-nums">
                    {formatDistanceMeters(onuDetails.otdrTotalMeters)}
                  </div>
                </div>
              </div>

              {/* Inline Drop Cable Attenuation & Connector Loss Summary */}
              <div className="rounded-lg border border-cyan-500/25 bg-[#080f1f] p-2.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-cyan-300">
                    <Cable className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Fiber Splice &amp; Drop Loss</span>
                  </span>
                  <span
                    className={`font-mono text-[11px] font-bold tabular-nums ${
                      onuDetails.splicing.healthState === 'critical'
                        ? 'text-rose-400'
                        : onuDetails.splicing.healthState === 'warning'
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                    }`}
                  >
                    {onuDetails.splicing.measuredOnuRxDbm.toFixed(2)} dBm
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                  <div className="rounded border border-slate-800/90 bg-[#0b1326] px-2 py-1.5">
                    <div className="text-[10px] text-slate-400">Drop Attenuation</div>
                    <div className="font-bold text-cyan-300">
                      -{(onuDetails.splicing.dropCableAttenuationDb + onuDetails.splicing.dropExcessBendLossDb).toFixed(2)} dB
                    </div>
                    <div className="text-[9.5px] text-slate-500">{onuDetails.splicing.dropMeters}m G.657.A1</div>
                  </div>
                  <div className="rounded border border-slate-800/90 bg-[#0b1326] px-2 py-1.5">
                    <div className="text-[10px] text-slate-400">Connector Loss</div>
                    <div className="font-bold text-amber-300">
                      -{onuDetails.splicing.connectorLossDb.toFixed(2)} dB
                    </div>
                    <div className="text-[9.5px] text-slate-500">
                      {onuDetails.splicing.connectorCount} SC · {onuDetails.splicing.fusionSpliceCount} Splices
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => startTraceForSubscriber(selectedOnu.id)}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-400/45 bg-emerald-500/15 py-1.5 px-2 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer whitespace-nowrap"
                  >
                    <Route className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Trace Path</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSplicingOverlay(true)}
                    className="glass-neu-btn inline-flex items-center justify-center gap-1 rounded-lg border-cyan-400/45 py-1.5 px-2 text-[11px] font-semibold text-cyan-200 hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    <Cable className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Splice Diagram</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {onSelectOnu && (
                  <button
                    type="button"
                    onClick={() => onSelectOnu(selectedOnu)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-cyan-600 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
                  >
                    <Activity className="h-3.5 w-3.5" />
                    <span>Open ONU Fiber Diagnostics</span>
                  </button>
                )}
                {onOpenTr069 && (
                  <button
                    type="button"
                    onClick={() => onOpenTr069(selectedOnu.userId)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                  >
                    <Wifi className="h-3.5 w-3.5" />
                    <span>TR-069 Customer Wi-Fi Router</span>
                  </button>
                )}
              </div>

              {showSplicingOverlay && (
                <FiberSplicingDiagramOverlay
                  subscriber={selectedOnu}
                  splitter={onuDetails.splitter}
                  olt={onuDetails.olt}
                  onClose={() => setShowSplicingOverlay(false)}
                />
              )}
            </div>
          ) : selectedAsset ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Waypoints
                    className={`h-4 w-4 shrink-0 ${
                      selectedAsset.kind === 'TJ Box' ? 'text-indigo-400' : 'text-amber-400'
                    }`}
                  />
                  <div>
                    <div className="font-mono text-[11px] font-bold text-indigo-300">
                      {selectedAsset.kind} · {selectedAsset.code}
                    </div>
                    <h4 className="text-sm font-bold text-slate-100">{selectedAsset.name}</h4>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-1.5 rounded-lg border border-slate-800 bg-[#090f1d] p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Condition Status</span>
                  <span
                    className={`font-mono font-bold ${
                      selectedAsset.status === 'Healthy'
                        ? 'text-emerald-400'
                        : selectedAsset.status === 'Needs Splice Check'
                          ? 'text-amber-400'
                          : 'text-rose-400'
                    }`}
                  >
                    {selectedAsset.status}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Fiber Core Allocation</span>
                  <span className="font-mono font-bold text-cyan-300 tabular-nums">
                    {selectedAsset.usedCores} / {selectedAsset.coreCount} Cores
                  </span>
                </div>
                {selectedAsset.poleOwner && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Pole Authority</span>
                    <span className="font-mono text-slate-200">{selectedAsset.poleOwner}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-400">GPS Coordinates</span>
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {selectedAsset.latitude.toFixed(5)}, {selectedAsset.longitude.toFixed(5)}
                  </span>
                </div>
                {selectedAsset.splitterId && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Linked Splitter</span>
                    <button
                      type="button"
                      onClick={() => setSelected({ kind: 'splitter', id: selectedAsset.splitterId! })}
                      className="font-mono font-semibold text-emerald-400 hover:underline"
                    >
                      {splitters.find((s) => s.id === selectedAsset.splitterId)?.code || selectedAsset.splitterId}
                    </button>
                  </div>
                )}
                <div className="pt-1 text-[11px] text-slate-400">{selectedAsset.address}</div>
                {selectedAsset.notes && (
                  <div className="border-t border-slate-800 pt-1.5 text-[11px] text-slate-300">
                    {selectedAsset.notes}
                  </div>
                )}
              </div>

              {selectedAsset.kind === 'TJ Box' && onOpenTjSplice && (
                <button
                  type="button"
                  onClick={() => onOpenTjSplice(selectedAsset)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  <Cable className="h-3.5 w-3.5" />
                  <span>Open Visual TIA-598 Splice Diagram ({selectedAsset.splices?.length || 0} Splices)</span>
                </button>
              )}
            </div>
          ) : selectedEngineer ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                  <div>
                    <div className="font-mono text-[11px] font-bold text-emerald-300">
                      LIVE FIELD ENGINEER GPS
                    </div>
                    <h4 className="text-sm font-bold text-slate-100">{selectedEngineer.staffName}</h4>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-1.5 rounded-lg border border-slate-800 bg-[#090f1d] p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Zone</span>
                  <span className="font-semibold text-slate-200">{selectedEngineer.zone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Check-In Location</span>
                  <span className="font-mono font-bold text-emerald-400 text-right">
                    {selectedEngineer.lastCheckInLocation || 'Active Field Duty'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Live GPS</span>
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {selectedEngineer.lastCheckInLat.toFixed(5)}, {selectedEngineer.lastCheckInLng.toFixed(5)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Last Check-In</span>
                  <span className="font-mono text-slate-300">
                    {new Date(selectedEngineer.lastCheckInAt).toLocaleTimeString()}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Nearby Open Support Tickets
                </div>
                {tickets
                  .filter((t) => t.status !== 'Resolved')
                  .map((t) => {
                    const matchedSub = subscribers.find(
                      (s) => s.userId.toUpperCase() === t.userId.toUpperCase()
                    );
                    const subCoord = matchedSub ? subscriberCoordMap.get(matchedSub.id) : null;
                    const distM = subCoord
                      ? haversineMeters(
                          selectedEngineer.lastCheckInLat,
                          selectedEngineer.lastCheckInLng,
                          subCoord.lat,
                          subCoord.lng
                        )
                      : null;
                    return { t, distM };
                  })
                  .sort((a, b) => (a.distM ?? 9999999) - (b.distM ?? 9999999))
                  .slice(0, 4)
                  .map(({ t, distM }) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelected({ kind: 'ticket', id: t.id })}
                      className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-[#090f1d] px-2.5 py-2 text-left text-xs hover:border-amber-500/40"
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-bold text-amber-300">
                          {t.ticketNo} · {t.userId}
                        </div>
                        <div className="truncate text-[11px] text-slate-400">{t.category}</div>
                      </div>
                      {distM !== null && (
                        <span className="ml-2 shrink-0 font-mono text-[11px] font-semibold text-cyan-300 tabular-nums">
                          {formatDistanceMeters(distM)}
                        </span>
                      )}
                    </button>
                  ))}
              </div>
            </div>
          ) : selectedTicket ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Ticket className="h-4 w-4 text-amber-400 shrink-0" />
                  <div>
                    <div className="font-mono text-[11px] font-bold text-amber-300">
                      OPEN TICKET · {selectedTicket.ticketNo}
                    </div>
                    <h4 className="text-sm font-bold text-slate-100">{selectedTicket.subscriberName}</h4>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-1.5 rounded-lg border border-slate-800 bg-[#090f1d] p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Subscriber ID</span>
                  <span className="font-mono font-bold text-cyan-300">{selectedTicket.userId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Category</span>
                  <span className="font-semibold text-rose-300">{selectedTicket.category}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Status</span>
                  <span className="font-mono font-bold text-amber-300">{selectedTicket.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Assigned Tech</span>
                  <span className="text-slate-200">{selectedTicket.assignedTo}</span>
                </div>
                <div className="border-t border-slate-800 pt-1.5 text-[11px] text-slate-300">
                  {selectedTicket.message}
                </div>
              </div>

              {onOpenTr069 && (
                <button
                  type="button"
                  onClick={() => onOpenTr069(selectedTicket.userId)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                >
                  <Wifi className="h-3.5 w-3.5" />
                  <span>Inspect Customer TR-069 Wi-Fi Router</span>
                </button>
              )}
            </div>
          ) : selectedOlt ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Router className="h-4 w-4 text-sky-400 shrink-0" />
                  <div>
                    <div className="font-mono text-[11px] font-bold text-sky-400">
                      {selectedOlt.vendor} {selectedOlt.ponType}
                    </div>
                    <h4 className="text-sm font-bold text-slate-100">{selectedOlt.name}</h4>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-400">IP Address</span>
                  <span className="font-mono text-slate-200">{selectedOlt.ipAddress}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Active ONUs</span>
                  <span className="font-mono text-cyan-300">{selectedOlt.activeOnus}</span>
                </div>
              </div>
            </div>
          ) : mapFeasibility && mapFeasibility.bestCandidate && mapFeasibility.bom ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-emerald-400 shrink-0" />
                  <div>
                    <div className="font-mono text-[11px] font-bold text-emerald-400">
                      FTTH 1-Click Feasibility &amp; BOM
                    </div>
                    <h4 className="text-sm font-bold text-slate-100">
                      {mapFeasibility.bestCandidate.splitter.code} ({mapFeasibility.bestCandidate.splitter.ratio})
                    </h4>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLocalFeasibilityPin(null);
                    onFeasibilityPinChange?.(null);
                  }}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-1.5 rounded-lg border border-slate-800 bg-[#090f1d] p-3 text-xs font-mono tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-400">Verdict</span>
                  <span
                    className={`font-bold ${
                      mapFeasibility.bestCandidate.verdict === 'Feasible'
                        ? 'text-emerald-400'
                        : mapFeasibility.bestCandidate.verdict === 'Marginal Signal'
                          ? 'text-amber-300'
                          : 'text-rose-400'
                    }`}
                  >
                    {mapFeasibility.bestCandidate.verdict}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Free Ports</span>
                  <span className="font-bold text-cyan-300">
                    {mapFeasibility.bestCandidate.freePorts}/{mapFeasibility.bestCandidate.totalPorts} Free
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Routed Drop Cable</span>
                  <span className="text-slate-100">{mapFeasibility.bestCandidate.routedDropMeters}m</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Predicted ONU Rx</span>
                  <span className="font-bold text-emerald-300">
                    {mapFeasibility.bestCandidate.predictedRxDbm.toFixed(2)} dBm
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-800 pt-1.5">
                  <span className="text-slate-300 font-semibold">Est. Install BOM</span>
                  <span className="font-bold text-amber-300">
                    ৳{mapFeasibility.bom.totalBdt.toLocaleString()}
                  </span>
                </div>
              </div>

              {onOpenFttxSuite && (
                <button
                  type="button"
                  onClick={() => onOpenFttxSuite('feasibility')}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
                >
                  <Calculator className="h-3.5 w-3.5" />
                  <span>Open Full BOM &amp; Splitter Breakdown</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <Radio className="mb-3 h-7 w-7 text-cyan-400" />
              <h4 className="text-sm font-bold text-slate-200">Select Any Backbone, POP, TJ Box, Engineer or ONU</h4>
              <p className="mt-1 max-w-xs text-xs text-slate-400">
                Click any NTTN corridor, District POP, TJ Splice Closure, Live Field Engineer, Open Ticket, or toggle “Feasibility Check” to click any prospective customer location.
              </p>
            </div>
          )}

          {/* Quick Jump Footer */}
          <div className="mt-4 border-t border-slate-800 pt-3">
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Quick Jump · Backbone Corridors &amp; District POPs
            </div>
            <div className="flex flex-wrap gap-1.5">
              {backboneRoutes.slice(0, 4).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setLayerMode((m) => (m === 'ftth' ? 'backbone' : m));
                    setSelected({ kind: 'backbone', id: r.id });
                  }}
                  className={`rounded border px-2 py-1 font-mono text-[10px] font-semibold transition-colors ${
                    selected?.kind === 'backbone' && selected.id === r.id
                      ? 'border-purple-400 bg-purple-500/20 text-purple-200'
                      : 'border-slate-800 bg-[#090f1d] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {r.name.split(' ')[0]} ({r.capacityGbps}G)
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
