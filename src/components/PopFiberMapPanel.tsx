import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  CalendarDays,
  Cable,
  Crosshair,
  Eye,
  EyeOff,
  Footprints,
  Globe,
  Lock,
  MapPin,
  Moon,
  Navigation,
  PenTool,
  Plus,
  RefreshCw,
  Route,
  Save,
  Trash2,
  Undo2,
  X,
  Map as MapIcon,
} from 'lucide-react';
import { pop360Api } from '../api/client';
import type {
  PopDailyTrackPoint,
  PopFiberMapPayload,
  PopFiberNode,
  PopFiberNodeKind,
  PopFiberRoute,
  PopFiberRouteKind,
  PortalRole,
} from '../types';

interface PopFiberMapPanelProps {
  popId: string;
  token: string;
  activeRole: PortalRole;
  onNotify?: (msg: string) => void;
}

type BasemapMode = 'dark' | 'osm' | 'satellite';
type MapToolMode = 'inspect' | 'draw_route' | 'place_node' | 'log_track';

const FREE_TILES = {
  darkBase: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri World Dark Gray Canvas',
  },
  darkRef: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    attribution: '',
  },
  osm: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  satBase: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri World Imagery',
  },
  satRef: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    attribution: '',
  },
};

const ROUTE_STYLE: Record<
  PopFiberRouteKind,
  { color: string; weight: number; dash?: string; label: string }
> = {
  backbone_summit: {
    color: '#f59e0b',
    weight: 5,
    label: 'Summit Primary Backbone',
  },
  distribution: {
    color: '#06b6d4',
    weight: 4,
    label: 'Distribution Trunk',
  },
  tj_to_splitter: {
    color: '#10b981',
    weight: 3,
    label: 'TJ → Splitter Feeder',
  },
  client_drop: {
    color: '#a855f7',
    weight: 2.5,
    dash: '6,5',
    label: 'Client Drop Cable',
  },
};

const NODE_STYLE: Record<
  PopFiberNodeKind,
  { color: string; badge: string; label: string }
> = {
  backbone_summit: { color: '#f59e0b', badge: 'SUM', label: 'Summit Backbone' },
  pop_core: { color: '#06b6d4', badge: 'POP', label: 'Core POP' },
  tj_box: { color: '#38bdf8', badge: 'TJ', label: 'TJ Box' },
  splitter: { color: '#10b981', badge: 'SPL', label: 'Splitter' },
  client_drop: { color: '#a855f7', badge: 'ONU', label: 'Client Drop' },
};

const CORE_COUNT_OPTIONS: PopFiberRoute['coreCount'][] = [
  '2C Drop',
  '4C',
  '12C',
  '24C',
  '48C',
  '96C',
];

function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(h))));
}

function calcPolylineMeters(pts: Array<{ lat: number; lng: number }>): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += haversineMeters(pts[i - 1], pts[i]);
  }
  return total;
}

function fmtDistance(meters: number): string {
  if (!meters || meters <= 0) return '0 m';
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${Math.round(meters)} m`;
}

function fmtTimestamp(iso: string | null | undefined): string {
  if (!iso) return 'Not yet';
  return iso.slice(0, 16).replace('T', ' ');
}

export const PopFiberMapPanel: React.FC<PopFiberMapPanelProps> = ({
  popId,
  token,
  activeRole,
  onNotify,
}) => {
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [data, setData] = useState<PopFiberMapPayload | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [staffFilter, setStaffFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [basemap, setBasemap] = useState<BasemapMode>('dark');
  const [mode, setMode] = useState<MapToolMode>('inspect');

  // Layer toggles
  const [showBackbone, setShowBackbone] = useState(true);
  const [showTjSplitters, setShowTjSplitters] = useState(true);
  const [showClientDrops, setShowClientDrops] = useState(true);
  const [showDailyTrack, setShowDailyTrack] = useState(true);

  // Drawing / Node Placement / Daily Track drafts
  const [draftPoints, setDraftPoints] = useState<Array<{ lat: number; lng: number }>>([]);
  const [routeKind, setRouteKind] = useState<PopFiberRouteKind>('backbone_summit');
  const [routeCore, setRouteCore] = useState<PopFiberRoute['coreCount']>('24C');
  const [routeLabel, setRouteLabel] = useState('');
  const [routeNotes, setRouteNotes] = useState('');

  const [draftPin, setDraftPin] = useState<{ lat: number; lng: number } | null>(null);
  const [nodeKind, setNodeKind] = useState<PopFiberNodeKind>('tj_box');
  const [nodeLabel, setNodeLabel] = useState('');
  const [nodeCode, setNodeCode] = useState('');
  const [nodeCapacity, setNodeCapacity] = useState('');
  const [nodeCoreColor, setNodeCoreColor] = useState('');
  const [nodeNotes, setNodeNotes] = useState('');

  const [trackStopLabel, setTrackStopLabel] = useState('');
  const [activeListTab, setActiveListTab] = useState<'routes' | 'nodes' | 'track'>('routes');

  const canEditFiber =
    activeRole === 'system' ||
    activeRole === 'admin' ||
    activeRole === 'noc' ||
    activeRole === 'engineer';
  const canLogTrack =
    canEditFiber || activeRole === 'marketing';

  // Leaflet refs
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileGroupRef = useRef<L.LayerGroup | null>(null);
  const routesLayerRef = useRef<L.LayerGroup | null>(null);
  const nodesLayerRef = useRef<L.LayerGroup | null>(null);
  const trackLayerRef = useRef<L.LayerGroup | null>(null);
  const draftLayerRef = useRef<L.LayerGroup | null>(null);
  const fittedPopIdRef = useRef<string | null>(null);

  // Live tool mode ref so map click handler stays fresh without rebuilding the map
  const modeRef = useRef<MapToolMode>(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const loadFiberMap = useCallback(
    async (targetDate?: string) => {
      if (!popId || !token) return;
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await pop360Api.getFiberMap(token, popId, targetDate ?? selectedDate);
        setData(res);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to load POP fiber map data.'
        );
      } finally {
        setLoading(false);
      }
    },
    [popId, token, selectedDate]
  );

  useEffect(() => {
    fittedPopIdRef.current = null;
    setDraftPoints([]);
    setDraftPin(null);
    setMode('inspect');
    setStaffFilter('ALL');
  }, [popId]);

  useEffect(() => {
    void loadFiberMap(selectedDate);
  }, [loadFiberMap, selectedDate]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [23.8069, 90.3687],
      zoom: 15,
      zoomControl: true,
    });

    tileGroupRef.current = L.layerGroup().addTo(map);
    routesLayerRef.current = L.layerGroup().addTo(map);
    nodesLayerRef.current = L.layerGroup().addTo(map);
    trackLayerRef.current = L.layerGroup().addTo(map);
    draftLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      const activeMode = modeRef.current;
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      if (activeMode === 'draw_route') {
        setDraftPoints((prev) => [...prev, { lat, lng }]);
      } else if (activeMode === 'place_node' || activeMode === 'log_track') {
        setDraftPin({ lat, lng });
      }
    });

    mapRef.current = map;
    const t = window.setTimeout(() => map.invalidateSize(), 180);

    return () => {
      window.clearTimeout(t);
      map.remove();
      mapRef.current = null;
      tileGroupRef.current = null;
      routesLayerRef.current = null;
      nodesLayerRef.current = null;
      trackLayerRef.current = null;
      draftLayerRef.current = null;
    };
  }, []);

  // Swap keyless basemap tiles
  useEffect(() => {
    const group = tileGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (basemap === 'dark') {
      L.tileLayer(FREE_TILES.darkBase.url, {
        attribution: FREE_TILES.darkBase.attribution,
        maxZoom: 19,
      }).addTo(group);
      L.tileLayer(FREE_TILES.darkRef.url, { maxZoom: 19 }).addTo(group);
    } else if (basemap === 'osm') {
      L.tileLayer(FREE_TILES.osm.url, {
        attribution: FREE_TILES.osm.attribution,
        maxZoom: 19,
      }).addTo(group);
    } else {
      L.tileLayer(FREE_TILES.satBase.url, {
        attribution: FREE_TILES.satBase.attribution,
        maxZoom: 19,
      }).addTo(group);
      L.tileLayer(FREE_TILES.satRef.url, { maxZoom: 19 }).addTo(group);
    }
  }, [basemap]);

  // Cursor hint by active mode
  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el) return;
    el.style.cursor = mode === 'inspect' ? 'grab' : 'crosshair';
  }, [mode]);

  const uniqueStaff = useMemo(() => {
    const list = data?.dailyTracks || [];
    const seen = new Map<string, string>();
    list.forEach((p) => {
      if (!seen.has(p.staffId)) seen.set(p.staffId, p.staffName);
    });
    return Array.from(seen.entries());
  }, [data]);

  const visibleTracks = useMemo<PopDailyTrackPoint[]>(() => {
    const list = data?.dailyTracks || [];
    if (staffFilter === 'ALL') return list;
    return list.filter((t) => t.staffId === staffFilter);
  }, [data, staffFilter]);

  const visibleTrackDistance = useMemo(
    () => calcPolylineMeters(visibleTracks.map((t) => ({ lat: t.lat, lng: t.lng }))),
    [visibleTracks]
  );

  // Render Fiber Map Routes & Nodes (unchanged by daily track date switching)
  useEffect(() => {
    const map = mapRef.current;
    const routesLayer = routesLayerRef.current;
    const nodesLayer = nodesLayerRef.current;
    if (!map || !routesLayer || !nodesLayer || !data) return;

    routesLayer.clearLayers();
    nodesLayer.clearLayers();

    const boundsPts: L.LatLngExpression[] = [];

    // Draw saved fiber routes
    data.routes.forEach((route) => {
      if (route.kind === 'backbone_summit' && !showBackbone) return;
      if (
        (route.kind === 'distribution' || route.kind === 'tj_to_splitter') &&
        !showTjSplitters
      ) {
        return;
      }
      if (route.kind === 'client_drop' && !showClientDrops) return;

      const style = ROUTE_STYLE[route.kind] || ROUTE_STYLE.distribution;
      const latLngs: L.LatLngExpression[] = route.points.map((p) => [p.lat, p.lng]);
      latLngs.forEach((pt) => boundsPts.push(pt));

      const line = L.polyline(latLngs, {
        color: style.color,
        weight: style.weight,
        opacity: 0.92,
        dashArray: style.dash,
      });
      line.bindPopup(
        `<div style="font-size:12px;line-height:1.45;min-width:190px;">
          <div style="font-weight:700;color:#0f172a;">${escapeHtml(route.label)}</div>
          <div style="color:#334155;font-family:monospace;font-size:11px;">${escapeHtml(style.label)} · ${escapeHtml(route.coreCount)}</div>
          <div style="color:#0369a1;font-family:monospace;font-size:11px;margin-top:2px;">Length: ${escapeHtml(fmtDistance(route.lengthMeters))} (${route.points.length} pts)</div>
          ${route.notes ? `<div style="color:#475569;margin-top:4px;">${escapeHtml(route.notes)}</div>` : ''}
          <div style="color:#64748b;font-size:10px;margin-top:5px;">Saved by ${escapeHtml(route.updatedBy)} · ${escapeHtml(fmtTimestamp(route.updatedAt))}</div>
        </div>`
      );
      line.addTo(routesLayer);
    });

    // Draw saved fiber nodes
    data.nodes.forEach((node) => {
      if (
        (node.kind === 'backbone_summit' || node.kind === 'pop_core') &&
        !showBackbone
      ) {
        return;
      }
      if ((node.kind === 'tj_box' || node.kind === 'splitter') && !showTjSplitters) {
        return;
      }
      if (node.kind === 'client_drop' && !showClientDrops) return;

      boundsPts.push([node.lat, node.lng]);
      const st = NODE_STYLE[node.kind] || NODE_STYLE.tj_box;
      const isDiamond = node.kind === 'backbone_summit';
      const icon = L.divIcon({
        className: '',
        html: `<div style="
          display:inline-flex;align-items:center;justify-content:center;
          min-width:${isDiamond ? '36px' : '30px'};height:${isDiamond ? '22px' : '20px'};
          padding:0 5px;border-radius:${node.kind === 'client_drop' ? '999px' : '5px'};
          background:${st.color};color:#020617;font-family:monospace;font-size:9px;font-weight:800;
          border:2px solid #020617;box-shadow:0 2px 8px rgba(0,0,0,0.65);white-space:nowrap;
        ">${escapeHtml(st.badge)}</div>`,
        iconSize: [34, 22],
        iconAnchor: [17, 11],
      });

      const marker = L.marker([node.lat, node.lng], { icon });
      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.45;min-width:190px;">
          <div style="font-weight:700;color:#0f172a;">${escapeHtml(node.label)}</div>
          <div style="font-family:monospace;font-size:11px;color:#334155;">${escapeHtml(st.label)} · ${escapeHtml(node.code)}</div>
          ${node.capacity ? `<div style="font-size:11px;color:#047857;margin-top:2px;">Capacity: ${escapeHtml(node.capacity)}</div>` : ''}
          ${node.coreColor ? `<div style="font-size:11px;color:#1d4ed8;">Core: ${escapeHtml(node.coreColor)}</div>` : ''}
          <div style="font-family:monospace;font-size:10px;color:#64748b;margin-top:3px;">${node.lat.toFixed(6)}, ${node.lng.toFixed(6)}</div>
          ${node.notes ? `<div style="color:#475569;margin-top:4px;">${escapeHtml(node.notes)}</div>` : ''}
          <div style="color:#64748b;font-size:10px;margin-top:5px;">Saved by ${escapeHtml(node.updatedBy)} · ${escapeHtml(fmtTimestamp(node.updatedAt))}</div>
        </div>`
      );
      marker.addTo(nodesLayer);
    });

    // Fit map bounds once per POP switch
    if (fittedPopIdRef.current !== data.pop.id) {
      fittedPopIdRef.current = data.pop.id;
      if (boundsPts.length >= 2) {
        map.fitBounds(L.latLngBounds(boundsPts), { padding: [36, 36], maxZoom: 17 });
      } else {
        map.setView([data.pop.lat, data.pop.lng], 15);
      }
      window.setTimeout(() => map.invalidateSize(), 120);
    }
  }, [data, showBackbone, showTjSplitters, showClientDrops]);

  // Render Daily Movement Track Overlay (separate from Fiber Map!)
  useEffect(() => {
    const trackLayer = trackLayerRef.current;
    if (!trackLayer) return;
    trackLayer.clearLayers();
    if (!showDailyTrack || visibleTracks.length === 0) return;

    // Group by staff so each person's movement path is drawn cleanly
    const byStaff = new Map<string, PopDailyTrackPoint[]>();
    visibleTracks.forEach((pt) => {
      const arr = byStaff.get(pt.staffId) || [];
      arr.push(pt);
      byStaff.set(pt.staffId, arr);
    });

    byStaff.forEach((pts) => {
      const sorted = [...pts].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
      if (sorted.length >= 2) {
        L.polyline(
          sorted.map((p) => [p.lat, p.lng] as L.LatLngExpression),
          {
            color: '#ec4899',
            weight: 3,
            dashArray: '8,6',
            opacity: 0.95,
          }
        )
          .bindPopup(
            `<div style="font-size:12px;">
              <strong>Daily Movement Track (${escapeHtml(selectedDate)})</strong><br/>
              Staff: ${escapeHtml(sorted[0].staffName)} (${escapeHtml(sorted[0].staffRole)})<br/>
              Stops: ${sorted.length} · Distance: ${escapeHtml(fmtDistance(calcPolylineMeters(sorted)))}
            </div>`
          )
          .addTo(trackLayer);
      }

      sorted.forEach((pt, idx) => {
        const icon = L.divIcon({
          className: '',
          html: `<div style="
            width:22px;height:22px;border-radius:999px;
            background:#ec4899;color:#ffffff;font-family:monospace;font-size:10px;font-weight:800;
            display:flex;align-items:center;justify-content:center;
            border:2px solid #fdf2f8;box-shadow:0 2px 8px rgba(236,72,153,0.75);
          ">${idx + 1}</div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        });
        L.marker([pt.lat, pt.lng], { icon })
          .bindPopup(
            `<div style="font-size:12px;line-height:1.45;">
              <div style="font-weight:700;color:#be185d;">Stop #${idx + 1} · ${escapeHtml(pt.stopLabel)}</div>
              <div style="color:#334155;">${escapeHtml(pt.staffName)} (${escapeHtml(pt.staffRole)})</div>
              <div style="font-family:monospace;font-size:11px;color:#475569;">${escapeHtml(pt.date)} · ${escapeHtml(pt.recordedAt.slice(11, 16))}</div>
              <div style="font-family:monospace;font-size:10px;color:#64748b;">${pt.lat.toFixed(6)}, ${pt.lng.toFixed(6)}</div>
            </div>`
          )
          .addTo(trackLayer);
      });
    });
  }, [showDailyTrack, visibleTracks, selectedDate]);

  // Render live drawing / pin preview
  useEffect(() => {
    const draftLayer = draftLayerRef.current;
    if (!draftLayer) return;
    draftLayer.clearLayers();

    if (mode === 'draw_route' && draftPoints.length > 0) {
      const st = ROUTE_STYLE[routeKind];
      if (draftPoints.length >= 2) {
        L.polyline(
          draftPoints.map((p) => [p.lat, p.lng] as L.LatLngExpression),
          { color: st.color, weight: 4, dashArray: '4,4', opacity: 0.95 }
        ).addTo(draftLayer);
      }
      draftPoints.forEach((p, idx) => {
        const icon = L.divIcon({
          className: '',
          html: `<div style="width:18px;height:18px;border-radius:999px;background:#fef08a;color:#020617;font-size:9px;font-weight:800;display:flex;align-items:center;justify-content:center;border:2px solid #020617;">${idx + 1}</div>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        });
        L.marker([p.lat, p.lng], { icon }).addTo(draftLayer);
      });
    }

    if ((mode === 'place_node' || mode === 'log_track') && draftPin) {
      const color = mode === 'log_track' ? '#ec4899' : NODE_STYLE[nodeKind].color;
      const label = mode === 'log_track' ? 'STOP' : NODE_STYLE[nodeKind].badge;
      const icon = L.divIcon({
        className: '',
        html: `<div style="padding:2px 6px;border-radius:999px;background:${color};color:#020617;font-family:monospace;font-size:9px;font-weight:900;border:2px solid #ffffff;box-shadow:0 0 12px ${color};">${escapeHtml(label)}</div>`,
        iconSize: [40, 22],
        iconAnchor: [20, 11],
      });
      L.marker([draftPin.lat, draftPin.lng], { icon }).addTo(draftLayer);
    }
  }, [mode, draftPoints, routeKind, draftPin, nodeKind]);

  function handleFitPop() {
    const map = mapRef.current;
    if (!map || !data) return;
    const pts: L.LatLngExpression[] = [];
    data.nodes.forEach((n) => pts.push([n.lat, n.lng]));
    data.routes.forEach((r) => r.points.forEach((p) => pts.push([p.lat, p.lng])));
    if (showDailyTrack) {
      visibleTracks.forEach((t) => pts.push([t.lat, t.lng]));
    }
    if (pts.length >= 2) {
      map.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 17 });
    } else {
      map.setView([data.pop.lat, data.pop.lng], 15);
    }
  }

  function handleUseBrowserGps() {
    if (!navigator.geolocation) {
      onNotify?.('Browser GPS is not available on this device.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pt = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setDraftPin(pt);
        mapRef.current?.setView([pt.lat, pt.lng], 17);
        onNotify?.(`Captured live GPS location: ${pt.lat}, ${pt.lng}`);
      },
      () => onNotify?.('Unable to fetch GPS location. Click directly on the map instead.')
    );
  }

  async function handleSaveRoute(e: React.FormEvent) {
    e.preventDefault();
    if (!data || draftPoints.length < 2) {
      onNotify?.('Click at least 2 points on the map to draw a fiber route.');
      return;
    }
    if (!routeLabel.trim()) {
      onNotify?.('Enter a fiber route label before saving.');
      return;
    }
    setSaving(true);
    try {
      const res = await pop360Api.addFiberRoute(token, data.pop.id, {
        kind: routeKind,
        label: routeLabel.trim(),
        coreCount: routeCore,
        points: draftPoints,
        notes: routeNotes.trim() || undefined,
      });
      onNotify?.(res.message);
      setDraftPoints([]);
      setRouteLabel('');
      setRouteNotes('');
      setMode('inspect');
      await loadFiberMap(selectedDate);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to save fiber route.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveNode(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !draftPin) {
      onNotify?.('Click on the map to choose where to place this node.');
      return;
    }
    if (!nodeLabel.trim()) {
      onNotify?.('Enter a label for the node.');
      return;
    }
    setSaving(true);
    try {
      const res = await pop360Api.addFiberNode(token, data.pop.id, {
        kind: nodeKind,
        label: nodeLabel.trim(),
        code: nodeCode.trim() || undefined,
        lat: draftPin.lat,
        lng: draftPin.lng,
        capacity: nodeCapacity.trim() || undefined,
        coreColor: nodeCoreColor.trim() || undefined,
        notes: nodeNotes.trim() || undefined,
      });
      onNotify?.(res.message);
      setDraftPin(null);
      setNodeLabel('');
      setNodeCode('');
      setNodeCapacity('');
      setNodeCoreColor('');
      setNodeNotes('');
      setMode('inspect');
      await loadFiberMap(selectedDate);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to place fiber node.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveDailyStop(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !draftPin) {
      onNotify?.('Click on the map (or press Use GPS) to pick your movement stop.');
      return;
    }
    if (!trackStopLabel.trim()) {
      onNotify?.('Enter a stop label (e.g. TJ-02 Splice Check).');
      return;
    }
    setSaving(true);
    try {
      const res = await pop360Api.recordDailyTrackPoint(token, data.pop.id, {
        date: selectedDate,
        lat: draftPin.lat,
        lng: draftPin.lng,
        stopLabel: trackStopLabel.trim(),
      });
      onNotify?.(res.message);
      setDraftPin(null);
      setTrackStopLabel('');
      setShowDailyTrack(true);
      setActiveListTab('track');
      setMode('inspect');
      await loadFiberMap(selectedDate);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to record movement stop.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteRoute(route: PopFiberRoute) {
    if (!data) return;
    setSaving(true);
    try {
      const res = await pop360Api.deleteFiberRoute(token, data.pop.id, route.id);
      onNotify?.(res.message);
      await loadFiberMap(selectedDate);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to delete route.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteNode(node: PopFiberNode) {
    if (!data) return;
    setSaving(true);
    try {
      const res = await pop360Api.deleteFiberNode(token, data.pop.id, node.id);
      onNotify?.(res.message);
      await loadFiberMap(selectedDate);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to delete node.');
    } finally {
      setSaving(false);
    }
  }

  const draftLength = calcPolylineMeters(draftPoints);

  return (
    <div className="space-y-4">
      {/* Top KPI Strip + Locked Blueprint Banner */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-amber-500/25 bg-[#0c1424] p-2.5">
          <div className="font-mono text-[10px] uppercase text-amber-300/80">Summit Backbone</div>
          <div className="mt-0.5 font-mono text-lg font-bold text-amber-300 tabular-nums">
            {data?.kpis.backboneCount ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-cyan-500/25 bg-[#0c1424] p-2.5">
          <div className="font-mono text-[10px] uppercase text-cyan-300/80">Total Fiber</div>
          <div className="mt-0.5 font-mono text-lg font-bold text-cyan-300 tabular-nums">
            {fmtDistance(data?.kpis.totalFiberMeters ?? 0)}
          </div>
        </div>
        <div className="rounded-xl border border-sky-500/25 bg-[#0c1424] p-2.5">
          <div className="font-mono text-[10px] uppercase text-sky-300/80">TJ Boxes</div>
          <div className="mt-0.5 font-mono text-lg font-bold text-sky-300 tabular-nums">
            {data?.kpis.tjBoxCount ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-500/25 bg-[#0c1424] p-2.5">
          <div className="font-mono text-[10px] uppercase text-emerald-300/80">Splitters</div>
          <div className="mt-0.5 font-mono text-lg font-bold text-emerald-300 tabular-nums">
            {data?.kpis.splitterCount ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-violet-500/25 bg-[#0c1424] p-2.5">
          <div className="font-mono text-[10px] uppercase text-violet-300/80">Client Drops</div>
          <div className="mt-0.5 font-mono text-lg font-bold text-violet-300 tabular-nums">
            {data?.kpis.clientDropCount ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-pink-500/30 bg-[#0c1424] p-2.5">
          <div className="font-mono text-[10px] uppercase text-pink-300/80">Daily Track</div>
          <div className="mt-0.5 font-mono text-lg font-bold text-pink-300 tabular-nums">
            {visibleTracks.length} stops
          </div>
          <div className="font-mono text-[9px] text-slate-400">
            {fmtDistance(visibleTrackDistance)}
          </div>
        </div>
      </div>

      {/* Fiber Blueprint Protection Notice */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-500/25 bg-cyan-500/5 px-3.5 py-2 text-[11px]">
        <div className="flex items-center gap-2 text-cyan-200">
          <Lock className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
          <span>
            <strong>Saved Fiber Blueprint Locked</strong> — Changing dates or recording a new daily
            movement route updates only the dashed pink track; your Summit → TJ → Splitter → Client
            fiber map stays permanently unchanged until manually edited.
          </span>
        </div>
        <span className="font-mono text-[10px] text-slate-400">
          Last Fiber Update: {fmtTimestamp(data?.lastFiberUpdatedAt)}
          {data?.lastFiberUpdatedBy ? ` · ${data.lastFiberUpdatedBy}` : ''}
        </span>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Toolbar: Tool Mode, Date Selector, Basemap, Layer Toggles */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-slate-800 bg-[#0c1424] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Action Modes */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setMode('inspect');
                setDraftPoints([]);
                setDraftPin(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                mode === 'inspect'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'border border-slate-700 bg-[#070d18] text-slate-300 hover:text-white'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Inspect</span>
            </button>
            {canEditFiber && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMode('draw_route');
                    setDraftPin(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    mode === 'draw_route'
                      ? 'bg-amber-400 text-slate-950'
                      : 'border border-slate-700 bg-[#070d18] text-slate-300 hover:text-white'
                  }`}
                >
                  <PenTool className="h-3.5 w-3.5" />
                  <span>Draw Fiber Route</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('place_node');
                    setDraftPoints([]);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    mode === 'place_node'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'border border-slate-700 bg-[#070d18] text-slate-300 hover:text-white'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Place TJ / Splitter / Node</span>
                </button>
              </>
            )}
            {canLogTrack && (
              <button
                type="button"
                onClick={() => {
                  setMode('log_track');
                  setDraftPoints([]);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  mode === 'log_track'
                    ? 'bg-pink-500 text-white'
                    : 'border border-slate-700 bg-[#070d18] text-slate-300 hover:text-white'
                }`}
              >
                <Footprints className="h-3.5 w-3.5" />
                <span>Log Daily Stop</span>
              </button>
            )}
          </div>

          {/* Basemap + Recenter + Refresh */}
          <div className="flex flex-wrap items-center gap-1.5">
            {([
              { id: 'dark', label: 'Dark NOC', icon: Moon },
              { id: 'osm', label: 'Street', icon: MapIcon },
              { id: 'satellite', label: 'Satellite', icon: Globe },
            ] as const).map((b) => {
              const Icon = b.icon;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBasemap(b.id)}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium ${
                    basemap === b.id
                      ? 'bg-slate-200 text-slate-950'
                      : 'border border-slate-700 bg-[#070d18] text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{b.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleFitPop}
              title="Fit full fiber map"
              className="rounded-md border border-slate-700 bg-[#070d18] p-1.5 text-slate-300 hover:text-white"
            >
              <Crosshair className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void loadFiberMap(selectedDate)}
              disabled={loading}
              title="Refresh map & tracks"
              className="rounded-md border border-slate-700 bg-[#070d18] p-1.5 text-slate-300 hover:text-white disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Layer Toggles + Daily Movement Date Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowBackbone((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${
                showBackbone
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                  : 'border-slate-700 bg-[#070d18] text-slate-500'
              }`}
            >
              {showBackbone ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              <span>Backbone &amp; Summit</span>
            </button>
            <button
              type="button"
              onClick={() => setShowTjSplitters((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${
                showTjSplitters
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-[#070d18] text-slate-500'
              }`}
            >
              {showTjSplitters ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              <span>TJ &amp; Splitters</span>
            </button>
            <button
              type="button"
              onClick={() => setShowClientDrops((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${
                showClientDrops
                  ? 'border-violet-500/50 bg-violet-500/15 text-violet-300'
                  : 'border-slate-700 bg-[#070d18] text-slate-500'
              }`}
            >
              {showClientDrops ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              <span>Client Drops</span>
            </button>
            <button
              type="button"
              onClick={() => setShowDailyTrack((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${
                showDailyTrack
                  ? 'border-pink-500/60 bg-pink-500/15 text-pink-300'
                  : 'border-slate-700 bg-[#070d18] text-slate-500'
              }`}
            >
              {showDailyTrack ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              <span>Daily Movement Track</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-pink-500/35 bg-[#070d18] px-2 py-1">
              <CalendarDays className="h-3.5 w-3.5 text-pink-400" />
              <span className="font-mono text-[10px] text-slate-400">Track Date:</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent font-mono text-[11px] font-semibold text-pink-300 outline-none"
              />
            </div>
            {(data?.availableDates || []).slice(0, 3).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDate(d)}
                className={`rounded-md px-2 py-1 font-mono text-[10px] font-semibold ${
                  selectedDate === d
                    ? 'bg-pink-500 text-white'
                    : 'border border-slate-700 bg-[#070d18] text-slate-400 hover:text-white'
                }`}
              >
                {d === todayStr ? 'Today' : d.slice(5)}
              </button>
            ))}
            {uniqueStaff.length > 1 && (
              <select
                value={staffFilter}
                onChange={(e) => setStaffFilter(e.target.value)}
                className="rounded-md border border-slate-700 bg-[#070d18] px-2 py-1 text-[11px] text-slate-200"
              >
                <option value="ALL">All Staff</option>
                {uniqueStaff.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Mode Form Drawer */}
      {mode === 'draw_route' && canEditFiber && (
        <form
          onSubmit={(e) => void handleSaveRoute(e)}
          className="rounded-xl border border-amber-500/40 bg-[#0e1526] p-3.5 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-amber-300">
              Click map points sequentially to draw fiber route ({draftPoints.length} pts ·{' '}
              {fmtDistance(draftLength)})
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={draftPoints.length === 0}
                onClick={() => setDraftPoints((p) => p.slice(0, -1))}
                className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:text-white disabled:opacity-40"
              >
                <Undo2 className="h-3 w-3" />
                Undo
              </button>
              <button
                type="button"
                disabled={draftPoints.length === 0}
                onClick={() => setDraftPoints([])}
                className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:text-white disabled:opacity-40"
              >
                <X className="h-3 w-3" />
                Clear
              </button>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-4">
            <select
              value={routeKind}
              onChange={(e) => setRouteKind(e.target.value as PopFiberRouteKind)}
              className="rounded-lg border border-slate-700 bg-[#070d18] px-2.5 py-1.5 text-xs text-white"
            >
              <option value="backbone_summit">Summit Primary Backbone</option>
              <option value="distribution">Distribution Trunk</option>
              <option value="tj_to_splitter">TJ → Splitter Feeder</option>
              <option value="client_drop">Client Drop Cable</option>
            </select>
            <select
              value={routeCore}
              onChange={(e) => setRouteCore(e.target.value as PopFiberRoute['coreCount'])}
              className="rounded-lg border border-slate-700 bg-[#070d18] px-2.5 py-1.5 text-xs text-white"
            >
              {CORE_COUNT_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={routeLabel}
              onChange={(e) => setRouteLabel(e.target.value)}
              placeholder="Route Label (e.g. TJ-01 → Splitter C)"
              className="rounded-lg border border-slate-700 bg-[#070d18] px-2.5 py-1.5 text-xs text-white sm:col-span-2"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={routeNotes}
              onChange={(e) => setRouteNotes(e.target.value)}
              placeholder="Notes (duct / pole / splice loss, optional)"
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#070d18] px-2.5 py-1.5 text-xs text-white"
            />
            <button
              type="submit"
              disabled={saving || draftPoints.length < 2}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving…' : 'Save Fiber Route'}</span>
            </button>
          </div>
        </form>
      )}

      {mode === 'place_node' && canEditFiber && (
        <form
          onSubmit={(e) => void handleSaveNode(e)}
          className="rounded-xl border border-emerald-500/40 bg-[#0e1526] p-3.5 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-emerald-300">
              Click anywhere on the map to place a Backbone / TJ / Splitter / Client Drop node
            </span>
            <span className="font-mono text-[11px] text-slate-300">
              {draftPin ? `${draftPin.lat.toFixed(6)}, ${draftPin.lng.toFixed(6)}` : 'No pin selected'}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-4">
            <select
              value={nodeKind}
              onChange={(e) => setNodeKind(e.target.value as PopFiberNodeKind)}
              className="rounded-lg border border-slate-700 bg-[#070d18] px-2.5 py-1.5 text-xs text-white"
            >
              <option value="backbone_summit">Summit Backbone</option>
              <option value="pop_core">Core POP</option>
              <option value="tj_box">TJ Box</option>
              <option value="splitter">Splitter (1:8 / 1:16 / 1:32)</option>
              <option value="client_drop">Client Drop (ONU)</option>
            </select>
            <input
              type="text"
              required
              value={nodeLabel}
              onChange={(e) => setNodeLabel(e.target.value)}
              placeholder="Label (e.g. TJ Box 03)"
              className="rounded-lg border border-slate-700 bg-[#070d18] px-2.5 py-1.5 text-xs text-white"
            />
            <input
              type="text"
              value={nodeCode}
              onChange={(e) => setNodeCode(e.target.value)}
              placeholder="Code (auto if blank)"
              className="rounded-lg border border-slate-700 bg-[#070d18] px-2.5 py-1.5 font-mono text-xs text-white"
            />
            <input
              type="text"
              value={nodeCapacity}
              onChange={(e) => setNodeCapacity(e.target.value)}
              placeholder="Capacity (e.g. 1:16 PLC)"
              className="rounded-lg border border-slate-700 bg-[#070d18] px-2.5 py-1.5 text-xs text-white"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={nodeCoreColor}
              onChange={(e) => setNodeCoreColor(e.target.value)}
              placeholder="Core color (optional)"
              className="w-44 rounded-lg border border-slate-700 bg-[#070d18] px-2.5 py-1.5 text-xs text-white"
            />
            <input
              type="text"
              value={nodeNotes}
              onChange={(e) => setNodeNotes(e.target.value)}
              placeholder="Notes (pole location / dBm, optional)"
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#070d18] px-2.5 py-1.5 text-xs text-white"
            />
            <button
              type="submit"
              disabled={saving || !draftPin}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-300 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving…' : 'Save Node'}</span>
            </button>
          </div>
        </form>
      )}

      {mode === 'log_track' && canLogTrack && (
        <form
          onSubmit={(e) => void handleSaveDailyStop(e)}
          className="rounded-xl border border-pink-500/40 bg-[#150f22] p-3.5 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-pink-300">
              Record Daily Movement Stop for {selectedDate} (Fiber map stays untouched)
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-slate-300">
                {draftPin ? `${draftPin.lat.toFixed(6)}, ${draftPin.lng.toFixed(6)}` : 'Click map or use GPS'}
              </span>
              <button
                type="button"
                onClick={handleUseBrowserGps}
                className="inline-flex items-center gap-1 rounded border border-pink-400/50 bg-pink-500/15 px-2 py-1 text-[11px] font-semibold text-pink-200 hover:bg-pink-500/25"
              >
                <Navigation className="h-3 w-3" />
                Use GPS
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              required
              value={trackStopLabel}
              onChange={(e) => setTrackStopLabel(e.target.value)}
              placeholder="Stop description (e.g. Splitter B1 Fiber Repair / Lead Visit)"
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#070d18] px-3 py-1.5 text-xs text-white"
            />
            <button
              type="submit"
              disabled={saving || !draftPin}
              className="inline-flex items-center gap-1.5 rounded-lg bg-pink-500 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-pink-400 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Logging…' : 'Save Daily Stop'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Leaflet GIS Map Container */}
      <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#070d18]">
        <div ref={mapContainerRef} className="h-[430px] w-full" />
        {/* Compact Legend Overlay */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap gap-1.5 rounded-lg border border-slate-700/90 bg-slate-950/90 px-2.5 py-1.5 text-[10px] font-mono text-slate-200 backdrop-blur">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-4 rounded-sm bg-amber-400" /> Summit Backbone
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-4 rounded-sm bg-cyan-400" /> POP / Trunk
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" /> TJ Box
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" /> Splitter
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-violet-400" /> Client Drop
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-pink-400" /> Daily Track ({selectedDate})
          </span>
        </div>
      </div>

      {/* Bottom Data Inspector: Fiber Routes / Nodes / Daily Movement Timeline */}
      <div className="rounded-xl border border-slate-800 bg-[#0c1424] overflow-hidden">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 bg-[#091120] px-3 py-2">
          <button
            type="button"
            onClick={() => setActiveListTab('routes')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ${
              activeListTab === 'routes' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Route className="h-3.5 w-3.5" />
            Fiber Routes ({data?.routes.length ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveListTab('nodes')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ${
              activeListTab === 'nodes' ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Cable className="h-3.5 w-3.5" />
            Backbone, TJ &amp; Splitters ({data?.nodes.length ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveListTab('track')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ${
              activeListTab === 'track' ? 'bg-pink-500 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Footprints className="h-3.5 w-3.5" />
            Daily Movement Log · {selectedDate} ({visibleTracks.length})
          </button>
        </div>

        <div className="max-h-60 overflow-y-auto divide-y divide-slate-800/70">
          {activeListTab === 'routes' &&
            ((data?.routes || []).length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">No fiber routes drawn yet.</div>
            ) : (
              (data?.routes || []).map((r) => {
                const st = ROUTE_STYLE[r.kind];
                return (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs hover:bg-slate-900/40"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: st.color }}
                        />
                        <span className="font-semibold text-white">{r.label}</span>
                        <span className="rounded border border-slate-700 bg-[#070d18] px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                          {r.coreCount}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {fmtDistance(r.lengthMeters)}
                        </span>
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">
                        {st.label} · {r.points.length} pts · Updated by {r.updatedBy} ({fmtTimestamp(r.updatedAt)})
                      </div>
                    </div>
                    {canEditFiber && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleDeleteRoute(r)}
                        title="Delete fiber route"
                        className="rounded border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/15 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            ))}

          {activeListTab === 'nodes' &&
            ((data?.nodes || []).length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">No nodes placed yet.</div>
            ) : (
              (data?.nodes || []).map((n) => {
                const st = NODE_STYLE[n.kind];
                return (
                  <div
                    key={n.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs hover:bg-slate-900/40"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-950"
                          style={{ backgroundColor: st.color }}
                        >
                          {st.badge}
                        </span>
                        <span className="font-semibold text-white">{n.label}</span>
                        <span className="font-mono text-[10px] text-slate-400">{n.code}</span>
                        {n.capacity && (
                          <span className="font-mono text-[10px] text-emerald-300">{n.capacity}</span>
                        )}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">
                        {n.lat.toFixed(5)}, {n.lng.toFixed(5)} · {n.updatedBy} ({fmtTimestamp(n.updatedAt)})
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => mapRef.current?.setView([n.lat, n.lng], 17)}
                        className="rounded border border-slate-700 px-2 py-1 font-mono text-[10px] text-cyan-300 hover:text-white"
                      >
                        Focus
                      </button>
                      {canEditFiber && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleDeleteNode(n)}
                          title="Delete node"
                          className="rounded border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/15 disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            ))}

          {activeListTab === 'track' &&
            (visibleTracks.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">
                No movement stops recorded on {selectedDate}. Use &quot;Log Daily Stop&quot; to record today&apos;s route without altering the fiber map.
              </div>
            ) : (
              visibleTracks.map((pt, idx) => (
                <div
                  key={pt.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs hover:bg-slate-900/40"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-pink-500 font-mono text-[10px] font-bold text-white">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{pt.stopLabel}</div>
                      <div className="font-mono text-[10px] text-slate-400">
                        {pt.staffName} ({pt.staffRole}) · {pt.recordedAt.slice(11, 16)} · {pt.lat.toFixed(5)}, {pt.lng.toFixed(5)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDailyTrack(true);
                      mapRef.current?.setView([pt.lat, pt.lng], 17);
                    }}
                    className="rounded border border-pink-500/40 px-2 py-1 font-mono text-[10px] text-pink-300 hover:text-white"
                  >
                    Pin
                  </button>
                </div>
              ))
            ))}
        </div>
      </div>
    </div>
  );
};
