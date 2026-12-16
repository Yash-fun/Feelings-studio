import type {
  BackdropOption,
  ChildRoleId,
  EpisodeMetadata,
  EpisodeTemplateId,
  FeelingId,
  FeelingOption,
  LearningStatus,
  RoleOption,
  SessionMetricRecord,
  StoryCard,
  TemplateOption,
} from '../types/studio';

export const FEELINGS: FeelingOption[] = [
  {
    id: 'happy',
    label: 'Happy',
    shortPrompt: 'Warm, bright, and bouncy',
    colorHex: '#D97706',
    softBg: '#FEF3C7',
    borderHex: '#F59E0B',
    backdropHex: '#FEF08A',
    backdropName: 'Sunlight Yellow Paper',
  },
  {
    id: 'sad',
    label: 'Sad',
    shortPrompt: 'Quiet, slow, and heavy',
    colorHex: '#2563EB',
    softBg: '#DBEAFE',
    borderHex: '#60A5FA',
    backdropHex: '#BFDBFE',
    backdropName: 'Sky Blue Paper',
  },
  {
    id: 'angry',
    label: 'Angry',
    shortPrompt: 'Big, stompy, and hot',
    colorHex: '#E11D48',
    softBg: '#FFE4E6',
    borderHex: '#FB7185',
    backdropHex: '#FECDD3',
    backdropName: 'Coral Red Paper',
  },
  {
    id: 'scared',
    label: 'Scared',
    shortPrompt: 'Small, shaky, and careful',
    colorHex: '#7C3AED',
    softBg: '#EDE9FE',
    borderHex: '#A78BFA',
    backdropHex: '#DDD6FE',
    backdropName: 'Twilight Violet Paper',
  },
];

export const ROLES: RoleOption[] = [
  {
    id: 'builder',
    label: 'Builder',
    summary: 'Shapes the clay creature and stacks big Lego pieces.',
    actionHint: 'Move the character a tiny step between photos.',
  },
  {
    id: 'camera',
    label: 'Camera Person',
    summary: 'Lines up the shot using the onion-skin guide and presses Capture.',
    actionHint: 'Press the big blue button once hands are clear.',
  },
  {
    id: 'voice',
    label: 'Voice Actor',
    summary: 'Records the character voice and chooses mood music.',
    actionHint: 'Speak like your character during Watch mode.',
  },
  {
    id: 'director',
    label: 'Director',
    summary: 'Picks the feeling card, story prompt, and calls "Action!"',
    actionHint: 'Guide the story from start to finish.',
  },
];

export const TEMPLATES: TemplateOption[] = [
  {
    id: 'meet-character',
    title: 'Meet my character',
    episodePrompt: 'Introduce your clay or Lego friend and show how they move.',
    targetFrames: 16,
  },
  {
    id: 'bad-day',
    title: 'A bad day',
    episodePrompt: 'Something tricky happens—show how your character reacts.',
    targetFrames: 20,
  },
  {
    id: 'happy-day',
    title: 'A happy day',
    episodePrompt: 'Film a small joyful moment, jump, or dance step by step.',
    targetFrames: 18,
  },
  {
    id: 'helped-friend',
    title: 'How I helped a friend',
    episodePrompt: 'Two characters meet and share a block or a warm hug.',
    targetFrames: 24,
  },
];

export const STORY_CARDS: StoryCard[] = [
  {
    id: 'lost-toy',
    title: 'Loses a favourite toy',
    prompt: 'Your character cannot find their favourite Lego brick. What do they do?',
    suggestedFeeling: 'sad',
  },
  {
    id: 'gets-hug',
    title: 'Gets a warm hug',
    prompt: 'A clay friend walks over and gives a gentle hug after a bumpy moment.',
    suggestedFeeling: 'happy',
  },
  {
    id: 'loud-noise',
    title: 'Hears a loud noise',
    prompt: 'A sudden block tumbles down! Show how your character hides and peeks out.',
    suggestedFeeling: 'scared',
  },
  {
    id: 'tower-falls',
    title: 'Tower tumbles down',
    prompt: 'The tall Duplo tower tips over right at the top. Stomp, breathe, and rebuild.',
    suggestedFeeling: 'angry',
  },
  {
    id: 'shares-bridge',
    title: 'Builds a bridge together',
    prompt: 'Two characters stack bright blocks to cross the blue paper river.',
    suggestedFeeling: 'happy',
  },
];

export const BACKDROPS: BackdropOption[] = [
  {
    id: 'cobalt',
    label: 'Studio Cobalt',
    paperHex: '#2563EB',
    floorHex: '#1D4ED8',
    accentHex: '#93C5FD',
  },
  {
    id: 'sunlight',
    label: 'Sunlight Yellow',
    paperHex: '#FDE047',
    floorHex: '#FACC15',
    accentHex: '#FEF08A',
  },
  {
    id: 'sky',
    label: 'Sky Paper',
    paperHex: '#93C5FD',
    floorHex: '#60A5FA',
    accentHex: '#DBEAFE',
  },
  {
    id: 'coral',
    label: 'Coral Rose',
    paperHex: '#FDA4AF',
    floorHex: '#FB7185',
    accentHex: '#FFE4E6',
  },
  {
    id: 'lavender',
    label: 'Soft Violet',
    paperHex: '#C4B5FD',
    floorHex: '#A78BFA',
    accentHex: '#EDE9FE',
  },
];

export function getFeelingMeta(id: FeelingId): FeelingOption {
  return FEELINGS.find((f) => f.id === id) ?? FEELINGS[0];
}

export function getRoleMeta(id: ChildRoleId): RoleOption {
  return ROLES.find((r) => r.id === id) ?? ROLES[0];
}

export function getTemplateMeta(id: EpisodeTemplateId): TemplateOption {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
}

export function getBackdropMeta(id: string): BackdropOption {
  return BACKDROPS.find((b) => b.id === id) ?? BACKDROPS[0];
}

export function calculateClipDurationSeconds(frameCount: number, fps: number): number {
  if (frameCount <= 0 || fps <= 0) return 0;
  return Number((frameCount / fps).toFixed(1));
}

export function duplicateFrameAtIndex<T>(frames: T[], index: number): T[] {
  if (index < 0 || index >= frames.length) return [...frames];
  const next = [...frames];
  next.splice(index + 1, 0, frames[index]);
  return next;
}

export function removeFrameAtIndex<T>(frames: T[], index: number): T[] {
  if (index < 0 || index >= frames.length) return [...frames];
  return frames.filter((_, idx) => idx !== index);
}

export interface EpisodeValidationInput {
  title: string;
  characterName: string;
  frameCount: number;
  guardianConsent: boolean;
  guardianInitials: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateEpisodeSave(input: EpisodeValidationInput): ValidationResult {
  const errors: string[] = [];
  if (!input.title.trim()) {
    errors.push('Add a short episode title before saving.');
  }
  if (!input.characterName.trim()) {
    errors.push('Name your Lego or clay character.');
  }
  if (input.frameCount < 2) {
    errors.push('Capture at least 2 frames to create a stop-motion clip.');
  }
  if (!input.guardianConsent) {
    errors.push('Parent or guardian consent is required before saving on this device.');
  }
  if (input.guardianConsent && !input.guardianInitials.trim()) {
    errors.push('Enter guardian or therapist initials to record consent.');
  }
  return { valid: errors.length === 0, errors };
}

export interface ManualSessionInput {
  label: string;
  date: string;
  activeMinutes: number;
  therapistPrompts: number;
  framesCaptured: number;
}

export function validateManualSession(input: ManualSessionInput): ValidationResult {
  const errors: string[] = [];
  if (!input.label.trim()) {
    errors.push('Enter a session label (for example, "Session 5 — Clay Bridge").');
  }
  if (!input.date.trim()) {
    errors.push('Choose a session date.');
  }
  if (!Number.isFinite(input.activeMinutes) || input.activeMinutes <= 0 || input.activeMinutes > 120) {
    errors.push('Active minutes must be between 1 and 120.');
  }
  if (!Number.isFinite(input.therapistPrompts) || input.therapistPrompts < 0) {
    errors.push('Therapist prompts cannot be negative.');
  }
  if (!Number.isFinite(input.framesCaptured) || input.framesCaptured < 0) {
    errors.push('Frames captured cannot be negative.');
  }
  return { valid: errors.length === 0, errors };
}

export interface TherapistAnalyticsSummary {
  totalSessions: number;
  pilotSessions: number;
  baselineSessions: number;
  avgActiveMinutesPilot: number;
  avgActiveMinutesBaseline: number;
  timeOnTaskGainPercent: number;
  avgPromptsPilot: number;
  avgPromptsBaseline: number;
  promptReductionPercent: number;
  totalFramesCaptured: number;
  totalClipsCompleted: number;
  independentNamingRate: number;
  engagedButStillLearningCount: number;
  emotionCounts: Record<FeelingId, number>;
}

export function computeTherapistAnalytics(sessions: SessionMetricRecord[]): TherapistAnalyticsSummary {
  const baseline = sessions.filter((s) => s.phase === 'baseline');
  const pilot = sessions.filter((s) => s.phase === 'pilot');

  const avg = (list: SessionMetricRecord[], pick: (s: SessionMetricRecord) => number): number => {
    if (list.length === 0) return 0;
    const sum = list.reduce((acc, item) => acc + pick(item), 0);
    return Number((sum / list.length).toFixed(1));
  };

  const avgActiveMinutesBaseline = avg(baseline, (s) => s.activeMinutes);
  const avgActiveMinutesPilot = avg(pilot, (s) => s.activeMinutes);

  const timeOnTaskGainPercent =
    avgActiveMinutesBaseline > 0
      ? Math.round(((avgActiveMinutesPilot - avgActiveMinutesBaseline) / avgActiveMinutesBaseline) * 100)
      : 0;

  const avgPromptsBaseline = avg(baseline, (s) => s.therapistPrompts);
  const avgPromptsPilot = avg(pilot, (s) => s.therapistPrompts);

  const promptReductionPercent =
    avgPromptsBaseline > 0
      ? Math.round(((avgPromptsBaseline - avgPromptsPilot) / avgPromptsBaseline) * 100)
      : 0;

  const totalFramesCaptured = sessions.reduce((acc, s) => acc + s.framesCaptured, 0);
  const totalClipsCompleted = sessions.reduce((acc, s) => acc + s.clipsCompleted, 0);

  const independentCount = pilot.filter((s) => s.learningStatus === 'independent').length;
  const independentNamingRate =
    pilot.length > 0 ? Math.round((independentCount / pilot.length) * 100) : 0;

  const engagedButStillLearningCount = pilot.filter(
    (s) => s.activeMinutes >= 12 && s.learningStatus !== 'independent'
  ).length;

  const emotionCounts: Record<FeelingId, number> = {
    happy: 0,
    sad: 0,
    angry: 0,
    scared: 0,
  };

  for (const s of sessions) {
    if (s.feelingTagged in emotionCounts) {
      emotionCounts[s.feelingTagged] += 1;
    }
  }

  return {
    totalSessions: sessions.length,
    pilotSessions: pilot.length,
    baselineSessions: baseline.length,
    avgActiveMinutesPilot,
    avgActiveMinutesBaseline,
    timeOnTaskGainPercent,
    avgPromptsPilot,
    avgPromptsBaseline,
    promptReductionPercent,
    totalFramesCaptured,
    totalClipsCompleted,
    independentNamingRate,
    engagedButStillLearningCount,
    emotionCounts,
  };
}

export function filterEpisodes(
  episodes: EpisodeMetadata[],
  feelingFilter: FeelingId | 'all',
  templateFilter: EpisodeTemplateId | 'all'
): EpisodeMetadata[] {
  return episodes.filter((ep) => {
    const matchesFeeling = feelingFilter === 'all' || ep.feeling === feelingFilter;
    const matchesTemplate = templateFilter === 'all' || ep.template === templateFilter;
    return matchesFeeling && matchesTemplate;
  });
}

export function formatLearningStatusLabel(status: LearningStatus): string {
  switch (status) {
    case 'independent':
      return 'Named independently';
    case 'with-prompt':
      return 'Named with prompt';
    case 'exploring':
      return 'Still exploring';
  }
}

const CSV_FORMULA_PREFIX_REGEX = /^[\t\r]*[=+\-@]/;

export function sanitizeCsvCell(val: string | number): string {
  const raw = String(val);
  const safe = typeof val === 'string' && CSV_FORMULA_PREFIX_REGEX.test(raw) ? `'${raw}` : raw;
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n') || safe.includes('\r')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function formatSessionsToCsv(sessions: SessionMetricRecord[]): string {
  const header = [
    'Date',
    'Session',
    'Phase',
    'Active Minutes',
    'Therapist Prompts',
    'Frames Captured',
    'Clips Completed',
    'Feeling Tagged',
    'Feeling Recognition',
    'Notes',
  ];

  const rows = sessions.map((s) =>
    [
      s.date,
      s.label,
      s.phase,
      s.activeMinutes,
      s.therapistPrompts,
      s.framesCaptured,
      s.clipsCompleted,
      s.feelingTagged,
      formatLearningStatusLabel(s.learningStatus),
      s.notes,
    ]
      .map(sanitizeCsvCell)
      .join(',')
  );

  return [header.map(sanitizeCsvCell).join(','), ...rows].join('\n');
}

/**
 * Generates a deterministic 21x21 QR-style visual matrix (with valid 7x7 finder patterns
 * in three corners + timing patterns + deterministic payload bits from the share string)
 * so parent take-home cards render crisp, scannable-style local QR blocks without external APIs.
 */
export function generateDeterministicQrMatrix(payload: string, size = 21): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (rowStart: number, colStart: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = rowStart + r;
        const cc = colStart + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        reserved[rr][cc] = true;
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          grid[rr][cc] = false;
        } else if (
          r === 0 ||
          r === 6 ||
          c === 0 ||
          c === 6 ||
          (r >= 2 && r <= 4 && c >= 2 && c <= 4)
        ) {
          grid[rr][cc] = true;
        } else {
          grid[rr][cc] = false;
        }
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    grid[6][i] = i % 2 === 0;
    reserved[i][6] = true;
    grid[i][6] = i % 2 === 0;
  }

  // Deterministic hash stream from payload
  let seed = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    seed ^= payload.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (reserved[r][c]) continue;
      seed ^= (r * 31 + c * 17) & 0xff;
      seed = Math.imul(seed, 16777619) >>> 0;
      grid[r][c] = (seed & 3) === 0 || (seed & 7) === 3;
    }
  }

  return grid;
}
