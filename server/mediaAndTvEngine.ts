import crypto from 'crypto';
import dns from 'dns';
import net from 'net';
import type {
  LiveTvCategory,
  LiveTvChannelItem,
  LiveTvServerConfig,
  MediaCatalogItem,
  MediaItemCategory,
  MediaQualityLabel,
  MediaServerConfig,
  MediaSyncSourceType,
} from './types.ts';

const STREAM_PROXY_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export interface SafeUrlCheckResult {
  ok: boolean;
  url?: URL;
  isPrivateOrLocal?: boolean;
  reason?: string;
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => Number(n));
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT shared space
  if (a >= 224) return true; // Multicast / reserved
  return false;
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::') return true;
  if (normalized.startsWith('::ffff:')) {
    const v4 = normalized.slice(7);
    if (net.isIPv4(v4)) return isPrivateOrReservedIpv4(v4);
  }
  if (normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd')) {
    return true;
  }
  return false;
}

export function isPrivateIpAddress(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) return isPrivateOrReservedIpv4(ip);
  if (family === 6) return isPrivateOrReservedIpv6(ip);
  return true;
}

export async function assertSafeExternalHttpUrl(raw: unknown): Promise<SafeUrlCheckResult> {
  if (typeof raw !== 'string') {
    return { ok: false, reason: 'URL must be a non-empty string.' };
  }
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1024) {
    return { ok: false, reason: 'URL is empty or exceeds 1024 characters.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: 'Malformed URL.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Only http:// and https:// URLs can be probed or fetched.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'Embedded credentials in URL are not allowed.' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    return {
      ok: false,
      isPrivateOrLocal: true,
      reason: 'Localhost and internal metadata hostnames cannot be fetched from the cloud server.',
    };
  }

  if (net.isIP(host)) {
    if (isPrivateIpAddress(host)) {
      return {
        ok: false,
        isPrivateOrLocal: true,
        reason: `Private/LAN IP (${host}) is not directly reachable from the cloud runtime. Use a public/BDIX HTTPS domain or paste your directory/M3U output directly.`,
      };
    }
    return { ok: true, url: parsed };
  }

  try {
    const resolved = await dns.promises.lookup(host, { all: true });
    if (!resolved.length) {
      return { ok: false, reason: `DNS lookup returned no addresses for ${host}.` };
    }
    for (const entry of resolved) {
      if (isPrivateIpAddress(entry.address)) {
        return {
          ok: false,
          isPrivateOrLocal: true,
          reason: `Host ${host} resolves to private/reserved IP (${entry.address}).`,
        };
      }
    }
  } catch {
    return {
      ok: false,
      reason: `DNS could not resolve "${host}". Verify the domain or keep local LAN URLs for on-premise client playback.`,
    };
  }

  return { ok: true, url: parsed };
}

export async function probeExternalHttpServer(rawUrl: string): Promise<{
  ok: boolean;
  latencyMs: number;
  httpStatus?: number;
  isPrivateOrLocal?: boolean;
  detail: string;
}> {
  const check = await assertSafeExternalHttpUrl(rawUrl);
  if (!check.ok || !check.url) {
    return {
      ok: false,
      latencyMs: 0,
      isPrivateOrLocal: check.isPrivateOrLocal,
      detail: check.reason || 'Invalid URL.',
    };
  }

  const start = performance.now();
  try {
    let response = await fetch(check.url.toString(), {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(4500),
    });
    if (response.status === 405 || response.status === 501) {
      response = await fetch(check.url.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(4500),
      });
    }
    const latencyMs = Math.max(1, Math.round(performance.now() - start));
    const ok = response.status >= 200 && response.status < 400;
    return {
      ok,
      latencyMs,
      httpStatus: response.status,
      detail: ok
        ? `HTTP ${response.status} responded in ${latencyMs} ms.`
        : `Server returned HTTP ${response.status} (${latencyMs} ms).`,
    };
  } catch (err) {
    const latencyMs = Math.max(1, Math.round(performance.now() - start));
    const msg = err instanceof Error ? err.message : 'Connection timed out';
    return {
      ok: false,
      latencyMs,
      detail: `Probe unreachable (${msg}).`,
    };
  }
}

export function maskSecretValue(secret: string | undefined): {
  hasSecret: boolean;
  masked: string;
} {
  const trimmed = (secret || '').trim();
  if (!trimmed) return { hasSecret: false, masked: '' };
  if (trimmed.length <= 4) return { hasSecret: true, masked: '••••' };
  return { hasSecret: true, masked: `••••${trimmed.slice(-4)}` };
}

function normalizeQualityLabel(rawText: string): MediaQualityLabel {
  const upper = rawText.toUpperCase();
  if (upper.includes('2160') || upper.includes('4K') || upper.includes('UHD')) return '4K UHD';
  if (upper.includes('HDR')) return 'HDR10';
  if (upper.includes('BLURAY') || upper.includes('BDRIP')) return '1080p BluRay';
  return '1080p WEB-DL';
}

function cleanMediaTitle(filename: string): string {
  const base = decodeURIComponent(filename.split('/').pop() || filename)
    .replace(/\.(mp4|mkv|avi|webm|mov|m4v)$/i, '')
    .replace(/[._]+/g, ' ')
    .replace(/\b(2160p|1080p|720p|480p|x264|x265|hevc|bluray|web-dl|webrip|uhd|hdr10|dual audio)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return base.slice(0, 90) || 'Untitled Media';
}

function extractYearFromText(text: string): number {
  const match = text.match(/\b(19[89]\d|20[0-3]\d)\b/);
  return match ? Number(match[1]) : 2026;
}

const FALLBACK_POSTERS = [
  '/media/poster_orbital_horizon.jpg',
  '/media/poster_dhaka_noir.jpg',
  '/media/poster_crimson_heist.jpg',
  '/media/poster_alpine_echo.jpg',
  '/media/poster_shogun_blade.jpg',
  '/media/poster_starlight_drift.jpg',
];

export function parseJellyfinOrEmbyItems(
  jsonPayload: unknown,
  baseServerUrl: string,
  ftpBaseUrl: string
): MediaCatalogItem[] {
  const root = jsonPayload as { Items?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>;
  const items = Array.isArray(root) ? root : Array.isArray(root?.Items) ? root.Items : [];
  const cleanServer = baseServerUrl.replace(/\/+$/, '');
  const cleanFtp = ftpBaseUrl.replace(/\/+$/, '');
  const results: MediaCatalogItem[] = [];

  for (let i = 0; i < Math.min(items.length, 30); i++) {
    const raw = items[i];
    const id = String(raw.Id || raw.id || `jf-${Date.now()}-${i}`);
    const title = String(raw.Name || raw.title || '').trim().slice(0, 100);
    if (!title) continue;
    const rawType = String(raw.Type || '').toLowerCase();
    const type: MediaItemCategory = rawType === 'series' ? 'Series' : 'Movie';
    const year = Number(raw.ProductionYear) || 2026;
    const genres = Array.isArray(raw.Genres) && raw.Genres.length > 0
      ? raw.Genres.slice(0, 2).map(String).join(' · ')
      : 'Cinema · HD';
    const ratingNum = Number(raw.CommunityRating);
    const rating = Number.isFinite(ratingNum) && ratingNum > 0 ? ratingNum.toFixed(1) : '8.4';
    const ticks = Number(raw.RunTimeTicks);
    const mins = Number.isFinite(ticks) && ticks > 0 ? Math.round(ticks / 600_000_000) : 118;
    const duration = type === 'Series' ? 'Series Collection' : `${Math.floor(mins / 60)}h ${mins % 60}m`;
    const filePath = String(raw.Path || title);
    const quality = normalizeQualityLabel(filePath);
    const posterUrl =
      raw.ImageTags && typeof raw.ImageTags === 'object' && 'Primary' in raw.ImageTags && cleanServer.startsWith('http')
        ? `${cleanServer}/Items/${encodeURIComponent(id)}/Images/Primary?maxHeight=600`
        : FALLBACK_POSTERS[i % FALLBACK_POSTERS.length];

    results.push({
      id: `sync-${id.slice(0, 24)}`,
      title,
      type,
      year,
      genre: genres.slice(0, 64),
      rating,
      quality,
      fileSize: type === 'Series' ? 'Season Pack' : '4.8 GB',
      duration,
      language: 'Dual Audio · Sub',
      posterUrl,
      synopsis:
        String(raw.Overview || '').trim().slice(0, 380) ||
        `${title} (${year}) synced automatically from media library.`,
      watchUrl: `${cleanServer}/web/index.html#!/details?id=${encodeURIComponent(id)}`,
      downloadUrl: `${cleanServer}/Items/${encodeURIComponent(id)}/Download` || cleanFtp,
      featured: true,
      addedAt: new Date().toISOString(),
    });
  }
  return results;
}

export function parseNginxOrFtpListing(
  bodyText: string,
  baseUrl: string
): MediaCatalogItem[] {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const trimmed = bodyText.trim();
  const items: MediaCatalogItem[] = [];

  // Try Nginx autoindex_format json
  if (trimmed.startsWith('[')) {
    try {
      const entries = JSON.parse(trimmed) as Array<{ name?: string; type?: string; size?: number }>;
      if (Array.isArray(entries)) {
        entries.forEach((entry, idx) => {
          if (items.length >= 30) return;
          const name = String(entry.name || '').trim();
          if (!name || entry.type === 'directory') return;
          if (!/\.(mp4|mkv|avi|webm|mov|m4v)$/i.test(name)) return;
          const gb = entry.size ? `${(entry.size / (1024 * 1024 * 1024)).toFixed(2)} GB` : '3.8 GB';
          const title = cleanMediaTitle(name);
          const fullUrl = `${cleanBase}/${encodeURIComponent(name)}`;
          items.push({
            id: `ftp-${Date.now()}-${idx}`,
            title,
            type: /\bS\d{1,2}E?\d{0,2}\b/i.test(name) ? 'Series' : 'Movie',
            year: extractYearFromText(name),
            genre: 'FTP Library · BDIX',
            rating: '8.4',
            quality: normalizeQualityLabel(name),
            fileSize: gb,
            duration: 'Direct Play',
            language: 'BDIX High-Speed',
            posterUrl: FALLBACK_POSTERS[idx % FALLBACK_POSTERS.length],
            synopsis: `Auto-indexed from FTP directory (${name}). Direct 200 Mbps local BDIX download & streaming.`,
            watchUrl: fullUrl,
            downloadUrl: fullUrl,
            featured: true,
            addedAt: new Date().toISOString(),
          });
        });
        return items;
      }
    } catch {
      // fall through to HTML / line parsing
    }
  }

  // Parse HTML <a href="..."> directory index or plain text file list
  const hrefRegex = /href=["']([^"'?#]+\.(?:mp4|mkv|avi|webm|mov|m4v))["']/gi;
  const seen = new Set<string>();
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = hrefRegex.exec(trimmed)) !== null && items.length < 30) {
    const rawHref = match[1];
    if (seen.has(rawHref)) continue;
    seen.add(rawHref);
    const fullUrl = /^https?:\/\//i.test(rawHref)
      ? rawHref
      : `${cleanBase}/${rawHref.replace(/^\/+/, '')}`;
    const title = cleanMediaTitle(rawHref);
    items.push({
      id: `ftp-${Date.now()}-${idx}`,
      title,
      type: /\bS\d{1,2}E?\d{0,2}\b/i.test(rawHref) ? 'Series' : 'Movie',
      year: extractYearFromText(rawHref),
      genre: 'FTP Library · BDIX',
      rating: '8.3',
      quality: normalizeQualityLabel(rawHref),
      fileSize: 'Direct FTP',
      duration: 'Direct Play',
      language: 'BDIX High-Speed',
      posterUrl: FALLBACK_POSTERS[idx % FALLBACK_POSTERS.length],
      synopsis: `Auto-indexed from FTP/HTTP server (${rawHref}).`,
      watchUrl: fullUrl,
      downloadUrl: fullUrl,
      featured: true,
      addedAt: new Date().toISOString(),
    });
    idx++;
  }

  if (items.length === 0) {
    const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    lines.forEach((line, lineIdx) => {
      if (items.length >= 30) return;
      if (!/\.(mp4|mkv|avi|webm|mov|m4v)$/i.test(line)) return;
      const fullUrl = /^https?:\/\/|^ftp:\/\//i.test(line)
        ? line
        : `${cleanBase}/${line.replace(/^\/+/, '')}`;
      const title = cleanMediaTitle(line);
      items.push({
        id: `ftp-${Date.now()}-${lineIdx}`,
        title,
        type: /\bS\d{1,2}E?\d{0,2}\b/i.test(line) ? 'Series' : 'Movie',
        year: extractYearFromText(line),
        genre: 'FTP Library · BDIX',
        rating: '8.3',
        quality: normalizeQualityLabel(line),
        fileSize: 'Direct FTP',
        duration: 'Direct Play',
        language: 'BDIX High-Speed',
        posterUrl: FALLBACK_POSTERS[lineIdx % FALLBACK_POSTERS.length],
        synopsis: `Imported from FTP file index (${title}).`,
        watchUrl: fullUrl,
        downloadUrl: fullUrl,
        featured: true,
        addedAt: new Date().toISOString(),
      });
    });
  }

  return items;
}

export async function syncMediaCatalogFromRemote(params: {
  sourceType: MediaSyncSourceType;
  serverUrl: string;
  ftpUrl: string;
  apiKey?: string;
  rawDumpText?: string;
}): Promise<{
  ok: boolean;
  items: MediaCatalogItem[];
  message: string;
}> {
  if (params.rawDumpText && params.rawDumpText.trim()) {
    const trimmed = params.rawDumpText.trim();
    if (trimmed.startsWith('{') || (trimmed.startsWith('[') && trimmed.includes('"Name"'))) {
      try {
        const parsed = JSON.parse(trimmed);
        const items = parseJellyfinOrEmbyItems(parsed, params.serverUrl, params.ftpUrl);
        return {
          ok: items.length > 0,
          items,
          message:
            items.length > 0
              ? `Imported ${items.length} title(s) from pasted Jellyfin/Emby JSON.`
              : 'No Movie or Series entries found in the pasted JSON.',
        };
      } catch {
        return { ok: false, items: [], message: 'Invalid JSON payload provided.' };
      }
    }
    const items = parseNginxOrFtpListing(trimmed, params.ftpUrl || params.serverUrl);
    return {
      ok: items.length > 0,
      items,
      message:
        items.length > 0
          ? `Indexed ${items.length} media file(s) from pasted FTP/Nginx listing.`
          : 'No video files (.mp4/.mkv/.webm) detected in pasted listing.',
    };
  }

  const targetUrl =
    params.sourceType === 'Nginx Autoindex' || params.sourceType === 'FTP Directory'
      ? params.ftpUrl || params.serverUrl
      : params.serverUrl;

  const safeCheck = await assertSafeExternalHttpUrl(targetUrl);
  if (!safeCheck.ok || !safeCheck.url) {
    return {
      ok: false,
      items: [],
      message: safeCheck.reason || 'Invalid sync URL.',
    };
  }

  try {
    if (params.sourceType === 'Jellyfin API' || params.sourceType === 'Emby API') {
      const apiBase = safeCheck.url.toString().replace(/\/+$/, '');
      const itemsUrl = `${apiBase}/Items?Recursive=true&IncludeItemTypes=Movie,Series&Fields=Overview,Genres,RunTimeTicks,Path&SortBy=DateCreated&SortOrder=Descending&Limit=24`;
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (params.apiKey?.trim()) {
        headers['X-Emby-Token'] = params.apiKey.trim();
      }
      const resp = await fetch(itemsUrl, {
        headers,
        redirect: 'manual',
        signal: AbortSignal.timeout(6500),
      });
      if (!resp.ok) {
        return {
          ok: false,
          items: [],
          message: `${params.sourceType} returned HTTP ${resp.status}. Verify URL and API Key.`,
        };
      }
      const data = await resp.json();
      const items = parseJellyfinOrEmbyItems(data, apiBase, params.ftpUrl || apiBase);
      return {
        ok: items.length > 0,
        items,
        message:
          items.length > 0
            ? `Synced ${items.length} titles live from ${params.sourceType}.`
            : `${params.sourceType} connected (HTTP 200) but returned 0 Movies/Series.`,
      };
    }

    // Nginx Autoindex / FTP Directory over HTTP(S)
    const resp = await fetch(safeCheck.url.toString(), {
      redirect: 'manual',
      signal: AbortSignal.timeout(6500),
    });
    if (!resp.ok) {
      return {
        ok: false,
        items: [],
        message: `FTP/Nginx index returned HTTP ${resp.status}.`,
      };
    }
    const text = await resp.text();
    const items = parseNginxOrFtpListing(text, safeCheck.url.toString());
    return {
      ok: items.length > 0,
      items,
      message:
        items.length > 0
          ? `Synced ${items.length} media files from ${safeCheck.url.hostname}.`
          : `Connected to ${safeCheck.url.hostname}, but no .mp4/.mkv/.webm files found in directory index.`,
    };
  } catch (err) {
    return {
      ok: false,
      items: [],
      message: `Remote sync failed: ${err instanceof Error ? err.message : 'Network error'}`,
    };
  }
}

function mapM3uGroupToCategory(groupTitle: string, channelName: string): LiveTvCategory {
  const hay = `${groupTitle} ${channelName}`.toLowerCase();
  if (/sport|cricket|football|t sports|star sports|sony ten|espn|ptv/.test(hay)) return 'Sports';
  if (/news|somoy|jamuna|ekattor|independent|bbc|cnn|al jazeera|dw|france 24|24/.test(hay)) return 'News';
  if (/kid|cartoon|duronto|nick|disney|pogo/.test(hay)) return 'Kids';
  if (/entertain|drama|serial|comedy|zee|sony|colors|star plus|bongo|chorki/.test(hay)) return 'Entertainment';
  if (/movie|cinema|cine|hbo|star gold|zee cinema|flix/.test(hay)) return 'Movies';
  if (/doc|nat geo|discovery|animal|history|planet|nasa/.test(hay)) return 'Documentary';
  if (/islam|peace|quran|madani|makkah|iqra/.test(hay)) return 'Islamic';
  if (/music|mtv|gaan|9xm|vh1/.test(hay)) return 'Music';
  if (/custom/.test(hay)) return 'Custom';
  return 'Bangla';
}

function inferChannelQuality(name: string): LiveTvChannelItem['quality'] {
  const upper = name.toUpperCase();
  if (upper.includes('4K') || upper.includes('UHD')) return '4K';
  if (upper.includes('FHD') || upper.includes('1080')) return 'FHD 1080p';
  if (upper.includes('HD') || upper.includes('720')) return 'HD 720p';
  return 'SD';
}

export function parseM3uPlaylistText(
  m3uText: string,
  startingChannelNo = 101,
  maxChannels = 100
): LiveTvChannelItem[] {
  const lines = m3uText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const channels: LiveTvChannelItem[] = [];
  let pendingMeta: {
    name: string;
    group: string;
    logo?: string;
    language?: string;
  } | null = null;

  for (const line of lines) {
    if (channels.length >= maxChannels) break;
    if (line.startsWith('#EXTINF:')) {
      const logoMatch = line.match(/tvg-logo=["']([^"']+)["']/i);
      const groupMatch = line.match(/group-title=["']([^"']+)["']/i);
      const langMatch = line.match(/tvg-language=["']([^"']+)["']/i);
      const commaIdx = line.indexOf(',');
      const rawName = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : 'Live Channel';
      const logoCandidate = logoMatch?.[1]?.trim();
      const safeLogo =
        logoCandidate && /^https?:\/\//i.test(logoCandidate) ? logoCandidate : undefined;
      pendingMeta = {
        name: rawName.slice(0, 72) || 'Live Channel',
        group: groupMatch?.[1]?.trim() || '',
        logo: safeLogo,
        language: langMatch?.[1]?.trim() || 'Bangla · English',
      };
      continue;
    }

    if (line.startsWith('#')) continue;

    let parsedUrl: URL | null = null;
    try {
      const u = new URL(line);
      if (u.protocol === 'http:' || u.protocol === 'https:') {
        parsedUrl = u;
      }
    } catch {
      parsedUrl = null;
    }

    if (!parsedUrl) {
      pendingMeta = null;
      continue;
    }

    const name = pendingMeta?.name || `Channel ${channels.length + 1}`;
    const category = mapM3uGroupToCategory(pendingMeta?.group || '', name);
    channels.push({
      id: `tv-${Date.now()}-${channels.length + 1}`,
      channelNo: startingChannelNo + channels.length,
      name,
      category,
      logoUrl: pendingMeta?.logo,
      streamUrl: parsedUrl.toString(),
      quality: inferChannelQuality(name),
      currentProgram: 'Live BDIX Broadcast',
      nextProgram: 'Continuous 24/7 Feed',
      isOnline: true,
      language: pendingMeta?.language || (category === 'Bangla' || category === 'News' ? 'Bangla' : 'English'),
      addedAt: new Date().toISOString(),
    });
    pendingMeta = null;
  }

  return channels;
}

export interface StreamProxyTokenPayload {
  userId: string;
  role: string;
  channelId: string;
  exp: number;
}

export function signStreamProxyToken(payload: Omit<StreamProxyTokenPayload, 'exp'>, ttlSec = 7200): string {
  const full: StreamProxyTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSec,
  };
  const encoded = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', STREAM_PROXY_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyStreamProxyToken(token: string | undefined): StreamProxyTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', STREAM_PROXY_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as StreamProxyTokenPayload;
    if (!parsed.channelId || !parsed.userId || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function rewriteHlsManifestForProxy(
  manifestText: string,
  baseManifestUrl: string,
  channelId: string,
  streamToken: string
): string {
  const baseUrl = new URL(baseManifestUrl);
  const lines = manifestText.split(/\r?\n/);

  return lines
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;

      // Rewrite URI="..." inside #EXT-X-KEY / #EXT-X-MEDIA / #EXT-X-MAP
      if (trimmed.startsWith('#')) {
        return trimmed.replace(/URI="([^"]+)"/g, (_m, relUri: string) => {
          try {
            const abs = new URL(relUri, baseUrl).toString();
            const proxied = `/api/live-tv/segment-proxy?channelId=${encodeURIComponent(channelId)}&target=${encodeURIComponent(abs)}&st=${encodeURIComponent(streamToken)}`;
            return `URI="${proxied}"`;
          } catch {
            return `URI="${relUri}"`;
          }
        });
      }

      try {
        const absUrl = new URL(trimmed, baseUrl).toString();
        return `/api/live-tv/segment-proxy?channelId=${encodeURIComponent(channelId)}&target=${encodeURIComponent(absUrl)}&st=${encodeURIComponent(streamToken)}`;
      } catch {
        return line;
      }
    })
    .join('\n');
}

export function buildMikrotikMediaTvScript(
  media: MediaServerConfig,
  tv: LiveTvServerConfig
): string {
  const mediaIp = (media.serverIpOrCidr || '103.133.200.10/32').trim();
  const tvIp = (tv.serverIpOrCidr || '103.133.200.20/32').trim();
  const mediaHost = (() => {
    try {
      return new URL(media.serverUrl).hostname;
    } catch {
      return 'media.isp.local';
    }
  })();
  const ftpHost = (() => {
    try {
      return new URL(media.ftpUrl).hostname;
    } catch {
      return 'ftp.isp.local';
    }
  })();
  const tvHost = (() => {
    try {
      return new URL(tv.playlistUrl).hostname;
    } catch {
      return 'tv.isp.local';
    }
  })();

  const listName = media.mikrotikBypassListName || 'BDIX_FTP_MEDIA_SERVERS';
  const mediaPureIp = mediaIp.split('/')[0];
  const tvPureIp = tvIp.split('/')[0];

  return `# =====================================================================
# MikroTik RouterOS v7 — NOC FTP Movie & Live TV Server Integration
# Managed By: ${media.managedByTeam || 'NOC Operations Team'}
# Movie/FTP Server: ${media.serverName} (${mediaIp}) -> ${media.bdixBoostMbps}M Boost
# Live TV Server:   ${tv.serverName} (${tvIp}) -> ${tv.bdixBoostMbps}M Boost
# =====================================================================

/ip firewall address-list
remove [find list="${listName}"]
add list="${listName}" address=${mediaIp} comment="FTP & Movie Server (${media.engine})"
add list="${listName}" address=${tvIp} comment="Live TV IPTV Server (${tv.engine})"

/ip dns static
remove [find comment="NOC-MEDIA-TV-AUTO"]
add name="${mediaHost}" address=${mediaPureIp} comment="NOC-MEDIA-TV-AUTO"
add name="${ftpHost}" address=${mediaPureIp} comment="NOC-MEDIA-TV-AUTO"
add name="${tvHost}" address=${tvPureIp} comment="NOC-MEDIA-TV-AUTO"

/ip firewall mangle
remove [find comment~"NOC-BDIX-MEDIA"]
add chain=prerouting action=mark-connection new-connection-mark=cm_bdix_media passthrough=yes dst-address-list="${listName}" comment="NOC-BDIX-MEDIA-CONN"
add chain=prerouting action=mark-packet new-packet-mark=pm_bdix_media passthrough=no connection-mark=cm_bdix_media comment="NOC-BDIX-MEDIA-PKT"
add chain=postrouting action=mark-connection new-connection-mark=cm_bdix_media_dl passthrough=yes src-address-list="${listName}" comment="NOC-BDIX-MEDIA-DL-CONN"
add chain=postrouting action=mark-packet new-packet-mark=pm_bdix_media_dl passthrough=no connection-mark=cm_bdix_media_dl comment="NOC-BDIX-MEDIA-DL-PKT"

/queue tree
remove [find name="BDIX-MEDIA-TV-DOWNLOAD"]
add name="BDIX-MEDIA-TV-DOWNLOAD" parent=global packet-mark=pm_bdix_media_dl max-limit=${Math.max(100, media.bdixBoostMbps + tv.bdixBoostMbps)}M priority=2 queue=default comment="NOC BDIX Movie/FTP + Live TV Boost"

# Restrict FTP/Live TV access only to active paid PPPoE subscribers (ACTIVE_SUBSCRIBERS list)
/ip firewall filter
add chain=forward dst-address-list="${listName}" src-address-list=!ACTIVE_SUBSCRIBERS action=drop comment="NOC-BLOCK-EXPIRED-MEDIA-TV" place-before=0
`;
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/<[^>]+>/g, '')
    .trim();
}

function parseXmltvTimestamp(raw: string | undefined): number | null {
  if (!raw) return null;
  const match = raw.trim().match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\s*([+-]\d{2})(\d{2}))?/);
  if (!match) return null;
  const [, yr, mo, dy, hr, mn, sc, tzSignH, tzM] = match;
  const utcMs = Date.UTC(
    Number(yr),
    Number(mo) - 1,
    Number(dy),
    Number(hr),
    Number(mn),
    Number(sc)
  );
  if (!tzSignH || !tzM) return utcMs;
  const sign = tzSignH.startsWith('-') ? -1 : 1;
  const offsetHours = Math.abs(Number(tzSignH));
  const offsetMins = Number(tzM);
  return utcMs - sign * (offsetHours * 60 + offsetMins) * 60_000;
}

function normalizeChannelKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(hd|fhd|uhd|4k|sd|bdix|live|tv|channel|24\/7)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

export function applyXmltvToChannels(
  xmlText: string,
  channels: LiveTvChannelItem[],
  nowMs = Date.now()
): { updatedCount: number; parsedPrograms: number; channels: LiveTvChannelItem[] } {
  // 1) Map XMLTV <channel id="..."> to display-names
  const channelIdToKeys = new Map<string, string[]>();
  const channelRegex = /<channel\b[^>]*\bid=["']([^"']+)["'][^>]*>([\s\S]*?)<\/channel>/gi;
  let chMatch: RegExpExecArray | null;
  while ((chMatch = channelRegex.exec(xmlText)) !== null) {
    const chId = chMatch[1].trim();
    const inner = chMatch[2];
    const keys: string[] = [normalizeChannelKey(chId)];
    const dnRegex = /<display-name[^>]*>([\s\S]*?)<\/display-name>/gi;
    let dnMatch: RegExpExecArray | null;
    while ((dnMatch = dnRegex.exec(inner)) !== null) {
      const k = normalizeChannelKey(decodeXmlEntities(dnMatch[1]));
      if (k) keys.push(k);
    }
    channelIdToKeys.set(chId, Array.from(new Set(keys.filter(Boolean))));
  }

  // 2) Collect <programme> entries per normalized key
  interface XmlProgramme {
    startMs: number | null;
    stopMs: number | null;
    title: string;
  }
  const programsByKey = new Map<string, XmlProgramme[]>();
  const progRegex = /<programme\b([^>]*)>([\s\S]*?)<\/programme>/gi;
  let pMatch: RegExpExecArray | null;
  let parsedPrograms = 0;

  while ((pMatch = progRegex.exec(xmlText)) !== null) {
    const attrs = pMatch[1];
    const body = pMatch[2];
    const chIdMatch = attrs.match(/\bchannel=["']([^"']+)["']/i);
    if (!chIdMatch) continue;
    const chId = chIdMatch[1].trim();
    const startMatch = attrs.match(/\bstart=["']([^"']+)["']/i);
    const stopMatch = attrs.match(/\bstop=["']([^"']+)["']/i);
    const titleMatch = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? decodeXmlEntities(titleMatch[1]).slice(0, 80) : '';
    if (!title) continue;

    parsedPrograms += 1;
    const entry: XmlProgramme = {
      startMs: parseXmltvTimestamp(startMatch?.[1]),
      stopMs: parseXmltvTimestamp(stopMatch?.[1]),
      title,
    };

    const keys = channelIdToKeys.get(chId) || [normalizeChannelKey(chId)];
    for (const k of keys) {
      if (!k) continue;
      const arr = programsByKey.get(k);
      if (arr) arr.push(entry);
      else programsByKey.set(k, [entry]);
    }
  }

  // 3) Match to channels
  let updatedCount = 0;
  const nextChannels = channels.map((ch) => {
    const chKey = normalizeChannelKey(ch.name);
    if (!chKey) return ch;
    let progs = programsByKey.get(chKey);
    if (!progs) {
      for (const [k, list] of programsByKey.entries()) {
        if (k.includes(chKey) || chKey.includes(k)) {
          progs = list;
          break;
        }
      }
    }
    if (!progs || progs.length === 0) return ch;

    const sorted = [...progs].sort((a, b) => (a.startMs || 0) - (b.startMs || 0));
    const current = sorted.find(
      (p) => p.startMs !== null && p.stopMs !== null && p.startMs <= nowMs && nowMs < p.stopMs
    );
    const upcoming = sorted.find((p) => p.startMs !== null && p.startMs >= nowMs);
    const nextAfterCurrent = current
      ? sorted.find((p) => p !== current && (p.startMs || 0) >= (current.stopMs || nowMs))
      : undefined;

    const resolvedCurrent = current?.title || sorted[0]?.title;
    const resolvedNext = nextAfterCurrent?.title || upcoming?.title || sorted[1]?.title;

    if (!resolvedCurrent) return ch;
    updatedCount += 1;
    return {
      ...ch,
      currentProgram: resolvedCurrent,
      nextProgram: resolvedNext || ch.nextProgram || 'Scheduled Program',
    };
  });

  return { updatedCount, parsedPrograms, channels: nextChannels };
}

export async function syncLiveTvEpgFromXml(params: {
  channels: LiveTvChannelItem[];
  epgUrl?: string;
  rawXml?: string;
}): Promise<{
  ok: boolean;
  updatedCount: number;
  parsedPrograms: number;
  channels: LiveTvChannelItem[];
  message: string;
}> {
  let xmlText = (params.rawXml || '').trim();
  if (!xmlText) {
    if (!params.epgUrl || !params.epgUrl.trim()) {
      return {
        ok: false,
        updatedCount: 0,
        parsedPrograms: 0,
        channels: params.channels,
        message: 'Provide an XMLTV EPG URL or paste raw XMLTV <tv> guide data.',
      };
    }
    const safeCheck = await assertSafeExternalHttpUrl(params.epgUrl);
    if (!safeCheck.ok || !safeCheck.url) {
      return {
        ok: false,
        updatedCount: 0,
        parsedPrograms: 0,
        channels: params.channels,
        message: safeCheck.reason || 'Invalid XMLTV URL.',
      };
    }
    try {
      const resp = await fetch(safeCheck.url.toString(), {
        redirect: 'manual',
        signal: AbortSignal.timeout(8000),
      });
      if (!resp.ok) {
        return {
          ok: false,
          updatedCount: 0,
          parsedPrograms: 0,
          channels: params.channels,
          message: `EPG server returned HTTP ${resp.status}. Paste XMLTV directly if LAN-only.`,
        };
      }
      xmlText = (await resp.text()).slice(0, 4_000_000);
    } catch (err) {
      return {
        ok: false,
        updatedCount: 0,
        parsedPrograms: 0,
        channels: params.channels,
        message: `Could not reach XMLTV server: ${err instanceof Error ? err.message : 'Network error'}`,
      };
    }
  }

  if (!xmlText.includes('<programme') && !xmlText.includes('<tv')) {
    return {
      ok: false,
      updatedCount: 0,
      parsedPrograms: 0,
      channels: params.channels,
      message: 'Input does not look like valid XMLTV (<tv> / <programme>) content.',
    };
  }

  const applied = applyXmltvToChannels(xmlText, params.channels);
  return {
    ok: applied.parsedPrograms > 0,
    updatedCount: applied.updatedCount,
    parsedPrograms: applied.parsedPrograms,
    channels: applied.channels,
    message:
      applied.updatedCount > 0
        ? `Synced EPG for ${applied.updatedCount} channel(s) from ${applied.parsedPrograms} XMLTV program entries.`
        : `Parsed ${applied.parsedPrograms} XMLTV program(s), but none matched your active channel names yet.`,
  };
}

export async function syncFromXtreamCodesApi(params: {
  xtreamHost: string;
  xtreamUsername: string;
  xtreamPassword: string;
  startingChannelNo?: number;
  includeVod?: boolean;
}): Promise<{
  ok: boolean;
  liveChannels: LiveTvChannelItem[];
  vodItems: MediaCatalogItem[];
  message: string;
}> {
  const safeCheck = await assertSafeExternalHttpUrl(params.xtreamHost);
  if (!safeCheck.ok || !safeCheck.url) {
    return {
      ok: false,
      liveChannels: [],
      vodItems: [],
      message: safeCheck.reason || 'Invalid Xtream Codes Host URL.',
    };
  }

  const username = params.xtreamUsername.trim();
  const password = params.xtreamPassword.trim();
  if (!username || !password) {
    return {
      ok: false,
      liveChannels: [],
      vodItems: [],
      message: 'Xtream username and password are required.',
    };
  }

  const baseUrl = safeCheck.url.toString().replace(/\/+$/, '');
  const authQs = `username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`;

  try {
    const [catResp, streamResp] = await Promise.all([
      fetch(`${baseUrl}/player_api.php?${authQs}&action=get_live_categories`, {
        redirect: 'manual',
        signal: AbortSignal.timeout(7000),
      }),
      fetch(`${baseUrl}/player_api.php?${authQs}&action=get_live_streams`, {
        redirect: 'manual',
        signal: AbortSignal.timeout(8000),
      }),
    ]);

    if (!streamResp.ok) {
      return {
        ok: false,
        liveChannels: [],
        vodItems: [],
        message: `Xtream API returned HTTP ${streamResp.status}. Verify host, username, and password.`,
      };
    }

    const catMap = new Map<string, string>();
    if (catResp.ok) {
      try {
        const cats = (await catResp.json()) as Array<{ category_id?: string | number; category_name?: string }>;
        if (Array.isArray(cats)) {
          for (const c of cats) {
            if (c.category_id !== undefined && c.category_name) {
              catMap.set(String(c.category_id), String(c.category_name));
            }
          }
        }
      } catch {
        // Ignore category parse error
      }
    }

    const rawStreams = (await streamResp.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(rawStreams)) {
      return {
        ok: false,
        liveChannels: [],
        vodItems: [],
        message: 'Xtream API did not return a valid live streams array.',
      };
    }

    const startNo = params.startingChannelNo || 101;
    const liveChannels: LiveTvChannelItem[] = [];
    for (let i = 0; i < Math.min(rawStreams.length, 150); i++) {
      const s = rawStreams[i];
      const streamId = String(s.stream_id || '').trim();
      const name = String(s.name || '').trim().slice(0, 72);
      if (!streamId || !name) continue;
      const groupName = catMap.get(String(s.category_id || '')) || '';
      const category = mapM3uGroupToCategory(groupName, name);
      const icon = typeof s.stream_icon === 'string' && /^https?:\/\//i.test(s.stream_icon.trim())
        ? s.stream_icon.trim()
        : undefined;
      liveChannels.push({
        id: `xt-${streamId}`,
        channelNo: startNo + liveChannels.length,
        name,
        category,
        logoUrl: icon,
        streamUrl: `${baseUrl}/live/${encodeURIComponent(username)}/${encodeURIComponent(password)}/${encodeURIComponent(streamId)}.m3u8`,
        quality: inferChannelQuality(name),
        currentProgram: 'Xtream Live Feed',
        nextProgram: '24/7 Broadcast',
        isOnline: true,
        language: category === 'Bangla' || category === 'News' ? 'Bangla' : 'English',
        addedAt: new Date().toISOString(),
      });
    }

    const vodItems: MediaCatalogItem[] = [];
    if (params.includeVod) {
      try {
        const vodResp = await fetch(`${baseUrl}/player_api.php?${authQs}&action=get_vod_streams`, {
          redirect: 'manual',
          signal: AbortSignal.timeout(7000),
        });
        if (vodResp.ok) {
          const rawVods = (await vodResp.json()) as Array<Record<string, unknown>>;
          if (Array.isArray(rawVods)) {
            for (let i = 0; i < Math.min(rawVods.length, 40); i++) {
              const v = rawVods[i];
              const sid = String(v.stream_id || '').trim();
              const title = String(v.name || '').trim().slice(0, 90);
              if (!sid || !title) continue;
              const ext = String(v.container_extension || 'mp4').replace(/[^a-z0-9]/gi, '') || 'mp4';
              const poster = typeof v.stream_icon === 'string' && /^https?:\/\//i.test(v.stream_icon.trim())
                ? v.stream_icon.trim()
                : FALLBACK_POSTERS[i % FALLBACK_POSTERS.length];
              vodItems.push({
                id: `xt-vod-${sid}`,
                title,
                type: 'Movie',
                year: extractYearFromText(title),
                genre: 'Xtream VOD · HD',
                rating: Number(v.rating) > 0 ? String(Number(v.rating).toFixed(1)) : '8.2',
                quality: normalizeQualityLabel(title),
                fileSize: 'BDIX Stream',
                duration: '2h 00m',
                language: 'Dual Audio',
                posterUrl: poster,
                synopsis: 'Imported automatically via NOC Xtream Codes API VOD sync.',
                watchUrl: `${baseUrl}/movie/${encodeURIComponent(username)}/${encodeURIComponent(password)}/${encodeURIComponent(sid)}.${ext}`,
                downloadUrl: `${baseUrl}/movie/${encodeURIComponent(username)}/${encodeURIComponent(password)}/${encodeURIComponent(sid)}.${ext}`,
                featured: false,
                addedAt: new Date().toISOString(),
              });
            }
          }
        }
      } catch {
        // Optional VOD fetch failure shouldn't fail live stream sync
      }
    }

    return {
      ok: liveChannels.length > 0,
      liveChannels,
      vodItems,
      message:
        liveChannels.length > 0
          ? `Pulled ${liveChannels.length} live channel(s)${vodItems.length > 0 ? ` and ${vodItems.length} VOD movie(s)` : ''} from Xtream Codes API.`
          : 'Connected to Xtream API, but 0 live streams were returned for this account.',
    };
  } catch (err) {
    return {
      ok: false,
      liveChannels: [],
      vodItems: [],
      message: `Xtream API connection failed: ${err instanceof Error ? err.message : 'Network error'}`,
    };
  }
}

