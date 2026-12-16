import type { NextFunction, Request, Response } from 'express';
import { adminAuth } from './firebase-admin.ts';
import { ADULT_ACCESS_LIMITS, normalizeEmail, type AdultRole } from './adultAccessTypes.ts';
import { verifySessionToken } from './adultAuthCrypto.ts';
import { getUserById, upsertGoogleAdultUser } from './adultDataStore.ts';

export interface VerifiedCaller {
  uid: string;
  email: string;
  emailLower: string;
  displayName: string;
  role: AdultRole;
  isDemo?: boolean;
}

export interface AuthenticatedRequest extends Request {
  caller?: VerifiedCaller;
}

function getAdminAuth() {
  return adminAuth;
}

/**
 * Verifies the adult caller on every protected route via `Authorization: Bearer <token>`.
 * Supports:
 * 1. Signed server session tokens (`fs_...`) issued by `/api/auth/signup`, `/api/auth/login`, or prototype `/api/auth/demo-session`
 * 2. Firebase Google Sign-In ID tokens (optional convenience)
 */
export async function requireVerifiedAdult(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Adult sign-in required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length > 8192) {
    res.status(401).json({ error: 'Invalid authentication token.' });
    return;
  }

  // Path 1: Custom signed adult session token (`fs_...`)
  if (token.startsWith('fs_')) {
    const verified = verifySessionToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Your session expired or is invalid. Please log in again.' });
      return;
    }
    try {
      const account = await getUserById(verified.uid);
      if (!account) {
        res.status(401).json({ error: 'Account not found. Please log in again.' });
        return;
      }
      req.caller = {
        uid: account.id,
        email: account.email,
        emailLower: normalizeEmail(account.email),
        displayName: account.displayName,
        role: account.role,
        isDemo: account.isDemo,
      };
      next();
    } catch {
      res.status(503).json({ error: 'Could not verify your account right now.' });
    }
    return;
  }

  // Path 2: Firebase Google ID token
  const adminAuth = getAdminAuth();
  if (!adminAuth) {
    res.status(401).json({ error: 'Your sign-in session is invalid. Please log in again.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.uid || !decoded.email || decoded.email_verified !== true) {
      res.status(403).json({
        error: 'A verified email address is required to access private child records.',
      });
      return;
    }

    const emailLower = normalizeEmail(decoded.email);
    const displayName =
      (typeof decoded.name === 'string' && decoded.name.trim()
        ? decoded.name.trim()
        : emailLower.split('@')[0] || 'Caregiver'
      ).slice(0, ADULT_ACCESS_LIMITS.displayNameMaxLength);

    const account = await upsertGoogleAdultUser({
      uid: decoded.uid,
      email: emailLower,
      displayName,
    });

    req.caller = {
      uid: account.id,
      email: account.email,
      emailLower,
      displayName: account.displayName,
      role: account.role,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Your sign-in session expired or is invalid. Please log in again.' });
  }
}
