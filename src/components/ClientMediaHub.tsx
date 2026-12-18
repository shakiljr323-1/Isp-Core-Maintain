import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Captions,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Film,
  FolderDown,
  Gauge,
  HardDrive,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Router,
  Search,
  Server,
  Settings,
  Star,
  Trash2,
  Tv,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { ispApi } from '../api/client';
import {
  LiveTvChannelItem,
  LiveTvServerConfig,
  MediaAccessStatus,
  MediaCatalogItem,
  MediaItemCategory,
  MediaQualityLabel,
  MediaServerConfig,
  MediaServerEngine,
  MediaSyncSourceType,
  Subscriber,
} from '../types';
import { HlsVideoPlayer } from './HlsVideoPlayer';
import { LiveTvHub } from './LiveTvHub';

interface ClientMediaHubProps {
  token: string;
  subscriber?: Subscriber;
  mediaServer: MediaServerConfig;
  mediaCatalog: MediaCatalogItem[];
  mediaAccess: MediaAccessStatus;
  liveTvServer?: LiveTvServerConfig;
  liveTvChannels?: LiveTvChannelItem[];
  variant: 'card' | 'full';
  canManage?: boolean;
  onOpenPayBill?: (userId: string) => void;
  onOpenFullHub?: () => void;
  onOpenLiveTv?: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

const POSTER_PRESETS = [
  { label: 'Orbital Horizon (Sci-Fi)', url: '/media/poster_orbital_horizon.jpg' },
  { label: 'Dhaka After Rain (Noir)', url: '/media/poster_dhaka_noir.jpg' },
  { label: 'Velvet Vault (Heist)', url: '/media/poster_crimson_heist.jpg' },
  { label: 'Peaks of Silence (4K Nature)', url: '/media/poster_alpine_echo.jpg' },
  { label: 'Iron Dynasty (Historical)', url: '/media/poster_shogun_blade.jpg' },
  { label: 'Starlight Express (Anime)', url: '/media/poster_starlight_drift.jpg' },
];

function isSafeMediaHref(url: string | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'ftp:';
  } catch {
    return false;
  }
}

interface PosterArtworkProps {
  src: string;
  title: string;
  type: MediaItemCategory;
  className?: string;
}

const PosterArtwork: React.FC<PosterArtworkProps> = ({ src, title, type, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 p-4 text-center ${className}`}
      >
        {type === 'Series' ? (
          <Tv className="h-8 w-8 text-slate-500" />
        ) : (
          <Film className="h-8 w-8 text-slate-500" />
        )}
        <span className="mt-2 line-clamp-2 font-display text-xs font-semibold text-slate-300">
          {title}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${title} cinema poster`}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={`h-full w-full object-cover ${className}`}
    />
  );
};

export const ClientMediaHub: React.FC<ClientMediaHubProps> = ({
  token,
  subscriber,
  mediaServer,
  mediaCatalog,
  mediaAccess,
  liveTvServer,
  liveTvChannels,
  variant,
  canManage = false,
  onOpenPayBill,
  onOpenFullHub,
  onOpenLiveTv,
  onRefresh,
  onToast,
}) => {
  const [nocTab, setNocTab] = useState<'ftp-movies' | 'live-tv' | 'mikrotik-script'>('ftp-movies');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'Movie' | 'Series' | '4K'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTitle, setSelectedTitle] = useState<MediaCatalogItem | null>(null);
  const [probing, setProbing] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(canManage);

  // NOC / Admin config state
  const [cfgName, setCfgName] = useState(mediaServer.serverName);
  const [cfgEngine, setCfgEngine] = useState<MediaServerEngine>(mediaServer.engine);
  const [cfgSyncSource, setCfgSyncSource] = useState<MediaSyncSourceType>(
    mediaServer.syncSourceType || 'Jellyfin API'
  );
  const [cfgServerUrl, setCfgServerUrl] = useState(mediaServer.serverUrl || 'https://media.alobd.net');
  const [cfgFtpUrl, setCfgFtpUrl] = useState(mediaServer.ftpUrl || 'https://ftp.alobd.net/movies');
  const [cfgStatus, setCfgStatus] = useState<'Online' | 'Offline'>(mediaServer.status);
  const [cfgBoostMbps, setCfgBoostMbps] = useState(String(mediaServer.bdixBoostMbps));
  const [cfgTagline, setCfgTagline] = useState(mediaServer.bdixTagline);
  const [cfgServerIp, setCfgServerIp] = useState(mediaServer.serverIpOrCidr || '103.133.200.10/32');
  const [cfgBypassList, setCfgBypassList] = useState(
    mediaServer.mikrotikBypassListName || 'BDIX_FTP_MEDIA_SERVERS'
  );
  const [cfgApiKey, setCfgApiKey] = useState('');
  const [rawSyncDump, setRawSyncDump] = useState('');
  const [showPasteSync, setShowPasteSync] = useState(false);
  const [syncingCatalog, setSyncingCatalog] = useState(false);
  const [savingCfg, setSavingCfg] = useState(false);

  // MikroTik Script state
  const [mikrotikScript, setMikrotikScript] = useState('');
  const [loadingScript, setLoadingScript] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  // Add catalog item state
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<MediaItemCategory>('Movie');
  const [newYear, setNewYear] = useState('2026');
  const [newGenre, setNewGenre] = useState('Action · Thriller');
  const [newQuality, setNewQuality] = useState<MediaQualityLabel>('4K UHD');
  const [newFileSize, setNewFileSize] = useState('8.4 GB');
  const [newDuration, setNewDuration] = useState('2h 06m');
  const [newLanguage, setNewLanguage] = useState('English · Dual Audio');
  const [newPosterUrl, setNewPosterUrl] = useState(POSTER_PRESETS[0].url);
  const [newWatchUrl, setNewWatchUrl] = useState(mediaServer.serverUrl || 'https://media.alobd.net');
  const [newDownloadUrl, setNewDownloadUrl] = useState(mediaServer.ftpUrl || 'https://ftp.alobd.net/movies');
  const [newSynopsis, setNewSynopsis] = useState('');
  const [addingItem, setAddingItem] = useState(false);

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [spotlightPaused, setSpotlightPaused] = useState(false);
  const [subtitleSrc, setSubtitleSrc] = useState('');
  const [subtitleLabel, setSubtitleLabel] = useState('English / Bangla');

  const handleLoadSubtitleFile = async (file: File | null) => {
    if (!file) return;
    const raw = await file.text();
    const isSrt = file.name.toLowerCase().endsWith('.srt') || !raw.trimStart().startsWith('WEBVTT');
    const vttBody = isSrt
      ? `WEBVTT\n\n${raw.replace(/\r+/g, '').replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2')}`
      : raw;
    const blob = new Blob([vttBody], { type: 'text/vtt' });
    const url = URL.createObjectURL(blob);
    setSubtitleSrc(url);
    setSubtitleLabel(file.name.replace(/\.(srt|vtt)$/i, ''));
  };

  const CONTINUE_STORAGE_KEY = 'fibercore_media_continue_watching_v1';
  const [continueIds, setContinueIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(CONTINUE_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });

  const spotlightItems = useMemo(() => mediaCatalog.slice(0, 5), [mediaCatalog]);

  useEffect(() => {
    if (spotlightPaused || spotlightItems.length <= 1) return;
    const timer = window.setInterval(() => {
      setSpotlightIndex((prev) => (prev + 1) % spotlightItems.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [spotlightPaused, spotlightItems.length]);

  const recordWatchedTitle = (item: MediaCatalogItem) => {
    setSelectedTitle(item);
    setContinueIds((prev) => {
      const next = [item.id, ...prev.filter((id) => id !== item.id)].slice(0, 6);
      try {
        localStorage.setItem(CONTINUE_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  };

  const clearContinueWatching = () => {
    setContinueIds([]);
    try {
      localStorage.removeItem(CONTINUE_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const continueItems = useMemo(() => {
    const byId = new Map(mediaCatalog.map((item) => [item.id, item]));
    return continueIds
      .map((id, idx) => {
        const found = byId.get(id);
        return found ? { item: found, progressPct: Math.max(22, 84 - idx * 14) } : null;
      })
      .filter((x): x is { item: MediaCatalogItem; progressPct: number } => Boolean(x));
  }, [continueIds, mediaCatalog]);

  const isServerOnline = mediaServer.enabled && mediaServer.status === 'Online';
  const isBillingLocked = !canManage && !mediaAccess.allowed;
  const canLaunchPortal = !isBillingLocked && isServerOnline && isSafeMediaHref(mediaServer.serverUrl);
  const canLaunchFtp = !isBillingLocked && isServerOnline && isSafeMediaHref(mediaServer.ftpUrl);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mediaCatalog.filter((item) => {
      if (categoryFilter === 'Movie' && item.type !== 'Movie') return false;
      if (categoryFilter === 'Series' && item.type !== 'Series') return false;
      if (categoryFilter === '4K' && item.quality !== '4K UHD' && item.quality !== 'HDR10') return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.genre.toLowerCase().includes(q) ||
        item.language.toLowerCase().includes(q) ||
        String(item.year).includes(q)
      );
    });
  }, [mediaCatalog, categoryFilter, searchQuery]);

  const scrollCarousel = (direction: 'left' | 'right') => {
    if (!carouselRef.current) return;
    const offset = direction === 'left' ? -340 : 340;
    carouselRef.current.scrollBy({ left: offset, behavior: 'smooth' });
  };

  const handleProbeServer = async () => {
    setProbing(true);
    try {
      const res = await ispApi.probeMediaServer(token);
      onToast(res.message);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to probe media server.');
    } finally {
      setProbing(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCfg(true);
    try {
      const boostNum = Number(cfgBoostMbps) || 100;
      const res = await ispApi.updateMediaServerConfig(token, {
        serverName: cfgName.trim(),
        engine: cfgEngine,
        syncSourceType: cfgSyncSource,
        serverUrl: cfgServerUrl.trim(),
        ftpUrl: cfgFtpUrl.trim(),
        status: cfgStatus,
        bdixBoostMbps: boostNum,
        bdixTagline: cfgTagline.trim() || `Up to ${boostNum} Mbps Buffer-Free Local Streaming`,
        serverIpOrCidr: cfgServerIp.trim(),
        mikrotikBypassListName: cfgBypassList.trim(),
        apiKey: cfgApiKey.trim() || undefined,
      });
      setCfgApiKey('');
      onToast(res.message);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update media server configuration.');
    } finally {
      setSavingCfg(false);
    }
  };

  const handleSyncCatalog = async () => {
    setSyncingCatalog(true);
    try {
      const res = await ispApi.syncMediaServerCatalog(token, {
        sourceType: cfgSyncSource,
        serverUrl: cfgServerUrl.trim(),
        ftpUrl: cfgFtpUrl.trim(),
        apiKey: cfgApiKey.trim() || undefined,
        rawDumpText: rawSyncDump.trim() || undefined,
      });
      setRawSyncDump('');
      onToast(res.message);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Catalog auto-sync failed.');
    } finally {
      setSyncingCatalog(false);
    }
  };

  const handleLoadMikrotikScript = async () => {
    setNocTab('mikrotik-script');
    setLoadingScript(true);
    try {
      const res = await ispApi.getMediaTvMikrotikScript(token);
      setMikrotikScript(res.script);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to generate MikroTik script.');
    } finally {
      setLoadingScript(false);
    }
  };

  const handleCopyMikrotikScript = async () => {
    if (!mikrotikScript) return;
    try {
      await navigator.clipboard.writeText(mikrotikScript);
      setCopiedScript(true);
      onToast('MikroTik BDIX FTP & Live TV script copied.');
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      onToast('Clipboard unavailable; copy script manually.');
    }
  };

  const handleAddCatalogItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setAddingItem(true);
    try {
      const res = await ispApi.addMediaCatalogItem(token, {
        title: newTitle.trim(),
        type: newType,
        year: Number(newYear) || 2026,
        genre: newGenre.trim(),
        rating: '8.5',
        quality: newQuality,
        fileSize: newFileSize.trim(),
        duration: newDuration.trim(),
        language: newLanguage.trim(),
        posterUrl: newPosterUrl.trim(),
        synopsis: newSynopsis.trim(),
        watchUrl: newWatchUrl.trim(),
        downloadUrl: newDownloadUrl.trim(),
        featured: true,
      });
      setNewTitle('');
      setNewSynopsis('');
      onToast(res.message);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to publish title.');
    } finally {
      setAddingItem(false);
    }
  };

  const handleDeleteItem = async (id: string, title: string) => {
    try {
      await ispApi.deleteMediaCatalogItem(token, id);
      onToast(`Removed "${title}" from Media Showcase.`);
      if (selectedTitle?.id === id) setSelectedTitle(null);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to delete title.');
    }
  };

  const renderBillingLockNotice = () => {
    if (!isBillingLocked) return null;
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-rose-500/35 bg-rose-950/35 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/15 text-rose-300">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <p className="font-display text-sm font-semibold text-rose-100">
              {mediaAccess.notice || 'Renew Package to Unlock FTP/Movie Server'}
            </p>
            <p className="mt-0.5 text-xs text-rose-200/80">
              {mediaAccess.detail}
            </p>
          </div>
        </div>
        {subscriber && onOpenPayBill && (
          <button
            type="button"
            onClick={() => onOpenPayBill(subscriber.userId)}
            className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-rose-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-400"
          >
            <CreditCard className="h-3.5 w-3.5" />
            Renew Package Now
          </button>
        )}
      </div>
    );
  };

  const renderServerOfflineNotice = () => {
    if (isBillingLocked || isServerOnline) return null;
    return (
      <div className="flex items-center gap-3 rounded-xl border border-amber-500/35 bg-amber-950/30 px-4 py-3">
        <WifiOff className="h-4 w-4 shrink-0 text-amber-300" />
        <p className="text-xs text-amber-100">
          {mediaServer.serverName} is currently offline for local cache maintenance. Direct streaming and FTP downloads will resume automatically once back online.
        </p>
      </div>
    );
  };

  const renderActionButtons = (item: MediaCatalogItem, compact = false) => {
    const watchHref = !isBillingLocked && isServerOnline && isSafeMediaHref(item.watchUrl) ? item.watchUrl : '';
    const downloadHref = !isBillingLocked && isServerOnline && isSafeMediaHref(item.downloadUrl) ? item.downloadUrl : '';

    if (isBillingLocked) {
      return (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled
            title="Renew Package to Unlock FTP/Movie Server"
            className="inline-flex cursor-not-allowed items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-2 text-xs font-medium text-slate-500"
          >
            <Lock className="h-3.5 w-3.5" />
            Watch Now
          </button>
          <button
            type="button"
            disabled
            title="Renew Package to Unlock FTP/Movie Server"
            className="inline-flex cursor-not-allowed items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-2 text-xs font-medium text-slate-500"
          >
            <Lock className="h-3.5 w-3.5" />
            {compact ? 'Download' : 'Direct Download'}
          </button>
        </div>
      );
    }

    if (!isServerOnline) {
      return (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled
            className="inline-flex cursor-not-allowed items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-2 text-xs font-medium text-slate-500"
          >
            <WifiOff className="h-3.5 w-3.5" />
            Offline
          </button>
          <button
            type="button"
            disabled
            className="inline-flex cursor-not-allowed items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-2 text-xs font-medium text-slate-500"
          >
            <Download className="h-3.5 w-3.5" />
            Offline
          </button>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => recordWatchedTitle(item)}
          className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-cyan-500 px-2.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          Watch Now
        </button>
        {downloadHref ? (
          <a
            href={downloadHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-200"
          >
            <Download className="h-3.5 w-3.5" />
            {compact ? 'Download' : 'Direct Download'}
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="inline-flex cursor-not-allowed items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs font-medium text-slate-500"
          >
            <Download className="h-3.5 w-3.5" />
            {compact ? 'Download' : 'Direct Download'}
          </button>
        )}
        {!watchHref && <span className="sr-only">Stream link unavailable</span>}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {canManage && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0b1222] px-4 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setNocTab('ftp-movies')}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                nocTab === 'ftp-movies'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Film className="h-3.5 w-3.5" />
              <span>FTP &amp; Movie Server</span>
            </button>
            <button
              type="button"
              onClick={() => setNocTab('live-tv')}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                nocTab === 'live-tv'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Tv className="h-3.5 w-3.5" />
              <span>Live TV (IPTV) Server</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLoadMikrotikScript()}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                nocTab === 'mikrotik-script'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Router className="h-3.5 w-3.5" />
              <span>MikroTik BDIX &amp; Access Script</span>
            </button>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            Managed by: {mediaServer.managedByTeam || 'NOC Operations Team'}
          </span>
        </div>
      )}

      {canManage && nocTab === 'live-tv' && liveTvServer && (
        <LiveTvHub
          token={token}
          liveTvServer={liveTvServer}
          liveTvChannels={liveTvChannels || []}
          mediaAccess={mediaAccess}
          canManage={canManage}
          onRefresh={onRefresh}
          onToast={onToast}
        />
      )}

      {canManage && nocTab === 'mikrotik-script' && (
        <section className="space-y-4 rounded-xl border border-slate-800 bg-[#0b1222] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <h3 className="flex items-center gap-2 font-display text-base font-bold text-white">
                <Router className="h-4 w-4 text-cyan-400" />
                MikroTik RouterOS v7 BDIX FTP &amp; Live TV Integration Script
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Paste into Core MikroTik Terminal to enable BDIX speed boost, Static DNS, and subscriber-only access control.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleLoadMikrotikScript()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingScript ? 'animate-spin' : ''}`} />
                Regenerate
              </button>
              <button
                type="button"
                onClick={() => void handleCopyMikrotikScript()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
              >
                {copiedScript ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedScript ? 'Copied' : 'Copy RouterOS Script'}
              </button>
            </div>
          </div>
          <pre className="max-h-[460px] overflow-auto rounded-lg border border-slate-800 bg-[#060912] p-4 font-mono text-xs leading-relaxed text-emerald-300">
            {loadingScript ? 'Generating MikroTik RouterOS script...' : mikrotikScript}
          </pre>
        </section>
      )}

      {(!canManage || nocTab === 'ftp-movies') && (
      <>
      {/* Cinema & Live TV Auto-Sliding Spotlight Hero Banner */}
      {spotlightItems.length > 0 && (() => {
        const activeHero = spotlightItems[spotlightIndex % spotlightItems.length];
        const heroDownloadHref =
          !isBillingLocked && isServerOnline && isSafeMediaHref(activeHero.downloadUrl)
            ? activeHero.downloadUrl
            : undefined;
        return (
          <section
            onMouseEnter={() => setSpotlightPaused(true)}
            onMouseLeave={() => setSpotlightPaused(false)}
            className="theme-preserve-dark relative overflow-hidden rounded-2xl border border-amber-400/35 bg-[#070b14] shadow-[0_22px_50px_-14px_rgba(2,6,23,0.72)]"
          >
            <div className="relative min-h-[260px] sm:min-h-[300px] flex flex-col justify-end p-5 sm:p-7">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeHero.id}
                  initial={{ opacity: 0.25, scale: 1.03 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0.2 }}
                  transition={{ duration: 0.45 }}
                  className="pointer-events-none absolute inset-0"
                >
                  <img
                    src={activeHero.posterUrl}
                    alt={activeHero.title}
                    className="h-full w-full object-cover object-center opacity-45"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#060912] via-[#060912]/82 to-[#060912]/35" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060912] via-transparent to-[#060912]/40" />
                </motion.div>
              </AnimatePresence>

              {/* Top Row: Spotlight Label + Live TV Quick Jump + Carousel Arrows */}
              <div className="relative z-10 mb-auto flex flex-wrap items-center justify-between gap-2 pb-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/45 bg-black/50 backdrop-blur-md px-3 py-1 text-[11px] font-semibold text-amber-300">
                  <Film className="h-3.5 w-3.5" />
                  <span>Featured BDIX Spotlight</span>
                  <span className="text-slate-500">·</span>
                  <span className="font-mono text-emerald-300">{mediaServer.bdixBoostMbps} Mbps Local</span>
                </div>

                <div className="flex items-center gap-2">
                  {(onOpenLiveTv || (canManage && liveTvServer)) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenLiveTv) onOpenLiveTv();
                        else setNocTab('live-tv');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/50 bg-rose-500/20 backdrop-blur-md px-3 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-500/35 transition cursor-pointer"
                    >
                      <Tv className="h-3.5 w-3.5 text-rose-300" />
                      <span>Switch to Live TV</span>
                    </button>
                  )}
                  {spotlightItems.length > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setSpotlightIndex(
                            (prev) => (prev - 1 + spotlightItems.length) % spotlightItems.length
                          )
                        }
                        aria-label="Previous featured title"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white hover:border-amber-300 hover:text-amber-300 transition cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSpotlightIndex((prev) => (prev + 1) % spotlightItems.length)
                        }
                        aria-label="Next featured title"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white hover:border-amber-300 hover:text-amber-300 transition cursor-pointer"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Hero Title Details & Action Controls */}
              <div className="relative z-10 max-w-2xl space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span className="rounded-md bg-amber-400 px-2 py-0.5 font-bold text-slate-950">
                    {activeHero.quality}
                  </span>
                  <span className="text-slate-200">{activeHero.type}</span>
                  <span className="text-slate-500">·</span>
                  <span className="tabular-nums text-slate-200">{activeHero.year}</span>
                  <span className="text-slate-500">·</span>
                  <span className="tabular-nums text-slate-200">{activeHero.duration}</span>
                  <span className="text-slate-500">·</span>
                  <span className="inline-flex items-center gap-1 text-amber-300 tabular-nums">
                    <Star className="h-3.5 w-3.5 fill-current" />
                    {activeHero.rating}
                  </span>
                </div>

                <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  {activeHero.title}
                </h2>

                <p className="line-clamp-2 text-xs sm:text-sm leading-relaxed text-slate-200/90">
                  {activeHero.synopsis || `${activeHero.genre} · ${activeHero.language}`}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={isBillingLocked || !isServerOnline}
                      onClick={() => recordWatchedTitle(activeHero)}
                      className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 transition disabled:opacity-50 cursor-pointer"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>{isBillingLocked ? 'Pay Bill to Watch' : 'Watch Instant Stream'}</span>
                    </button>
                    {heroDownloadHref && (
                      <a
                        href={heroDownloadHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-black/50 backdrop-blur-md px-4 py-2.5 text-xs font-semibold text-white hover:border-amber-300 hover:text-amber-200 transition"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>FTP ({activeHero.fileSize})</span>
                      </a>
                    )}
                  </div>

                  {spotlightItems.length > 1 && (
                    <div className="flex items-center gap-1.5" role="tablist" aria-label="Spotlight slides">
                      {spotlightItems.map((slide, idx) => (
                        <button
                          key={slide.id}
                          type="button"
                          onClick={() => setSpotlightIndex(idx)}
                          aria-label={`View spotlight ${slide.title}`}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            idx === spotlightIndex % spotlightItems.length
                              ? 'w-7 bg-amber-400'
                              : 'w-2 bg-white/35 hover:bg-white/60'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        );
      })()}

      {/* Prominent Movie & FTP Server Hero Card */}
      <section className="overflow-hidden rounded-xl border border-slate-800 bg-[#0b1222]">
        <div className="flex flex-col gap-5 p-5 lg:flex-row lg:items-center lg:justify-between lg:p-6">
          <div className="min-w-0 space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${isServerOnline ? 'bg-emerald-400' : 'bg-rose-500'}`}
                />
                {isServerOnline ? 'Server Online' : 'Server Offline'}
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-slate-400">{mediaServer.engine} + BDIX FTP</span>
              {isServerOnline && (
                <>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono text-slate-400 tabular-nums">
                    {mediaServer.latencyMs} ms local ping
                  </span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono text-slate-400 tabular-nums">
                    {mediaServer.activeStreams} active streams
                  </span>
                </>
              )}
            </div>

            <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
              {mediaServer.serverName}
            </h2>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-cyan-300">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Zap className="h-4 w-4 shrink-0 text-cyan-400" />
                {mediaServer.bdixTagline}
              </span>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                {mediaServer.totalTitles.toLocaleString()} titles · {mediaServer.storageTb} TB Local Cache
              </span>
            </div>
          </div>

          {/* Primary Launch & Controls */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {canLaunchPortal ? (
              <a
                href={mediaServer.serverUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-cyan-400"
              >
                <Play className="h-4 w-4 fill-current" />
                Launch Movie Portal
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <button
                type="button"
                disabled
                title={
                  isBillingLocked
                    ? 'Renew Package to Unlock FTP/Movie Server'
                    : 'Media server is currently offline'
                }
                className="inline-flex cursor-not-allowed items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-500"
              >
                {isBillingLocked ? <Lock className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
                Launch Movie Portal
              </button>
            )}

            {canLaunchFtp ? (
              <a
                href={mediaServer.ftpUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-200"
              >
                <FolderDown className="h-4 w-4 text-cyan-400" />
                Open FTP Server
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex cursor-not-allowed items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-800 bg-slate-900/60 px-3.5 py-2.5 text-xs font-medium text-slate-500"
              >
                <FolderDown className="h-4 w-4" />
                FTP Locked
              </button>
            )}

            {variant === 'card' && onOpenLiveTv && (
              <button
                type="button"
                onClick={onOpenLiveTv}
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-500/40 bg-amber-500/15 px-3.5 py-2.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/25"
              >
                <Tv className="h-3.5 w-3.5" />
                Watch Live TV
              </button>
            )}

            {variant === 'card' && onOpenFullHub && (
              <button
                type="button"
                onClick={onOpenFullHub}
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-[#101a30] px-3.5 py-2.5 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-500"
              >
                Browse All Titles
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}

            {variant === 'full' && (
              <button
                type="button"
                onClick={handleProbeServer}
                disabled={probing}
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-[#101a30] px-3 py-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${probing ? 'animate-spin' : ''}`} />
                Check Status
              </button>
            )}

            {canManage && (
              <button
                type="button"
                onClick={() => setShowAdminPanel((v) => !v)}
                className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                  showAdminPanel
                    ? 'border-cyan-500 bg-cyan-500/15 text-cyan-300'
                    : 'border-slate-700 bg-[#101a30] text-slate-200 hover:border-slate-500'
                }`}
              >
                <Settings className="h-3.5 w-3.5" />
                Server Settings
              </button>
            )}
          </div>
        </div>

        {/* Billing Lock or Server Offline Bar */}
        {(isBillingLocked || !isServerOnline) && (
          <div className="border-t border-slate-800/80 bg-[#080e1b] px-5 py-4 lg:px-6">
            {renderBillingLockNotice()}
            {renderServerOfflineNotice()}
          </div>
        )}

        {/* BDIX Speed & Entitlement Strip */}
        <div className="grid grid-cols-2 divide-x divide-y divide-slate-800/80 border-t border-slate-800/80 bg-[#090f1d] sm:grid-cols-4 sm:divide-y-0">
          <div className="px-5 py-3">
            <div className="text-[11px] text-slate-400">BDIX / FTP Speed Boost</div>
            <div className="mt-0.5 font-mono text-sm font-bold text-emerald-400 tabular-nums">
              {mediaServer.bdixBoostMbps} Mbps Local
            </div>
          </div>
          <div className="px-5 py-3">
            <div className="text-[11px] text-slate-400">Media Access Status</div>
            <div
              className={`mt-0.5 font-mono text-sm font-bold ${
                isBillingLocked
                  ? 'text-rose-400'
                  : isServerOnline
                    ? 'text-cyan-300'
                    : 'text-amber-300'
              }`}
            >
              {isBillingLocked
                ? `Locked (${mediaAccess.billingState})`
                : isServerOnline
                  ? 'Unlocked · Active'
                  : 'Maintenance'}
            </div>
          </div>
          <div className="px-5 py-3">
            <div className="text-[11px] text-slate-400">Media Platform</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-slate-200">
              {mediaServer.engine} + Direct FTP
            </div>
          </div>
          <div className="px-5 py-3">
            <div className="text-[11px] text-slate-400">Local Storage Vault</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-slate-200 tabular-nums">
              {mediaServer.storageTb} TB · {mediaServer.totalTitles.toLocaleString()} items
            </div>
          </div>
        </div>
      </section>

      {/* NOC Server Config, Live Auto-Sync & Catalog Publisher */}
      {canManage && showAdminPanel && (
        <section className="grid grid-cols-1 gap-6 rounded-xl border border-slate-800 bg-[#0b1222] p-5 lg:grid-cols-2">
          <form onSubmit={handleSaveConfig} className="space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-white">
                <Server className="h-4 w-4 text-cyan-400" />
                FTP &amp; Movie Server Configuration
              </h3>
              <span className="font-mono text-[11px] text-slate-400">NOC Team Managed</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Server Display Name</label>
                <input
                  type="text"
                  value={cfgName}
                  onChange={(e) => setCfgName(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-500"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Engine &amp; Live Status</label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={cfgEngine}
                    onChange={(e) => setCfgEngine(e.target.value as MediaServerEngine)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 outline-none focus:border-cyan-500"
                  >
                    <option value="Jellyfin">Jellyfin</option>
                    <option value="Plex">Plex</option>
                    <option value="Emby">Emby</option>
                    <option value="BDIX FTP">BDIX FTP</option>
                  </select>
                  <select
                    value={cfgStatus}
                    onChange={(e) => setCfgStatus(e.target.value as 'Online' | 'Offline')}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 outline-none focus:border-cyan-500"
                  >
                    <option value="Online">Online</option>
                    <option value="Offline">Offline</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Jellyfin / Movie Portal URL</label>
                <input
                  type="url"
                  value={cfgServerUrl}
                  onChange={(e) => setCfgServerUrl(e.target.value)}
                  placeholder="https://media.alobd.net"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-500"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Direct BDIX FTP URL</label>
                <input
                  type="url"
                  value={cfgFtpUrl}
                  onChange={(e) => setCfgFtpUrl(e.target.value)}
                  placeholder="https://ftp.alobd.net/movies"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-500"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Catalog Sync Mode</label>
                <select
                  value={cfgSyncSource}
                  onChange={(e) => setCfgSyncSource(e.target.value as MediaSyncSourceType)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 outline-none focus:border-cyan-500"
                >
                  <option value="Jellyfin API">Jellyfin API</option>
                  <option value="Emby API">Emby API</option>
                  <option value="Nginx Autoindex">Nginx Autoindex</option>
                  <option value="FTP Directory">FTP Directory</option>
                  <option value="Manual">Manual Only</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  API Key {mediaServer.hasApiKey ? `(${mediaServer.apiKeyMasked})` : '(Optional)'}
                </label>
                <input
                  type="password"
                  value={cfgApiKey}
                  onChange={(e) => setCfgApiKey(e.target.value)}
                  placeholder={mediaServer.hasApiKey ? 'Saved on server' : 'Jellyfin/Emby token'}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Server IP / CIDR</label>
                <input
                  type="text"
                  value={cfgServerIp}
                  onChange={(e) => setCfgServerIp(e.target.value)}
                  placeholder="103.133.200.10/32"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-slate-400">BDIX Boost (Mbps)</label>
                <input
                  type="number"
                  min={10}
                  max={10000}
                  value={cfgBoostMbps}
                  onChange={(e) => setCfgBoostMbps(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">MikroTik Address-List</label>
                <input
                  type="text"
                  value={cfgBypassList}
                  onChange={(e) => setCfgBypassList(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Speed Boost Tagline</label>
                <input
                  type="text"
                  value={cfgTagline}
                  onChange={(e) => setCfgTagline(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            {showPasteSync && (
              <div className="space-y-2 rounded-lg border border-slate-700 bg-slate-950 p-3">
                <label className="block text-[11px] font-medium text-slate-300">
                  Paste Nginx Autoindex JSON/HTML, file list, or Jellyfin JSON (for private LAN servers):
                </label>
                <textarea
                  rows={3}
                  value={rawSyncDump}
                  onChange={(e) => setRawSyncDump(e.target.value)}
                  placeholder={'[{"name":"Dune.Part.Two.2024.2160p.mkv","type":"file","size":15032385536}]\nor paste filenames line by line'}
                  className="w-full rounded-md border border-slate-800 bg-[#060912] px-2.5 py-2 font-mono text-[11px] text-slate-100"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={savingCfg}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
              >
                <Gauge className="h-3.5 w-3.5" />
                {savingCfg ? 'Saving Settings...' : 'Save Server Configuration'}
              </button>

              <button
                type="button"
                disabled={syncingCatalog}
                onClick={() => void handleSyncCatalog()}
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncingCatalog ? 'animate-spin' : ''}`} />
                {syncingCatalog ? 'Syncing Catalog...' : `Sync via ${cfgSyncSource}`}
              </button>

              <button
                type="button"
                onClick={() => setShowPasteSync((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white"
              >
                {showPasteSync ? 'Hide LAN Paste' : 'LAN Index Paste'}
              </button>
            </div>

            {mediaServer.lastProbeDetail && (
              <p className="text-[11px] text-slate-400">
                Probe status: <span className="font-mono text-slate-200">{mediaServer.lastProbeDetail}</span>
              </p>
            )}
          </form>

          <form onSubmit={handleAddCatalogItem} className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-white">
                <Plus className="h-4 w-4 text-emerald-400" />
                Publish Movie or Series to Showcase
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  {
                    label: 'Sci-Fi 4K',
                    title: 'Orbital Horizon (2026)',
                    type: 'Movie' as MediaItemCategory,
                    year: '2026',
                    quality: '4K UHD' as MediaQualityLabel,
                    size: '5.8 GB',
                    duration: '2h 18m',
                    genre: 'Sci-Fi · Thriller · EN/BN Sub',
                    poster: '/media/poster_orbital_horizon.jpg',
                  },
                  {
                    label: 'Dhaka Noir',
                    title: 'Dhaka After Rain',
                    type: 'Series' as MediaItemCategory,
                    year: '2026',
                    quality: '1080p WEB-DL' as MediaQualityLabel,
                    size: '3.2 GB',
                    duration: '8 Episodes',
                    genre: 'Crime Noir · Bengali Original',
                    poster: '/media/poster_dhaka_noir.jpg',
                  },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setNewTitle(preset.title);
                      setNewType(preset.type);
                      setNewYear(preset.year);
                      setNewQuality(preset.quality);
                      setNewFileSize(preset.size);
                      setNewDuration(preset.duration);
                      setNewGenre(preset.genre);
                      setNewPosterUrl(preset.poster);
                    }}
                    className="rounded border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
                  >
                    Auto-Fill: {preset.label}
                  </button>
                ))}
                <span className="font-mono text-[11px] text-slate-400">{mediaCatalog.length} Featured</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-slate-400">Title</label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., Dune: Messiah"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-500"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Type</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as MediaItemCategory)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 outline-none focus:border-cyan-500"
                >
                  <option value="Movie">Movie</option>
                  <option value="Series">Series</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Year</label>
                <input
                  type="number"
                  value={newYear}
                  onChange={(e) => setNewYear(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Quality</label>
                <select
                  value={newQuality}
                  onChange={(e) => setNewQuality(e.target.value as MediaQualityLabel)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-slate-100 outline-none focus:border-cyan-500"
                >
                  <option value="4K UHD">4K UHD</option>
                  <option value="HDR10">HDR10</option>
                  <option value="1080p BluRay">1080p BluRay</option>
                  <option value="1080p WEB-DL">1080p WEB-DL</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">File Size</label>
                <input
                  type="text"
                  value={newFileSize}
                  onChange={(e) => setNewFileSize(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Duration</label>
                <input
                  type="text"
                  value={newDuration}
                  onChange={(e) => setNewDuration(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Genre & Language</label>
                <input
                  type="text"
                  value={newGenre}
                  onChange={(e) => setNewGenre(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Poster Artwork</label>
                <select
                  value={newPosterUrl}
                  onChange={(e) => setNewPosterUrl(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 outline-none focus:border-cyan-500"
                >
                  {POSTER_PRESETS.map((p) => (
                    <option key={p.url} value={p.url}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Jellyfin Watch URL</label>
                <input
                  type="url"
                  value={newWatchUrl}
                  onChange={(e) => setNewWatchUrl(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-500"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Direct FTP Download URL</label>
                <input
                  type="url"
                  value={newDownloadUrl}
                  onChange={(e) => setNewDownloadUrl(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-500"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={addingItem}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              {addingItem ? 'Publishing...' : 'Add to Showcase'}
            </button>
          </form>
        </section>
      )}

      {/* Continue Watching Bar (Persisted per browser) */}
      {continueItems.length > 0 && !isBillingLocked && isServerOnline && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-400" />
              <h3 className="font-display text-base font-bold text-white">Continue Watching</h3>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                ({continueItems.length})
              </span>
            </div>
            <button
              type="button"
              onClick={clearContinueWatching}
              className="text-[11px] font-medium text-slate-400 hover:text-amber-300 transition cursor-pointer"
            >
              Clear History
            </button>
          </div>
          <div className="flex gap-3.5 overflow-x-auto pb-2 snap-x">
            {continueItems.map(({ item, progressPct }) => (
              <button
                key={`cw-${item.id}`}
                type="button"
                onClick={() => recordWatchedTitle(item)}
                className="group flex w-64 shrink-0 snap-start items-center gap-3 rounded-xl border border-slate-800 bg-[#0b1222] p-2.5 text-left transition-all hover:-translate-y-0.5 hover:border-amber-400/55 hover:shadow-[0_10px_24px_-8px_rgba(212,165,56,0.28)] cursor-pointer"
              >
                <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-slate-950">
                  <PosterArtwork src={item.posterUrl} title={item.title} type={item.type} />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Play className="h-4 w-4 fill-white text-white" />
                  </span>
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="truncate text-xs font-bold text-white group-hover:text-amber-300 transition-colors">
                    {item.title}
                  </div>
                  <div className="font-mono text-[10px] text-slate-400">
                    {item.quality} · {item.duration}
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-cyan-400"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Featured Latest Movies & Series Showcase */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-lg font-bold tracking-tight text-white">
              Latest Movies & Series Showcase
            </h3>
            <p className="text-xs text-slate-400">
              Instant local BDIX playback and direct FTP downloads — zero international bandwidth cap.
            </p>
          </div>

          {variant === 'card' ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollCarousel('left')}
                aria-label="Scroll featured titles left"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#0b1222] text-slate-300 hover:border-slate-600 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollCarousel('right')}
                aria-label="Scroll featured titles right"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#0b1222] text-slate-300 hover:border-slate-600 hover:text-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0b1222] p-1">
                {(
                  [
                    { id: 'all', label: 'All Titles' },
                    { id: 'Movie', label: 'Movies' },
                    { id: 'Series', label: 'Web Series' },
                    { id: '4K', label: '4K / HDR' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategoryFilter(tab.id)}
                    className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      categoryFilter === tab.id
                        ? 'bg-cyan-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search title, genre..."
                  className="w-48 rounded-lg border border-slate-800 bg-[#0b1222] py-2 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-500 sm:w-56"
                />
              </div>
            </div>
          )}
        </div>

        {/* Carousel Mode (Overview Card) vs Full Grid Mode (Media Hub Tab) */}
        {variant === 'card' ? (
          <div
            ref={carouselRef}
            className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory [scrollbar-width:thin]"
          >
            {mediaCatalog.map((item) => (
              <article
                key={item.id}
                className="group flex w-[238px] shrink-0 snap-start flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0b1222] transition-all duration-200 hover:-translate-y-1 hover:border-amber-400/55 hover:shadow-[0_16px_34px_-12px_rgba(212,165,56,0.28)]"
              >
                <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-950">
                  <PosterArtwork
                    src={item.posterUrl}
                    title={item.title}
                    type={item.type}
                    className="transition-transform duration-300 group-hover:scale-[1.06]"
                  />
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full border border-amber-300/70 bg-black/65 text-amber-300 shadow-lg backdrop-blur-sm">
                      <Play className="h-5 w-5 fill-current pl-0.5" />
                    </span>
                  </div>
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0b1222] via-[#0b1222]/65 to-transparent" />
                  <div className="absolute inset-x-3 bottom-2.5 flex items-center justify-between text-[11px] font-mono text-slate-200">
                    <span className="font-semibold text-cyan-300">{item.quality}</span>
                    <span className="inline-flex items-center gap-1 tabular-nums text-amber-300">
                      <Star className="h-3 w-3 fill-current" />
                      {item.rating}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                  <div>
                    <h4 className="truncate font-display text-sm font-bold text-white">
                      {item.title}
                    </h4>
                    <p className="mt-1 truncate text-xs text-slate-400">
                      <span>{item.type}</span>
                      <span className="mx-1.5 text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono tabular-nums">{item.year}</span>
                      <span className="mx-1.5 text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono tabular-nums">{item.fileSize}</span>
                    </p>
                  </div>
                  {renderActionButtons(item, true)}
                </div>
              </article>
            ))}
          </div>
        ) : filteredCatalog.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#0b1222] p-10 text-center">
            <Film className="mx-auto h-8 w-8 text-slate-600" />
            <p className="mt-2 font-display text-sm font-semibold text-slate-200">
              No titles match your filter
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Try clearing your search query or switching back to All Titles.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('all');
                setSearchQuery('');
              }}
              className="mt-4 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCatalog.map((item) => (
              <article
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0b1222] transition-all duration-200 hover:-translate-y-1 hover:border-amber-400/55 hover:shadow-[0_16px_34px_-12px_rgba(212,165,56,0.25)]"
              >
                <div className="flex gap-4 p-4">
                  <div className="relative aspect-[2/3] w-28 shrink-0 overflow-hidden rounded-lg bg-slate-950">
                    <PosterArtwork
                      src={item.posterUrl}
                      title={item.title}
                      type={item.type}
                      className="transition-transform duration-300 group-hover:scale-[1.06]"
                    />
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                      <Play className="h-5 w-5 fill-amber-300 text-amber-300" />
                    </div>
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="truncate font-display text-base font-bold text-white">
                          {item.title}
                        </h4>
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.id, item.title)}
                            title={`Remove ${item.title}`}
                            className="rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                        <span className="font-semibold text-cyan-300">{item.quality}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{item.year}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.type}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums text-amber-300">
                          <Star className="h-3 w-3 fill-current" />
                          {item.rating}
                        </span>
                      </div>

                      <p className="mt-1.5 text-xs text-slate-400">{item.genre}</p>
                      <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-300/90">
                        {item.synopsis}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-400 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-slate-500" />
                        {item.duration}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <HardDrive className="h-3 w-3 text-slate-500" />
                        {item.fileSize}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-800/80 bg-[#090f1d] px-4 py-3">
                  {renderActionButtons(item, false)}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Stream Launch Modal (when unlocked client clicks Watch Now) */}
      {selectedTitle && !isBillingLocked && isServerOnline && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="media-stream-dialog-title"
        >
          <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-700 bg-[#0b1222] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-xs font-mono text-cyan-300">
                  {mediaServer.serverName} · {mediaServer.bdixBoostMbps} Mbps BDIX Local Stream
                </p>
                <h3
                  id="media-stream-dialog-title"
                  className="truncate font-display text-lg font-bold text-white"
                >
                  {selectedTitle.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTitle(null)}
                aria-label="Close stream preview"
                className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/\.(mp4|mkv|webm|mov|m3u8)(\?|$)/i.test(selectedTitle.watchUrl || selectedTitle.downloadUrl) && (
                <div className="space-y-2.5">
                  <HlsVideoPlayer
                    src={
                      /\.(mp4|mkv|webm|mov|m3u8)(\?|$)/i.test(selectedTitle.watchUrl)
                        ? selectedTitle.watchUrl
                        : selectedTitle.downloadUrl
                    }
                    fallbackDirectUrl={selectedTitle.downloadUrl || selectedTitle.watchUrl}
                    title={selectedTitle.title}
                    subtitle={`${selectedTitle.quality} · ${selectedTitle.duration} · ${selectedTitle.fileSize}`}
                    poster={selectedTitle.posterUrl}
                    subtitleSrc={subtitleSrc.trim() || undefined}
                    subtitleLabel={subtitleLabel}
                  />
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/75 px-3 py-2 text-[11px] text-slate-300">
                    <Captions className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
                    <span className="font-semibold text-slate-200 shrink-0">Subtitles (.srt / .vtt):</span>
                    <input
                      type="url"
                      value={subtitleSrc.startsWith('blob:') ? '' : subtitleSrc}
                      onChange={(e) => setSubtitleSrc(e.target.value)}
                      placeholder="Paste .vtt subtitle URL..."
                      className="min-w-[160px] flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-100"
                    />
                    <label className="cursor-pointer rounded border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 font-semibold text-cyan-200 hover:bg-cyan-500/25">
                      <span>Load .SRT/.VTT File</span>
                      <input
                        type="file"
                        accept=".srt,.vtt,text/vtt"
                        className="hidden"
                        onChange={(e) => void handleLoadSubtitleFile(e.target.files?.[0] || null)}
                      />
                    </label>
                    {subtitleSrc && (
                      <button
                        type="button"
                        onClick={() => setSubtitleSrc('')}
                        className="text-rose-300 hover:underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-[140px_1fr]">
                <div className="mx-auto aspect-[2/3] w-36 overflow-hidden rounded-lg bg-slate-950 sm:mx-0 sm:w-full">
                  <PosterArtwork
                    src={selectedTitle.posterUrl}
                    title={selectedTitle.title}
                    type={selectedTitle.type}
                  />
                </div>

                <div className="flex flex-col justify-between space-y-4">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400">
                      <span className="font-semibold text-cyan-300">{selectedTitle.quality}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{selectedTitle.year}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedTitle.duration}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{selectedTitle.fileSize}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono text-amber-300 tabular-nums">
                        <Star className="h-3 w-3 fill-current" />
                        {selectedTitle.rating}
                      </span>
                    </div>

                    <p className="text-xs text-slate-400">
                      {selectedTitle.genre} · {selectedTitle.language}
                    </p>

                    <p className="text-sm leading-relaxed text-slate-200">{selectedTitle.synopsis}</p>

                    <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs text-slate-300">
                      Direct peering active ({mediaServer.latencyMs} ms ping). Streaming from local BDIX cache will not reduce your international internet speed.
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    {isSafeMediaHref(selectedTitle.watchUrl) && (
                      <a
                        href={selectedTitle.watchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Play on {mediaServer.engine}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {isSafeMediaHref(selectedTitle.downloadUrl) && (
                      <a
                        href={selectedTitle.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-100 hover:border-cyan-500/50 hover:text-cyan-200"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Direct FTP Download ({selectedTitle.fileSize})
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
};
