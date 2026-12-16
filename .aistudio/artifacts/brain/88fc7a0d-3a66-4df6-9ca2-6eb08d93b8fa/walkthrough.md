# Security Summary

**Reviewed Files**: 80
**Issues Resolved**: 7

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Account Role Mutation | `server.ts`, `src/lib/adultDataStore.ts` | 503, 647 | `PUT /api/users/me` accepted a client-supplied `role` on existing accounts, allowing a logged-in account to switch roles after signup. | High | Fixed | Blocked demo profile updates (`403`) and made existing account roles immutable after initial creation so only `displayName` can be updated. |
| Unsanitized Media Reference & Control Characters | `server.ts`, `src/lib/serverSecurity.ts` | 928, 417 | `mediaRef` accepted arbitrary strings (including `javascript:` or `data:` schemes) and text fields did not strip ASCII control characters. | High | Fixed | Added `sanitizeMediaRef` (allowing only `private-local://` references without traversal) and `sanitizePlainText` across all adult, child, episode, and note inputs. |
| Missing Strict CORS Allowlist & CSRF Origin Check | `server.ts`, `src/lib/adultApiClient.ts` | 160, 32 | API routes had no explicit cross-origin allowlist enforcement or CSRF `Origin`/`Referer` verification on state-changing requests. | High | Fixed | Added strict same-origin + `ALLOWED_ORIGINS` allowlist middleware (never `*`), CSRF origin verification on `POST`/`PUT`/`PATCH`/`DELETE`, and an `X-Requested-With` request header. |
| Centralized NoSQL Operator & Prototype-Pollution Guard | `server.ts`, `src/lib/serverSecurity.ts` | 266, 389 | Individual routes validated primitive types, but there was no global middleware rejecting MongoDB operator keys (`$ne`, `$where`) or `__proto__` keys across all `/api/*` JSON bodies. | Medium | Fixed | Added recursive `containsUnsafeJsonKey` middleware on `/api/*` returning `400` on any `$`-prefixed, dotted, or prototype-pollution key. |
| Password Reset Brute-Force & Login Timing Leak | `src/lib/adultDataStore.ts`, `server.ts` | 611, 738 | Password resets lacked a per-code failed-attempt cap and unknown-email logins returned faster than existing accounts. | Medium | Fixed | Added a 5-attempt reset code lockout, a stricter `8 req / 15 min` reset rate limit, and constant-time dummy `scrypt` verification on unknown emails. |
| Missing AI Daily Spend Cap & Storage Quota | `server.ts`, `src/lib/serverSecurity.ts` | 220, 444 | `/api/ai/*` had per-minute throttling but no daily request budget cap, and parent accounts had no cap on child profiles created. | Medium | Fixed | Added a UTC daily spend-cap guard (`AI_DAILY_REQUEST_CAP`, default `200/day`) returning `429` when reached and capped child profiles at `20` per parent account. |
| Debug Stack Traces, Source Maps & Missing CSP/No-Cache | `server.ts`, `vite.config.ts`, `src/lib/serverSecurity.ts` | 250, 36, 282 | Malformed JSON bodies fell through to Express's default error handler, Vite did not explicitly disable production source maps, and production lacked CSP / API `Cache-Control: no-store`. | Medium | Fixed | Added clean JSON `400`/`413`/`415` handlers, disabled Vite production source maps (`sourcemap: false`), added production `Content-Security-Policy` + `Cross-Origin-Opener-Policy`, added `Cache-Control: no-store` on `/api/*`, and explicitly blocked `/api/admin*`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| 1. Hide API Keys | `src/`, `dist/`, `server.ts` | Private keys (`GEMINI_API_KEY`, `MONGODB_URI`, `SESSION_SECRET`) stay strictly server-side in `process.env`; zero secrets appear in frontend code or production `dist/` bundles. |
| 2. Environment Variables | `.env.example`, `server.ts` | Documented non-secret placeholders in `.env.example` and added startup `getProductionConfigWarnings` checks without logging any secret values. |
| 3. Keys in Git | `.gitignore`, git index | Verified zero `.env`, `.pem`, `.key`, or credential files are tracked in git; `.gitignore` ignores `.env*` (`!.env.example`), `*.pem`, `*.key`, and `.playwright-cli/`. |
| 4. Admin Routes | `server.ts` | Explicitly denies `/api/admin*` with `403 Forbidden`; no unauthenticated admin endpoints exist. |
| 5. Authentication | `src/lib/adultAuthCrypto.ts`, `src/lib/serverAuth.ts` | Salted `scrypt` password hashing, HMAC-SHA256 signed session tokens, verified Firebase Google ID tokens, and 15-minute inactivity auto-logout. |
| 6. User Permissions | `src/lib/adultAccessTypes.ts`, `src/lib/adultDataStore.ts` | Server enforces per-child isolation (`parentId` vs `therapistIds`) and restricts therapist private notes exclusively to the assigned therapist (`403` for parents and unassigned adults). |
| 7. Input Sanitization | `src/lib/serverSecurity.ts`, `src/lib/mongoValidation.ts` | Strips control characters, enforces strict length/range bounds, validates IDs with `parseSafeId`, and allows only `private-local://` media references. |
| 8. XSS Protection | `src/`, `src/lib/serverSecurity.ts` | Zero `dangerouslySetInnerHTML`, `innerHTML`, `document.write`, or `eval` sinks; React auto-escapes all output and production responses include `Content-Security-Policy`. |
| 9. SQL / NoSQL Injection | `server.ts`, `src/lib/adultDataStore.ts` | Parameterized MongoDB driver queries plus global `containsUnsafeJsonKey` middleware rejecting `$`-operator and dotted keys on every `/api/*` request. |
| 10. Database Rules | `firestore.rules`, `src/lib/adultDataStore.ts` | Firestore rules enforce default-deny + strict owner/guardian isolation (verified by unit tests), and MongoDB queries scope every read/write to authorized `parentId`/`therapistIds`. |
| 11. Rate Limiting | `server.ts`, `src/lib/serverSecurity.ts` | Sliding-window per-IP limiters protect `/api/auth/forgot-password` & `/reset-password` (`8/15m`), `/api/auth` (`25/m`), `/api/ai` (`10/m`), and `/api` (`120/m`). |
| 12. Spend Cap | `server.ts`, `src/lib/serverSecurity.ts` | Global daily AI budget guard (`AI_DAILY_REQUEST_CAP`, default `200/day`) caps `/api/ai/*` usage and returns `429` with budget headers. |
| 13. File Uploads | `server.ts`, `src/lib/serverSecurity.ts` | Server blocks unexpected non-JSON/multipart uploads (`415`) and enforces a `64 KB` JSON cap; reusable `validateUploadFile` checks MIME allowlists, size bounds, filename safety, and magic bytes. |
| 14. CSRF Protection | `server.ts`, `src/lib/adultApiClient.ts` | Verifies `Origin`/`Referer` against the same-host/allowlist policy on all state-changing API methods (`403` on mismatch), uses memory-only Bearer tokens (no auth cookies), and sends `X-Requested-With`. |
| 15. CORS Settings | `server.ts`, `src/lib/serverSecurity.ts` | Strict allowlist CORS (same-host or `ALLOWED_ORIGINS`), explicitly ignores `*` wildcards, sets `Vary: Origin`, and rejects unauthorized cross-origin requests with `403`. |
| 16. HTTPS Enforcement | `server.ts`, `src/lib/serverSecurity.ts` | `trust proxy` enabled, `301` HTTP-to-HTTPS redirect in production with Host-header validation and open-redirect protection, plus `Strict-Transport-Security`. |
| 17. Security Headers | `server.ts`, `src/lib/serverSecurity.ts` | Sends `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Strict-Transport-Security`, production `Content-Security-Policy`, API `Cache-Control: no-store`, and disables `X-Powered-By`. |
| 18. Secure Cookies | `src/components/AdultAuthContext.tsx`, `src/lib/serverSecurity.ts` | Adult session tokens stay strictly in React memory (no auth cookies or `localStorage`); `buildSecureCookieOptions` provides `HttpOnly; Secure; SameSite=None; Partitioned` defaults if cookies are ever added. |
| 19. Disable Debug Mode | `vite.config.ts`, `server.ts` | Production source maps disabled (`sourcemap: false`), Express stack traces suppressed behind clean JSON error handlers, and `/.env`/`/.git`/`/server.ts` return empty `404`. |
| 20. Production Settings & Dependencies | `server.ts`, `package.json`, `bun.lock` | `bun audit` verified `0` vulnerabilities across `507` packages; startup checks validate production environment variables cleanly. |

## PoC Verification

### 1. Cross-Origin CORS & CSRF Forged Request Blocked

#### Summary
| Field | Value |
|---|---|
| Issue Type | Cross-Origin / Cross-Site Request Forgery |
| Impact | High |
| Affected File | `server.ts:160` |
| Test Scenario | `GET /api/health` with `Origin: https://evil.example` and `POST /api/auth/demo-session` with `Referer: https://evil.example/form` |

#### How It Was Fixed
Added strict allowlist CORS and CSRF origin verification middleware on `/api/*` that permits only same-host origins or explicitly configured `ALLOWED_ORIGINS` (ignoring `*`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Forged cross-origin request arrives at `/api/*` middleware (`server.ts:160`) | `Origin` / `Referer` header is extracted |
| 2 | `isAllowedOrigin` and `isCsrfSafeRequest` (`src/lib/serverSecurity.ts:324`) check against `Host` and `allowedOrigins` | Untrusted origin `https://evil.example` does not match |
| 3 | Server responds immediately with `403 Forbidden` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Cross-origin and cross-site forged API requests are rejected with `403` before reaching any route handler.

---

### 2. NoSQL Operator Injection & Prototype Pollution Blocked

#### Summary
| Field | Value |
|---|---|
| Issue Type | Query Operator Injection & Prototype Pollution |
| Impact | Medium |
| Affected File | `server.ts:266` |
| Test Scenario | `POST /api/auth/login` with `{"email":{"$ne":""},"password":"test1234"}` and `{"__proto__":{"admin":true}}` |

#### How It Was Fixed
Added centralized `containsUnsafeJsonKey` middleware right after `express.json()` to reject any JSON body containing `$`-prefixed MongoDB operators, dotted paths, or `__proto__`/`constructor`/`prototype` keys.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Payload enters `/api/auth/login` and is parsed by `express.json({ limit: '64kb' })` | Parsed object reaches body guard |
| 2 | `containsUnsafeJsonKey(req.body)` (`src/lib/serverSecurity.ts:389`) detects `$ne` and `__proto__` | Returns `true` |
| 3 | Middleware returns `400 Bad Request` (`{"error":"Request contains disallowed field names."}`) | **Handled Safely** |

#### Conclusion
**Fix Verified** - Operator-injection and prototype-pollution payloads are blocked across all `/api/*` endpoints before reaching database logic.

---

### 3. Dangerous `javascript:` Media Reference & Control-Character Sanitization

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe URL Scheme & Unsanitized Text Input |
| Impact | High |
| Affected File | `server.ts:928` |
| Test Scenario | `POST /api/children/child-demo-sunny/activities` with `title: "Test\u0007 Story"` and `mediaRef: "javascript:alert(1)"` |

#### How It Was Fixed
Applied `sanitizePlainText` to all text fields and `sanitizeMediaRef` (restricting `mediaRef` exclusively to `private-local://...` without traversal) before persistence.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Authenticated parent submits activity with control character `\u0007` and `javascript:alert(1)` | Payload reaches `POST /api/children/:childId/activities` |
| 2 | `sanitizePlainText` strips `\u0007` and `sanitizeMediaRef` rejects `javascript:` returning `""` (`server.ts:928`) | Data store falls back to safe `private-local://episode/...` |
| 3 | Stored record returns `title: "Test Story"` and `mediaRef: "private-local://episode/..."` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Unsafe URL schemes and control characters cannot be persisted in child activity records.

---

### 4. Role Escalation, Admin Route Probe, Non-JSON Uploads & Malformed JSON Handling

#### Summary
| Field | Value |
|---|---|
| Issue Type | Role Escalation, Admin Exposure, Unexpected Uploads & Stack-Trace Leakage |
| Impact | High |
| Affected File | `server.ts:209, 236, 250, 503` |
| Test Scenario | `GET /api/admin`, `PUT /api/users/me` with `{"role":"therapist"}`, `POST /api/children` with `Content-Type: multipart/form-data`, and `POST /api/auth/login` with malformed `{bad json` |

#### How It Was Fixed
Explicitly denied `/api/admin*` (`403`), locked existing account roles as immutable (and blocked demo edits with `403`), enforced strict `application/json` on API writes (`415`), and added a clean JSON error handler (`400`/`413`) suppressing Express stack traces.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Requests hit `/api/admin`, `PUT /api/users/me`, `POST /api/children` (`multipart/form-data`), and `POST /api/auth/login` (`{bad json`) | Intercepted by dedicated Express guards |
| 2 | Live HTTP probes returned `403` (`/api/admin`), `403` (`PUT /api/users/me`), `415` (`multipart/form-data`), and clean JSON `400` (`{bad json`) | No stack trace, no role change, no upload accepted |
| 3 | All 58 automated unit tests, `tsc --noEmit`, `vite build`, `bun audit` (`0` vulnerabilities), and headless browser check (`0` console errors) passed | **Handled Safely** |

#### Conclusion
**Fix Verified** - Admin probes, role mutation attempts, unexpected file upload payloads, and malformed JSON bodies are cleanly rejected without leaking internal server details.
