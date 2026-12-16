import type { KidEpisode, KidStudioDraft, TherapistTrackerState } from '../types/pictureStudio';
import { createDefaultKidStudioDraft, SCREEN_ORDER } from './pictureStudioLogic';

const KID_EPISODES_KEY = 'feelings_studio_kid_episodes_v1';
const KID_THERAPIST_KEY = 'feelings_studio_kid_therapist_v1';
const KID_DRAFT_KEY = 'feelings_studio_kid_draft_v1';

const SEEDED_KID_EPISODES: KidEpisode[] = [
  {
    id: 'kid-seed-1',
    feeling: 'happy',
    parts: {
      body: 'body-sunny',
      eyes: 'eyes-happy',
      mouth: 'mouth-smile',
      arms: 'arms-wave',
      hat: 'hat-crown',
    },
    story: 'gets-hug',
    drawingDataUrl: null,
    createdAt: '2026-12-08',
    timestamp: 1765180800000,
    isSeeded: true,
  },
  {
    id: 'kid-seed-2',
    feeling: 'sad',
    parts: {
      body: 'body-sky',
      eyes: 'eyes-sleepy',
      mouth: 'mouth-frown',
      arms: 'arms-down',
      hat: 'hat-cap',
    },
    story: 'lost-toy',
    drawingDataUrl: null,
    createdAt: '2026-12-10',
    timestamp: 1765353600000,
    isSeeded: true,
  },
  {
    id: 'kid-seed-3',
    feeling: 'scared',
    parts: {
      body: 'body-mint',
      eyes: 'eyes-wide',
      mouth: 'mouth-ooh',
      arms: 'arms-hug',
      hat: 'hat-leaf',
    },
    story: 'loud-noise',
    drawingDataUrl: null,
    createdAt: '2026-12-12',
    timestamp: 1765526400000,
    isSeeded: true,
  },
];

const DEFAULT_THERAPIST_STATE: TherapistTrackerState = {
  soundEnabled: true,
  totalPrompts: 4,
  activeSeconds: 840,
  parentConsentForCamera: false,
  sessionLog: [
    {
      id: 'klog-1',
      date: '2026-12-08',
      feeling: 'happy',
      story: 'gets-hug',
      prompts: 2,
      activeMinutes: 6,
    },
    {
      id: 'klog-2',
      date: '2026-12-10',
      feeling: 'sad',
      story: 'lost-toy',
      prompts: 1,
      activeMinutes: 4,
    },
    {
      id: 'klog-3',
      date: '2026-12-12',
      feeling: 'scared',
      story: 'loud-noise',
      prompts: 1,
      activeMinutes: 4,
    },
  ],
};

export function loadKidEpisodes(): KidEpisode[] {
  try {
    const raw = localStorage.getItem(KID_EPISODES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as KidEpisode[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return [...SEEDED_KID_EPISODES];
}

export function saveKidEpisodes(episodes: KidEpisode[]): void {
  try {
    localStorage.setItem(KID_EPISODES_KEY, JSON.stringify(episodes));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadTherapistTracker(): TherapistTrackerState {
  try {
    const raw = localStorage.getItem(KID_THERAPIST_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as TherapistTrackerState;
      if (parsed && typeof parsed.totalPrompts === 'number') return parsed;
    }
  } catch {
    // Ignore read errors
  }
  return { ...DEFAULT_THERAPIST_STATE };
}

export function saveTherapistTracker(state: TherapistTrackerState): void {
  try {
    localStorage.setItem(KID_THERAPIST_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function loadKidDraft(): KidStudioDraft {
  const fallback = createDefaultKidStudioDraft();
  try {
    const raw = localStorage.getItem(KID_DRAFT_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<KidStudioDraft>;
    if (!parsed || typeof parsed !== 'object') return fallback;
    const screen =
      parsed.screen && SCREEN_ORDER.includes(parsed.screen) ? parsed.screen : fallback.screen;
    return {
      screen,
      feeling: parsed.feeling ?? fallback.feeling,
      hasPickedFeeling: Boolean(parsed.hasPickedFeeling),
      parts: parsed.parts ? { ...fallback.parts, ...parsed.parts } : fallback.parts,
      activeCategory: parsed.activeCategory ?? fallback.activeCategory,
      drawingDataUrl:
        typeof parsed.drawingDataUrl === 'string' ? parsed.drawingDataUrl : null,
      story: parsed.story ?? fallback.story,
    };
  } catch {
    return fallback;
  }
}

export function saveKidDraft(draft: KidStudioDraft): void {
  try {
    localStorage.setItem(KID_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearKidDraft(): void {
  try {
    localStorage.removeItem(KID_DRAFT_KEY);
  } catch {
    // Ignore storage errors
  }
}
