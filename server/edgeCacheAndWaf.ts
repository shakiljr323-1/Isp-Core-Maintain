import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import type { NextFunction, Request, Response } from 'express';
import { getSecurityPolicy } from './securityGovernanceStore.ts';

export interface EdgeSecurityConfig {
  cacheEnabled: boolean;
  defaultTtlSeconds: number;
  staleWhileRevalidateSeconds: number;
  gzipEnabled: boolean;
  wafEnabled: boolean;
  botShieldEnabled: boolean;
  strictBotMode: boolean;
  injectionGuardEnabled: boolean;
  exploitPathShieldEnabled: boolean;
  apiRateLimitPerMin: number;
  authRateLimitPer5Min: number;
  publicPostRateLimitPerMin: number;
  autoBanThreshold: number;
  autoBanMinutes: number;
  blockedIps: string[];
  allowlistedIps: string[];
  updatedAt: string;
  updatedBy: string;
}

export interface EdgeCacheEntry {
  key: string;
  contentType: string;
  bodyBuffer: Buffer;
  gzipBuffer: Buffer | null;
  etag: string;
  createdAt: number;
  expiresAt: number;
  staleUntil: number;
  hits: number;
  lastHitAt: number;
  bytes: number;
}

export interface SecurityBlockEvent {
  id: string;
  timestamp: string;
  ip: string;
  method: string;
  path: string;
  category:
    | 'Blocked IP'
    | 'Bot Scanner'
    | 'Exploit Probe'
    | 'Rate Limit'
    | 'Auth Brute-Force'
    | 'Injection Guard';
  reason: string;
  userAgent: string;
  action: 'Blocked (403)' | 'Rate Limited (429)' | 'Auto-Quarantined (403)';
}

interface RateCounter {
  count: number;
  resetAt: number;
}

interface QuarantineRecord {
  strikes: number;
  bannedUntil: number;
  lastReason: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'edge-security-config.json');

const DEFAULT_CONFIG: EdgeSecurityConfig = {
  cacheEnabled: true,
  defaultTtlSeconds: 60,
  staleWhileRevalidateSeconds: 300,
  gzipEnabled: true,
  wafEnabled: true,
  botShieldEnabled: true,
  strictBotMode: false,
  injectionGuardEnabled: true,
  exploitPathShieldEnabled: true,
  apiRateLimitPerMin: 1500,
  authRateLimitPer5Min: 180,
  publicPostRateLimitPerMin: 120,
  autoBanThreshold: 12,
  autoBanMinutes: 10,
  blockedIps: [],
  allowlistedIps: ['127.0.0.1', '::1'],
  updatedAt: new Date().toISOString(),
  updatedBy: 'SYSTEM',
};

const MAX_CACHE_ENTRIES = 250;
const MAX_SECURITY_EVENTS = 150;

// In-memory Edge Cache & Security State
const edgeCache = new Map<string, EdgeCacheEntry>();
const apiRateBuckets = new Map<string, RateCounter>();
const authRateBuckets = new Map<string, RateCounter>();
const publicPostRateBuckets = new Map<string, RateCounter>();
const ipQuarantine = new Map<string, QuarantineRecord>();
const securityEvents: SecurityBlockEvent[] = [];

const telemetry = {
  startedAt: new Date().toISOString(),
  totalRequestsInspected: 0,
  cacheHits: 0,
  cacheMisses: 0,
  cache304Hits: 0,
  cacheInvalidations: 0,
  gzipServed: 0,
  blockedBots: 0,
  blockedExploitProbes: 0,
  blockedInjections: 0,
  blockedRateLimits: 0,
  blockedManualIps: 0,
};

let cachedConfig: EdgeSecurityConfig | null = null;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function normalizeIp(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'unknown';
  if (trimmed.startsWith('::ffff:')) {
    return trimmed.slice(7);
  }
  return trimmed;
}

export function loadEdgeSecurityConfig(): EdgeSecurityConfig {
  if (cachedConfig) return cachedConfig;
  try {
    ensureDataDir();
    if (fs.existsSync(CONFIG_FILE)) {
      const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<EdgeSecurityConfig>;
      let merged: EdgeSecurityConfig = {
        ...DEFAULT_CONFIG,
        ...parsed,
        blockedIps: Array.isArray(parsed.blockedIps)
          ? Array.from(new Set(parsed.blockedIps.map(normalizeIp).filter((ip) => ip !== 'unknown')))
          : DEFAULT_CONFIG.blockedIps,
        allowlistedIps: Array.isArray(parsed.allowlistedIps)
          ? Array.from(new Set(parsed.allowlistedIps.map(normalizeIp).filter((ip) => ip !== 'unknown')))
          : DEFAULT_CONFIG.allowlistedIps,
      };
      // Automatically upgrade untouched system defaults to prevent NAT/proxy rate-limit lockouts
      let migrated = false;
      if (merged.updatedBy === 'SYSTEM') {
        if (merged.apiRateLimitPerMin <= 600) {
          merged.apiRateLimitPerMin = DEFAULT_CONFIG.apiRateLimitPerMin;
          migrated = true;
        }
        if (merged.authRateLimitPer5Min <= 60) {
          merged.authRateLimitPer5Min = DEFAULT_CONFIG.authRateLimitPer5Min;
          migrated = true;
        }
        if (merged.publicPostRateLimitPerMin <= 60) {
          merged.publicPostRateLimitPerMin = DEFAULT_CONFIG.publicPostRateLimitPerMin;
          migrated = true;
        }
        if (merged.autoBanThreshold <= 8) {
          merged.autoBanThreshold = DEFAULT_CONFIG.autoBanThreshold;
          migrated = true;
        }
      }
      cachedConfig = merged;
      if (migrated) {
        try {
          fs.writeFileSync(CONFIG_FILE, JSON.stringify(merged, null, 2), 'utf8');
        } catch {
          // Ignore read-only fs errors
        }
      }
      return cachedConfig;
    }
  } catch {
    // Fall back to defaults
  }
  cachedConfig = { ...DEFAULT_CONFIG };
  try {
    ensureDataDir();
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(cachedConfig, null, 2), 'utf8');
  } catch {
    // Ignore read-only fs errors
  }
  return cachedConfig;
}

export function saveEdgeSecurityConfig(
  patch: Partial<EdgeSecurityConfig>,
  actorName = 'Master Owner'
): EdgeSecurityConfig {
  const current = loadEdgeSecurityConfig();
  const next: EdgeSecurityConfig = {
    ...current,
    ...patch,
    defaultTtlSeconds: Math.max(5, Math.min(3600, Number(patch.defaultTtlSeconds ?? current.defaultTtlSeconds) || 60)),
    staleWhileRevalidateSeconds: Math.max(
      0,
      Math.min(86400, Number(patch.staleWhileRevalidateSeconds ?? current.staleWhileRevalidateSeconds) || 300)
    ),
    apiRateLimitPerMin: Math.max(20, Math.min(10000, Number(patch.apiRateLimitPerMin ?? current.apiRateLimitPerMin) || 600)),
    authRateLimitPer5Min: Math.max(5, Math.min(1000, Number(patch.authRateLimitPer5Min ?? current.authRateLimitPer5Min) || 60)),
    publicPostRateLimitPerMin: Math.max(
      5,
      Math.min(1000, Number(patch.publicPostRateLimitPerMin ?? current.publicPostRateLimitPerMin) || 60)
    ),
    autoBanThreshold: Math.max(2, Math.min(50, Number(patch.autoBanThreshold ?? current.autoBanThreshold) || 8)),
    autoBanMinutes: Math.max(1, Math.min(1440, Number(patch.autoBanMinutes ?? current.autoBanMinutes) || 15)),
    blockedIps: Array.isArray(patch.blockedIps)
      ? Array.from(new Set(patch.blockedIps.map(normalizeIp).filter((ip) => ip !== 'unknown'))).slice(0, 500)
      : current.blockedIps,
    allowlistedIps: Array.isArray(patch.allowlistedIps)
      ? Array.from(new Set(patch.allowlistedIps.map(normalizeIp).filter((ip) => ip !== 'unknown'))).slice(0, 200)
      : current.allowlistedIps,
    updatedAt: new Date().toISOString(),
    updatedBy: actorName,
  };
  cachedConfig = next;
  try {
    ensureDataDir();
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // Ignore fs errors
  }
  return next;
}

function getClientIp(req: Request): string {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) {
    return normalizeIp(cfIp);
  }
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return normalizeIp(forwarded.split(',')[0]);
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return normalizeIp(realIp);
  }
  return normalizeIp(req.ip || req.socket?.remoteAddress || 'unknown');
}

function recordSecurityEvent(
  event: Omit<SecurityBlockEvent, 'id' | 'timestamp'>
): void {
  const entry: SecurityBlockEvent = {
    id: `waf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    ...event,
  };
  securityEvents.unshift(entry);
  if (securityEvents.length > MAX_SECURITY_EVENTS) {
    securityEvents.length = MAX_SECURITY_EVENTS;
  }
}

function addIpStrike(ip: string, reason: string, config: EdgeSecurityConfig): boolean {
  if (!ip || ip === 'unknown' || config.allowlistedIps.includes(ip)) return false;
  const now = Date.now();
  const prev = ipQuarantine.get(ip);
  const strikes = prev && prev.bannedUntil > now - 3600_000 ? prev.strikes + 1 : 1;
  const bannedUntil =
    strikes >= config.autoBanThreshold
      ? now + config.autoBanMinutes * 60_000
      : prev?.bannedUntil || 0;
  ipQuarantine.set(ip, { strikes, bannedUntil, lastReason: reason });
  if (ipQuarantine.size > 2000) {
    const oldestKey = ipQuarantine.keys().next().value;
    if (oldestKey) ipQuarantine.delete(oldestKey);
  }
  return bannedUntil > now;
}

function consumeRateBucket(
  buckets: Map<string, RateCounter>,
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; remaining: number; resetInSec: number } {
  const now = Date.now();
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    if (buckets.size > 5000) {
      for (const [k, v] of buckets.entries()) {
        if (v.resetAt <= now) buckets.delete(k);
        if (buckets.size <= 3500) break;
      }
    }
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      resetInSec: Math.ceil(windowMs / 1000),
    };
  }
  existing.count += 1;
  const allowed = existing.count <= limit;
  return {
    allowed,
    remaining: Math.max(0, limit - existing.count),
    resetInSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

// Known malicious scanners & exploit automation UAs
const MALICIOUS_BOT_UA_REGEX =
  /\b(sqlmap|nikto|acunetix|nessus|openvas|wpscan|dirbuster|gobuster|ffuf|feroxbuster|nuclei|masscan|zgrab|havij|netsparker|appscan|burpsuite|hydra|medusa|mj12bot|dotbot|semrushbot|ahrefsbot|scrapy)\b/i;

// Common exploit / secret / CMS probe paths never legitimate in this app
const EXPLOIT_PROBE_PATH_REGEX =
  /^\/(\.env|\.git|\.svn|\.hg|\.aws|\.ssh|\.htaccess|\.htpasswd|\.ds_store|wp-admin|wp-login\.php|wp-content|wp-includes|xmlrpc\.php|phpmyadmin|pma|myadmin|cgi-bin|etc\/passwd|proc\/self|actuator\/env|actuator\/heapdump|server-status|boaform|HNAP1|solr\/admin|vendor\/phpunit)/i;

const PATH_TRAVERSAL_REGEX = /(\.\.[/\\]|%2e%2e%2f|%2e%2e\/|%2e%2e%5c|\x00)/i;

const QUERY_INJECTION_REGEX =
  /(<\s*script\b|javascript:|on(?:error|load|mouseover|focus)\s*=|\bunion\s+(?:all\s+)?select\b|;\s*(?:drop|truncate|delete)\s+table\b|\bxp_cmdshell\b|\$\{jndi:)/i;

const AUTH_ROUTE_PREFIXES = [
  '/api/auth/',
  '/api/master-owner/auth/',
  '/api/iig-portal/auth/',
  '/api/corporate-portal/login',
  '/api/interview/start',
];

const PUBLIC_POST_RATE_PREFIXES = [
  '/api/public/',
  '/api/iig/quotes',
  '/api/iig/looking-glass',
  '/api/iig/head-access-request',
];

function hasMaliciousBodyTokens(value: unknown, depth = 0): string | null {
  if (depth > 6 || value == null) return null;
  if (Array.isArray(value)) {
    for (let i = 0; i < Math.min(value.length, 100); i += 1) {
      const hit = hasMaliciousBodyTokens(value[i], depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    for (const key of Object.keys(obj)) {
      if (
        key === '__proto__' ||
        key === 'constructor' ||
        key === 'prototype' ||
        (key.startsWith('$') &&
          /^\$(?:where|ne|gt|gte|lt|lte|in|nin|or|and|not|nor|regex|expr|function)$/i.test(key))
      ) {
        return `Blocked forbidden payload operator key (${key})`;
      }
      const hit = hasMaliciousBodyTokens(obj[key], depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  if (typeof value === 'string' && value.length > 0 && value.length < 20000) {
    if (/\$\{jndi:(?:ldap|rmi|dns):/i.test(value)) {
      return 'Blocked JNDI lookup injection pattern';
    }
    if (/<script\b[^>]*>[\s\S]*?<\/script>/i.test(value)) {
      return 'Blocked inline <script> injection payload';
    }
  }
  return null;
}

/**
 * Security Hardening HTTP Headers Middleware (iFrame & Firebase-Popup Safe)
 */
export function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction) {
  const secPolicy = getSecurityPolicy();
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-Shield-Engine', 'ALOBD-EdgeWAF/2.0');
  if (secPolicy.cspStrictEnabled) {
    res.setHeader(
      'Content-Security-Policy',
      "object-src 'none'; base-uri 'self'; frame-ancestors 'self' https://aistudio.google.com https://*.google.com;"
    );
  }
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

export function maintenanceLockdownMiddleware(req: Request, res: Response, next: NextFunction) {
  const secPolicy = getSecurityPolicy();
  if (!secPolicy.maintenanceReadOnlyLockdown) {
    next();
    return;
  }
  const pathname = req.path || '/';
  const isSafeRead = req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS';
  const isMasterOrAuthRoute =
    pathname.startsWith('/api/master-owner/') ||
    pathname.startsWith('/api/auth/') ||
    pathname.startsWith('/api/iig-portal/login');
  if (pathname.startsWith('/api/') && !isSafeRead && !isMasterOrAuthRoute) {
    res.status(503).json({
      error: 'System is temporarily in Master Owner Read-Only Security Lockdown. Mutations are paused.',
    });
    return;
  }
  next();
}

/**
 * Anti-Hack & Bot Attack Protection Middleware (WAF + Rate Limiting + IP Blocklist)
 */
export function wafAndBotProtectionMiddleware(req: Request, res: Response, next: NextFunction) {
  const config = loadEdgeSecurityConfig();
  if (!config.wafEnabled) {
    next();
    return;
  }

  telemetry.totalRequestsInspected += 1;
  const ip = getClientIp(req);
  const ua = String(req.headers['user-agent'] || '');
  const rawUrl = req.originalUrl || req.url || '/';
  const pathname = req.path || '/';
  const isAllowlisted = config.allowlistedIps.includes(ip);
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
  const isAuthenticatedSession = authHeader.startsWith('Bearer ') && authHeader.length > 20;

  if (!isAllowlisted) {
    // 1. Manual IP Blocklist
    if (config.blockedIps.includes(ip)) {
      telemetry.blockedManualIps += 1;
      recordSecurityEvent({
        ip,
        method: req.method,
        path: pathname,
        category: 'Blocked IP',
        reason: 'IP matches Master Owner manual blocklist',
        userAgent: ua.slice(0, 120),
        action: 'Blocked (403)',
      });
      res.status(403).json({ error: 'Access denied by Edge Firewall.' });
      return;
    }

    // 2. Active Auto-Quarantine Check (bypassed for authenticated Bearer sessions so NAT neighbors never lock out operators)
    if (!isAuthenticatedSession) {
      const quarantine = ipQuarantine.get(ip);
      if (quarantine && quarantine.bannedUntil > Date.now()) {
        telemetry.blockedRateLimits += 1;
        const retrySec = Math.max(1, Math.ceil((quarantine.bannedUntil - Date.now()) / 1000));
        res.setHeader('Retry-After', String(retrySec));
        res.status(403).json({
          error: `Temporarily quarantined by Anti-Bot Shield (${quarantine.lastReason}). Retry in ${retrySec}s.`,
        });
        return;
      }
    }
  }

  // 3. Exploit & Sensitive File Probe Path Shield (always enforce even on localhost scans)
  if (config.exploitPathShieldEnabled && (EXPLOIT_PROBE_PATH_REGEX.test(pathname) || PATH_TRAVERSAL_REGEX.test(rawUrl))) {
    telemetry.blockedExploitProbes += 1;
    const autoBanned = addIpStrike(ip, `Exploit path probe (${pathname})`, config);
    recordSecurityEvent({
      ip,
      method: req.method,
      path: pathname.slice(0, 120),
      category: 'Exploit Probe',
      reason: 'Blocked automated vulnerability or secret-file probe',
      userAgent: ua.slice(0, 120),
      action: autoBanned ? 'Auto-Quarantined (403)' : 'Blocked (403)',
    });
    res.status(403).json({ error: 'Blocked by Edge Exploit Shield.' });
    return;
  }

  // 4. Bot / Scanner User-Agent Shield
  if (config.botShieldEnabled) {
    if (MALICIOUS_BOT_UA_REGEX.test(ua)) {
      telemetry.blockedBots += 1;
      const autoBanned = !isAllowlisted && addIpStrike(ip, 'Malicious scanner signature', config);
      recordSecurityEvent({
        ip,
        method: req.method,
        path: pathname.slice(0, 120),
        category: 'Bot Scanner',
        reason: 'Automated vulnerability scanner or scraper blocked',
        userAgent: ua.slice(0, 120),
        action: autoBanned ? 'Auto-Quarantined (403)' : 'Blocked (403)',
      });
      res.status(403).json({ error: 'Automated scanner traffic blocked.' });
      return;
    }

    if (
      !isAllowlisted &&
      config.strictBotMode &&
      pathname.startsWith('/api/') &&
      !pathname.startsWith('/api/webhooks/') &&
      req.method !== 'GET' &&
      req.method !== 'HEAD' &&
      (!ua || ua.length < 8 || /^(python-requests|go-http-client|scrapy|axios|node-fetch)/i.test(ua))
    ) {
      telemetry.blockedBots += 1;
      recordSecurityEvent({
        ip,
        method: req.method,
        path: pathname.slice(0, 120),
        category: 'Bot Scanner',
        reason: 'Strict Bot Mode rejected headless/scripted write request',
        userAgent: ua.slice(0, 120) || '(empty)',
        action: 'Blocked (403)',
      });
      res.status(403).json({ error: 'Automated write requests blocked by Strict Bot Mode.' });
      return;
    }
  }

  // 5. Query / Payload Injection Guard on /api/*
  if (config.injectionGuardEnabled && pathname.startsWith('/api/')) {
    let decodedQuery = '';
    try {
      decodedQuery = decodeURIComponent(rawUrl);
    } catch {
      decodedQuery = rawUrl;
    }
    if (QUERY_INJECTION_REGEX.test(decodedQuery)) {
      telemetry.blockedInjections += 1;
      const autoBanned = addIpStrike(ip, 'Query injection pattern', config);
      recordSecurityEvent({
        ip,
        method: req.method,
        path: pathname.slice(0, 120),
        category: 'Injection Guard',
        reason: 'Blocked SQLi/XSS/JNDI pattern in request URL/query',
        userAgent: ua.slice(0, 120),
        action: autoBanned ? 'Auto-Quarantined (403)' : 'Blocked (403)',
      });
      res.status(403).json({ error: 'Request blocked by WAF Injection Guard.' });
      return;
    }
    if (req.body && typeof req.body === 'object') {
      const bodyViolation = hasMaliciousBodyTokens(req.body);
      if (bodyViolation) {
        telemetry.blockedInjections += 1;
        const autoBanned = addIpStrike(ip, bodyViolation, config);
        recordSecurityEvent({
          ip,
          method: req.method,
          path: pathname.slice(0, 120),
          category: 'Injection Guard',
          reason: bodyViolation,
          userAgent: ua.slice(0, 120),
          action: autoBanned ? 'Auto-Quarantined (403)' : 'Blocked (403)',
        });
        res.status(403).json({ error: 'Payload rejected by WAF Injection Guard.' });
        return;
      }
    }
  }

  // 6. Sliding-Window Rate Limiting on /api/*
  if (pathname.startsWith('/api/') && !isAllowlisted) {
    // 6a. Auth brute-force limiter (IP + path; only escalates to quarantine on severe sustained brute-force 2x over limit)
    if (
      req.method === 'POST' &&
      !pathname.endsWith('/logout') &&
      AUTH_ROUTE_PREFIXES.some((p) => pathname.startsWith(p))
    ) {
      const check = consumeRateBucket(
        authRateBuckets,
        `${ip}:auth`,
        config.authRateLimitPer5Min,
        5 * 60_000
      );
      if (!check.allowed) {
        telemetry.blockedRateLimits += 1;
        const usedAttempts = (authRateBuckets.get(`${ip}:auth`)?.count || 0);
        if (usedAttempts >= config.authRateLimitPer5Min * 2) {
          addIpStrike(ip, 'Sustained auth brute-force flood', config);
        }
        recordSecurityEvent({
          ip,
          method: req.method,
          path: pathname.slice(0, 120),
          category: 'Auth Brute-Force',
          reason: `Exceeded ${config.authRateLimitPer5Min} login attempts / 5m`,
          userAgent: ua.slice(0, 120),
          action: 'Rate Limited (429)',
        });
        res.setHeader('Retry-After', String(check.resetInSec));
        res.status(429).json({
          error: `Too many authentication attempts. Please wait ${check.resetInSec}s before retrying.`,
        });
        return;
      }
    }

    // 6b. Public unauthenticated form/quote spam limiter (never auto-bans NAT IPs)
    if (
      !isAuthenticatedSession &&
      req.method === 'POST' &&
      PUBLIC_POST_RATE_PREFIXES.some((p) => pathname.startsWith(p))
    ) {
      const check = consumeRateBucket(
        publicPostRateBuckets,
        `${ip}:pubpost`,
        config.publicPostRateLimitPerMin,
        60_000
      );
      if (!check.allowed) {
        telemetry.blockedRateLimits += 1;
        recordSecurityEvent({
          ip,
          method: req.method,
          path: pathname.slice(0, 120),
          category: 'Rate Limit',
          reason: `Exceeded ${config.publicPostRateLimitPerMin} public form requests / min`,
          userAgent: ua.slice(0, 120),
          action: 'Rate Limited (429)',
        });
        res.setHeader('Retry-After', String(check.resetInSec));
        res.status(429).json({
          error: `Rate limit exceeded. Retry in ${check.resetInSec}s.`,
        });
        return;
      }
    }

    // 6c. General API flood limiter
    // - Cacheable public GET endpoints bypass shared-IP flood limits (served via RAM Edge Cache)
    // - Authenticated Bearer sessions isolate per-token with 3x operational ceiling (no cross-user NAT collision)
    const isCacheableGet =
      (req.method === 'GET' || req.method === 'HEAD') &&
      CACHEABLE_PUBLIC_GET_PATHS.has(pathname) &&
      !isAuthenticatedSession;

    if (!isCacheableGet) {
      const rateLimitCeiling = isAuthenticatedSession
        ? Math.max(1500, config.apiRateLimitPerMin * 3)
        : config.apiRateLimitPerMin;
      const rateKey = isAuthenticatedSession
        ? `tok:${crypto.createHash('sha256').update(authHeader).digest('hex').slice(0, 16)}`
        : `${ip}:api`;

      const apiCheck = consumeRateBucket(apiRateBuckets, rateKey, rateLimitCeiling, 60_000);
      res.setHeader('RateLimit-Limit', String(rateLimitCeiling));
      res.setHeader('RateLimit-Remaining', String(apiCheck.remaining));
      if (!apiCheck.allowed) {
        telemetry.blockedRateLimits += 1;
        recordSecurityEvent({
          ip,
          method: req.method,
          path: pathname.slice(0, 120),
          category: 'Rate Limit',
          reason: `Exceeded ${rateLimitCeiling} API requests / min`,
          userAgent: ua.slice(0, 120),
          action: 'Rate Limited (429)',
        });
        res.setHeader('Retry-After', String(apiCheck.resetInSec));
        res.status(429).json({
          error: `Too many requests. Retry in ${apiCheck.resetInSec}s.`,
        });
        return;
      }
    }
  }

  next();
}

// Public read-only API endpoints eligible for instant edge RAM cache + ETag + Gzip
const CACHEABLE_PUBLIC_GET_PATHS = new Set([
  '/api/public/showcase',
  '/api/public/iig-catalog',
  '/api/public/tenant-brand',
  '/api/public/portal-meta',
  '/api/public/portal-status',
  '/api/public/network-status',
  '/api/public/noc-preview',
  '/api/public/packages',
  '/api/iig/access-policy',
  '/api/iig-portal/directory',
  '/api/status/public',
]);

// Mutation prefixes that auto-invalidate cached public responses so updates show immediately
const INVALIDATING_MUTATION_PREFIXES = [
  '/api/admin/iig-cms',
  '/api/master-owner',
  '/api/iig/',
  '/api/iig-portal',
  '/api/packages',
  '/api/settings',
  '/api/head/iig-package-request',
];

function isCacheablePublicRequest(req: Request): boolean {
  if (req.method !== 'GET') return false;
  if (req.headers.authorization) return false;
  if (req.query.demo) return false;
  if (req.headers['x-bypass-cache'] === '1') return false;
  return CACHEABLE_PUBLIC_GET_PATHS.has(req.path);
}

function sendCachedEntry(req: Request, res: Response, entry: EdgeCacheEntry, config: EdgeSecurityConfig, statusHint: 'HIT' | 'STALE') {
  const ageSec = Math.max(0, Math.floor((Date.now() - entry.createdAt) / 1000));
  entry.hits += 1;
  entry.lastHitAt = Date.now();
  telemetry.cacheHits += 1;

  res.setHeader('ETag', entry.etag);
  res.setHeader(
    'Cache-Control',
    `public, max-age=${config.defaultTtlSeconds}, stale-while-revalidate=${config.staleWhileRevalidateSeconds}`
  );
  res.setHeader('X-Cache', statusHint);
  res.setHeader('X-Cache-Age', `${ageSec}s`);
  res.setHeader('Vary', 'Accept-Encoding');

  const ifNoneMatch = req.headers['if-none-match'];
  if (typeof ifNoneMatch === 'string' && ifNoneMatch === entry.etag) {
    telemetry.cache304Hits += 1;
    res.status(304).end();
    return;
  }

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  res.setHeader('Content-Type', entry.contentType);
  if (config.gzipEnabled && entry.gzipBuffer && /\bgzip\b/i.test(acceptEncoding)) {
    telemetry.gzipServed += 1;
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Length', String(entry.gzipBuffer.length));
    res.status(200).end(entry.gzipBuffer);
    return;
  }
  res.setHeader('Content-Length', String(entry.bodyBuffer.length));
  res.status(200).end(entry.bodyBuffer);
}

export function purgeEdgeCache(prefix?: string): number {
  let removed = 0;
  if (!prefix) {
    removed = edgeCache.size;
    edgeCache.clear();
  } else {
    for (const key of edgeCache.keys()) {
      if (key.startsWith(prefix)) {
        edgeCache.delete(key);
        removed += 1;
      }
    }
  }
  if (removed > 0) {
    telemetry.cacheInvalidations += 1;
  }
  return removed;
}

/**
 * In-Memory Edge Cache Server + Auto-Invalidation + Gzip Middleware
 */
export function edgeCacheMiddleware(req: Request, res: Response, next: NextFunction) {
  const config = loadEdgeSecurityConfig();

  // Auto-invalidate cache whenever authenticated mutations happen on public-facing catalogs/settings
  if (
    req.method !== 'GET' &&
    req.method !== 'HEAD' &&
    INVALIDATING_MUTATION_PREFIXES.some((prefix) => req.path.startsWith(prefix))
  ) {
    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        purgeEdgeCache();
      }
    });
    next();
    return;
  }

  if (!config.cacheEnabled || !isCacheablePublicRequest(req)) {
    if (req.path.startsWith('/api/')) {
      res.setHeader('X-Cache', 'BYPASS');
    }
    next();
    return;
  }

  const cacheKey = req.originalUrl || req.path;
  const now = Date.now();
  const existing = edgeCache.get(cacheKey);

  if (existing && existing.expiresAt > now) {
    sendCachedEntry(req, res, existing, config, 'HIT');
    return;
  }

  // Miss or expired: capture res.json to store in Edge RAM Cache
  telemetry.cacheMisses += 1;
  res.setHeader('X-Cache', 'MISS');

  const origJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    if (res.statusCode === 200 && body !== undefined) {
      try {
        const jsonText = JSON.stringify(body);
        const bodyBuffer = Buffer.from(jsonText, 'utf8');
        const etag = `"fc-${crypto.createHash('sha1').update(bodyBuffer).digest('hex').slice(0, 16)}"`;
        const gzipBuffer =
          config.gzipEnabled && bodyBuffer.length >= 512 ? zlib.gzipSync(bodyBuffer, { level: 6 }) : null;

        if (edgeCache.size >= MAX_CACHE_ENTRIES && !edgeCache.has(cacheKey)) {
          const oldestKey = edgeCache.keys().next().value;
          if (oldestKey) edgeCache.delete(oldestKey);
        }

        const entry: EdgeCacheEntry = {
          key: cacheKey,
          contentType: 'application/json; charset=utf-8',
          bodyBuffer,
          gzipBuffer,
          etag,
          createdAt: Date.now(),
          expiresAt: Date.now() + config.defaultTtlSeconds * 1000,
          staleUntil: Date.now() + (config.defaultTtlSeconds + config.staleWhileRevalidateSeconds) * 1000,
          hits: 0,
          lastHitAt: 0,
          bytes: bodyBuffer.length,
        };
        edgeCache.set(cacheKey, entry);

        res.setHeader('ETag', etag);
        res.setHeader(
          'Cache-Control',
          `public, max-age=${config.defaultTtlSeconds}, stale-while-revalidate=${config.staleWhileRevalidateSeconds}`
        );
        res.setHeader('Vary', 'Accept-Encoding');

        const ifNoneMatch = req.headers['if-none-match'];
        if (typeof ifNoneMatch === 'string' && ifNoneMatch === etag) {
          telemetry.cache304Hits += 1;
          res.status(304).end();
          return res;
        }

        const acceptEncoding = String(req.headers['accept-encoding'] || '');
        if (config.gzipEnabled && gzipBuffer && /\bgzip\b/i.test(acceptEncoding)) {
          telemetry.gzipServed += 1;
          res.setHeader('Content-Type', entry.contentType);
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Content-Length', String(gzipBuffer.length));
          res.end(gzipBuffer);
          return res;
        }
      } catch {
        // Fall back to plain res.json
      }
    }
    return origJson(body);
  }) as typeof res.json;

  next();
}

export async function warmPublicEdgeCache(port: number): Promise<{ warmed: number; routes: string[] }> {
  const routesToWarm = [
    '/api/public/showcase',
    '/api/public/iig-catalog',
    '/api/public/tenant-brand',
    '/api/public/portal-meta',
    '/api/public/packages',
    '/api/iig/access-policy',
    '/api/iig-portal/directory',
    '/api/status/public',
  ];
  const warmedRoutes: string[] = [];
  await Promise.all(
    routesToWarm.map(async (route) => {
      try {
        const resp = await fetch(`http://127.0.0.1:${port}${route}`, {
          headers: {
            'User-Agent': 'ALOBD-CacheWarmer/1.0',
            'Accept-Encoding': 'gzip',
          },
        });
        if (resp.ok) {
          warmedRoutes.push(route);
        }
      } catch {
        // Ignore single route warm failure
      }
    })
  );
  return { warmed: warmedRoutes.length, routes: warmedRoutes };
}

export function getEdgeSecurityOverview() {
  const config = loadEdgeSecurityConfig();
  const now = Date.now();
  const totalCacheLookups = telemetry.cacheHits + telemetry.cacheMisses;
  const hitRatioPct =
    totalCacheLookups > 0 ? Math.round((telemetry.cacheHits / totalCacheLookups) * 1000) / 10 : 0;

  const totalBlocked =
    telemetry.blockedBots +
    telemetry.blockedExploitProbes +
    telemetry.blockedInjections +
    telemetry.blockedRateLimits +
    telemetry.blockedManualIps;

  const cacheEntries = Array.from(edgeCache.values())
    .sort((a, b) => b.hits - a.hits)
    .map((entry) => ({
      key: entry.key,
      bytes: entry.bytes,
      gzipBytes: entry.gzipBuffer ? entry.gzipBuffer.length : entry.bytes,
      etag: entry.etag,
      hits: entry.hits,
      ageSeconds: Math.max(0, Math.floor((now - entry.createdAt) / 1000)),
      ttlRemainingSeconds: Math.max(0, Math.floor((entry.expiresAt - now) / 1000)),
    }));

  const activeQuarantines = Array.from(ipQuarantine.entries())
    .filter(([, q]) => q.bannedUntil > now)
    .map(([ip, q]) => ({
      ip,
      strikes: q.strikes,
      remainingSeconds: Math.max(0, Math.ceil((q.bannedUntil - now) / 1000)),
      lastReason: q.lastReason,
    }));

  return {
    config,
    telemetry: {
      ...telemetry,
      hitRatioPct,
      totalBlocked,
      cachedCount: edgeCache.size,
      totalCachedBytes: cacheEntries.reduce((sum, item) => sum + item.bytes, 0),
    },
    cacheEntries,
    activeQuarantines,
    recentEvents: securityEvents.slice(0, 60),
  };
}

export function unbanQuarantinedIp(ip: string): boolean {
  return ipQuarantine.delete(ip.trim());
}

export function clearSecurityEvents(): void {
  securityEvents.length = 0;
}
