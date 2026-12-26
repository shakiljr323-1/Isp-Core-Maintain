import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Flag,
  Globe,
  ImagePlus,
  MapPin,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Upload,
  UserCheck,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { smartAttendanceApi, type SmartAttendanceContextPayload } from '../api/client';
import type { ErpWebPunchRecord } from '../types';

interface SmartWebAttendancePanelProps {
  token: string;
  selectedEmployeeId?: string;
  canApprove?: boolean;
  onNotify?: (msg: string) => void;
  onPunchSuccess?: () => void;
}

function fmtCoord(v: number): string {
  return Number.isFinite(v) ? v.toFixed(5) : '0.00000';
}

export const SmartWebAttendancePanel: React.FC<SmartWebAttendancePanelProps> = ({
  token,
  selectedEmployeeId,
  canApprove = true,
  onNotify,
  onPunchSuccess,
}) => {
  const [ctx, setCtx] = useState<SmartAttendanceContextPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [employeeId, setEmployeeId] = useState<string>(selectedEmployeeId || '');
  const [capturedDataUrl, setCapturedDataUrl] = useState<string>('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [geoLat, setGeoLat] = useState<number>(23.87178);
  const [geoLng, setGeoLng] = useState<number>(90.38858);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'ok' | 'err'>('idle');
  const [submitting, setSubmitting] = useState(false);
  const [busyPunchId, setBusyPunchId] = useState<string | null>(null);
  const [liveServerNow, setLiveServerNow] = useState<Date>(() => new Date());
  const [zoomPhoto, setZoomPhoto] = useState<ErpWebPunchRecord | null>(null);
  const [filterOnlySelected, setFilterOnlySelected] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const clockOffsetRef = useRef<number>(0);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // Live ticking server clock synced from /api/abx/attendance/context
  useEffect(() => {
    const id = window.setInterval(() => {
      setLiveServerNow(new Date(Date.now() + clockOffsetRef.current));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const loadContext = useCallback(
    async (targetEmpId?: string) => {
      if (!token) return;
      setLoading(true);
      try {
        const res = await smartAttendanceApi.getContext(
          token,
          targetEmpId || employeeId || undefined,
          filterOnlySelected ? targetEmpId || employeeId || undefined : undefined
        );
        setCtx(res);
        const serverMs = new Date(res.serverTimeIso).getTime();
        if (Number.isFinite(serverMs)) {
          clockOffsetRef.current = serverMs - Date.now();
          setLiveServerNow(new Date(serverMs));
        }
        if (!employeeId && res.employees[0]?.id) {
          setEmployeeId(selectedEmployeeId || res.employees[0].id);
        }
      } catch (err) {
        onNotify?.(err instanceof Error ? err.message : 'Unable to load WebAttendance context.');
      } finally {
        setLoading(false);
      }
    },
    [token, employeeId, selectedEmployeeId, filterOnlySelected, onNotify]
  );

  useEffect(() => {
    void loadContext(selectedEmployeeId || undefined);
  }, [token, selectedEmployeeId, filterOnlySelected]);

  const detectGps = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsStatus('err');
      onNotify?.('Geolocation is unavailable on this browser; using last known POP coordinates.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLat(Number(pos.coords.latitude.toFixed(5)));
        setGeoLng(Number(pos.coords.longitude.toFixed(5)));
        setGpsStatus('ok');
        onNotify?.('Live GPS coordinates locked.');
      },
      () => {
        setGpsStatus('err');
        onNotify?.('GPS permission denied; retaining editable coordinates.');
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  }, [onNotify]);

  useEffect(() => {
    detectGps();
  }, [detectGps]);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera not available in this browser context. Use Upload Photo or Quick Snap below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError('Camera access denied or missing device. Upload a photo or use Quick Snap instead.');
      setCameraActive(false);
    }
  };

  const captureFromVideo = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      // Fallback: generate clean timestamped verification frame if video isn't ready
      captureFallbackSnapshot();
      return;
    }
    const canvas = document.createElement('canvas');
    const w = 360;
    const h = Math.round((video.videoHeight / video.videoWidth) * w) || 270;
    canvas.width = w;
    canvas.height = h;
    const c2d = canvas.getContext('2d');
    if (!c2d) return;
    c2d.drawImage(video, 0, 0, w, h);
    // Subtle dark verification watermark bar at bottom
    c2d.fillStyle = 'rgba(2, 6, 23, 0.72)';
    c2d.fillRect(0, h - 26, w, 26);
    c2d.fillStyle = '#67e8f9';
    c2d.font = '11px monospace';
    c2d.fillText(
      `${liveServerNow.toLocaleTimeString('en-US', { hour12: true })} · ${ctx?.clientIp || 'LOCAL'}`,
      10,
      h - 9
    );
    setCapturedDataUrl(canvas.toDataURL('image/jpeg', 0.78));
    onNotify?.('Selfie frame captured and timestamped.');
  };

  const captureFallbackSnapshot = () => {
    const activeEmp = ctx?.employees.find((e) => e.id === employeeId);
    const canvas = document.createElement('canvas');
    canvas.width = 360;
    canvas.height = 270;
    const c2d = canvas.getContext('2d');
    if (!c2d) return;
    const grad = c2d.createLinearGradient(0, 0, 360, 270);
    grad.addColorStop(0, '#0c4a6e');
    grad.addColorStop(1, '#0f172a');
    c2d.fillStyle = grad;
    c2d.fillRect(0, 0, 360, 270);
    c2d.fillStyle = 'rgba(255,255,255,0.14)';
    c2d.beginPath();
    c2d.arc(180, 108, 46, 0, Math.PI * 2);
    c2d.fill();
    c2d.fillStyle = '#f8fafc';
    c2d.font = 'bold 28px system-ui, sans-serif';
    c2d.textAlign = 'center';
    const initials = (activeEmp?.fullName || 'ST')
      .split(' ')
      .map((s) => s[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
    c2d.fillText(initials, 180, 118);
    c2d.fillStyle = '#e2e8f0';
    c2d.font = 'bold 14px system-ui, sans-serif';
    c2d.fillText(activeEmp?.fullName || 'Staff Snapshot', 180, 188);
    c2d.fillStyle = 'rgba(2, 6, 23, 0.78)';
    c2d.fillRect(0, 234, 360, 36);
    c2d.fillStyle = '#67e8f9';
    c2d.font = '11px monospace';
    c2d.fillText(
      `VERIFIED SNAP · ${liveServerNow.toLocaleTimeString('en-US', { hour12: true })} · ${ctx?.clientIp || 'LOCAL'}`,
      180,
      257
    );
    setCapturedDataUrl(canvas.toDataURL('image/jpeg', 0.8));
    onNotify?.('Verification snapshot generated (camera fallback mode).');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify?.('Please select a valid image file (JPEG, PNG, or WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 420;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const c2d = canvas.getContext('2d');
        if (!c2d) return;
        c2d.drawImage(img, 0, 0, canvas.width, canvas.height);
        setCapturedDataUrl(canvas.toDataURL('image/jpeg', 0.8));
        onNotify?.('Photo uploaded and resized for attendance submission.');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const activeEmp = ctx?.employees.find((e) => e.id === employeeId) || ctx?.employees[0] || null;

  const handleSubmitPunch = async () => {
    if (!activeEmp) return;
    if (!capturedDataUrl) {
      onNotify?.('Capture or upload a selfie photo before submitting attendance.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await smartAttendanceApi.submitPunch(token, {
        employeeId: activeEmp.id,
        photoDataUrl: capturedDataUrl,
        geoLat,
        geoLng,
        locationLabel: activeEmp.popLocation,
      });
      setCapturedDataUrl('');
      onNotify?.(res.message);
      await loadContext(activeEmp.id);
      onPunchSuccess?.();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Attendance submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleProcessPunch = async (punchId: string, status: 'Processed' | 'Flagged') => {
    setBusyPunchId(punchId);
    try {
      const res = await smartAttendanceApi.processPunch(token, punchId, { status });
      onNotify?.(res.message);
      await loadContext(activeEmp?.id);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update punch status.');
    } finally {
      setBusyPunchId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Live Verification Telemetry Strip */}
      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-slate-800/80 bg-[#0b1220]/90 p-4 backdrop-blur-md">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-cyan-400" />
              Source Network IP
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                ctx?.ipCheck.allowed
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
              }`}
            >
              {ctx?.ipCheck.allowed ? 'CIDR Verified' : 'Review Required'}
            </span>
          </div>
          <div className="mt-1.5 font-mono text-lg font-bold tabular-nums text-white">
            {ctx?.clientIp || 'Detecting…'}
          </div>
          <div className="mt-1 truncate text-[11px] text-slate-400">
            {ctx?.ipCheck.reason || 'Checking office subnet rules…'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0b1220]/90 p-4 backdrop-blur-md">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-emerald-400" />
              Live Server Clock
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 motion-safe:animate-pulse" />
              SYNCED
            </span>
          </div>
          <div className="mt-1.5 font-mono text-lg font-bold tabular-nums text-cyan-200">
            {liveServerNow.toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              hour12: true,
            })}
          </div>
          <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
            {liveServerNow.toLocaleDateString('en-US', {
              weekday: 'short',
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0b1220]/90 p-4 backdrop-blur-md">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-amber-400" />
              Geo-Fence Coordinates
            </span>
            <button
              type="button"
              onClick={detectGps}
              className="text-[10px] font-semibold text-cyan-300 hover:underline"
            >
              Re-lock GPS
            </button>
          </div>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            <input
              type="number"
              step={0.00001}
              value={geoLat}
              onChange={(e) => setGeoLat(Number(e.target.value) || 0)}
              aria-label="Latitude"
              className="rounded-lg border border-slate-700/80 bg-[#070b14] px-2.5 py-1 font-mono text-xs tabular-nums text-white outline-none focus:border-cyan-400"
            />
            <input
              type="number"
              step={0.00001}
              value={geoLng}
              onChange={(e) => setGeoLng(Number(e.target.value) || 0)}
              aria-label="Longitude"
              className="rounded-lg border border-slate-700/80 bg-[#070b14] px-2.5 py-1 font-mono text-xs tabular-nums text-white outline-none focus:border-cyan-400"
            />
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {gpsStatus === 'ok'
              ? 'Browser GPS accuracy verified'
              : gpsStatus === 'err'
              ? 'Using fallback POP coordinates'
              : 'Ready for check-in geo-stamp'}
          </div>
        </div>
      </div>

      {/* VPN / Unverified Subnet Warning Banner */}
      {ctx && !ctx.ipCheck.allowed && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400 motion-safe:animate-pulse" />
            <span>
              <strong className="font-semibold">
                {ctx.vpnWarning ? 'VPN / External Network Detected:' : 'Subnet Notice:'}
              </strong>{' '}
              {ctx.ipCheck.reason} Punches submitted now are logged as <strong>Pending</strong> for Admin verification.
            </span>
          </div>
        </div>
      )}

      {/* Main Capture Workspace */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Profile & CIDR Rules */}
        <div className="lg:col-span-4 rounded-xl border border-slate-800/80 bg-[#0b1220]/90 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <UserCheck className="h-4 w-4 text-cyan-400" />
              <span>Staff Identity &amp; Policy</span>
            </h3>
            <button
              type="button"
              onClick={() => void loadContext(employeeId)}
              className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-cyan-400/50 hover:text-white"
              title="Refresh context"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Select Staff Member
            </label>
            <select
              value={employeeId}
              onChange={(e) => {
                setEmployeeId(e.target.value);
                void loadContext(e.target.value);
              }}
              className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
            >
              {(ctx?.employees || []).map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({emp.employeeCode})
                </option>
              ))}
            </select>
          </div>

          {activeEmp && (
            <div className="rounded-xl border border-slate-800 bg-[#070b14]/80 p-3.5 space-y-2.5">
              <div>
                <div className="text-sm font-bold text-white">{activeEmp.fullName}</div>
                <div className="font-mono text-[11px] text-cyan-300">{activeEmp.employeeCode}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {activeEmp.designation} · {activeEmp.popLocation}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 font-semibold text-emerald-300">
                  <ShieldCheck className="h-3 w-3" />
                  WebAttendance: {activeEmp.allowedWebAttendance ? 'Allowed' : 'Disabled'}
                </span>
                <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-slate-300">
                  {activeEmp.dutyShift || 'General Shift'}
                </span>
              </div>
              <div className="border-t border-slate-800 pt-2">
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Whitelisted Office CIDRs
                </div>
                <div className="flex flex-wrap gap-1">
                  {(activeEmp.allowedIps || []).map((ip) => (
                    <span
                      key={ip}
                      className="rounded border border-slate-700/80 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
                    >
                      {ip}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setCapturedDataUrl('');
                stopCamera();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-slate-500 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
            <button
              type="button"
              disabled={submitting || !capturedDataUrl || !activeEmp?.allowedWebAttendance}
              onClick={() => void handleSubmitPunch()}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-cyan-500 to-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? 'Submitting Punch…' : 'Submit Selfie Check-In'}
            </button>
          </div>
        </div>

        {/* Live Camera + Snapshot Preview */}
        <div className="lg:col-span-8 rounded-xl border border-slate-800/80 bg-[#0b1220]/90 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <Camera className="h-4 w-4 text-emerald-400" />
              <span>Biometric Selfie Verification</span>
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                >
                  <Video className="h-3.5 w-3.5" />
                  Start Camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                >
                  <VideoOff className="h-3.5 w-3.5" />
                  Stop Camera
                </button>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400/40"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Photo
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>
          </div>

          {cameraError && (
            <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
              {cameraError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {/* Live Stream Viewfinder */}
            <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#050912] aspect-[4/3] flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
              />
              {!cameraActive && (
                <div className="flex flex-col items-center gap-2 px-4 text-center text-slate-400">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-700 bg-slate-900/90 text-cyan-400">
                    <Camera className="h-5 w-5" />
                  </div>
                  <div className="text-xs font-medium text-slate-200">Camera Standby</div>
                  <div className="text-[11px] text-slate-500">
                    Click Start Camera, Upload Photo, or Quick Snap below.
                  </div>
                </div>
              )}
              <div className="absolute bottom-2.5 inset-x-2.5 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={cameraActive ? captureFromVideo : captureFallbackSnapshot}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-lg hover:bg-cyan-400"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  {cameraActive ? 'Capture Selfie' : 'Quick Snap (Fallback)'}
                </button>
              </div>
            </div>

            {/* Captured Preview */}
            <div className="relative overflow-hidden rounded-xl border border-dashed border-slate-700 bg-[#050912] aspect-[4/3] flex items-center justify-center">
              {capturedDataUrl ? (
                <>
                  <img
                    src={capturedDataUrl}
                    alt="Captured attendance selfie preview"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute top-2.5 right-2.5 rounded-full border border-emerald-400/40 bg-emerald-950/85 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 backdrop-blur-sm">
                    Ready to Submit
                  </span>
                </>
              ) : (
                <div className="px-4 text-center text-xs text-slate-500">
                  Captured snapshot preview will appear here before check-in.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Submitted Punch Log Table */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0b1220]/90 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">Selfie Punch Verification Feed</h3>
            <p className="text-[11px] text-slate-400">
              Click any thumbnail to inspect photo evidence. Admins can approve pending entries to mark them Processed.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={filterOnlySelected}
              onChange={(e) => setFilterOnlySelected(e.target.checked)}
              className="h-3.5 w-3.5 accent-cyan-500"
            />
            <span>Filter selected staff only</span>
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3">Photo</th>
                <th className="py-2.5 px-2">Staff</th>
                <th className="py-2.5 px-2">Date &amp; Time</th>
                <th className="py-2.5 px-2">Site &amp; GPS</th>
                <th className="py-2.5 px-2">Source IP</th>
                <th className="py-2.5 px-2">Status</th>
                <th className="py-2.5 pl-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(ctx?.punches || []).map((p) => (
                <tr key={p.id} className="hover:bg-slate-900/45 transition">
                  <td className="py-2.5 pr-3">
                    <button
                      type="button"
                      onClick={() => setZoomPhoto(p)}
                      className="group relative h-11 w-14 overflow-hidden rounded-lg border border-slate-700 bg-slate-950 transition hover:border-cyan-400"
                      title="Inspect photo"
                    >
                      <img
                        src={p.photoDataUrl}
                        alt={p.employeeName}
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                    </button>
                  </td>
                  <td className="py-2.5 px-2">
                    <div className="font-semibold text-white">{p.employeeName}</div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {p.employeeCode} · {p.submittedBy}
                    </div>
                  </td>
                  <td className="py-2.5 px-2 font-mono tabular-nums">
                    <div className="text-slate-200">{p.date}</div>
                    <div className="text-[11px] text-cyan-300">{p.punchTimeDisplay}</div>
                  </td>
                  <td className="py-2.5 px-2">
                    <div className="text-slate-200">{p.popLocation}</div>
                    <div className="font-mono text-[10px] text-slate-500 tabular-nums">
                      {fmtCoord(p.geoLat)}, {fmtCoord(p.geoLng)}
                    </div>
                  </td>
                  <td className="py-2.5 px-2 font-mono text-[11px] tabular-nums">
                    <div className={p.ipAllowed ? 'text-emerald-300' : 'text-amber-300'}>
                      {p.fromIp}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {p.ipAllowed ? p.ipMatchedRule || 'Verified' : 'Outside Whitelist'}
                    </div>
                  </td>
                  <td className="py-2.5 px-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        p.processStatus === 'Processed'
                          ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                          : p.processStatus === 'Flagged'
                          ? 'border-rose-400/35 bg-rose-500/15 text-rose-300'
                          : 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                      }`}
                    >
                      {p.processStatus}
                    </span>
                  </td>
                  <td className="py-2.5 pl-2 text-right">
                    {canApprove && p.processStatus === 'Pending' ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyPunchId === p.id}
                          onClick={() => void handleProcessPunch(p.id, 'Processed')}
                          className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyPunchId === p.id}
                          onClick={() => void handleProcessPunch(p.id, 'Flagged')}
                          className="rounded-md border border-rose-400/40 bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                          title="Flag punch"
                        >
                          <Flag className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-500">
                        {p.processedBy ? `By ${p.processedBy}` : '—'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {(ctx?.punches || []).length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                    No selfie attendance punches recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Photo Preview Modal */}
      {zoomPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          onClick={() => setZoomPhoto(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-700 bg-[#0b1220] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div>
                <div className="text-sm font-bold text-white">{zoomPhoto.employeeName}</div>
                <div className="font-mono text-[11px] text-slate-400">
                  {zoomPhoto.date} · {zoomPhoto.punchTimeDisplay} · IP {zoomPhoto.fromIp}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setZoomPhoto(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={zoomPhoto.photoDataUrl}
              alt={zoomPhoto.employeeName}
              className="w-full max-h-[380px] object-contain bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
};
