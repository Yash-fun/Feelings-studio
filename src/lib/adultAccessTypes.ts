import type { FeelingId, LearningStatus, SessionPhase } from '../types/studio';

export type AdultRole = 'parent' | 'therapist';
export type ChildAvatarId = 'owl' | 'fox' | 'turtle' | 'bear' | 'star' | 'cloud';
export type ChildActivityType = 'episode' | 'song' | 'film' | 'session';
export type InviteStatus = 'pending' | 'accepted' | 'declined' | 'revoked';
export type ChildViewerRole = 'parent' | 'therapist' | 'none';

export const ADULT_ACCESS_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  idMaxLength: 128,
  displayNameMaxLength: 80,
  nicknameMaxLength: 40,
  emailPattern: /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/,
  emailMinLength: 5,
  emailMaxLength: 120,
  passwordMinLength: 8,
  passwordMaxLength: 128,
  maxChildrenPerParent: 20,
  maxTherapistsPerChild: 5,
  titleMaxLength: 120,
  datePattern: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  detailLabelMaxLength: 80,
  notesMaxLength: 1000,
  mediaRefMaxLength: 160,
  minVolumeLimit: 0.2,
  maxVolumeLimit: 1.0,
  maxActiveMinutes: 240,
  maxTherapistPrompts: 200,
  maxFramesCaptured: 500,
  maxDurationSeconds: 600,
  inactivityTimeoutMs: 15 * 60 * 1000, // 15 minutes
  inactivityWarningMs: 60 * 1000, // Warn 1 minute before logout
  adultLockHoldMs: 3000, // 3-second hold
} as const;

export const CHILD_AVATAR_OPTIONS: ReadonlyArray<{
  id: ChildAvatarId;
  label: string;
  bgHex: string;
  accentHex: string;
}> = [
  { id: 'owl', label: 'Sunny Owl', bgHex: '#FEF3C7', accentHex: '#B45309' },
  { id: 'fox', label: 'Clever Fox', bgHex: '#FFEDD5', accentHex: '#C2410C' },
  { id: 'turtle', label: 'Calm Turtle', bgHex: '#DCFCE7', accentHex: '#15803D' },
  { id: 'bear', label: 'Cozy Bear', bgHex: '#EDE9FE', accentHex: '#6D28D9' },
  { id: 'star', label: 'Bright Star', bgHex: '#DBEAFE', accentHex: '#1D4ED8' },
  { id: 'cloud', label: 'Gentle Cloud', bgHex: '#FCE7F3', accentHex: '#BE185D' },
];

export const CONSENT_POLICY_STATEMENT =
  'I am the parent or legal guardian of this child. I agree to store only a nickname, picture avatar, and studio activity summaries privately for my family and any therapist I explicitly invite. I understand I can revoke therapist access or delete all of my child’s data at any time.';

export interface AdultUserProfile {
  id: string;
  role: AdultRole;
  email: string;
  displayName: string;
  isDemo?: boolean;
  createdAtMs?: number;
}

export interface LinkedTherapistSummary {
  id: string;
  email: string;
  displayName: string;
}

export interface ChildProfile {
  childId: string;
  nickname: string;
  avatar: ChildAvatarId;
  avatarFeeling: FeelingId;
  parentId: string;
  parentName: string;
  therapistIds: string[];
  linkedTherapists: LinkedTherapistSummary[];
  consentRecorded: boolean;
  consentDate: string | null;
  allowFrontCamera: boolean;
  volumeLimit: number;
  createdAtMs: number;
}

export interface ConsentRecord {
  consentId: string;
  childId: string;
  parentId: string;
  agreed: boolean;
  statement: string;
  date: string;
  createdAtMs: number;
}

export interface TherapistInviteRecord {
  inviteId: string;
  childId: string;
  childNickname: string;
  childAvatar: ChildAvatarId;
  parentId: string;
  parentName: string;
  therapistEmail: string;
  status: InviteStatus;
  createdAt: string;
  createdAtMs: number;
}

export interface ChildEpisodeRecord {
  activityId: string;
  childId: string;
  createdByUid: string;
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
  createdAtMs: number;
}

export interface TherapistPrivateNote {
  noteId: string;
  childId: string;
  therapistId: string;
  content: string;
  date: string;
  createdAtMs: number;
}

export interface AdultMathChallenge {
  prompt: string;
  a: number;
  b: number;
  expectedAnswer: number;
  choices: number[];
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return (
    normalized.length >= ADULT_ACCESS_LIMITS.emailMinLength &&
    normalized.length <= ADULT_ACCESS_LIMITS.emailMaxLength &&
    ADULT_ACCESS_LIMITS.emailPattern.test(normalized)
  );
}

export function isValidAvatarId(raw: unknown): raw is ChildAvatarId {
  return typeof raw === 'string' && CHILD_AVATAR_OPTIONS.some((opt) => opt.id === raw);
}

export function getAvatarOption(avatar: ChildAvatarId) {
  return CHILD_AVATAR_OPTIONS.find((opt) => opt.id === avatar) ?? CHILD_AVATAR_OPTIONS[0];
}

// ============================================================================
// Server-Authoritative Permission Rules (Step 4)
// Enforced on every Express route and mirrored cleanly in unit tests.
// ============================================================================

export function resolveViewerRoleForChild(
  viewer: { id: string } | null,
  child: Pick<ChildProfile, 'parentId' | 'therapistIds'>
): ChildViewerRole {
  if (!viewer || !viewer.id) return 'none';
  if (child.parentId === viewer.id) return 'parent';
  if (Array.isArray(child.therapistIds) && child.therapistIds.includes(viewer.id)) {
    return 'therapist';
  }
  return 'none';
}

export function canReadChild(
  viewer: { id: string } | null,
  child: Pick<ChildProfile, 'parentId' | 'therapistIds'>
): boolean {
  return resolveViewerRoleForChild(viewer, child) !== 'none';
}

/**
 * Only the owning parent can edit child profile settings, record consent,
 * invite/remove therapists, or delete the child profile.
 */
export function canManageChild(
  viewer: { id: string } | null,
  child: Pick<ChildProfile, 'parentId'>
): boolean {
  if (!viewer || !viewer.id) return false;
  return child.parentId === viewer.id;
}

export function canReadEpisodes(
  viewer: { id: string } | null,
  child: Pick<ChildProfile, 'parentId' | 'therapistIds'>
): boolean {
  return canReadChild(viewer, child);
}

export function canWriteEpisode(
  viewer: { id: string } | null,
  child: Pick<ChildProfile, 'parentId' | 'therapistIds'>,
  activityType: ChildActivityType
): boolean {
  const role = resolveViewerRoleForChild(viewer, child);
  if (role === 'none') return false;
  if (role === 'parent') {
    // Parents (and Kids Space launched by parent) can save creative episodes, music, films
    return activityType !== 'session';
  }
  // Linked therapist can save creative activities (from Kids Space) and session logs
  return true;
}

export function canDeleteEpisode(
  viewer: { id: string } | null,
  child: Pick<ChildProfile, 'parentId' | 'therapistIds'>,
  episode: Pick<ChildEpisodeRecord, 'createdByUid'>
): boolean {
  if (!viewer || !viewer.id) return false;
  if (child.parentId === viewer.id) return true;
  if (child.therapistIds.includes(viewer.id) && episode.createdByUid === viewer.id) {
    return true;
  }
  return false;
}

/**
 * Therapist-only private notes: STRICTLY visible and writable only by
 * an assigned therapist for that child — NEVER visible to the parent or other therapists.
 */
export function canAccessTherapistNotes(
  viewer: { id: string; role: AdultRole } | null,
  child: Pick<ChildProfile, 'parentId' | 'therapistIds'>
): boolean {
  if (!viewer || !viewer.id) return false;
  if (viewer.role !== 'therapist') return false;
  return Array.isArray(child.therapistIds) && child.therapistIds.includes(viewer.id);
}

// ============================================================================
// Adult Lock Math Challenge Logic (Step 6)
// "Tap the number after 7 + 5" (easy for adults, hard for young kids)
// ============================================================================

const CHALLENGE_PAIRS: ReadonlyArray<[number, number]> = [
  [7, 5],
  [8, 6],
  [9, 4],
  [6, 7],
  [8, 7],
  [9, 5],
  [7, 6],
  [9, 6],
];

export function createAdultMathChallenge(seedIndex?: number): AdultMathChallenge {
  const idx =
    typeof seedIndex === 'number' && Number.isInteger(seedIndex)
      ? Math.abs(seedIndex) % CHALLENGE_PAIRS.length
      : Math.floor(Math.random() * CHALLENGE_PAIRS.length);

  const [a, b] = CHALLENGE_PAIRS[idx];
  const sum = a + b;
  // "Tap the number after 7 + 5" -> sum + 1 (e.g., 13) OR straightforward sum?
  // Let's make the prompt crystal clear and exact: "What is 7 + 5?" -> 12,
  // or "Tap the number after 7 + 5 (12 + 1)"? Wait: user specifically gave the example:
  // "(for example, tap the number after 7 + 5)"!
  // Let's make the question unambiguous for any adult:
  // "What is 7 + 5, plus 1? (the number after 7 + 5)" -> expectedAnswer = sum + 1!
  // Actually even clearer: "What number comes right after 7 + 5?" with choices including sum, sum+1, sum+2, sum-1!
  const expectedAnswer = sum + 1;
  const rawChoices = [sum - 1, sum, expectedAnswer, sum + 2];

  // Deterministic rotation based on seed so choices aren't always in the same slot
  const shift = (a + b) % rawChoices.length;
  const choices = rawChoices.map((_, i) => rawChoices[(i + shift) % rawChoices.length]);

  return {
    prompt: `Tap the number right after ${a} + ${b}`,
    a,
    b,
    expectedAnswer,
    choices,
  };
}

export function verifyAdultMathAnswer(
  challenge: Pick<AdultMathChallenge, 'expectedAnswer'>,
  selected: number
): boolean {
  return Number.isInteger(selected) && selected === challenge.expectedAnswer;
}
