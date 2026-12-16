import type { KidFeelingId } from '../types/pictureStudio';

export type PlayLearnGameId = 'teddy-feelings' | 'faces-match' | 'bubble-breathing';
export type DifficultySteps = 2 | 3 | 4;

export interface PlayLearnGameModule {
  id: PlayLearnGameId;
  title: string;
  kidLabel: string;
  subtitle: string;
  accentHex: string;
  softBg: string;
  borderHex: string;
  start: () => void;
  stop: () => void;
  onSuccess: () => void;
}

export interface TeddyScenario {
  id: string;
  title: string;
  prompt: string;
  spokenLine: string;
  correctFeeling: KidFeelingId;
  celebrationLine: string;
  illustrationId: 'balloon' | 'hug' | 'thunder' | 'rain';
}

export interface MatchFaceCard {
  cardId: string;
  feeling: KidFeelingId;
  label: string;
  flipped: boolean;
  matched: boolean;
}

export interface PlayLearnLogEntry {
  gameId: PlayLearnGameId;
  plays: number;
  elapsedSeconds: number;
  taps: number;
  prompts: number;
}

export interface PlayLearnProgress {
  starsInJar: number;
  jarCapacity: number;
  difficulty: DifficultySteps;
  logs: Record<PlayLearnGameId, PlayLearnLogEntry>;
}

const STORAGE_KEY = 'feelings-studio:play-learn-progress:v1';

export const PLAY_LEARN_GAMES: Array<Omit<PlayLearnGameModule, 'start' | 'stop' | 'onSuccess'>> = [
  {
    id: 'teddy-feelings',
    title: 'How Does Teddy Feel?',
    kidLabel: 'Teddy Story',
    subtitle: 'Look at Teddy’s picture and tap the feeling face that fits.',
    accentHex: '#D97706',
    softBg: '#FFFBEB',
    borderHex: '#FDE68A',
  },
  {
    id: 'faces-match',
    title: 'Feeling Faces Match',
    kidLabel: 'Match Faces',
    subtitle: 'Flip big feeling cards to find each gentle pair.',
    accentHex: '#1D4ED8',
    softBg: '#EFF6FF',
    borderHex: '#BFDBFE',
  },
  {
    id: 'bubble-breathing',
    title: 'Calm Corner: Bubble Breathing',
    kidLabel: 'Calm Bubble',
    subtitle: 'Breathe slowly with the bubble, then tap to pop with sparkles.',
    accentHex: '#059669',
    softBg: '#ECFDF5',
    borderHex: '#A7F3D0',
  },
];

export const ALL_FEELINGS: Array<{ id: KidFeelingId; label: string }> = [
  { id: 'happy', label: 'Happy' },
  { id: 'sad', label: 'Sad' },
  { id: 'angry', label: 'Angry' },
  { id: 'scared', label: 'Scared' },
];

export const TEDDY_SCENARIOS: TeddyScenario[] = [
  {
    id: 'lost-balloon',
    title: 'Teddy’s balloon floated away',
    prompt: 'Teddy watches his red balloon float into the clouds. How does Teddy feel?',
    spokenLine: 'Teddy’s balloon floated away. How does Teddy feel?',
    correctFeeling: 'sad',
    celebrationLine: 'Yes! Teddy feels sad when his balloon floats away. A kind hug helps!',
    illustrationId: 'balloon',
  },
  {
    id: 'warm-hug',
    title: 'Teddy gets a big hug',
    prompt: 'Teddy’s best friend gives him a warm hug and shares strawberries.',
    spokenLine: 'Teddy gets a warm hug! How does Teddy feel?',
    correctFeeling: 'happy',
    celebrationLine: 'Yes! Teddy feels happy inside when a friend shares a warm hug!',
    illustrationId: 'hug',
  },
  {
    id: 'loud-thunder',
    title: 'Boom! Loud thunder outside',
    prompt: 'A sudden thunder clap echoes outside Teddy’s cosy window.',
    spokenLine: 'Boom! Loud thunder outside. How does Teddy feel?',
    correctFeeling: 'scared',
    celebrationLine: 'Yes! Loud thunder can make Teddy feel scared. Slow bubble breaths help!',
    illustrationId: 'thunder',
  },
  {
    id: 'muddy-puddle',
    title: 'Tower fell into the mud',
    prompt: 'Teddy stacked blocks high, and then they tumbled into a muddy puddle!',
    spokenLine: 'Oh no! Teddy’s block tower tumbled down. How does Teddy feel?',
    correctFeeling: 'angry',
    celebrationLine: 'Yes! Teddy feels angry and frustrated when his tower falls. Let’s breathe together!',
    illustrationId: 'rain',
  },
];

export function createGameModule(
  gameId: PlayLearnGameId,
  handlers: {
    onStart?: (id: PlayLearnGameId) => void;
    onStop?: (id: PlayLearnGameId) => void;
    onSuccess?: (id: PlayLearnGameId) => void;
  }
): PlayLearnGameModule {
  const base = PLAY_LEARN_GAMES.find((g) => g.id === gameId) ?? PLAY_LEARN_GAMES[0];
  return {
    ...base,
    start: () => handlers.onStart?.(base.id),
    stop: () => handlers.onStop?.(base.id),
    onSuccess: () => handlers.onSuccess?.(base.id),
  };
}

export function getTeddyCandidateFeelings(
  scenario: TeddyScenario,
  difficulty: DifficultySteps
): Array<{ id: KidFeelingId; label: string }> {
  const correctItem = ALL_FEELINGS.find((f) => f.id === scenario.correctFeeling) ?? ALL_FEELINGS[0];
  const others = ALL_FEELINGS.filter((f) => f.id !== scenario.correctFeeling);
  const subset = [correctItem, ...others.slice(0, difficulty - 1)];

  // Keep consistent visual order based on ALL_FEELINGS order so cards never jump unpredictably
  return ALL_FEELINGS.filter((f) => subset.some((s) => s.id === f.id));
}

export function evaluateTeddyChoice(
  scenario: TeddyScenario,
  pickedFeeling: KidFeelingId
): { matched: boolean; message: string; gentleRetry: boolean } {
  if (pickedFeeling === scenario.correctFeeling) {
    return {
      matched: true,
      message: scenario.celebrationLine,
      gentleRetry: false,
    };
  }
  return {
    matched: false,
    message: 'Hmm, try another face!',
    gentleRetry: true,
  };
}

export function createMatchDeck(pairCount: DifficultySteps, seed = Date.now()): MatchFaceCard[] {
  const selected = ALL_FEELINGS.slice(0, pairCount);
  const raw: MatchFaceCard[] = [];

  for (const feeling of selected) {
    raw.push(
      {
        cardId: `${feeling.id}-a`,
        feeling: feeling.id,
        label: feeling.label,
        flipped: false,
        matched: false,
      },
      {
        cardId: `${feeling.id}-b`,
        feeling: feeling.id,
        label: feeling.label,
        flipped: false,
        matched: false,
      }
    );
  }

  // Deterministic Fisher-Yates shuffle when seed is provided
  let state = Math.abs(Math.floor(seed)) || 1337;
  const nextRand = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };

  for (let i = raw.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [raw[i], raw[j]] = [raw[j], raw[i]];
  }

  return raw;
}

export function checkMatchPair(first: MatchFaceCard, second: MatchFaceCard): boolean {
  if (first.cardId === second.cardId) return false;
  return first.feeling === second.feeling;
}

export function createDefaultPlayLearnProgress(): PlayLearnProgress {
  return {
    starsInJar: 0,
    jarCapacity: 12,
    difficulty: 2,
    logs: {
      'teddy-feelings': { gameId: 'teddy-feelings', plays: 0, elapsedSeconds: 0, taps: 0, prompts: 0 },
      'faces-match': { gameId: 'faces-match', plays: 0, elapsedSeconds: 0, taps: 0, prompts: 0 },
      'bubble-breathing': { gameId: 'bubble-breathing', plays: 0, elapsedSeconds: 0, taps: 0, prompts: 0 },
    },
  };
}

export function recordPlayLearnTap(
  progress: PlayLearnProgress,
  gameId: PlayLearnGameId
): PlayLearnProgress {
  const prev = progress.logs[gameId];
  return {
    ...progress,
    logs: {
      ...progress.logs,
      [gameId]: { ...prev, taps: prev.taps + 1 },
    },
  };
}

export function recordPlayLearnPrompt(
  progress: PlayLearnProgress,
  gameId: PlayLearnGameId
): PlayLearnProgress {
  const prev = progress.logs[gameId];
  return {
    ...progress,
    logs: {
      ...progress.logs,
      [gameId]: { ...prev, prompts: prev.prompts + 1 },
    },
  };
}

export function recordPlayLearnTime(
  progress: PlayLearnProgress,
  gameId: PlayLearnGameId,
  secondsDelta = 1
): PlayLearnProgress {
  if (secondsDelta <= 0) return progress;
  const prev = progress.logs[gameId];
  return {
    ...progress,
    logs: {
      ...progress.logs,
      [gameId]: { ...prev, elapsedSeconds: prev.elapsedSeconds + secondsDelta },
    },
  };
}

/**
 * Rewards only ever go up: starsInJar is strictly monotonic and never decreases.
 */
export function recordPlayLearnSuccess(
  progress: PlayLearnProgress,
  gameId: PlayLearnGameId,
  elapsedDelta = 0
): PlayLearnProgress {
  const prev = progress.logs[gameId];
  return {
    ...progress,
    starsInJar: progress.starsInJar + 1,
    logs: {
      ...progress.logs,
      [gameId]: {
        ...prev,
        plays: prev.plays + 1,
        elapsedSeconds: prev.elapsedSeconds + Math.max(0, elapsedDelta),
      },
    },
  };
}

export function getJarFillRatio(starsInJar: number, jarCapacity: number): number {
  if (jarCapacity <= 0) return 0;
  const remainder = starsInJar % jarCapacity;
  if (starsInJar > 0 && remainder === 0) return 1;
  return Math.min(1, remainder / jarCapacity);
}

export function loadPlayLearnProgress(): PlayLearnProgress {
  const fallback = createDefaultPlayLearnProgress();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayLearnProgress>;
    const diff: DifficultySteps =
      parsed.difficulty === 3 || parsed.difficulty === 4 ? parsed.difficulty : 2;
    return {
      starsInJar: typeof parsed.starsInJar === 'number' && parsed.starsInJar >= 0 ? parsed.starsInJar : 0,
      jarCapacity: 12,
      difficulty: diff,
      logs: {
        'teddy-feelings': {
          ...fallback.logs['teddy-feelings'],
          ...(parsed.logs?.['teddy-feelings'] ?? {}),
        },
        'faces-match': {
          ...fallback.logs['faces-match'],
          ...(parsed.logs?.['faces-match'] ?? {}),
        },
        'bubble-breathing': {
          ...fallback.logs['bubble-breathing'],
          ...(parsed.logs?.['bubble-breathing'] ?? {}),
        },
      },
    };
  } catch {
    return fallback;
  }
}

export function savePlayLearnProgress(progress: PlayLearnProgress): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore quota errors
  }
}
