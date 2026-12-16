import crypto from 'node:crypto';
import { MongoClient, type Collection, type Db } from 'mongodb';
import type { FeelingId, LearningStatus, SessionPhase } from '../types/studio';
import {
  ADULT_ACCESS_LIMITS,
  CONSENT_POLICY_STATEMENT,
  canAccessTherapistNotes,
  canDeleteEpisode,
  canManageChild,
  canReadChild,
  canWriteEpisode,
  normalizeEmail,
  type AdultRole,
  type AdultUserProfile,
  type ChildActivityType,
  type ChildAvatarId,
  type ChildEpisodeRecord,
  type ChildProfile,
  type ConsentRecord,
  type LinkedTherapistSummary,
  type TherapistInviteRecord,
  type TherapistPrivateNote,
} from './adultAccessTypes.ts';
import {
  generateResetCode,
  hashPassword,
  hashResetCode,
  verifyPassword,
} from './adultAuthCrypto.ts';
import { isValidMongoUriFormat } from './mongoValidation.ts';

interface StoredUserDoc {
  id: string;
  role: AdultRole;
  email: string; // normalized lowercase
  displayName: string;
  passwordHash: string | null; // null for Google-only or passwordless demo accounts
  isDemo?: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

interface StoredChildDoc {
  childId: string;
  nickname: string;
  avatar: ChildAvatarId;
  avatarFeeling: FeelingId;
  parentId: string;
  parentName: string;
  therapistIds: string[];
  consentRecorded: boolean;
  consentDate: string | null;
  allowFrontCamera: boolean;
  volumeLimit: number;
  createdAtMs: number;
  updatedAtMs: number;
}

interface StoredPasswordResetDoc {
  email: string;
  codeHash: string;
  failedAttempts: number;
  expiresAtMs: number;
  createdAtMs: number;
}

const MAX_RESET_ATTEMPTS = 5;
// Valid scrypt hash of an unmatchable random value used strictly to equalize login timing on unknown emails
const DUMMY_SCRYPT_HASH =
  'scrypt$16384$8$1$00112233445566778899aabbccddeeff$' + '00'.repeat(64);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function stripMongoId<T extends object>(doc: T & { _id?: unknown }): T {
  const copy = { ...doc };
  delete copy._id;
  return copy;
}

// ============================================================================
// MongoDB Connection Management (when MONGODB_URI is set)
// ============================================================================

let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;
let connectPromise: Promise<Db> | null = null;
let indexesEnsured = false;

export function isMongoConfigured(): boolean {
  return isValidMongoUriFormat(process.env.MONGODB_URI);
}

export function isMongoConnected(): boolean {
  return cachedDb !== null;
}

export function getStorageMode(): 'mongodb' | 'prototype-memory' {
  return isMongoConfigured() ? 'mongodb' : 'prototype-memory';
}

export async function connectMongoOnStartup(): Promise<{
  configured: boolean;
  connected: boolean;
  error?: string;
}> {
  if (!isMongoConfigured()) {
    return { configured: false, connected: false };
  }
  try {
    await getMongoDb();
    return { configured: true, connected: true };
  } catch (err) {
    // Log only sanitized error message—never log MONGODB_URI credentials
    const message = err instanceof Error ? err.message : 'Unable to reach MongoDB';
    return { configured: true, connected: false, error: message };
  }
}

async function getMongoDb(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!isValidMongoUriFormat(uri)) {
    return null;
  }

  if (cachedDb) return cachedDb;
  if (connectPromise) return connectPromise;

  const dbName = (process.env.MONGODB_DB_NAME || 'feelings_studio').trim() || 'feelings_studio';

  connectPromise = (async () => {
    const client = new MongoClient(uri!, {
      serverSelectionTimeoutMS: 5000,
      maxPoolSize: 10,
    });
    await client.connect();
    const db = client.db(dbName);

    if (!indexesEnsured) {
      await Promise.all([
        db.collection('users').createIndex({ id: 1 }, { unique: true }),
        db.collection('users').createIndex({ email: 1 }, { unique: true }),
        db.collection('children').createIndex({ childId: 1 }, { unique: true }),
        db.collection('children').createIndex({ parentId: 1 }),
        db.collection('children').createIndex({ therapistIds: 1 }),
        db.collection('episodes').createIndex({ activityId: 1 }, { unique: true }),
        db.collection('episodes').createIndex({ childId: 1, createdAtMs: -1 }),
        db.collection('consents').createIndex({ consentId: 1 }, { unique: true }),
        db.collection('consents').createIndex({ childId: 1 }),
        db.collection('therapist_invites').createIndex({ inviteId: 1 }, { unique: true }),
        db.collection('therapist_invites').createIndex({ therapistEmail: 1, status: 1 }),
        db.collection('therapist_invites').createIndex({ childId: 1 }),
        db.collection('therapist_notes').createIndex({ noteId: 1 }, { unique: true }),
        db.collection('therapist_notes').createIndex({ childId: 1, therapistId: 1, createdAtMs: -1 }),
        db.collection('password_resets').createIndex({ email: 1 }),
      ]);
      indexesEnsured = true;
    }

    cachedClient = client;
    cachedDb = db;
    return db;
  })().catch((err) => {
    connectPromise = null;
    cachedDb = null;
    if (cachedClient) {
      void cachedClient.close().catch(() => {});
      cachedClient = null;
    }
    throw err;
  });

  return connectPromise;
}

// ============================================================================
// Prototype In-Memory Demo Store (Fictional Demo Data for Hackathon Pitch)
// Used automatically when MONGODB_URI is not set yet.
// ============================================================================

const DEMO_PARENT_ID = 'demo-parent-priya';
const DEMO_THERAPIST_ID = 'demo-therapist-arjun';
const DEMO_OTHER_PARENT_ID = 'demo-parent-meera';

interface PrototypeStoreState {
  users: Map<string, StoredUserDoc>;
  children: Map<string, StoredChildDoc>;
  episodes: Map<string, ChildEpisodeRecord>;
  consents: Map<string, ConsentRecord>;
  invites: Map<string, TherapistInviteRecord>;
  notes: Map<string, TherapistPrivateNote>;
  passwordResets: Map<string, StoredPasswordResetDoc>;
}

function createSeededPrototypeStore(): PrototypeStoreState {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  const users = new Map<string, StoredUserDoc>([
    [
      DEMO_PARENT_ID,
      {
        id: DEMO_PARENT_ID,
        role: 'parent',
        email: 'parent.demo@feelingsstudio.org',
        displayName: 'Priya (Demo Parent)',
        passwordHash: null,
        isDemo: true,
        createdAtMs: now - 14 * dayMs,
        updatedAtMs: now - 14 * dayMs,
      },
    ],
    [
      DEMO_THERAPIST_ID,
      {
        id: DEMO_THERAPIST_ID,
        role: 'therapist',
        email: 'therapist.demo@feelingsstudio.org',
        displayName: 'Dr. Arjun (Demo Therapist)',
        passwordHash: null,
        isDemo: true,
        createdAtMs: now - 20 * dayMs,
        updatedAtMs: now - 20 * dayMs,
      },
    ],
    [
      DEMO_OTHER_PARENT_ID,
      {
        id: DEMO_OTHER_PARENT_ID,
        role: 'parent',
        email: 'meera.other@feelingsstudio.org',
        displayName: 'Meera (Other Family)',
        passwordHash: null,
        isDemo: true,
        createdAtMs: now - 10 * dayMs,
        updatedAtMs: now - 10 * dayMs,
      },
    ],
  ]);

  const children = new Map<string, StoredChildDoc>([
    [
      'child-demo-sunny',
      {
        childId: 'child-demo-sunny',
        nickname: 'Sunny',
        avatar: 'owl',
        avatarFeeling: 'happy',
        parentId: DEMO_PARENT_ID,
        parentName: 'Priya (Demo Parent)',
        therapistIds: [DEMO_THERAPIST_ID],
        consentRecorded: true,
        consentDate: '2026-12-01',
        allowFrontCamera: false,
        volumeLimit: 0.7,
        createdAtMs: now - 12 * dayMs,
        updatedAtMs: now - 2 * dayMs,
      },
    ],
    [
      'child-demo-milo',
      {
        childId: 'child-demo-milo',
        nickname: 'Milo',
        avatar: 'turtle',
        avatarFeeling: 'scared',
        parentId: DEMO_PARENT_ID,
        parentName: 'Priya (Demo Parent)',
        therapistIds: [],
        consentRecorded: true,
        consentDate: '2026-12-10',
        allowFrontCamera: false,
        volumeLimit: 0.65,
        createdAtMs: now - 5 * dayMs,
        updatedAtMs: now - 1 * dayMs,
      },
    ],
    // Strictly isolated child belonging to a DIFFERENT parent — neither Priya nor Dr. Arjun can ever see Kiran!
    [
      'child-demo-kiran-isolated',
      {
        childId: 'child-demo-kiran-isolated',
        nickname: 'Kiran',
        avatar: 'fox',
        avatarFeeling: 'angry',
        parentId: DEMO_OTHER_PARENT_ID,
        parentName: 'Meera (Other Family)',
        therapistIds: [],
        consentRecorded: true,
        consentDate: '2026-12-05',
        allowFrontCamera: false,
        volumeLimit: 0.7,
        createdAtMs: now - 8 * dayMs,
        updatedAtMs: now - 8 * dayMs,
      },
    ],
  ]);

  const consents = new Map<string, ConsentRecord>([
    [
      'consent-demo-sunny',
      {
        consentId: 'consent-demo-sunny',
        childId: 'child-demo-sunny',
        parentId: DEMO_PARENT_ID,
        agreed: true,
        statement: CONSENT_POLICY_STATEMENT,
        date: '2026-12-01',
        createdAtMs: now - 12 * dayMs,
      },
    ],
    [
      'consent-demo-milo',
      {
        consentId: 'consent-demo-milo',
        childId: 'child-demo-milo',
        parentId: DEMO_PARENT_ID,
        agreed: true,
        statement: CONSENT_POLICY_STATEMENT,
        date: '2026-12-10',
        createdAtMs: now - 5 * dayMs,
      },
    ],
  ]);

  const invites = new Map<string, TherapistInviteRecord>([
    [
      'invite-demo-milo',
      {
        inviteId: 'invite-demo-milo',
        childId: 'child-demo-milo',
        childNickname: 'Milo',
        childAvatar: 'turtle',
        parentId: DEMO_PARENT_ID,
        parentName: 'Priya (Demo Parent)',
        therapistEmail: 'therapist.demo@feelingsstudio.org',
        status: 'pending',
        createdAt: '2026-12-14',
        createdAtMs: now - dayMs,
      },
    ],
  ]);

  const episodes = new Map<string, ChildEpisodeRecord>([
    [
      'ep-demo-1',
      {
        activityId: 'ep-demo-1',
        childId: 'child-demo-sunny',
        createdByUid: DEMO_THERAPIST_ID,
        activityType: 'session',
        title: 'Baseline Tabletop Warmup (Demo)',
        date: '2026-12-03',
        feeling: 'scared',
        mediaRef: 'private-local://demo-baseline-1',
        phase: 'baseline',
        activeMinutes: 8,
        therapistPrompts: 7,
        framesCaptured: 0,
        durationSeconds: 480,
        learningStatus: 'with-prompt',
        detailLabel: 'Baseline session',
        notes: 'Demo baseline entry for pitch walkthrough.',
        createdAtMs: now - 11 * dayMs,
      },
    ],
    [
      'ep-demo-2',
      {
        activityId: 'ep-demo-2',
        childId: 'child-demo-sunny',
        createdByUid: DEMO_PARENT_ID,
        activityType: 'episode',
        title: 'Kids Studio: Owl Finds a Sunny Park',
        date: '2026-12-08',
        feeling: 'happy',
        mediaRef: 'private-local://episode/ep-demo-2',
        phase: 'pilot',
        activeMinutes: 16,
        therapistPrompts: 3,
        framesCaptured: 0,
        durationSeconds: 960,
        learningStatus: 'independent',
        detailLabel: 'Character & Story',
        notes: 'Built a yellow hat character and picked Happy independently.',
        createdAtMs: now - 6 * dayMs,
      },
    ],
    [
      'ep-demo-3',
      {
        activityId: 'ep-demo-3',
        childId: 'child-demo-sunny',
        createdByUid: DEMO_PARENT_ID,
        activityType: 'song',
        title: 'Music Room: Drum & Bell Rhythm',
        date: '2026-12-11',
        feeling: 'angry',
        mediaRef: 'private-local://song/ep-demo-3',
        phase: 'pilot',
        activeMinutes: 12,
        therapistPrompts: 2,
        framesCaptured: 0,
        durationSeconds: 42,
        learningStatus: 'independent',
        detailLabel: 'Play & Make',
        notes: 'Used the drum pad with robot voice playback.',
        createdAtMs: now - 3 * dayMs,
      },
    ],
    [
      'ep-demo-4',
      {
        activityId: 'ep-demo-4',
        childId: 'child-demo-sunny',
        createdByUid: DEMO_THERAPIST_ID,
        activityType: 'film',
        title: 'Film Room: Clay Cat Stop-Motion',
        date: '2026-12-14',
        feeling: 'happy',
        mediaRef: 'private-local://film/ep-demo-4',
        phase: 'pilot',
        activeMinutes: 21,
        therapistPrompts: 1,
        framesCaptured: 18,
        durationSeconds: 18,
        learningStatus: 'independent',
        detailLabel: 'Stop-Motion',
        notes: 'Captured 18 frames using hands-only camera angle.',
        createdAtMs: now - dayMs,
      },
    ],
    [
      'ep-demo-milo-1',
      {
        activityId: 'ep-demo-milo-1',
        childId: 'child-demo-milo',
        createdByUid: DEMO_PARENT_ID,
        activityType: 'episode',
        title: 'Kids Studio: Calm Turtle Drawing',
        date: '2026-12-13',
        feeling: 'sad',
        mediaRef: 'private-local://episode/ep-demo-milo-1',
        phase: 'pilot',
        activeMinutes: 14,
        therapistPrompts: 2,
        framesCaptured: 0,
        durationSeconds: 840,
        learningStatus: 'with-prompt',
        detailLabel: 'Picture Drawing',
        notes: 'Explored soft blue colors before bedtime.',
        createdAtMs: now - 2 * dayMs,
      },
    ],
  ]);

  const notes = new Map<string, TherapistPrivateNote>([
    [
      'note-demo-1',
      {
        noteId: 'note-demo-1',
        childId: 'child-demo-sunny',
        therapistId: DEMO_THERAPIST_ID,
        content:
          'Demo clinical note (visible ONLY to Dr. Arjun): Sunny responded calmly when switching from drum pads to the stop-motion table with only 1 verbal redirect.',
        date: '2026-12-14',
        createdAtMs: now - dayMs,
      },
    ],
  ]);

  return {
    users,
    children,
    episodes,
    consents,
    invites,
    notes,
    passwordResets: new Map(),
  };
}

const protoStore = createSeededPrototypeStore();

function toPublicUser(doc: StoredUserDoc): AdultUserProfile {
  return {
    id: doc.id,
    role: doc.role,
    email: doc.email,
    displayName: doc.displayName,
    ...(doc.isDemo ? { isDemo: true } : {}),
    createdAtMs: doc.createdAtMs,
  };
}

async function resolveTherapistSummaries(therapistIds: string[]): Promise<LinkedTherapistSummary[]> {
  if (therapistIds.length === 0) return [];
  const db = await getMongoDb();
  if (!db) {
    return therapistIds
      .map((id) => protoStore.users.get(id))
      .filter((u): u is StoredUserDoc => Boolean(u))
      .map((u) => ({ id: u.id, email: u.email, displayName: u.displayName }));
  }

  const col: Collection<StoredUserDoc> = db.collection('users');
  const docs = await col.find({ id: { $in: therapistIds } }).toArray();
  return docs.map((u) => ({ id: u.id, email: u.email, displayName: u.displayName }));
}

async function hydrateChild(doc: StoredChildDoc): Promise<ChildProfile> {
  const linkedTherapists = await resolveTherapistSummaries(doc.therapistIds);
  return {
    childId: doc.childId,
    nickname: doc.nickname,
    avatar: doc.avatar,
    avatarFeeling: doc.avatarFeeling,
    parentId: doc.parentId,
    parentName: doc.parentName,
    therapistIds: doc.therapistIds,
    linkedTherapists,
    consentRecorded: doc.consentRecorded,
    consentDate: doc.consentDate,
    allowFrontCamera: doc.allowFrontCamera,
    volumeLimit: doc.volumeLimit,
    createdAtMs: doc.createdAtMs,
  };
}

// ============================================================================
// Auth Operations (Sign Up, Login, Demo Login, Forgot/Reset Password)
// ============================================================================

export async function getUserById(id: string): Promise<AdultUserProfile | null> {
  const db = await getMongoDb();
  if (!db) {
    const found = protoStore.users.get(id);
    return found ? toPublicUser(found) : null;
  }
  const found = await db.collection<StoredUserDoc>('users').findOne({ id });
  return found ? toPublicUser(stripMongoId(found)) : null;
}

export async function getDemoUser(role: AdultRole): Promise<AdultUserProfile | null> {
  // Prototype demo login is ONLY allowed when MONGODB_URI is not configured
  if (isMongoConfigured()) {
    return null;
  }
  const id = role === 'parent' ? DEMO_PARENT_ID : DEMO_THERAPIST_ID;
  const found = protoStore.users.get(id);
  return found ? toPublicUser(found) : null;
}

export async function signupEmailPasswordUser(params: {
  email: string;
  password: string;
  role: AdultRole;
  displayName: string;
}): Promise<{ ok: true; user: AdultUserProfile } | { ok: false; status: number; error: string }> {
  const email = normalizeEmail(params.email);
  const now = Date.now();
  const db = await getMongoDb();

  if (!db) {
    for (const existing of protoStore.users.values()) {
      if (existing.email === email) {
        return {
          ok: false,
          status: 409,
          error: 'An adult account with this email already exists. Please log in instead.',
        };
      }
    }
    const passwordHash = await hashPassword(params.password);
    const created: StoredUserDoc = {
      id: makeId(params.role),
      role: params.role,
      email,
      displayName: params.displayName,
      passwordHash,
      createdAtMs: now,
      updatedAtMs: now,
    };
    protoStore.users.set(created.id, created);
    return { ok: true, user: toPublicUser(created) };
  }

  const col = db.collection<StoredUserDoc>('users');
  const existing = await col.findOne({ email });
  if (existing) {
    return {
      ok: false,
      status: 409,
      error: 'An adult account with this email already exists. Please log in instead.',
    };
  }

  const passwordHash = await hashPassword(params.password);
  const created: StoredUserDoc = {
    id: makeId(params.role),
    role: params.role,
    email,
    displayName: params.displayName,
    passwordHash,
    createdAtMs: now,
    updatedAtMs: now,
  };
  await col.insertOne(created);
  return { ok: true, user: toPublicUser(created) };
}

export async function loginEmailPasswordUser(params: {
  email: string;
  password: string;
}): Promise<{ ok: true; user: AdultUserProfile } | { ok: false; error: string }> {
  const email = normalizeEmail(params.email);
  const db = await getMongoDb();
  let found: StoredUserDoc | null = null;

  if (!db) {
    for (const u of protoStore.users.values()) {
      if (u.email === email) {
        found = u;
        break;
      }
    }
  } else {
    const doc = await db.collection<StoredUserDoc>('users').findOne({ email });
    found = doc ? stripMongoId(doc) : null;
  }

  if (!found || !found.passwordHash) {
    // Equalize scrypt work so response timing does not reveal whether an email is registered
    await verifyPassword(params.password, DUMMY_SCRYPT_HASH).catch(() => false);
    return { ok: false, error: 'Incorrect email or password.' };
  }

  const valid = await verifyPassword(params.password, found.passwordHash);
  if (!valid) {
    return { ok: false, error: 'Incorrect email or password.' };
  }

  return { ok: true, user: toPublicUser(found) };
}

export async function upsertGoogleAdultUser(params: {
  uid: string;
  email: string;
  displayName: string;
  preferredRole?: AdultRole;
}): Promise<AdultUserProfile> {
  const email = normalizeEmail(params.email);
  const now = Date.now();
  const db = await getMongoDb();

  if (!db) {
    const existing = protoStore.users.get(params.uid);
    if (!existing) {
      const created: StoredUserDoc = {
        id: params.uid,
        role: params.preferredRole ?? 'parent',
        email,
        displayName: params.displayName,
        passwordHash: null,
        createdAtMs: now,
        updatedAtMs: now,
      };
      protoStore.users.set(created.id, created);
      return toPublicUser(created);
    }
    // Keep existing role immutable after account creation to prevent role-switching escalation
    const updated: StoredUserDoc = {
      ...existing,
      displayName: params.displayName || existing.displayName,
      updatedAtMs: now,
    };
    protoStore.users.set(updated.id, updated);
    return toPublicUser(updated);
  }

  const col = db.collection<StoredUserDoc>('users');
  const existing = await col.findOne({ id: params.uid });
  if (!existing) {
    const created: StoredUserDoc = {
      id: params.uid,
      role: params.preferredRole ?? 'parent',
      email,
      displayName: params.displayName,
      passwordHash: null,
      createdAtMs: now,
      updatedAtMs: now,
    };
    await col.insertOne(created);
    return toPublicUser(created);
  }

  // Keep existing role immutable after account creation
  await col.updateOne(
    { id: params.uid },
    { $set: { displayName: params.displayName, updatedAtMs: now } }
  );
  return {
    id: existing.id,
    role: existing.role,
    email: existing.email,
    displayName: params.displayName,
    createdAtMs: existing.createdAtMs,
  };
}

export async function createPasswordResetRequest(
  rawEmail: string
): Promise<{ resetCodePreview?: string }> {
  const email = normalizeEmail(rawEmail);
  const db = await getMongoDb();
  let userExists = false;

  if (!db) {
    for (const u of protoStore.users.values()) {
      if (u.email === email && !u.isDemo) {
        userExists = true;
        break;
      }
    }
  } else {
    const found = await db.collection<StoredUserDoc>('users').findOne({ email });
    userExists = Boolean(found);
  }

  if (!userExists) {
    // Do not reveal account existence
    return {};
  }

  const { code, codeHash } = generateResetCode();
  const now = Date.now();
  const record: StoredPasswordResetDoc = {
    email,
    codeHash,
    failedAttempts: 0,
    expiresAtMs: now + 15 * 60 * 1000, // 15 minutes
    createdAtMs: now,
  };

  if (!db) {
    protoStore.passwordResets.set(email, record);
    // In prototype mode without an email provider, return the reset code so users can complete the demo flow
    return { resetCodePreview: code };
  }

  await db.collection<StoredPasswordResetDoc>('password_resets').deleteMany({ email });
  await db.collection<StoredPasswordResetDoc>('password_resets').insertOne(record);
  return {};
}

export async function completePasswordReset(params: {
  email: string;
  code: string;
  newPassword: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const email = normalizeEmail(params.email);
  const providedHash = hashResetCode(params.code);
  const now = Date.now();
  const db = await getMongoDb();

  if (!db) {
    const req = protoStore.passwordResets.get(email);
    if (!req || req.expiresAtMs < now) {
      protoStore.passwordResets.delete(email);
      return { ok: false, error: 'Reset code is invalid or expired. Please request a new code.' };
    }
    if (req.codeHash !== providedHash) {
      req.failedAttempts += 1;
      if (req.failedAttempts >= MAX_RESET_ATTEMPTS) {
        protoStore.passwordResets.delete(email);
        return {
          ok: false,
          error: 'Too many invalid reset attempts. Please request a fresh 6-digit code.',
        };
      }
      return { ok: false, error: 'Reset code is invalid or expired. Please request a new code.' };
    }
    let targetUser: StoredUserDoc | null = null;
    for (const u of protoStore.users.values()) {
      if (u.email === email) {
        targetUser = u;
        break;
      }
    }
    if (!targetUser) {
      return { ok: false, error: 'Reset code is invalid or expired.' };
    }
    targetUser.passwordHash = await hashPassword(params.newPassword);
    targetUser.updatedAtMs = now;
    protoStore.passwordResets.delete(email);
    return { ok: true };
  }

  const resetCol = db.collection<StoredPasswordResetDoc>('password_resets');
  const req = await resetCol.findOne({ email });
  if (!req || req.expiresAtMs < now) {
    await resetCol.deleteMany({ email });
    return { ok: false, error: 'Reset code is invalid or expired. Please request a new code.' };
  }
  if (req.codeHash !== providedHash) {
    const nextAttempts = (req.failedAttempts ?? 0) + 1;
    if (nextAttempts >= MAX_RESET_ATTEMPTS) {
      await resetCol.deleteMany({ email });
      return {
        ok: false,
        error: 'Too many invalid reset attempts. Please request a fresh 6-digit code.',
      };
    }
    await resetCol.updateOne({ email }, { $set: { failedAttempts: nextAttempts } });
    return { ok: false, error: 'Reset code is invalid or expired. Please request a new code.' };
  }
  const newHash = await hashPassword(params.newPassword);
  await db
    .collection<StoredUserDoc>('users')
    .updateOne({ email }, { $set: { passwordHash: newHash, updatedAtMs: now } });
  await resetCol.deleteMany({ email });
  return { ok: true };
}

// ============================================================================
// Children & Parental Consent (Step 3 & Step 4 Rules)
// ============================================================================

async function getRawChildDoc(childId: string): Promise<StoredChildDoc | null> {
  const db = await getMongoDb();
  if (!db) {
    return protoStore.children.get(childId) ?? null;
  }
  const found = await db.collection<StoredChildDoc>('children').findOne({ childId });
  return found ? stripMongoId(found) : null;
}

export async function listAuthorizedChildren(viewer: { id: string }): Promise<ChildProfile[]> {
  const db = await getMongoDb();
  let rawDocs: StoredChildDoc[] = [];

  if (!db) {
    rawDocs = [...protoStore.children.values()]
      .filter((child) => canReadChild(viewer, child))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } else {
    const docs = await db
      .collection<StoredChildDoc>('children')
      .find({
        $or: [{ parentId: viewer.id }, { therapistIds: viewer.id }],
      })
      .sort({ createdAtMs: -1 })
      .limit(50)
      .toArray();
    rawDocs = docs.map((d) => stripMongoId(d));
  }

  return Promise.all(rawDocs.map((doc) => hydrateChild(doc)));
}

export async function getAuthorizedChild(
  childId: string,
  viewer: { id: string }
): Promise<ChildProfile | null> {
  const raw = await getRawChildDoc(childId);
  if (!raw || !canReadChild(viewer, raw)) {
    return null;
  }
  return hydrateChild(raw);
}

export async function createParentChildWithConsent(params: {
  parent: AdultUserProfile;
  nickname: string;
  avatar: ChildAvatarId;
  avatarFeeling: FeelingId;
  consentAgreed: boolean;
}): Promise<{ ok: true; child: ChildProfile; consent: ConsentRecord } | { ok: false; status: number; error: string }> {
  if (params.parent.role !== 'parent') {
    return {
      ok: false,
      status: 403,
      error: 'Only a parent or guardian account can create a child profile and record parental consent.',
    };
  }
  if (!params.consentAgreed) {
    return {
      ok: false,
      status: 400,
      error: 'Parental consent must be agreed to before saving any child profile.',
    };
  }

  const now = Date.now();
  const date = todayIso();
  const childId = makeId('child');

  const childDoc: StoredChildDoc = {
    childId,
    nickname: params.nickname,
    avatar: params.avatar,
    avatarFeeling: params.avatarFeeling,
    parentId: params.parent.id,
    parentName: params.parent.displayName,
    therapistIds: [],
    consentRecorded: true,
    consentDate: date,
    allowFrontCamera: false,
    volumeLimit: 0.7,
    createdAtMs: now,
    updatedAtMs: now,
  };

  const consentDoc: ConsentRecord = {
    consentId: makeId('consent'),
    childId,
    parentId: params.parent.id,
    agreed: true,
    statement: CONSENT_POLICY_STATEMENT,
    date,
    createdAtMs: now,
  };

  const db = await getMongoDb();
  if (!db) {
    let existingCount = 0;
    for (const existing of protoStore.children.values()) {
      if (existing.parentId === params.parent.id) existingCount += 1;
    }
    if (existingCount >= ADULT_ACCESS_LIMITS.maxChildrenPerParent) {
      return {
        ok: false,
        status: 400,
        error: `Up to ${ADULT_ACCESS_LIMITS.maxChildrenPerParent} child profiles can be stored per parent account.`,
      };
    }
    protoStore.children.set(childId, childDoc);
    protoStore.consents.set(consentDoc.consentId, consentDoc);
  } else {
    const existingCount = await db
      .collection<StoredChildDoc>('children')
      .countDocuments({ parentId: params.parent.id });
    if (existingCount >= ADULT_ACCESS_LIMITS.maxChildrenPerParent) {
      return {
        ok: false,
        status: 400,
        error: `Up to ${ADULT_ACCESS_LIMITS.maxChildrenPerParent} child profiles can be stored per parent account.`,
      };
    }
    await db.collection<StoredChildDoc>('children').insertOne(childDoc);
    await db.collection<ConsentRecord>('consents').insertOne(consentDoc);
  }

  return { ok: true, child: await hydrateChild(childDoc), consent: consentDoc };
}

export async function updateChildSettingsAsParent(params: {
  childId: string;
  viewer: { id: string };
  allowFrontCamera: boolean;
  volumeLimit: number;
  consentRecorded?: boolean;
}): Promise<ChildProfile | null> {
  const raw = await getRawChildDoc(params.childId);
  if (!raw || !canManageChild(params.viewer, raw)) {
    return null;
  }

  const now = Date.now();
  const nextConsent = params.consentRecorded ?? raw.consentRecorded;
  const nextConsentDate = nextConsent ? raw.consentDate || todayIso() : null;

  const db = await getMongoDb();
  if (!db) {
    const updated: StoredChildDoc = {
      ...raw,
      allowFrontCamera: params.allowFrontCamera,
      volumeLimit: params.volumeLimit,
      consentRecorded: nextConsent,
      consentDate: nextConsentDate,
      updatedAtMs: now,
    };
    protoStore.children.set(params.childId, updated);
    return hydrateChild(updated);
  }

  const res = await db.collection<StoredChildDoc>('children').findOneAndUpdate(
    { childId: params.childId, parentId: params.viewer.id },
    {
      $set: {
        allowFrontCamera: params.allowFrontCamera,
        volumeLimit: params.volumeLimit,
        consentRecorded: nextConsent,
        consentDate: nextConsentDate,
        updatedAtMs: now,
      },
    },
    { returnDocument: 'after' }
  );

  return res ? hydrateChild(stripMongoId(res)) : null;
}

export async function deleteChildCompletelyAsParent(
  childId: string,
  viewer: { id: string }
): Promise<boolean> {
  const raw = await getRawChildDoc(childId);
  if (!raw || !canManageChild(viewer, raw)) {
    return false;
  }

  const db = await getMongoDb();
  if (!db) {
    protoStore.children.delete(childId);
    for (const [k, ep] of protoStore.episodes.entries()) {
      if (ep.childId === childId) protoStore.episodes.delete(k);
    }
    for (const [k, inv] of protoStore.invites.entries()) {
      if (inv.childId === childId) protoStore.invites.delete(k);
    }
    for (const [k, note] of protoStore.notes.entries()) {
      if (note.childId === childId) protoStore.notes.delete(k);
    }
    for (const [k, c] of protoStore.consents.entries()) {
      if (c.childId === childId) protoStore.consents.delete(k);
    }
    return true;
  }

  const del = await db
    .collection<StoredChildDoc>('children')
    .deleteOne({ childId, parentId: viewer.id });
  if (del.deletedCount === 0) return false;

  await Promise.all([
    db.collection('episodes').deleteMany({ childId }),
    db.collection('therapist_invites').deleteMany({ childId }),
    db.collection('therapist_notes').deleteMany({ childId }),
    db.collection('consents').deleteMany({ childId }),
  ]);
  return true;
}

// ============================================================================
// Therapist Invite, Accept, Decline, Revoke (Step 5)
// ============================================================================

export async function createTherapistInvite(params: {
  childId: string;
  parent: AdultUserProfile;
  therapistEmail: string;
}): Promise<{ ok: true; invite: TherapistInviteRecord } | { ok: false; status: number; error: string }> {
  const raw = await getRawChildDoc(params.childId);
  if (!raw || !canManageChild(params.parent, raw)) {
    return {
      ok: false,
      status: 403,
      error: 'Only the child’s parent or guardian can invite a therapist.',
    };
  }

  if (raw.therapistIds.length >= ADULT_ACCESS_LIMITS.maxTherapistsPerChild) {
    return {
      ok: false,
      status: 400,
      error: `Up to ${ADULT_ACCESS_LIMITS.maxTherapistsPerChild} therapists can be linked per child.`,
    };
  }

  const therapistEmail = normalizeEmail(params.therapistEmail);
  if (therapistEmail === normalizeEmail(params.parent.email)) {
    return {
      ok: false,
      status: 400,
      error: 'Please enter your therapist’s email address, not your own parent email.',
    };
  }

  const db = await getMongoDb();
  const now = Date.now();
  const invite: TherapistInviteRecord = {
    inviteId: makeId('inv'),
    childId: raw.childId,
    childNickname: raw.nickname,
    childAvatar: raw.avatar,
    parentId: params.parent.id,
    parentName: params.parent.displayName,
    therapistEmail,
    status: 'pending',
    createdAt: todayIso(),
    createdAtMs: now,
  };

  if (!db) {
    // Check if therapist already linked or already has a pending invite
    const linked = await resolveTherapistSummaries(raw.therapistIds);
    if (linked.some((t) => t.email === therapistEmail)) {
      return { ok: false, status: 409, error: 'This therapist is already linked to this child.' };
    }
    for (const existing of protoStore.invites.values()) {
      if (
        existing.childId === raw.childId &&
        existing.therapistEmail === therapistEmail &&
        existing.status === 'pending'
      ) {
        return { ok: false, status: 409, error: 'An invitation is already pending for this therapist.' };
      }
    }
    protoStore.invites.set(invite.inviteId, invite);
    return { ok: true, invite };
  }

  const linked = await resolveTherapistSummaries(raw.therapistIds);
  if (linked.some((t) => t.email === therapistEmail)) {
    return { ok: false, status: 409, error: 'This therapist is already linked to this child.' };
  }
  const col = db.collection<TherapistInviteRecord>('therapist_invites');
  const dup = await col.findOne({ childId: raw.childId, therapistEmail, status: 'pending' });
  if (dup) {
    return { ok: false, status: 409, error: 'An invitation is already pending for this therapist.' };
  }
  await col.insertOne(invite);
  return { ok: true, invite };
}

export async function listPendingInvitesForTherapist(
  therapistEmail: string
): Promise<TherapistInviteRecord[]> {
  const email = normalizeEmail(therapistEmail);
  const db = await getMongoDb();
  if (!db) {
    return [...protoStore.invites.values()]
      .filter((inv) => inv.therapistEmail === email && inv.status === 'pending')
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }
  const docs = await db
    .collection<TherapistInviteRecord>('therapist_invites')
    .find({ therapistEmail: email, status: 'pending' })
    .sort({ createdAtMs: -1 })
    .limit(30)
    .toArray();
  return docs.map((d) => stripMongoId(d));
}

export async function listInvitesForParentChild(
  childId: string,
  parent: { id: string }
): Promise<TherapistInviteRecord[] | null> {
  const raw = await getRawChildDoc(childId);
  if (!raw || !canManageChild(parent, raw)) {
    return null;
  }
  const db = await getMongoDb();
  if (!db) {
    return [...protoStore.invites.values()]
      .filter((inv) => inv.childId === childId && inv.status === 'pending')
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }
  const docs = await db
    .collection<TherapistInviteRecord>('therapist_invites')
    .find({ childId, status: 'pending' })
    .sort({ createdAtMs: -1 })
    .limit(20)
    .toArray();
  return docs.map((d) => stripMongoId(d));
}

export async function respondToTherapistInvite(params: {
  inviteId: string;
  therapist: AdultUserProfile;
  decision: 'accept' | 'decline';
}): Promise<{ ok: true; child?: ChildProfile } | { ok: false; status: number; error: string }> {
  if (params.therapist.role !== 'therapist') {
    return { ok: false, status: 403, error: 'Only a therapist account can respond to therapist invites.' };
  }

  const email = normalizeEmail(params.therapist.email);
  const db = await getMongoDb();

  if (!db) {
    const invite = protoStore.invites.get(params.inviteId);
    if (!invite || invite.therapistEmail !== email || invite.status !== 'pending') {
      return { ok: false, status: 404, error: 'Pending invitation not found for your account.' };
    }
    if (params.decision === 'decline') {
      invite.status = 'declined';
      return { ok: true };
    }
    const child = protoStore.children.get(invite.childId);
    if (!child) {
      invite.status = 'revoked';
      return { ok: false, status: 404, error: 'This child profile is no longer available.' };
    }
    if (!child.therapistIds.includes(params.therapist.id)) {
      child.therapistIds = [...child.therapistIds, params.therapist.id];
      child.updatedAtMs = Date.now();
    }
    invite.status = 'accepted';
    return { ok: true, child: await hydrateChild(child) };
  }

  const invCol = db.collection<TherapistInviteRecord>('therapist_invites');
  const invite = await invCol.findOne({
    inviteId: params.inviteId,
    therapistEmail: email,
    status: 'pending',
  });
  if (!invite) {
    return { ok: false, status: 404, error: 'Pending invitation not found for your account.' };
  }

  if (params.decision === 'decline') {
    await invCol.updateOne({ inviteId: params.inviteId }, { $set: { status: 'declined' } });
    return { ok: true };
  }

  const childCol = db.collection<StoredChildDoc>('children');
  const updatedChild = await childCol.findOneAndUpdate(
    { childId: invite.childId },
    {
      $addToSet: { therapistIds: params.therapist.id },
      $set: { updatedAtMs: Date.now() },
    },
    { returnDocument: 'after' }
  );
  if (!updatedChild) {
    await invCol.updateOne({ inviteId: params.inviteId }, { $set: { status: 'revoked' } });
    return { ok: false, status: 404, error: 'This child profile is no longer available.' };
  }

  await invCol.updateOne({ inviteId: params.inviteId }, { $set: { status: 'accepted' } });
  return { ok: true, child: await hydrateChild(stripMongoId(updatedChild)) };
}

export async function revokeInviteAsParent(
  inviteId: string,
  parent: { id: string }
): Promise<boolean> {
  const db = await getMongoDb();
  if (!db) {
    const inv = protoStore.invites.get(inviteId);
    if (!inv || inv.parentId !== parent.id) return false;
    inv.status = 'revoked';
    return true;
  }
  const res = await db
    .collection<TherapistInviteRecord>('therapist_invites')
    .updateOne({ inviteId, parentId: parent.id }, { $set: { status: 'revoked' } });
  return res.modifiedCount > 0;
}

export async function removeTherapistFromChildAsParent(params: {
  childId: string;
  therapistId: string;
  parent: { id: string };
}): Promise<ChildProfile | null> {
  const raw = await getRawChildDoc(params.childId);
  if (!raw || !canManageChild(params.parent, raw)) {
    return null;
  }

  const db = await getMongoDb();
  if (!db) {
    const updated: StoredChildDoc = {
      ...raw,
      therapistIds: raw.therapistIds.filter((id) => id !== params.therapistId),
      updatedAtMs: Date.now(),
    };
    protoStore.children.set(params.childId, updated);
    return hydrateChild(updated);
  }

  const res = await db.collection<StoredChildDoc>('children').findOneAndUpdate(
    { childId: params.childId, parentId: params.parent.id },
    {
      $pull: { therapistIds: params.therapistId },
      $set: { updatedAtMs: Date.now() },
    },
    { returnDocument: 'after' }
  );
  return res ? hydrateChild(stripMongoId(res)) : null;
}

// ============================================================================
// Child Episodes / Activities (Step 3 & Step 4 Rules)
// ============================================================================

export async function listEpisodesForChild(
  childId: string,
  viewer: { id: string }
): Promise<ChildEpisodeRecord[] | null> {
  const raw = await getRawChildDoc(childId);
  if (!raw || !canReadChild(viewer, raw)) {
    return null;
  }
  const db = await getMongoDb();
  if (!db) {
    return [...protoStore.episodes.values()]
      .filter((ep) => ep.childId === childId)
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }
  const docs = await db
    .collection<ChildEpisodeRecord>('episodes')
    .find({ childId })
    .sort({ createdAtMs: -1 })
    .limit(100)
    .toArray();
  return docs.map((d) => stripMongoId(d));
}

export async function createEpisodeForChild(params: {
  childId: string;
  viewer: { id: string };
  activityType: ChildActivityType;
  title: string;
  date: string;
  feeling: FeelingId;
  mediaRef: string;
  phase: SessionPhase;
  activeMinutes: number;
  therapistPrompts: number;
  framesCaptured: number;
  durationSeconds: number;
  learningStatus: LearningStatus;
  detailLabel: string;
  notes: string;
}): Promise<{ ok: true; episode: ChildEpisodeRecord } | { ok: false; status: number; error: string }> {
  const raw = await getRawChildDoc(params.childId);
  if (!raw || !canReadChild(params.viewer, raw)) {
    return { ok: false, status: 403, error: 'You do not have permission to access this child.' };
  }
  if (!canWriteEpisode(params.viewer, raw, params.activityType)) {
    return {
      ok: false,
      status: 403,
      error: 'Only an assigned therapist can add clinical session observations.',
    };
  }

  const now = Date.now();
  const episode: ChildEpisodeRecord = {
    activityId: makeId(params.activityType),
    childId: params.childId,
    createdByUid: params.viewer.id,
    activityType: params.activityType,
    title: params.title,
    date: params.date,
    feeling: params.feeling,
    mediaRef: params.mediaRef || `private-local://${params.activityType}/${now}`,
    phase: params.phase,
    activeMinutes: params.activeMinutes,
    therapistPrompts: params.therapistPrompts,
    framesCaptured: params.framesCaptured,
    durationSeconds: params.durationSeconds,
    learningStatus: params.learningStatus,
    detailLabel: params.detailLabel,
    notes: params.notes,
    createdAtMs: now,
  };

  const db = await getMongoDb();
  if (!db) {
    protoStore.episodes.set(episode.activityId, episode);
  } else {
    await db.collection<ChildEpisodeRecord>('episodes').insertOne(episode);
  }

  return { ok: true, episode };
}

export async function deleteEpisodeForChild(params: {
  childId: string;
  activityId: string;
  viewer: { id: string };
}): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const raw = await getRawChildDoc(params.childId);
  if (!raw || !canReadChild(params.viewer, raw)) {
    return { ok: false, status: 403, error: 'You do not have permission to modify this child’s episodes.' };
  }

  const db = await getMongoDb();
  let ep: ChildEpisodeRecord | null = null;
  if (!db) {
    const found = protoStore.episodes.get(params.activityId);
    ep = found && found.childId === params.childId ? found : null;
  } else {
    const found = await db
      .collection<ChildEpisodeRecord>('episodes')
      .findOne({ childId: params.childId, activityId: params.activityId });
    ep = found ? stripMongoId(found) : null;
  }

  if (!ep) {
    return { ok: false, status: 404, error: 'Episode record not found.' };
  }

  if (!canDeleteEpisode(params.viewer, raw, ep)) {
    return {
      ok: false,
      status: 403,
      error: 'Only the child’s parent or the therapist who logged this record can delete it.',
    };
  }

  if (!db) {
    protoStore.episodes.delete(params.activityId);
  } else {
    await db
      .collection<ChildEpisodeRecord>('episodes')
      .deleteOne({ childId: params.childId, activityId: params.activityId });
  }
  return { ok: true };
}

// ============================================================================
// Therapist-Only Private Notes (Step 7 — strictly invisible to parents!)
// ============================================================================

export async function listTherapistPrivateNotes(
  childId: string,
  viewer: { id: string; role: AdultRole }
): Promise<{ ok: true; notes: TherapistPrivateNote[] } | { ok: false; status: number; error: string }> {
  const raw = await getRawChildDoc(childId);
  if (!raw || !canAccessTherapistNotes(viewer, raw)) {
    return {
      ok: false,
      status: 403,
      error: 'Therapist private notes are strictly visible only to the assigned therapist.',
    };
  }

  const db = await getMongoDb();
  if (!db) {
    const list = [...protoStore.notes.values()]
      .filter((n) => n.childId === childId && n.therapistId === viewer.id)
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
    return { ok: true, notes: list };
  }

  const docs = await db
    .collection<TherapistPrivateNote>('therapist_notes')
    .find({ childId, therapistId: viewer.id })
    .sort({ createdAtMs: -1 })
    .limit(50)
    .toArray();
  return { ok: true, notes: docs.map((d) => stripMongoId(d)) };
}

export async function createTherapistPrivateNote(params: {
  childId: string;
  viewer: { id: string; role: AdultRole };
  content: string;
}): Promise<{ ok: true; note: TherapistPrivateNote } | { ok: false; status: number; error: string }> {
  const raw = await getRawChildDoc(params.childId);
  if (!raw || !canAccessTherapistNotes(params.viewer, raw)) {
    return {
      ok: false,
      status: 403,
      error: 'Only an assigned therapist can save therapist-only private notes.',
    };
  }

  const now = Date.now();
  const note: TherapistPrivateNote = {
    noteId: makeId('note'),
    childId: params.childId,
    therapistId: params.viewer.id,
    content: params.content,
    date: todayIso(),
    createdAtMs: now,
  };

  const db = await getMongoDb();
  if (!db) {
    protoStore.notes.set(note.noteId, note);
  } else {
    await db.collection<TherapistPrivateNote>('therapist_notes').insertOne(note);
  }
  return { ok: true, note };
}

export async function deleteTherapistPrivateNote(params: {
  childId: string;
  noteId: string;
  viewer: { id: string; role: AdultRole };
}): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const raw = await getRawChildDoc(params.childId);
  if (!raw || !canAccessTherapistNotes(params.viewer, raw)) {
    return {
      ok: false,
      status: 403,
      error: 'Only the assigned therapist who wrote this note can delete it.',
    };
  }

  const db = await getMongoDb();
  if (!db) {
    const existing = protoStore.notes.get(params.noteId);
    if (!existing || existing.childId !== params.childId || existing.therapistId !== params.viewer.id) {
      return { ok: false, status: 404, error: 'Private note not found.' };
    }
    protoStore.notes.delete(params.noteId);
    return { ok: true };
  }

  const res = await db
    .collection<TherapistPrivateNote>('therapist_notes')
    .deleteOne({ noteId: params.noteId, childId: params.childId, therapistId: params.viewer.id });
  if (res.deletedCount === 0) {
    return { ok: false, status: 404, error: 'Private note not found.' };
  }
  return { ok: true };
}
