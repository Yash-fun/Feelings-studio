import type { FeelingId, LearningStatus, SessionMetricRecord, SessionPhase } from '../types/studio';

/**
 * Shared validation constants synchronized verbatim with `firebase-blueprint.json`
 * and `firestore.rules` (Validation Synchronicity).
 */
export const SCHEMA_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  idMaxLength: 128,
  displayNameMaxLength: 80,
  nicknameMaxLength: 40,
  emailPattern: /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/,
  emailMinLength: 5,
  emailMaxLength: 120,
  maxGuardianEmails: 4,
  titleMaxLength: 120,
  datePattern: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  detailLabelMaxLength: 80,
  notesMaxLength: 400,
  minVolumeLimit: 0.2,
  maxVolumeLimit: 1.0,
  maxActiveMinutes: 240,
  maxTherapistPrompts: 200,
  maxFramesCaptured: 500,
  maxDurationSeconds: 600,
} as const;

export type AccountType = 'therapist' | 'guardian';
export type ChildActivityType = 'episode' | 'song' | 'film' | 'session';
export type ChildAccessRole = 'therapist' | 'guardian' | 'none';

export interface ChildProfileRecord {
  childId: string;
  therapistUid: string;
  therapistName: string;
  nickname: string;
  avatarFeeling: FeelingId;
  guardianEmails: string[];
  parentConsent: boolean;
  allowFrontCamera: boolean;
  volumeLimit: number;
  createdAtMs?: number;
}

export interface ChildActivityRecord {
  activityId: string;
  childId: string;
  createdByUid: string;
  activityType: ChildActivityType;
  title: string;
  date: string;
  feeling: FeelingId;
  phase: SessionPhase;
  activeMinutes: number;
  therapistPrompts: number;
  framesCaptured: number;
  durationSeconds: number;
  learningStatus: LearningStatus;
  detailLabel: string;
  notes: string;
  createdAtMs?: number;
}

export interface AuthViewerIdentity {
  uid: string;
  email: string | null;
  emailVerified: boolean;
}

export function normalizeGuardianEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidGuardianEmail(email: string): boolean {
  const normalized = normalizeGuardianEmail(email);
  return (
    normalized.length >= SCHEMA_LIMITS.emailMinLength &&
    normalized.length <= SCHEMA_LIMITS.emailMaxLength &&
    SCHEMA_LIMITS.emailPattern.test(normalized)
  );
}

export function sanitizeChildNickname(raw: string): string {
  return raw.trim().slice(0, SCHEMA_LIMITS.nicknameMaxLength);
}

export function generateSafeFirestoreId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'rec';
  const rand = Math.random().toString(36).slice(2, 10);
  return `${cleanPrefix}-${Date.now()}-${rand}`.slice(0, SCHEMA_LIMITS.idMaxLength);
}

/**
 * Determines the viewer's exact access level for a child profile, mirroring
 * the Firestore security rules (`therapistUid == uid` or verified email in `guardianEmails`).
 */
export function resolveChildAccessRole(
  viewer: AuthViewerIdentity | null,
  child: Pick<ChildProfileRecord, 'therapistUid' | 'guardianEmails'>
): ChildAccessRole {
  if (!viewer || !viewer.emailVerified || !viewer.email) {
    return 'none';
  }
  if (child.therapistUid === viewer.uid) {
    return 'therapist';
  }
  const viewerEmail = normalizeGuardianEmail(viewer.email);
  if (child.guardianEmails.includes(viewerEmail)) {
    return 'guardian';
  }
  return 'none';
}

/**
 * Filters a list of child profiles strictly to those owned by the therapist
 * or explicitly linked to the verified parent/guardian.
 */
export function filterAuthorizedChildren(
  viewer: AuthViewerIdentity | null,
  children: ChildProfileRecord[]
): ChildProfileRecord[] {
  if (!viewer || !viewer.emailVerified) return [];
  return children.filter((child) => resolveChildAccessRole(viewer, child) !== 'none');
}

export function addGuardianEmailToList(
  existingEmails: string[],
  candidateEmail: string
): { ok: true; emails: string[] } | { ok: false; error: string } {
  const normalized = normalizeGuardianEmail(candidateEmail);
  if (!isValidGuardianEmail(normalized)) {
    return { ok: false, error: 'Please enter a valid parent or guardian email address.' };
  }
  if (existingEmails.includes(normalized)) {
    return { ok: false, error: 'This parent or guardian email is already linked to this child.' };
  }
  if (existingEmails.length >= SCHEMA_LIMITS.maxGuardianEmails) {
    return {
      ok: false,
      error: `Up to ${SCHEMA_LIMITS.maxGuardianEmails} parent or guardian emails can be linked per child.`,
    };
  }
  return { ok: true, emails: [...existingEmails, normalized] };
}

export function removeGuardianEmailFromList(existingEmails: string[], emailToRemove: string): string[] {
  const target = normalizeGuardianEmail(emailToRemove);
  return existingEmails.filter((email) => email !== target);
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function sanitizeActivityInput(input: {
  activityId?: string;
  childId: string;
  createdByUid: string;
  activityType: ChildActivityType;
  title: string;
  date?: string;
  feeling: FeelingId;
  phase?: SessionPhase;
  activeMinutes?: number;
  therapistPrompts?: number;
  framesCaptured?: number;
  durationSeconds?: number;
  learningStatus?: LearningStatus;
  detailLabel?: string;
  notes?: string;
}): ChildActivityRecord {
  const safeDate =
    input.date && SCHEMA_LIMITS.datePattern.test(input.date)
      ? input.date
      : new Date().toISOString().slice(0, 10);

  const trimmedTitle = input.title.trim().slice(0, SCHEMA_LIMITS.titleMaxLength) || 'Studio Activity';

  return {
    activityId:
      input.activityId && SCHEMA_LIMITS.idPattern.test(input.activityId)
        ? input.activityId.slice(0, SCHEMA_LIMITS.idMaxLength)
        : generateSafeFirestoreId(input.activityType),
    childId: input.childId.slice(0, SCHEMA_LIMITS.idMaxLength),
    createdByUid: input.createdByUid.slice(0, SCHEMA_LIMITS.idMaxLength),
    activityType: input.activityType,
    title: trimmedTitle,
    date: safeDate,
    feeling: input.feeling,
    phase: input.phase ?? 'pilot',
    activeMinutes: Math.round(clampNumber(input.activeMinutes ?? 1, 0, SCHEMA_LIMITS.maxActiveMinutes)),
    therapistPrompts: Math.round(
      clampNumber(input.therapistPrompts ?? 0, 0, SCHEMA_LIMITS.maxTherapistPrompts)
    ),
    framesCaptured: Math.round(
      clampNumber(input.framesCaptured ?? 0, 0, SCHEMA_LIMITS.maxFramesCaptured)
    ),
    durationSeconds: Math.round(
      clampNumber(input.durationSeconds ?? 0, 0, SCHEMA_LIMITS.maxDurationSeconds)
    ),
    learningStatus: input.learningStatus ?? 'exploring',
    detailLabel: (input.detailLabel ?? '').trim().slice(0, SCHEMA_LIMITS.detailLabelMaxLength),
    notes: (input.notes ?? '').trim().slice(0, SCHEMA_LIMITS.notesMaxLength),
  };
}

/**
 * Converts a child's private Firestore activities into SessionMetricRecord rows
 * so TherapistDashboard charts, KPIs, and CSV export display ONLY the selected child's data.
 */
export function activitiesToSessionRecords(activities: ChildActivityRecord[]): SessionMetricRecord[] {
  return activities.map((act) => ({
    id: act.activityId,
    date: act.date,
    label: act.title,
    phase: act.phase,
    activeMinutes: Math.max(1, act.activeMinutes),
    therapistPrompts: act.therapistPrompts,
    framesCaptured: act.framesCaptured,
    clipsCompleted: act.activityType === 'film' || act.activityType === 'episode' ? 1 : 0,
    feelingTagged: act.feeling,
    learningStatus: act.learningStatus,
    notes: act.notes || act.detailLabel || `${act.activityType} activity`,
  }));
}

export function summarizeChildActivityStats(activities: ChildActivityRecord[]) {
  let episodesCount = 0;
  let songsCount = 0;
  let filmsCount = 0;
  let sessionsCount = 0;
  let totalFrames = 0;
  let totalSingingSeconds = 0;
  let totalActiveMinutes = 0;
  let totalPrompts = 0;
  const feelingCounts: Record<FeelingId, number> = {
    happy: 0,
    sad: 0,
    angry: 0,
    scared: 0,
  };

  for (const act of activities) {
    if (act.activityType === 'episode') episodesCount += 1;
    if (act.activityType === 'song') {
      songsCount += 1;
      totalSingingSeconds += act.durationSeconds;
    }
    if (act.activityType === 'film') filmsCount += 1;
    if (act.activityType === 'session') sessionsCount += 1;
    totalFrames += act.framesCaptured;
    totalActiveMinutes += act.activeMinutes;
    totalPrompts += act.therapistPrompts;
    feelingCounts[act.feeling] = (feelingCounts[act.feeling] ?? 0) + 1;
  }

  return {
    episodesCount,
    songsCount,
    filmsCount,
    sessionsCount,
    totalFrames,
    totalSingingSeconds,
    totalActiveMinutes,
    totalPrompts,
    feelingCounts,
  };
}
