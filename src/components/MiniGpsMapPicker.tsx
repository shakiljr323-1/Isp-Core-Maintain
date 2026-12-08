import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Globe, Map as MapIcon, Moon } from 'lucide-react';
import { DHAKA_DEFAULT_CENTER, isValidLatLng } from '../utils/geo';

export interface MiniMapReferenceMarker {
  id: string;
  label: string;
  sublabel?: string;
  lat: number;
  lng: number;
  selected?: boolean;
  full?: boolean;
  kind?: 'splitter' | 'olt' | 'tj' | 'pole';
}

interface MiniGpsMapPickerProps {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
  pinLabel?: string;
  pinColor?: string;
  heightClass?: string;
  referenceMarkers?: MiniMapReferenceMarker[];
  onSelectReference?: (id: string) => void;
  connectToRefId?: string | null;
}

type MiniBasemapMode = 'dark' | 'osm' | 'satellite';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const FREE_TILES = {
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
  satelliteImagery: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri World Imagery',
  },
  satelliteLabels: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Labels &copy; Esri',
  },
};

function buildPinIcon(pinLabel: string, pinColor: string): L.DivIcon {
  return L.divIcon({
    className: 'noc-pin-icon',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <div style="background:${pinColor};color:#090d16;font-family:var(--font-mono);font-size:10px;font-weight:700;padding:2px 7px;border-radius:6px;white-space:nowrap;box-shadow:0 0 14px ${pinColor}99,0 4px 12px rgba(0,0,0,0.75);border:1.5px solid #ffffff;">${escapeHtml(pinLabel)}</div>
      <div style="width:15px;height:15px;border-radius:9999px;background:${pinColor};border:2.5px solid #ffffff;margin-top:2px;box-shadow:0 0 12px ${pinColor},0 2px 10px rgba(0,0,0,0.85);"></div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export const MiniGpsMapPicker: React.FC<MiniGpsMapPickerProps> = ({
  latitude,
  longitude,
  onChange,
  pinLabel = 'Location Pin',
  pinColor = '#06b6d4',
  heightClass = 'h-56',
  referenceMarkers = [],
  onSelectReference,
  connectToRefId = null,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileGroupRef = useRef<L.LayerGroup | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const refLayerRef = useRef<L.LayerGroup | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onSelectRef = useRef(onSelectReference);
  onSelectRef.current = onSelectReference;

  // Default to Dark NOC Mode (CartoDB Dark Matter, 100% free, zero API key)
  const [basemap, setBasemap] = useState<MiniBasemapMode>('dark');

  const safeLat = isValidLatLng(latitude, longitude) ? latitude : DHAKA_DEFAULT_CENTER.lat;
  const safeLng = isValidLatLng(latitude, longitude) ? longitude : DHAKA_DEFAULT_CENTER.lng;

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [safeLat, safeLng],
      zoom: 16,
      maxZoom: 19,
      zoomControl: true,
      attributionControl: true,
    });

    const tileGroup = L.layerGroup().addTo(map);
    L.tileLayer(FREE_TILES.darkBase.url, {
      maxZoom: 19,
      maxNativeZoom: 16,
      attribution: FREE_TILES.darkBase.attribution,
    }).addTo(tileGroup);
    L.tileLayer(FREE_TILES.darkReference.url, {
      maxZoom: 19,
      maxNativeZoom: 16,
      attribution: FREE_TILES.darkReference.attribution,
      opacity: 0.92,
    }).addTo(tileGroup);
    tileGroupRef.current = tileGroup;

    const refLayer = L.layerGroup().addTo(map);
    refLayerRef.current = refLayer;

    const marker = L.marker([safeLat, safeLng], {
      draggable: true,
      icon: buildPinIcon(pinLabel, pinColor),
      zIndexOffset: 500,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onChangeRef.current(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      const nextLat = Number(e.latlng.lat.toFixed(6));
      const nextLng = Number(e.latlng.lng.toFixed(6));
      marker.setLatLng([nextLat, nextLng]);
      onChangeRef.current(nextLat, nextLng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 140);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      tileGroupRef.current = null;
      refLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update pin label / color dynamically
  useEffect(() => {
    if (markerRef.current) {
      markerRef.current.setIcon(buildPinIcon(pinLabel, pinColor));
    }
  }, [pinLabel, pinColor]);

  // Switch between Keyless Esri World Dark Gray Canvas, OSM Dark NOC Filter, and Esri Satellite Hybrid
  useEffect(() => {
    const tileGroup = tileGroupRef.current;
    if (!tileGroup) return;
    tileGroup.clearLayers();

    if (basemap === 'dark') {
      L.tileLayer(FREE_TILES.darkBase.url, {
        maxZoom: 19,
        maxNativeZoom: 16,
        attribution: FREE_TILES.darkBase.attribution,
      }).addTo(tileGroup);
      L.tileLayer(FREE_TILES.darkReference.url, {
        maxZoom: 19,
        maxNativeZoom: 16,
        attribution: FREE_TILES.darkReference.attribution,
        opacity: 0.92,
      }).addTo(tileGroup);
    } else if (basemap === 'osm') {
      L.tileLayer(FREE_TILES.osm.url, {
        maxZoom: 19,
        attribution: FREE_TILES.osm.attribution,
        className: 'noc-osm-dark-tiles',
      }).addTo(tileGroup);
    } else {
      L.tileLayer(FREE_TILES.satelliteImagery.url, {
        maxZoom: 19,
        attribution: FREE_TILES.satelliteImagery.attribution,
      }).addTo(tileGroup);
      L.tileLayer(FREE_TILES.satelliteLabels.url, {
        maxZoom: 19,
        attribution: FREE_TILES.satelliteLabels.attribution,
        opacity: 0.92,
      }).addTo(tileGroup);
    }
  }, [basemap]);

  // Sync marker position & pan when inputs change externally (e.g. GPS button or typing)
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker || !isValidLatLng(latitude, longitude)) return;
    const current = marker.getLatLng();
    if (Math.abs(current.lat - latitude) > 0.000002 || Math.abs(current.lng - longitude) > 0.000002) {
      marker.setLatLng([latitude, longitude]);
      map.panTo([latitude, longitude], { animate: true, duration: 0.35 });
    }
  }, [latitude, longitude]);

  // Render reference markers (Splitters / OLTs / TJ Boxes / Poles) and glowing dashed drop line
  useEffect(() => {
    const layer = refLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    referenceMarkers.forEach((rm) => {
      if (!isValidLatLng(rm.lat, rm.lng)) return;
      const border = rm.selected
        ? '#10b981'
        : rm.full
          ? '#ef4444'
          : rm.kind === 'tj'
            ? '#818cf8'
            : rm.kind === 'pole'
              ? '#fbbf24'
              : rm.kind === 'olt'
                ? '#38bdf8'
                : '#22d3ee';
      const bg = rm.selected ? '#064e3b' : '#090f1d';
      const icon = L.divIcon({
        className: 'noc-ref-marker',
        html: `<div style="transform:translate(-50%,-50%);display:flex;align-items:center;gap:4px;background:${bg};border:1.5px solid ${border};color:#e2e8f0;padding:2px 6px;border-radius:6px;font-family:var(--font-mono);font-size:9px;font-weight:700;white-space:nowrap;box-shadow:0 0 10px ${border}66,0 3px 10px rgba(0,0,0,0.7);cursor:pointer;">
          <span style="width:6px;height:6px;border-radius:9999px;background:${border};box-shadow:0 0 6px ${border};display:inline-block;"></span>
          <span>${escapeHtml(rm.label)}</span>
        </div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const m = L.marker([rm.lat, rm.lng], { icon }).addTo(layer);
      if (rm.sublabel) {
        m.bindTooltip(escapeHtml(rm.sublabel), {
          direction: 'top',
          offset: [0, -10],
          className: 'noc-leaflet-tooltip',
        });
      }
      if (onSelectRef.current) {
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectRef.current?.(rm.id);
        });
      }

      if (connectToRefId && rm.id === connectToRefId && isValidLatLng(latitude, longitude)) {
        L.polyline(
          [
            [rm.lat, rm.lng],
            [latitude, longitude],
          ],
          {
            color: '#22d3ee',
            weight: 6,
            opacity: 0.2,
            interactive: false,
          }
        ).addTo(layer);
        L.polyline(
          [
            [rm.lat, rm.lng],
            [latitude, longitude],
          ],
          {
            color: '#22d3ee',
            weight: 2.4,
            dashArray: '6 5',
            opacity: 0.95,
          }
        ).addTo(layer);
      }
    });
  }, [referenceMarkers, connectToRefId, latitude, longitude]);

  return (
    <div className="relative overflow-hidden rounded-lg border border-slate-700 bg-[#070c17]">
      <div ref={containerRef} className={`${heightClass} w-full z-0`} />
      <div className="pointer-events-none absolute left-2.5 bottom-2.5 z-[400] rounded-md border border-slate-700/80 bg-[#090d16]/90 px-2 py-1 text-[10px] text-slate-300">
        Click map or drag pin to auto-fill GPS Lat/Long
      </div>
      {/* Floating Top-Right Free Tile Layer Switcher */}
      <div className="absolute right-2.5 top-2.5 z-[400] flex items-center gap-0.5 rounded-lg border border-slate-700/90 bg-[#090d16]/95 p-0.5 shadow-lg">
        <button
          type="button"
          onClick={() => setBasemap('dark')}
          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold transition-colors whitespace-nowrap ${
            basemap === 'dark' ? 'bg-cyan-600 text-white' : 'text-slate-300 hover:text-white'
          }`}
        >
          <Moon className="h-3 w-3" />
          <span>Dark NOC</span>
        </button>
        <button
          type="button"
          onClick={() => setBasemap('osm')}
          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold transition-colors whitespace-nowrap ${
            basemap === 'osm' ? 'bg-cyan-600 text-white' : 'text-slate-300 hover:text-white'
          }`}
        >
          <MapIcon className="h-3 w-3" />
          <span>Street</span>
        </button>
        <button
          type="button"
          onClick={() => setBasemap('satellite')}
          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold transition-colors whitespace-nowrap ${
            basemap === 'satellite' ? 'bg-cyan-600 text-white' : 'text-slate-300 hover:text-white'
          }`}
        >
          <Globe className="h-3 w-3" />
          <span>Satellite</span>
        </button>
      </div>
    </div>
  );
};
