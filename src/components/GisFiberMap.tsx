import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Activity,
  AlertTriangle,
  Box,
  Building2,
  Cable,
  Globe,
  Home,
  Layers,
  Map as MapIcon,
  Maximize2,
  Moon,
  Navigation,
  Network,
  Radio,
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
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileGroupRef = useRef<L.LayerGroup | null>(null);
  const linesLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const hasFittedInitialRef = useRef(false);
  const pickActiveRef = useRef(pickWaypointActive);
  const pickCbRef = useRef(onPickWaypointCoords);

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
      if (pickActiveRef.current && pickCbRef.current) {
        pickCbRef.current(
          Number(ev.latlng.lat.toFixed(6)),
          Number(ev.latlng.lng.toFixed(6))
        );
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

        const line = L.polyline(coords, {
          color,
          weight: isSelected ? 6 : 4.5,
          opacity: dimmed ? 0.3 : 0.94,
          dashArray: route.status === 'Fiber Cut' ? '12 7' : route.status === 'Degraded' ? '8 4' : undefined,
        }).addTo(linesLayer);

        const routeCities = route.waypoints.map((w) => w.city).join(' → ');
        line.bindTooltip(
          `<div style="font-family:var(--font-mono);font-size:10px;">
            <strong>${escapeHtml(route.name)}</strong> (${route.capacityGbps}G)<br/>
            ${escapeHtml(route.carrier)} · ${escapeHtml(route.linkId)}<br/>
            ${escapeHtml(routeCities)}<br/>
            ${route.distanceKm.toFixed(1)} km · Load ${route.currentLoadGbps.toFixed(1)}/${route.capacityGbps}G · ${route.latencyMs}ms
          </div>`,
          { sticky: true, className: 'noc-leaflet-tooltip' }
        );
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
          L.polyline(
            [
              [pop.latitude!, pop.longitude!],
              [whl.latitude, whl.longitude],
            ],
            {
              color,
              weight: isSelected ? 4.5 : 3,
              opacity: 0.9,
              dashArray: whl.failoverActive ? '8 5' : undefined,
            }
          )
            .on('click', () => setSelected({ kind: 'wholesale', id: whl.id }))
            .addTo(linesLayer);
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

        if (hasFtthFocus && isHighlighted) {
          L.polyline(
            [
              [parentOlt.lat, parentOlt.lng],
              [lat, lng],
            ],
            { color: baseColor, weight: 9, opacity: 0.25, interactive: false }
          ).addTo(linesLayer);
        }

        const line = L.polyline(
          [
            [parentOlt.lat, parentOlt.lng],
            [lat, lng],
          ],
          {
            color: baseColor,
            weight: hasFtthFocus && isHighlighted ? 5 : 3.5,
            opacity: isHighlighted ? 0.9 : 0.22,
            dashArray: hasLos ? '10 6' : undefined,
          }
        ).addTo(linesLayer);

        line.bindTooltip(
          `<div style="font-family:var(--font-mono);font-size:10px;">
            <strong>${escapeHtml(parentOlt.olt.name)} &rarr; ${escapeHtml(splitter.code)}</strong><br/>
            OTDR Trunk: ${escapeHtml(formatDistanceMeters(otdrTrunkMeters))} · GPS: ${escapeHtml(formatDistanceMeters(gpsTrunkMeters))}
          </div>`,
          { sticky: true, className: 'noc-leaflet-tooltip' }
        );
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

          // Soft neon glow under-stroke for fiber drop cables
          if (isHighlighted) {
            L.polyline(
              [
                [spNode.lat, spNode.lng],
                [lat, lng],
              ],
              {
                color,
                weight: hasFtthFocus ? 7 : 5,
                opacity: 0.22,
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
              weight: hasFtthFocus && isHighlighted ? 3.2 : 2.1,
              opacity: isHighlighted ? 0.95 : 0.22,
              dashArray: sub.opticalHealth === 'LOS / Critical' ? '6 5' : undefined,
            }
          ).addTo(linesLayer);

          dropLine.bindTooltip(
            `<div style="font-family:var(--font-mono);font-size:10px;">
              <strong>${escapeHtml(spNode.splitter.code)} P#${sub.splitterPort} &rarr; ${escapeHtml(sub.userId)}</strong><br/>
              Rx: ${sub.onuRxDbm.toFixed(2)} dBm (${escapeHtml(sub.opticalHealth)})<br/>
              OTDR Drop: ${sub.splitterToOnuMeters}m · GPS: ${escapeHtml(formatDistanceMeters(gpsDropMeters))}
            </div>`,
            { sticky: true, className: 'noc-leaflet-tooltip' }
          );
          dropLine.on('click', () => setSelected({ kind: 'onu', id: sub.id }));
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

      // 3. Glowing OLT Core Tower Markers
      oltCoordMap.forEach(({ olt, lat, lng }) => {
        const isSelected = selected?.kind === 'olt' && selected.id === olt.id;
        const isHighlighted = !hasFtthFocus || activeOltIds.has(olt.id);
        const border = isSelected ? '#22d3ee' : '#38bdf8';

        const icon = L.divIcon({
          className: 'noc-olt-marker',
          html: `<div style="transform:translate(-50%,-50%);opacity:${isHighlighted ? 1 : 0.4};display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div style="width:32px;height:32px;border-radius:9px;background:#0a162b;border:2px solid ${border};display:flex;align-items:center;justify-content:center;box-shadow:0 0 ${isSelected ? 18 : 12}px ${border}88,0 4px 14px rgba(0,0,0,0.8);">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="${border}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="2" fill="${border}"/>
                <path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/>
                <path d="M12 14v7"/><path d="M9 21h6"/>
              </svg>
            </div>
            <div style="margin-top:2px;background:#090d16;border:1px solid ${border}88;color:#e0f2fe;font-family:var(--font-mono);font-size:8.5px;font-weight:700;padding:1px 4px;border-radius:4px;white-space:nowrap;">
              ${escapeHtml(olt.vendor)} OLT
            </div>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const marker = L.marker([lat, lng], { icon, zIndexOffset: 280 }).addTo(markersLayer);
        marker.on('click', () => setSelected({ kind: 'olt', id: olt.id }));
      });

      // 4. Glowing Splitter Box (SQ Location) Junction Markers
      splitterCoordMap.forEach(({ splitter, lat, lng }) => {
        const stats = getSplitterPortStats(splitter, subscribers);
        const isSelected = selected?.kind === 'splitter' && selected.id === splitter.id;
        const isHighlighted = !hasFtthFocus || activeSplitterIds.has(splitter.id);
        const border = isSelected ? '#34d399' : stats.isFull ? '#ef4444' : '#06b6d4';

        const icon = L.divIcon({
          className: 'noc-splitter-marker',
          html: `<div style="transform:translate(-50%,-50%);opacity:${isHighlighted ? 1 : 0.35};display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div style="display:flex;align-items:center;gap:4px;background:#0c1a2e;border:2px solid ${border};border-radius:7px;padding:3px 6px;box-shadow:0 0 ${isSelected ? 16 : 11}px ${border}88,0 4px 12px rgba(0,0,0,0.82);white-space:nowrap;">
              <span style="font-family:var(--font-mono);font-size:9.5px;font-weight:700;color:#f1f5f9;">${escapeHtml(splitter.code)}</span>
              <span style="font-family:var(--font-mono);font-size:8.5px;font-weight:700;padding:1px 4px;border-radius:3px;background:${stats.isFull ? 'rgba(239,68,68,0.22)' : 'rgba(16,185,129,0.22)'};color:${stats.isFull ? '#fca5a5' : '#6ee7b7'};">${stats.used}/${stats.total}</span>
            </div>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const marker = L.marker([lat, lng], {
          icon,
          zIndexOffset: isSelected ? 450 : 240,
        }).addTo(markersLayer);
        marker.on('click', () => setSelected({ kind: 'splitter', id: splitter.id }));
      });

      // 5. Glowing Customer Home / ONU Markers
      if (showOnus) {
        subscriberCoordMap.forEach(({ sub, lat, lng }) => {
          const isSelected = selected?.kind === 'onu' && selected.id === sub.id;
          const isHighlighted = !hasFtthFocus || activeSubIds.has(sub.id);
          const color = healthStrokeColor(sub.opticalHealth);

          const icon = L.divIcon({
            className: 'noc-onu-marker',
            html: `<div style="transform:translate(-50%,-50%);opacity:${isHighlighted ? 1 : 0.28};display:flex;flex-direction:column;align-items:center;cursor:pointer;">
              <div style="width:${isSelected ? 26 : 21}px;height:${isSelected ? 26 : 21}px;border-radius:6px;background:#090d16;border:2px solid ${color};display:flex;align-items:center;justify-content:center;box-shadow:0 0 ${isSelected ? 15 : 9}px ${color}99,0 2px 10px rgba(0,0,0,0.85);">
                <svg width="${isSelected ? 14 : 11}" height="${isSelected ? 14 : 11}" viewBox="0 0 24 24" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/>
                  <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                </svg>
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
          marker.on('click', () => setSelected({ kind: 'onu', id: sub.id }));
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
    splitters,
    subscribers,
    showOnus,
    selected,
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

    return {
      subCoord,
      splitter: spNode?.splitter || null,
      olt: oltNode?.olt || null,
      gpsHomeToSplitter,
      gpsSplitterToOlt,
      gpsTotalRouteMeters: gpsHomeToSplitter + gpsSplitterToOlt,
      otdrTotalMeters: selectedOnu.oltToSplitterMeters + selectedOnu.splitterToOnuMeters,
    };
  }, [selectedOnu, subscriberCoordMap, splitterCoordMap, oltCoordMap]);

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
            onClick={() => {
              setSelected(null);
              fitActiveBounds(layerMode);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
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

      {/* Main Split View: Leaflet Canvas + Inspector Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className={`relative bg-[#070c17] lg:col-span-8 ${pickWaypointActive ? 'cursor-crosshair' : ''}`}>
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

        {/* Docked Node, Backbone Segment & Tunnel Inspector */}
        <div className="flex flex-col justify-between border-t border-slate-800 bg-[#0b1222] p-4 lg:col-span-4 lg:border-l lg:border-t-0">
          {selectedBackbone ? (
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
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <Radio className="mb-3 h-7 w-7 text-cyan-400" />
              <h4 className="text-sm font-bold text-slate-200">Select Any Backbone, POP, TJ Box, Engineer or ONU</h4>
              <p className="mt-1 max-w-xs text-xs text-slate-400">
                Click any NTTN corridor, District POP, TJ Splice Closure, Live Field Engineer, Open Ticket, or FTTH Splitter on the map to inspect live telemetry.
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
