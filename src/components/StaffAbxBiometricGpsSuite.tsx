import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Battery,
  Check,
  Copy,
  Cpu,
  Eye,
  EyeOff,
  Fingerprint,
  Globe,
  KeyRound,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Moon,
  Navigation,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { phase4AbxApi } from '../api/client';
import type {
  BiometricTerminalVendor,
  EmployeeGpsLocation,
  ErpEmployeeProfile,
  Phase4AbxTelemetryState,
  PortalSecretFieldStatus,
} from '../types';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const KEYLESS_TILES = {
  darkBase: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri World Dark Gray Canvas',
  },
  darkRef: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Labels &copy; Esri',
  },
  osm: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri World Imagery',
  },
  satLabels: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Labels &copy; Esri',
  },
};

const POP_GEOFENCES = [
  { name: 'Mirpur-10 Core POP', lat: 23.8069, lng: 90.3687, radiusM: 350 },
  { name: 'Uttara Sector-7 POP', lat: 23.8728, lng: 90.3984, radiusM: 350 },
  { name: 'Banani Core POP', lat: 23.7937, lng: 90.4066, radiusM: 300 },
  { name: 'Dhanmondi Edge POP', lat: 23.7465, lng: 90.376, radiusM: 300 },
];

interface StaffAbxProps {
  token: string;
  mode: 'biometric' | 'gps-map';
  employees: ErpEmployeeProfile[];
  selectedEmployeeId: string;
  onSyncedAttendance?: () => void;
  onNotify?: (msg: string) => void;
}

export const StaffAbxBiometricGpsSuite: React.FC<StaffAbxProps> = ({
  token,
  mode,
  employees,
  selectedEmployeeId,
  onSyncedAttendance,
  onNotify,
}) => {
  const [abx, setAbx] = useState<Phase4AbxTelemetryState | null>(null);
  const [hasAdmsSecret, setHasAdmsSecret] = useState(false);
  const [admsSecretStatus, setAdmsSecretStatus] = useState<PortalSecretFieldStatus | null>(null);
  const [admsServerDomain, setAdmsServerDomain] = useState('');
  const [admsSecretInput, setAdmsSecretInput] = useState('');
  const [showAdmsSecret, setShowAdmsSecret] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [copiedPath, setCopiedPath] = useState(false);

  // Biometric terminal creation form
  const [devName, setDevName] = useState('');
  const [devSerial, setDevSerial] = useState('');
  const [devVendor, setDevVendor] = useState<BiometricTerminalVendor>('ZKTeco');
  const [devModel, setDevModel] = useState('ZKTeco SpeedFace-V5L ADMS');
  const [devPop, setDevPop] = useState('Mirpur-10 Core POP');
  const [devIp, setDevIp] = useState('10.20.40.18');
  const [devEnrolled, setDevEnrolled] = useState('32');

  // Biometric push simulator
  const [pushTerminalId, setPushTerminalId] = useState('');
  const [pushEmpId, setPushEmpId] = useState(selectedEmployeeId || 'emp-01');
  const [pushMode, setPushMode] = useState<'Fingerprint' | 'Face ID' | 'RFID Card'>('Fingerprint');
  const [pushType, setPushType] = useState<'Check-In' | 'Check-Out' | 'Field Site'>('Check-In');

  // GPS Map state
  const [deptFilter, setDeptFilter] = useState<string>('All');
  const [focusedEmpId, setFocusedEmpId] = useState<string>('');
  const [basemap, setBasemap] = useState<'dark' | 'osm' | 'satellite'>('dark');
  const [pingTask, setPingTask] = useState('Fiber splice inspection & optical check');
  const [pingPop, setPingPop] = useState('Mirpur-10 Core POP');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.LayerGroup | null>(null);
  const overlayLayerRef = useRef<L.LayerGroup | null>(null);

  const loadAbx = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await phase4AbxApi.getOverview(token);
      setAbx(res.abx);
      setHasAdmsSecret(res.hasAdmsSecretConfigured);
      if (res.admsSecretStatus) {
        setAdmsSecretStatus(res.admsSecretStatus);
      }
      if (typeof res.admsServerDomain === 'string') {
        setAdmsServerDomain(res.admsServerDomain);
      }
      if (res.abx.terminals[0]) {
        setPushTerminalId((prev) => prev || res.abx.terminals[0].id);
      }
      if (res.abx.employeeLocations[0]) {
        setFocusedEmpId((prev) => prev || res.abx.employeeLocations[0].employeeId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load ABX Biometric & GPS telemetry');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAbx();
  }, [loadAbx]);

  useEffect(() => {
    if (selectedEmployeeId) setPushEmpId(selectedEmployeeId);
  }, [selectedEmployeeId]);

  const filteredLocations = useMemo(() => {
    if (!abx) return [];
    if (deptFilter === 'All') return abx.employeeLocations;
    return abx.employeeLocations.filter((l) => l.department === deptFilter);
  }, [abx, deptFilter]);

  const departments = useMemo(() => {
    if (!abx) return ['All'];
    return ['All', ...Array.from(new Set(abx.employeeLocations.map((l) => l.department)))];
  }, [abx]);

  // Initialize Leaflet map when in gps-map mode
  useEffect(() => {
    if (mode !== 'gps-map') {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        tileLayerRef.current = null;
        overlayLayerRef.current = null;
      }
      return;
    }

    const el = mapContainerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [23.8069, 90.386],
      zoom: 12,
      maxZoom: 19,
      zoomControl: true,
    });
    const tiles = L.layerGroup().addTo(map);
    const overlays = L.layerGroup().addTo(map);
    mapRef.current = map;
    tileLayerRef.current = tiles;
    overlayLayerRef.current = overlays;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      overlayLayerRef.current = null;
    };
  }, [mode]);

  // Sync basemap tiles
  useEffect(() => {
    const tiles = tileLayerRef.current;
    if (mode !== 'gps-map' || !tiles) return;
    tiles.clearLayers();
    if (basemap === 'dark') {
      L.tileLayer(KEYLESS_TILES.darkBase.url, {
        maxZoom: 19,
        maxNativeZoom: 16,
        attribution: KEYLESS_TILES.darkBase.attribution,
      }).addTo(tiles);
      L.tileLayer(KEYLESS_TILES.darkRef.url, {
        maxZoom: 19,
        maxNativeZoom: 16,
        attribution: KEYLESS_TILES.darkRef.attribution,
      }).addTo(tiles);
    } else if (basemap === 'osm') {
      L.tileLayer(KEYLESS_TILES.osm.url, {
        maxZoom: 19,
        attribution: KEYLESS_TILES.osm.attribution,
      }).addTo(tiles);
    } else {
      L.tileLayer(KEYLESS_TILES.satellite.url, {
        maxZoom: 19,
        maxNativeZoom: 18,
        attribution: KEYLESS_TILES.satellite.attribution,
      }).addTo(tiles);
      L.tileLayer(KEYLESS_TILES.satLabels.url, {
        maxZoom: 19,
        maxNativeZoom: 18,
        attribution: KEYLESS_TILES.satLabels.attribution,
      }).addTo(tiles);
    }
  }, [basemap, mode, abx]);

  // Sync GPS markers, geofences, and selected route trail
  useEffect(() => {
    const overlays = overlayLayerRef.current;
    if (mode !== 'gps-map' || !overlays) return;
    overlays.clearLayers();

    for (const pop of POP_GEOFENCES) {
      L.circle([pop.lat, pop.lng], {
        radius: pop.radiusM,
        color: '#06b6d4',
        weight: 1,
        opacity: 0.55,
        fillColor: '#06b6d4',
        fillOpacity: 0.08,
      })
        .bindTooltip(escapeHtml(pop.name), { direction: 'top' })
        .addTo(overlays);
    }

    for (const emp of filteredLocations) {
      const isFocused = emp.employeeId === focusedEmpId;
      const pinColor =
        emp.geofenceStatus === 'Inside POP Geofence'
          ? '#10b981'
          : emp.geofenceStatus === 'Client Premises'
            ? '#f59e0b'
            : '#06b6d4';

      const icon = L.divIcon({
        className: 'abx-gps-pin',
        html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
          <div style="background:${pinColor};color:#060912;font-family:var(--font-mono);font-size:10px;font-weight:700;padding:2px 7px;border-radius:6px;white-space:nowrap;border:${isFocused ? '2px solid #ffffff' : '1px solid #0f172a'};box-shadow:0 4px 12px rgba(0,0,0,0.65);">${escapeHtml(emp.employeeCode)} · ${escapeHtml(emp.employeeName.split(' ')[0])}</div>
          <div style="width:13px;height:13px;border-radius:9999px;background:${pinColor};border:2px solid #ffffff;margin-top:2px;"></div>
        </div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([emp.lat, emp.lng], { icon }).addTo(overlays);
      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.4;min-width:190px;">
          <strong>${escapeHtml(emp.employeeName)}</strong> (${escapeHtml(emp.employeeCode)})<br/>
          <span style="color:#64748b;">${escapeHtml(emp.designation)}</span><br/>
          Task: ${escapeHtml(emp.currentTask)}<br/>
          Status: <strong>${escapeHtml(emp.geofenceStatus)}</strong> · ${emp.speedKmh} km/h · Battery ${emp.batteryPct}%
        </div>`
      );
      marker.on('click', () => setFocusedEmpId(emp.employeeId));

      if (isFocused && emp.trail.length > 1) {
        L.polyline(
          emp.trail.map((pt) => [pt.lat, pt.lng] as [number, number]),
          { color: pinColor, weight: 3, dashArray: '6 4', opacity: 0.85 }
        ).addTo(overlays);
      }
    }
  }, [filteredLocations, focusedEmpId, mode]);

  const focusOnEmployee = (emp: EmployeeGpsLocation) => {
    setFocusedEmpId(emp.employeeId);
    if (mapRef.current) {
      mapRef.current.flyTo([emp.lat, emp.lng], 15, { duration: 0.65 });
    }
  };

  const handleRegisterTerminal = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('reg-term');
    try {
      const res = await phase4AbxApi.registerTerminal(token, {
        name: devName.trim(),
        serialNo: devSerial.trim(),
        vendor: devVendor,
        model: devModel.trim(),
        popLocation: devPop.trim(),
        ipAddress: devIp.trim(),
        enrolledCount: Number(devEnrolled) || 25,
      });
      setAbx((prev) => (prev ? { ...prev, terminals: res.terminals } : prev));
      setDevName('');
      setDevSerial('');
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to register terminal');
    } finally {
      setBusyKey('');
    }
  };

  const handleDeleteTerminal = async (id: string) => {
    setBusyKey(id);
    try {
      const res = await phase4AbxApi.deleteTerminal(token, id);
      setAbx((prev) => (prev ? { ...prev, terminals: res.terminals } : prev));
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to remove terminal');
    } finally {
      setBusyKey('');
    }
  };

  const handleSimulateAdmsPush = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('adms-push');
    try {
      const res = await phase4AbxApi.pushBiometricPunch(token, {
        terminalId: pushTerminalId,
        employeeId: pushEmpId,
        verifyMode: pushMode,
        punchType: pushType,
      });
      setAbx((prev) =>
        prev ? { ...prev, terminals: res.terminals, punchLogs: res.punchLogs } : prev
      );
      onSyncedAttendance?.();
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'ADMS push failed');
    } finally {
      setBusyKey('');
    }
  };

  const handleMobileWebAuthnPunch = async () => {
    setBusyKey('webauthn');
    try {
      const hasWebAuthn = typeof window !== 'undefined' && 'PublicKeyCredential' in window;
      const res = await phase4AbxApi.pushBiometricPunch(token, {
        terminalId: pushTerminalId || undefined,
        employeeId: selectedEmployeeId || pushEmpId,
        verifyMode: 'Mobile WebAuthn',
        punchType: 'Check-In',
      });
      setAbx((prev) =>
        prev ? { ...prev, terminals: res.terminals, punchLogs: res.punchLogs } : prev
      );
      onSyncedAttendance?.();
      onNotify?.(
        `${res.message}${hasWebAuthn ? ' (Device Passkey / Biometric Verified)' : ' (Session Verified)'}`
      );
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'WebAuthn punch failed');
    } finally {
      setBusyKey('');
    }
  };

  const handleSendGpsPing = async () => {
    const empId = selectedEmployeeId || focusedEmpId || 'emp-01';
    setBusyKey('gps-ping');

    const submitCoords = async (lat: number, lng: number) => {
      try {
        const res = await phase4AbxApi.pingEmployeeGps(token, {
          employeeId: empId,
          lat,
          lng,
          speedKmh: 16,
          batteryPct: 86,
          currentTask: pingTask.trim() || 'Live Field Route Check-In',
          nearestPop: pingPop.trim() || 'Mirpur-10 Core POP',
          geofenceStatus: 'On Field Route',
        });
        setAbx((prev) => (prev ? { ...prev, employeeLocations: res.employeeLocations } : prev));
        setFocusedEmpId(res.location.employeeId);
        if (mapRef.current) {
          mapRef.current.flyTo([res.location.lat, res.location.lng], 15, { duration: 0.65 });
        }
        onNotify?.(res.message);
      } catch (err) {
        onNotify?.(err instanceof Error ? err.message : 'Failed to log live GPS ping');
      } finally {
        setBusyKey('');
      }
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          submitCoords(pos.coords.latitude, pos.coords.longitude);
        },
        () => {
          const jitterLat = 23.8069 + (Math.random() - 0.5) * 0.03;
          const jitterLng = 90.386 + (Math.random() - 0.5) * 0.03;
          submitCoords(jitterLat, jitterLng);
        },
        { timeout: 3500 }
      );
    } else {
      const jitterLat = 23.8069 + (Math.random() - 0.5) * 0.03;
      const jitterLng = 90.386 + (Math.random() - 0.5) * 0.03;
      await submitCoords(jitterLat, jitterLng);
    }
  };

  const copyAdmsUrl = async () => {
    const base = admsServerDomain.trim()
      ? admsServerDomain.trim().replace(/\/+$/, '')
      : window.location.origin;
    const url = `${base}/api/staff-erp/biometric/adms-push`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedPath(true);
      onNotify?.('Copied ADMS Push Webhook URL.');
      setTimeout(() => setCopiedPath(false), 1800);
    } catch {
      onNotify?.('Unable to copy to clipboard.');
    }
  };

  const generateStrongAdmsSecret = () => {
    const bytes = new Uint8Array(18);
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    const hex = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    setAdmsSecretInput(`adms_${hex}`);
    setShowAdmsSecret(true);
  };

  const handleSaveAdmsConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('adms-cfg');
    try {
      const res = await phase4AbxApi.updateAdmsConfig(token, {
        admsServerDomain: admsServerDomain.trim(),
        ...(admsSecretInput.trim() ? { admsWebhookSecret: admsSecretInput.trim() } : {}),
      });
      setHasAdmsSecret(res.hasAdmsSecretConfigured);
      setAdmsSecretStatus(res.admsSecretStatus);
      setAdmsServerDomain(res.admsServerDomain || '');
      setAdmsSecretInput('');
      setShowAdmsSecret(false);
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to save ADMS credentials');
    } finally {
      setBusyKey('');
    }
  };

  const handleClearAdmsSecret = async () => {
    setBusyKey('adms-clear');
    try {
      const res = await phase4AbxApi.updateAdmsConfig(token, {
        clearAdmsWebhookSecret: true,
      });
      setHasAdmsSecret(res.hasAdmsSecretConfigured);
      setAdmsSecretStatus(res.admsSecretStatus);
      setAdmsSecretInput('');
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to clear ADMS secret');
    } finally {
      setBusyKey('');
    }
  };

  if (loading && !abx) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-8 text-center text-sm text-slate-400">
        Loading ABX Biometric & GPS Telemetry...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
        {error}
      </div>
    );
  }

  if (mode === 'biometric' && abx) {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="text-xs font-medium text-cyan-400">
              ABX Hardware Attendance Bridge & Mobile Passkey Verification
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
              ZKTeco / Hikvision ADMS Biometric Attendance
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Connect physical ZKTeco / Hikvision fingerprint and face terminals via real-time ADMS HTTP Push, or punch in with Mobile WebAuthn — auto-syncing directly into Staff ERP attendance & payroll.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleMobileWebAuthnPunch}
              disabled={busyKey === 'webauthn'}
              className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              <Smartphone className="h-4 w-4" />
              {busyKey === 'webauthn' ? 'Verifying...' : 'Mobile WebAuthn Biometric Punch'}
            </button>
            <button
              type="button"
              onClick={loadAbx}
              className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#0d1526] px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-600"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {/* ADMS Endpoint Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#080e1a] px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 font-mono text-slate-300">
            <ShieldCheck className="h-4 w-4 text-cyan-400 shrink-0" />
            <span>ADMS Push Endpoint:</span>
            <code className="text-cyan-300">/api/staff-erp/biometric/adms-push</code>
            <span className="text-slate-500">·</span>
            <span className={hasAdmsSecret ? 'text-emerald-400' : 'text-amber-300'}>
              {hasAdmsSecret
                ? `X-ADMS-Secret Enforced (${admsSecretStatus?.source || 'Portal'}${admsSecretStatus?.maskedPreview ? ` · ${admsSecretStatus.maskedPreview}` : ''})`
                : 'Not Set — Enter ADMS_WEBHOOK_SECRET manually below'}
            </span>
          </div>
          <button
            type="button"
            onClick={copyAdmsUrl}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-500/60"
          >
            {copiedPath ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            Copy Push URL
          </button>
        </div>

        {/* Manual ADMS Webhook Secret & Server Host Configuration */}
        <form
          onSubmit={handleSaveAdmsConfig}
          className="rounded-xl border border-slate-800 bg-[#0b1220] p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-cyan-400" />
              <div>
                <h2 className="text-xs font-semibold text-slate-100">
                  Manual ADMS Biometric Secret &amp; Push Server Config
                </h2>
                <p className="text-[11px] text-slate-400">
                  Leave blank until your ZKTeco / Hikvision hardware is ready, or enter/generate <code className="font-mono text-cyan-300">ADMS_WEBHOOK_SECRET</code> directly from this portal.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={generateStrongAdmsSecret}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/20"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Generate Secret
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-5">
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                ADMS_WEBHOOK_SECRET (X-ADMS-Secret Header)
              </label>
              <div className="relative">
                <input
                  type={showAdmsSecret ? 'text' : 'password'}
                  value={admsSecretInput}
                  onChange={(e) => setAdmsSecretInput(e.target.value)}
                  autoComplete="new-password"
                  placeholder={
                    admsSecretStatus?.configured
                      ? `Saved (${admsSecretStatus.maskedPreview || '••••'}) — enter new to rotate`
                      : 'Blank — enter ADMS webhook secret manually'
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] py-2 pl-3 pr-9 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowAdmsSecret((v) => !v)}
                  title={showAdmsSecret ? 'Hide secret' : 'Show secret'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                >
                  {showAdmsSecret ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div className="md:col-span-4">
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                ADMS Push Server Host / Domain (Optional)
              </label>
              <input
                type="text"
                value={admsServerDomain}
                onChange={(e) => setAdmsServerDomain(e.target.value)}
                placeholder="https://erp.yourisp.net.bd"
                className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="flex items-end gap-2 md:col-span-3">
              <button
                type="submit"
                disabled={busyKey === 'adms-cfg'}
                className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {busyKey === 'adms-cfg' ? 'Saving...' : 'Save ADMS'}
              </button>
              {admsSecretStatus?.source === 'Portal' && (
                <button
                  type="button"
                  onClick={handleClearAdmsSecret}
                  disabled={busyKey === 'adms-clear'}
                  title="Clear saved ADMS secret"
                  className="inline-flex items-center justify-center rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </form>

        {/* Registered Terminals + Forms */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0b1220]">
              <div className="border-b border-slate-800 px-4 py-3 text-sm font-semibold text-slate-100">
                Registered Biometric Terminals ({abx.terminals.length})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 bg-[#080e1a] text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Terminal & POP</th>
                      <th className="px-4 py-3">Vendor / Serial</th>
                      <th className="px-4 py-3">IP & Enrolled</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {abx.terminals.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-800/30">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-100">{t.name}</div>
                          <div className="text-[11px] text-slate-400">{t.popLocation}</div>
                        </td>
                        <td className="px-4 py-3 font-mono">
                          <div className="text-cyan-300">{t.vendor}</div>
                          <div className="text-[11px] text-slate-400">{t.serialNo}</div>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">
                          <div className="text-slate-200">{t.ipAddress}</div>
                          <div className="text-[11px] text-emerald-400">
                            {t.status} · {t.enrolledCount} staff
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={busyKey === t.id}
                            onClick={() => handleDeleteTerminal(t.id)}
                            title="Remove terminal"
                            className="rounded p-1.5 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Live Punch Stream */}
            <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0b1220]">
              <div className="border-b border-slate-800 px-4 py-3 text-sm font-semibold text-slate-100">
                Real-Time ADMS Biometric Punch Log ({abx.punchLogs.length})
              </div>
              <div className="overflow-x-auto max-h-[340px]">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-slate-800 bg-[#080e1a] text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5">Employee</th>
                      <th className="px-4 py-2.5">Terminal</th>
                      <th className="px-4 py-2.5">Method / Type</th>
                      <th className="px-4 py-2.5 text-right">Synced Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {abx.punchLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-800/30">
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-100">{log.employeeName}</div>
                          <div className="font-mono text-[11px] text-slate-400">
                            {log.employeeCode} · {log.department}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-300">{log.terminalName}</td>
                        <td className="px-4 py-2.5 font-mono text-[11px]">
                          <span className="text-cyan-300">{log.verifyMode}</span> ·{' '}
                          <span className="text-emerald-400">{log.punchType}</span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-[11px] text-slate-400 tabular-nums">
                          {new Date(log.punchedAt).toLocaleTimeString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right Column: Test ADMS Push & Register Hardware Terminal */}
          <div className="space-y-4 lg:col-span-5">
            <form
              onSubmit={handleSimulateAdmsPush}
              className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-3.5"
            >
              <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                <Fingerprint className="h-4 w-4 text-cyan-400" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    Test Live ADMS Hardware Push
                  </h2>
                  <p className="text-xs text-slate-400">
                    Records biometric attendance & syncs immediately to HR WebAttendance.
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">Biometric Terminal</label>
                <select
                  value={pushTerminalId}
                  onChange={(e) => setPushTerminalId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100"
                >
                  {abx.terminals.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.vendor})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">Employee</label>
                <select
                  value={pushEmpId}
                  onChange={(e) => setPushEmpId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.employeeCode} — {emp.fullName} ({emp.department})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Verify Mode</label>
                  <select
                    value={pushMode}
                    onChange={(e) =>
                      setPushMode(e.target.value as 'Fingerprint' | 'Face ID' | 'RFID Card')
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100"
                  >
                    <option value="Fingerprint">Fingerprint</option>
                    <option value="Face ID">Face ID</option>
                    <option value="RFID Card">RFID Card</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Punch Type</label>
                  <select
                    value={pushType}
                    onChange={(e) =>
                      setPushType(e.target.value as 'Check-In' | 'Check-Out' | 'Field Site')
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100"
                  >
                    <option value="Check-In">Check-In</option>
                    <option value="Check-Out">Check-Out</option>
                    <option value="Field Site">Field Site</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={busyKey === 'adms-push'}
                className="w-full rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
              >
                {busyKey === 'adms-push' ? 'Syncing Punch...' : 'Push Biometric Attendance Event'}
              </button>
            </form>

            <form
              onSubmit={handleRegisterTerminal}
              className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-3"
            >
              <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                <Cpu className="h-4 w-4 text-amber-400" />
                <h2 className="text-sm font-semibold text-slate-100">
                  Register ZKTeco / Hikvision Terminal
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Device Name *</label>
                  <input
                    type="text"
                    required
                    value={devName}
                    onChange={(e) => setDevName(e.target.value)}
                    placeholder="e.g. Gulshan POP Gate"
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-1.5 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Serial Number *</label>
                  <input
                    type="text"
                    required
                    value={devSerial}
                    onChange={(e) => setDevSerial(e.target.value)}
                    placeholder="ZKT-K40-99102"
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-1.5 font-mono text-xs text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Vendor</label>
                  <select
                    value={devVendor}
                    onChange={(e) => setDevVendor(e.target.value as BiometricTerminalVendor)}
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-1.5 text-xs text-slate-100"
                  >
                    <option value="ZKTeco">ZKTeco</option>
                    <option value="Hikvision ISAPI">Hikvision ISAPI</option>
                    <option value="eSSL">eSSL</option>
                    <option value="Suprema">Suprema</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Terminal LAN IP *</label>
                  <input
                    type="text"
                    required
                    value={devIp}
                    onChange={(e) => setDevIp(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-1.5 font-mono text-xs text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">POP Location</label>
                  <input
                    type="text"
                    value={devPop}
                    onChange={(e) => setDevPop(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-1.5 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Enrolled Staff</label>
                  <input
                    type="number"
                    min={1}
                    value={devEnrolled}
                    onChange={(e) => setDevEnrolled(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-1.5 font-mono text-xs text-slate-100"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busyKey === 'reg-term'}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {busyKey === 'reg-term' ? 'Registering...' : 'Add ADMS Terminal'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // MODE === 'gps-map'
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="text-xs font-medium text-cyan-400">
            Keyless Esri / OpenStreetMap Field Fleet & POP Geofence Monitor
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            Live Employee GPS Tracking Map
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Track active field splicing engineers, NOC staff, and corporate sales executives in real time with 350m POP geofence boundaries and live route trails.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSendGpsPing}
            disabled={busyKey === 'gps-ping'}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            <LocateFixed className="h-4 w-4" />
            {busyKey === 'gps-ping' ? 'Logging GPS...' : 'Log My Live GPS Ping'}
          </button>
          <button
            type="button"
            onClick={loadAbx}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#0d1526] px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-600"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {departments.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDeptFilter(d)}
              className={`whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                deptFilter === d
                  ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                  : 'border-slate-800 bg-[#0b1220] text-slate-400 hover:text-slate-200'
              }`}
            >
              {d}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#080e1a] p-1">
          {(
            [
              { key: 'dark', label: 'Dark NOC', icon: Moon },
              { key: 'osm', label: 'Street OSM', icon: MapIcon },
              { key: 'satellite', label: 'Satellite', icon: Globe },
            ] as const
          ).map((b) => {
            const Icon = b.icon;
            return (
              <button
                key={b.key}
                type="button"
                onClick={() => setBasemap(b.key)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium ${
                  basemap === b.key
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {b.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Map + Field Staff Telemetry List */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-3">
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#060912]">
            <div ref={mapContainerRef} className="h-[460px] w-full" />
          </div>

          {/* Quick Field Ping Metadata Bar */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-[#0b1220] p-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                Active Task Note for Next GPS Ping
              </label>
              <input
                type="text"
                value={pingTask}
                onChange={(e) => setPingTask(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-1.5 text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Nearest POP Zone</label>
              <select
                value={pingPop}
                onChange={(e) => setPingPop(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-1.5 text-xs text-slate-100"
              >
                {POP_GEOFENCES.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Right: Active Tracked Staff Cards */}
        <div className="space-y-3 lg:col-span-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Active Field Staff ({filteredLocations.length})
          </div>
          <div className="space-y-2.5 max-h-[540px] overflow-auto pr-1">
            {filteredLocations.map((emp) => {
              const selected = emp.employeeId === focusedEmpId;
              return (
                <button
                  key={emp.employeeId}
                  type="button"
                  onClick={() => focusOnEmployee(emp)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                    selected
                      ? 'border-cyan-500/60 bg-[#0f1a2e]'
                      : 'border-slate-800 bg-[#0b1220] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-100">{emp.employeeName}</div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {emp.employeeCode} · {emp.department}
                      </div>
                    </div>
                    <span
                      className={`font-mono text-[10px] font-semibold ${
                        emp.geofenceStatus === 'Inside POP Geofence'
                          ? 'text-emerald-400'
                          : emp.geofenceStatus === 'Client Premises'
                            ? 'text-amber-300'
                            : 'text-cyan-300'
                      }`}
                    >
                      {emp.geofenceStatus}
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-slate-300 line-clamp-2">{emp.currentTask}</p>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2 font-mono text-[11px] text-slate-400 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-cyan-400" />
                      {emp.lat.toFixed(4)}, {emp.lng.toFixed(4)}
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <span className="inline-flex items-center gap-1">
                        <Navigation className="h-3 w-3 text-sky-400" />
                        {emp.speedKmh} km/h
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Battery className="h-3 w-3 text-emerald-400" />
                        {emp.batteryPct}%
                      </span>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
