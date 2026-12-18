import React, { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Captions,
  ExternalLink,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  Radio,
  RefreshCw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';

export type StreamQualityMode = 'Auto' | '1080p' | '720p' | '480p';

export interface PlayerOsdBanner {
  channelNo: number;
  name: string;
  category: string;
  quality: string;
  currentProgram?: string;
  nextProgram?: string;
  nonce: number;
}

export type RemotePlayerAction =
  | 'togglePlay'
  | 'toggleMute'
  | 'volUp'
  | 'volDown'
  | 'toggleFullscreen'
  | 'togglePip';

interface HlsVideoPlayerProps {
  src: string;
  fallbackDirectUrl?: string;
  title: string;
  subtitle?: string;
  isLive?: boolean;
  poster?: string;
  autoPlay?: boolean;
  osdBanner?: PlayerOsdBanner | null;
  numericDialBuffer?: string;
  volume?: number;
  onVolumeChange?: (vol: number) => void;
  remoteActionSignal?: { action: RemotePlayerAction; nonce: number } | null;
  qualityMode?: StreamQualityMode;
  onQualityChange?: (mode: StreamQualityMode) => void;
  subtitleSrc?: string;
  subtitleLabel?: string;
}

export function extractYouTubeEmbedUrl(rawUrl: string, autoPlay = true): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (
    host !== 'youtube.com' &&
    host !== 'm.youtube.com' &&
    host !== 'youtu.be' &&
    host !== 'youtube-nocookie.com'
  ) {
    return null;
  }

  const ap = autoPlay ? '1' : '0';
  const buildParams = (extra?: Record<string, string>) => {
    const qp = new URLSearchParams({
      autoplay: ap,
      rel: '0',
      modestbranding: '1',
      playsinline: '1',
      ...(extra || {}),
    });
    return qp.toString();
  };

  if (host === 'youtu.be') {
    const id = parsed.pathname.split('/').filter(Boolean)[0];
    return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}?${buildParams()}` : null;
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  if (parsed.pathname === '/embed/live_stream') {
    const ch = parsed.searchParams.get('channel');
    return ch
      ? `https://www.youtube.com/embed/live_stream?${buildParams({ channel: ch })}`
      : null;
  }

  if (segments[0] === 'embed' && segments[1]) {
    return `https://www.youtube.com/embed/${encodeURIComponent(segments[1])}?${buildParams()}`;
  }

  if (segments[0] === 'live' && segments[1]) {
    return `https://www.youtube.com/embed/${encodeURIComponent(segments[1])}?${buildParams()}`;
  }

  if (segments[0] === 'channel' && segments[1] && segments[2] === 'live') {
    return `https://www.youtube.com/embed/live_stream?${buildParams({ channel: segments[1] })}`;
  }

  const watchId = parsed.searchParams.get('v');
  if (watchId) {
    return `https://www.youtube.com/embed/${encodeURIComponent(watchId)}?${buildParams()}`;
  }

  return null;
}

export const HlsVideoPlayer: React.FC<HlsVideoPlayerProps> = ({
  src,
  fallbackDirectUrl,
  title,
  subtitle,
  isLive = false,
  poster,
  autoPlay = true,
  osdBanner = null,
  numericDialBuffer = '',
  volume = 80,
  onVolumeChange,
  remoteActionSignal = null,
  qualityMode = 'Auto',
  onQualityChange,
  subtitleSrc,
  subtitleLabel = 'Subtitles',
}) => {
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPip, setIsPip] = useState(false);
  const [showOsd, setShowOsd] = useState(false);
  const [volumeOsdText, setVolumeOsdText] = useState<string | null>(null);
  const [useDirectFallback, setUseDirectFallback] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [localQuality, setLocalQuality] = useState<StreamQualityMode>(qualityMode);
  const [ccEnabled, setCcEnabled] = useState(true);

  const effectiveQuality = onQualityChange ? qualityMode : localQuality;

  const youtubeEmbedUrl = useMemo(() => {
    const fromSrc = extractYouTubeEmbedUrl(src, autoPlay);
    if (fromSrc) return fromSrc;
    if (fallbackDirectUrl) return extractYouTubeEmbedUrl(fallbackDirectUrl, autoPlay);
    return null;
  }, [src, fallbackDirectUrl, autoPlay]);

  const isYouTube = Boolean(youtubeEmbedUrl);
  const activeUrl = useDirectFallback && fallbackDirectUrl ? fallbackDirectUrl : src;

  useEffect(() => {
    setUseDirectFallback(false);
    setErrorMsg(null);
    setLoading(true);
  }, [src]);

  useEffect(() => {
    if (!osdBanner) return;
    setShowOsd(true);
    const timer = window.setTimeout(() => setShowOsd(false), 3600);
    return () => window.clearTimeout(timer);
  }, [osdBanner]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = Math.max(0, Math.min(1, volume / 100));
  }, [volume]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (isYouTube) {
      setLoading(true);
      setErrorMsg(null);
      return;
    }

    const video = videoRef.current;
    if (!video || !activeUrl) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    let hls: Hls | null = null;
    let cancelled = false;

    const looksLikeHls =
      activeUrl.includes('.m3u8') ||
      activeUrl.includes('/api/live-tv/stream-proxy');

    const startPlayback = () => {
      if (cancelled || !autoPlay) return;
      video.play().catch(() => {
        // Browser autoplay policy may require mute or click; leave native controls ready
      });
    };

    const handleLoadedData = () => {
      if (!cancelled) setLoading(false);
    };

    const handleVideoError = () => {
      if (cancelled) return;
      setLoading(false);
      if (!useDirectFallback && fallbackDirectUrl && fallbackDirectUrl !== activeUrl) {
        setUseDirectFallback(true);
        return;
      }
      setErrorMsg(
        'This stream is offline or blocked by CORS / Mixed Content in your browser. Retry or launch the direct link.'
      );
    };

    const onPlayState = () => {
      if (!cancelled) setIsPlaying(!video.paused);
    };
    const onLeavePip = () => {
      if (!cancelled) setIsPip(false);
    };
    const onEnterPip = () => {
      if (!cancelled) setIsPip(true);
    };

    video.addEventListener('loadeddata', handleLoadedData);
    video.addEventListener('canplay', handleLoadedData);
    video.addEventListener('error', handleVideoError);
    video.addEventListener('play', onPlayState);
    video.addEventListener('pause', onPlayState);
    video.addEventListener('enterpictureinpicture', onEnterPip);
    video.addEventListener('leavepictureinpicture', onLeavePip);

    if (looksLikeHls && Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: isLive,
        backBufferLength: isLive ? 15 : 60,
      });
      hlsRef.current = hls;
      hls.loadSource(activeUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (!cancelled) {
          setLoading(false);
          startPlayback();
        }
      });
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (cancelled) return;
        if (data.fatal) {
          if (
            data.type === Hls.ErrorTypes.NETWORK_ERROR &&
            !useDirectFallback &&
            fallbackDirectUrl &&
            fallbackDirectUrl !== activeUrl
          ) {
            hls?.destroy();
            hlsRef.current = null;
            setUseDirectFallback(true);
            return;
          }
          setLoading(false);
          setErrorMsg(
            `Stream Offline / Unavailable (${data.details}). Check the stream URL or retry connection.`
          );
          hls?.destroy();
          hlsRef.current = null;
        }
      });
    } else if (looksLikeHls && video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = activeUrl;
      startPlayback();
    } else {
      video.src = activeUrl;
      startPlayback();
    }

    return () => {
      cancelled = true;
      video.removeEventListener('loadeddata', handleLoadedData);
      video.removeEventListener('canplay', handleLoadedData);
      video.removeEventListener('error', handleVideoError);
      video.removeEventListener('play', onPlayState);
      video.removeEventListener('pause', onPlayState);
      video.removeEventListener('enterpictureinpicture', onEnterPip);
      video.removeEventListener('leavepictureinpicture', onLeavePip);
      if (hls) {
        hls.destroy();
        hlsRef.current = null;
      }
    };
  }, [activeUrl, autoPlay, fallbackDirectUrl, isLive, isYouTube, retryNonce, useDirectFallback]);

  useEffect(() => {
    const hls = hlsRef.current;
    if (!hls || !hls.levels || hls.levels.length === 0) return;
    if (effectiveQuality === 'Auto') {
      hls.currentLevel = -1;
      return;
    }
    const targetHeight =
      effectiveQuality === '1080p' ? 1080 : effectiveQuality === '720p' ? 720 : 480;
    let bestIdx = 0;
    let minDiff = Infinity;
    hls.levels.forEach((lvl, idx) => {
      const diff = Math.abs((lvl.height || 720) - targetHeight);
      if (diff < minDiff) {
        minDiff = diff;
        bestIdx = idx;
      }
    });
    hls.currentLevel = bestIdx;
  }, [effectiveQuality]);

  const cycleQualityMode = () => {
    const order: StreamQualityMode[] = ['Auto', '1080p', '720p', '480p'];
    const next = order[(order.indexOf(effectiveQuality) + 1) % order.length];
    if (onQualityChange) onQualityChange(next);
    else setLocalQuality(next);
    flashVolumeOsd(`QUALITY: ${next}`);
  };

  const flashVolumeOsd = (label: string) => {
    setVolumeOsdText(label);
    window.setTimeout(() => {
      setVolumeOsdText((prev) => (prev === label ? null : prev));
    }, 1800);
  };

  const togglePlayPause = () => {
    const video = videoRef.current;
    if (!video || isYouTube) return;
    if (video.paused) {
      video.play().catch(() => {});
      flashVolumeOsd('PLAY');
    } else {
      video.pause();
      flashVolumeOsd('PAUSED');
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video || isYouTube) return;
    video.muted = !video.muted;
    setMuted(video.muted);
    flashVolumeOsd(video.muted ? 'MUTED' : `VOL ${Math.round(video.volume * 100)}%`);
  };

  const togglePip = async () => {
    const video = videoRef.current;
    if (!video || isYouTube) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        setIsPip(false);
      } else if (document.pictureInPictureEnabled && video.requestPictureInPicture) {
        await video.requestPictureInPicture();
        setIsPip(true);
      }
    } catch {
      // PiP may be unsupported on this stream/browser state
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      if (playerContainerRef.current?.requestFullscreen) {
        await playerContainerRef.current.requestFullscreen();
      } else if (videoRef.current?.requestFullscreen) {
        await videoRef.current.requestFullscreen();
      }
    } catch {
      // Fullscreen denied by iframe sandbox policy
    }
  };

  useEffect(() => {
    if (!remoteActionSignal) return;
    const { action } = remoteActionSignal;
    if (action === 'toggleFullscreen') {
      void toggleFullscreen();
    } else if (action === 'togglePlay') {
      togglePlayPause();
    } else if (action === 'toggleMute') {
      toggleMute();
    } else if (action === 'togglePip') {
      void togglePip();
    } else if (action === 'volUp' || action === 'volDown') {
      const next =
        action === 'volUp' ? Math.min(100, volume + 10) : Math.max(0, volume - 10);
      if (videoRef.current && !isYouTube) {
        videoRef.current.muted = false;
        setMuted(false);
        videoRef.current.volume = next / 100;
      }
      onVolumeChange?.(next);
      flashVolumeOsd(`VOL ${next}%`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remoteActionSignal]);

  const handleRetry = () => {
    setErrorMsg(null);
    setLoading(true);
    setRetryNonce((n) => n + 1);
  };

  return (
    <div
      ref={playerContainerRef}
      className="theme-preserve-dark flex flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-[#050810] shadow-2xl"
    >
      <div className="relative aspect-video w-full bg-black">
        {isYouTube && youtubeEmbedUrl ? (
          <iframe
            key={`${youtubeEmbedUrl}-${retryNonce}`}
            src={youtubeEmbedUrl}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            onLoad={() => setLoading(false)}
            onError={() => {
              setLoading(false);
              setErrorMsg('YouTube Live embed could not be loaded. Retry or open directly.');
            }}
            className="h-full w-full border-0 bg-black"
          />
        ) : (
          <video
            ref={videoRef}
            controls
            playsInline
            crossOrigin="anonymous"
            poster={poster}
            muted={muted}
            className="h-full w-full bg-black object-contain"
          >
            {subtitleSrc && ccEnabled && (
              <track
                kind="subtitles"
                src={subtitleSrc}
                srcLang="en"
                label={subtitleLabel}
                default
              />
            )}
          </video>
        )}

        {isLive && !errorMsg && (
          <div className="pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-md border border-rose-500/40 bg-slate-950/80 px-2.5 py-1 backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-rose-300">
              LIVE
            </span>
          </div>
        )}

        {/* TV Remote Numeric Channel-Dial Buffer OSD (e.g. CH 102_) */}
        {numericDialBuffer && (
          <div className="pointer-events-none absolute right-4 top-4 z-20 rounded-lg border border-amber-400/70 bg-slate-950/90 px-4 py-2 shadow-xl backdrop-blur-md">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
              Direct Channel Tune
            </div>
            <div className="font-mono text-2xl font-bold tracking-widest text-white tabular-nums">
              CH {numericDialBuffer}_
            </div>
          </div>
        )}

        {/* Remote Volume / Play-Pause Mini OSD */}
        {volumeOsdText && !numericDialBuffer && (
          <div className="pointer-events-none absolute right-4 top-4 z-20 rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-1.5 font-mono text-xs font-bold text-amber-300 shadow-lg backdrop-blur-md tabular-nums">
            {volumeOsdText}
          </div>
        )}

        {/* TV Set-Top-Box Broadcast Channel & EPG OSD Banner */}
        {showOsd && osdBanner && !errorMsg && (
          <div className="pointer-events-none absolute inset-x-3 bottom-12 z-20 flex items-center justify-between gap-4 rounded-xl border border-amber-400/35 bg-slate-950/90 px-4 py-3 shadow-2xl backdrop-blur-md">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-11 min-w-[3.2rem] items-center justify-center rounded-lg border border-amber-400/40 bg-amber-400/15 px-2 font-mono text-base font-bold text-amber-300 tabular-nums">
                {osdBanner.channelNo}
              </div>
              <div className="min-w-0">
                <div className="truncate font-display text-sm font-bold text-white">
                  {osdBanner.name}
                </div>
                <div className="truncate text-[11px] text-slate-300">
                  Now: {osdBanner.currentProgram || 'Live Broadcast'}
                  {osdBanner.nextProgram ? ` · Next: ${osdBanner.nextProgram}` : ''}
                </div>
              </div>
            </div>
            <div className="hidden shrink-0 text-right font-mono text-[11px] text-amber-200 sm:block">
              <div>{osdBanner.category}</div>
              <div className="text-slate-400">{osdBanner.quality}</div>
            </div>
          </div>
        )}

        {loading && !errorMsg && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/70 text-slate-200 backdrop-blur-[2px]">
            <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
            <span className="mt-2.5 text-xs font-medium text-slate-300">
              {isYouTube
                ? 'Connecting to YouTube Live Stream...'
                : `Buffering ${isLive ? 'Live Stream' : 'Media'}...`}
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/95 p-6 text-center backdrop-blur-md">
            <Radio className="h-9 w-9 text-amber-400" />
            <p className="mt-3 font-display text-base font-bold text-white">
              Stream Offline / Unavailable
            </p>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-300">{errorMsg}</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
              {fallbackDirectUrl && (
                <a
                  href={fallbackDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-amber-400/60"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Direct Stream
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 bg-slate-950/90 px-4 py-2.5 text-xs backdrop-blur-md">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {isLive && (
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-rose-400">
                LIVE
              </span>
            )}
            <span className="truncate font-display font-bold text-white">{title}</span>
          </div>
          {subtitle && <p className="truncate text-[11px] text-slate-400">{subtitle}</p>}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isYouTube && (
            <>
              <button
                type="button"
                onClick={toggleMute}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-amber-400/50"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                <span>{muted ? 'Unmute' : 'Audio'}</span>
              </button>
              <button
                type="button"
                onClick={togglePlayPause}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-amber-400/50"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={cycleQualityMode}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-amber-300 transition-colors hover:border-amber-400/50"
                title="Switch Stream Quality (Auto / 1080p / 720p / 480p)"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{effectiveQuality}</span>
              </button>
              {subtitleSrc && (
                <button
                  type="button"
                  onClick={() => setCcEnabled((v) => !v)}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                    ccEnabled
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                  }`}
                  title="Toggle Subtitles (CC)"
                >
                  <Captions className="h-3.5 w-3.5" />
                  <span>CC</span>
                </button>
              )}
              {typeof document !== 'undefined' && document.pictureInPictureEnabled && (
                <button
                  type="button"
                  onClick={() => void togglePip()}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                    isPip
                      ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                      : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400/50'
                  }`}
                  title="Picture-in-Picture (Key: P)"
                >
                  <PictureInPicture2 className="h-3.5 w-3.5" />
                  <span>PiP</span>
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-amber-400/50"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen (Key: F)'}
          >
            {isFullscreen ? (
              <Minimize className="h-3.5 w-3.5" />
            ) : (
              <Maximize className="h-3.5 w-3.5" />
            )}
            <span>{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
          </button>
          {fallbackDirectUrl && (
            <a
              href={fallbackDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-amber-400/50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Direct</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
