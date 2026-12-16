import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Plus,
  RotateCcw,
  Sparkles,
  Volume2,
  Wind,
} from 'lucide-react';
import type { KidFeelingId } from '../types/pictureStudio';
import {
  PLAY_LEARN_GAMES,
  TEDDY_SCENARIOS,
  checkMatchPair,
  createGameModule,
  createMatchDeck,
  evaluateTeddyChoice,
  getJarFillRatio,
  getTeddyCandidateFeelings,
  loadPlayLearnProgress,
  recordPlayLearnPrompt,
  recordPlayLearnSuccess,
  recordPlayLearnTap,
  recordPlayLearnTime,
  savePlayLearnProgress,
  type DifficultySteps,
  type MatchFaceCard,
  type PlayLearnGameId,
  type PlayLearnProgress,
  type TeddyScenario,
} from '../lib/playLearnLogic';
import { kidAudio } from '../lib/kidAudio';
import { FeelingFaceSvg, GoldStarSvg } from './KidIllustrations';

interface PlayLearnStudioProps {
  onBackHome: () => void;
  onSoundPlayed?: () => void;
}

type BubblePhase = 'ready' | 'inhale' | 'hold' | 'exhale' | 'pop-ready' | 'popped';

function StarJarSvg({ fillRatio, stars }: { fillRatio: number; stars: number }) {
  const clamped = Math.max(0, Math.min(1, fillRatio));
  const fillHeight = Math.round(clamped * 78);
  const fillY = 104 - fillHeight;

  return (
    <svg viewBox="0 0 96 120" className="w-20 h-24 shrink-0" aria-hidden="true">
      {/* Lid */}
      <rect x="26" y="10" width="44" height="11" rx="4" fill="#F59E0B" stroke="#B45309" strokeWidth="2.5" />
      <rect x="30" y="21" width="36" height="6" rx="2" fill="#FDE68A" stroke="#B45309" strokeWidth="2" />

      {/* Jar Glass Body */}
      <clipPath id="star-jar-clip">
        <rect x="20" y="28" width="56" height="78" rx="16" />
      </clipPath>

      <rect x="20" y="28" width="56" height="78" rx="16" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="3" />

      <g clipPath="url(#star-jar-clip)">
        {fillHeight > 0 && (
          <>
            <rect x="20" y={fillY} width="56" height={fillHeight} fill="#FEF08A" />
            <rect x="20" y={Math.max(fillY, 82)} width="56" height={24} fill="#FDE047" opacity="0.7" />
          </>
        )}
        {stars >= 1 && (
          <circle cx="35" cy="92" r="5.5" fill="#F59E0B" />
        )}
        {stars >= 2 && (
          <circle cx="54" cy="94" r="5" fill="#3B82F6" />
        )}
        {stars >= 3 && (
          <circle cx="64" cy="84" r="5.5" fill="#10B981" />
        )}
        {stars >= 4 && (
          <circle cx="42" cy="78" r="5.5" fill="#EC4899" />
        )}
        {stars >= 6 && (
          <circle cx="56" cy="70" r="5.5" fill="#8B5CF6" />
        )}
        {stars >= 8 && (
          <circle cx="36" cy="60" r="5.5" fill="#F97316" />
        )}
      </g>

      {/* Glass Shine */}
      <path d="M28 38 V94" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
      <rect x="20" y="28" width="56" height="78" rx="16" fill="none" stroke="#64748B" strokeWidth="3" />
    </svg>
  );
}

function TeddyScenarioSvg({ illustrationId }: { illustrationId: TeddyScenario['illustrationId'] }) {
  return (
    <svg viewBox="0 0 260 170" className="w-full max-w-[260px] h-auto" aria-hidden="true">
      <rect x="6" y="6" width="248" height="158" rx="22" fill="#FFFBEB" stroke="#FDE68A" strokeWidth="3" />
      {illustrationId === 'balloon' && (
        <>
          <rect x="6" y="122" width="248" height="42" rx="16" fill="#D1FAE5" />
          {/* Floating Balloon */}
          <path d="M188 52 Q180 86 168 112" fill="none" stroke="#64748B" strokeWidth="2.5" strokeDasharray="4 4" />
          <ellipse cx="192" cy="36" rx="16" ry="20" fill="#EF4444" stroke="#B91C1C" strokeWidth="2.5" />
          <ellipse cx="187" cy="29" rx="4" ry="7" fill="#FFFFFF" opacity="0.45" />
        </>
      )}
      {illustrationId === 'hug' && (
        <>
          <rect x="6" y="122" width="248" height="42" rx="16" fill="#FEF3C7" />
          <path
            d="M188 46 C188 36 172 34 172 45 C172 54 188 64 188 64 C188 64 204 54 204 45 C204 34 188 36 188 46 Z"
            fill="#F43F5E"
          />
          <circle cx="176" cy="96" r="24" fill="#60A5FA" stroke="#1D4ED8" strokeWidth="3" />
          <circle cx="169" cy="92" r="3" fill="#111318" />
          <circle cx="183" cy="92" r="3" fill="#111318" />
          <path d="M168 102 Q176 109 184 102" fill="none" stroke="#111318" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {illustrationId === 'thunder' && (
        <>
          <rect x="6" y="6" width="248" height="158" rx="22" fill="#EDE9FE" />
          <rect x="6" y="122" width="248" height="42" rx="16" fill="#DDD6FE" />
          <path d="M150 42 Q166 24 188 36 Q204 28 214 46 Q226 52 216 66 L154 66 Q140 56 150 42 Z" fill="#94A3B8" />
          <polygon points="184,66 172,92 186,92 176,118 202,84 188,84" fill="#FACC15" stroke="#B45309" strokeWidth="2" />
        </>
      )}
      {illustrationId === 'rain' && (
        <>
          <rect x="6" y="122" width="248" height="42" rx="16" fill="#E5E7EB" />
          {/* Fallen blocks */}
          <rect x="156" y="114" width="28" height="16" rx="3" fill="#EF4444" transform="rotate(-14 170 122)" />
          <rect x="188" y="118" width="26" height="16" rx="3" fill="#3B82F6" transform="rotate(18 201 126)" />
          <rect x="172" y="96" width="26" height="16" rx="3" fill="#FACC15" transform="rotate(-28 185 104)" />
        </>
      )}

      {/* Teddy Bear Character */}
      <g transform="translate(34 12)">
        <circle cx="42" cy="40" r="14" fill="#B45309" />
        <circle cx="88" cy="40" r="14" fill="#B45309" />
        <circle cx="42" cy="40" r="7" fill="#FDE68A" />
        <circle cx="88" cy="40" r="7" fill="#FDE68A" />
        <ellipse cx="65" cy="108" rx="30" ry="26" fill="#D97706" stroke="#92400E" strokeWidth="3" />
        <ellipse cx="65" cy="110" rx="16" ry="15" fill="#FEF3C7" />
        <circle cx="65" cy="64" r="28" fill="#D97706" stroke="#92400E" strokeWidth="3" />
        <ellipse cx="65" cy="70" rx="13" ry="10" fill="#FEF3C7" />
        <ellipse cx="65" cy="66" rx="5" ry="3.5" fill="#18181B" />
        <circle cx="53" cy="56" r="3.5" fill="#18181B" />
        <circle cx="77" cy="56" r="3.5" fill="#18181B" />
        <path
          d={illustrationId === 'hug' ? 'M58 75 Q65 82 72 75' : 'M58 78 Q65 72 72 78'}
          fill="none"
          stroke="#18181B"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export function PlayLearnStudio({ onBackHome, onSoundPlayed }: PlayLearnStudioProps) {
  const [progress, setProgress] = useState<PlayLearnProgress>(() => loadPlayLearnProgress());
  const [activeGameId, setActiveGameId] = useState<PlayLearnGameId>('teddy-feelings');
  const [showLogPanel, setShowLogPanel] = useState(false);
  const [sparkleBanner, setSparkleBanner] = useState<string | null>(null);

  // Game 1: How Does Teddy Feel?
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [teddyFeedback, setTeddyFeedback] = useState<{
    message: string;
    matched: boolean;
  } | null>(null);

  // Game 2: Feeling Faces Match
  const [deck, setDeck] = useState<MatchFaceCard[]>(() =>
    createMatchDeck(loadPlayLearnProgress().difficulty, 101)
  );
  const [flippedIds, setFlippedIds] = useState<string[]>([]);
  const [matchMessage, setMatchMessage] = useState<string>('Tap two cards to find a pair!');
  const [matchCompleted, setMatchCompleted] = useState(false);

  // Game 3: Calm Corner: Bubble Breathing
  const [bubblePhase, setBubblePhase] = useState<BubblePhase>('ready');
  const bubbleTimerRef = useRef<number | null>(null);

  const currentScenario = TEDDY_SCENARIOS[scenarioIdx % TEDDY_SCENARIOS.length];
  const teddyCandidates = useMemo(
    () => getTeddyCandidateFeelings(currentScenario, progress.difficulty),
    [currentScenario, progress.difficulty]
  );

  const updateProgress = (updater: (prev: PlayLearnProgress) => PlayLearnProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      savePlayLearnProgress(next);
      return next;
    });
  };

  // Track silent seconds per active game
  useEffect(() => {
    const id = window.setInterval(() => {
      updateProgress((prev) => recordPlayLearnTime(prev, activeGameId, 5));
    }, 5000);
    return () => window.clearInterval(id);
  }, [activeGameId]);

  const stopBubbleTimers = () => {
    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopBubbleTimers();
  }, []);

  const gameModule = useMemo(
    () =>
      createGameModule(activeGameId, {
        onStart: (id) => {
          stopBubbleTimers();
          setActiveGameId(id);
          setSparkleBanner(null);
          if (id === 'teddy-feelings') {
            setTeddyFeedback(null);
          } else if (id === 'faces-match') {
            setDeck(createMatchDeck(progress.difficulty));
            setFlippedIds([]);
            setMatchCompleted(false);
            setMatchMessage('Tap two cards to find a pair!');
          } else if (id === 'bubble-breathing') {
            setBubblePhase('inhale');
            kidAudio.speak('Breathe in slowly');
            onSoundPlayed?.();
            bubbleTimerRef.current = window.setTimeout(() => {
              setBubblePhase('hold');
              kidAudio.speak('Hold gently');
              bubbleTimerRef.current = window.setTimeout(() => {
                setBubblePhase('exhale');
                kidAudio.speak('Breathe out slowly');
                bubbleTimerRef.current = window.setTimeout(() => {
                  setBubblePhase('pop-ready');
                  kidAudio.speak('Tap the bubble to pop!');
                }, 2600);
              }, 1600);
            }, 2600);
          }
        },
        onStop: () => {
          stopBubbleTimers();
        },
        onSuccess: (id) => {
          kidAudio.playStarChime();
          onSoundPlayed?.();
          updateProgress((prev) => recordPlayLearnSuccess(prev, id));
          setSparkleBanner('Star added to your Star Jar!');
        },
      }),
    [activeGameId, onSoundPlayed, progress.difficulty]
  );

  const handleSelectGame = (nextId: PlayLearnGameId) => {
    gameModule.stop();
    const targetMod = createGameModule(nextId, {
      onStart: (id) => {
        stopBubbleTimers();
        setActiveGameId(id);
        setSparkleBanner(null);
        if (id === 'faces-match') {
          setDeck(createMatchDeck(progress.difficulty));
          setFlippedIds([]);
          setMatchCompleted(false);
          setMatchMessage('Tap two cards to find a pair!');
        } else if (id === 'teddy-feelings') {
          setTeddyFeedback(null);
        } else if (id === 'bubble-breathing') {
          setBubblePhase('ready');
        }
      },
    });
    targetMod.start();
    const spec = PLAY_LEARN_GAMES.find((g) => g.id === nextId);
    if (spec) {
      kidAudio.tapAndSpeak(spec.kidLabel, 560);
      onSoundPlayed?.();
    }
  };

  const handleSetDifficulty = (step: DifficultySteps) => {
    updateProgress((prev) => ({ ...prev, difficulty: step }));
    setDeck(createMatchDeck(step));
    setFlippedIds([]);
    setMatchCompleted(false);
    setMatchMessage(`Ready with ${step} pairs!`);
    setTeddyFeedback(null);
  };

  const handleStartBubbleBreakNow = () => {
    stopBubbleTimers();
    setActiveGameId('bubble-breathing');
    setSparkleBanner(null);
    setBubblePhase('inhale');
    kidAudio.speak('Calm corner. Breathe in slowly');
    onSoundPlayed?.();
    bubbleTimerRef.current = window.setTimeout(() => {
      setBubblePhase('hold');
      kidAudio.speak('Hold gently');
      bubbleTimerRef.current = window.setTimeout(() => {
        setBubblePhase('exhale');
        kidAudio.speak('Breathe out slowly');
        bubbleTimerRef.current = window.setTimeout(() => {
          setBubblePhase('pop-ready');
          kidAudio.speak('Tap the bubble to pop!');
        }, 2600);
      }, 1600);
    }, 2600);
  };

  const handleTeddyPick = (feeling: KidFeelingId) => {
    if (teddyFeedback?.matched) return;
    updateProgress((prev) => recordPlayLearnTap(prev, 'teddy-feelings'));
    const res = evaluateTeddyChoice(currentScenario, feeling);
    setTeddyFeedback({ message: res.message, matched: res.matched });
    if (res.matched) {
      kidAudio.speak(res.message);
      gameModule.onSuccess();
    } else {
      kidAudio.playPop(340);
      kidAudio.speak('Hmm, try another!');
      onSoundPlayed?.();
    }
  };

  const handleNextTeddyStory = () => {
    setScenarioIdx((i) => (i + 1) % TEDDY_SCENARIOS.length);
    setTeddyFeedback(null);
    setSparkleBanner(null);
  };

  const handleCardFlip = (cardId: string) => {
    if (flippedIds.length >= 2 || matchCompleted) return;
    const target = deck.find((c) => c.cardId === cardId);
    if (!target || target.matched || target.flipped) return;

    updateProgress((prev) => recordPlayLearnTap(prev, 'faces-match'));
    kidAudio.playPop(520);
    onSoundPlayed?.();

    const updated = deck.map((c) => (c.cardId === cardId ? { ...c, flipped: true } : c));
    const nextFlipped = [...flippedIds, cardId];
    setDeck(updated);
    setFlippedIds(nextFlipped);

    if (nextFlipped.length === 2) {
      const first = updated.find((c) => c.cardId === nextFlipped[0])!;
      const second = updated.find((c) => c.cardId === nextFlipped[1])!;
      if (checkMatchPair(first, second)) {
        kidAudio.speak(first.label);
        const solvedDeck = updated.map((c) =>
          c.cardId === first.cardId || c.cardId === second.cardId
            ? { ...c, matched: true, flipped: true }
            : c
        );
        setDeck(solvedDeck);
        setFlippedIds([]);
        setMatchMessage(`You matched ${first.label}!`);
        if (solvedDeck.every((c) => c.matched)) {
          setMatchCompleted(true);
          gameModule.onSuccess();
        }
      } else {
        setMatchMessage('Keep looking gently...');
        window.setTimeout(() => {
          setDeck((curr) =>
            curr.map((c) =>
              c.cardId === first.cardId || c.cardId === second.cardId
                ? { ...c, flipped: false }
                : c
            )
          );
          setFlippedIds([]);
          setMatchMessage('Tap two cards to find a pair!');
        }, 700);
      }
    }
  };

  const handlePopBubble = () => {
    if (bubblePhase === 'popped') return;
    stopBubbleTimers();
    updateProgress((prev) => recordPlayLearnTap(prev, 'bubble-breathing'));
    setBubblePhase('popped');
    kidAudio.playPop(780);
    gameModule.onSuccess();
  };

  const jarFillRatio = getJarFillRatio(progress.starsInJar, progress.jarCapacity);

  const bubbleVisual = useMemo(() => {
    switch (bubblePhase) {
      case 'ready':
        return { scale: 'scale-90', label: 'Tap Start Breath to grow your calm bubble' };
      case 'inhale':
        return { scale: 'scale-115', label: 'Breathe in slowly...' };
      case 'hold':
        return { scale: 'scale-120', label: 'Hold gently...' };
      case 'exhale':
        return { scale: 'scale-95', label: 'Breathe out softly...' };
      case 'pop-ready':
        return { scale: 'scale-110', label: 'Tap the bubble to pop it!' };
      case 'popped':
        return { scale: 'scale-125', label: 'Pop! Your Star Jar earned a calm star!' };
    }
  }, [bubblePhase]);

  return (
    <section
      data-testid="play-learn-studio"
      className="max-w-[1200px] mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-5"
    >
      {/* Top Bar & Star Jar Hero */}
      <div className="bg-white rounded-3xl border border-[#E5E7EB] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-xl">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Front Page
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111318]">
            Play & Learn Feelings
          </h1>
          <p className="text-sm text-[#4B5563] leading-relaxed">
            Calm, zero-stress feeling games where every try is gentle and every star goes straight
            into your filling Star Jar. No timers, no streaks, and no losing screens.
          </p>
        </div>

        {/* Filling Star Jar */}
        <div
          data-testid="play-learn-star-jar"
          className="flex items-center gap-4 bg-[#FFFBEB] border-2 border-[#FDE68A] rounded-2xl px-5 py-3 shrink-0"
        >
          <StarJarSvg fillRatio={jarFillRatio} stars={progress.starsInJar} />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
              My Star Jar
            </p>
            <p
              data-testid="star-jar-count"
              className="mt-1 font-mono text-3xl font-bold text-[#111318] tabular-nums"
            >
              {progress.starsInJar}
            </p>
            <p className="text-xs text-[#78350F] mt-0.5 tabular-nums">
              {progress.starsInJar === 1 ? '1 gold star collected' : `${progress.starsInJar} gold stars collected`}
            </p>
          </div>
        </div>
      </div>

      {/* Therapist Controls Bar (Difficulty Step + One-Tap Bubble Break + Silent Activity Log) */}
      <div
        data-testid="play-learn-therapist-controls"
        className="bg-white rounded-2xl border border-[#E5E7EB] p-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-[#525866]">
            Therapist Difficulty Step:
          </span>
          <div className="inline-flex rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-1">
            {([2, 3, 4] as DifficultySteps[]).map((step) => {
              const active = progress.difficulty === step;
              return (
                <button
                  key={step}
                  type="button"
                  data-testid={`difficulty-step-${step}`}
                  onClick={() => handleSetDifficulty(step)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-[#4B5563] hover:text-[#111318]'
                  }`}
                >
                  {step} Items
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-testid="therapist-prompt-btn"
            onClick={() => updateProgress((prev) => recordPlayLearnPrompt(prev, activeGameId))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D1D5DB] bg-white hover:bg-[#F3F4F6] text-xs font-semibold text-[#111318] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
            Log +1 Prompt ({progress.logs[activeGameId].prompts})
          </button>

          <button
            type="button"
            data-testid="therapist-bubble-break-btn"
            onClick={handleStartBubbleBreakNow}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ECFDF5] border border-[#6EE7B7] hover:bg-[#D1FAE5] text-xs font-semibold text-[#065F46] cursor-pointer whitespace-nowrap"
          >
            <Wind className="w-3.5 h-3.5" aria-hidden="true" />
            Start Bubble Break
          </button>

          <button
            type="button"
            onClick={() => setShowLogPanel((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] hover:bg-[#F3F4F6] text-xs font-semibold text-[#4B5563] cursor-pointer whitespace-nowrap"
          >
            <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
            Activity Log
            {showLogPanel ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {showLogPanel && (
        <div
          data-testid="play-learn-activity-log"
          className="bg-white rounded-2xl border border-[#E5E7EB] p-5 overflow-x-auto"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-[#525866] mb-3">
            Per-Game Therapist Log (Before & After Measures)
          </p>
          <table className="w-full text-left text-sm border-collapse min-w-[460px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-xs text-[#6B7280]">
                <th className="py-2 font-semibold">Game Module</th>
                <th className="py-2 font-semibold">Completed</th>
                <th className="py-2 font-semibold">Time (sec)</th>
                <th className="py-2 font-semibold">Taps</th>
                <th className="py-2 font-semibold">Prompts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F3F5]">
              {PLAY_LEARN_GAMES.map((g) => {
                const entry = progress.logs[g.id];
                return (
                  <tr key={g.id}>
                    <td className="py-2.5 font-semibold text-[#111318]">{g.title}</td>
                    <td className="py-2.5 font-mono tabular-nums text-[#111318]">{entry.plays}</td>
                    <td className="py-2.5 font-mono tabular-nums text-[#525866]">
                      {entry.elapsedSeconds}s
                    </td>
                    <td className="py-2.5 font-mono tabular-nums text-[#525866]">{entry.taps}</td>
                    <td className="py-2.5 font-mono tabular-nums text-[#525866]">
                      {entry.prompts}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* 3 Game Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PLAY_LEARN_GAMES.map((g) => {
          const isActive = activeGameId === g.id;
          return (
            <button
              key={g.id}
              type="button"
              data-testid={`select-game-${g.id}`}
              onClick={() => handleSelectGame(g.id)}
              style={{
                backgroundColor: isActive ? g.softBg : '#FFFFFF',
                borderColor: isActive ? g.accentHex : '#E5E7EB',
              }}
              className="text-left p-5 rounded-2xl border-2 transition-all hover:shadow-sm cursor-pointer flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-lg font-bold text-[#111318]">{g.title}</span>
                {isActive && (
                  <span
                    className="text-xs font-bold uppercase tracking-wider"
                    style={{ color: g.accentHex }}
                  >
                    Active
                  </span>
                )}
              </div>
              <p className="text-sm text-[#4B5563] leading-relaxed">{g.subtitle}</p>
            </button>
          );
        })}
      </div>

      {/* Sparkle Reward Feedback Banner */}
      {sparkleBanner && (
        <div
          role="status"
          data-testid="play-learn-sparkle-banner"
          className="rounded-2xl bg-[#FEF9C3] border-2 border-[#FACC15] px-5 py-4 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <GoldStarSvg className="w-9 h-9 shrink-0" />
            <p className="font-display text-lg font-bold text-[#854D0E]">{sparkleBanner}</p>
          </div>
          <Sparkles className="w-6 h-6 text-[#CA8A04] shrink-0" aria-hidden="true" />
        </div>
      )}

      {/* Active Game Interactive Canvas */}
      <div className="bg-white rounded-3xl border border-[#E5E7EB] p-6 sm:p-10">
        {activeGameId === 'teddy-feelings' && (
          <div data-testid="game-teddy-feelings" className="space-y-8">
            <div className="flex flex-col md:flex-row items-center gap-8 justify-center">
              <TeddyScenarioSvg illustrationId={currentScenario.illustrationId} />
              <div className="space-y-3 max-w-md text-center md:text-left">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111318]">
                  {currentScenario.title}
                </h2>
                <p className="text-base text-[#4B5563] leading-relaxed">{currentScenario.prompt}</p>
                <div className="pt-1 flex flex-wrap items-center justify-center md:justify-start gap-3">
                  <button
                    type="button"
                    onClick={() => kidAudio.speak(currentScenario.spokenLine)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-sm font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    Read Story Aloud
                  </button>
                  {teddyFeedback?.matched && (
                    <button
                      type="button"
                      data-testid="teddy-next-story-btn"
                      onClick={handleNextTeddyStory}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] cursor-pointer"
                    >
                      Next Story Picture
                    </button>
                  )}
                </div>
              </div>
            </div>

            {teddyFeedback && (
              <div
                role="status"
                data-testid="teddy-feedback-box"
                className={`max-w-xl mx-auto rounded-2xl px-5 py-3.5 text-center font-display text-lg font-semibold ${
                  teddyFeedback.matched
                    ? 'bg-[#ECFDF5] border-2 border-[#6EE7B7] text-[#065F46]'
                    : 'bg-[#FFFBEB] border-2 border-[#FDE68A] text-[#92400E]'
                }`}
              >
                {teddyFeedback.message}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-3xl mx-auto justify-center">
              {teddyCandidates.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`teddy-choice-${opt.id}`}
                  onClick={() => handleTeddyPick(opt.id)}
                  className="p-5 rounded-2xl bg-[#FAFAFB] border-2 border-[#E5E7EB] hover:border-[#1D4ED8] flex flex-col items-center gap-3 active:scale-95 transition-all cursor-pointer"
                >
                  <FeelingFaceSvg feeling={opt.id} className="w-24 h-24" />
                  <span className="font-display text-lg font-bold text-[#111318]">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeGameId === 'faces-match' && (
          <div data-testid="game-faces-match" className="space-y-7">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#111318]">
                  Feeling Faces Match ({progress.difficulty} Pairs)
                </h2>
                <p data-testid="faces-match-status" className="text-sm text-[#4B5563] mt-1">
                  {matchMessage}
                </p>
              </div>
              <button
                type="button"
                data-testid="faces-match-reset-btn"
                onClick={() => {
                  setDeck(createMatchDeck(progress.difficulty));
                  setFlippedIds([]);
                  setMatchCompleted(false);
                  setSparkleBanner(null);
                  setMatchMessage('Fresh cards ready! Tap two cards.');
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D1D5DB] bg-white hover:bg-[#F3F4F6] text-sm font-semibold text-[#111318] cursor-pointer self-start"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Shuffle Cards
              </button>
            </div>

            <div
              data-testid="faces-match-grid"
              className={`grid gap-4 max-w-3xl mx-auto ${
                progress.difficulty === 2
                  ? 'grid-cols-2 sm:grid-cols-4'
                  : progress.difficulty === 3
                    ? 'grid-cols-2 sm:grid-cols-3'
                    : 'grid-cols-2 sm:grid-cols-4'
              }`}
            >
              {deck.map((card) => {
                const revealed = card.flipped || card.matched;
                return (
                  <button
                    key={card.cardId}
                    type="button"
                    data-testid={`match-card-${card.cardId}`}
                    onClick={() => handleCardFlip(card.cardId)}
                    aria-label={revealed ? `${card.label} face card` : 'Hidden feeling card'}
                    className={`min-h-[152px] rounded-2xl border-2 p-4 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer ${
                      card.matched
                        ? 'bg-[#ECFDF5] border-[#34D399]'
                        : revealed
                          ? 'bg-white border-[#1D4ED8]'
                          : 'bg-[#EFF6FF] border-[#93C5FD] hover:border-[#1D4ED8]'
                    }`}
                  >
                    {revealed ? (
                      <>
                        <FeelingFaceSvg feeling={card.feeling} className="w-20 h-20" />
                        <span className="font-display text-base font-bold text-[#111318]">
                          {card.label}
                        </span>
                      </>
                    ) : (
                      <GoldStarSvg className="w-12 h-12 opacity-60" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeGameId === 'bubble-breathing' && (
          <div
            data-testid="game-bubble-breathing"
            className="flex flex-col items-center justify-center text-center space-y-6 py-4"
          >
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111318]">
              Calm Corner: Bubble Breathing
            </h2>
            <p
              data-testid="bubble-phase-label"
              className="text-lg font-semibold text-[#065F46] min-h-[28px]"
            >
              {bubbleVisual.label}
            </p>

            {/* Calming SVG Bubble (CSS transform transition — zero high-frequency canvas rAF) */}
            <div className="h-64 flex items-center justify-center">
              <button
                type="button"
                data-testid="calm-bubble-button"
                onClick={handlePopBubble}
                aria-label="Pop calm breathing bubble for a gold star"
                className={`relative w-44 h-44 rounded-full bg-gradient-to-br from-[#A7F3D0] via-[#6EE7B7] to-[#34D399] border-4 border-[#059669]/40 shadow-lg flex items-center justify-center transition-transform duration-[2200ms] ease-in-out cursor-pointer ${bubbleVisual.scale}`}
              >
                <span className="w-12 h-6 rounded-full bg-white/55 absolute top-7 left-9 -rotate-24" />
                <span className="font-display text-lg font-bold text-[#064E3B] px-3">
                  {bubblePhase === 'popped' ? 'Sparkle Pop!' : 'Tap to Pop'}
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                data-testid="bubble-start-cycle-btn"
                onClick={handleStartBubbleBreakNow}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-semibold text-sm cursor-pointer"
              >
                <Wind className="w-4 h-4" aria-hidden="true" />
                {bubblePhase === 'ready' || bubblePhase === 'popped'
                  ? 'Start Calm Breath'
                  : 'Restart Breath Cycle'}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
