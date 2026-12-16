import type { CharacterParts, KidFeelingId } from './pictureStudio';

export type FilmScreenId =
  | 'pick'
  | 'toys'
  | 'stop-motion'
  | 'puppet'
  | 'drawing'
  | 'decorate'
  | 'premiere';

export type FilmModeId = 'toys' | 'stop-motion' | 'puppet' | 'drawing';

export type PuppetMoveId = 'walk' | 'jump' | 'wave' | 'dance';

export type StickerId =
  | 'star'
  | 'heart'
  | 'hat'
  | 'sun'
  | 'rainbow'
  | 'crown'
  | 'flower'
  | 'butterfly';

export interface PlacedSticker {
  uid: string;
  stickerId: StickerId;
  x: number; // 0..1 normalized stage coordinates
  y: number; // 0..1 normalized stage coordinates
}

export interface PuppetMoveEvent {
  move: PuppetMoveId;
  offsetMs: number;
}

export interface FilmModeSpec {
  id: FilmModeId;
  therapistLabel: string;
  spokenPrompt: string;
  cardBg: string;
  borderHex: string;
}

export interface PuppetMoveSpec {
  id: PuppetMoveId;
  therapistLabel: string;
  spokenWord: string;
  cardBg: string;
  borderHex: string;
}

export interface StickerSpec {
  id: StickerId;
  therapistLabel: string;
  spokenWord: string;
  emojiFallback: string;
}

export interface KidFilmRecord {
  id: string;
  mode: FilmModeId;
  feeling: KidFeelingId;
  moodMusicEnabled: boolean;
  durationSeconds: number;
  frameCount: number;
  stickers: PlacedSticker[];
  puppetMoves: PuppetMoveEvent[];
  parts: CharacterParts;
  thumbnailDataUrl: string | null;
  hasVideoBlob: boolean;
  hasFramesPayload: boolean;
  hasAudioBlob: boolean;
  createdAt: string;
  timestamp: number;
  isSeeded?: boolean;
}

export interface FilmMediaPayload {
  id: string;
  videoBlob?: Blob | null;
  audioBlob?: Blob | null;
  frames?: string[];
}

export interface FilmEngagementStats {
  clipsMade: number;
  framesTaken: number;
  allowFrontCamera: boolean; // OFF by default for privacy
}
