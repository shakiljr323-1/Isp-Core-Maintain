import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Download,
  Film,
  HardDrive,
  Home,
  Plus,
  RefreshCw,
  Trash2,
  Video,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { specializedOpsApi } from '../api/client';
import type { CctvCameraDevice, CctvCloudClip, OfficeCctvArchiveState } from '../types';

interface OfficeCctvArchiveModuleProps {
  token: string;
  onNotify: (msg: string) => void;
}

export const OfficeCctvArchiveModule: React.FC<OfficeCctvArchiveModuleProps> = ({
  token,
  onNotify,
}) => {
  const [cctv, setCctv] = useState<OfficeCctvArchiveState | null>(null);
  const [selectedCamId, setSelectedCamId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [clipFilter, setClipFilter] = useState<'ALL' | CctvCloudClip['trigger']>('ALL');

  // Add camera form
  const [camName, setCamName] = useState('');
  const [camLocation, setCamLocation] = useState('Head Office · NOC Entry');
  const [camProtocol, setCamProtocol] = useState<'RTSP' | 'HLS'>('HLS');
  const [camUrl, setCamUrl] = useState('https://cctv-edge.alobd.net/hls/pop-cam-05/index.m3u8');
  const [camRes, setCamRes] = useState<'4K UHD' | '1080p HD' | '720p'>('1080p HD');
  const [camPtz, setCamPtz] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const loadCctv = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await specializedOpsApi.getCctvOverview(token);
      setCctv(res.cctv);
      if (res.cctv.cameras[0]) {
        setSelectedCamId((prev) => prev || res.cctv.cameras[0].id);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load CCTV archive.');
    } finally {
      setLoading(false);
    }
  }, [token, onNotify]);

  useEffect(() => {
    void loadCctv();
  }, [loadCctv]);

  const activeCamera: CctvCameraDevice | null = useMemo(() => {
    if (!cctv?.cameras.length) return null;
    return cctv.cameras.find((c) => c.id === selectedCamId) || cctv.cameras[0];
  }, [cctv, selectedCamId]);

  const storageStats = useMemo(() => {
    const quotaGb = cctv?.storageQuotaGb || 250;
    const totalMb = (cctv?.clips || []).reduce((sum, c) => sum + c.sizeMb, 0);
    // Add simulated baseline archive footprint so meter feels realistic alongside live clips
    const usedGb = Number((42.6 + totalMb / 1024).toFixed(2));
    const pct = Math.min(100, Math.round((usedGb / quotaGb) * 100));
    return { quotaGb, usedGb, pct, clipCount: cctv?.clips.length || 0, clipTotalMb: Number(totalMb.toFixed(1)) };
  }, [cctv]);

  const filteredClips = useMemo(() => {
    if (!cctv?.clips) return [];
    if (clipFilter === 'ALL') return cctv.clips;
    return cctv.clips.filter((c) => c.trigger === clipFilter);
  }, [cctv, clipFilter]);

  // Real-time interactive RTSP/HLS surveillance monitor canvas with PTZ viewport feedback
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeCamera) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let frame = 0;

    const renderFrame = () => {
      frame += 1;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#060a12';
      ctx.fillRect(0, 0, w, h);

      // Simulate PTZ pan/tilt/zoom shift on architectural NOC/rack scene
      const panShift = (activeCamera.panDeg / 180) * 140;
      const tiltShift = (activeCamera.tiltDeg / 90) * 60;
      const zoom = activeCamera.zoomLevel || 1;

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-w / 2 - panShift, -h / 2 - tiltShift);

      // Floor perspective grid
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
      ctx.lineWidth = 1;
      for (let gx = -160; gx <= w + 160; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, h * 0.56);
        ctx.lineTo(w / 2 + (gx - w / 2) * 1.9, h + 60);
        ctx.stroke();
      }
      for (let gy = h * 0.56; gy <= h + 40; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(-160, gy);
        ctx.lineTo(w + 160, gy);
        ctx.stroke();
      }

      // Rack cabinets / NOC desks silhouette
      const rackCount = 6;
      for (let i = 0; i < rackCount; i++) {
        const rx = 70 + i * 108;
        const ry = 76;
        const rw = 82;
        const rh = 190;
        ctx.fillStyle = '#0e172a';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = '#1e293b';
        ctx.strokeRect(rx, ry, rw, rh);

        // Server / OLT unit bays & subtle telemetry LEDs
        for (let u = 0; u < 7; u++) {
          const uy = ry + 14 + u * 23;
          ctx.fillStyle = '#162238';
          ctx.fillRect(rx + 8, uy, rw - 16, 15);
          const blink = (frame + i * 11 + u * 7) % 45 < 34;
          ctx.fillStyle = blink ? (u % 3 === 0 ? '#22d3ee' : '#10b981') : '#334155';
          ctx.fillRect(rx + 12, uy + 5, 4, 4);
          ctx.fillStyle = (frame + i * 5 + u * 13) % 60 < 40 ? '#38bdf8' : '#1e293b';
          ctx.fillRect(rx + 20, uy + 5, 4, 4);
        }
      }

      // Subtle moving surveillance scanline + motion box
      const motionX = 240 + Math.sin(frame * 0.015) * 95;
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(motionX, 152, 74, 108);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.85)';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillText('ZONE-A OK', motionX + 4, 146);

      ctx.restore();

      // Subtle CRT scanline sheen
      ctx.fillStyle = 'rgba(255, 255, 255, 0.015)';
      for (let y = 0; y < h; y += 4) {
        ctx.fillRect(0, y, w, 1);
      }

      // Top-left & bottom-right OSD scrims
      ctx.fillStyle = 'rgba(6, 10, 18, 0.78)';
      ctx.fillRect(14, 14, 340, 44);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillText(`${activeCamera.name.toUpperCase()}`, 24, 33);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(
        `${activeCamera.protocol} · ${activeCamera.resolution} · ${activeCamera.fps} FPS · ${activeCamera.bitrateKbps} kbps`,
        24,
        49
      );

      // Top-right timestamp & REC OSD
      const ts = new Date().toISOString().replace('T', ' ').slice(0, 19);
      ctx.fillStyle = 'rgba(6, 10, 18, 0.78)';
      ctx.fillRect(w - 234, 14, 220, 32);
      ctx.fillStyle = '#f87171';
      ctx.beginPath();
      ctx.arc(w - 218, 30, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(`REC  ${ts}`, w - 206, 34);

      // Bottom-left PTZ telemetry OSD
      ctx.fillStyle = 'rgba(6, 10, 18, 0.78)';
      ctx.fillRect(14, h - 40, 290, 26);
      ctx.fillStyle = '#22d3ee';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(
        `PAN ${activeCamera.panDeg}°  TILT ${activeCamera.tiltDeg}°  ZOOM ${activeCamera.zoomLevel.toFixed(1)}x  AUDIO ${activeCamera.audioEnabled ? 'ON' : 'MUTE'}`,
        24,
        h - 23
      );

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [activeCamera]);

  async function sendPtz(payload: Parameters<typeof specializedOpsApi.controlCctvPtz>[2]) {
    if (!activeCamera || !token) return;
    setBusyKey('ptz');
    try {
      const res = await specializedOpsApi.controlCctvPtz(token, activeCamera.id, payload);
      setCctv(res.cctv);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'PTZ command failed');
    } finally {
      setBusyKey('');
    }
  }

  async function handleRecordClip() {
    if (!activeCamera || !token) return;
    setBusyKey('record');
    try {
      const res = await specializedOpsApi.recordCctvClip(token, {
        cameraId: activeCamera.id,
        trigger: 'Manual Capture',
        durationSec: 120,
      });
      setCctv(res.cctv);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to record clip');
    } finally {
      setBusyKey('');
    }
  }

  async function handleDeleteClip(clipId: string) {
    if (!token) return;
    setBusyKey(`del-${clipId}`);
    try {
      const res = await specializedOpsApi.deleteCctvClip(token, clipId);
      setCctv(res.cctv);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete clip');
    } finally {
      setBusyKey('');
    }
  }

  function handleDownloadClip(clip: CctvCloudClip) {
    const manifest = {
      clipId: clip.id,
      cameraId: clip.cameraId,
      cameraName: clip.cameraName,
      location: clip.location,
      trigger: clip.trigger,
      recordedAt: clip.recordedAt,
      durationSec: clip.durationSec,
      sizeMb: clip.sizeMb,
      resolution: clip.resolution,
      retentionDays: clip.retentionDays,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${clip.id}-${clip.cameraId}-archive.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Downloaded cloud archive metadata for ${clip.cameraName} (${clip.sizeMb} MB).`);
  }

  async function handleAddCamera(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !camName.trim() || !camUrl.trim()) return;
    setBusyKey('add-cam');
    try {
      const res = await specializedOpsApi.addCctvCamera(token, {
        name: camName.trim(),
        location: camLocation.trim(),
        protocol: camProtocol,
        streamUrl: camUrl.trim(),
        resolution: camRes,
        ptzCapable: camPtz,
        audioEnabled: true,
        autoRecordMotion: true,
      });
      setCctv(res.cctv);
      setSelectedCamId(res.camera.id);
      setCamName('');
      setShowAddForm(false);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add camera');
    } finally {
      setBusyKey('');
    }
  }

  if (loading) {
    return (
      <div className="noc-card rounded-xl p-6 text-xs text-slate-400">
        Loading Office Live CCTV &amp; Cloud Clip Archive...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="noc-card flex flex-wrap items-center justify-between gap-4 rounded-xl p-5">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-100">
            <Video className="h-5 w-5 text-cyan-400" />
            <span>Office Live CCTV &amp; Cloud Clip Archive</span>
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            RTSP / HLS IP camera monitoring, 360° PTZ motorized control, audio toggle, and motion-triggered cloud clip archive.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/60 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 text-cyan-400" />
            <span>Add IP Camera</span>
          </button>
          <button
            type="button"
            onClick={handleRecordClip}
            disabled={busyKey === 'record' || !activeCamera}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60 whitespace-nowrap"
          >
            <Camera className="h-3.5 w-3.5" />
            <span>{busyKey === 'record' ? 'Archiving...' : 'Capture Cloud Clip'}</span>
          </button>
        </div>
      </div>

      {/* Add IP Camera Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddCamera}
          className="noc-card grid grid-cols-1 gap-3 rounded-xl p-5 md:grid-cols-3"
        >
          <div>
            <label className="block text-xs font-medium text-slate-300">Camera Name</label>
            <input
              type="text"
              required
              value={camName}
              onChange={(e) => setCamName(e.target.value)}
              placeholder="e.g. Banani POP Main Gate PTZ"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300">Location / POP</label>
            <input
              type="text"
              value={camLocation}
              onChange={(e) => setCamLocation(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">Protocol</label>
              <select
                value={camProtocol}
                onChange={(e) => setCamProtocol(e.target.value as 'RTSP' | 'HLS')}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
              >
                <option value="HLS">HLS (.m3u8)</option>
                <option value="RTSP">RTSP (554)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Resolution</label>
              <select
                value={camRes}
                onChange={(e) => setCamRes(e.target.value as '4K UHD' | '1080p HD' | '720p')}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
              >
                <option value="4K UHD">4K UHD</option>
                <option value="1080p HD">1080p HD</option>
                <option value="720p">720p</option>
              </select>
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-300">Stream URL (RTSP / HLS)</label>
            <input
              type="text"
              required
              value={camUrl}
              onChange={(e) => setCamUrl(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div className="flex items-end justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={camPtz}
                onChange={(e) => setCamPtz(e.target.checked)}
                className="h-4 w-4 accent-cyan-500"
              />
              <span>PTZ 360° Capable</span>
            </label>
            <button
              type="submit"
              disabled={busyKey === 'add-cam'}
              className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
            >
              {busyKey === 'add-cam' ? 'Adding...' : 'Register Camera'}
            </button>
          </div>
        </form>
      )}

      {/* Main Live Stream Viewer + PTZ 360 Control Console */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-stretch">
        {/* Left: Live Stream Viewport & Camera Strip */}
        <div className="noc-card flex flex-col justify-between rounded-xl p-4 xl:col-span-8">
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-400">
                <span className="font-semibold text-slate-100">{activeCamera?.name || 'No Camera'}</span>
                <span className="mx-2 text-slate-600">·</span>
                <span>{activeCamera?.location}</span>
                <span className="mx-2 text-slate-600">·</span>
                <span className="font-mono text-cyan-400">{activeCamera?.streamUrl}</span>
              </div>
              {activeCamera && (
                <button
                  type="button"
                  onClick={() => void sendPtz({ audioEnabled: !activeCamera.audioEnabled })}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                    activeCamera.audioEnabled
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                      : 'border-slate-700 bg-slate-800/80 text-slate-400'
                  }`}
                >
                  {activeCamera.audioEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  <span>{activeCamera.audioEnabled ? 'Audio Live' : 'Audio Muted'}</span>
                </button>
              )}
            </div>

            <div className="relative overflow-hidden rounded-lg border border-slate-800 bg-[#060a12]">
              <canvas
                ref={canvasRef}
                width={760}
                height={370}
                className="h-[320px] w-full object-cover sm:h-[360px]"
              />
            </div>
          </div>

          {/* Camera Switcher Bar */}
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {(cctv?.cameras || []).map((cam) => {
              const selected = cam.id === activeCamera?.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => setSelectedCamId(cam.id)}
                  className={`rounded-lg border p-2.5 text-left transition-colors ${
                    selected
                      ? 'border-cyan-500 bg-cyan-500/10'
                      : 'border-slate-800 bg-[#090f1d] hover:border-slate-700'
                  }`}
                >
                  <div className="truncate text-xs font-semibold text-slate-100">{cam.name}</div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-400">{cam.location}</div>
                  <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-slate-400">
                    <span>{cam.protocol} · {cam.resolution}</span>
                    <span className={cam.status === 'Offline' ? 'text-rose-400' : 'text-emerald-400'}>
                      {cam.status}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: PTZ 360° Controls & Cloud Storage Meter */}
        <div className="flex flex-col gap-5 xl:col-span-4">
          <div className="noc-card rounded-xl p-5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <Compass className="h-4 w-4 text-cyan-400" />
                <span>PTZ 360° Camera Controls</span>
              </h3>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {activeCamera ? `${activeCamera.panDeg}° / ${activeCamera.tiltDeg}°` : '—'}
              </span>
            </div>

            {/* D-Pad */}
            <div className="mt-4 flex flex-col items-center gap-2">
              <button
                type="button"
                disabled={!activeCamera?.ptzCapable || busyKey === 'ptz'}
                onClick={() => void sendPtz({ tiltDelta: 10 })}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-[#090f1d] text-slate-200 hover:border-cyan-500 disabled:opacity-40"
                title="Tilt Up"
              >
                <ChevronUp className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!activeCamera?.ptzCapable || busyKey === 'ptz'}
                  onClick={() => void sendPtz({ panDelta: -30 })}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-[#090f1d] text-slate-200 hover:border-cyan-500 disabled:opacity-40"
                  title="Pan Left 30°"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  disabled={!activeCamera?.ptzCapable || busyKey === 'ptz'}
                  onClick={() => void sendPtz({ preset: 'home' })}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-40"
                  title="Reset Center Home"
                >
                  <Home className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!activeCamera?.ptzCapable || busyKey === 'ptz'}
                  onClick={() => void sendPtz({ panDelta: 30 })}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-[#090f1d] text-slate-200 hover:border-cyan-500 disabled:opacity-40"
                  title="Pan Right 30°"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
              <button
                type="button"
                disabled={!activeCamera?.ptzCapable || busyKey === 'ptz'}
                onClick={() => void sendPtz({ tiltDelta: -10 })}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-[#090f1d] text-slate-200 hover:border-cyan-500 disabled:opacity-40"
                title="Tilt Down"
              >
                <ChevronDown className="h-5 w-5" />
              </button>
            </div>

            {/* Optical Zoom & Presets */}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!activeCamera?.ptzCapable || busyKey === 'ptz'}
                onClick={() => void sendPtz({ zoomDelta: 0.4 })}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500 disabled:opacity-40"
              >
                <ZoomIn className="h-3.5 w-3.5 text-cyan-400" />
                <span>Zoom In</span>
              </button>
              <button
                type="button"
                disabled={!activeCamera?.ptzCapable || busyKey === 'ptz'}
                onClick={() => void sendPtz({ zoomDelta: -0.4 })}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500 disabled:opacity-40"
              >
                <ZoomOut className="h-3.5 w-3.5 text-cyan-400" />
                <span>Zoom Out</span>
              </button>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: '360-patrol', label: '360° Sweep' },
                  { id: 'rack', label: 'OLT Rack' },
                  { id: 'door', label: 'Entry Door' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={!activeCamera?.ptzCapable || busyKey === 'ptz'}
                  onClick={() => void sendPtz({ preset: preset.id })}
                  className="rounded-md border border-slate-800 bg-slate-900 px-2 py-1.5 text-[11px] font-medium text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 disabled:opacity-40 whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Cloud Storage Meter */}
          <div className="noc-card rounded-xl p-5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <HardDrive className="h-4 w-4 text-cyan-400" />
                <span>Cloud Archive Storage</span>
              </h3>
              <span className="font-mono text-xs font-semibold text-cyan-300 tabular-nums">
                {storageStats.pct}%
              </span>
            </div>
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${
                  storageStats.pct > 85 ? 'bg-rose-500' : storageStats.pct > 65 ? 'bg-amber-500' : 'bg-cyan-500'
                }`}
                style={{ width: `${storageStats.pct}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums">
              <span>{storageStats.usedGb} GB used</span>
              <span>Quota: {storageStats.quotaGb} GB</span>
            </div>
            <div className="mt-2 text-[11px] text-slate-500">
              {storageStats.clipCount} indexed event clips ({storageStats.clipTotalMb} MB recent buffer) · 30-day rolling auto-purge enabled.
            </div>
          </div>
        </div>
      </div>

      {/* Auto-Recorded Cloud Clip Archive Table */}
      <div className="noc-card rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100">Auto-Recorded Cloud Clip Archive</h3>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'Motion Detected', 'POP Door Open', 'Scheduled Backup', 'Manual Capture'] as const).map(
              (trg) => (
                <button
                  key={trg}
                  type="button"
                  onClick={() => setClipFilter(trg)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    clipFilter === trg
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                  }`}
                >
                  {trg === 'ALL' ? 'All Clips' : trg}
                </button>
              )
            )}
            <button
              type="button"
              onClick={() => void loadCctv()}
              className="ml-1 inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
              title="Refresh clips"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Clip ID &amp; Camera</th>
                <th className="py-2.5 pr-4 font-medium">Trigger Event</th>
                <th className="py-2.5 pr-4 font-medium">Recorded At</th>
                <th className="py-2.5 pr-4 text-right font-medium">Duration</th>
                <th className="py-2.5 pr-4 text-right font-medium">Size</th>
                <th className="py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredClips.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No cloud archive clips match this filter. Click &ldquo;Capture Cloud Clip&rdquo; above to archive a new segment.
                  </td>
                </tr>
              ) : (
                filteredClips.map((clip) => (
                  <tr key={clip.id} className="hover:bg-slate-800/30">
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-slate-100">{clip.cameraName}</div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {clip.id} · {clip.location}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`text-xs font-medium ${
                          clip.trigger === 'POP Door Open'
                            ? 'text-amber-300'
                            : clip.trigger === 'Motion Detected'
                              ? 'text-cyan-300'
                              : 'text-slate-300'
                        }`}
                      >
                        {clip.trigger}
                      </span>
                      <div className="text-[11px] text-slate-500">{clip.resolution}</div>
                    </td>
                    <td className="py-3 pr-4 font-mono text-slate-300 tabular-nums">
                      {new Date(clip.recordedAt).toLocaleString()}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-slate-200 tabular-nums">
                      {Math.floor(clip.durationSec / 60)}m {String(clip.durationSec % 60).padStart(2, '0')}s
                    </td>
                    <td className="py-3 pr-4 text-right font-mono font-semibold text-cyan-300 tabular-nums">
                      {clip.sizeMb.toFixed(1)} MB
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDownloadClip(clip)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-cyan-500 whitespace-nowrap"
                        >
                          <Download className="h-3 w-3 text-cyan-400" />
                          <span>Download</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `del-${clip.id}`}
                          onClick={() => void handleDeleteClip(clip.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50 whitespace-nowrap"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
