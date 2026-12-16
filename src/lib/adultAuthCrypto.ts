import crypto from 'node:crypto';
import type { AdultRole } from './adultAccessTypes.ts';

const SCRYPT_KEYLEN = 64;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 } as const;
const TOKEN_PREFIX = 'fs_';
const DEFAULT_TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

// Session signing key: read from process.env with a secure per-process random fallback
// (never hardcoded, never stored in .env.example or local files).
const SESSION_SIGNING_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

export interface SessionTokenPayload {
  uid: string;
  email: string;
  role: AdultRole;
  displayName: string;
  isDemo?: boolean;
  iat: number;
  exp: number;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, SCRYPT_KEYLEN, SCRYPT_PARAMS, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return `scrypt$16384$8$1$${salt}$${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    return false;
  }
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = parts[4];
  const expectedHex = parts[5];

  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p) || !salt || !expectedHex) {
    return false;
  }

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (expectedBuf.length !== SCRYPT_KEYLEN) {
    return false;
  }

  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, SCRYPT_KEYLEN, { N, r, p }, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });

  if (derived.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(derived, expectedBuf);
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function signData(data: string, secret: string): string {
  return base64UrlEncode(crypto.createHmac('sha256', secret).update(data).digest());
}

export function signSessionToken(
  user: {
    uid: string;
    email: string;
    role: AdultRole;
    displayName: string;
    isDemo?: boolean;
  },
  options: { ttlMs?: number; secret?: string } = {}
): string {
  const now = Date.now();
  const payload: SessionTokenPayload = {
    uid: user.uid,
    email: user.email,
    role: user.role,
    displayName: user.displayName,
    ...(user.isDemo ? { isDemo: true } : {}),
    iat: now,
    exp: now + (options.ttlMs ?? DEFAULT_TOKEN_TTL_MS),
  };

  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = signData(encodedPayload, options.secret ?? SESSION_SIGNING_SECRET);
  return `${TOKEN_PREFIX}${encodedPayload}.${signature}`;
}

export function verifySessionToken(
  token: string,
  options: { secret?: string; nowMs?: number } = {}
): SessionTokenPayload | null {
  if (!token || !token.startsWith(TOKEN_PREFIX)) {
    return null;
  }

  const body = token.slice(TOKEN_PREFIX.length);
  const dotIdx = body.indexOf('.');
  if (dotIdx <= 0 || dotIdx === body.length - 1) {
    return null;
  }

  const encodedPayload = body.slice(0, dotIdx);
  const providedSig = body.slice(dotIdx + 1);
  const expectedSig = signData(encodedPayload, options.secret ?? SESSION_SIGNING_SECRET);

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(encodedPayload)) as Partial<SessionTokenPayload>;
    if (
      typeof parsed.uid !== 'string' ||
      !parsed.uid ||
      typeof parsed.email !== 'string' ||
      !parsed.email ||
      (parsed.role !== 'parent' && parsed.role !== 'therapist') ||
      typeof parsed.displayName !== 'string' ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.iat !== 'number'
    ) {
      return null;
    }

    const now = options.nowMs ?? Date.now();
    if (now >= parsed.exp) {
      return null;
    }

    return {
      uid: parsed.uid,
      email: parsed.email,
      role: parsed.role,
      displayName: parsed.displayName,
      isDemo: Boolean(parsed.isDemo),
      iat: parsed.iat,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function generateResetCode(): { code: string; codeHash: string } {
  const num = crypto.randomInt(100000, 1000000);
  const code = String(num);
  return {
    code,
    codeHash: hashResetCode(code),
  };
}

export function hashResetCode(code: string): string {
  return crypto.createHash('sha256').update(code.trim()).digest('hex');
}
