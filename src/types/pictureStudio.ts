export type KidScreenId = 'feeling' | 'builder' | 'draw' | 'story' | 'animate' | 'gallery';

export type KidFeelingId = 'happy' | 'sad' | 'angry' | 'scared';

export type PartCategory = 'body' | 'eyes' | 'mouth' | 'arms' | 'hat';

export type KidStoryId = 'lost-toy' | 'gets-hug' | 'loud-noise';

export interface CharacterParts {
  body: string;
  eyes: string;
  mouth: string;
  arms: string;
  hat: string;
}

export interface PartOption {
  id: string;
  category: PartCategory;
  therapistLabel: string;
  spokenLabel: string;
  color: string;
}

export interface KidFeelingSpec {
  id: KidFeelingId;
  therapistLabel: string;
  spokenWord: string;
  calmBg: string;
  cardBg: string;
  accentHex: string;
  borderHex: string;
  movementNote: string;
}

export interface KidStorySpec {
  id: KidStoryId;
  therapistLabel: string;
  spokenPhrase: string;
  calmTint: string;
}

export interface KidEpisode {
  id: string;
  feeling: KidFeelingId;
  parts: CharacterParts;
  story: KidStoryId;
  drawingDataUrl: string | null;
  createdAt: string;
  timestamp: number;
  isSeeded?: boolean;
}

export interface TherapistTrackerState {
  soundEnabled: boolean;
  totalPrompts: number;
  activeSeconds: number;
  parentConsentForCamera: boolean;
  sessionLog: Array<{
    id: string;
    date: string;
    feeling: KidFeelingId;
    story: KidStoryId;
    prompts: number;
    activeMinutes: number;
  }>;
}

export interface KidStudioDraft {
  screen: KidScreenId;
  feeling: KidFeelingId;
  hasPickedFeeling: boolean;
  parts: CharacterParts;
  activeCategory: PartCategory;
  drawingDataUrl: string | null;
  story: KidStoryId;
}
