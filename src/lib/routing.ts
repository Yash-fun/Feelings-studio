import type { AppView } from '../types/studio';

export interface PageSeoMeta {
  title: string;
  description: string;
}

const ROUTE_TO_PATH: Record<Exclude<AppView, 'not-found'>, string> = {
  landing: '/',
  'kid-studio': '/kids-studio',
  'play-learn': '/play-learn',
  'music-room': '/music-room',
  'film-room': '/film-room',
  layers: '/layers',
  animate: '/animate',
  game: '/game',
  studio: '/camera-studio',
  gallery: '/gallery',
  therapist: '/therapist',
  workspace: '/workspace',
};

const PATH_TO_ROUTE: Record<string, AppView> = {
  '/': 'landing',
  '/index.html': 'landing',
  '/kids-studio': 'kid-studio',
  '/play-learn': 'play-learn',
  '/music-room': 'music-room',
  '/film-room': 'film-room',
  '/layers': 'layers',
  '/animate': 'animate',
  '/game': 'game',
  '/camera-studio': 'studio',
  '/gallery': 'gallery',
  '/therapist': 'therapist',
  '/workspace': 'workspace',
};

export function getRawBaseUrl(): string {
  const metaEnv = (import.meta as unknown as { env?: { BASE_URL?: string } })?.env;
  const raw = metaEnv?.BASE_URL;
  return typeof raw === 'string' && raw.length > 0 ? raw : '/';
}

export function getRouterBasePrefix(
  rawBase = getRawBaseUrl(),
  moduleUrl = typeof import.meta !== 'undefined' ? import.meta.url : ''
): string {
  if (rawBase && rawBase !== '/' && rawBase !== './' && rawBase !== '.') {
    const stripped = rawBase.replace(/\/+$/, '');
    if (stripped.startsWith('/')) return stripped;
  }

  // When built with base: './', extract mount subpath from ".../assets/index-*.js"
  if (moduleUrl && moduleUrl.includes('/assets/')) {
    try {
      const pathname = new URL(moduleUrl).pathname;
      const beforeAssets = pathname.split('/assets/')[0] ?? '';
      return beforeAssets === '/' ? '' : beforeAssets.replace(/\/+$/, '');
    } catch {
      return '';
    }
  }

  return '';
}

export function resolveAppAssetPath(
  assetPath: string,
  rawBase = getRawBaseUrl(),
  basePrefix = getRouterBasePrefix(rawBase)
): string {
  const cleanAsset = assetPath.replace(/^\/+/, '');
  if (basePrefix) return `${basePrefix}/${cleanAsset}`;
  if (!rawBase || rawBase === '/') return `/${cleanAsset}`;
  if (rawBase === '.' || rawBase === './') return `./${cleanAsset}`;
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${normalizedBase}${cleanAsset}`;
}

export function normalizePathname(pathname: string, basePrefix = getRouterBasePrefix()): string {
  let trimmed = pathname.trim();
  if (basePrefix && (trimmed === basePrefix || trimmed.startsWith(`${basePrefix}/`))) {
    trimmed = trimmed.slice(basePrefix.length) || '/';
  }
  if (!trimmed || trimmed === '/') return '/';
  return trimmed.replace(/\/+$/, '') || '/';
}

export function resolveViewFromPath(
  pathname: string,
  basePrefix = getRouterBasePrefix()
): AppView {
  const normalized = normalizePathname(pathname, basePrefix);
  return PATH_TO_ROUTE[normalized] ?? 'not-found';
}

export function getPathForView(view: Exclude<AppView, 'not-found'>): string {
  return ROUTE_TO_PATH[view];
}

export function getHrefForView(
  view: Exclude<AppView, 'not-found'>,
  basePrefix = getRouterBasePrefix()
): string {
  const route = ROUTE_TO_PATH[view];
  if (!basePrefix) return route;
  return route === '/' ? `${basePrefix}/` : `${basePrefix}${route}`;
}

export function getPageSeoMeta(view: AppView): PageSeoMeta {
  switch (view) {
    case 'landing':
      return {
        title: 'Feelings Studio — Picture-First Emotion & Stop-Motion',
        description:
          'Explore feelings through picture-first character play, music recording, clay and Lego stop-motion filming, editable SVG layers, and therapist tracking.',
      };
    case 'kid-studio':
      return {
        title: 'Kids Picture Studio — Feelings Studio',
        description:
          'A calm, zero-reading 6-screen studio where children pick feelings, snap together characters, draw, animate, and save gold-star episodes.',
      };
    case 'play-learn':
      return {
        title: 'Play & Learn Feelings Games — Feelings Studio',
        description:
          'Gentle stress-free feelings games for children: How Does Teddy Feel?, Feeling Faces Match, and Calm Bubble Breathing with a filling Star Jar.',
      };
    case 'music-room':
      return {
        title: 'Music Room — Sing, Tap & Dance — Feelings Studio',
        description:
          'A picture-first kids Music Room for singing with voice effects, tapping animal and instrument sound pads, and dancing with your character.',
      };
    case 'film-room':
      return {
        title: 'Film Room — Toys, Puppets & Movies — Feelings Studio',
        description:
          'A picture-first kids Film Room for filming toys, stop-motion with onion skin, puppet shows, and drawing movies with stickers.',
      };
    case 'layers':
      return {
        title: 'Editable SVG Layers Studio — Feelings Studio',
        description:
          'Generate and edit multi-layer vector scenes with toggleable groups, z-order controls, live text editing, recoloring, and SQL cloud saving.',
      };
    case 'animate':
      return {
        title: 'Animate Images Studio — Feelings Studio',
        description:
          'Bring character drawings and photos to life into 16:9 or 9:16 videos with Omni Flash AI and instant motion studio rendering.',
      };
    case 'game':
      return {
        title: 'Clay Garden Dash — 2D Arcade Game — Feelings Studio',
        description:
          'Guide your clay companion through a joyful side-scrolling garden, collect feeling stars, dodge rolling golems, and save high scores.',
      };
    case 'studio':
      return {
        title: 'Camera Stop-Motion Studio — Feelings Studio',
        description:
          'Film clay and Lego characters frame by frame with live onion-skinning, voice-over recording, and mood music directly in your browser.',
      };
    case 'gallery':
      return {
        title: 'Our Feelings, Season 1 Gallery — Feelings Studio',
        description:
          'Watch completed clay and Lego stop-motion episodes, launch Premiere Night Mode, and print guardian take-home QR cards.',
      };
    case 'therapist':
      return {
        title: 'Therapist & Parent Hub — Feelings Studio',
        description:
          'Track active time on task, redirect prompts, and emotional learning separately with child safety controls and authenticated cloud sync.',
      };
    case 'workspace':
      return {
        title: 'Cloud Workspace & Plans — Feelings Studio',
        description:
          'Search every studio module, compare tactile and cloud therapy workflows, and explore starter, therapist, and clinic workspace plans.',
      };
    case 'not-found':
      return {
        title: 'Page Not Found (404) — Feelings Studio',
        description:
          'The Feelings Studio page you requested could not be found. Return to the main front page or launch Kids Picture Studio.',
      };
  }
}
