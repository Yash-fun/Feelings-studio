import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FeelingId, LearningStatus, SessionPhase } from './src/types/studio';
import {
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
} from './src/lib/serverSecurity.ts';
import {
  getOrCreateSqlUser,
  listLayeredDesignsForUid,
  createLayeredDesignForUser,
  updateLayeredDesignForUid,
  deleteLayeredDesignForUid,
  listVideoAnimationsForUid,
  createVideoAnimationForUser,
  deleteVideoAnimationForUid,
  listGameScoresForUid,
  recordGameScoreForUser,
} from './src/db/studioStore.ts';
import { isPostgresConfigured } from './src/db/index.ts';
import {
  animateImageWithOmniFlash,
  formatGeminiUpstreamError,
  generateEditableSvgLayers,
} from './src/lib/geminiMediaService.ts';
import { stripUnsafeSvgMarkup } from './src/lib/svgLayersLogic.ts';
import {
  requireVerifiedAdult,
  type AuthenticatedRequest,
} from './src/lib/serverAuth.ts';
import {
  ADULT_ACCESS_LIMITS,
  isValidAvatarId,
  isValidEmail,
  normalizeEmail,
  type AdultRole,
  type ChildActivityType,
} from './src/lib/adultAccessTypes.ts';
import { signSessionToken } from './src/lib/adultAuthCrypto.ts';
import { parseSafeId } from './src/lib/mongoValidation.ts';
import {
  completePasswordReset,
  connectMongoOnStartup,
  createEpisodeForChild,
  createParentChildWithConsent,
  createPasswordResetRequest,
  createTherapistInvite,
  createTherapistPrivateNote,
  deleteChildCompletelyAsParent,
  deleteEpisodeForChild,
  deleteTherapistPrivateNote,
  getAuthorizedChild,
  getDemoUser,
  getStorageMode,
  isMongoConfigured,
  isMongoConnected,
  listAuthorizedChildren,
  listEpisodesForChild,
  listInvitesForParentChild,
  listPendingInvitesForTherapist,
  listTherapistPrivateNotes,
  loginEmailPasswordUser,
  removeTherapistFromChildAsParent,
  respondToTherapistInvite,
  revokeInviteAsParent,
  signupEmailPasswordUser,
  updateChildSettingsAsParent,
  upsertGoogleAdultUser,
} from './src/lib/adultDataStore.ts';
import { clampNumber } from './src/lib/privacyAccessLogic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProduction = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT) || 3000;
const allowedOrigins = parseAllowedOrigins(process.env.ALLOWED_ORIGINS);
const parsedAiDailyCap = Number(process.env.AI_DAILY_REQUEST_CAP);
const aiDailyCap =
  Number.isFinite(parsedAiDailyCap) && parsedAiDailyCap >= 1 ? Math.floor(parsedAiDailyCap) : 200;

const authRateLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 25,
});

const passwordResetRateLimiter = createSlidingWindowRateLimiter({
  windowMs: 15 * 60_000,
  maxRequests: 8,
});

const apiRateLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 120,
});

const aiRateLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 10,
});

const aiDailyBudgetGuard = createDailyBudgetGuard({
  dailyCap: aiDailyCap,
});

const VALID_FEELINGS = new Set<FeelingId>(['happy', 'sad', 'angry', 'scared']);
const VALID_ROLES = new Set<AdultRole>(['parent', 'therapist']);
const VALID_ACTIVITY_TYPES = new Set<ChildActivityType>(['episode', 'song', 'film', 'session']);
const VALID_PHASES = new Set<SessionPhase>(['baseline', 'pilot']);
const VALID_LEARNING = new Set<LearningStatus>(['independent', 'with-prompt', 'exploring']);

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function createRateLimitMiddleware(
  limiter: ReturnType<typeof createSlidingWindowRateLimiter>,
  scopeLabel: string
) {
  return (req: Request, res: Response, next: NextFunction) => {
    const decision = limiter.check(getClientIp(req));
    res.setHeader('X-RateLimit-Limit', String(decision.limit));
    res.setHeader('X-RateLimit-Remaining', String(decision.remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(decision.resetAtMs / 1000)));

    if (!decision.allowed) {
      res.setHeader('Retry-After', String(decision.retryAfterSeconds));
      res.status(429).json({
        error: `Too many requests to ${scopeLabel}. Please wait ${decision.retryAfterSeconds} seconds and try again.`,
        retryAfterSeconds: decision.retryAfterSeconds,
      });
      return;
    }

    next();
  };
}

function sendRouteError(res: Response, err: unknown) {
  console.error('Adult API route error:', err instanceof Error ? err.message : 'Unknown error');
  res.status(500).json({
    error: 'Could not complete the request right now. Please try again.',
    code: 'SERVER_ERROR',
  });
}

async function startServer() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // 1. Transport & browser security headers (keeps iframe compatibility for previews)
  app.use((req: Request, res: Response, next: NextFunction) => {
    const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
    const isHttps = req.secure || forwardedProto === 'https';
    const headers = buildSecurityHeaders({
      includeHsts: isProduction || isHttps,
      includeCsp: isProduction,
    });
    for (const [name, value] of Object.entries(headers)) {
      res.setHeader(name, value);
    }
    next();
  });

  // 2. Enforce HTTPS on external production traffic
  app.use((req: Request, res: Response, next: NextFunction) => {
    const redirectUrl = getHttpsRedirectUrl({
      host: req.get('host'),
      forwardedProto: req.get('x-forwarded-proto'),
      protocol: req.protocol,
      originalUrl: req.originalUrl,
      isProduction,
    });
    if (redirectUrl) {
      res.redirect(301, redirectUrl);
      return;
    }
    next();
  });

  // 3. Block dotfiles (.env, .env.example, .git, etc.) and server config probes with an empty 404
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (isBlockedSensitivePath(req.originalUrl, { isProduction })) {
      res.status(404).end();
      return;
    }
    next();
  });

  // 4. API Security Layer: No-cache, Strict CORS Allowlist, CSRF Origin Check, Rate Limits & Spend Cap
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Vary', 'Origin');

    const origin = req.get('origin');
    const host = req.get('host');
    const forwardedHost = req.get('x-forwarded-host');

    if (origin) {
      const originAllowed = isAllowedOrigin({ origin, host, forwardedHost, allowedOrigins });
      if (!originAllowed) {
        res.status(403).json({ error: 'Cross-origin request blocked by security policy.' });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Authorization, Content-Type, X-Requested-With'
      );
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    } else if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    if (
      !isCsrfSafeRequest({
        method: req.method,
        origin,
        referer: req.get('referer'),
        host,
        forwardedHost,
        allowedOrigins,
      })
    ) {
      res.status(403).json({ error: 'Cross-site request blocked by CSRF protection.' });
      return;
    }

    next();
  });

  // Block any unconfigured admin route probes explicitly
  app.use('/api/admin', (_req: Request, res: Response) => {
    res.status(403).json({ error: 'Admin access is disabled on this endpoint.' });
  });

  // Rate limiting tiers + AI daily spend cap
  app.use(
    ['/api/auth/forgot-password', '/api/auth/reset-password'],
    createRateLimitMiddleware(passwordResetRateLimiter, 'password reset endpoints')
  );
  app.use('/api/auth', createRateLimitMiddleware(authRateLimiter, 'sign-in endpoints'));
  app.use('/api/ai', createRateLimitMiddleware(aiRateLimiter, 'AI endpoints'));
  app.use('/api/ai', (_req: Request, res: Response, next: NextFunction) => {
    const budget = aiDailyBudgetGuard.consume();
    res.setHeader('X-AI-Daily-Limit', String(budget.cap));
    res.setHeader('X-AI-Daily-Remaining', String(budget.remaining));
    if (!budget.allowed) {
      res.status(429).json({
        error: 'Daily AI spend cap reached for today. Please try again tomorrow.',
        code: 'SPEND_CAP_REACHED',
      });
      return;
    }
    next();
  });
  app.use('/api', createRateLimitMiddleware(apiRateLimiter, 'API endpoints'));

  // Enforce strict JSON Content-Type on API write requests (blocks unexpected multipart/file uploads)
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
      const contentLength = Number(req.get('content-length') || '0');
      const contentType = (req.get('content-type') || '').toLowerCase();
      if (contentLength > 0 && !contentType.includes('application/json')) {
        res.status(415).json({ error: 'API endpoints accept application/json payloads only.' });
        return;
      }
    }
    next();
  });

  app.use(
    ['/api/ai/animate-video', '/api/layers', '/api/videos'],
    express.json({ limit: '10mb' })
  );
  app.use('/api', express.json({ limit: '64kb' }));

  // Clean JSON error handler for malformed JSON or oversized bodies (never leaks stack traces)
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api') && err && typeof err === 'object') {
      const errObj = err as { type?: string; status?: number };
      if (errObj.type === 'entity.too.large' || errObj.status === 413) {
        res.status(413).json({ error: 'Request payload exceeds the endpoint safety limit.' });
        return;
      }
      if (errObj.type === 'entity.parse.failed' || errObj.status === 400) {
        res.status(400).json({ error: 'Invalid JSON request body.' });
        return;
      }
    }
    next(err);
  });

  // Centralized NoSQL operator ($gt, $where, etc.) & prototype-pollution key guard
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (req.body !== undefined && containsUnsafeJsonKey(req.body)) {
      res.status(400).json({ error: 'Request contains disallowed field names.' });
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      storage: getStorageMode(),
      postgresConfigured: isPostgresConfigured(),
      mongoConnected: isMongoConnected(),
      demoEnabled: !isMongoConfigured(),
      timestamp: new Date().toISOString(),
    });
  });

  // ============================================================================
  // Step 2: Adult-Only Auth Endpoints (Email + Password + Role + Forgot Password)
  // ============================================================================

  app.post('/api/auth/signup', async (req: Request, res: Response) => {
    try {
      if (!isPlainRecord(req.body)) {
        res.status(400).json({ error: 'Invalid request body.' });
        return;
      }
      const rawEmail = typeof req.body.email === 'string' ? normalizeEmail(req.body.email) : '';
      const rawPassword = typeof req.body.password === 'string' ? req.body.password : '';
      const rawRole = typeof req.body.role === 'string' ? req.body.role : '';
      const rawName = sanitizePlainText(req.body.displayName, ADULT_ACCESS_LIMITS.displayNameMaxLength);

      if (!isValidEmail(rawEmail)) {
        res.status(400).json({ error: 'Please enter a valid adult email address.' });
        return;
      }
      if (
        rawPassword.length < ADULT_ACCESS_LIMITS.passwordMinLength ||
        rawPassword.length > ADULT_ACCESS_LIMITS.passwordMaxLength
      ) {
        res.status(400).json({
          error: `Password must be between ${ADULT_ACCESS_LIMITS.passwordMinLength} and ${ADULT_ACCESS_LIMITS.passwordMaxLength} characters.`,
        });
        return;
      }
      if (!VALID_ROLES.has(rawRole as AdultRole)) {
        res.status(400).json({ error: 'Please choose whether you are a parent/guardian or a therapist.' });
        return;
      }

      const displayName = (rawName || rawEmail.split('@')[0] || 'Caregiver').slice(
        0,
        ADULT_ACCESS_LIMITS.displayNameMaxLength
      );

      const created = await signupEmailPasswordUser({
        email: rawEmail,
        password: rawPassword,
        role: rawRole as AdultRole,
        displayName,
      });

      if (!created.ok) {
        res.status(created.status).json({ error: created.error });
        return;
      }

      const token = signSessionToken({
        uid: created.user.id,
        email: created.user.email,
        role: created.user.role,
        displayName: created.user.displayName,
      });

      res.status(201).json({
        user: created.user,
        token,
        storageMode: getStorageMode(),
      });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      if (!isPlainRecord(req.body)) {
        res.status(400).json({ error: 'Invalid request body.' });
        return;
      }
      const rawEmail = typeof req.body.email === 'string' ? normalizeEmail(req.body.email) : '';
      const rawPassword = typeof req.body.password === 'string' ? req.body.password : '';

      if (!isValidEmail(rawEmail) || !rawPassword) {
        res.status(400).json({ error: 'Please enter both your email and password.' });
        return;
      }

      const result = await loginEmailPasswordUser({ email: rawEmail, password: rawPassword });
      if (!result.ok) {
        res.status(401).json({ error: result.error });
        return;
      }

      const token = signSessionToken({
        uid: result.user.id,
        email: result.user.email,
        role: result.user.role,
        displayName: result.user.displayName,
      });

      res.json({
        user: result.user,
        token,
        storageMode: getStorageMode(),
      });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  // Prototype demo login (strictly disabled when MONGODB_URI is configured)
  app.post('/api/auth/demo-session', async (req: Request, res: Response) => {
    try {
      if (isMongoConfigured()) {
        res.status(403).json({
          error: 'Demo quick-login is disabled once a live MongoDB database is connected.',
        });
        return;
      }
      const rawRole = isPlainRecord(req.body) && typeof req.body.role === 'string' ? req.body.role : '';
      if (!VALID_ROLES.has(rawRole as AdultRole)) {
        res.status(400).json({ error: 'Choose "parent" or "therapist" for the prototype demo.' });
        return;
      }
      const demoUser = await getDemoUser(rawRole as AdultRole);
      if (!demoUser) {
        res.status(404).json({ error: 'Demo profile is not available.' });
        return;
      }
      const token = signSessionToken({
        uid: demoUser.id,
        email: demoUser.email,
        role: demoUser.role,
        displayName: demoUser.displayName,
        isDemo: true,
      });
      res.json({
        user: demoUser,
        token,
        storageMode: getStorageMode(),
      });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.post('/api/auth/forgot-password', async (req: Request, res: Response) => {
    try {
      if (!isPlainRecord(req.body) || typeof req.body.email !== 'string') {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      const email = normalizeEmail(req.body.email);
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      const result = await createPasswordResetRequest(email);
      res.json({
        ok: true,
        message:
          'If an adult account exists for that email, a 6-digit password reset code has been created (valid for 15 minutes).',
        ...(result.resetCodePreview ? { prototypeResetCode: result.resetCodePreview } : {}),
      });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.post('/api/auth/reset-password', async (req: Request, res: Response) => {
    try {
      if (!isPlainRecord(req.body)) {
        res.status(400).json({ error: 'Invalid request body.' });
        return;
      }
      const email = typeof req.body.email === 'string' ? normalizeEmail(req.body.email) : '';
      const code = typeof req.body.code === 'string' ? req.body.code.trim() : '';
      const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';

      if (!isValidEmail(email) || !/^[0-9]{6}$/.test(code)) {
        res.status(400).json({ error: 'Please enter your email and the 6-digit reset code.' });
        return;
      }
      if (
        newPassword.length < ADULT_ACCESS_LIMITS.passwordMinLength ||
        newPassword.length > ADULT_ACCESS_LIMITS.passwordMaxLength
      ) {
        res.status(400).json({
          error: `New password must be at least ${ADULT_ACCESS_LIMITS.passwordMinLength} characters.`,
        });
        return;
      }

      const result = await completePasswordReset({ email, code, newPassword });
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      res.json({ ok: true, message: 'Password updated. You can now log in with your new password.' });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.get('/api/auth/me', requireVerifiedAdult, (req: AuthenticatedRequest, res: Response) => {
    const caller = req.caller!;
    res.json({
      user: {
        id: caller.uid,
        role: caller.role,
        email: caller.email,
        displayName: caller.displayName,
        ...(caller.isDemo ? { isDemo: true } : {}),
      },
      storageMode: getStorageMode(),
    });
  });

  // Optional Google user profile sync (blocks demo modification and prevents role-switching on existing accounts)
  app.put('/api/users/me', requireVerifiedAdult, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const caller = req.caller!;
      if (caller.isDemo) {
        res.status(403).json({ error: 'Demo profile settings cannot be modified.' });
        return;
      }
      if (!isPlainRecord(req.body)) {
        res.status(400).json({ error: 'Invalid request body.' });
        return;
      }
      const rawRole = typeof req.body.role === 'string' ? req.body.role : caller.role;
      const role: AdultRole = VALID_ROLES.has(rawRole as AdultRole) ? (rawRole as AdultRole) : caller.role;
      const cleanedName = sanitizePlainText(
        req.body.displayName,
        ADULT_ACCESS_LIMITS.displayNameMaxLength
      );
      const displayName = cleanedName || caller.displayName;
      const account = await upsertGoogleAdultUser({
        uid: caller.uid,
        email: caller.emailLower,
        displayName,
        preferredRole: role,
      });
      res.json({ user: account });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  // ============================================================================
  // Step 3 & Step 4: Server-Enforced Children & Consent Endpoints
  // ============================================================================

  // Returns ONLY children where parentId === caller.uid OR caller.uid in therapistIds
  app.get('/api/children', requireVerifiedAdult, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const caller = req.caller!;
      const children = await listAuthorizedChildren({ id: caller.uid });
      res.json({ children });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  // Parent creates a child profile (nickname + picture avatar + recorded parental consent)
  app.post('/api/children', requireVerifiedAdult, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const caller = req.caller!;
      if (!isPlainRecord(req.body)) {
        res.status(400).json({ error: 'Invalid request body.' });
        return;
      }

      const nickname = sanitizePlainText(req.body.nickname, ADULT_ACCESS_LIMITS.nicknameMaxLength);
      if (!nickname) {
        res.status(400).json({ error: 'Please enter a nickname for your child (no real name needed).' });
        return;
      }

      const avatar = isValidAvatarId(req.body.avatar) ? req.body.avatar : 'owl';
      const avatarFeeling: FeelingId =
        typeof req.body.avatarFeeling === 'string' && VALID_FEELINGS.has(req.body.avatarFeeling as FeelingId)
          ? (req.body.avatarFeeling as FeelingId)
          : 'happy';
      const consentAgreed = req.body.consentAgreed === true;

      const result = await createParentChildWithConsent({
        parent: {
          id: caller.uid,
          role: caller.role,
          email: caller.emailLower,
          displayName: caller.displayName,
        },
        nickname,
        avatar,
        avatarFeeling,
        consentAgreed,
      });

      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.status(201).json({ child: result.child, consent: result.consent });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  // Parent updates child safety settings (front camera lock, volume cap, consent)
  app.patch(
    '/api/children/:childId/settings',
    requireVerifiedAdult,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const caller = req.caller!;
        const childId = parseSafeId(req.params.childId);
        if (!childId || !isPlainRecord(req.body)) {
          res.status(400).json({ error: 'Invalid request.' });
          return;
        }
        if (
          typeof req.body.allowFrontCamera !== 'boolean' ||
          typeof req.body.volumeLimit !== 'number' ||
          !Number.isFinite(req.body.volumeLimit)
        ) {
          res.status(400).json({ error: 'allowFrontCamera and volumeLimit are required.' });
          return;
        }
        const updated = await updateChildSettingsAsParent({
          childId,
          viewer: { id: caller.uid },
          allowFrontCamera: req.body.allowFrontCamera,
          volumeLimit: clampNumber(
            req.body.volumeLimit,
            ADULT_ACCESS_LIMITS.minVolumeLimit,
            ADULT_ACCESS_LIMITS.maxVolumeLimit
          ),
          consentRecorded:
            typeof req.body.consentRecorded === 'boolean' ? req.body.consentRecorded : undefined,
        });
        if (!updated) {
          res.status(403).json({ error: 'Only the child’s parent or guardian can update these settings.' });
          return;
        }
        res.json({ child: updated });
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  // Parent deletes child profile + all episodes, consents, invites, and notes completely
  app.delete(
    '/api/children/:childId',
    requireVerifiedAdult,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const caller = req.caller!;
        const childId = parseSafeId(req.params.childId);
        if (!childId) {
          res.status(400).json({ error: 'Invalid childId.' });
          return;
        }
        const deleted = await deleteChildCompletelyAsParent(childId, { id: caller.uid });
        if (!deleted) {
          res.status(403).json({ error: 'Only the child’s parent or guardian can delete this child’s data.' });
          return;
        }
        res.json({ deleted: true });
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  // ============================================================================
  // Step 5: Therapist Invite, Accept/Decline & Parent Removal Endpoints
  // ============================================================================

  // Parent invites a therapist by email for a specific child
  app.post(
    '/api/children/:childId/invites',
    requireVerifiedAdult,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const caller = req.caller!;
        const childId = parseSafeId(req.params.childId);
        if (!childId || !isPlainRecord(req.body) || typeof req.body.therapistEmail !== 'string') {
          res.status(400).json({ error: 'Please provide a valid therapist email address.' });
          return;
        }
        const therapistEmail = normalizeEmail(req.body.therapistEmail);
        if (!isValidEmail(therapistEmail)) {
          res.status(400).json({ error: 'Please enter a valid therapist email address.' });
          return;
        }

        const result = await createTherapistInvite({
          childId,
          parent: {
            id: caller.uid,
            role: caller.role,
            email: caller.emailLower,
            displayName: caller.displayName,
          },
          therapistEmail,
        });
        if (!result.ok) {
          res.status(result.status).json({ error: result.error });
          return;
        }
        res.status(201).json({ invite: result.invite });
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  // Parent lists pending therapist invites for one of their children
  app.get(
    '/api/children/:childId/invites',
    requireVerifiedAdult,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const caller = req.caller!;
        const childId = parseSafeId(req.params.childId);
        if (!childId) {
          res.status(400).json({ error: 'Invalid childId.' });
          return;
        }
        const invites = await listInvitesForParentChild(childId, { id: caller.uid });
        if (!invites) {
          res.status(403).json({ error: 'Only the child’s parent can view outgoing invites.' });
          return;
        }
        res.json({ invites });
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  // Therapist views pending invitations addressed strictly to their own email
  app.get('/api/invites/pending', requireVerifiedAdult, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const caller = req.caller!;
      if (caller.role !== 'therapist') {
        res.json({ invites: [] });
        return;
      }
      const invites = await listPendingInvitesForTherapist(caller.emailLower);
      res.json({ invites });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.post(
    '/api/invites/:inviteId/accept',
    requireVerifiedAdult,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const caller = req.caller!;
        const inviteId = parseSafeId(req.params.inviteId);
        if (!inviteId) {
          res.status(400).json({ error: 'Invalid inviteId.' });
          return;
        }
        const result = await respondToTherapistInvite({
          inviteId,
          therapist: {
            id: caller.uid,
            role: caller.role,
            email: caller.emailLower,
            displayName: caller.displayName,
          },
          decision: 'accept',
        });
        if (!result.ok) {
          res.status(result.status).json({ error: result.error });
          return;
        }
        res.json({ accepted: true, child: result.child });
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  app.post(
    '/api/invites/:inviteId/decline',
    requireVerifiedAdult,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const caller = req.caller!;
        const inviteId = parseSafeId(req.params.inviteId);
        if (!inviteId) {
          res.status(400).json({ error: 'Invalid inviteId.' });
          return;
        }
        const result = await respondToTherapistInvite({
          inviteId,
          therapist: {
            id: caller.uid,
            role: caller.role,
            email: caller.emailLower,
            displayName: caller.displayName,
          },
          decision: 'decline',
        });
        if (!result.ok) {
          res.status(result.status).json({ error: result.error });
          return;
        }
        res.json({ declined: true });
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  // Parent cancels a pending invite
  app.delete(
    '/api/invites/:inviteId',
    requireVerifiedAdult,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const caller = req.caller!;
        const inviteId = parseSafeId(req.params.inviteId);
        if (!inviteId) {
          res.status(400).json({ error: 'Invalid inviteId.' });
          return;
        }
        const ok = await revokeInviteAsParent(inviteId, { id: caller.uid });
        if (!ok) {
          res.status(403).json({ error: 'Only the inviting parent can cancel this invitation.' });
          return;
        }
        res.json({ revoked: true });
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  // Parent removes a linked therapist at any time
  app.delete(
    '/api/children/:childId/therapists/:therapistId',
    requireVerifiedAdult,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const caller = req.caller!;
        const childId = parseSafeId(req.params.childId);
        const therapistId = parseSafeId(req.params.therapistId);
        if (!childId || !therapistId) {
          res.status(400).json({ error: 'Invalid childId or therapistId.' });
          return;
        }
        const updated = await removeTherapistFromChildAsParent({
          childId,
          therapistId,
          parent: { id: caller.uid },
        });
        if (!updated) {
          res.status(403).json({ error: 'Only the child’s parent can remove a therapist.' });
          return;
        }
        res.json({ child: updated });
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  // ============================================================================
  // Episodes / Activities (Parent + Assigned Therapist ONLY)
  // ============================================================================

  app.get(
    '/api/children/:childId/activities',
    requireVerifiedAdult,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const caller = req.caller!;
        const childId = parseSafeId(req.params.childId);
        if (!childId) {
          res.status(400).json({ error: 'Invalid childId.' });
          return;
        }
        const activities = await listEpisodesForChild(childId, { id: caller.uid });
        if (!activities) {
          res.status(403).json({ error: 'You do not have permission to view this child’s episodes.' });
          return;
        }
        res.json({ activities });
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  app.post(
    '/api/children/:childId/activities',
    requireVerifiedAdult,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const caller = req.caller!;
        const childId = parseSafeId(req.params.childId);
        if (!childId || !isPlainRecord(req.body)) {
          res.status(400).json({ error: 'Invalid request.' });
          return;
        }
        const rawType = req.body.activityType;
        if (typeof rawType !== 'string' || !VALID_ACTIVITY_TYPES.has(rawType as ChildActivityType)) {
          res.status(400).json({ error: 'Invalid activityType.' });
          return;
        }
        const title = sanitizePlainText(req.body.title, ADULT_ACCESS_LIMITS.titleMaxLength);
        if (!title) {
          res.status(400).json({ error: 'Activity title is required.' });
          return;
        }
        const rawFeeling = req.body.feeling;
        if (typeof rawFeeling !== 'string' || !VALID_FEELINGS.has(rawFeeling as FeelingId)) {
          res.status(400).json({ error: 'Invalid feeling.' });
          return;
        }

        const date =
          typeof req.body.date === 'string' && ADULT_ACCESS_LIMITS.datePattern.test(req.body.date)
            ? req.body.date
            : new Date().toISOString().slice(0, 10);
        const phase: SessionPhase =
          typeof req.body.phase === 'string' && VALID_PHASES.has(req.body.phase as SessionPhase)
            ? (req.body.phase as SessionPhase)
            : 'pilot';
        const learningStatus: LearningStatus =
          typeof req.body.learningStatus === 'string' &&
          VALID_LEARNING.has(req.body.learningStatus as LearningStatus)
            ? (req.body.learningStatus as LearningStatus)
            : 'exploring';

        const result = await createEpisodeForChild({
          childId,
          viewer: { id: caller.uid },
          activityType: rawType as ChildActivityType,
          title,
          date,
          feeling: rawFeeling as FeelingId,
          mediaRef: sanitizeMediaRef(req.body.mediaRef, ADULT_ACCESS_LIMITS.mediaRefMaxLength),
          phase,
          activeMinutes: Math.round(
            clampNumber(
              typeof req.body.activeMinutes === 'number' ? req.body.activeMinutes : 1,
              0,
              ADULT_ACCESS_LIMITS.maxActiveMinutes
            )
          ),
          therapistPrompts: Math.round(
            clampNumber(
              typeof req.body.therapistPrompts === 'number' ? req.body.therapistPrompts : 0,
              0,
              ADULT_ACCESS_LIMITS.maxTherapistPrompts
            )
          ),
          framesCaptured: Math.round(
            clampNumber(
              typeof req.body.framesCaptured === 'number' ? req.body.framesCaptured : 0,
              0,
              ADULT_ACCESS_LIMITS.maxFramesCaptured
            )
          ),
          durationSeconds: Math.round(
            clampNumber(
              typeof req.body.durationSeconds === 'number' ? req.body.durationSeconds : 0,
              0,
              ADULT_ACCESS_LIMITS.maxDurationSeconds
            )
          ),
          learningStatus,
          detailLabel: sanitizePlainText(
            req.body.detailLabel,
            ADULT_ACCESS_LIMITS.detailLabelMaxLength
          ),
          notes: sanitizePlainText(req.body.notes, ADULT_ACCESS_LIMITS.notesMaxLength),
        });

        if (!result.ok) {
          res.status(result.status).json({ error: result.error });
          return;
        }
        res.status(201).json({ activity: result.episode });
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  app.delete(
    '/api/children/:childId/activities/:activityId',
    requireVerifiedAdult,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const caller = req.caller!;
        const childId = parseSafeId(req.params.childId);
        const activityId = parseSafeId(req.params.activityId);
        if (!childId || !activityId) {
          res.status(400).json({ error: 'Invalid childId or activityId.' });
          return;
        }
        const result = await deleteEpisodeForChild({
          childId,
          activityId,
          viewer: { id: caller.uid },
        });
        if (!result.ok) {
          res.status(result.status).json({ error: result.error });
          return;
        }
        res.json({ deleted: true });
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  // ============================================================================
  // Step 7: Therapist-Only Private Notes (Strictly hidden from parents!)
  // ============================================================================

  app.get(
    '/api/children/:childId/notes',
    requireVerifiedAdult,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const caller = req.caller!;
        const childId = parseSafeId(req.params.childId);
        if (!childId) {
          res.status(400).json({ error: 'Invalid childId.' });
          return;
        }
        const result = await listTherapistPrivateNotes(childId, {
          id: caller.uid,
          role: caller.role,
        });
        if (!result.ok) {
          res.status(result.status).json({ error: result.error });
          return;
        }
        res.json({ notes: result.notes });
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  app.post(
    '/api/children/:childId/notes',
    requireVerifiedAdult,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const caller = req.caller!;
        const childId = parseSafeId(req.params.childId);
        if (!childId || !isPlainRecord(req.body) || typeof req.body.content !== 'string') {
          res.status(400).json({ error: 'Please write a note before saving.' });
          return;
        }
        const content = sanitizePlainText(req.body.content, ADULT_ACCESS_LIMITS.notesMaxLength);
        if (!content) {
          res.status(400).json({ error: 'Private note cannot be empty.' });
          return;
        }
        const result = await createTherapistPrivateNote({
          childId,
          viewer: { id: caller.uid, role: caller.role },
          content,
        });
        if (!result.ok) {
          res.status(result.status).json({ error: result.error });
          return;
        }
        res.status(201).json({ note: result.note });
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  app.delete(
    '/api/children/:childId/notes/:noteId',
    requireVerifiedAdult,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const caller = req.caller!;
        const childId = parseSafeId(req.params.childId);
        const noteId = parseSafeId(req.params.noteId);
        if (!childId || !noteId) {
          res.status(400).json({ error: 'Invalid childId or noteId.' });
          return;
        }
        const result = await deleteTherapistPrivateNote({
          childId,
          noteId,
          viewer: { id: caller.uid, role: caller.role },
        });
        if (!result.ok) {
          res.status(result.status).json({ error: result.error });
          return;
        }
        res.json({ deleted: true });
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  // Verify single child lookup (strictly authorized)
  app.get(
    '/api/children/:childId',
    requireVerifiedAdult,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const caller = req.caller!;
        const childId = parseSafeId(req.params.childId);
        if (!childId) {
          res.status(400).json({ error: 'Invalid childId.' });
          return;
        }
        const child = await getAuthorizedChild(childId, { id: caller.uid });
        if (!child) {
          res.status(403).json({ error: 'You do not have permission to view this child.' });
          return;
        }
        res.json({ child });
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  // ============================================================================
  // Authenticated Gemini AI Generation + PostgreSQL Studio Routes
  // ============================================================================

  app.post('/api/ai/svg-layers', requireVerifiedAdult, async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!isPlainRecord(req.body) || typeof req.body.prompt !== 'string') {
        res.status(400).json({ error: 'Please describe what you want to illustrate.' });
        return;
      }
      const mode = req.body.mode === 'nano-banana-3' ? 'nano-banana-3' : 'standard';
      const generated = await generateEditableSvgLayers({
        prompt: req.body.prompt,
        mode,
      });
      res.json(generated);
    } catch (err) {
      const formatted = formatGeminiUpstreamError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/animate-video', requireVerifiedAdult, async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!isPlainRecord(req.body)) {
        res.status(400).json({ error: 'Invalid request body.' });
        return;
      }
      const rawImageBase64 = typeof req.body.imageBase64 === 'string' ? req.body.imageBase64 : '';
      const rawMime = typeof req.body.mimeType === 'string' ? req.body.mimeType : '';
      const rawPrompt = typeof req.body.prompt === 'string' ? req.body.prompt : '';
      const aspectRatio = req.body.aspectRatio === '9:16' ? '9:16' : '16:9';

      if (
        rawMime !== 'image/png' &&
        rawMime !== 'image/jpeg' &&
        rawMime !== 'image/webp'
      ) {
        res.status(400).json({ error: 'Please upload a PNG, JPEG, or WebP image.' });
        return;
      }

      const cleanBase64 = rawImageBase64.replace(/^data:[^;]+;base64,/, '').trim();
      const imageBytes = Buffer.from(cleanBase64, 'base64');
      const uploadCheck = validateUploadFile({
        filename: 'frame.png',
        mimeType: rawMime,
        sizeBytes: imageBytes.byteLength,
        headerBytes: imageBytes.subarray(0, 8),
        maxBytes: 6 * 1024 * 1024,
      });
      if (!uploadCheck.ok) {
        res.status(400).json({ error: uploadCheck.error });
        return;
      }

      const result = await animateImageWithOmniFlash({
        imageBase64: cleanBase64,
        mimeType: rawMime,
        prompt: rawPrompt,
        aspectRatio,
        duration: '5s',
      });
      res.json(result);
    } catch (err) {
      const formatted = formatGeminiUpstreamError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.get('/api/layers', requireVerifiedAdult, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const caller = req.caller!;
      await getOrCreateSqlUser({
        uid: caller.uid,
        email: caller.emailLower,
        role: caller.role,
        displayName: caller.displayName,
      });
      const designs = await listLayeredDesignsForUid(caller.uid);
      res.json({ designs });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.post('/api/layers', requireVerifiedAdult, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const caller = req.caller!;
      if (!isPlainRecord(req.body)) {
        res.status(400).json({ error: 'Invalid request body.' });
        return;
      }
      const title = sanitizePlainText(req.body.title, 100) || 'Untitled Layered Scene';
      const prompt = sanitizePlainText(req.body.prompt, 400) || 'Custom layered illustration';
      const modelUsed = sanitizePlainText(req.body.modelUsed, 60) || 'gemini-4-hydrogen';
      const rawSvg = typeof req.body.svgXml === 'string' ? req.body.svgXml : '';
      const svgXml = stripUnsafeSvgMarkup(rawSvg);
      if (!svgXml || svgXml.length > 500_000) {
        res.status(400).json({ error: 'Valid SVG layer markup is required.' });
        return;
      }
      const sqlUser = await getOrCreateSqlUser({
        uid: caller.uid,
        email: caller.emailLower,
        role: caller.role,
        displayName: caller.displayName,
      });
      const design = await createLayeredDesignForUser({
        userId: sqlUser.id,
        title,
        prompt,
        svgXml,
        modelUsed,
      });
      res.status(201).json({ design });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.put('/api/layers/:id', requireVerifiedAdult, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const caller = req.caller!;
      const designId = Number(req.params.id);
      if (!Number.isInteger(designId) || designId <= 0 || !isPlainRecord(req.body)) {
        res.status(400).json({ error: 'Invalid design ID.' });
        return;
      }
      const title = sanitizePlainText(req.body.title, 100) || 'Updated Layered Scene';
      const svgXml = stripUnsafeSvgMarkup(typeof req.body.svgXml === 'string' ? req.body.svgXml : '');
      if (!svgXml || svgXml.length > 500_000) {
        res.status(400).json({ error: 'Valid SVG layer markup is required.' });
        return;
      }
      const updated = await updateLayeredDesignForUid({
        designId,
        uid: caller.uid,
        title,
        svgXml,
      });
      if (!updated) {
        res.status(404).json({ error: 'Layered design not found or permission denied.' });
        return;
      }
      res.json({ design: updated });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.delete('/api/layers/:id', requireVerifiedAdult, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const caller = req.caller!;
      const designId = Number(req.params.id);
      if (!Number.isInteger(designId) || designId <= 0) {
        res.status(400).json({ error: 'Invalid design ID.' });
        return;
      }
      const ok = await deleteLayeredDesignForUid(designId, caller.uid);
      if (!ok) {
        res.status(404).json({ error: 'Layered design not found or permission denied.' });
        return;
      }
      res.json({ deleted: true });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.get('/api/videos', requireVerifiedAdult, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const caller = req.caller!;
      await getOrCreateSqlUser({
        uid: caller.uid,
        email: caller.emailLower,
        role: caller.role,
        displayName: caller.displayName,
      });
      const videos = await listVideoAnimationsForUid(caller.uid);
      res.json({ videos });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.post('/api/videos', requireVerifiedAdult, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const caller = req.caller!;
      if (!isPlainRecord(req.body)) {
        res.status(400).json({ error: 'Invalid request body.' });
        return;
      }
      const title = sanitizePlainText(req.body.title, 100) || 'Animated Story Clip';
      const prompt = sanitizePlainText(req.body.prompt, 400) || 'Gentle animated scene';
      const aspectRatio = req.body.aspectRatio === '9:16' ? '9:16' : '16:9';
      const motionPreset = sanitizePlainText(req.body.motionPreset, 60) || 'omni-flash';
      const rawVideoUrl = typeof req.body.videoUrl === 'string' ? req.body.videoUrl.trim() : '';
      if (
        !rawVideoUrl ||
        (!rawVideoUrl.startsWith('data:video/') &&
          !rawVideoUrl.startsWith('private-local://') &&
          !rawVideoUrl.startsWith('https://'))
      ) {
        res.status(400).json({ error: 'A valid video reference is required.' });
        return;
      }
      const rawPoster =
        typeof req.body.posterDataUrl === 'string' && req.body.posterDataUrl.startsWith('data:image/')
          ? req.body.posterDataUrl.slice(0, 400_000)
          : '';
      const sqlUser = await getOrCreateSqlUser({
        uid: caller.uid,
        email: caller.emailLower,
        role: caller.role,
        displayName: caller.displayName,
      });
      const video = await createVideoAnimationForUser({
        userId: sqlUser.id,
        title,
        prompt,
        aspectRatio,
        motionPreset,
        status: 'completed',
        videoUrl: rawVideoUrl,
        posterDataUrl: rawPoster,
      });
      res.status(201).json({ video });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.delete('/api/videos/:id', requireVerifiedAdult, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const caller = req.caller!;
      const videoId = Number(req.params.id);
      if (!Number.isInteger(videoId) || videoId <= 0) {
        res.status(400).json({ error: 'Invalid video ID.' });
        return;
      }
      const ok = await deleteVideoAnimationForUid(videoId, caller.uid);
      if (!ok) {
        res.status(404).json({ error: 'Animation not found or permission denied.' });
        return;
      }
      res.json({ deleted: true });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.get('/api/game/scores', requireVerifiedAdult, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const caller = req.caller!;
      await getOrCreateSqlUser({
        uid: caller.uid,
        email: caller.emailLower,
        role: caller.role,
        displayName: caller.displayName,
      });
      const scores = await listGameScoresForUid(caller.uid);
      res.json({ scores });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.post('/api/game/scores', requireVerifiedAdult, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const caller = req.caller!;
      if (!isPlainRecord(req.body)) {
        res.status(400).json({ error: 'Invalid request body.' });
        return;
      }
      const score = Math.max(0, Math.min(1_000_000, Math.round(Number(req.body.score) || 0)));
      const starsCollected = Math.max(0, Math.min(500, Math.round(Number(req.body.starsCollected) || 0)));
      const waveReached = Math.max(1, Math.min(20, Math.round(Number(req.body.waveReached) || 1)));
      const durationSeconds = Math.max(0, Math.min(86_400, Math.round(Number(req.body.durationSeconds) || 0)));
      const outcome = req.body.outcome === 'victory' ? 'victory' : 'gameover';
      const playerName =
        sanitizePlainText(req.body.playerName, 40) || caller.displayName || 'Player';

      const sqlUser = await getOrCreateSqlUser({
        uid: caller.uid,
        email: caller.emailLower,
        role: caller.role,
        displayName: caller.displayName,
      });
      const record = await recordGameScoreForUser({
        userId: sqlUser.id,
        playerName,
        score,
        starsCollected,
        waveReached,
        durationSeconds,
        outcome,
      });
      res.status(201).json({ score: record });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // 5. Frontend SPA serving (Vite middleware in dev, prebuilt dist/ in production)
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method === 'GET' && req.path.length > 1 && req.path.endsWith('/')) {
        res.redirect(301, req.path.slice(0, -1));
        return;
      }
      next();
    });
    app.use(
      express.static(distDir, {
        dotfiles: 'ignore',
        index: 'index.html',
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const mongoBoot = await connectMongoOnStartup();
  if (mongoBoot.configured) {
    if (mongoBoot.connected) {
      console.log('Connected to MongoDB and verified collection indexes.');
    } else {
      console.error(`MongoDB configured but connection failed: ${mongoBoot.error}`);
    }
  }

  app.listen(port, '0.0.0.0', () => {
    for (const warning of getProductionConfigWarnings(process.env)) {
      console.warn(`[Production Config Notice] ${warning}`);
    }
    console.log(
      `Feelings Studio server running on http://0.0.0.0:${port} (${isProduction ? 'production' : 'development'}, storage=${getStorageMode()}, mongoConnected=${mongoBoot.connected})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start Feelings Studio server:', err);
  process.exit(1);
});
