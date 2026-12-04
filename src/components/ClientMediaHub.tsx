import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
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
  MediaAccessStatus,
  MediaCatalogItem,
  MediaItemCategory,
  MediaQualityLabel,
  MediaServerConfig,
  MediaServerEngine,
  Subscriber,
} from '../types';

interface ClientMediaHubProps {
  token: string;
  subscriber?: Subscriber;
  mediaServer: MediaServerConfig;
  mediaCatalog: MediaCatalogItem[];
  mediaAccess: MediaAccessStatus;
  variant: 'card' | 'full';
  canManage?: boolean;
  onOpenPayBill?: (userId: string) => void;
  onOpenFullHub?: () => void;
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
  variant,
  canManage = false,
  onOpenPayBill,
  onOpenFullHub,
  onRefresh,
  onToast,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'Movie' | 'Series' | '4K'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTitle, setSelectedTitle] = useState<MediaCatalogItem | null>(null);
  const [probing, setProbing] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);

  // Admin config state
  const [cfgName, setCfgName] = useState(mediaServer.serverName);
  const [cfgEngine, setCfgEngine] = useState<MediaServerEngine>(mediaServer.engine);
  const [cfgServerUrl, setCfgServerUrl] = useState(mediaServer.serverUrl || 'https://media.alobd.net');
  const [cfgFtpUrl, setCfgFtpUrl] = useState(mediaServer.ftpUrl || 'https://ftp.alobd.net/movies');
  const [cfgStatus, setCfgStatus] = useState<'Online' | 'Offline'>(mediaServer.status);
  const [cfgBoostMbps, setCfgBoostMbps] = useState(String(mediaServer.bdixBoostMbps));
  const [cfgTagline, setCfgTagline] = useState(mediaServer.bdixTagline);
  const [savingCfg, setSavingCfg] = useState(false);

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
        serverUrl: cfgServerUrl.trim(),
        ftpUrl: cfgFtpUrl.trim(),
        status: cfgStatus,
        bdixBoostMbps: boostNum,
        bdixTagline: cfgTagline.trim() || `Up to ${boostNum} Mbps Buffer-Free Local Streaming`,
      });
      onToast(res.message);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update media server configuration.');
    } finally {
      setSavingCfg(false);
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
          onClick={() => setSelectedTitle(item)}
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

      {/* Super Admin Server Config & Catalog Publisher */}
      {canManage && showAdminPanel && (
        <section className="grid grid-cols-1 gap-6 rounded-xl border border-slate-800 bg-[#0b1222] p-5 lg:grid-cols-2">
          <form onSubmit={handleSaveConfig} className="space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-white">
                <Server className="h-4 w-4 text-cyan-400" />
                Media & FTP Server Configuration
              </h3>
              <span className="font-mono text-[11px] text-slate-400">Super Admin Only</span>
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
                <label className="mb-1 block text-xs text-slate-400">Engine & Live Status</label>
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
                <label className="mb-1 block text-xs text-slate-400">BDIX Boost (Mbps)</label>
                <input
                  type="number"
                  min={10}
                  max={1000}
                  value={cfgBoostMbps}
                  onChange={(e) => setCfgBoostMbps(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-slate-400">Speed Boost Tagline</label>
                <input
                  type="text"
                  value={cfgTagline}
                  onChange={(e) => setCfgTagline(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingCfg}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
            >
              <Gauge className="h-3.5 w-3.5" />
              {savingCfg ? 'Saving Settings...' : 'Save Server Configuration'}
            </button>
          </form>

          <form onSubmit={handleAddCatalogItem} className="space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-white">
                <Plus className="h-4 w-4 text-emerald-400" />
                Publish Movie or Series to Showcase
              </h3>
              <span className="font-mono text-[11px] text-slate-400">{mediaCatalog.length} Featured</span>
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
                className="group flex w-[238px] shrink-0 snap-start flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0b1222] transition-colors hover:border-slate-700"
              >
                <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-950">
                  <PosterArtwork
                    src={item.posterUrl}
                    title={item.title}
                    type={item.type}
                    className="transition-transform duration-200 group-hover:scale-[1.03]"
                  />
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
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0b1222] transition-colors hover:border-slate-700"
              >
                <div className="flex gap-4 p-4">
                  <div className="relative aspect-[2/3] w-28 shrink-0 overflow-hidden rounded-lg bg-slate-950">
                    <PosterArtwork
                      src={item.posterUrl}
                      title={item.title}
                      type={item.type}
                      className="transition-transform duration-200 group-hover:scale-[1.03]"
                    />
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

            <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-[160px_1fr]">
              <div className="mx-auto aspect-[2/3] w-40 overflow-hidden rounded-lg bg-slate-950 sm:mx-0 sm:w-full">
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
      )}
    </div>
  );
};
