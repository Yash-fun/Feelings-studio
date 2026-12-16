import type { CharacterParts, KidFeelingId } from './pictureStudio';

export type MusicScreenId = 'hub' | 'mood' | 'sing' | 'pads' | 'favourite' | 'dance';

export type MusicActivityId = 'sing' | 'pads' | 'favourite';

export type VoiceEffectId = 'normal' | 'mouse' | 'giant' | 'robot';

export type SoundPadId = 'cat' | 'dog' | 'drum' | 'bell' | 'piano' | 'clap';

export type FavouriteLabelId =
  | 'rocket'
  | 'rainbow'
  | 'teddy'
  | 'dino'
  | 'butterfly'
  | 'sun';

export interface PadTapEvent {
  padId: SoundPadId;
  offsetMs: number;
}

export interface SoundPadSpec {
  id: SoundPadId;
  therapistLabel: string;
  spokenWord: string;
  soundPath: string;
  cardBg: string;
  borderHex: string;
  accentHex: string;
}

export interface VoiceEffectSpec {
  id: VoiceEffectId;
  therapistLabel: string;
  spokenWord: string;
  playbackRate: number;
  cardBg: string;
  borderHex: string;
}

export interface FavouriteLabelSpec {
  id: FavouriteLabelId;
  therapistLabel: string;
  spokenWord: string;
  cardBg: string;
  borderHex: string;
}

export interface MoodBackingSpec {
  feeling: KidFeelingId;
  therapistDescription: string;
  bpm: number;
  style: 'bright-bounce' | 'slow-soft' | 'steady-drums' | 'gentle-wobble';
}

export interface KidSongRecord {
  id: string;
  activity: MusicActivityId;
  feeling: KidFeelingId;
  voiceEffect: VoiceEffectId;
  pictureLabel: FavouriteLabelId;
  durationSeconds: number;
  padEvents: PadTapEvent[];
  parts: CharacterParts;
  hasAudioBlob: boolean;
  isFavourite: boolean;
  createdAt: string;
  timestamp: number;
  isSeeded?: boolean;
}

export interface MusicEngagementStats {
  songsRecorded: number;
  singingSeconds: number;
  padsTapped: number;
  volumeLimit: number; // 0.2 to 0.85 safe therapist cap
  micPermissionStatus: 'unknown' | 'granted' | 'denied' | 'unsupported';
}
