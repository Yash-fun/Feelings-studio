import type { AppView } from '../types/studio';

export interface WorkspaceCommandItem {
  id: string;
  title: string;
  sectionLabel: string;
  description: string;
  shortcut: string;
  targetView: Exclude<AppView, 'not-found'>;
  keywords: string[];
}

export interface WorkflowComparisonItem {
  aspect: string;
  manualWorkflow: string;
  cloudWorkspace: string;
}

export interface PricingTier {
  id: 'starter' | 'therapist' | 'clinic';
  name: string;
  tagline: string;
  monthlyPriceUsd: number;
  annualMonthlyPriceUsd: number;
  highlighted?: boolean;
  ctaLabel: string;
  features: string[];
}

export type BillingCycle = 'monthly' | 'annual';

export const WORKSPACE_COMMANDS: WorkspaceCommandItem[] = [
  {
    id: 'cmd-play-learn',
    title: 'Play & Learn Feelings Games',
    sectionLabel: 'Therapy Games',
    description: 'Launch How Does Teddy Feel?, Feeling Faces Match, and Bubble Breathing.',
    shortcut: 'G P',
    targetView: 'play-learn',
    keywords: ['teddy', 'faces', 'match', 'bubble', 'breathing', 'star jar', 'feelings', 'games'],
  },
  {
    id: 'cmd-kid-studio',
    title: 'Kids Picture Studio',
    sectionLabel: 'Child Studio',
    description: 'Zero-reading 6-screen character builder, drawing pad, and story creator.',
    shortcut: 'G K',
    targetView: 'kid-studio',
    keywords: ['character', 'builder', 'draw', 'story', 'feelings', 'kids'],
  },
  {
    id: 'cmd-play-clay',
    title: 'Play Clay Garden',
    sectionLabel: 'Movement & Focus',
    description: 'Guide your clay character through the meadow to gather 25 stars.',
    shortcut: 'G C',
    targetView: 'game',
    keywords: ['clay', 'game', 'stars', 'jump', 'garden', 'arcade'],
  },
  {
    id: 'cmd-music-room',
    title: 'Kids Music Room',
    sectionLabel: 'Audio & Rhythm',
    description: 'Tap animal sound pads, sing with gentle voice effects, and dance.',
    shortcut: 'G M',
    targetView: 'music-room',
    keywords: ['music', 'sound', 'pads', 'sing', 'dance', 'drum'],
  },
  {
    id: 'cmd-layers',
    title: 'Editable SVG Layers Studio',
    sectionLabel: 'Vector Cloud',
    description: 'Generate, reorder, recolor, and save layered vector scenes to SQL.',
    shortcut: 'G L',
    targetView: 'layers',
    keywords: ['svg', 'layers', 'vector', 'design', 'recolor', 'sql'],
  },
  {
    id: 'cmd-animate',
    title: 'Animate Image to Video',
    sectionLabel: 'Motion Studio',
    description: 'Turn character art into 16:9 or 9:16 looping clips in the browser.',
    shortcut: 'G A',
    targetView: 'animate',
    keywords: ['animate', 'video', 'motion', 'loop', 'export'],
  },
  {
    id: 'cmd-camera',
    title: 'Camera Stop-Motion Studio',
    sectionLabel: 'Tabletop Capture',
    description: 'Onion-skin browser camera capture for real clay and Duplo bricks.',
    shortcut: 'G S',
    targetView: 'studio',
    keywords: ['camera', 'stop motion', 'onion skin', 'clay', 'duplo', 'frames'],
  },
  {
    id: 'cmd-therapist',
    title: 'Therapist & Parent Hub',
    sectionLabel: 'Measurement & Sync',
    description: 'Review time on task, prompt counts, Kids Space lock, and cloud backup.',
    shortcut: 'G T',
    targetView: 'therapist',
    keywords: ['therapist', 'parent', 'metrics', 'prompts', 'cloud', 'login', 'baseline'],
  },
];

export const WORKFLOW_COMPARISON: WorkflowComparisonItem[] = [
  {
    aspect: 'Emotion Practice Setup',
    manualWorkflow: 'Printed flashcards & separate timers scattered across desks.',
    cloudWorkspace: 'Play & Learn games + Star Jar + calm bubble break in one click.',
  },
  {
    aspect: 'Difficulty & Pacing',
    manualWorkflow: 'Fixed paper decks or stressful countdowns that overwhelm children.',
    cloudWorkspace: 'Therapist-controlled 2, 3, or 4 item steps with zero failure screens.',
  },
  {
    aspect: 'Session Notes & Metrics',
    manualWorkflow: 'Manual tally sheets rewritten after each 40-minute session.',
    cloudWorkspace: 'Automatic plays, taps, time-on-task, and +1 prompt logs ready to compare.',
  },
  {
    aspect: 'Privacy & Storage',
    manualWorkflow: 'Photos trapped on one tablet or uploaded to generic cloud drives.',
    cloudWorkspace: 'Hands-only capture stored locally first, with encrypted adult cloud sync.',
  },
];

export const WORKSPACE_PRICING_TIERS: PricingTier[] = [
  {
    id: 'starter',
    name: 'Starter Workshop',
    tagline: 'For families and solo therapists trying tactile play offline.',
    monthlyPriceUsd: 0,
    annualMonthlyPriceUsd: 0,
    ctaLabel: 'Start Free on Device',
    features: [
      'Play & Learn: Teddy, Faces Match, Calm Bubble',
      'Kids Picture Studio, Music Room & Film Room',
      '100% local browser IndexedDB & Star Jar saves',
      'Zero child face uploads or ads',
    ],
  },
  {
    id: 'therapist',
    name: 'Therapist Cloud',
    tagline: 'Synced session tracking across rooms and caseloads.',
    monthlyPriceUsd: 19,
    annualMonthlyPriceUsd: 15,
    highlighted: true,
    ctaLabel: 'Choose Therapist Cloud',
    features: [
      'Everything in Starter Workshop',
      'Cloud-synced baseline vs. pilot reports',
      'Multi-child caseload folders & Kids Space lock',
      'PostgreSQL SVG Layer saves & PDF exports',
    ],
  },
  {
    id: 'clinic',
    name: 'Clinic & School',
    tagline: 'Shared workspaces for multi-therapist classrooms and clinics.',
    monthlyPriceUsd: 49,
    annualMonthlyPriceUsd: 39,
    ctaLabel: 'Choose Clinic & School',
    features: [
      'Unlimited shared therapy seats & tablets',
      'Unified team Star Jar & reward presets',
      'Priority onboarding & printable family QR cards',
      'Role-based access & guardian consent logs',
    ],
  },
];

export function filterWorkspaceCommands(query: string): WorkspaceCommandItem[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return WORKSPACE_COMMANDS;

  const terms = normalized.split(/\s+/).filter(Boolean);
  return WORKSPACE_COMMANDS.filter((item) => {
    const haystack = [
      item.title,
      item.sectionLabel,
      item.description,
      ...item.keywords,
    ]
      .join(' ')
      .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}

export function getTierDisplayPrice(tier: PricingTier, billing: BillingCycle): number {
  return billing === 'annual' ? tier.annualMonthlyPriceUsd : tier.monthlyPriceUsd;
}
