/**
 * Pure, framework-agnostic server security utilities for Feelings Studio:
 * - Blocks sensitive dotfiles & server config paths (`/.env`, `/.git`, `/server.ts`, etc.)
 * - Enforces HTTPS redirects in production while preventing Host-header open redirects
 * - Provides bounded-memory sliding-window rate limiting for `/api/*` and future AI endpoints
 */

export interface SensitivePathOptions {
  isProduction: boolean;
}

const ALWAYS_BLOCKED_FILENAMES = new Set([
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vite.config.ts',
  'vite.config.js',
  'server.ts',
  'server.js',
  'metadata.json',
  'bun.lock',
  'bun.lockb',
  'yarn.lock',
  'pnpm-lock.yaml',
]);

const PRODUCTION_BLOCKED_ROOT_DIRS = new Set(['src', 'node_modules']);

/**
 * Safely decodes percent-encoded path strings up to 3 passes so obfuscated probes
 * like `/%2eenv` or `/%252eenv` cannot bypass dotfile checks.
 */
function decodePathSafely(rawPath: string): string | null {
  let current = rawPath.split('?')[0] ?? rawPath;
  for (let pass = 0; pass < 3; pass++) {
    try {
      const next = decodeURIComponent(current);
      if (next === current) break;
      current = next;
    } catch {
      // Malformed percent-encoding in URL path is treated as suspicious/blocked
      return null;
    }
  }
  return current;
}

export function isBlockedSensitivePath(
  rawPath: string,
  options: SensitivePathOptions = { isProduction: true }
): boolean {
  const decoded = decodePathSafely(rawPath);
  if (decoded === null) {
    return true;
  }

  // Reject null bytes or backslashes attempting traversal tricks
  if (decoded.includes('\0') || decoded.includes('\\')) {
    return true;
  }

  const segments = decoded
    .split('/')
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);

  if (segments.length === 0) {
    return false;
  }

  const first = segments[0].toLowerCase();

  // Allow ACME / SSL certificate verification and RFC 9116 security.txt under /.well-known
  if (first === '.well-known') {
    // Still reject traversal or nested dotfiles inside /.well-known
    return segments.slice(1).some((seg) => seg.startsWith('.') || seg === '..');
  }

  // Block path traversal segments anywhere
  if (segments.some((seg) => seg === '..' || seg === '.')) {
    return true;
  }

  // Block top-level server & config source files in all environments
  if (segments.length === 1 && ALWAYS_BLOCKED_FILENAMES.has(first)) {
    return true;
  }

  // In production, block direct access to /src/* and /node_modules/*
  if (options.isProduction && PRODUCTION_BLOCKED_ROOT_DIRS.has(first)) {
    return true;
  }

  // Check every path segment for dotfiles/dotdirs (e.g., /.env, /.env.example, /.git/config)
  for (let i = 0; i < segments.length; i++) {
    const segLower = segments[i].toLowerCase();
    if (!segLower.startsWith('.')) {
      continue;
    }

    // In Vite dev mode only, allow Vite's internal pre-bundled cache `/node_modules/.vite/...`
    if (
      !options.isProduction &&
      i === 1 &&
      first === 'node_modules' &&
      segLower === '.vite'
    ) {
      continue;
    }

    return true;
  }

  return false;
}

export interface HttpsRedirectInput {
  host?: string;
  forwardedProto?: string;
  protocol?: string;
  originalUrl: string;
  isProduction: boolean;
}

const SAFE_HOST_REGEX = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/;

function isLocalHostname(hostHeader: string): boolean {
  const trimmed = hostHeader.trim().toLowerCase();
  if (!trimmed) return true;
  if (trimmed.startsWith('[')) {
    // IPv6 host literal such as [::1]:3000
    const endBracket = trimmed.indexOf(']');
    const ipv6 = endBracket >= 0 ? trimmed.slice(1, endBracket) : trimmed;
    return ipv6 === '::1' || ipv6 === '0:0:0:0:0:0:0:1';
  }
  const hostname = trimmed.split(':')[0] ?? '';
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '0.0.0.0' ||
    hostname.endsWith('.localhost')
  );
}

/**
 * Computes a safe `https://` redirect URL when a production request arrives over plain HTTP.
 * Returns `null` for localhost, already-HTTPS requests, non-production mode, or invalid Host headers.
 */
export function getHttpsRedirectUrl(input: HttpsRedirectInput): string | null {
  if (!input.isProduction) {
    return null;
  }

  const rawProto = (input.forwardedProto ?? input.protocol ?? '').split(',')[0]?.trim().toLowerCase();
  if (!rawProto || rawProto === 'https') {
    return null;
  }

  const host = (input.host ?? '').trim();
  if (!host || isLocalHostname(host) || !SAFE_HOST_REGEX.test(host)) {
    return null;
  }

  // Guard against protocol-relative open redirects like `//evil.example`
  const sanitizedPath = input.originalUrl.startsWith('/')
    ? `/${input.originalUrl.replace(/^\/+/, '')}`
    : `/${input.originalUrl}`;

  return `https://${host}${sanitizedPath}`;
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  maxTrackedClients?: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
  retryAfterSeconds: number;
}

export interface SlidingWindowRateLimiter {
  check: (clientKey: string, nowMs?: number) => RateLimitDecision;
  reset: () => void;
  size: () => number;
}

/**
 * Bounded-memory sliding-window rate limiter for API & AI endpoints.
 */
export function createSlidingWindowRateLimiter(
  options: RateLimiterOptions
): SlidingWindowRateLimiter {
  const windowMs = Math.max(1000, options.windowMs);
  const maxRequests = Math.max(1, options.maxRequests);
  const maxTrackedClients = Math.max(10, options.maxTrackedClients ?? 5000);
  const buckets = new Map<string, number[]>();

  function pruneStaleClients(nowMs: number) {
    const cutoff = nowMs - windowMs;
    for (const [key, timestamps] of buckets.entries()) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) {
        buckets.delete(key);
      } else {
        buckets.set(key, fresh);
      }
    }
    // If still above bound (e.g. distributed flood), evict oldest entries
    while (buckets.size > maxTrackedClients) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey === undefined) break;
      buckets.delete(oldestKey);
    }
  }

  return {
    check(clientKey: string, nowMs = Date.now()): RateLimitDecision {
      const normalizedKey = clientKey.trim() || 'unknown';
      const cutoff = nowMs - windowMs;
      const existing = buckets.get(normalizedKey) ?? [];
      const active = existing.filter((t) => t > cutoff);

      if (active.length >= maxRequests) {
        buckets.set(normalizedKey, active);
        const oldestActive = active[0] ?? nowMs;
        const resetAtMs = oldestActive + windowMs;
        const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000));
        return {
          allowed: false,
          limit: maxRequests,
          remaining: 0,
          resetAtMs,
          retryAfterSeconds,
        };
      }

      active.push(nowMs);
      buckets.set(normalizedKey, active);

      if (buckets.size > maxTrackedClients) {
        pruneStaleClients(nowMs);
      }

      const oldestActive = active[0] ?? nowMs;
      return {
        allowed: true,
        limit: maxRequests,
        remaining: Math.max(0, maxRequests - active.length),
        resetAtMs: oldestActive + windowMs,
        retryAfterSeconds: 0,
      };
    },
    reset() {
      buckets.clear();
    },
    size() {
      return buckets.size;
    },
  };
}

/**
 * Standard transport and browser hardening headers.
 * Note: Intentionally omits `X-Frame-Options` and `frame-ancestors` so embedded preview iframes render cleanly.
 */
export function buildSecurityHeaders(options: {
  includeHsts: boolean;
  includeCsp?: boolean;
}): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=()',
    'X-DNS-Prefetch-Control': 'off',
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  };

  if (options.includeHsts) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }

  if (options.includeCsp) {
    headers['Content-Security-Policy'] = [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "form-action 'self'",
      "script-src 'self' https://apis.google.com https://www.gstatic.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https://lh3.googleusercontent.com",
      "media-src 'self' data: blob:",
      "connect-src 'self' https://*.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://*.firebaseio.com",
      "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
    ].join('; ');
  }

  return headers;
}

// ============================================================================
// CORS Allowlist & CSRF Origin Verification
// ============================================================================

export function parseAllowedOrigins(rawEnv?: string): Set<string> {
  const allowed = new Set<string>();
  if (!rawEnv) return allowed;
  for (const part of rawEnv.split(',')) {
    const trimmed = part.trim();
    if (!trimmed || trimmed === '*') continue; // Never allow wildcard origins
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        allowed.add(parsed.origin.toLowerCase());
      }
    } catch {
      // Ignore malformed origin entries
    }
  }
  return allowed;
}

export function isSameHostOrigin(originHeader: string, hostHeader?: string): boolean {
  if (!originHeader || !hostHeader) return false;
  try {
    const originUrl = new URL(originHeader);
    if (originUrl.protocol !== 'https:' && originUrl.protocol !== 'http:') {
      return false;
    }
    const cleanHost = hostHeader.split(',')[0]?.trim().toLowerCase() ?? '';
    return Boolean(cleanHost) && originUrl.host.toLowerCase() === cleanHost;
  } catch {
    return false;
  }
}

export function isAllowedOrigin(params: {
  origin?: string;
  host?: string;
  forwardedHost?: string;
  allowedOrigins: Set<string>;
}): boolean {
  if (!params.origin) return true; // Non-CORS / same-origin or server-to-server request
  const normalized = params.origin.trim().toLowerCase();
  if (!normalized || normalized === 'null') return false;
  if (params.allowedOrigins.has(normalized)) return true;
  if (isSameHostOrigin(params.origin, params.forwardedHost)) return true;
  if (isSameHostOrigin(params.origin, params.host)) return true;
  return false;
}

export function isCsrfSafeRequest(params: {
  method: string;
  origin?: string;
  referer?: string;
  host?: string;
  forwardedHost?: string;
  allowedOrigins: Set<string>;
}): boolean {
  const upper = params.method.toUpperCase();
  if (upper === 'GET' || upper === 'HEAD' || upper === 'OPTIONS') {
    return true;
  }

  if (params.origin) {
    return isAllowedOrigin({
      origin: params.origin,
      host: params.host,
      forwardedHost: params.forwardedHost,
      allowedOrigins: params.allowedOrigins,
    });
  }

  if (params.referer) {
    try {
      const refOrigin = new URL(params.referer).origin;
      return isAllowedOrigin({
        origin: refOrigin,
        host: params.host,
        forwardedHost: params.forwardedHost,
        allowedOrigins: params.allowedOrigins,
      });
    } catch {
      return false;
    }
  }

  // No browser Origin/Referer header (e.g., same-origin non-browser API call authenticated with Bearer token)
  return true;
}

// ============================================================================
// Input Sanitization & NoSQL / Prototype-Pollution Protection
// ============================================================================

const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Recursively inspects a parsed JSON payload to block MongoDB query operators (`$gt`, `$where`, etc.),
 * dotted key-path injection (`a.b`), and JavaScript prototype pollution keys.
 */
export function containsUnsafeJsonKey(value: unknown, depth = 0): boolean {
  if (depth > 12) return true; // Block deeply nested DoS payloads
  if (value === null || typeof value !== 'object') return false;

  if (Array.isArray(value)) {
    return value.some((item) => containsUnsafeJsonKey(item, depth + 1));
  }

  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (
      key.startsWith('$') ||
      key.includes('.') ||
      key.includes('\0') ||
      FORBIDDEN_JSON_KEYS.has(key)
    ) {
      return true;
    }
    if (containsUnsafeJsonKey(nested, depth + 1)) {
      return true;
    }
  }
  return false;
}

/**
 * Strips ASCII control characters and null bytes, normalizes whitespace, and bounds length.
 */
export function sanitizePlainText(raw: unknown, maxLength: number): string {
  if (typeof raw !== 'string') return '';
  // Remove C0 control chars except newline/tab (which collapse to single spaces) and DEL
  const cleaned = raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return cleaned.slice(0, Math.max(0, maxLength));
}

const SAFE_MEDIA_REF_REGEX = /^private-local:\/\/[a-zA-Z0-9._/-]{1,140}$/;

/**
 * Strictly allows only private local media references (`private-local://...`),
 * blocking `javascript:`, `data:`, `http:`, `https:`, and path traversal (`..`).
 */
export function sanitizeMediaRef(raw: unknown, maxLength = 160): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, maxLength);
  if (!trimmed) return '';
  if (trimmed.includes('..') || trimmed.includes('\\') || trimmed.includes('\0')) {
    return '';
  }
  return SAFE_MEDIA_REF_REGEX.test(trimmed) ? trimmed : '';
}

// ============================================================================
// Daily Spend / Budget Cap Guard (for AI & paid external endpoints)
// ============================================================================

export interface DailyBudgetDecision {
  allowed: boolean;
  used: number;
  cap: number;
  remaining: number;
  dayKey: string;
}

export interface DailyBudgetGuard {
  consume: (nowMs?: number) => DailyBudgetDecision;
  status: (nowMs?: number) => Omit<DailyBudgetDecision, 'allowed'>;
  reset: () => void;
}

export function createDailyBudgetGuard(options: { dailyCap: number }): DailyBudgetGuard {
  const cap = Math.max(1, Math.floor(options.dailyCap));
  let currentDay = '';
  let count = 0;

  function utcDayKey(nowMs: number): string {
    return new Date(nowMs).toISOString().slice(0, 10);
  }

  function syncDay(nowMs: number): string {
    const key = utcDayKey(nowMs);
    if (key !== currentDay) {
      currentDay = key;
      count = 0;
    }
    return key;
  }

  return {
    consume(nowMs = Date.now()): DailyBudgetDecision {
      const dayKey = syncDay(nowMs);
      if (count >= cap) {
        return { allowed: false, used: count, cap, remaining: 0, dayKey };
      }
      count += 1;
      return {
        allowed: true,
        used: count,
        cap,
        remaining: Math.max(0, cap - count),
        dayKey,
      };
    },
    status(nowMs = Date.now()) {
      const dayKey = syncDay(nowMs);
      return { used: count, cap, remaining: Math.max(0, cap - count), dayKey };
    },
    reset() {
      currentDay = '';
      count = 0;
    },
  };
}

// ============================================================================
// Secure File Upload Validation & Secure Cookie Options
// ============================================================================

const ALLOWED_UPLOAD_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'audio/webm',
  'audio/wav',
  'video/webm',
]);

export function validateUploadFile(params: {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  headerBytes?: Uint8Array;
  maxBytes?: number;
}): { ok: true; safeFilename: string } | { ok: false; error: string } {
  const maxBytes = params.maxBytes ?? 5 * 1024 * 1024; // 5 MB default
  const mime = params.mimeType.trim().toLowerCase().split(';')[0] ?? '';
  if (!ALLOWED_UPLOAD_MIMES.has(mime)) {
    return { ok: false, error: 'Unsupported media file type.' };
  }
  if (!Number.isFinite(params.sizeBytes) || params.sizeBytes <= 0 || params.sizeBytes > maxBytes) {
    return { ok: false, error: `File size must be between 1 byte and ${maxBytes} bytes.` };
  }

  const baseName = params.filename.replace(/\\/g, '/').split('/').pop() ?? '';
  const safeFilename = baseName.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '').slice(0, 80);
  if (!safeFilename || safeFilename.includes('..')) {
    return { ok: false, error: 'Invalid filename.' };
  }

  if (params.headerBytes && params.headerBytes.length >= 4) {
    const b = params.headerBytes;
    const isPng = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
    const isJpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    const isRiff = b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46; // WebP / WAV
    const isEbml = b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3; // WebM

    if (
      (mime === 'image/png' && !isPng) ||
      (mime === 'image/jpeg' && !isJpeg) ||
      ((mime === 'image/webp' || mime === 'audio/wav') && !isRiff) ||
      ((mime === 'audio/webm' || mime === 'video/webm') && !isEbml)
    ) {
      return { ok: false, error: 'File contents do not match the declared media type.' };
    }
  }

  return { ok: true, safeFilename };
}

/**
 * Hardened cookie defaults for iframe-compatible HTTPS environments.
 * Note: Feelings Studio keeps adult session tokens in memory (no auth cookies);
 * this helper enforces HttpOnly + Secure + SameSite=None + Partitioned if cookies are ever added.
 */
export function buildSecureCookieOptions(maxAgeMs = 12 * 60 * 60 * 1000) {
  return {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    partitioned: true,
    path: '/',
    maxAge: maxAgeMs,
  };
}

export function getProductionConfigWarnings(env: Record<string, string | undefined>): string[] {
  const warnings: string[] = [];
  if (env.NODE_ENV !== 'production') return warnings;
  if (!env.SESSION_SECRET?.trim()) {
    warnings.push('SESSION_SECRET is unset; using an ephemeral per-process signing key.');
  }
  if (!env.MONGODB_URI?.trim()) {
    warnings.push('MONGODB_URI is unset; running with the prototype in-memory data store.');
  }
  if (env.ALLOWED_ORIGINS?.includes('*')) {
    warnings.push('Wildcard (*) in ALLOWED_ORIGINS is ignored for security.');
  }
  return warnings;
}

