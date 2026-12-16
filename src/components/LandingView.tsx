import { ArrowRight, Play, ShieldCheck, BarChart3, FileText } from 'lucide-react';
import type { AppView, ChildRoleId, EpisodeMetadata } from '../types/studio';
import { ROLES, getFeelingMeta } from '../lib/studioLogic';
import { kidAudio } from '../lib/kidAudio';
import { ResilientImage } from './ResilientImage';
import { MusicStageNoteSvg } from './MusicIllustrations';
import { ClapperBoardSvg } from './FilmIllustrations';
import { FeelingFaceSvg, GoldStarSvg } from './KidIllustrations';
import { CloudWorkspaceSection } from './CloudWorkspaceSection';
import { resolveAppAssetPath } from '../lib/routing';

interface LandingViewProps {
  episodes: EpisodeMetadata[];
  hasActiveKidDraft?: boolean;
  onNavigate: (view: Exclude<AppView, 'not-found'>) => void;
  onStartWithRole: (role: ChildRoleId) => void;
  onWatchEpisode: (episode: EpisodeMetadata) => void;
}

const SESSION_STEPS = [
  {
    number: '01',
    title: 'Pick',
    duration: '3 min',
    description:
      'Choose a feeling card (happy, sad, angry, or scared) and match it with a plain chart paper backdrop.',
  },
  {
    number: '02',
    title: 'Build',
    duration: '10 min',
    description:
      'Shape a character from soft non-toxic clay or chunky Duplo bricks. There is no wrong shape and no fear of failing.',
  },
  {
    number: '03',
    title: 'Plan',
    duration: '3 min',
    description:
      'Pick one picture prompt card—such as losing a toy or hearing a loud noise—to give freedom a clear, calming frame.',
  },
  {
    number: '04',
    title: 'Film',
    duration: '10 min',
    description:
      'Move the character a tiny step, line up with the faint onion-skin guide, and press the oversized capture button.',
  },
  {
    number: '05',
    title: 'Watch',
    duration: '5 min',
    description:
      'Play back the 6 to 8 fps stop-motion clip with the child’s own recorded voice-over and mood music.',
  },
  {
    number: '06',
    title: 'Talk',
    duration: '5 min',
    description:
      'Ask one simple question: “How does your character feel?” The film is the reward; this conversation is the learning.',
  },
];

const PHYSICAL_KIT = [
  {
    item: 'Large Duplo-style blocks',
    why: 'Easy grip for small or developing hands; safer and less frustrating.',
  },
  {
    item: 'Non-toxic air-dry clay or play dough',
    why: 'Sensory and forgiving—every shape becomes a character.',
  },
  {
    item: 'Phone or tablet on a simple stand',
    why: 'One steady device per group keeps shots aligned without shaking.',
  },
  {
    item: 'Plain chart paper & steady desk lamp',
    why: 'Clean mood colours and even light prevent flickering frames.',
  },
];

export function LandingView({
  episodes,
  hasActiveKidDraft = false,
  onNavigate,
  onStartWithRole,
  onWatchEpisode,
}: LandingViewProps) {
  const featuredEpisode = episodes[0];

  return (
    <div className="bg-[#FAFAFB] text-[#111318]">
      {/* Section 1: Expressive Brand-Led Hero */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between">
            <div>
              <p className="text-sm font-medium text-[#1D4ED8] mb-5">
                Tactile Stop-Motion & Music Workshop · Our Feelings, Season 1
              </p>
              <h1
                className="font-display font-bold tracking-[-0.03em] text-[#111318] leading-[1.06] text-balance"
                style={{ fontSize: 'clamp(2.5rem, 4.4vw, 4.1rem)' }}
              >
                Shape a character. Film a feeling.
              </h1>
              <p className="mt-6 text-lg text-[#4B5563] leading-relaxed max-w-[54ch]">
                Feelings Studio turns Lego, air-dry clay, picture-first music play, and a browser
                camera into a calm creative studio. Children lead every frame and song while
                therapists quietly track engagement—entirely offline on your device.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('kid-studio')}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 text-base font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] active:scale-[0.99] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {hasActiveKidDraft ? 'Resume Kids Picture Studio' : 'Open Kids Picture Studio'}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('studio')}
                  className="inline-flex items-center gap-2 px-5 py-3.5 text-base font-semibold text-[#111318] bg-white border border-[#D1D5DB] rounded-xl hover:bg-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                  Camera Stop-Motion
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4 text-sm font-semibold text-[#1D4ED8]">
                <button
                  type="button"
                  onClick={() => onNavigate('layers')}
                  className="hover:underline cursor-pointer"
                >
                  Editable SVG Layers →
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('animate')}
                  className="hover:underline cursor-pointer"
                >
                  Animate Image to Video →
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('workspace')}
                  className="hover:underline cursor-pointer"
                >
                  Cloud Workspace & Plans →
                </button>
              </div>

              {/* Simple Picture-First Direct Launch Row for Kids (Tap any big picture to play!) */}
              <div
                data-testid="landing-kids-direct-strip"
                className="mt-7 space-y-2.5"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                  For Kids · Tap a Picture to Play
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <button
                    type="button"
                    data-testid="landing-play-clay-card"
                    onClick={() => {
                      kidAudio.tapAndSpeak('Play Clay!', 600);
                      onNavigate('game');
                    }}
                    aria-label="Open Play Clay: jump, dash, and collect 25 feeling stars"
                    className="p-3.5 sm:p-4 rounded-2xl bg-[#ECFDF5] border-2 border-[#6EE7B7] hover:border-[#059669] flex flex-col items-center justify-center gap-2 text-center active:scale-95 transition-all cursor-pointer group shadow-xs"
                  >
                    <svg viewBox="0 0 120 120" className="w-16 h-16 sm:w-20 sm:h-20 transition-transform duration-200 group-hover:scale-105" aria-hidden="true">
                      <rect x="6" y="6" width="108" height="108" rx="22" fill="#D1FAE5" />
                      <path d="M6 88 Q60 68 114 88 L114 106 Q114 114 106 114 L14 114 Q6 114 6 106 Z" fill="#22C55E" />
                      <circle cx="48" cy="70" r="22" fill="#FB923C" stroke="#9A3412" strokeWidth="4" />
                      <ellipse cx="42" cy="57" rx="7" ry="3.5" fill="#FFFFFF" opacity="0.45" />
                      <circle cx="43" cy="65" r="3" fill="#111318" />
                      <circle cx="55" cy="65" r="3" fill="#111318" />
                      <path d="M41 75 Q49 82 57 75" fill="none" stroke="#7C2D12" strokeWidth="3" strokeLinecap="round" />
                      <polygon
                        points="88,26 92,37 103,37 94,44 97,55 88,48 79,55 82,44 73,37 84,37"
                        fill="#FACC15"
                        stroke="#92400E"
                        strokeWidth="2.5"
                      />
                    </svg>
                    <span className="font-display text-sm font-bold text-[#065F46] leading-tight">
                      Play Clay
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="landing-kids-studio-card"
                    onClick={() => {
                      kidAudio.tapAndSpeak('Kids Studio!', 540);
                      onNavigate('kid-studio');
                    }}
                    aria-label={
                      hasActiveKidDraft
                        ? 'Resume Kids Picture Studio'
                        : 'Open Kids Picture Studio'
                    }
                    className="p-3.5 sm:p-4 rounded-2xl bg-[#EFF6FF] border-2 border-[#BFDBFE] hover:border-[#2563EB] flex flex-col items-center justify-center gap-2 text-center active:scale-95 transition-all cursor-pointer group"
                  >
                    <FeelingFaceSvg
                      feeling="happy"
                      className="w-16 h-16 sm:w-20 sm:h-20 transition-transform duration-200 group-hover:scale-105"
                    />
                    <span className="font-display text-sm font-bold text-[#111318] leading-tight">
                      {hasActiveKidDraft ? 'My Friend' : 'Build Friend'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="landing-music-room-card"
                    onClick={() => {
                      kidAudio.tapAndSpeak('Music Room!', 560);
                      onNavigate('music-room');
                    }}
                    aria-label="Open Music Room: sing, tap sound pads, and dance"
                    className="p-3.5 sm:p-4 rounded-2xl bg-[#FFFBEB] border-2 border-[#FDE68A] hover:border-[#F59E0B] flex flex-col items-center justify-center gap-2 text-center active:scale-95 transition-all cursor-pointer group"
                  >
                    <MusicStageNoteSvg className="w-16 h-16 sm:w-20 sm:h-20 transition-transform duration-200 group-hover:scale-105" />
                    <span className="font-display text-sm font-bold text-[#111318] leading-tight">
                      Music Room
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="landing-film-room-card"
                    onClick={() => {
                      kidAudio.tapAndSpeak('Film Room!', 580);
                      onNavigate('film-room');
                    }}
                    aria-label="Open Film Room: film toys, stop-motion, puppets, and drawing movies"
                    className="p-3.5 sm:p-4 rounded-2xl bg-[#FFF1F2] border-2 border-[#FECDD3] hover:border-[#E11D48] flex flex-col items-center justify-center gap-2 text-center active:scale-95 transition-all cursor-pointer group"
                  >
                    <ClapperBoardSvg className="w-16 h-16 sm:w-20 sm:h-20 transition-transform duration-200 group-hover:scale-105" />
                    <span className="font-display text-sm font-bold text-[#111318] leading-tight">
                      Film Room
                    </span>
                  </button>
                </div>

                {/* Single Prominent Play & Learn Picture Entry on Home */}
                <button
                  type="button"
                  data-testid="landing-play-learn-card"
                  onClick={() => {
                    kidAudio.tapAndSpeak('Play and Learn!', 570);
                    onNavigate('play-learn');
                  }}
                  aria-label="Open Play and Learn: Teddy feelings, Feeling Faces Match, and Calm Bubble Breathing"
                  className="w-full p-4 rounded-2xl bg-gradient-to-r from-[#FFFBEB] via-[#FEF3C7] to-[#ECFDF5] border-2 border-[#FCD34D] hover:border-[#D97706] flex items-center justify-between gap-4 text-left active:scale-[0.99] transition-all cursor-pointer group shadow-xs"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-14 h-14 rounded-2xl bg-white border border-[#FDE68A] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                      <GoldStarSvg className="w-10 h-10" />
                    </div>
                    <div className="min-w-0">
                      <span className="block font-display text-base font-bold text-[#78350F]">
                        Play & Learn Feelings Games
                      </span>
                      <span className="block text-xs text-[#92400E] mt-0.5 truncate">
                        Teddy Story · Faces Match · Calm Bubble & Star Jar
                      </span>
                    </div>
                  </div>
                  <ArrowRight className="w-5 h-5 text-[#B45309] shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </button>
              </div>
            </div>

            <p className="mt-8 pt-6 border-t border-[#E5E7EB] text-xs text-[#6B7280] leading-relaxed max-w-[56ch]">
              Hands, clay, Lego, and on-device voice play—no faces filmed and no recordings
              uploaded. Designed as a creative prototype to support therapy, not a clinical
              treatment.
            </p>
          </div>

          <div className="lg:col-span-6 flex">
            <button
              type="button"
              onClick={() => {
                kidAudio.playPop(540);
                onNavigate('kid-studio');
              }}
              data-testid="hero-kids-studio-image"
              aria-label={
                hasActiveKidDraft
                  ? 'Tap picture to resume Kids Picture Studio'
                  : 'Tap picture to open Kids Picture Studio'
              }
              className="group relative block text-left w-full rounded-2xl overflow-hidden border border-[#E5E7EB] hover:border-[#1D4ED8] bg-[#F3F4F6] min-h-[300px] lg:h-full cursor-pointer active:scale-[0.99] transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1D4ED8]/35"
            >
              <ResilientImage
                src={resolveAppAssetPath('/src/assets/images/hero_clay_stage_1797327773143.jpg')}
                alt="Child hands positioning a handmade yellow clay figurine next to colourful Duplo blocks on cobalt chart paper in front of a wooden tablet stand"
                fallbackTitle="Tabletop clay & Duplo stop-motion stage"
                loading="eager"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-6 pt-16 text-white">
                <p className="text-xs text-white/80">
                  Hands-Only Framing · Cobalt Chart Paper Backdrop · 7 fps Browser Capture
                </p>
                <p className="mt-1 font-display text-lg font-semibold">
                  Zero extra apps required—onion skinning runs directly in your browser.
                </p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#93C5FD] group-hover:text-white transition-colors">
                  {hasActiveKidDraft
                    ? 'Tap picture to resume Kids Studio'
                    : 'Tap picture to enter Kids Studio'}
                  <ArrowRight
                    className="w-4 h-4 transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* Full-width 4-column summary strip below hero split */}
        <div className="mt-12 pt-8 border-t border-[#E5E7EB] grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#111318] tabular-nums">
              30–40 min
            </p>
            <p className="mt-1.5 text-sm text-[#525866]">
              Structured 6-step session from Pick to Talk
            </p>
          </div>
          <div>
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#111318] tabular-nums">
              6–8 fps
            </p>
            <p className="mt-1.5 text-sm text-[#525866]">
              Instant canvas playback with onion-skin alignment
            </p>
          </div>
          <div>
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#111318] tabular-nums">
              4 Roles
            </p>
            <p className="mt-1.5 text-sm text-[#525866]">
              Builder, Camera, Voice Actor, or Director
            </p>
          </div>
          <div>
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#111318] tabular-nums">
              100% Local
            </p>
            <p className="mt-1.5 text-sm text-[#525866]">
              Stored on-device via IndexedDB; nothing shared publicly
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Expressive Visual Showcase (Asymmetric Bento) */}
      <section className="bg-white border-y border-[#E5E7EB]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 lg:py-24">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#1D4ED8] mb-3">
              Built for small hands and big stories
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111318] text-balance">
              Everything needed to film, narrate, and celebrate inside one calm hub.
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Marquee Feature 1 */}
            <article className="lg:col-span-7 rounded-2xl border border-[#E5E7EB] overflow-hidden bg-[#FAFAFB] flex flex-col">
              <div className="aspect-[16/10] w-full overflow-hidden bg-[#F3F4F6]">
                <ResilientImage
                  src={resolveAppAssetPath('/src/assets/images/showcase_onion_skin_1797327772069.jpg')}
                  alt="Handmade coral clay creature stepping across numbered Duplo bricks on sunlit yellow paper"
                  fallbackTitle="Onion-skin stop-motion guidance"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-7 sm:p-8 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-[#525866]">
                    01. Camera Capture · Onion Skinning · Tabletop Practice Mode
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-bold text-[#111318]">
                    See the last frame faintly before you move the clay.
                  </h3>
                  <p className="mt-3 text-[15px] text-[#4B5563] leading-relaxed">
                    Stop-motion asks for tiny, careful movements. Our live onion-skin overlay keeps
                    the previous photo softly visible over the camera feed, paired with one huge
                    low-text capture button that a child or helper can press with confidence.
                  </p>
                </div>
                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => onNavigate('studio')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer"
                  >
                    Try live camera or tabletop stage
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>

            {/* Marquee Feature 2 */}
            <article className="lg:col-span-5 rounded-2xl border border-[#E5E7EB] overflow-hidden bg-[#FAFAFB] flex flex-col">
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3F4F6]">
                <ResilientImage
                  src={resolveAppAssetPath('/src/assets/images/showcase_docu_series_1797327772341.jpg')}
                  alt="Handmade clay turtle and clay bear standing next to a colourful Duplo bridge on sky-blue chart paper"
                  fallbackTitle="Our Feelings, Season 1 Gallery"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-7 sm:p-8 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-[#525866]">
                    02. Docu-Series Wall · Voice-Over · Parent QR Cards
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-bold text-[#111318]">
                    Our Feelings, Season 1.
                  </h3>
                  <p className="mt-3 text-[15px] text-[#4B5563] leading-relaxed">
                    Every 20-to-40-second clip joins a growing gallery wall with templates like
                    “Meet my character” and “How I helped a friend”—ready for family premiere nights.
                  </p>
                </div>
                {featuredEpisode && (
                  <div className="mt-6 pt-5 border-t border-[#E5E7EB] flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs text-[#6B7280] truncate">
                        Episode {featuredEpisode.episodeNumber} ·{' '}
                        {getFeelingMeta(featuredEpisode.feeling).label}
                      </p>
                      <p className="text-sm font-semibold text-[#111318] truncate">
                        {featuredEpisode.title}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onWatchEpisode(featuredEpisode)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#111318] bg-white border border-[#D1D5DB] rounded-lg hover:bg-[#F3F4F6] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                      Play Clip
                    </button>
                  </div>
                )}
              </div>
            </article>

            {/* Wide Feature 3: Physical Kit + Browser Companion */}
            <article className="lg:col-span-12 rounded-2xl border border-[#E5E7EB] overflow-hidden bg-white grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-5 bg-[#F3F4F6] min-h-[260px]">
                <ResilientImage
                  src={resolveAppAssetPath('/src/assets/images/showcase_therapist_kit_1797327774717.jpg')}
                  alt="Overhead view of an organized tactile kit with Duplo blocks, clay balls, rolled chart paper, wooden phone tripod, and warm lamp"
                  fallbackTitle="Physical classroom starter kit"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-center">
                <p className="text-xs font-medium text-[#525866]">
                  03. Physical Ready-Kit · Low Cost · School-Friendly
                </p>
                <h3 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#111318]">
                  Start with materials your classroom already has.
                </h3>
                <p className="mt-3 text-[15px] text-[#4B5563] leading-relaxed max-w-[60ch]">
                  Clay and Lego take a little setup, so keeping a dedicated ready-kit removes
                  friction. A cardboard box with a cut-out works just as well as a tripod.
                </p>
                <dl className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 pt-6 border-t border-[#E5E7EB]">
                  {PHYSICAL_KIT.map((entry) => (
                    <div key={entry.item}>
                      <dt className="text-sm font-semibold text-[#111318]">{entry.item}</dt>
                      <dd className="mt-1 text-sm text-[#525866] leading-relaxed">{entry.why}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Section 3: Structured 6-Step Session & Role Choice */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 lg:py-24">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#1D4ED8] mb-3">
              Choice inside a clear frame
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111318] text-balance">
              One 30-to-40-minute session, paced for steady attention.
            </h2>
          </div>
          <p className="text-sm text-[#525866] max-w-md leading-relaxed">
            Total blank-page freedom can lose children. Offering structured choices—a feeling card,
            a backdrop colour, and a clear role—reduces anxiety while keeping the child in control.
          </p>
        </div>

        <ol className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10 border-t border-[#E5E7EB] pt-10">
          {SESSION_STEPS.map((step) => (
            <li key={step.number} className="flex flex-col">
              <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-[#E5E7EB]">
                <h3 className="font-display text-xl font-bold text-[#111318]">
                  <span className="font-mono text-sm font-medium text-[#1D4ED8] mr-2.5 tabular-nums">
                    {step.number}.
                  </span>
                  {step.title}
                </h3>
                <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                  {step.duration}
                </span>
              </div>
              <p className="mt-3.5 text-sm text-[#4B5563] leading-relaxed">{step.description}</p>
            </li>
          ))}
        </ol>

        {/* Interactive Role Selector Strip */}
        <div className="mt-16 pt-12 border-t border-[#E5E7EB]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h3 className="font-display text-2xl font-bold text-[#111318]">
                Every child gets a role
              </h3>
              <p className="mt-1.5 text-sm text-[#525866]">
                Select a job below to launch the studio pre-configured for that role.
              </p>
            </div>
          </div>

          <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {ROLES.map((role) => (
              <button
                key={role.id}
                type="button"
                onClick={() => onStartWithRole(role.id)}
                className="group text-left p-6 rounded-xl bg-white border border-[#E5E7EB] hover:border-[#1D4ED8] transition-colors flex flex-col justify-between cursor-pointer"
              >
                <div>
                  <span className="font-display text-lg font-bold text-[#111318] group-hover:text-[#1D4ED8] transition-colors">
                    {role.label}
                  </span>
                  <p className="mt-2 text-sm text-[#525866] leading-relaxed">{role.summary}</p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8]">
                  Start as {role.label}
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Section 4: Therapist Measurement & Privacy Safeguards */}
      <section className="bg-white border-t border-[#E5E7EB]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-6">
            <div className="flex items-center gap-2 text-sm font-medium text-[#1D4ED8]">
              <BarChart3 className="w-4 h-4" aria-hidden="true" />
              <span>Measure Engagement & Learning Separately</span>
            </div>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#111318] text-balance">
              Compare before and after with one-tap session metrics.
            </h2>
            <p className="mt-4 text-[15px] text-[#4B5563] leading-relaxed">
              Research supports structured art-based sessions for attention span, while stop-motion
              itself is a new pilot to test. The Therapist Hub records four clear signals without
              pulling attention away from the child:
            </p>
            <ul className="mt-6 space-y-3 text-sm text-[#374151]">
              <li className="flex justify-between gap-4 py-2.5 border-b border-[#F1F3F5]">
                <span className="font-semibold text-[#111318]">Time on task</span>
                <span className="text-[#525866] text-right">Minutes actively building or filming</span>
              </li>
              <li className="flex justify-between gap-4 py-2.5 border-b border-[#F1F3F5]">
                <span className="font-semibold text-[#111318]">Therapist prompts</span>
                <span className="text-[#525866] text-right">One-tap counter for each redirect</span>
              </li>
              <li className="flex justify-between gap-4 py-2.5 border-b border-[#F1F3F5]">
                <span className="font-semibold text-[#111318]">Creative output</span>
                <span className="text-[#525866] text-right">Frames and episodes completed per session</span>
              </li>
              <li className="flex justify-between gap-4 py-2.5">
                <span className="font-semibold text-[#111318]">Emotional learning</span>
                <span className="text-[#525866] text-right">Can the child name the character’s feeling?</span>
              </li>
            </ul>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('therapist')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#111318] rounded-lg hover:bg-[#272A34] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Therapist Dashboard
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <a
                href={resolveAppAssetPath('/Feelings-Studio-Project-Report.pdf')}
                download="Feelings-Studio-Project-Report.pdf"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#111318] bg-white border border-[#D1D5DB] rounded-lg hover:bg-[#F3F4F6] transition-colors whitespace-nowrap shrink-0"
              >
                <FileText className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                Download Project Report (PDF)
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 lg:pl-8 lg:border-l border-[#E5E7EB] flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-[#111318]">
                <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                <span>Privacy, Consent & Pilot Transparency</span>
              </div>
              <h3 className="mt-3 font-display text-2xl font-bold text-[#111318]">
                Safe by construction from the first frame.
              </h3>
              <dl className="mt-6 space-y-5">
                <div>
                  <dt className="text-sm font-semibold text-[#111318]">
                    Film hands, clay, and Lego—never faces
                  </dt>
                  <dd className="mt-1 text-sm text-[#525866] leading-relaxed">
                    Top-down or tabletop framing protects the child’s identity and keeps guardian
                    consent simple and reassuring.
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-semibold text-[#111318]">
                    Guardian consent before saving
                  </dt>
                  <dd className="mt-1 text-sm text-[#525866] leading-relaxed">
                    Every episode requires explicit parent or guardian consent initials before it is
                    saved to the browser’s local IndexedDB storage. Nothing is uploaded or shared
                    publicly by default.
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-semibold text-[#111318]">
                    Honest prototype scope
                  </dt>
                  <dd className="mt-1 text-sm text-[#525866] leading-relaxed">
                    Feelings Studio is a creative pilot prototype that supports guided therapy
                    activities—it does not diagnose, cure, or replace clinical therapy.
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Cloud Workspace Command Search, Workflow Comparison & Pricing */}
      <CloudWorkspaceSection onNavigate={onNavigate} />
    </div>
  );
}
