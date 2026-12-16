export type AppView =
  | 'landing'
  | 'kid-studio'
  | 'play-learn'
  | 'music-room'
  | 'film-room'
  | 'layers'
  | 'animate'
  | 'game'
  | 'studio'
  | 'gallery'
  | 'therapist'
  | 'workspace'
  | 'not-found';

export type FeelingId = 'happy' | 'sad' | 'angry' | 'scared';

export type ChildRoleId = 'builder' | 'camera' | 'voice' | 'director';

export type EpisodeTemplateId =
  | 'meet-character'
  | 'bad-day'
  | 'happy-day'
  | 'helped-friend';

export type MoodSoundId = 'none' | 'marimba' | 'rainy-piano' | 'drum-stomp' | 'quiet-tiptoe';

export type LearningStatus = 'independent' | 'with-prompt' | 'exploring';

export type SessionPhase = 'baseline' | 'pilot';

export interface FeelingOption {
  id: FeelingId;
  label: string;
  shortPrompt: string;
  colorHex: string;
  softBg: string;
  borderHex: string;
  backdropHex: string;
  backdropName: string;
}

export interface RoleOption {
  id: ChildRoleId;
  label: string;
  summary: string;
  actionHint: string;
}

export interface TemplateOption {
  id: EpisodeTemplateId;
  title: string;
  episodePrompt: string;
  targetFrames: number;
}

export interface StoryCard {
  id: string;
  title: string;
  prompt: string;
  suggestedFeeling: FeelingId;
}

export interface BackdropOption {
  id: string;
  label: string;
  paperHex: string;
  floorHex: string;
  accentHex: string;
}

export interface EpisodeMetadata {
  id: string;
  seriesTitle: string;
  episodeNumber: number;
  title: string;
  characterName: string;
  feeling: FeelingId;
  role: ChildRoleId;
  template: EpisodeTemplateId;
  storyPrompt: string;
  backdropId: string;
  fps: number;
  frameCount: number;
  moodSound: MoodSoundId;
  hasVoiceOver: boolean;
  reflectionNote: string;
  learningStatus: LearningStatus;
  activeMinutes: number;
  therapistPrompts: number;
  guardianConsent: boolean;
  guardianInitials: string;
  createdAt: string;
  thumbnailDataUrl: string;
  isSeeded?: boolean;
}

export interface EpisodeMediaPayload {
  id: string;
  frames: string[];
  voiceOverDataUrl?: string | null;
}

export interface SessionMetricRecord {
  id: string;
  date: string;
  label: string;
  phase: SessionPhase;
  episodeId?: string;
  activeMinutes: number;
  therapistPrompts: number;
  framesCaptured: number;
  clipsCompleted: number;
  feelingTagged: FeelingId;
  learningStatus: LearningStatus;
  notes: string;
}

export interface StageActor {
  id: string;
  kind: 'clay-character' | 'duplo-red' | 'duplo-blue' | 'duplo-yellow' | 'duplo-green' | 'clay-prop';
  label: string;
  x: number; // 0..1 normalized stage coordinates
  y: number;
  rotation: number; // degrees
  scale: number;
  color: string;
}
