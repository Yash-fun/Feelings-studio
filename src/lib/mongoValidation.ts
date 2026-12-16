import type { FeelingId, LearningStatus, SessionPhase } from '../types/studio';
import {
  SCHEMA_LIMITS,
  clampNumber,
  isValidGuardianEmail,
  normalizeGuardianEmail,
  sanitizeActivityInput,
  sanitizeChildNickname,
  type AccountType,
  type ChildActivityRecord,
  type ChildActivityType,
} from './privacyAccessLogic.ts';

const VALID_FEELINGS = new Set<FeelingId>(['happy', 'sad', 'angry', 'scared']);
const VALID_ACCOUNT_TYPES = new Set<AccountType>(['therapist', 'guardian']);
const VALID_ACTIVITY_TYPES = new Set<ChildActivityType>(['episode', 'song', 'film', 'session']);
const VALID_PHASES = new Set<SessionPhase>(['baseline', 'pilot']);
const VALID_LEARNING = new Set<LearningStatus>(['independent', 'with-prompt', 'exploring']);

export type ValidationResult<T> = { ok: true; data: T } | { ok: false; error: string };

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/**
 * Strictly validates IDs as plain alphanumeric/dash/underscore strings to block
 * NoSQL operator objects (e.g. `{ "$ne": "" }`) and ID poisoning.
 */
export function parseSafeId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (
    trimmed.length < 1 ||
    trimmed.length > SCHEMA_LIMITS.idMaxLength ||
    !SCHEMA_LIMITS.idPattern.test(trimmed)
  ) {
    return null;
  }
  return trimmed;
}

export function isValidMongoUriFormat(raw: string | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  return trimmed.startsWith('mongodb://') || trimmed.startsWith('mongodb+srv://');
}

export function parseUserAccountBody(
  rawBody: unknown,
  fallbackDisplayName: string
): ValidationResult<{ displayName: string; accountType: AccountType }> {
  if (!isPlainRecord(rawBody)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const rawType = rawBody.accountType;
  if (typeof rawType !== 'string' || !VALID_ACCOUNT_TYPES.has(rawType as AccountType)) {
    return { ok: false, error: 'accountType must be "therapist" or "guardian".' };
  }

  const rawName =
    typeof rawBody.displayName === 'string' && rawBody.displayName.trim()
      ? rawBody.displayName.trim()
      : fallbackDisplayName;

  const displayName = rawName.slice(0, SCHEMA_LIMITS.displayNameMaxLength) || 'Caregiver';
  return {
    ok: true,
    data: {
      displayName,
      accountType: rawType as AccountType,
    },
  };
}

export function parseGuardianEmailList(raw: unknown): ValidationResult<string[]> {
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'guardianEmails must be an array of email addresses.' };
  }
  if (raw.length > SCHEMA_LIMITS.maxGuardianEmails) {
    return {
      ok: false,
      error: `Up to ${SCHEMA_LIMITS.maxGuardianEmails} parent or guardian emails are allowed per child.`,
    };
  }

  const deduped: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') {
      return { ok: false, error: 'Every guardian email must be a plain string.' };
    }
    const normalized = normalizeGuardianEmail(item);
    if (!isValidGuardianEmail(normalized)) {
      return { ok: false, error: `Invalid guardian email address: ${normalized.slice(0, 40)}` };
    }
    if (!deduped.includes(normalized)) {
      deduped.push(normalized);
    }
  }

  return { ok: true, data: deduped };
}

export function parseCreateChildBody(rawBody: unknown): ValidationResult<{
  nickname: string;
  avatarFeeling: FeelingId;
  guardianEmails: string[];
}> {
  if (!isPlainRecord(rawBody)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  if (typeof rawBody.nickname !== 'string') {
    return { ok: false, error: 'Child nickname must be a text string.' };
  }
  const nickname = sanitizeChildNickname(rawBody.nickname);
  if (!nickname) {
    return { ok: false, error: 'Please enter a short nickname or initials for the child.' };
  }

  const rawFeeling = rawBody.avatarFeeling;
  const avatarFeeling: FeelingId =
    typeof rawFeeling === 'string' && VALID_FEELINGS.has(rawFeeling as FeelingId)
      ? (rawFeeling as FeelingId)
      : 'happy';

  let guardianEmails: string[] = [];
  if (rawBody.guardianEmails !== undefined) {
    const parsedEmails = parseGuardianEmailList(rawBody.guardianEmails);
    if (!parsedEmails.ok) return parsedEmails;
    guardianEmails = parsedEmails.data;
  }

  return {
    ok: true,
    data: { nickname, avatarFeeling, guardianEmails },
  };
}

export function parseUpdateSettingsBody(rawBody: unknown): ValidationResult<{
  parentConsent: boolean;
  allowFrontCamera: boolean;
  volumeLimit: number;
}> {
  if (!isPlainRecord(rawBody)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  if (typeof rawBody.parentConsent !== 'boolean') {
    return { ok: false, error: 'parentConsent must be a boolean.' };
  }
  if (typeof rawBody.allowFrontCamera !== 'boolean') {
    return { ok: false, error: 'allowFrontCamera must be a boolean.' };
  }
  if (typeof rawBody.volumeLimit !== 'number' || !Number.isFinite(rawBody.volumeLimit)) {
    return { ok: false, error: 'volumeLimit must be a valid number.' };
  }

  return {
    ok: true,
    data: {
      parentConsent: rawBody.parentConsent,
      allowFrontCamera: rawBody.allowFrontCamera,
      volumeLimit: clampNumber(
        rawBody.volumeLimit,
        SCHEMA_LIMITS.minVolumeLimit,
        SCHEMA_LIMITS.maxVolumeLimit
      ),
    },
  };
}

export function parseCreateActivityBody(
  rawBody: unknown,
  childId: string,
  callerUid: string
): ValidationResult<ChildActivityRecord> {
  if (!isPlainRecord(rawBody)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const rawType = rawBody.activityType;
  if (typeof rawType !== 'string' || !VALID_ACTIVITY_TYPES.has(rawType as ChildActivityType)) {
    return { ok: false, error: 'Invalid activityType.' };
  }

  if (typeof rawBody.title !== 'string' || !rawBody.title.trim()) {
    return { ok: false, error: 'Activity title is required.' };
  }

  const rawFeeling = rawBody.feeling;
  if (typeof rawFeeling !== 'string' || !VALID_FEELINGS.has(rawFeeling as FeelingId)) {
    return { ok: false, error: 'Invalid feeling value.' };
  }

  const phase: SessionPhase =
    typeof rawBody.phase === 'string' && VALID_PHASES.has(rawBody.phase as SessionPhase)
      ? (rawBody.phase as SessionPhase)
      : 'pilot';

  const learningStatus: LearningStatus =
    typeof rawBody.learningStatus === 'string' &&
    VALID_LEARNING.has(rawBody.learningStatus as LearningStatus)
      ? (rawBody.learningStatus as LearningStatus)
      : 'exploring';

  const sanitized = sanitizeActivityInput({
    childId,
    createdByUid: callerUid,
    activityType: rawType as ChildActivityType,
    title: rawBody.title,
    date: typeof rawBody.date === 'string' ? rawBody.date : undefined,
    feeling: rawFeeling as FeelingId,
    phase,
    activeMinutes: typeof rawBody.activeMinutes === 'number' ? rawBody.activeMinutes : 1,
    therapistPrompts: typeof rawBody.therapistPrompts === 'number' ? rawBody.therapistPrompts : 0,
    framesCaptured: typeof rawBody.framesCaptured === 'number' ? rawBody.framesCaptured : 0,
    durationSeconds: typeof rawBody.durationSeconds === 'number' ? rawBody.durationSeconds : 0,
    learningStatus,
    detailLabel: typeof rawBody.detailLabel === 'string' ? rawBody.detailLabel : '',
    notes: typeof rawBody.notes === 'string' ? rawBody.notes : '',
  });

  return { ok: true, data: sanitized };
}
