import type { KidSongRecord, MusicEngagementStats } from '../types/musicRoom';
import { clampVolumeLimit, DEFAULT_VOLUME_LIMIT } from './musicLogic';

const KID_SONGS_KEY = 'feelings_studio_kid_songs_v1';
const MUSIC_STATS_KEY = 'feelings_studio_music_stats_v1';
const MUSIC_IDB_NAME = 'feelings_studio_music_db_v1';
const MUSIC_IDB_STORE = 'song_blobs';
const MUSIC_IDB_VERSION = 1;

const SEEDED_SONGS: KidSongRecord[] = [
  {
    id: 'ksong-seed-1',
    activity: 'pads',
    feeling: 'happy',
    voiceEffect: 'normal',
    pictureLabel: 'sun',
    durationSeconds: 6,
    padEvents: [
      { padId: 'drum', offsetMs: 0 },
      { padId: 'bell', offsetMs: 420 },
      { padId: 'piano', offsetMs: 840 },
      { padId: 'clap', offsetMs: 1260 },
      { padId: 'cat', offsetMs: 1700 },
      { padId: 'bell', offsetMs: 2200 },
    ],
    parts: {
      body: 'body-sunny',
      eyes: 'eyes-happy',
      mouth: 'mouth-smile',
      arms: 'arms-wave',
      hat: 'hat-crown',
    },
    hasAudioBlob: false,
    isFavourite: false,
    createdAt: '2026-12-11',
    timestamp: 1765440000000,
    isSeeded: true,
  },
  {
    id: 'ksong-seed-2',
    activity: 'favourite',
    feeling: 'happy',
    voiceEffect: 'mouse',
    pictureLabel: 'rainbow',
    durationSeconds: 8,
    padEvents: [],
    parts: {
      body: 'body-coral',
      eyes: 'eyes-happy',
      mouth: 'mouth-smile',
      arms: 'arms-wave',
      hat: 'hat-leaf',
    },
    hasAudioBlob: false,
    isFavourite: true,
    createdAt: '2026-12-13',
    timestamp: 1765612800000,
    isSeeded: true,
  },
];

const DEFAULT_MUSIC_STATS: MusicEngagementStats = {
  songsRecorded: 2,
  singingSeconds: 180,
  padsTapped: 18,
  volumeLimit: DEFAULT_VOLUME_LIMIT,
  micPermissionStatus: 'unknown',
};

function openMusicDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(MUSIC_IDB_NAME, MUSIC_IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(MUSIC_IDB_STORE)) {
          db.createObjectStore(MUSIC_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveSongBlobToIdb(id: string, blob: Blob): Promise<boolean> {
  const db = await openMusicDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MUSIC_IDB_STORE, 'readwrite');
      tx.objectStore(MUSIC_IDB_STORE).put(blob, id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function getSongBlobFromIdb(id: string): Promise<Blob | null> {
  const db = await openMusicDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MUSIC_IDB_STORE, 'readonly');
      const req = tx.objectStore(MUSIC_IDB_STORE).get(id);
      req.onsuccess = () => {
        const res = req.result;
        resolve(res instanceof Blob ? res : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteSongBlobFromIdb(id: string): Promise<void> {
  const db = await openMusicDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(MUSIC_IDB_STORE, 'readwrite');
      tx.objectStore(MUSIC_IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearAllSongBlobsFromIdb(): Promise<void> {
  const db = await openMusicDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(MUSIC_IDB_STORE, 'readwrite');
      tx.objectStore(MUSIC_IDB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function loadKidSongs(): KidSongRecord[] {
  try {
    const raw = localStorage.getItem(KID_SONGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as KidSongRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return [...SEEDED_SONGS];
}

export function saveKidSongs(songs: KidSongRecord[]): void {
  try {
    localStorage.setItem(KID_SONGS_KEY, JSON.stringify(songs));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadMusicStats(): MusicEngagementStats {
  try {
    const raw = localStorage.getItem(MUSIC_STATS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MusicEngagementStats>;
      if (parsed && typeof parsed === 'object') {
        return {
          songsRecorded:
            typeof parsed.songsRecorded === 'number'
              ? parsed.songsRecorded
              : DEFAULT_MUSIC_STATS.songsRecorded,
          singingSeconds:
            typeof parsed.singingSeconds === 'number'
              ? parsed.singingSeconds
              : DEFAULT_MUSIC_STATS.singingSeconds,
          padsTapped:
            typeof parsed.padsTapped === 'number'
              ? parsed.padsTapped
              : DEFAULT_MUSIC_STATS.padsTapped,
          volumeLimit: clampVolumeLimit(parsed.volumeLimit ?? DEFAULT_VOLUME_LIMIT),
          micPermissionStatus: parsed.micPermissionStatus ?? 'unknown',
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return { ...DEFAULT_MUSIC_STATS };
}

export function saveMusicStats(stats: MusicEngagementStats): void {
  try {
    localStorage.setItem(MUSIC_STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage errors
  }
}
