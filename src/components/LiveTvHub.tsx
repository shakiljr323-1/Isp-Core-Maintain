import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  ArrowLeftRight,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Cloud,
  CreditCard,
  Edit3,
  Film,
  Info,
  ListPlus,
  Lock,
  LogIn,
  LogOut,
  Maximize2,
  PictureInPicture2,
  Play,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Star,
  Trash2,
  Tv,
  Upload,
  Volume1,
  Volume2,
  VolumeX,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { ispApi } from '../api/client';
import { auth, signInWithGoogleCloud, signOutFromGoogleCloud } from '../firebase';
import {
  LiveTvCategory,
  LiveTvChannelItem,
  LiveTvEngine,
  LiveTvServerConfig,
  MediaAccessStatus,
  Subscriber,
} from '../types';
import {
  deleteCloudTvCustomChannel,
  getCloudTvViewerPrefs,
  listCloudTvCustomChannels,
  upsertCloudTvCustomChannel,
  upsertCloudTvViewerPrefs,
} from '../utils/firestoreCloudStore';
import {
  extractYouTubeEmbedUrl,
  HlsVideoPlayer,
  type PlayerOsdBanner,
  type RemotePlayerAction,
  type StreamQualityMode,
} from './HlsVideoPlayer';

interface LiveTvHubProps {
  token: string;
  subscriber?: Subscriber;
  liveTvServer: LiveTvServerConfig;
  liveTvChannels: LiveTvChannelItem[];
  mediaAccess: MediaAccessStatus;
  canManage?: boolean;
  compactGuestMode?: boolean;
  onOpenPayBill?: (userId: string) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

class LiveTvErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(err: unknown) {
    return {
      hasError: true,
      message: err instanceof Error ? err.message : 'Unexpected Live TV error.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-5 text-xs text-rose-100">
          <p className="font-display text-sm font-bold">Live TV Playback Recovery</p>
          <p className="mt-1 text-rose-200/80">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-3 rounded-lg bg-amber-400 px-3 py-1.5 font-bold text-slate-950 hover:bg-amber-300"
          >
            Reload Live TV Hub
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const LOCAL_CUSTOM_CHANNELS_KEY = 'fibercore_livetv_custom_channels_v1';
const LOCAL_VIEWER_PREFS_KEY = 'fibercore_livetv_viewer_prefs_v1';

const TV_CATEGORIES: Array<'All' | 'Favorites' | LiveTvCategory> = [
  'All',
  'Favorites',
  'News',
  'Sports',
  'Entertainment',
  'Kids',
  'Bangla',
  'Movies',
  'Documentary',
  'Islamic',
  'Music',
  'Custom',
];

export const SAMPLE_FTA_CHANNELS: LiveTvChannelItem[] = [
  {
    id: 'tv-sample-aljazeera',
    channelNo: 109,
    name: 'Al Jazeera English Live',
    category: 'News',
    streamUrl: 'https://www.youtube.com/embed/live_stream?channel=UCNye-wNBqNL5ZzHSJj3l8Bg',
    quality: 'FHD 1080p',
    currentProgram: 'Global Breaking News Live (YouTube)',
    nextProgram: 'Inside Story & Analysis',
    isOnline: true,
    language: 'English',
    addedAt: '2026-12-16T06:00:00.000Z',
  },
  {
    id: 'tv-sample-dw',
    channelNo: 110,
    name: 'DW News 24/7 Live',
    category: 'News',
    streamUrl: 'https://www.youtube.com/embed/live_stream?channel=UCknLrEdhRCp1aegoMqRaCZg',
    quality: 'FHD 1080p',
    currentProgram: 'World Business & Tech Live (YouTube)',
    nextProgram: 'Europe & Asia Briefing',
    isOnline: true,
    language: 'English',
    addedAt: '2026-12-16T06:00:00.000Z',
  },
  {
    id: 'tv-sample-france24',
    channelNo: 111,
    name: 'France 24 English Live',
    category: 'Entertainment',
    streamUrl: 'https://www.youtube.com/embed/live_stream?channel=UCQfwfsi5VrQ8yKZ-UWmAEFg',
    quality: 'FHD 1080p',
    currentProgram: 'Culture, Arts & World Desk (YouTube)',
    nextProgram: 'Cinema & Global Showbiz',
    isOnline: true,
    language: 'English',
    addedAt: '2026-12-16T06:00:00.000Z',
  },
  {
    id: 'tv-sample-hls',
    channelNo: 101,
    name: 'BDIX Showcase HLS 1080p',
    category: 'Sports',
    streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    quality: 'FHD 1080p',
    currentProgram: 'Adaptive Bitrate HLS Test Feed',
    nextProgram: '24/7 Multiplex Stream',
    isOnline: true,
    language: 'English',
    addedAt: '2026-12-16T06:00:00.000Z',
  },
];

function isValidStreamOrLogoUrl(raw: string): boolean {
  if (!raw.trim()) return false;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function mapGroupToCategory(groupTitle: string, name: string): LiveTvCategory {
  const hay = `${groupTitle} ${name}`.toLowerCase();
  if (/sport|cricket|football|t sports|star sports|sony ten|espn/.test(hay)) return 'Sports';
  if (/news|somoy|jamuna|ekattor|bbc|cnn|al jazeera|dw|france 24|24/.test(hay)) return 'News';
  if (/kid|cartoon|duronto|nick|disney|pogo/.test(hay)) return 'Kids';
  if (/entertain|drama|comedy|zee|sony|colors|bongo|chorki/.test(hay)) return 'Entertainment';
  if (/movie|cinema|hbo|flix/.test(hay)) return 'Movies';
  if (/doc|nat geo|discovery|animal|planet|nasa/.test(hay)) return 'Documentary';
  if (/islam|peace|quran|madani|makkah/.test(hay)) return 'Islamic';
  if (/music|mtv|gaan|vh1/.test(hay)) return 'Music';
  if (/bangla|btv|atn|channel i|ntv/.test(hay)) return 'Bangla';
  return 'Custom';
}

function parseClientM3uText(
  m3uText: string,
  startingNo = 201,
  maxItems = 80
): LiveTvChannelItem[] {
  const lines = m3uText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const parsed: LiveTvChannelItem[] = [];
  let meta: { name: string; group: string; logo?: string; lang?: string } | null = null;

  for (const line of lines) {
    if (parsed.length >= maxItems) break;
    if (line.startsWith('#EXTINF:')) {
      const logoMatch = line.match(/tvg-logo=["']([^"']+)["']/i);
      const groupMatch = line.match(/group-title=["']([^"']+)["']/i);
      const langMatch = line.match(/tvg-language=["']([^"']+)["']/i);
      const commaIdx = line.indexOf(',');
      const rawName = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : 'Custom Live Channel';
      const logoVal = logoMatch?.[1]?.trim();
      meta = {
        name: rawName.slice(0, 72) || 'Custom Live Channel',
        group: groupMatch?.[1]?.trim() || '',
        logo: logoVal && isValidStreamOrLogoUrl(logoVal) ? logoVal : undefined,
        lang: langMatch?.[1]?.trim() || 'Live Feed',
      };
      continue;
    }

    if (line.startsWith('#')) continue;
    if (!isValidStreamOrLogoUrl(line)) {
      meta = null;
      continue;
    }

    const chName = meta?.name || `Custom Channel ${parsed.length + 1}`;
    const upper = chName.toUpperCase();
    const quality: LiveTvChannelItem['quality'] = upper.includes('4K')
      ? '4K'
      : upper.includes('1080') || upper.includes('FHD')
        ? 'FHD 1080p'
        : upper.includes('720') || upper.includes('HD')
          ? 'HD 720p'
          : 'FHD 1080p';

    parsed.push({
      id: `local-m3u-${Date.now()}-${parsed.length + 1}`,
      channelNo: startingNo + parsed.length,
      name: chName,
      category: mapGroupToCategory(meta?.group || '', chName),
      logoUrl: meta?.logo,
      streamUrl: line,
      quality,
      currentProgram: extractYouTubeEmbedUrl(line) ? 'YouTube Live Stream' : 'HLS Live Broadcast',
      nextProgram: '24/7 Continuous Feed',
      isOnline: true,
      language: meta?.lang || 'Bangla · English',
      addedAt: new Date().toISOString(),
    });
    meta = null;
  }

  return parsed;
}

function readLocalCustomChannels(): LiveTvChannelItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_CUSTOM_CHANNELS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is LiveTvChannelItem =>
        Boolean(c && typeof c.id === 'string' && typeof c.name === 'string' && typeof c.streamUrl === 'string')
    );
  } catch {
    return [];
  }
}

function writeLocalCustomChannels(channels: LiveTvChannelItem[]) {
  try {
    localStorage.setItem(LOCAL_CUSTOM_CHANNELS_KEY, JSON.stringify(channels));
  } catch {
    // Ignore storage quota errors
  }
}

interface LocalViewerPrefs {
  favoriteIds: string[];
  lastChannelId: string;
  volume: number;
}

function readLocalViewerPrefs(): LocalViewerPrefs {
  try {
    const raw = localStorage.getItem(LOCAL_VIEWER_PREFS_KEY);
    if (!raw) return { favoriteIds: [], lastChannelId: '', volume: 80 };
    const parsed = JSON.parse(raw);
    return {
      favoriteIds: Array.isArray(parsed?.favoriteIds) ? parsed.favoriteIds.map(String) : [],
      lastChannelId: typeof parsed?.lastChannelId === 'string' ? parsed.lastChannelId : '',
      volume: Number.isFinite(Number(parsed?.volume))
        ? Math.max(0, Math.min(100, Number(parsed.volume)))
        : 80,
    };
  } catch {
    return { favoriteIds: [], lastChannelId: '', volume: 80 };
  }
}

function writeLocalViewerPrefs(prefs: LocalViewerPrefs) {
  try {
    localStorage.setItem(LOCAL_VIEWER_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

interface ChannelThumbnailProps {
  logoUrl?: string;
  channelNo: number;
  name: string;
}

const ChannelThumbnail: React.FC<ChannelThumbnailProps> = ({ logoUrl, channelNo, name }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [logoUrl]);

  if (logoUrl && !imgError) {
    return (
      <img
        src={logoUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="h-10 w-10 shrink-0 rounded-lg border border-slate-700/80 bg-slate-950 object-cover"
      />
    );
  }

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-gradient-to-br from-slate-900 to-slate-950 font-mono text-xs font-bold text-amber-300 tabular-nums">
      {channelNo}
    </div>
  );
};

const LiveTvHubInner: React.FC<LiveTvHubProps> = ({
  token,
  subscriber,
  liveTvServer,
  liveTvChannels,
  mediaAccess,
  canManage = false,
  compactGuestMode = false,
  onOpenPayBill,
  onRefresh,
  onToast,
}) => {
  const initialPrefs = useMemo(() => readLocalViewerPrefs(), []);
  const [selectedCategory, setSelectedCategory] = useState<'All' | 'Favorites' | LiveTvCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [customChannels, setCustomChannels] = useState<LiveTvChannelItem[]>(() =>
    readLocalCustomChannels()
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>(initialPrefs.favoriteIds);
  const [volume, setVolume] = useState<number>(initialPrefs.volume);

  const defaultFirstId =
    initialPrefs.lastChannelId || liveTvChannels[0]?.id || SAMPLE_FTA_CHANNELS[0].id;
  const [selectedChannelId, setSelectedChannelId] = useState<string>(defaultFirstId);
  const previousChannelIdRef = useRef<string | null>(null);

  const [probing, setProbing] = useState(false);
  const [showNocServerPanel, setShowNocServerPanel] = useState(false);
  const [showRemoteDock, setShowRemoteDock] = useState(!compactGuestMode);
  const [numericDialBuffer, setNumericDialBuffer] = useState('');
  const dialTimerRef = useRef<number | null>(null);
  const [osdBanner, setOsdBanner] = useState<PlayerOsdBanner | null>(null);
  const [remoteActionSignal, setRemoteActionSignal] = useState<{
    action: RemotePlayerAction;
    nonce: number;
  } | null>(null);
  const [qualityMode, setQualityMode] = useState<StreamQualityMode>('Auto');
  const [epgModalOpen, setEpgModalOpen] = useState(false);

  const [kidsSafeMode, setKidsSafeMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('fibercore_tv_kids_safe_v1') === '1';
    } catch {
      return false;
    }
  });
  const [parentalPin, setParentalPin] = useState<string>(() => {
    try {
      return window.localStorage.getItem('fibercore_tv_parental_pin_v1') || '0000';
    } catch {
      return '0000';
    }
  });
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const channelRowRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Firebase Google Cloud Sync state
  const [cloudUser, setCloudUser] = useState<FirebaseUser | null>(auth.currentUser);
  const [cloudSyncing, setCloudSyncing] = useState(false);

  // Manage Channels / Import M3U Modal state
  const [managerOpen, setManagerOpen] = useState(false);
  const [managerTab, setManagerTab] = useState<'channels' | 'm3u' | 'epg'>('channels');
  const [editingChannelId, setEditingChannelId] = useState<string | null>(null);
  const [chName, setChName] = useState('');
  const [chCategory, setChCategory] = useState<LiveTvCategory>('Custom');
  const [chQuality, setChQuality] = useState<LiveTvChannelItem['quality']>('FHD 1080p');
  const [chLogoUrl, setChLogoUrl] = useState('');
  const [chStreamUrl, setChStreamUrl] = useState('');
  const [chProgram, setChProgram] = useState('Live Broadcast');
  const [savingChannel, setSavingChannel] = useState(false);

  // M3U Importer state
  const [importPlaylistUrl, setImportPlaylistUrl] = useState(liveTvServer.playlistUrl || '');
  const [m3uRawText, setM3uRawText] = useState('');
  const [replaceOnImport, setReplaceOnImport] = useState(false);
  const [importingM3u, setImportingM3u] = useState(false);

  // XMLTV EPG & Xtream Sync state
  const [rawXmlEpg, setRawXmlEpg] = useState('');
  const [syncingEpg, setSyncingEpg] = useState(false);
  const [syncingXtream, setSyncingXtream] = useState(false);
  const [xtreamIncludeVod, setXtreamIncludeVod] = useState(true);
  const [xtreamReplace, setXtreamReplace] = useState(false);

  // NOC Server Config state
  const [cfgName, setCfgName] = useState(liveTvServer.serverName);
  const [cfgEngine, setCfgEngine] = useState<LiveTvEngine>(liveTvServer.engine);
  const [cfgPlaylistUrl, setCfgPlaylistUrl] = useState(liveTvServer.playlistUrl);
  const [cfgEpgUrl, setCfgEpgUrl] = useState(liveTvServer.epgXmlUrl || '');
  const [cfgXtreamHost, setCfgXtreamHost] = useState(liveTvServer.xtreamHost || '');
  const [cfgXtreamUser, setCfgXtreamUser] = useState(liveTvServer.xtreamUsername || '');
  const [cfgXtreamPass, setCfgXtreamPass] = useState('');
  const [cfgStatus, setCfgStatus] = useState<'Online' | 'Offline'>(liveTvServer.status);
  const [cfgBoostMbps, setCfgBoostMbps] = useState(String(liveTvServer.bdixBoostMbps));
  const [cfgServerIp, setCfgServerIp] = useState(liveTvServer.serverIpOrCidr || '103.133.200.20/32');
  const [cfgProxyEnabled, setCfgProxyEnabled] = useState(liveTvServer.proxyEnabled);
  const [savingCfg, setSavingCfg] = useState(false);

  useEffect(() => {
    setCfgName(liveTvServer.serverName);
    setCfgEngine(liveTvServer.engine);
    setCfgPlaylistUrl(liveTvServer.playlistUrl);
    setCfgEpgUrl(liveTvServer.epgXmlUrl || '');
    setCfgXtreamHost(liveTvServer.xtreamHost || '');
    setCfgXtreamUser(liveTvServer.xtreamUsername || '');
    setCfgStatus(liveTvServer.status);
    setCfgBoostMbps(String(liveTvServer.bdixBoostMbps));
    setCfgServerIp(liveTvServer.serverIpOrCidr || '103.133.200.20/32');
    setCfgProxyEnabled(liveTvServer.proxyEnabled);
  }, [liveTvServer]);

  const combinedChannels = useMemo(() => {
    const base = liveTvChannels.length > 0 ? liveTvChannels : SAMPLE_FTA_CHANNELS;
    const customMap = new Map(customChannels.map((c) => [c.id, c]));
    const mergedBase = base.map((c) => customMap.get(c.id) || c);
    const baseIds = new Set(base.map((c) => c.id));
    const localOnly = customChannels.filter((c) => !baseIds.has(c.id));
    return [...localOnly, ...mergedBase];
  }, [liveTvChannels, customChannels]);

  useEffect(() => {
    if (
      combinedChannels.length > 0 &&
      !combinedChannels.some((c) => c.id === selectedChannelId)
    ) {
      setSelectedChannelId(combinedChannels[0].id);
    }
  }, [combinedChannels, selectedChannelId]);

  const isServerOnline = liveTvServer.enabled && liveTvServer.status === 'Online';
  const isBillingLocked = !canManage && !mediaAccess.allowed;
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const filteredChannels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return combinedChannels.filter((ch) => {
      if (
        kidsSafeMode &&
        ch.category !== 'Kids' &&
        ch.category !== 'News' &&
        ch.category !== 'Entertainment'
      ) {
        return false;
      }
      if (selectedCategory === 'Favorites' && !favoriteSet.has(ch.id)) return false;
      if (
        selectedCategory !== 'All' &&
        selectedCategory !== 'Favorites' &&
        ch.category !== selectedCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        ch.name.toLowerCase().includes(q) ||
        ch.category.toLowerCase().includes(q) ||
        String(ch.channelNo).includes(q) ||
        (ch.currentProgram || '').toLowerCase().includes(q)
      );
    });
  }, [combinedChannels, kidsSafeMode, selectedCategory, favoriteSet, searchQuery]);

  const activeChannel = useMemo(() => {
    return (
      combinedChannels.find((c) => c.id === selectedChannelId) ||
      filteredChannels[0] ||
      combinedChannels[0] ||
      null
    );
  }, [combinedChannels, filteredChannels, selectedChannelId]);

  // Persist local viewer preferences & debounced Firestore sync
  useEffect(() => {
    const prefs: LocalViewerPrefs = {
      favoriteIds,
      lastChannelId: selectedChannelId,
      volume,
    };
    writeLocalViewerPrefs(prefs);

    if (!cloudUser?.emailVerified) return;
    const timer = window.setTimeout(() => {
      void upsertCloudTvViewerPrefs(prefs).catch(() => {
        // Non-blocking sync retry later
      });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [favoriteIds, selectedChannelId, volume, cloudUser]);

  // Listen to Firebase Auth for optional Cloud Sync
  const pullFromCloud = useCallback(
    async (silent = false) => {
      if (!auth.currentUser?.emailVerified) return;
      setCloudSyncing(true);
      try {
        const [cloudChannels, cloudPrefs] = await Promise.all([
          listCloudTvCustomChannels(),
          getCloudTvViewerPrefs(),
        ]);
        if (cloudChannels.length > 0) {
          setCustomChannels((prev) => {
            const byId = new Map(prev.map((c) => [c.id, c]));
            for (const c of cloudChannels) byId.set(c.id, c);
            const merged = Array.from(byId.values());
            writeLocalCustomChannels(merged);
            return merged;
          });
        }
        if (cloudPrefs) {
          if (cloudPrefs.favoriteIds.length > 0) {
            setFavoriteIds((prev) => Array.from(new Set([...prev, ...cloudPrefs.favoriteIds])));
          }
          if (cloudPrefs.lastChannelId) {
            setSelectedChannelId(cloudPrefs.lastChannelId);
          }
          setVolume(cloudPrefs.volume);
        }
        if (!silent) {
          onToast(
            `Cloud Synced ${cloudChannels.length} custom channel(s) & favorites to ${auth.currentUser.email}.`
          );
        }
      } catch (err) {
        if (!silent) {
          onToast(err instanceof Error ? err.message : 'Cloud sync encountered an error.');
        }
      } finally {
        setCloudSyncing(false);
      }
    },
    [onToast]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setCloudUser(u);
      if (u?.emailVerified) {
        void pullFromCloud(true);
      }
    });
    return () => unsub();
  }, [pullFromCloud]);

  const triggerOsdForChannel = useCallback((ch: LiveTvChannelItem) => {
    setOsdBanner({
      channelNo: ch.channelNo,
      name: ch.name,
      category: ch.category,
      quality: ch.quality,
      currentProgram: ch.currentProgram,
      nextProgram: ch.nextProgram,
      nonce: Date.now(),
    });
  }, []);

  const tuneToChannel = useCallback(
    (ch: LiveTvChannelItem, scrollList = true) => {
      if (isBillingLocked || !isServerOnline) return;
      if (activeChannel && activeChannel.id !== ch.id) {
        previousChannelIdRef.current = activeChannel.id;
      }
      setSelectedChannelId(ch.id);
      triggerOsdForChannel(ch);
      if (scrollList) {
        window.requestAnimationFrame(() => {
          channelRowRefs.current[ch.id]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
      }
    },
    [activeChannel, isBillingLocked, isServerOnline, triggerOsdForChannel]
  );

  const zapChannel = useCallback(
    (delta: 1 | -1) => {
      const pool = filteredChannels.length > 0 ? filteredChannels : combinedChannels;
      if (pool.length === 0) return;
      const idx = pool.findIndex((c) => c.id === activeChannel?.id);
      const nextIdx =
        idx === -1 ? 0 : (idx + delta + pool.length) % pool.length;
      tuneToChannel(pool[nextIdx], true);
    },
    [activeChannel?.id, combinedChannels, filteredChannels, tuneToChannel]
  );

  const recallPreviousChannel = useCallback(() => {
    const prevId = previousChannelIdRef.current;
    if (!prevId) {
      onToast('No previous channel yet. Switch channels first to use LAST CH.');
      return;
    }
    const target = combinedChannels.find((c) => c.id === prevId);
    if (target) {
      tuneToChannel(target, true);
    }
  }, [combinedChannels, onToast, tuneToChannel]);

  const toggleFavorite = useCallback(
    (ch: LiveTvChannelItem) => {
      setFavoriteIds((prev) => {
        const exists = prev.includes(ch.id);
        const next = exists ? prev.filter((id) => id !== ch.id) : [...prev, ch.id];
        onToast(
          exists
            ? `Removed "${ch.name}" from Favorites.`
            : `Added "${ch.name}" to Favorites.`
        );
        return next;
      });
    },
    [onToast]
  );

  const emitRemotePlayerAction = useCallback((action: RemotePlayerAction) => {
    setRemoteActionSignal({ action, nonce: Date.now() });
  }, []);

  const commitNumericDial = useCallback(
    (digits: string) => {
      if (!digits) return;
      const num = Number(digits);
      if (!Number.isFinite(num)) return;
      const matchByNo = combinedChannels.find((c) => c.channelNo === num);
      if (matchByNo) {
        tuneToChannel(matchByNo, true);
        return;
      }
      // Fallback: 1-based index in current list (e.g. pressing 1..4 on guest showcase)
      if (num >= 1 && num <= combinedChannels.length) {
        tuneToChannel(combinedChannels[num - 1], true);
        return;
      }
      onToast(`Channel #${num} not found in guide.`);
    },
    [combinedChannels, onToast, tuneToChannel]
  );

  const pressRemoteDigit = useCallback(
    (digit: string) => {
      if (dialTimerRef.current) {
        window.clearTimeout(dialTimerRef.current);
      }
      const next = (numericDialBuffer + digit).slice(0, 4);
      setNumericDialBuffer(next);
      dialTimerRef.current = window.setTimeout(() => {
        setNumericDialBuffer('');
        commitNumericDial(next);
      }, 1250);
    },
    [commitNumericDial, numericDialBuffer]
  );

  useEffect(() => {
    return () => {
      if (dialTimerRef.current) window.clearTimeout(dialTimerRef.current);
    };
  }, []);

  // Global TV Remote & Keyboard Control Listener (Android TV / Smart TV D-Pad + Numeric Dial)
  useEffect(() => {
    if (compactGuestMode) return; // Avoid hijacking homepage scroll unless user interacts with remote dock
    const onKeyDown = (e: KeyboardEvent) => {
      if (managerOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toUpperCase() || '';
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }

      const key = e.key;
      if (key >= '0' && key <= '9' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        pressRemoteDigit(key);
        return;
      }

      if (key === 'ChannelUp' || key === 'PageUp' || key === ']' || key === 'ArrowDown') {
        e.preventDefault();
        zapChannel(1);
        return;
      }

      if (key === 'ChannelDown' || key === 'PageDown' || key === '[' || key === 'ArrowUp') {
        e.preventDefault();
        zapChannel(-1);
        return;
      }

      if (key === 'ArrowRight') {
        e.preventDefault();
        emitRemotePlayerAction('volUp');
        return;
      }

      if (key === 'ArrowLeft') {
        e.preventDefault();
        emitRemotePlayerAction('volDown');
        return;
      }

      if (key === 'Enter' || key === 'MediaPlayPause') {
        if (numericDialBuffer) {
          e.preventDefault();
          if (dialTimerRef.current) window.clearTimeout(dialTimerRef.current);
          const pending = numericDialBuffer;
          setNumericDialBuffer('');
          commitNumericDial(pending);
          return;
        }
        if (tag !== 'BUTTON' && tag !== 'A') {
          e.preventDefault();
          emitRemotePlayerAction('togglePlay');
        }
        return;
      }

      if (key === 'b' || key === 'B' || key === 'GoBack' || key === 'BrowserBack') {
        e.preventDefault();
        recallPreviousChannel();
        return;
      }

      if (key === 'f' || key === 'F') {
        e.preventDefault();
        emitRemotePlayerAction('toggleFullscreen');
        return;
      }

      if (key === 'm' || key === 'M' || key === 'AudioVolumeMute') {
        e.preventDefault();
        emitRemotePlayerAction('toggleMute');
        return;
      }

      if (key === 'p' || key === 'P') {
        e.preventDefault();
        emitRemotePlayerAction('togglePip');
        return;
      }

      if (key === 'i' || key === 'I' || key === 'Info') {
        e.preventDefault();
        if (activeChannel) triggerOsdForChannel(activeChannel);
        return;
      }

      if (key === 's' || key === 'S') {
        e.preventDefault();
        if (activeChannel) toggleFavorite(activeChannel);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeChannel,
    commitNumericDial,
    compactGuestMode,
    emitRemotePlayerAction,
    managerOpen,
    numericDialBuffer,
    pressRemoteDigit,
    recallPreviousChannel,
    toggleFavorite,
    triggerOsdForChannel,
    zapChannel,
  ]);

  const saveCustomChannels = (next: LiveTvChannelItem[], syncedItem?: LiveTvChannelItem) => {
    setCustomChannels(next);
    writeLocalCustomChannels(next);
    if (cloudUser?.emailVerified && syncedItem) {
      void upsertCloudTvCustomChannel(syncedItem).catch((err) => {
        onToast(err instanceof Error ? err.message : 'Cloud save failed.');
      });
    }
  };

  const resetChannelForm = () => {
    setEditingChannelId(null);
    setChName('');
    setChCategory('Custom');
    setChQuality('FHD 1080p');
    setChLogoUrl('');
    setChStreamUrl('');
    setChProgram('Live Broadcast');
  };

  const startEditingChannel = (ch: LiveTvChannelItem) => {
    setEditingChannelId(ch.id);
    setChName(ch.name);
    setChCategory(ch.category);
    setChQuality(ch.quality);
    setChLogoUrl(ch.logoUrl || '');
    setChStreamUrl(ch.streamUrl);
    setChProgram(ch.currentProgram || 'Live Broadcast');
    setManagerTab('channels');
    setManagerOpen(true);
  };

  const handleProbeTv = async () => {
    if (!token) {
      onToast('Free-to-Air showcase streams are ready. Sign into the Client Portal for BDIX probe.');
      return;
    }
    setProbing(true);
    try {
      const res = await ispApi.probeLiveTv(token, cfgPlaylistUrl);
      onToast(res.message);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to probe Live TV server.');
    } finally {
      setProbing(false);
    }
  };

  const handleSaveTvConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCfg(true);
    try {
      const res = await ispApi.updateLiveTvConfig(token, {
        serverName: cfgName.trim(),
        engine: cfgEngine,
        playlistUrl: cfgPlaylistUrl.trim(),
        epgXmlUrl: cfgEpgUrl.trim(),
        xtreamHost: cfgXtreamHost.trim(),
        xtreamUsername: cfgXtreamUser.trim(),
        xtreamPassword: cfgXtreamPass.trim() || undefined,
        status: cfgStatus,
        bdixBoostMbps: Number(cfgBoostMbps) || 150,
        serverIpOrCidr: cfgServerIp.trim(),
        proxyEnabled: cfgProxyEnabled,
      });
      setCfgXtreamPass('');
      onToast(res.message);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save Live TV configuration.');
    } finally {
      setSavingCfg(false);
    }
  };

  const handleSyncXmltvEpg = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canManage || !token) return;
    setSyncingEpg(true);
    try {
      const res = await ispApi.syncLiveTvEpg(token, {
        epgUrl: rawXmlEpg.trim() ? undefined : cfgEpgUrl.trim(),
        rawXml: rawXmlEpg.trim() || undefined,
      });
      onToast(res.message);
      setRawXmlEpg('');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'XMLTV EPG sync failed.');
    } finally {
      setSyncingEpg(false);
    }
  };

  const handleSyncXtreamApi = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canManage || !token) return;
    setSyncingXtream(true);
    try {
      const res = await ispApi.syncLiveTvXtream(token, {
        xtreamHost: cfgXtreamHost.trim(),
        xtreamUsername: cfgXtreamUser.trim(),
        xtreamPassword: cfgXtreamPass.trim() || undefined,
        replaceExisting: xtreamReplace,
        includeVod: xtreamIncludeVod,
      });
      setCfgXtreamPass('');
      onToast(res.message);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Xtream Codes API sync failed.');
    } finally {
      setSyncingXtream(false);
    }
  };

  const handleSubmitChannelForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = chName.trim();
    const cleanUrl = chStreamUrl.trim();
    const cleanLogo = chLogoUrl.trim();
    if (!cleanName || !cleanUrl) return;
    if (!isValidStreamOrLogoUrl(cleanUrl)) {
      onToast('Stream URL must start with https:// or http:// (HLS .m3u8 or YouTube Live link).');
      return;
    }
    if (cleanLogo && !isValidStreamOrLogoUrl(cleanLogo)) {
      onToast('Logo URL must start with https:// or http://.');
      return;
    }

    setSavingChannel(true);
    try {
      const isEditingServerChannel =
        Boolean(editingChannelId) &&
        canManage &&
        Boolean(token) &&
        liveTvChannels.some((c) => c.id === editingChannelId);

      if (editingChannelId) {
        if (isEditingServerChannel) {
          const res = await ispApi.updateLiveTvChannel(token, editingChannelId, {
            name: cleanName,
            category: chCategory,
            quality: chQuality,
            logoUrl: cleanLogo,
            streamUrl: cleanUrl,
            currentProgram: chProgram.trim(),
          });
          onToast(res.message);
          await onRefresh();
        } else {
          const existingCustom = customChannels.find((c) => c.id === editingChannelId);
          const baseMatch = combinedChannels.find((c) => c.id === editingChannelId);
          const updatedItem: LiveTvChannelItem = {
            id: editingChannelId,
            channelNo: existingCustom?.channelNo || baseMatch?.channelNo || 201,
            name: cleanName,
            category: chCategory,
            logoUrl: cleanLogo || undefined,
            streamUrl: cleanUrl,
            quality: chQuality,
            currentProgram: chProgram.trim() || 'Live Broadcast',
            nextProgram: baseMatch?.nextProgram || '24/7 Feed',
            isOnline: true,
            language: baseMatch?.language || 'Bangla · English',
            addedAt: baseMatch?.addedAt || new Date().toISOString(),
          };
          const next = existingCustom
            ? customChannels.map((c) => (c.id === editingChannelId ? updatedItem : c))
            : [updatedItem, ...customChannels];
          saveCustomChannels(next, updatedItem);
          tuneToChannel(updatedItem);
          onToast(`Updated "${cleanName}" in channel list.`);
        }
        resetChannelForm();
        return;
      }

      if (canManage && token) {
        const res = await ispApi.addLiveTvChannel(token, {
          name: cleanName,
          category: chCategory,
          quality: chQuality,
          logoUrl: cleanLogo || undefined,
          streamUrl: cleanUrl,
          currentProgram: chProgram.trim() || 'Live BDIX Broadcast',
        });
        resetChannelForm();
        onToast(res.message);
        await onRefresh();
        return;
      }

      // Client / standalone localStorage + optional Firestore sync
      const maxNo = combinedChannels.reduce((m, c) => Math.max(m, c.channelNo), 200);
      const localItem: LiveTvChannelItem = {
        id: `local-ch-${Date.now()}`,
        channelNo: maxNo + 1,
        name: cleanName,
        category: chCategory,
        logoUrl: cleanLogo || undefined,
        streamUrl: cleanUrl,
        quality: chQuality,
        currentProgram:
          chProgram.trim() ||
          (extractYouTubeEmbedUrl(cleanUrl) ? 'YouTube Live Stream' : 'Live Custom Stream'),
        nextProgram: 'Continuous Feed',
        isOnline: true,
        language: 'Custom',
        addedAt: new Date().toISOString(),
      };
      saveCustomChannels([localItem, ...customChannels], localItem);
      tuneToChannel(localItem);
      resetChannelForm();
      onToast(`Saved "${localItem.name}" to your custom Live TV list.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save channel.');
    } finally {
      setSavingChannel(false);
    }
  };

  const handleImportM3u = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportingM3u(true);
    try {
      if (canManage && token) {
        const res = await ispApi.importLiveTvM3u(token, {
          playlistUrl: m3uRawText.trim() ? undefined : importPlaylistUrl.trim(),
          m3uContent: m3uRawText.trim() || undefined,
          replaceExisting: replaceOnImport,
        });
        onToast(res.message);
        setM3uRawText('');
        await onRefresh();
        return;
      }

      // Browser-side M3U/M3U8 parser + localStorage + optional Firestore sync
      let rawText = m3uRawText.trim();
      if (!rawText) {
        const targetUrl = importPlaylistUrl.trim();
        if (!isValidStreamOrLogoUrl(targetUrl)) {
          onToast('Enter a valid .m3u / .m3u8 playlist URL or paste #EXTM3U text.');
          return;
        }
        const resp = await fetch(targetUrl);
        if (!resp.ok) {
          throw new Error(`Playlist URL returned HTTP ${resp.status}. Try pasting the #EXTM3U text directly.`);
        }
        rawText = await resp.text();
      }

      const startNo = replaceOnImport
        ? 201
        : combinedChannels.reduce((m, c) => Math.max(m, c.channelNo), 200) + 1;
      const imported = parseClientM3uText(rawText, startNo, 80);
      if (imported.length === 0) {
        throw new Error('No valid http(s) streams found in this M3U playlist.');
      }

      const baseLocal = replaceOnImport ? [] : customChannels;
      const existingKeys = new Set(baseLocal.map((c) => `${c.streamUrl}|${c.name.toLowerCase()}`));
      const fresh = imported.filter(
        (c) => !existingKeys.has(`${c.streamUrl}|${c.name.toLowerCase()}`)
      );
      const next = [...fresh, ...baseLocal].slice(0, 150);
      saveCustomChannels(next);
      if (cloudUser?.emailVerified) {
        await Promise.all(fresh.slice(0, 25).map((item) => upsertCloudTvCustomChannel(item)));
      }
      if (fresh[0]) tuneToChannel(fresh[0]);
      setM3uRawText('');
      onToast(
        `Imported ${fresh.length} channel(s) to Live TV guide${cloudUser?.emailVerified ? ' & synced to Cloud' : ''}.`
      );
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : 'Could not import M3U playlist (CORS may block remote URLs; paste raw #EXTM3U text instead).'
      );
    } finally {
      setImportingM3u(false);
    }
  };

  const handleDeleteChannel = async (ch: LiveTvChannelItem) => {
    const isLocalCustom = customChannels.some((c) => c.id === ch.id);
    if (isLocalCustom) {
      const next = customChannels.filter((c) => c.id !== ch.id);
      saveCustomChannels(next);
      if (cloudUser?.emailVerified) {
        void deleteCloudTvCustomChannel(ch.id).catch(() => {});
      }
      onToast(`Removed custom channel "${ch.name}".`);
      return;
    }

    if (canManage && token) {
      try {
        await ispApi.deleteLiveTvChannel(token, ch.id);
        onToast(`Removed channel "${ch.name}".`);
        await onRefresh();
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Failed to remove channel.');
      }
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setCloudSyncing(true);
      await signInWithGoogleCloud();
      await pullFromCloud(false);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Google Cloud sign-in cancelled or failed.');
    } finally {
      setCloudSyncing(false);
    }
  };

  const activeIsYouTube = Boolean(activeChannel && extractYouTubeEmbedUrl(activeChannel.streamUrl));
  const playableStreamSrc =
    !isBillingLocked && isServerOnline && activeChannel
      ? !activeIsYouTube && liveTvServer.proxyEnabled && activeChannel.playbackProxyPath
        ? activeChannel.playbackProxyPath
        : activeChannel.streamUrl
      : '';

  return (
    <div className="theme-preserve-dark space-y-5">
      {/* Dark Cinema Header Glass Panel */}
      <section className="overflow-hidden rounded-xl border border-slate-800/80 bg-[#0b1222]/90 backdrop-blur-md">
        <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
              <span className="font-semibold text-slate-200">
                {isServerOnline ? 'Live TV Online' : 'Live TV Offline'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{liveTvServer.engine}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{combinedChannels.length} channels</span>
              {favoriteIds.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-amber-300">
                    {favoriteIds.length} favorites
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{liveTvServer.latencyMs} ms ping</span>
            </div>
            <h2 className="font-display text-xl font-bold tracking-tight text-white">
              {liveTvServer.serverName}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-cyan-300">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Zap className="h-3.5 w-3.5" />
                {liveTvServer.bdixBoostMbps} Mbps BDIX Uncapped HLS &amp; YouTube Live
              </span>
              {liveTvServer.proxyEnabled && (
                <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Tokenized Billing-Gated Stream Proxy
                </span>
              )}
              {cloudUser?.emailVerified && (
                <span className="inline-flex items-center gap-1 font-medium text-amber-300">
                  <Cloud className="h-3.5 w-3.5" />
                  Synced ({cloudUser.email})
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setEpgModalOpen(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/20"
              title="Open Live TV Program Guide (EPG)"
            >
              <CalendarClock className="h-3.5 w-3.5" />
              <span>EPG Guide</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!kidsSafeMode) {
                  setKidsSafeMode(true);
                  try {
                    window.localStorage.setItem('fibercore_tv_kids_safe_v1', '1');
                  } catch {
                    // ignore
                  }
                  onToast('Kids Safe Lock enabled — filtered to family & kids channels.');
                } else {
                  setPinInput('');
                  setPinError('');
                  setPinModalOpen(true);
                }
              }}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                kidsSafeMode
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                  : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-emerald-400/50'
              }`}
              title="Parental Control PIN Lock (Default PIN: 0000)"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>{kidsSafeMode ? 'Kids PIN Locked' : 'Parental Lock'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRemoteDock((v) => !v)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                showRemoteDock
                  ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                  : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-amber-400/50'
              }`}
              title="Toggle On-Screen TV Remote Control"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>TV Remote</span>
            </button>
            <button
              type="button"
              onClick={() => {
                resetChannelForm();
                setManagerTab('channels');
                setManagerOpen(true);
              }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Manage / Import M3U</span>
            </button>
            {token && (
              <button
                type="button"
                onClick={handleProbeTv}
                disabled={probing}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-500/50 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${probing ? 'animate-spin' : ''}`} />
                <span>Probe</span>
              </button>
            )}
            {canManage && (
              <button
                type="button"
                onClick={() => setShowNocServerPanel((v) => !v)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  showNocServerPanel
                    ? 'border-cyan-500 bg-cyan-500/15 text-cyan-300'
                    : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-slate-500'
                }`}
              >
                <Settings className="h-3.5 w-3.5" />
                <span>NOC Settings</span>
              </button>
            )}
          </div>
        </div>

        {liveTvServer.lastProbeDetail && !compactGuestMode && (
          <div className="border-t border-slate-800/80 bg-[#090f1d] px-5 py-2.5 text-xs text-slate-400">
            Last server check:{' '}
            <span className="font-mono text-slate-200">{liveTvServer.lastProbeDetail}</span>
          </div>
        )}
      </section>

      {/* Billing Lock Notice */}
      {isBillingLocked && (
        <div className="flex flex-col gap-3 rounded-xl border border-rose-500/35 bg-rose-950/35 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
            <div>
              <p className="font-display text-sm font-semibold text-rose-100">
                {mediaAccess.notice || 'Renew Package to Unlock Live TV'}
              </p>
              <p className="mt-0.5 text-xs text-rose-200/80">{mediaAccess.detail}</p>
            </div>
          </div>
          {subscriber && onOpenPayBill && (
            <button
              type="button"
              onClick={() => onOpenPayBill(subscriber.userId)}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400"
            >
              <CreditCard className="h-3.5 w-3.5" />
              Renew Package Now
            </button>
          )}
        </div>
      )}

      {/* Offline Banner */}
      {!isBillingLocked && !isServerOnline && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-500/35 bg-amber-950/30 px-4 py-3 text-xs text-amber-100">
          <WifiOff className="h-4 w-4 shrink-0 text-amber-300" />
          <span>
            {liveTvServer.serverName} is currently offline for NOC encoder maintenance. Channels
            will resume automatically once restored.
          </span>
        </div>
      )}

      {/* NOC Server Connection Settings (Expandable) */}
      {canManage && showNocServerPanel && (
        <form
          onSubmit={handleSaveTvConfig}
          className="space-y-4 rounded-xl border border-slate-800 bg-[#0b1222]/90 p-5 backdrop-blur-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-white">
              <Server className="h-4 w-4 text-cyan-400" />
              NOC Live TV Upstream, XMLTV EPG &amp; Xtream Middleware
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSyncXmltvEpg()}
                disabled={syncingEpg}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-400/20 disabled:opacity-60"
              >
                <CalendarClock className="h-3.5 w-3.5" />
                {syncingEpg ? 'Syncing EPG...' : 'Sync XMLTV EPG'}
              </button>
              <button
                type="button"
                onClick={() => void handleSyncXtreamApi()}
                disabled={syncingXtream}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncingXtream ? 'animate-spin' : ''}`} />
                {syncingXtream ? 'Pulling Xtream...' : 'Auto-Pull Xtream Streams'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Live TV Display Name</label>
              <input
                type="text"
                value={cfgName}
                onChange={(e) => setCfgName(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">TV Middleware Engine</label>
              <select
                value={cfgEngine}
                onChange={(e) => setCfgEngine(e.target.value as LiveTvEngine)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100"
              >
                <option value="HLS / M3U8 Playlist">HLS / M3U8 Playlist</option>
                <option value="Flussonic">Flussonic Media Server</option>
                <option value="Xtream Codes">Xtream Codes API</option>
                <option value="Nginx-RTMP">Nginx-RTMP / HLS</option>
                <option value="Tvheadend">Tvheadend / Astra</option>
                <option value="Multicast Gateway">IGMP Multicast-to-HLS</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Master M3U / HLS URL</label>
              <input
                type="url"
                value={cfgPlaylistUrl}
                onChange={(e) => setCfgPlaylistUrl(e.target.value)}
                placeholder="https://tv.yourisp.com/playlist.m3u8"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">XMLTV EPG Guide URL</label>
              <input
                type="url"
                value={cfgEpgUrl}
                onChange={(e) => setCfgEpgUrl(e.target.value)}
                placeholder="https://tv.yourisp.com/epg.xml"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Xtream Host (Optional)</label>
              <input
                type="text"
                value={cfgXtreamHost}
                onChange={(e) => setCfgXtreamHost(e.target.value)}
                placeholder="http://tv.isp:8080"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Xtream User</label>
              <input
                type="text"
                value={cfgXtreamUser}
                onChange={(e) => setCfgXtreamUser(e.target.value)}
                placeholder="noc_feed"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Xtream Pass {liveTvServer.hasXtreamPassword ? '(Saved)' : ''}
              </label>
              <input
                type="password"
                value={cfgXtreamPass}
                onChange={(e) => setCfgXtreamPass(e.target.value)}
                placeholder={liveTvServer.hasXtreamPassword ? '•••• (keep)' : 'Password'}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">TV Server IP / CIDR</label>
              <input
                type="text"
                value={cfgServerIp}
                onChange={(e) => setCfgServerIp(e.target.value)}
                placeholder="103.133.200.20/32"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Status &amp; BDIX Mbps</label>
              <div className="flex gap-2">
                <select
                  value={cfgStatus}
                  onChange={(e) => setCfgStatus(e.target.value as 'Online' | 'Offline')}
                  className="w-1/2 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-slate-100"
                >
                  <option value="Online">Online</option>
                  <option value="Offline">Offline</option>
                </select>
                <input
                  type="number"
                  min={10}
                  max={10000}
                  value={cfgBoostMbps}
                  onChange={(e) => setCfgBoostMbps(e.target.value)}
                  className="w-1/2 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-xs text-slate-100"
                />
              </div>
            </div>
            <div className="flex items-end gap-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={cfgProxyEnabled}
                  onChange={(e) => setCfgProxyEnabled(e.target.checked)}
                />
                <span>Proxy</span>
              </label>
              <button
                type="submit"
                disabled={savingCfg}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
              >
                {savingCfg ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Main Dark Cinema Player (Left/Top) + Channel Directory Panel (Right/Bottom) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {!isBillingLocked && isServerOnline && activeChannel && playableStreamSrc ? (
            <HlsVideoPlayer
              src={playableStreamSrc}
              fallbackDirectUrl={activeChannel.streamUrl}
              title={`#${activeChannel.channelNo} · ${activeChannel.name}`}
              subtitle={`${activeChannel.category} · ${activeChannel.quality} · ${
                activeIsYouTube ? 'YouTube Live Embed' : 'HLS / M3U8 Live'
              } · ${activeChannel.currentProgram || 'Live Feed'}`}
              isLive
              autoPlay={!compactGuestMode}
              osdBanner={osdBanner}
              numericDialBuffer={numericDialBuffer}
              volume={volume}
              onVolumeChange={setVolume}
              remoteActionSignal={remoteActionSignal}
              qualityMode={qualityMode}
              onQualityChange={setQualityMode}
            />
          ) : (
            <div className="flex aspect-video flex-col items-center justify-center rounded-xl border border-slate-800/90 bg-[#080d19] p-6 text-center">
              {isBillingLocked ? (
                <>
                  <Lock className="h-10 w-10 text-rose-400" />
                  <p className="mt-3 font-display text-base font-bold text-white">
                    Live TV Locked Pending Bill Payment
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-slate-400">
                    Renew your broadband package to immediately unlock all {combinedChannels.length}{' '}
                    HD &amp; 4K Live TV channels.
                  </p>
                </>
              ) : (
                <>
                  <Tv className="h-10 w-10 text-slate-500" />
                  <p className="mt-3 font-display text-sm font-semibold text-slate-200">
                    {isServerOnline ? 'Select a Channel to Watch Live' : 'Live TV Server Offline'}
                  </p>
                </>
              )}
            </div>
          )}

          {/* Now Playing Info + Quick Zap Strip */}
          {activeChannel && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#0b1222]/90 px-4 py-3 text-xs backdrop-blur-md">
              <div className="min-w-0">
                <div className="truncate font-semibold text-slate-100">
                  Now Playing: {activeChannel.currentProgram || 'Live BDIX Broadcast'}
                </div>
                <div className="mt-0.5 truncate text-slate-400">
                  Up Next: {activeChannel.nextProgram || 'Continuous Broadcast'} ·{' '}
                  {activeChannel.language}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => zapChannel(-1)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-400/60"
                  title="Previous Channel (CH- / Up)"
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                  <span>CH-</span>
                </button>
                <button
                  type="button"
                  onClick={() => zapChannel(1)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-400/60"
                  title="Next Channel (CH+ / Down)"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                  <span>CH+</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleFavorite(activeChannel)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                    favoriteSet.has(activeChannel.id)
                      ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                      : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400/50'
                  }`}
                  title="Favorite Channel (Key: S)"
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      favoriteSet.has(activeChannel.id) ? 'fill-amber-300 text-amber-300' : ''
                    }`}
                  />
                  <span>Fav</span>
                </button>
              </div>
            </div>
          )}

          {/* Sleek On-Screen Smart TV Remote Controller Dock */}
          {showRemoteDock && (
            <section
              aria-label="Virtual TV Remote Control"
              className="rounded-xl border border-slate-800/90 bg-[#080f1e]/95 p-4 shadow-xl backdrop-blur-md"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-amber-400" />
                  <span className="font-display text-xs font-bold uppercase tracking-wider text-white">
                    Smart TV Remote Control
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  Keys: CH± / ↑↓ Zap · 0–9 Direct CH · B Last · F Full · M Mute · P PiP · I EPG
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                {/* D-Pad Navigation Cluster */}
                <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-950/70 p-3 md:col-span-5">
                  <div className="grid w-full max-w-[230px] grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => emitRemotePlayerAction('toggleMute')}
                      className="flex flex-col items-center justify-center rounded-lg border border-slate-800 bg-slate-900 py-2 text-[10px] font-semibold text-slate-300 hover:border-amber-400/50 hover:text-white"
                    >
                      <VolumeX className="h-3.5 w-3.5" />
                      <span className="mt-0.5">MUTE</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => zapChannel(-1)}
                      className="flex flex-col items-center justify-center rounded-lg border border-amber-400/40 bg-amber-400/10 py-2 text-[10px] font-bold text-amber-300 hover:bg-amber-400/20"
                    >
                      <ChevronUp className="h-4 w-4" />
                      <span>CH -</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => activeChannel && triggerOsdForChannel(activeChannel)}
                      className="flex flex-col items-center justify-center rounded-lg border border-slate-800 bg-slate-900 py-2 text-[10px] font-semibold text-slate-300 hover:border-amber-400/50 hover:text-white"
                    >
                      <Info className="h-3.5 w-3.5" />
                      <span className="mt-0.5">EPG</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => emitRemotePlayerAction('volDown')}
                      className="flex flex-col items-center justify-center rounded-lg border border-slate-800 bg-slate-900 py-2.5 text-[10px] font-semibold text-slate-200 hover:border-amber-400/50"
                    >
                      <Volume1 className="h-4 w-4" />
                      <span>VOL -</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => emitRemotePlayerAction('togglePlay')}
                      className="flex flex-col items-center justify-center rounded-lg bg-amber-400 py-2.5 text-[11px] font-bold text-slate-950 shadow hover:bg-amber-300"
                    >
                      <Play className="h-4 w-4" />
                      <span>OK</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => emitRemotePlayerAction('volUp')}
                      className="flex flex-col items-center justify-center rounded-lg border border-slate-800 bg-slate-900 py-2.5 text-[10px] font-semibold text-slate-200 hover:border-amber-400/50"
                    >
                      <Volume2 className="h-4 w-4" />
                      <span>VOL +</span>
                    </button>

                    <button
                      type="button"
                      onClick={recallPreviousChannel}
                      className="flex flex-col items-center justify-center rounded-lg border border-slate-800 bg-slate-900 py-2 text-[10px] font-semibold text-slate-300 hover:border-amber-400/50 hover:text-white"
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                      <span className="mt-0.5">LAST</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => zapChannel(1)}
                      className="flex flex-col items-center justify-center rounded-lg border border-amber-400/40 bg-amber-400/10 py-2 text-[10px] font-bold text-amber-300 hover:bg-amber-400/20"
                    >
                      <ChevronDown className="h-4 w-4" />
                      <span>CH +</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => emitRemotePlayerAction('toggleFullscreen')}
                      className="flex flex-col items-center justify-center rounded-lg border border-slate-800 bg-slate-900 py-2 text-[10px] font-semibold text-slate-300 hover:border-amber-400/50 hover:text-white"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span className="mt-0.5">FULL</span>
                    </button>
                  </div>
                </div>

                {/* Numeric Channel Keypad & Shortcuts */}
                <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3 md:col-span-7">
                  <div className="grid grid-cols-3 gap-1.5">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                      <button
                        key={digit}
                        type="button"
                        onClick={() => pressRemoteDigit(digit)}
                        className="rounded-lg border border-slate-800 bg-slate-900 py-2 font-mono text-sm font-bold text-slate-100 transition-colors hover:border-amber-400/60 hover:text-amber-300"
                      >
                        {digit}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => activeChannel && toggleFavorite(activeChannel)}
                      className="flex items-center justify-center gap-1 rounded-lg border border-slate-800 bg-slate-900 py-2 text-[11px] font-semibold text-amber-300 hover:border-amber-400/60"
                    >
                      <Star className="h-3.5 w-3.5" />
                      <span>FAV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => pressRemoteDigit('0')}
                      className="rounded-lg border border-slate-800 bg-slate-900 py-2 font-mono text-sm font-bold text-slate-100 transition-colors hover:border-amber-400/60 hover:text-amber-300"
                    >
                      0
                    </button>
                    <button
                      type="button"
                      onClick={() => emitRemotePlayerAction('togglePip')}
                      className="flex items-center justify-center gap-1 rounded-lg border border-slate-800 bg-slate-900 py-2 text-[11px] font-semibold text-cyan-300 hover:border-cyan-400/60"
                    >
                      <PictureInPicture2 className="h-3.5 w-3.5" />
                      <span>PiP</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span>
                      Direct CH Input:{' '}
                      <span className="font-mono font-bold text-amber-300">
                        {numericDialBuffer ? `CH ${numericDialBuffer}_` : 'Type 101, 102...'}
                      </span>
                    </span>
                    <span className="font-mono tabular-nums">VOL {volume}%</span>
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Scrollable Channel List Panel */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-slate-800/80 bg-[#0b1222]/90 backdrop-blur-md lg:col-span-4">
          <div className="space-y-3 border-b border-slate-800/80 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-white">
                <Radio className="h-4 w-4 text-amber-400" />
                Live Channel Guide
              </h3>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {filteredChannels.length} channels
              </span>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search channel, #no, or program..."
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/90 py-2 pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-400/60 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              {TV_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    selectedCategory === cat
                      ? 'bg-amber-400 font-semibold text-slate-950'
                      : 'text-slate-400 hover:bg-slate-800/90 hover:text-slate-100'
                  }`}
                >
                  {cat === 'Favorites' ? `★ Favorites (${favoriteIds.length})` : cat}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[520px] divide-y divide-slate-800/70 overflow-y-auto">
            {filteredChannels.length === 0 ? (
              <div className="space-y-3 p-8 text-center text-xs text-slate-400">
                <p>No channels match this filter.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSearchQuery('');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-400/50"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Filters
                </button>
              </div>
            ) : (
              filteredChannels.map((ch) => {
                const isSelected = activeChannel?.id === ch.id;
                const isCustom = customChannels.some((c) => c.id === ch.id);
                const isFav = favoriteSet.has(ch.id);
                const canModifyRow = canManage || isCustom;
                const chIsYt = Boolean(extractYouTubeEmbedUrl(ch.streamUrl));

                return (
                  <div
                    key={ch.id}
                    ref={(el) => {
                      channelRowRefs.current[ch.id] = el;
                    }}
                    className={`flex items-center justify-between gap-2 px-4 py-3 transition-all duration-150 ${
                      isSelected ? 'bg-amber-400/10' : 'hover:bg-slate-900/70'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={isBillingLocked || !isServerOnline}
                      onClick={() => tuneToChannel(ch, false)}
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <ChannelThumbnail
                        logoUrl={ch.logoUrl}
                        channelNo={ch.channelNo}
                        name={ch.name}
                      />
                      <div className="min-w-0">
                        <div className="truncate font-display text-xs font-bold text-white">
                          {ch.name}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-slate-400">
                          {ch.category} · {ch.quality} · {chIsYt ? 'YouTube Live' : 'HLS'}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleFavorite(ch)}
                        title={isFav ? 'Remove from Favorites' : 'Add to Favorites'}
                        className="rounded p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-amber-300"
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            isFav ? 'fill-amber-400 text-amber-400' : ''
                          }`}
                        />
                      </button>
                      {isSelected && (
                        <span className="font-mono text-[10px] font-bold text-amber-300">
                          LIVE
                        </span>
                      )}
                      {canModifyRow && (
                        <>
                          <button
                            type="button"
                            onClick={() => startEditingChannel(ch)}
                            title={`Edit ${ch.name}`}
                            className="rounded p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-amber-300"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteChannel(ch)}
                            title={`Delete ${ch.name}`}
                            className="rounded p-1.5 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Manage Channels / Import M3U / Cloud Sync & EPG Modal */}
      {managerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Manage Channels and Import M3U"
        >
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0b1222] shadow-2xl">
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-5 py-4">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  Manage Channels, M3U Playlists &amp; Cloud Sync
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  {canManage
                    ? 'Server channels save to ISP core; custom playlists & favorites also sync cleanly to Cloud.'
                    : 'Custom channels and favorites persist in localStorage JSON + optional Google Cloud Sync.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {cloudUser ? (
                  <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-2.5 py-1.5 text-[11px] text-emerald-300">
                    <Cloud className="h-3.5 w-3.5" />
                    <span className="max-w-[140px] truncate">{cloudUser.email}</span>
                    <button
                      type="button"
                      onClick={() => void pullFromCloud(false)}
                      disabled={cloudSyncing}
                      className="ml-1 rounded px-1.5 py-0.5 font-semibold text-amber-300 hover:bg-slate-800"
                    >
                      {cloudSyncing ? '...' : 'Sync'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void signOutFromGoogleCloud()}
                      title="Disconnect Cloud Sync"
                      className="rounded p-1 text-slate-400 hover:text-rose-300"
                    >
                      <LogOut className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleGoogleSignIn()}
                    disabled={cloudSyncing}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400/60"
                  >
                    {cloudSyncing ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <LogIn className="h-3.5 w-3.5 text-amber-400" />
                    )}
                    <span>Cloud Sync (Google)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setManagerOpen(false);
                    resetChannelForm();
                  }}
                  aria-label="Close modal"
                  className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:border-amber-400/50 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Modal Tab Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#080e1b] px-5 py-2.5">
              <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1">
                <button
                  type="button"
                  onClick={() => setManagerTab('channels')}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    managerTab === 'channels'
                      ? 'bg-amber-400 font-semibold text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Film className="h-3.5 w-3.5" />
                  <span>{editingChannelId ? 'Edit Channel' : 'Add / Edit Channels'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setManagerTab('m3u')}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    managerTab === 'm3u'
                      ? 'bg-amber-400 font-semibold text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Import M3U / M3U8</span>
                </button>
                {canManage && token && (
                  <button
                    type="button"
                    onClick={() => setManagerTab('epg')}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      managerTab === 'epg'
                        ? 'bg-amber-400 font-semibold text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <CalendarClock className="h-3.5 w-3.5" />
                    <span>XMLTV EPG &amp; Xtream</span>
                  </button>
                )}
              </div>

              {customChannels.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    saveCustomChannels([]);
                    onToast('Cleared locally saved custom channels.');
                  }}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:border-rose-500/50 hover:text-rose-300"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear Local ({customChannels.length})
                </button>
              )}
            </div>

            {/* Modal Body */}
            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {managerTab === 'channels' && (
                <>
                  <form
                    onSubmit={handleSubmitChannelForm}
                    className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">
                        {editingChannelId ? 'Editing Selected Channel' : 'Add New Channel (HLS .m3u8 or YouTube Live)'}
                      </span>
                      {editingChannelId && (
                        <button
                          type="button"
                          onClick={resetChannelForm}
                          className="text-xs font-medium text-amber-300 hover:underline"
                        >
                          Cancel Edit
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs text-slate-400">Channel Name</label>
                        <input
                          type="text"
                          value={chName}
                          onChange={(e) => setChName(e.target.value)}
                          placeholder="e.g. Somoy Live / T Sports"
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                          required
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-400">Category</label>
                        <select
                          value={chCategory}
                          onChange={(e) => setChCategory(e.target.value as LiveTvCategory)}
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100"
                        >
                          {TV_CATEGORIES.filter((c) => c !== 'All' && c !== 'Favorites').map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-400">Quality</label>
                        <select
                          value={chQuality}
                          onChange={(e) =>
                            setChQuality(e.target.value as LiveTvChannelItem['quality'])
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100"
                        >
                          <option value="4K">4K</option>
                          <option value="FHD 1080p">FHD 1080p</option>
                          <option value="HD 720p">HD 720p</option>
                          <option value="SD">SD</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs text-slate-400">
                          Stream URL (.m3u8 or YouTube Live URL)
                        </label>
                        <input
                          type="url"
                          value={chStreamUrl}
                          onChange={(e) => setChStreamUrl(e.target.value)}
                          placeholder="https://.../stream.m3u8 or https://youtube.com/watch?v=..."
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100"
                          required
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-400">
                          Logo URL (Optional)
                        </label>
                        <input
                          type="url"
                          value={chLogoUrl}
                          onChange={(e) => setChLogoUrl(e.target.value)}
                          placeholder="https://example.com/logo.png"
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <input
                        type="text"
                        value={chProgram}
                        onChange={(e) => setChProgram(e.target.value)}
                        placeholder="Current Program / Show label"
                        className="min-w-[200px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                      />
                      <button
                        type="submit"
                        disabled={savingChannel}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>
                          {savingChannel
                            ? 'Saving...'
                            : editingChannelId
                              ? 'Update Channel'
                              : 'Save Channel'}
                        </span>
                      </button>
                    </div>
                  </form>

                  {/* Editable Channel Inventory inside Modal */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span className="font-semibold text-slate-200">
                        Active Channel Directory ({combinedChannels.length})
                      </span>
                      <span className="font-mono text-[11px]">
                        {cloudUser ? 'Cloud + Local Sync Active' : 'Local Storage Active'}
                      </span>
                    </div>
                    <div className="max-h-60 divide-y divide-slate-800/80 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/60">
                      {combinedChannels.map((ch) => {
                        const isCustom = customChannels.some((c) => c.id === ch.id);
                        const canModify = canManage || isCustom;
                        return (
                          <div
                            key={ch.id}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <ChannelThumbnail
                                logoUrl={ch.logoUrl}
                                channelNo={ch.channelNo}
                                name={ch.name}
                              />
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-white">{ch.name}</div>
                                <div className="truncate font-mono text-[11px] text-slate-400">
                                  CH {ch.channelNo} · {ch.category} · {ch.streamUrl}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {isCustom && (
                                <span className="font-mono text-[10px] text-amber-300">
                                  {cloudUser ? 'CLOUD' : 'LOCAL'}
                                </span>
                              )}
                              {canModify && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => startEditingChannel(ch)}
                                    className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-amber-300"
                                    title="Edit channel"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteChannel(ch)}
                                    className="rounded p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                                    title="Delete channel"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {managerTab === 'm3u' && (
                <form onSubmit={handleImportM3u} className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200">
                      Import .m3u or .m3u8 Playlist URL or Paste Raw M3U Text
                    </span>
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
                      <input
                        type="checkbox"
                        checked={replaceOnImport}
                        onChange={(e) => setReplaceOnImport(e.target.checked)}
                      />
                      <span>Replace existing list</span>
                    </label>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Remote M3U / M3U8 URL
                    </label>
                    <input
                      type="url"
                      value={importPlaylistUrl}
                      onChange={(e) => setImportPlaylistUrl(e.target.value)}
                      placeholder="https://iptv-org.github.io/iptv/countries/bd.m3u"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Or Paste #EXTM3U Playlist Text Directly
                    </label>
                    <textarea
                      rows={6}
                      value={m3uRawText}
                      onChange={(e) => setM3uRawText(e.target.value)}
                      placeholder={`#EXTM3U\n#EXTINF:-1 group-title="Sports" tvg-logo="https://example.com/logo.png",My Sports Live\nhttps://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8\n#EXTINF:-1 group-title="News",Al Jazeera YouTube\nhttps://www.youtube.com/embed/live_stream?channel=UCNye-wNBqNL5ZzHSJj3l8Bg`}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-[11px] text-slate-100"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[11px] text-slate-400">
                      {cloudUser
                        ? 'Parsed channels save locally & sync to Google Cloud Firestore.'
                        : 'Parsed channels persist cleanly in localStorage JSON.'}
                    </span>
                    <button
                      type="submit"
                      disabled={importingM3u}
                      className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60"
                    >
                      <ListPlus className="h-3.5 w-3.5" />
                      <span>{importingM3u ? 'Importing Playlist...' : 'Parse & Load Channels'}</span>
                    </button>
                  </div>
                </form>
              )}

              {managerTab === 'epg' && canManage && token && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleSyncXmltvEpg}
                    className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-xs font-bold text-white">
                        <CalendarClock className="h-4 w-4 text-amber-400" />
                        XMLTV EPG Schedule Sync (Current &amp; Next Program Guide)
                      </span>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-slate-400">XMLTV Feed URL</label>
                      <input
                        type="url"
                        value={cfgEpgUrl}
                        onChange={(e) => setCfgEpgUrl(e.target.value)}
                        placeholder="https://tv.yourisp.com/epg.xml"
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-slate-400">
                        Or Paste Raw XMLTV (&lt;tv&gt; / &lt;programme&gt;) for LAN TV Servers
                      </label>
                      <textarea
                        rows={4}
                        value={rawXmlEpg}
                        onChange={(e) => setRawXmlEpg(e.target.value)}
                        placeholder='<tv><channel id="somoy"><display-name>Somoy TV</display-name></channel><programme start="20261216190000 +0600" stop="20261216200000 +0600" channel="somoy"><title>Evening News Hour</title></programme></tv>'
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-[11px] text-slate-100"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={syncingEpg}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60"
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                        <span>{syncingEpg ? 'Syncing EPG...' : 'Sync XMLTV Guide'}</span>
                      </button>
                    </div>
                  </form>

                  <form
                    onSubmit={handleSyncXtreamApi}
                    className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-xs font-bold text-white">
                        <Server className="h-4 w-4 text-cyan-400" />
                        Xtream Codes API Auto-Pull (Live Channels + VOD)
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <input
                        type="url"
                        value={cfgXtreamHost}
                        onChange={(e) => setCfgXtreamHost(e.target.value)}
                        placeholder="http://xtream.isp.com:8080"
                        className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100"
                        required
                      />
                      <input
                        type="text"
                        value={cfgXtreamUser}
                        onChange={(e) => setCfgXtreamUser(e.target.value)}
                        placeholder="Username"
                        className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                        required
                      />
                      <input
                        type="password"
                        value={cfgXtreamPass}
                        onChange={(e) => setCfgXtreamPass(e.target.value)}
                        placeholder={liveTvServer.hasXtreamPassword ? '•••• (keep saved)' : 'Password'}
                        className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
                        <label className="flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={xtreamIncludeVod}
                            onChange={(e) => setXtreamIncludeVod(e.target.checked)}
                          />
                          <span>Also pull VOD Movies to FTP Cinema</span>
                        </label>
                        <label className="flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={xtreamReplace}
                            onChange={(e) => setXtreamReplace(e.target.checked)}
                          />
                          <span>Replace existing channels</span>
                        </label>
                      </div>
                      <button
                        type="submit"
                        disabled={syncingXtream}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${syncingXtream ? 'animate-spin' : ''}`} />
                        <span>{syncingXtream ? 'Pulling Streams...' : 'Auto-Pull Xtream'}</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Live EPG Program Guide Modal */}
      {epgModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Live TV Program Guide (EPG)"
        >
          <div className="theme-preserve-dark flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0b1222] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h3 className="flex items-center gap-2 font-display text-base font-bold text-white">
                  <CalendarClock className="h-4 w-4 text-cyan-400" />
                  <span>Live TV Program Guide (EPG Timeline)</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Real-time Now Playing, Up Next &amp; Evening Schedule — click any channel to tune instantly.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEpgModalOpen(false)}
                className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-5">
              {filteredChannels.map((ch, idx) => {
                const isActive = ch.id === activeChannel?.id;
                const progressPct = 35 + ((idx * 17) % 52);
                return (
                  <div
                    key={ch.id}
                    className={`flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                      isActive
                        ? 'border-amber-400/60 bg-amber-400/10'
                        : 'border-slate-800 bg-[#080d18]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-amber-300">
                          CH #{ch.channelNo}
                        </span>
                        <span className="font-display text-sm font-bold text-white">
                          {ch.name}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {ch.category} · {ch.quality}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                        <div className="text-cyan-200">
                          <span className="font-semibold text-cyan-400">NOW: </span>
                          {ch.currentProgram || 'Live Broadcast'}
                        </div>
                        <div className="text-slate-400">
                          <span className="font-semibold text-slate-300">NEXT: </span>
                          {ch.nextProgram || 'Prime Time Feature'}
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-amber-400"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        tuneToChannel(ch, true);
                        setEpgModalOpen(false);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 shrink-0"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>{isActive ? 'Watching' : 'Tune Live'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Parental Control / Kids Safe PIN Modal */}
      {pinModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Parental Control PIN"
        >
          <div className="theme-preserve-dark w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0b1222] p-5 text-xs text-slate-200 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h4 className="flex items-center gap-2 font-display text-sm font-bold text-white">
                <Lock className="h-4 w-4 text-emerald-400" />
                <span>Unlock Parental Controls</span>
              </h4>
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (pinInput.trim() !== parentalPin) {
                  setPinError('Incorrect 4-digit PIN (Default: 0000).');
                  return;
                }
                if (newPinInput.trim().length >= 4) {
                  const cleanNew = newPinInput.trim().slice(0, 6);
                  setParentalPin(cleanNew);
                  try {
                    window.localStorage.setItem('fibercore_tv_parental_pin_v1', cleanNew);
                  } catch {
                    // ignore
                  }
                }
                setKidsSafeMode(false);
                try {
                  window.localStorage.setItem('fibercore_tv_kids_safe_v1', '0');
                } catch {
                  // ignore
                }
                setPinModalOpen(false);
                onToast('Parental lock unlocked — all Live TV channels restored.');
              }}
              className="mt-4 space-y-3"
            >
              <div>
                <label className="mb-1 block text-slate-400">
                  Enter 4-Digit Parental PIN (Default: 0000)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    setPinError('');
                  }}
                  placeholder="0000"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm tracking-widest text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-slate-400">
                  Set New PIN (Optional)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={newPinInput}
                  onChange={(e) => setNewPinInput(e.target.value)}
                  placeholder="Leave blank to keep existing PIN"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-200"
                />
              </div>

              {pinError && <p className="text-[11px] font-semibold text-rose-400">{pinError}</p>}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPinModalOpen(false)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  Unlock Channels
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const LiveTvHub: React.FC<LiveTvHubProps> = (props) => (
  <LiveTvErrorBoundary>
    <LiveTvHubInner {...props} />
  </LiveTvErrorBoundary>
);
