import type { CharacterParts, KidFeelingId } from '../types/pictureStudio';
import type {
  FavouriteLabelId,
  FavouriteLabelSpec,
  KidSongRecord,
  MoodBackingSpec,
  MusicActivityId,
  MusicScreenId,
  PadTapEvent,
  SoundPadId,
  SoundPadSpec,
  VoiceEffectId,
  VoiceEffectSpec,
} from '../types/musicRoom';

export const MAX_RECORDING_SECONDS = 60;
export const MIN_VOLUME_LIMIT = 0.2;
export const MAX_VOLUME_LIMIT = 0.85;
export const DEFAULT_VOLUME_LIMIT = 0.65;

export const MUSIC_ACTIVITIES: Array<{
  id: MusicActivityId;
  therapistLabel: string;
  spokenPrompt: string;
  cardBg: string;
  borderHex: string;
}> = [
  {
    id: 'sing',
    therapistLabel: 'Sing my song',
    spokenPrompt: 'Sing my song!',
    cardBg: '#FFF1F2',
    borderHex: '#F43F5E',
  },
  {
    id: 'pads',
    therapistLabel: 'Play and make',
    spokenPrompt: 'Play and make music!',
    cardBg: '#FEF9C3',
    borderHex: '#EAB308',
  },
  {
    id: 'favourite',
    therapistLabel: 'My favourite song',
    spokenPrompt: 'My favourite song!',
    cardBg: '#EFF6FF',
    borderHex: '#2563EB',
  },
];

export const SOUND_PADS: SoundPadSpec[] = [
  {
    id: 'cat',
    therapistLabel: 'Cat',
    spokenWord: 'Meow!',
    soundPath: '/sounds/cat.wav',
    cardBg: '#FFF7ED',
    borderHex: '#FB923C',
    accentHex: '#EA580C',
  },
  {
    id: 'dog',
    therapistLabel: 'Dog',
    spokenWord: 'Woof!',
    soundPath: '/sounds/dog.wav',
    cardBg: '#FEF3C7',
    borderHex: '#F59E0B',
    accentHex: '#B45309',
  },
  {
    id: 'drum',
    therapistLabel: 'Drum',
    spokenWord: 'Drum!',
    soundPath: '/sounds/drum.wav',
    cardBg: '#FFE4E6',
    borderHex: '#FB7185',
    accentHex: '#E11D48',
  },
  {
    id: 'bell',
    therapistLabel: 'Bell',
    spokenWord: 'Bell!',
    soundPath: '/sounds/bell.wav',
    cardBg: '#FEF9C3',
    borderHex: '#EAB308',
    accentHex: '#A16207',
  },
  {
    id: 'piano',
    therapistLabel: 'Piano',
    spokenWord: 'Piano!',
    soundPath: '/sounds/piano.wav',
    cardBg: '#EFF6FF',
    borderHex: '#60A5FA',
    accentHex: '#1D4ED8',
  },
  {
    id: 'clap',
    therapistLabel: 'Clap',
    spokenWord: 'Clap!',
    soundPath: '/sounds/clap.wav',
    cardBg: '#ECFDF5',
    borderHex: '#34D399',
    accentHex: '#047857',
  },
];

export const VOICE_EFFECTS: VoiceEffectSpec[] = [
  {
    id: 'normal',
    therapistLabel: 'Normal voice',
    spokenWord: 'My voice!',
    playbackRate: 1.0,
    cardBg: '#F3F4F6',
    borderHex: '#9CA3AF',
  },
  {
    id: 'mouse',
    therapistLabel: 'Mouse voice',
    spokenWord: 'Mouse voice!',
    playbackRate: 1.5,
    cardBg: '#FEF9C3',
    borderHex: '#EAB308',
  },
  {
    id: 'giant',
    therapistLabel: 'Giant voice',
    spokenWord: 'Giant voice!',
    playbackRate: 0.7,
    cardBg: '#ECFDF5',
    borderHex: '#10B981',
  },
  {
    id: 'robot',
    therapistLabel: 'Robot voice',
    spokenWord: 'Robot voice!',
    playbackRate: 0.96,
    cardBg: '#EFF6FF',
    borderHex: '#3B82F6',
  },
];

export const FAVOURITE_LABELS: FavouriteLabelSpec[] = [
  {
    id: 'rocket',
    therapistLabel: 'Rocket',
    spokenWord: 'Rocket!',
    cardBg: '#EFF6FF',
    borderHex: '#3B82F6',
  },
  {
    id: 'rainbow',
    therapistLabel: 'Rainbow',
    spokenWord: 'Rainbow!',
    cardBg: '#FFF1F2',
    borderHex: '#F43F5E',
  },
  {
    id: 'teddy',
    therapistLabel: 'Teddy',
    spokenWord: 'Teddy!',
    cardBg: '#FEF3C7',
    borderHex: '#F59E0B',
  },
  {
    id: 'dino',
    therapistLabel: 'Dino',
    spokenWord: 'Dinosaur!',
    cardBg: '#ECFDF5',
    borderHex: '#10B981',
  },
  {
    id: 'butterfly',
    therapistLabel: 'Butterfly',
    spokenWord: 'Butterfly!',
    cardBg: '#F5F3FF',
    borderHex: '#8B5CF6',
  },
  {
    id: 'sun',
    therapistLabel: 'Sunshine',
    spokenWord: 'Sunshine!',
    cardBg: '#FEF9C3',
    borderHex: '#EAB308',
  },
];

export const MOOD_BACKING_SPECS: Record<KidFeelingId, MoodBackingSpec> = {
  happy: {
    feeling: 'happy',
    therapistDescription: 'Fast and bright chime bounce',
    bpm: 128,
    style: 'bright-bounce',
  },
  sad: {
    feeling: 'sad',
    therapistDescription: 'Slow and soft gentle chords',
    bpm: 64,
    style: 'slow-soft',
  },
  angry: {
    feeling: 'angry',
    therapistDescription: 'Steady rhythmic drums',
    bpm: 108,
    style: 'steady-drums',
  },
  scared: {
    feeling: 'scared',
    therapistDescription: 'Gentle wobbling notes',
    bpm: 80,
    style: 'gentle-wobble',
  },
};

export function getVoiceEffectSpec(id: VoiceEffectId): VoiceEffectSpec {
  return VOICE_EFFECTS.find((v) => v.id === id) ?? VOICE_EFFECTS[0];
}

export function getNextVoiceEffect(current: VoiceEffectId): VoiceEffectId {
  const idx = VOICE_EFFECTS.findIndex((v) => v.id === current);
  if (idx === -1) return 'mouse';
  return VOICE_EFFECTS[(idx + 1) % VOICE_EFFECTS.length].id;
}

export function getVoicePlaybackRate(id: VoiceEffectId): number {
  return getVoiceEffectSpec(id).playbackRate;
}

export function getSoundPadSpec(id: SoundPadId): SoundPadSpec {
  return SOUND_PADS.find((p) => p.id === id) ?? SOUND_PADS[0];
}

export function getFavouriteLabelSpec(id: FavouriteLabelId): FavouriteLabelSpec {
  return FAVOURITE_LABELS.find((l) => l.id === id) ?? FAVOURITE_LABELS[0];
}

export function clampVolumeLimit(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_VOLUME_LIMIT;
  return Math.max(MIN_VOLUME_LIMIT, Math.min(MAX_VOLUME_LIMIT, Math.round(value * 100) / 100));
}

export function computeMicMeterScale(rmsLevel: number): number {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(rmsLevel) ? rmsLevel : 0));
  const curved = Math.sqrt(clamped);
  return Number((1 + curved * 0.65).toFixed(3));
}

export function computeRmsFromTimeDomain(bytes: Uint8Array): number {
  if (bytes.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < bytes.length; i++) {
    const centered = (bytes[i] - 128) / 128;
    sumSq += centered * centered;
  }
  const rms = Math.sqrt(sumSq / bytes.length);
  return Math.max(0, Math.min(1, rms * 2.8));
}

export function normalizePadEvents(events: PadTapEvent[]): PadTapEvent[] {
  if (events.length === 0) return [];
  const sorted = [...events].sort((a, b) => a.offsetMs - b.offsetMs);
  const first = Math.max(0, sorted[0].offsetMs);
  return sorted.map((ev) => ({
    padId: ev.padId,
    offsetMs: Math.max(0, Math.min(MAX_RECORDING_SECONDS * 1000, Math.round(ev.offsetMs - first))),
  }));
}

export function getPreviousMusicScreen(
  screen: MusicScreenId,
  activity: MusicActivityId
): MusicScreenId | 'exit' {
  switch (screen) {
    case 'hub':
      return 'exit';
    case 'mood':
      return 'hub';
    case 'sing':
    case 'pads':
    case 'favourite':
      return 'mood';
    case 'dance':
      return activity;
  }
}

export function formatSingingMinutes(totalSeconds: number): string {
  const safe = Math.max(0, Number.isFinite(totalSeconds) ? totalSeconds : 0);
  if (safe === 0) return '0.0 min';
  return `${(safe / 60).toFixed(1)} min`;
}

export function createKidSongRecord(input: {
  activity: MusicActivityId;
  feeling: KidFeelingId;
  voiceEffect: VoiceEffectId;
  pictureLabel: FavouriteLabelId;
  durationSeconds: number;
  padEvents?: PadTapEvent[];
  parts: CharacterParts;
  hasAudioBlob: boolean;
  isFavourite?: boolean;
}): KidSongRecord {
  const now = Date.now();
  return {
    id: `ksong-${now}-${Math.random().toString(36).slice(2, 6)}`,
    activity: input.activity,
    feeling: input.feeling,
    voiceEffect: input.voiceEffect,
    pictureLabel: input.pictureLabel,
    durationSeconds: Math.max(1, Math.min(MAX_RECORDING_SECONDS, Math.round(input.durationSeconds))),
    padEvents: normalizePadEvents(input.padEvents ?? []),
    parts: { ...input.parts },
    hasAudioBlob: input.hasAudioBlob,
    isFavourite: Boolean(input.isFavourite || input.activity === 'favourite'),
    createdAt: new Date(now).toISOString().slice(0, 10),
    timestamp: now,
  };
}

export function countSongsByFeeling(songs: KidSongRecord[]): Record<KidFeelingId, number> {
  const counts: Record<KidFeelingId, number> = {
    happy: 0,
    sad: 0,
    angry: 0,
    scared: 0,
  };
  for (const s of songs) {
    counts[s.feeling] = (counts[s.feeling] ?? 0) + 1;
  }
  return counts;
}
