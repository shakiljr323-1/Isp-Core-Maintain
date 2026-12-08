import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Clock,
  Globe,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Moon,
  Navigation,
  Route,
  Users,
} from 'lucide-react';
import { MarketingCheckIn, PopStation } from '../types';
import { DHAKA_DEFAULT_CENTER, haversineMeters, isValidLatLng } from '../utils/geo';

interface MarketingRouteMapProps {
  checkIns: MarketingCheckIn[];
  popStations: PopStation[];
  selectedDate: string;
  selectedExecId: string;
  selectedPopId: string;
}

type BaseLayerMode = 'dark' | 'osm' | 'satellite';

const TILE_LAYERS = {
  darkBase: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri World Dark Gray Canvas',
  },
  darkReference: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Labels &copy; Esri',
  },
  osm: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors (Dark NOC)',
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    labelsUrl:
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
  },
};

const EXEC_COLORS = ['#06b6d4', '#10b981', '#f59e0b', '#a855f7', '#ec4899', '#38bdf8'];

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const MarketingRouteMap: React.FC<MarketingRouteMapProps> = ({
  checkIns,
  popStations,
  selectedDate,
  selectedExecId,
  selectedPopId,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const [baseLayer, setBaseLayer] = useState<BaseLayerMode>('dark');
  const [focusedId, setFocusedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return checkIns
      .filter((c) => {
        if (selectedDate !== 'ALL' && c.checkInDate !== selectedDate) return false;
        if (selectedExecId !== 'ALL' && c.executiveId !== selectedExecId) return false;
        if (selectedPopId !== 'ALL' && c.popId !== selectedPopId) return false;
        return isValidLatLng(c.latitude, c.longitude);
      })
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [checkIns, selectedDate, selectedExecId, selectedPopId]);

  const executiveTrails = useMemo(() => {
    const groups = new Map<string, MarketingCheckIn[]>();
    for (const c of filtered) {
      const list = groups.get(c.executiveId) || [];
      list.push(c);
      groups.set(c.executiveId, list);
    }
    const result: Array<{
      executiveId: string;
      executiveName: string;
      color: string;
      stops: MarketingCheckIn[];
      totalKm: number;
      totalMinutes: number;
      totalLeads: number;
    }> = [];

    let colorIdx = 0;
    groups.forEach((stops, executiveId) => {
      const sorted = [...stops].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      let meters = 0;
      for (let i = 1; i < sorted.length; i++) {
        meters += haversineMeters(
          sorted[i - 1].latitude,
          sorted[i - 1].longitude,
          sorted[i].latitude,
          sorted[i].longitude
        );
      }
      result.push({
        executiveId,
        executiveName: sorted[0]?.executiveName || executiveId,
        color: EXEC_COLORS[colorIdx % EXEC_COLORS.length],
        stops: sorted,
        totalKm: Number((meters / 1000).toFixed(2)),
        totalMinutes: sorted.reduce((acc, s) => acc + (s.timeSpentMinutes || 0), 0),
        totalLeads: sorted.reduce((acc, s) => acc + (s.leadsCollectedHere || 0), 0),
      });
      colorIdx += 1;
    });
    return result;
  }, [filtered]);

  const totalDistanceKm = useMemo(
    () => Number(executiveTrails.reduce((acc, t) => acc + t.totalKm, 0).toFixed(2)),
    [executiveTrails]
  );
  const totalMinutes = useMemo(
    () => executiveTrails.reduce((acc, t) => acc + t.totalMinutes, 0),
    [executiveTrails]
  );

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [DHAKA_DEFAULT_CENTER.lat, DHAKA_DEFAULT_CENTER.lng],
      zoom: 12,
      maxZoom: 19,
      zoomControl: true,
    });
    tileLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const timer = window.setTimeout(() => map.invalidateSize(), 150);
    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch keyless Esri World Dark Gray Canvas, OSM Dark NOC CSS Filter, and Esri Satellite tiles
  useEffect(() => {
    const group = tileLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (baseLayer === 'dark') {
      L.tileLayer(TILE_LAYERS.darkBase.url, {
        attribution: TILE_LAYERS.darkBase.attribution,
        maxZoom: 19,
        maxNativeZoom: 16,
      }).addTo(group);
      L.tileLayer(TILE_LAYERS.darkReference.url, {
        attribution: TILE_LAYERS.darkReference.attribution,
        maxZoom: 19,
        maxNativeZoom: 16,
        opacity: 0.92,
      }).addTo(group);
    } else if (baseLayer === 'osm') {
      L.tileLayer(TILE_LAYERS.osm.url, {
        attribution: TILE_LAYERS.osm.attribution,
        maxZoom: 19,
        className: 'noc-osm-dark-tiles',
      }).addTo(group);
    } else {
      L.tileLayer(TILE_LAYERS.satellite.url, {
        attribution: TILE_LAYERS.satellite.attribution,
        maxZoom: 19,
      }).addTo(group);
      L.tileLayer(TILE_LAYERS.satellite.labelsUrl, { maxZoom: 19, opacity: 0.9 }).addTo(group);
    }
  }, [baseLayer]);

  const fitBoundsToStops = () => {
    const map = mapRef.current;
    if (!map) return;
    if (filtered.length === 0) {
      map.setView([DHAKA_DEFAULT_CENTER.lat, DHAKA_DEFAULT_CENTER.lng], 12);
      return;
    }
    const pts = filtered.map((c) => [c.latitude, c.longitude] as [number, number]);
    if (pts.length === 1) {
      map.setView(pts[0], 15);
    } else {
      map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 16 });
    }
  };

  // Render POP anchors + executive polylines + numbered stop pins
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    // Subtle POP Office markers for spatial context
    popStations
      .filter((p) => isValidLatLng(p.latitude, p.longitude))
      .forEach((pop) => {
        if (selectedPopId !== 'ALL' && pop.id !== selectedPopId) return;
        const popIcon = L.divIcon({
          className: 'mkt-pop-pin',
          html: `<div style="transform:translate(-50%,-50%);display:flex;align-items:center;gap:4px;background:#0f172a;border:1.5px solid #38bdf8;border-radius:6px;padding:2px 6px;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.7);">
            <span style="font-family:var(--font-mono);font-size:9px;font-weight:700;color:#7dd3fc;">POP · ${escapeHtml(pop.name.split(' ')[0])}</span>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        L.marker([pop.latitude!, pop.longitude!], { icon: popIcon, zIndexOffset: 100 })
          .bindTooltip(
            `<div style="font-family:var(--font-mono);font-size:10px;"><strong>${escapeHtml(pop.name)}</strong><br/>${escapeHtml(pop.zone || '')}</div>`,
            { direction: 'top', className: 'noc-leaflet-tooltip' }
          )
          .addTo(layer);
      });

    // Executive breadcrumb trails
    executiveTrails.forEach((trail) => {
      const coords = trail.stops.map((s) => [s.latitude, s.longitude] as [number, number]);
      if (coords.length >= 2) {
        // Outer glow line + dashed travel path
        L.polyline(coords, {
          color: trail.color,
          weight: 5,
          opacity: 0.25,
        }).addTo(layer);

        L.polyline(coords, {
          color: trail.color,
          weight: 2.8,
          opacity: 0.92,
          dashArray: '8, 6',
        })
          .bindTooltip(
            `<div style="font-family:var(--font-mono);font-size:10px;">
              <strong>${escapeHtml(trail.executiveName)}</strong><br/>
              ${trail.stops.length} spots · ${trail.totalKm.toFixed(2)} km covered · ${trail.totalMinutes} min field time
            </div>`,
            { sticky: true, className: 'noc-leaflet-tooltip' }
          )
          .addTo(layer);
      }

      trail.stops.forEach((stop, idx) => {
        const isFocused = focusedId === stop.id;
        const stopTime = new Date(stop.createdAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });

        const icon = L.divIcon({
          className: 'mkt-stop-pin',
          html: `<div style="transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div style="width:${isFocused ? 30 : 25}px;height:${isFocused ? 30 : 25}px;border-radius:9999px;background:#090d16;border:2.5px solid ${trail.color};color:#f8fafc;font-family:var(--font-mono);font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 0 ${isFocused ? 18 : 10}px ${trail.color}aa,0 3px 10px rgba(0,0,0,0.85);">
              ${idx + 1}
            </div>
            <div style="margin-top:2px;background:#090d16;border:1px solid ${trail.color};color:#e2e8f0;font-family:var(--font-mono);font-size:8.5px;font-weight:700;padding:1px 5px;border-radius:4px;white-space:nowrap;">
              ${escapeHtml(stopTime)} · ${stop.timeSpentMinutes}m
            </div>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const marker = L.marker([stop.latitude, stop.longitude], {
          icon,
          zIndexOffset: isFocused ? 500 : 260 + idx,
        }).addTo(layer);

        marker.bindTooltip(
          `<div style="font-family:var(--font-mono);font-size:10px;max-width:240px;">
            <strong>#${idx + 1} ${escapeHtml(stop.buildingOrMarket)}</strong><br/>
            ${escapeHtml(stop.areaName)} · ${escapeHtml(stop.popName)}<br/>
            Exec: ${escapeHtml(stop.executiveName)}<br/>
            Time: ${escapeHtml(stopTime)} · Dwell: ${stop.timeSpentMinutes} min · Leads: ${stop.leadsCollectedHere}
          </div>`,
          { direction: 'top', offset: [0, -12], className: 'noc-leaflet-tooltip' }
        );

        marker.on('click', () => {
          setFocusedId(stop.id);
        });
      });
    });

    fitBoundsToStops();
  }, [executiveTrails, popStations, selectedPopId, focusedId]);

  const handleFlyToStop = (stop: MarketingCheckIn) => {
    setFocusedId(stop.id);
    if (mapRef.current) {
      mapRef.current.flyTo([stop.latitude, stop.longitude], 16, { duration: 0.65 });
    }
  };

  return (
    <div className="noc-card overflow-hidden rounded-xl border border-slate-800 bg-[#0d1526]">
      {/* Map Header & Layer Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <Route className="h-4 w-4 text-cyan-400" />
            <h3 className="font-display text-sm font-bold text-slate-100">
              Field Marketing GPS Route &amp; Check-In Trail Map
            </h3>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
            <span className="font-mono tabular-nums text-cyan-300">
              {filtered.length} Check-In Spots
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-emerald-300">
              {totalDistanceKm.toFixed(2)} km Covered
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-amber-300">
              {Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m Field Dwell
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-800 bg-[#090d16] p-0.5">
            {(
              [
                { id: 'dark', label: 'Dark NOC', icon: Moon },
                { id: 'osm', label: 'Street', icon: MapIcon },
                { id: 'satellite', label: 'Satellite', icon: Globe },
              ] as const
            ).map((layer) => {
              const Icon = layer.icon;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => setBaseLayer(layer.id)}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    baseLayer === layer.id
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{layer.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={fitBoundsToStops}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/50 whitespace-nowrap"
          >
            <Maximize2 className="h-3 w-3 text-cyan-400" />
            <span>Fit Route</span>
          </button>
        </div>
      </div>

      {/* Executive Trail Summary Strip */}
      {executiveTrails.length > 0 && (
        <div className="flex flex-wrap items-center gap-4 border-b border-slate-800/80 bg-[#090f1d] px-5 py-2.5 text-xs">
          {executiveTrails.map((t) => (
            <div key={t.executiveId} className="flex items-center gap-2">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: t.color }}
              />
              <span className="font-semibold text-slate-200">{t.executiveName.split('(')[0].trim()}</span>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {t.stops.length} spots · {t.totalKm.toFixed(2)} km · {t.totalMinutes}m
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Split Map + Chronological Spot Activity Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="relative lg:col-span-8">
          <div ref={containerRef} className="h-[460px] w-full bg-[#070b14] z-0" />
        </div>

        <div className="flex max-h-[460px] flex-col border-t border-slate-800 bg-[#090f1d] lg:col-span-4 lg:border-l lg:border-t-0">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <span className="text-xs font-bold text-slate-200">Chronological Visit Timeline</span>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              {filtered.length} stops
            </span>
          </div>

          <div className="flex-1 divide-y divide-slate-800/70 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <Navigation className="mb-2.5 h-6 w-6 text-slate-500" />
                <p className="text-xs font-semibold text-slate-300">No GPS check-ins match these filters</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Switch Date to All Dates or log a new GPS spot check-in above.
                </p>
              </div>
            ) : (
              executiveTrails.flatMap((trail) =>
                trail.stops.map((stop, idx) => {
                  const active = focusedId === stop.id;
                  const timeStr = new Date(stop.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  return (
                    <button
                      key={stop.id}
                      type="button"
                      onClick={() => handleFlyToStop(stop)}
                      className={`block w-full px-4 py-3 text-left transition-colors hover:bg-slate-800/40 ${
                        active ? 'bg-cyan-950/35' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold text-slate-950"
                            style={{ backgroundColor: trail.color }}
                          >
                            {idx + 1}
                          </span>
                          <span className="truncate text-xs font-bold text-slate-100">
                            {stop.buildingOrMarket}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-cyan-300 tabular-nums">
                          {timeStr}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                        <span>{stop.executiveName.split('(')[0].trim()}</span>
                        <span aria-hidden="true">·</span>
                        <span>{stop.popName}</span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <Clock className="h-3 w-3" />
                          {stop.timeSpentMinutes} min
                        </span>
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <MapPin className="h-3 w-3" />
                          {stop.distanceFromPrevKm > 0 ? `+${stop.distanceFromPrevKm.toFixed(2)} km` : 'Start'}
                        </span>
                        <span className="inline-flex items-center gap-1 text-cyan-300">
                          <Users className="h-3 w-3" />
                          {stop.leadsCollectedHere} leads
                        </span>
                      </div>

                      {stop.notes && (
                        <p className="mt-1.5 line-clamp-2 text-[11px] text-slate-400">{stop.notes}</p>
                      )}
                    </button>
                  );
                })
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
