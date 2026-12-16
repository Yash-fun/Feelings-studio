import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSecureCookieOptions,
  buildSecurityHeaders,
  containsUnsafeJsonKey,
  createDailyBudgetGuard,
  createSlidingWindowRateLimiter,
  getHttpsRedirectUrl,
  getProductionConfigWarnings,
  isAllowedOrigin,
  isBlockedSensitivePath,
  isCsrfSafeRequest,
  parseAllowedOrigins,
  sanitizeMediaRef,
  sanitizePlainText,
  validateUploadFile,
} from './serverSecurity';

test('isBlockedSensitivePath blocks .env, .git, encoded dotfiles, and server config files', () => {
  const blocked = [
    '/.env',
    '/.env.local',
    '/.env.example',
    '/.env.production',
    '/%2eenv',
    '/%252eenv',
    '/.git/config',
    '/.git/HEAD',
    '/.aistudio/secret',
    '/nested/.env',
    '/package.json',
    '/tsconfig.json',
    '/vite.config.ts',
    '/server.ts',
    '/metadata.json',
    '/..%2f.env',
    '/%E0%A4%A',
  ];

  for (const pathname of blocked) {
    assert.equal(
      isBlockedSensitivePath(pathname, { isProduction: true }),
      true,
      `Expected production to block ${pathname}`
    );
    assert.equal(
      isBlockedSensitivePath(pathname, { isProduction: false }),
      true,
      `Expected dev to block ${pathname}`
    );
  }
});

test('isBlockedSensitivePath allows normal app routes, assets, .well-known, and Vite dev cache in dev', () => {
  const allowedInProd = [
    '/',
    '/studio',
    '/music-room',
    '/film-room',
    '/api/health',
    '/assets/index-abc.js',
    '/favicon.svg',
    '/.well-known/acme-challenge/token123',
    '/.well-known/security.txt',
  ];

  for (const pathname of allowedInProd) {
    assert.equal(
      isBlockedSensitivePath(pathname, { isProduction: true }),
      false,
      `Expected production to allow ${pathname}`
    );
  }

  // Vite dev cache allowed only in dev, blocked in production
  assert.equal(
    isBlockedSensitivePath('/node_modules/.vite/deps/react.js', { isProduction: false }),
    false
  );
  assert.equal(
    isBlockedSensitivePath('/node_modules/.vite/deps/react.js', { isProduction: true }),
    true
  );
  assert.equal(isBlockedSensitivePath('/src/App.tsx', { isProduction: false }), false);
  assert.equal(isBlockedSensitivePath('/src/App.tsx', { isProduction: true }), true);
});

test('getHttpsRedirectUrl redirects external HTTP in production and blocks open redirects', () => {
  assert.equal(
    getHttpsRedirectUrl({
      host: 'feelings.example.com',
      forwardedProto: 'http',
      originalUrl: '/music-room?mood=happy',
      isProduction: true,
    }),
    'https://feelings.example.com/music-room?mood=happy'
  );

  // Already HTTPS -> no redirect
  assert.equal(
    getHttpsRedirectUrl({
      host: 'feelings.example.com',
      forwardedProto: 'https',
      originalUrl: '/',
      isProduction: true,
    }),
    null
  );

  // Localhost -> never redirect
  assert.equal(
    getHttpsRedirectUrl({
      host: 'localhost:3000',
      forwardedProto: 'http',
      originalUrl: '/',
      isProduction: true,
    }),
    null
  );
  assert.equal(
    getHttpsRedirectUrl({
      host: '127.0.0.1:3000',
      forwardedProto: 'http',
      originalUrl: '/',
      isProduction: true,
    }),
    null
  );

  // Dev mode -> no redirect
  assert.equal(
    getHttpsRedirectUrl({
      host: 'feelings.example.com',
      forwardedProto: 'http',
      originalUrl: '/',
      isProduction: false,
    }),
    null
  );

  // Malicious Host header -> rejected
  assert.equal(
    getHttpsRedirectUrl({
      host: 'evil.com/phish@feelings.example.com',
      forwardedProto: 'http',
      originalUrl: '/',
      isProduction: true,
    }),
    null
  );

  // Protocol-relative path normalized safely
  assert.equal(
    getHttpsRedirectUrl({
      host: 'feelings.example.com',
      forwardedProto: 'http',
      originalUrl: '//evil.com/steal',
      isProduction: true,
    }),
    'https://feelings.example.com/evil.com/steal'
  );
});

test('createSlidingWindowRateLimiter enforces per-IP limits and recovers after window expires', () => {
  const limiter = createSlidingWindowRateLimiter({
    windowMs: 60_000,
    maxRequests: 3,
    maxTrackedClients: 100,
  });

  const t0 = 1_700_000_000_000;
  const r1 = limiter.check('203.0.113.10', t0);
  const r2 = limiter.check('203.0.113.10', t0 + 1000);
  const r3 = limiter.check('203.0.113.10', t0 + 2000);
  const r4 = limiter.check('203.0.113.10', t0 + 3000);

  assert.equal(r1.allowed, true);
  assert.equal(r1.remaining, 2);
  assert.equal(r2.allowed, true);
  assert.equal(r2.remaining, 1);
  assert.equal(r3.allowed, true);
  assert.equal(r3.remaining, 0);
  assert.equal(r4.allowed, false);
  assert.equal(r4.remaining, 0);
  assert.ok(r4.retryAfterSeconds >= 57);

  // Different IP is unaffected
  const other = limiter.check('198.51.100.25', t0 + 3000);
  assert.equal(other.allowed, true);
  assert.equal(other.remaining, 2);

  // After first two requests expire (t0 + 61_000), t0 + 2000 is still active so 1 slot remains
  const partialWindow = limiter.check('203.0.113.10', t0 + 61_000);
  assert.equal(partialWindow.allowed, true);
  assert.equal(partialWindow.remaining, 1);

  // After the entire window elapses past the last request, full quota resets
  const afterWindow = limiter.check('203.0.113.10', t0 + 122_000);
  assert.equal(afterWindow.allowed, true);
  assert.equal(afterWindow.remaining, 2);
});

test('buildSecurityHeaders applies transport, COOP, and optional CSP without blocking iframe previews', () => {
  const prodHeaders = buildSecurityHeaders({ includeHsts: true, includeCsp: true });
  assert.equal(prodHeaders['X-Content-Type-Options'], 'nosniff');
  assert.equal(prodHeaders['Referrer-Policy'], 'strict-origin-when-cross-origin');
  assert.equal(prodHeaders['Cross-Origin-Opener-Policy'], 'same-origin-allow-popups');
  assert.ok(prodHeaders['Strict-Transport-Security']?.includes('max-age=31536000'));
  assert.ok(prodHeaders['Content-Security-Policy']?.includes("object-src 'none'"));
  assert.equal(prodHeaders['Content-Security-Policy']?.includes('frame-ancestors'), false);
  assert.equal('X-Frame-Options' in prodHeaders, false);

  const devHeaders = buildSecurityHeaders({ includeHsts: false, includeCsp: false });
  assert.equal('Strict-Transport-Security' in devHeaders, false);
  assert.equal('Content-Security-Policy' in devHeaders, false);
});

test('CORS allowlist and CSRF origin guards block cross-site requests and ignore wildcards', () => {
  const allowed = parseAllowedOrigins('*, https://app.feelingsstudio.org, invalid-url');
  assert.equal(allowed.has('*'), false);
  assert.equal(allowed.has('https://app.feelingsstudio.org'), true);

  assert.equal(
    isAllowedOrigin({
      origin: 'https://app.feelingsstudio.org',
      host: 'localhost:3000',
      allowedOrigins: allowed,
    }),
    true
  );
  assert.equal(
    isAllowedOrigin({
      origin: 'http://localhost:3000',
      host: 'localhost:3000',
      allowedOrigins: allowed,
    }),
    true
  );
  assert.equal(
    isAllowedOrigin({
      origin: 'https://evil.example',
      host: 'localhost:3000',
      allowedOrigins: allowed,
    }),
    false
  );
  assert.equal(
    isAllowedOrigin({
      origin: 'null',
      host: 'localhost:3000',
      allowedOrigins: allowed,
    }),
    false
  );

  assert.equal(
    isCsrfSafeRequest({
      method: 'POST',
      origin: 'https://evil.example',
      host: 'localhost:3000',
      allowedOrigins: allowed,
    }),
    false
  );
  assert.equal(
    isCsrfSafeRequest({
      method: 'POST',
      referer: 'https://evil.example/form',
      host: 'localhost:3000',
      allowedOrigins: allowed,
    }),
    false
  );
  assert.equal(
    isCsrfSafeRequest({
      method: 'POST',
      origin: 'http://localhost:3000',
      host: 'localhost:3000',
      allowedOrigins: allowed,
    }),
    true
  );
});

test('containsUnsafeJsonKey blocks MongoDB operators, dotted paths, and prototype pollution keys', () => {
  assert.equal(containsUnsafeJsonKey({ email: 'a@b.com', nested: { ok: true } }), false);
  assert.equal(containsUnsafeJsonKey({ email: { $ne: '' } }), true);
  assert.equal(containsUnsafeJsonKey({ 'a.b': 1 }), true);
  assert.equal(containsUnsafeJsonKey(JSON.parse('{"__proto__":{"admin":true}}')), true);
  assert.equal(containsUnsafeJsonKey({ constructor: { prototype: {} } }), true);
});

test('sanitizePlainText and sanitizeMediaRef strip control characters and block dangerous URI schemes', () => {
  assert.equal(sanitizePlainText('  Sunny\u0000\u0007\n  Owl  ', 40), 'Sunny Owl');
  assert.equal(sanitizeMediaRef('private-local://episode/ep-123'), 'private-local://episode/ep-123');
  assert.equal(sanitizeMediaRef('javascript:alert(1)'), '');
  assert.equal(sanitizeMediaRef('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeMediaRef('https://evil.example/payload.mp4'), '');
  assert.equal(sanitizeMediaRef('private-local://../etc/passwd'), '');
});

test('createDailyBudgetGuard enforces daily AI spend cap and resets on next UTC day', () => {
  const guard = createDailyBudgetGuard({ dailyCap: 2 });
  const day1 = Date.parse('2026-12-15T10:00:00Z');
  const day2 = Date.parse('2026-12-16T00:01:00Z');

  assert.equal(guard.consume(day1).allowed, true);
  assert.equal(guard.consume(day1).allowed, true);
  assert.equal(guard.consume(day1).allowed, false);
  assert.equal(guard.consume(day2).allowed, true);
});

test('validateUploadFile checks MIME allowlist, size bounds, filename safety, and magic bytes', () => {
  const pngMagic = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
  const fakeMagic = new Uint8Array([0x3c, 0x73, 0x63, 0x72]); // "<scr"

  assert.equal(
    validateUploadFile({
      filename: '../../drawing.png',
      mimeType: 'image/png',
      sizeBytes: 1024,
      headerBytes: pngMagic,
    }).ok,
    true
  );
  assert.equal(
    validateUploadFile({
      filename: 'shell.html',
      mimeType: 'text/html',
      sizeBytes: 120,
    }).ok,
    false
  );
  assert.equal(
    validateUploadFile({
      filename: 'fake.png',
      mimeType: 'image/png',
      sizeBytes: 120,
      headerBytes: fakeMagic,
    }).ok,
    false
  );
});

test('buildSecureCookieOptions and getProductionConfigWarnings enforce safe defaults', () => {
  const cookie = buildSecureCookieOptions();
  assert.equal(cookie.httpOnly, true);
  assert.equal(cookie.secure, true);
  assert.equal(cookie.sameSite, 'none');
  assert.equal(cookie.partitioned, true);

  assert.equal(getProductionConfigWarnings({ NODE_ENV: 'development' }).length, 0);
  const prodWarnings = getProductionConfigWarnings({
    NODE_ENV: 'production',
    ALLOWED_ORIGINS: '*',
  });
  assert.equal(prodWarnings.length, 3);
});

