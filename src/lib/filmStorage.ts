import type {
  FilmEngagementStats,
  FilmMediaPayload,
  KidFilmRecord,
} from '../types/filmRoom';

const KID_FILMS_KEY = 'feelings_studio_kid_films_v1';
const FILM_STATS_KEY = 'feelings_studio_film_stats_v1';
const FILM_IDB_NAME = 'feelings_studio_film_db_v1';
const FILM_IDB_STORE = 'film_media';
const FILM_IDB_VERSION = 1;

const SEEDED_FILMS: KidFilmRecord[] = [
  {
    id: 'kfilm-seed-1',
    mode: 'puppet',
    feeling: 'happy',
    moodMusicEnabled: true,
    durationSeconds: 6,
    frameCount: 0,
    stickers: [
      { uid: 'stk-seed-1', stickerId: 'star', x: 0.22, y: 0.24 },
      { uid: 'stk-seed-2', stickerId: 'rainbow', x: 0.78, y: 0.24 },
    ],
    puppetMoves: [
      { move: 'wave', offsetMs: 0 },
      { move: 'jump', offsetMs: 1400 },
      { move: 'dance', offsetMs: 2800 },
      { move: 'walk', offsetMs: 4300 },
    ],
    parts: {
      body: 'body-sunny',
      eyes: 'eyes-happy',
      mouth: 'mouth-smile',
      arms: 'arms-wave',
      hat: 'hat-crown',
    },
    thumbnailDataUrl: null,
    hasVideoBlob: false,
    hasFramesPayload: false,
    hasAudioBlob: false,
    createdAt: '2026-12-12',
    timestamp: 1765526400000,
    isSeeded: true,
  },
  {
    id: 'kfilm-seed-2',
    mode: 'stop-motion',
    feeling: 'happy',
    moodMusicEnabled: true,
    durationSeconds: 5,
    frameCount: 8,
    stickers: [
      { uid: 'stk-seed-3', stickerId: 'sun', x: 0.78, y: 0.22 },
      { uid: 'stk-seed-4', stickerId: 'heart', x: 0.24, y: 0.74 },
    ],
    puppetMoves: [],
    parts: {
      body: 'body-mint',
      eyes: 'eyes-happy',
      mouth: 'mouth-smile',
      arms: 'arms-up',
      hat: 'hat-leaf',
    },
    thumbnailDataUrl: '/assets/aistudio/image_41dd3647.png',
    hasVideoBlob: false,
    hasFramesPayload: false,
    hasAudioBlob: false,
    createdAt: '2026-12-14',
    timestamp: 1765699200000,
    isSeeded: true,
  },
];

const DEFAULT_FILM_STATS: FilmEngagementStats = {
  clipsMade: 2,
  framesTaken: 8,
  allowFrontCamera: false, // Privacy default: OFF
};

function openFilmDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(FILM_IDB_NAME, FILM_IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(FILM_IDB_STORE)) {
          db.createObjectStore(FILM_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveFilmMediaToIdb(payload: FilmMediaPayload): Promise<boolean> {
  const db = await openFilmDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(FILM_IDB_STORE, 'readwrite');
      tx.objectStore(FILM_IDB_STORE).put(payload, payload.id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function getFilmMediaFromIdb(id: string): Promise<FilmMediaPayload | null> {
  const db = await openFilmDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(FILM_IDB_STORE, 'readonly');
      const req = tx.objectStore(FILM_IDB_STORE).get(id);
      req.onsuccess = () => {
        const res = req.result as FilmMediaPayload | undefined;
        resolve(res && typeof res === 'object' ? res : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteFilmMediaFromIdb(id: string): Promise<void> {
  const db = await openFilmDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(FILM_IDB_STORE, 'readwrite');
      tx.objectStore(FILM_IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearAllFilmMediaFromIdb(): Promise<void> {
  const db = await openFilmDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(FILM_IDB_STORE, 'readwrite');
      tx.objectStore(FILM_IDB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function loadKidFilms(): KidFilmRecord[] {
  try {
    const raw = localStorage.getItem(KID_FILMS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as KidFilmRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return [...SEEDED_FILMS];
}

export function saveKidFilms(films: KidFilmRecord[]): void {
  try {
    localStorage.setItem(KID_FILMS_KEY, JSON.stringify(films));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadFilmStats(): FilmEngagementStats {
  try {
    const raw = localStorage.getItem(FILM_STATS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FilmEngagementStats>;
      if (parsed && typeof parsed === 'object') {
        return {
          clipsMade:
            typeof parsed.clipsMade === 'number'
              ? parsed.clipsMade
              : DEFAULT_FILM_STATS.clipsMade,
          framesTaken:
            typeof parsed.framesTaken === 'number'
              ? parsed.framesTaken
              : DEFAULT_FILM_STATS.framesTaken,
          allowFrontCamera: Boolean(parsed.allowFrontCamera),
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return { ...DEFAULT_FILM_STATS };
}

export function saveFilmStats(stats: FilmEngagementStats): void {
  try {
    localStorage.setItem(FILM_STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage errors
  }
}
