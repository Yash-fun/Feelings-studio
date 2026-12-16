import type { CharacterParts, KidFeelingId } from '../types/pictureStudio';
import type {
  FilmModeId,
  FilmModeSpec,
  FilmScreenId,
  KidFilmRecord,
  PlacedSticker,
  PuppetMoveEvent,
  PuppetMoveId,
  PuppetMoveSpec,
  StickerId,
  StickerSpec,
} from '../types/filmRoom';

export const MAX_FREE_VIDEO_SECONDS = 30;
export const STOP_MOTION_FPS = 7;
export const STOP_MOTION_INTERVAL_MS = Math.round(1000 / STOP_MOTION_FPS);

export const FILM_MODES: FilmModeSpec[] = [
  {
    id: 'toys',
    therapistLabel: 'Film my toys',
    spokenPrompt: 'Film my toys!',
    cardBg: '#FFF7ED',
    borderHex: '#F97316',
  },
  {
    id: 'stop-motion',
    therapistLabel: 'Make it move',
    spokenPrompt: 'Make it move!',
    cardBg: '#ECFDF5',
    borderHex: '#10B981',
  },
  {
    id: 'puppet',
    therapistLabel: 'Puppet show',
    spokenPrompt: 'Puppet show!',
    cardBg: '#F5F3FF',
    borderHex: '#8B5CF6',
  },
  {
    id: 'drawing',
    therapistLabel: 'Film my drawing',
    spokenPrompt: 'Film my drawing!',
    cardBg: '#EFF6FF',
    borderHex: '#2563EB',
  },
];

export const PUPPET_MOVES: PuppetMoveSpec[] = [
  {
    id: 'walk',
    therapistLabel: 'Walk',
    spokenWord: 'Walk!',
    cardBg: '#EFF6FF',
    borderHex: '#3B82F6',
  },
  {
    id: 'jump',
    therapistLabel: 'Jump',
    spokenWord: 'Jump!',
    cardBg: '#FEF9C3',
    borderHex: '#EAB308',
  },
  {
    id: 'wave',
    therapistLabel: 'Wave',
    spokenWord: 'Wave!',
    cardBg: '#ECFDF5',
    borderHex: '#10B981',
  },
  {
    id: 'dance',
    therapistLabel: 'Dance',
    spokenWord: 'Dance!',
    cardBg: '#FFF1F2',
    borderHex: '#F43F5E',
  },
];

export const FILM_STICKERS: StickerSpec[] = [
  { id: 'star', therapistLabel: 'Star', spokenWord: 'Star!', emojiFallback: '⭐' },
  { id: 'heart', therapistLabel: 'Heart', spokenWord: 'Heart!', emojiFallback: '❤️' },
  { id: 'hat', therapistLabel: 'Party hat', spokenWord: 'Hat!', emojiFallback: '🎩' },
  { id: 'sun', therapistLabel: 'Sun', spokenWord: 'Sun!', emojiFallback: '☀️' },
  { id: 'rainbow', therapistLabel: 'Rainbow', spokenWord: 'Rainbow!', emojiFallback: '🌈' },
  { id: 'crown', therapistLabel: 'Crown', spokenWord: 'Crown!', emojiFallback: '👑' },
  { id: 'flower', therapistLabel: 'Flower', spokenWord: 'Flower!', emojiFallback: '🌼' },
  { id: 'butterfly', therapistLabel: 'Butterfly', spokenWord: 'Butterfly!', emojiFallback: '🦋' },
];

export function getFilmModeSpec(mode: FilmModeId): FilmModeSpec {
  return FILM_MODES.find((m) => m.id === mode) ?? FILM_MODES[0];
}

export function getStickerSpec(id: StickerId): StickerSpec {
  return FILM_STICKERS.find((s) => s.id === id) ?? FILM_STICKERS[0];
}

export function clampNormalizedCoord(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.max(0.08, Math.min(0.92, Number(value.toFixed(3))));
}

/**
 * Removes ONLY the last frame (gentle undo, never wipes everything).
 */
export function undoLastStopMotionFrame<T>(frames: T[]): T[] {
  if (frames.length === 0) return [];
  return frames.slice(0, -1);
}

/**
 * Places a new sticker at a slightly staggered safe spot so multiple stickers don't hide each other.
 */
export function createPlacedSticker(stickerId: StickerId, existingCount: number): PlacedSticker {
  const spots: Array<[number, number]> = [
    [0.24, 0.24],
    [0.76, 0.24],
    [0.5, 0.2],
    [0.22, 0.72],
    [0.78, 0.72],
    [0.36, 0.34],
    [0.64, 0.34],
    [0.5, 0.76],
  ];
  const [x, y] = spots[existingCount % spots.length];
  return {
    uid: `stk-${Date.now()}-${existingCount}-${Math.random().toString(36).slice(2, 5)}`,
    stickerId,
    x,
    y,
  };
}

export function movePlacedSticker(
  stickers: PlacedSticker[],
  uid: string,
  nextX: number,
  nextY: number
): PlacedSticker[] {
  const x = clampNormalizedCoord(nextX);
  const y = clampNormalizedCoord(nextY);
  return stickers.map((s) => (s.uid === uid ? { ...s, x, y } : s));
}

export function normalizePuppetMoves(events: PuppetMoveEvent[]): PuppetMoveEvent[] {
  if (events.length === 0) return [];
  const sorted = [...events].sort((a, b) => a.offsetMs - b.offsetMs);
  const start = Math.max(0, sorted[0].offsetMs);
  return sorted.map((ev) => ({
    move: ev.move,
    offsetMs: Math.max(0, Math.min(MAX_FREE_VIDEO_SECONDS * 1000, Math.round(ev.offsetMs - start))),
  }));
}

export function computePuppetTransform(
  move: PuppetMoveId | null,
  elapsedSec: number
): { offsetX: number; offsetY: number; rotationDeg: number; scaleX: number; scaleY: number } {
  if (!move) {
    return { offsetX: 0, offsetY: 0, rotationDeg: 0, scaleX: 1, scaleY: 1 };
  }
  switch (move) {
    case 'walk':
      return {
        offsetX: Math.sin(elapsedSec * 3.4) * 58,
        offsetY: -Math.abs(Math.sin(elapsedSec * 6.8)) * 12,
        rotationDeg: Math.sin(elapsedSec * 6.8) * 6,
        scaleX: 1,
        scaleY: 1,
      };
    case 'jump': {
      const arc = Math.abs(Math.sin(elapsedSec * 5.2));
      return {
        offsetX: 0,
        offsetY: -arc * 56,
        rotationDeg: 0,
        scaleX: 1 - arc * 0.06,
        scaleY: 1 + arc * 0.1,
      };
    }
    case 'wave':
      return {
        offsetX: 0,
        offsetY: Math.sin(elapsedSec * 4) * 4,
        rotationDeg: Math.sin(elapsedSec * 8) * 11,
        scaleX: 1.03,
        scaleY: 1.03,
      };
    case 'dance':
      return {
        offsetX: Math.sin(elapsedSec * 5.6) * 26,
        offsetY: -Math.abs(Math.sin(elapsedSec * 7.2)) * 26,
        rotationDeg: Math.sin(elapsedSec * 5.6) * 14,
        scaleX: 1 + Math.sin(elapsedSec * 7.2) * 0.08,
        scaleY: 1 - Math.sin(elapsedSec * 7.2) * 0.06,
      };
  }
}

export function getPreviousFilmScreen(
  screen: FilmScreenId,
  mode: FilmModeId
): FilmScreenId | 'exit' {
  switch (screen) {
    case 'pick':
      return 'exit';
    case 'toys':
    case 'stop-motion':
    case 'puppet':
    case 'drawing':
      return 'pick';
    case 'decorate':
      return mode;
    case 'premiere':
      return 'decorate';
  }
}

export function getMostChosenFilmMode(clips: KidFilmRecord[]): FilmModeSpec {
  const counts: Record<FilmModeId, number> = {
    toys: 0,
    'stop-motion': 0,
    puppet: 0,
    drawing: 0,
  };
  for (const clip of clips) {
    counts[clip.mode] = (counts[clip.mode] ?? 0) + 1;
  }
  let best = FILM_MODES[0];
  let max = -1;
  for (const mode of FILM_MODES) {
    if (counts[mode.id] > max) {
      max = counts[mode.id];
      best = mode;
    }
  }
  return best;
}

export function createKidFilmRecord(input: {
  mode: FilmModeId;
  feeling: KidFeelingId;
  moodMusicEnabled: boolean;
  durationSeconds: number;
  frameCount: number;
  stickers: PlacedSticker[];
  puppetMoves?: PuppetMoveEvent[];
  parts: CharacterParts;
  thumbnailDataUrl: string | null;
  hasVideoBlob: boolean;
  hasFramesPayload: boolean;
  hasAudioBlob: boolean;
}): KidFilmRecord {
  const now = Date.now();
  return {
    id: `kfilm-${now}-${Math.random().toString(36).slice(2, 6)}`,
    mode: input.mode,
    feeling: input.feeling,
    moodMusicEnabled: input.moodMusicEnabled,
    durationSeconds: Math.max(1, Math.min(MAX_FREE_VIDEO_SECONDS, Math.round(input.durationSeconds))),
    frameCount: Math.max(0, Math.round(input.frameCount)),
    stickers: input.stickers.map((s) => ({ ...s })),
    puppetMoves: normalizePuppetMoves(input.puppetMoves ?? []),
    parts: { ...input.parts },
    thumbnailDataUrl: input.thumbnailDataUrl,
    hasVideoBlob: input.hasVideoBlob,
    hasFramesPayload: input.hasFramesPayload,
    hasAudioBlob: input.hasAudioBlob,
    createdAt: new Date(now).toISOString().slice(0, 10),
    timestamp: now,
  };
}
