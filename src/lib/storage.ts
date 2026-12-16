import type { EpisodeMediaPayload, EpisodeMetadata, SessionMetricRecord } from '../types/studio';
import { generateSeedEpisodeFrames } from './stageRenderer';

const EPISODES_STORAGE_KEY = 'feelings_studio_episodes_v1';
const SESSIONS_STORAGE_KEY = 'feelings_studio_sessions_v1';
const DB_NAME = 'feelings_studio_idb';
const DB_VERSION = 1;
const STORE_MEDIA = 'episode_media';

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        db.createObjectStore(STORE_MEDIA, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveEpisodeMediaToIdb(payload: EpisodeMediaPayload): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      tx.objectStore(STORE_MEDIA).put(payload);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'));
    });
    db.close();
  } catch {
    // Fallback gracefully if private browsing restricts IndexedDB
  }
}

export async function loadEpisodeMediaFromIdb(id: string): Promise<EpisodeMediaPayload | null> {
  try {
    const db = await openMediaDb();
    const record = await new Promise<EpisodeMediaPayload | null>((resolve, reject) => {
      const tx = db.transaction(STORE_MEDIA, 'readonly');
      const req = tx.objectStore(STORE_MEDIA).get(id);
      req.onsuccess = () => resolve((req.result as EpisodeMediaPayload | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'));
    });
    db.close();
    return record;
  } catch {
    return null;
  }
}

export async function deleteEpisodeMediaFromIdb(id: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      tx.objectStore(STORE_MEDIA).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB delete failed'));
    });
    db.close();
  } catch {
    // Ignore when unavailable
  }
}

const SEED_SPECS: Array<{
  meta: Omit<EpisodeMetadata, 'thumbnailDataUrl'>;
  variant: 'jump' | 'hug' | 'hide' | 'rebuild';
}> = [
  {
    variant: 'jump',
    meta: {
      id: 'seed-ep-01',
      seriesTitle: 'Our Feelings, Season 1',
      episodeNumber: 1,
      title: 'Sunny Hop Across the Bricks',
      characterName: 'Pip the Yellow Cat',
      feeling: 'happy',
      role: 'builder',
      template: 'happy-day',
      storyPrompt: 'Builds a bridge together',
      backdropId: 'sunlight',
      fps: 7,
      frameCount: 16,
      moodSound: 'marimba',
      hasVoiceOver: false,
      reflectionNote: 'Pip felt bouncy and proud after hopping across every colourful block.',
      learningStatus: 'independent',
      activeMinutes: 21,
      therapistPrompts: 4,
      guardianConsent: true,
      guardianInitials: 'S.M.',
      createdAt: '2026-11-22',
      isSeeded: true,
    },
  },
  {
    variant: 'hug',
    meta: {
      id: 'seed-ep-02',
      seriesTitle: 'Our Feelings, Season 1',
      episodeNumber: 2,
      title: 'Finding the Missing Green Pebble',
      characterName: 'Bluey Bear',
      feeling: 'sad',
      role: 'voice',
      template: 'helped-friend',
      storyPrompt: 'Loses a favourite toy',
      backdropId: 'sky',
      fps: 6,
      frameCount: 14,
      moodSound: 'rainy-piano',
      hasVoiceOver: false,
      reflectionNote: 'Bluey felt quiet when the clay pebble rolled away, then smiled when a friend brought it back.',
      learningStatus: 'with-prompt',
      activeMinutes: 18,
      therapistPrompts: 5,
      guardianConsent: true,
      guardianInitials: 'R.K.',
      createdAt: '2026-11-29',
      isSeeded: true,
    },
  },
  {
    variant: 'rebuild',
    meta: {
      id: 'seed-ep-03',
      seriesTitle: 'Our Feelings, Season 1',
      episodeNumber: 3,
      title: 'When the Tall Tower Tipped',
      characterName: 'Rocco Red',
      feeling: 'angry',
      role: 'director',
      template: 'bad-day',
      storyPrompt: 'Tower tumbles down',
      backdropId: 'coral',
      fps: 8,
      frameCount: 18,
      moodSound: 'drum-stomp',
      hasVoiceOver: false,
      reflectionNote: 'Rocco stomped twice when the bricks fell, took a breath, and stacked two blocks back up.',
      learningStatus: 'independent',
      activeMinutes: 24,
      therapistPrompts: 3,
      guardianConsent: true,
      guardianInitials: 'D.L.',
      createdAt: '2026-12-04',
      isSeeded: true,
    },
  },
  {
    variant: 'hide',
    meta: {
      id: 'seed-ep-04',
      seriesTitle: 'Our Feelings, Season 1',
      episodeNumber: 4,
      title: 'Peeking Out After a Big Bang',
      characterName: 'Luma the Clay Sprout',
      feeling: 'scared',
      role: 'camera',
      template: 'meet-character',
      storyPrompt: 'Hears a loud noise',
      backdropId: 'lavender',
      fps: 7,
      frameCount: 15,
      moodSound: 'quiet-tiptoe',
      hasVoiceOver: false,
      reflectionNote: 'Luma hid behind the red Duplo wall when the block clattered, then peeked out slowly.',
      learningStatus: 'independent',
      activeMinutes: 23,
      therapistPrompts: 2,
      guardianConsent: true,
      guardianInitials: 'S.M.',
      createdAt: '2026-12-10',
      isSeeded: true,
    },
  },
];

const SEED_SESSIONS: SessionMetricRecord[] = [
  {
    id: 'sess-base-1',
    date: '2026-11-08',
    label: 'Baseline 1 — Free Drawing',
    phase: 'baseline',
    activeMinutes: 9,
    therapistPrompts: 11,
    framesCaptured: 0,
    clipsCompleted: 0,
    feelingTagged: 'sad',
    learningStatus: 'exploring',
    notes: 'Before structured stop-motion. Lost focus after 9 minutes; needed frequent verbal redirects.',
  },
  {
    id: 'sess-base-2',
    date: '2026-11-15',
    label: 'Baseline 2 — Open Clay Table',
    phase: 'baseline',
    activeMinutes: 11,
    therapistPrompts: 9,
    framesCaptured: 0,
    clipsCompleted: 0,
    feelingTagged: 'angry',
    learningStatus: 'with-prompt',
    notes: 'Total blank-slate freedom felt overwhelming without a story card.',
  },
  {
    id: 'sess-pilot-1',
    date: '2026-11-22',
    label: 'Episode 1 — Sunny Hop Across the Bricks',
    phase: 'pilot',
    episodeId: 'seed-ep-01',
    activeMinutes: 21,
    therapistPrompts: 4,
    framesCaptured: 16,
    clipsCompleted: 1,
    feelingTagged: 'happy',
    learningStatus: 'independent',
    notes: 'Chose Builder role. Onion-skin outline kept hands steady between frames.',
  },
  {
    id: 'sess-pilot-2',
    date: '2026-11-29',
    label: 'Episode 2 — Finding the Missing Green Pebble',
    phase: 'pilot',
    episodeId: 'seed-ep-02',
    activeMinutes: 18,
    therapistPrompts: 5,
    framesCaptured: 14,
    clipsCompleted: 1,
    feelingTagged: 'sad',
    learningStatus: 'with-prompt',
    notes: 'High engagement building; needed one visual prompt to name "sad" during Talk step.',
  },
  {
    id: 'sess-pilot-3',
    date: '2026-12-04',
    label: 'Episode 3 — When the Tall Tower Tipped',
    phase: 'pilot',
    episodeId: 'seed-ep-03',
    activeMinutes: 24,
    therapistPrompts: 3,
    framesCaptured: 18,
    clipsCompleted: 1,
    feelingTagged: 'angry',
    learningStatus: 'independent',
    notes: 'Directed the sequence and named "angry" immediately on playback.',
  },
  {
    id: 'sess-pilot-4',
    date: '2026-12-10',
    label: 'Episode 4 — Peeking Out After a Big Bang',
    phase: 'pilot',
    episodeId: 'seed-ep-04',
    activeMinutes: 23,
    therapistPrompts: 2,
    framesCaptured: 15,
    clipsCompleted: 1,
    feelingTagged: 'scared',
    learningStatus: 'independent',
    notes: 'Loved pressing the big blue capture button as Camera Person.',
  },
];

export function loadInitialStudioState(): {
  episodes: EpisodeMetadata[];
  sessions: SessionMetricRecord[];
} {
  let storedEpisodes: EpisodeMetadata[] | null = null;
  let storedSessions: SessionMetricRecord[] | null = null;

  try {
    const rawEps = localStorage.getItem(EPISODES_STORAGE_KEY);
    if (rawEps) storedEpisodes = JSON.parse(rawEps) as EpisodeMetadata[];
    const rawSess = localStorage.getItem(SESSIONS_STORAGE_KEY);
    if (rawSess) storedSessions = JSON.parse(rawSess) as SessionMetricRecord[];
  } catch {
    storedEpisodes = null;
    storedSessions = null;
  }

  if (!storedEpisodes || storedEpisodes.length === 0) {
    const seededEpisodes: EpisodeMetadata[] = SEED_SPECS.map((spec) => {
      const thumbFrames = generateSeedEpisodeFrames(
        spec.meta.backdropId,
        spec.meta.feeling,
        spec.variant,
        2
      );
      return {
        ...spec.meta,
        thumbnailDataUrl: thumbFrames[1] ?? thumbFrames[0] ?? '',
      };
    });
    storedEpisodes = seededEpisodes;
    try {
      localStorage.setItem(EPISODES_STORAGE_KEY, JSON.stringify(storedEpisodes));
    } catch {
      // Ignore quota errors
    }
  }

  if (!storedSessions || storedSessions.length === 0) {
    storedSessions = [...SEED_SESSIONS];
    try {
      localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(storedSessions));
    } catch {
      // Ignore quota errors
    }
  }

  return { episodes: storedEpisodes, sessions: storedSessions };
}

export async function getEpisodeFramesWithFallback(episode: EpisodeMetadata): Promise<{
  frames: string[];
  voiceOverDataUrl: string | null;
}> {
  const fromIdb = await loadEpisodeMediaFromIdb(episode.id);
  if (fromIdb && fromIdb.frames.length > 0) {
    return {
      frames: fromIdb.frames,
      voiceOverDataUrl: fromIdb.voiceOverDataUrl ?? null,
    };
  }

  // If seeded episode wasn't in IDB (e.g., cleared IDB), regenerate deterministically
  const seedMatch = SEED_SPECS.find((s) => s.meta.id === episode.id);
  if (seedMatch) {
    const frames = generateSeedEpisodeFrames(
      seedMatch.meta.backdropId,
      seedMatch.meta.feeling,
      seedMatch.variant,
      seedMatch.meta.frameCount
    );
    await saveEpisodeMediaToIdb({ id: episode.id, frames, voiceOverDataUrl: null });
    return { frames, voiceOverDataUrl: null };
  }

  return {
    frames: episode.thumbnailDataUrl ? [episode.thumbnailDataUrl] : [],
    voiceOverDataUrl: null,
  };
}

export function persistEpisodesList(episodes: EpisodeMetadata[]): void {
  try {
    localStorage.setItem(EPISODES_STORAGE_KEY, JSON.stringify(episodes));
  } catch {
    // Ignore storage quota issues
  }
}

export function persistSessionsList(sessions: SessionMetricRecord[]): void {
  try {
    localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessions));
  } catch {
    // Ignore storage quota issues
  }
}
