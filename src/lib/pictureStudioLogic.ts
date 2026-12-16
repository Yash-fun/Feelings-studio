import type {
  CharacterParts,
  KidEpisode,
  KidFeelingId,
  KidFeelingSpec,
  KidScreenId,
  KidStoryId,
  KidStorySpec,
  KidStudioDraft,
  PartCategory,
  PartOption,
} from '../types/pictureStudio';

export const SCREEN_ORDER: KidScreenId[] = [
  'feeling',
  'builder',
  'draw',
  'story',
  'animate',
  'gallery',
];

export const KID_FEELINGS: KidFeelingSpec[] = [
  {
    id: 'happy',
    therapistLabel: 'Happy',
    spokenWord: 'Happy!',
    calmBg: '#FEF9E7',
    cardBg: '#FFFDF5',
    accentHex: '#D97706',
    borderHex: '#F59E0B',
    movementNote: 'Bounces gently with bright shapes',
  },
  {
    id: 'sad',
    therapistLabel: 'Sad',
    spokenWord: 'Sad.',
    calmBg: '#EFF6FF',
    cardBg: '#F8FBFF',
    accentHex: '#2563EB',
    borderHex: '#60A5FA',
    movementNote: 'Droops slowly with soft colours',
  },
  {
    id: 'angry',
    therapistLabel: 'Angry',
    spokenWord: 'Angry!',
    calmBg: '#FFF1F2',
    cardBg: '#FFF8F8',
    accentHex: '#E11D48',
    borderHex: '#FB7185',
    movementNote: 'Stomps and shakes gently',
  },
  {
    id: 'scared',
    therapistLabel: 'Scared',
    spokenWord: 'Scared.',
    calmBg: '#F5F3FF',
    cardBg: '#FAF9FF',
    accentHex: '#7C3AED',
    borderHex: '#A78BFA',
    movementNote: 'Trembles softly and shrinks',
  },
];

export const KID_STORIES: KidStorySpec[] = [
  {
    id: 'lost-toy',
    therapistLabel: 'Loses a toy',
    spokenPhrase: 'Oh no, loses a toy!',
    calmTint: '#DBEAFE',
  },
  {
    id: 'gets-hug',
    therapistLabel: 'Gets a hug',
    spokenPhrase: 'Gets a warm hug!',
    calmTint: '#FEF3C7',
  },
  {
    id: 'loud-noise',
    therapistLabel: 'Hears a loud noise',
    spokenPhrase: 'Hears a loud noise!',
    calmTint: '#EDE9FE',
  },
];

export const PART_CATEGORIES: Array<{
  id: PartCategory;
  therapistLabel: string;
  spokenLabel: string;
}> = [
  { id: 'body', therapistLabel: 'Body', spokenLabel: 'Bodies' },
  { id: 'eyes', therapistLabel: 'Eyes', spokenLabel: 'Eyes' },
  { id: 'mouth', therapistLabel: 'Mouth', spokenLabel: 'Mouths' },
  { id: 'arms', therapistLabel: 'Arms', spokenLabel: 'Arms' },
  { id: 'hat', therapistLabel: 'Hat', spokenLabel: 'Hats' },
];

export const PART_CATALOG: Record<PartCategory, PartOption[]> = {
  body: [
    { id: 'body-sunny', category: 'body', therapistLabel: 'Yellow Blob', spokenLabel: 'Yellow body', color: '#F59E0B' },
    { id: 'body-sky', category: 'body', therapistLabel: 'Blue Bean', spokenLabel: 'Blue body', color: '#3B82F6' },
    { id: 'body-mint', category: 'body', therapistLabel: 'Green Turtle', spokenLabel: 'Green body', color: '#10B981' },
    { id: 'body-coral', category: 'body', therapistLabel: 'Coral Bear', spokenLabel: 'Red body', color: '#F43F5E' },
  ],
  eyes: [
    { id: 'eyes-round', category: 'eyes', therapistLabel: 'Big Round', spokenLabel: 'Big eyes', color: '#18181B' },
    { id: 'eyes-happy', category: 'eyes', therapistLabel: 'Smiling', spokenLabel: 'Happy eyes', color: '#18181B' },
    { id: 'eyes-wide', category: 'eyes', therapistLabel: 'Wide', spokenLabel: 'Wide eyes', color: '#18181B' },
    { id: 'eyes-sleepy', category: 'eyes', therapistLabel: 'Soft', spokenLabel: 'Soft eyes', color: '#18181B' },
  ],
  mouth: [
    { id: 'mouth-smile', category: 'mouth', therapistLabel: 'Big Smile', spokenLabel: 'Big smile', color: '#18181B' },
    { id: 'mouth-frown', category: 'mouth', therapistLabel: 'Little Frown', spokenLabel: 'Sad mouth', color: '#18181B' },
    { id: 'mouth-grump', category: 'mouth', therapistLabel: 'Zigzag', spokenLabel: 'Grumpy mouth', color: '#18181B' },
    { id: 'mouth-ooh', category: 'mouth', therapistLabel: 'Surprised O', spokenLabel: 'Little oh mouth', color: '#18181B' },
  ],
  arms: [
    { id: 'arms-wave', category: 'arms', therapistLabel: 'Waving', spokenLabel: 'Waving arms', color: '#18181B' },
    { id: 'arms-hug', category: 'arms', therapistLabel: 'Open Hug', spokenLabel: 'Hug arms', color: '#18181B' },
    { id: 'arms-hips', category: 'arms', therapistLabel: 'Strong', spokenLabel: 'Strong arms', color: '#18181B' },
    { id: 'arms-down', category: 'arms', therapistLabel: 'Quiet', spokenLabel: 'Quiet arms', color: '#18181B' },
  ],
  hat: [
    { id: 'hat-none', category: 'hat', therapistLabel: 'No Hat', spokenLabel: 'No hat', color: '#9CA3AF' },
    { id: 'hat-crown', category: 'hat', therapistLabel: 'Gold Crown', spokenLabel: 'Gold crown', color: '#F59E0B' },
    { id: 'hat-cap', category: 'hat', therapistLabel: 'Blue Cap', spokenLabel: 'Blue cap', color: '#2563EB' },
    { id: 'hat-leaf', category: 'hat', therapistLabel: 'Leaf Sprout', spokenLabel: 'Little leaf', color: '#16A34A' },
  ],
};

export const DRAW_COLORS = [
  { id: 'gold', hex: '#F59E0B', spoken: 'Yellow' },
  { id: 'sky', hex: '#2563EB', spoken: 'Blue' },
  { id: 'leaf', hex: '#16A34A', spoken: 'Green' },
  { id: 'berry', hex: '#E11D48', spoken: 'Red' },
  { id: 'grape', hex: '#7C3AED', spoken: 'Purple' },
  { id: 'ink', hex: '#1F2937', spoken: 'Dark' },
];

export const DRAW_BRUSHES = [
  { id: 'small', size: 6, spoken: 'Small brush' },
  { id: 'medium', size: 13, spoken: 'Medium brush' },
  { id: 'thick', size: 22, spoken: 'Big brush' },
];

export const DEFAULT_PARTS: CharacterParts = {
  body: 'body-sunny',
  eyes: 'eyes-round',
  mouth: 'mouth-smile',
  arms: 'arms-wave',
  hat: 'hat-leaf',
};

export function getKidFeelingSpec(id: KidFeelingId): KidFeelingSpec {
  return KID_FEELINGS.find((f) => f.id === id) ?? KID_FEELINGS[0];
}

export function getKidStorySpec(id: KidStoryId): KidStorySpec {
  return KID_STORIES.find((s) => s.id === id) ?? KID_STORIES[0];
}

export function getPartOption(category: PartCategory, id: string): PartOption {
  const list = PART_CATALOG[category];
  return list.find((p) => p.id === id) ?? list[0];
}

export function getPartsForFeeling(feeling: KidFeelingId): CharacterParts {
  switch (feeling) {
    case 'happy':
      return { body: 'body-sunny', eyes: 'eyes-happy', mouth: 'mouth-smile', arms: 'arms-wave', hat: 'hat-crown' };
    case 'sad':
      return { body: 'body-sky', eyes: 'eyes-sleepy', mouth: 'mouth-frown', arms: 'arms-down', hat: 'hat-none' };
    case 'angry':
      return { body: 'body-coral', eyes: 'eyes-wide', mouth: 'mouth-grump', arms: 'arms-hips', hat: 'hat-cap' };
    case 'scared':
      return { body: 'body-mint', eyes: 'eyes-wide', mouth: 'mouth-ooh', arms: 'arms-hug', hat: 'hat-leaf' };
  }
}

export function shuffleCharacterParts(rng: () => number = Math.random): CharacterParts {
  const pick = (cat: PartCategory) => {
    const items = PART_CATALOG[cat];
    const idx = Math.floor(rng() * items.length) % items.length;
    return items[idx].id;
  };
  return {
    body: pick('body'),
    eyes: pick('eyes'),
    mouth: pick('mouth'),
    arms: pick('arms'),
    hat: pick('hat'),
  };
}

export function isDropNearStage(
  dropX: number,
  dropY: number,
  stageRect: { left: number; top: number; right: number; bottom: number },
  forgivenessPx = 56
): boolean {
  return (
    dropX >= stageRect.left - forgivenessPx &&
    dropX <= stageRect.right + forgivenessPx &&
    dropY >= stageRect.top - forgivenessPx &&
    dropY <= stageRect.bottom + forgivenessPx
  );
}

export function snapPartToCharacter(
  current: CharacterParts,
  category: PartCategory,
  partId: string
): CharacterParts {
  const valid = PART_CATALOG[category].some((p) => p.id === partId);
  if (!valid) return { ...current };
  return {
    ...current,
    [category]: partId,
  };
}

export function getNextScreen(current: KidScreenId): KidScreenId {
  const idx = SCREEN_ORDER.indexOf(current);
  if (idx < 0 || idx >= SCREEN_ORDER.length - 1) return 'gallery';
  return SCREEN_ORDER[idx + 1];
}

export function getPreviousScreen(current: KidScreenId): KidScreenId {
  const idx = SCREEN_ORDER.indexOf(current);
  if (idx <= 0) return 'feeling';
  return SCREEN_ORDER[idx - 1];
}

export interface FeelingAnimationTransform {
  offsetX: number;
  offsetY: number;
  rotationDeg: number;
  scaleX: number;
  scaleY: number;
  saturation: number;
}

export function computeFeelingAnimationFrame(
  feeling: KidFeelingId,
  elapsedSec: number
): FeelingAnimationTransform {
  switch (feeling) {
    case 'happy': {
      const bounce = Math.abs(Math.sin(elapsedSec * 3.2));
      return {
        offsetX: Math.sin(elapsedSec * 1.6) * 8,
        offsetY: -bounce * 26,
        rotationDeg: Math.sin(elapsedSec * 3.2) * 5,
        scaleX: 1 + (1 - bounce) * 0.05,
        scaleY: 1 + bounce * 0.06,
        saturation: 1.08,
      };
    }
    case 'sad': {
      const sigh = (Math.sin(elapsedSec * 1.3 - Math.PI / 2) + 1) / 2;
      return {
        offsetX: 0,
        offsetY: 10 + sigh * 10,
        rotationDeg: -4 * sigh,
        scaleX: 1.03,
        scaleY: 0.94 - sigh * 0.04,
        saturation: 0.68,
      };
    }
    case 'angry': {
      const stomp = Math.abs(Math.sin(elapsedSec * 4.5));
      const shake = Math.sin(elapsedSec * 14) * 5;
      return {
        offsetX: shake,
        offsetY: -stomp * 14,
        rotationDeg: Math.sin(elapsedSec * 4.5) * 6,
        scaleX: 1.05,
        scaleY: 0.96 + stomp * 0.05,
        saturation: 1.05,
      };
    }
    case 'scared': {
      const shiver = Math.sin(elapsedSec * 16) * 3.5;
      const shrinkPhase = (Math.sin(elapsedSec * 1.8) + 1) / 2;
      const scale = 0.86 - shrinkPhase * 0.08;
      return {
        offsetX: shiver,
        offsetY: 14 + shrinkPhase * 8,
        rotationDeg: Math.sin(elapsedSec * 10) * 2.5,
        scaleX: scale,
        scaleY: scale,
        saturation: 0.85,
      };
    }
  }
}

export function createKidEpisodeRecord(params: {
  feeling: KidFeelingId;
  parts: CharacterParts;
  story: KidStoryId;
  drawingDataUrl: string | null;
  now?: number;
}): KidEpisode {
  const ts = params.now ?? Date.now();
  const date = new Date(ts).toISOString().slice(0, 10);
  return {
    id: `kid-ep-${ts}`,
    feeling: params.feeling,
    parts: { ...params.parts },
    story: params.story,
    drawingDataUrl: params.drawingDataUrl,
    createdAt: date,
    timestamp: ts,
    isSeeded: false,
  };
}

export function countFeelingsAcrossEpisodes(episodes: KidEpisode[]): Record<KidFeelingId, number> {
  const counts: Record<KidFeelingId, number> = {
    happy: 0,
    sad: 0,
    angry: 0,
    scared: 0,
  };
  for (const ep of episodes) {
    if (ep.feeling in counts) {
      counts[ep.feeling] += 1;
    }
  }
  return counts;
}

export function createDefaultKidStudioDraft(): KidStudioDraft {
  return {
    screen: 'feeling',
    feeling: 'happy',
    hasPickedFeeling: false,
    parts: { ...DEFAULT_PARTS },
    activeCategory: 'body',
    drawingDataUrl: null,
    story: 'gets-hug',
  };
}

export function hasActiveKidDraft(draft: KidStudioDraft): boolean {
  if (draft.screen !== 'feeling' && draft.screen !== 'gallery') return true;
  if (draft.hasPickedFeeling) return true;
  if (draft.drawingDataUrl !== null) return true;
  const partsChanged =
    draft.parts.body !== DEFAULT_PARTS.body ||
    draft.parts.eyes !== DEFAULT_PARTS.eyes ||
    draft.parts.mouth !== DEFAULT_PARTS.mouth ||
    draft.parts.arms !== DEFAULT_PARTS.arms ||
    draft.parts.hat !== DEFAULT_PARTS.hat;
  return partsChanged;
}
