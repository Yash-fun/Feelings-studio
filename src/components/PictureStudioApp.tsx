import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Plus, SlidersHorizontal, X } from 'lucide-react';
import type {
  CharacterParts,
  KidEpisode,
  KidFeelingId,
  KidScreenId,
  KidStoryId,
  KidStudioDraft,
  PartCategory,
  TherapistTrackerState,
} from '../types/pictureStudio';
import {
  KID_FEELINGS,
  KID_STORIES,
  PART_CATALOG,
  PART_CATEGORIES,
  createKidEpisodeRecord,
  getKidFeelingSpec,
  getKidStorySpec,
  getNextScreen,
  getPartOption,
  getPartsForFeeling,
  getPreviousScreen,
  isDropNearStage,
  shuffleCharacterParts,
  snapPartToCharacter,
} from '../lib/pictureStudioLogic';
import { kidAudio } from '../lib/kidAudio';
import {
  BackArrowSvg,
  CategoryIconSvg,
  CharacterSvg,
  DiceSvg,
  FeelingFaceSvg,
  FrontPageSvg,
  GoldStarSvg,
  HelperBuddySvg,
  HomeHouseSvg,
  NextArrowSvg,
  PartPreviewSvg,
  StartOverSvg,
  StoryCardSvg,
} from './KidIllustrations';
import type { KidSongRecord } from '../types/musicRoom';
import type { KidFilmRecord } from '../types/filmRoom';
import { getFavouriteLabelSpec } from '../lib/musicLogic';
import { getFilmModeSpec } from '../lib/filmLogic';
import {
  FavouriteLabelSvg,
  MusicNoteBadgeSvg,
  MusicStageNoteSvg,
} from './MusicIllustrations';
import { ClapperBoardSvg, FilmReelBadgeSvg } from './FilmIllustrations';
import { CharacterCanvasStage } from './CharacterCanvasStage';
import { KidDrawCanvas } from './KidDrawCanvas';

interface PictureStudioAppProps {
  episodes: KidEpisode[];
  songs: KidSongRecord[];
  films: KidFilmRecord[];
  tracker: TherapistTrackerState;
  draft: KidStudioDraft;
  onChangeDraft: (updater: (prev: KidStudioDraft) => KidStudioDraft) => void;
  onResetDraft: (nextScreen?: KidScreenId) => void;
  onSaveEpisode: (episode: KidEpisode, sessionActiveSeconds: number, sessionPrompts: number) => void;
  onOpenMusicRoom: () => void;
  onOpenFilmRoom: () => void;
  onPlaySongInDanceParty: (song: KidSongRecord) => void;
  onPlayFilmInPremiere: (film: KidFilmRecord) => void;
  onOpenTherapist: () => void;
  onExitToFrontPage?: () => void;
  onSilentTickSecond: () => void;
}

interface DragGhostState {
  category: PartCategory;
  partId: string;
  x: number;
  y: number;
  startX: number;
  startY: number;
  moved: boolean;
}

export function PictureStudioApp({
  episodes,
  songs,
  films,
  tracker,
  draft,
  onChangeDraft,
  onResetDraft,
  onSaveEpisode,
  onOpenMusicRoom,
  onOpenFilmRoom,
  onPlaySongInDanceParty,
  onPlayFilmInPremiere,
  onOpenTherapist,
  onExitToFrontPage,
  onSilentTickSecond,
}: PictureStudioAppProps) {
  const { screen, feeling, hasPickedFeeling, parts, activeCategory, drawingDataUrl, story } = draft;

  const setScreen = (next: KidScreenId) => onChangeDraft((prev) => ({ ...prev, screen: next }));
  const setActiveCategory = (next: PartCategory) =>
    onChangeDraft((prev) => ({ ...prev, activeCategory: next }));
  const setDrawingDataUrl = (next: string | null) =>
    onChangeDraft((prev) => ({ ...prev, drawingDataUrl: next }));
  const setStory = (next: KidStoryId) => onChangeDraft((prev) => ({ ...prev, story: next }));
  const setParts = (updater: CharacterParts | ((prev: CharacterParts) => CharacterParts)) =>
    onChangeDraft((prev) => ({
      ...prev,
      parts: typeof updater === 'function' ? updater(prev.parts) : updater,
    }));

  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [justSavedStar, setJustSavedStar] = useState<boolean>(false);
  const [showHomeChoice, setShowHomeChoice] = useState<boolean>(false);

  // Gallery replay modal state
  const [replayingEpisode, setReplayingEpisode] = useState<KidEpisode | null>(null);
  const [replayPlaying, setReplayPlaying] = useState<boolean>(true);

  // Friendly Helper Buddy gentle wave state (never shows errors!)
  const [helperWaving, setHelperWaving] = useState<boolean>(false);
  const [helperEcho, setHelperEcho] = useState<string>('');
  const waveTimeoutRef = useRef<number | null>(null);

  // Pointer Events drag-and-snap state for Screen 2 Builder
  const [dragGhost, setDragGhost] = useState<DragGhostState | null>(null);
  const [snapHighlight, setSnapHighlight] = useState<boolean>(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Track silent active seconds for the current episode (never shown to child)
  const episodeSecondsRef = useRef<number>(0);

  useEffect(() => {
    kidAudio.setEnabled(tracker.soundEnabled);
  }, [tracker.soundEnabled]);

  useEffect(() => {
    const id = window.setInterval(() => {
      episodeSecondsRef.current += 1;
      onSilentTickSecond();
    }, 1000);
    return () => window.clearInterval(id);
  }, [onSilentTickSecond]);

  useEffect(() => {
    if (!showHomeChoice) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowHomeChoice(false);
        kidAudio.playPop(440);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showHomeChoice]);

  const triggerHelper = (spokenText: string, pitch = 490) => {
    kidAudio.tapAndSpeak(spokenText, pitch);
    setHelperEcho(spokenText);
    setHelperWaving(true);
    if (waveTimeoutRef.current) window.clearTimeout(waveTimeoutRef.current);
    waveTimeoutRef.current = window.setTimeout(() => {
      setHelperWaving(false);
    }, 1100);
  };

  const goToScreen = (next: KidScreenId, spoken?: string) => {
    setScreen(next);
    setIsAnimating(false);
    if (spoken) {
      triggerHelper(spoken, 520);
    } else {
      kidAudio.playPop(520);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleGoHome = () => {
    setReplayingEpisode(null);
    setJustSavedStar(false);
    setIsAnimating(false);
    if (onExitToFrontPage) {
      setShowHomeChoice(true);
      triggerHelper('Start a new friend, or go to the front page?', 500);
      return;
    }
    onResetDraft('feeling');
    triggerHelper('Pick a feeling', 520);
  };

  const handleConfirmStartOver = () => {
    setShowHomeChoice(false);
    setReplayingEpisode(null);
    setJustSavedStar(false);
    setIsAnimating(false);
    episodeSecondsRef.current = 0;
    onResetDraft('feeling');
    triggerHelper('Let us start fresh! Pick a feeling.', 540);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleConfirmFrontPage = () => {
    setShowHomeChoice(false);
    setIsAnimating(false);
    kidAudio.playPop(480);
    onExitToFrontPage?.();
  };

  const handleGoBack = () => {
    if (showHomeChoice) {
      setShowHomeChoice(false);
      kidAudio.playPop(440);
      return;
    }
    if (replayingEpisode) {
      setReplayingEpisode(null);
      kidAudio.playPop(440);
      return;
    }
    const prev = getPreviousScreen(screen);
    goToScreen(prev);
  };

  const handleStartNewEpisode = () => {
    setIsAnimating(false);
    setJustSavedStar(false);
    setReplayingEpisode(null);
    episodeSecondsRef.current = 0;
    onResetDraft('feeling');
    triggerHelper('New friend! Pick a feeling.', 520);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // Screen 1: Pick a feeling
  const handlePickFeeling = (id: KidFeelingId) => {
    const spec = getKidFeelingSpec(id);
    onChangeDraft((prev) => ({
      ...prev,
      feeling: id,
      hasPickedFeeling: true,
      parts: getPartsForFeeling(id),
    }));
    triggerHelper(spec.spokenWord, 540);
  };

  // Screen 2: Tap or Pointer-Drag pieces onto stage
  const applyPartToStage = (category: PartCategory, partId: string) => {
    const opt = getPartOption(category, partId);
    setParts((prev) => snapPartToCharacter(prev, category, partId));
    setSnapHighlight(true);
    window.setTimeout(() => setSnapHighlight(false), 260);
    triggerHelper(opt.spokenLabel, 560);
  };

  const handlePartPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    category: PartCategory,
    partId: string
  ) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragGhost({
      category,
      partId,
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    });
  };

  const handlePartPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragGhost) return;
    const dist = Math.hypot(e.clientX - dragGhost.startX, e.clientY - dragGhost.startY);
    setDragGhost((prev) =>
      prev
        ? {
            ...prev,
            x: e.clientX,
            y: e.clientY,
            moved: prev.moved || dist > 10,
          }
        : null
    );
  };

  const handlePartPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragGhost) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const currentDrag = dragGhost;
    setDragGhost(null);

    // If tapped (didn't drag far), jump straight into place!
    if (!currentDrag.moved) {
      applyPartToStage(currentDrag.category, currentDrag.partId);
      return;
    }

    // If dragged, check forgiving snap area around stage
    const stageEl = stageRef.current;
    if (stageEl) {
      const rect = stageEl.getBoundingClientRect();
      if (isDropNearStage(e.clientX, e.clientY, rect, 72)) {
        applyPartToStage(currentDrag.category, currentDrag.partId);
        return;
      }
    }

    // Forgiving rule: no wrong answers — helper gently waves and snaps it in anyway if close, or invites another try!
    triggerHelper('Try dropping right on your friend!', 460);
  };

  const handleShuffleCharacter = () => {
    const next = shuffleCharacterParts();
    setParts(next);
    setSnapHighlight(true);
    window.setTimeout(() => setSnapHighlight(false), 300);
    triggerHelper('Surprise friend!', 600);
  };

  // Screen 5: Save finished episode with Gold Star (zero typing!)
  const handleSaveToGallery = () => {
    const newEp = createKidEpisodeRecord({
      feeling,
      parts,
      story,
      drawingDataUrl,
    });

    onSaveEpisode(newEp, Math.max(60, episodeSecondsRef.current), 0);
    episodeSecondsRef.current = 0;

    kidAudio.playStarChime();
    setHelperWaving(true);
    setJustSavedStar(true);
    kidAudio.speak('Gold star! Saved to your gallery!');

    window.setTimeout(() => {
      setJustSavedStar(false);
      setIsAnimating(false);
      onResetDraft('gallery');
      window.scrollTo({ top: 0, behavior: 'auto' });
    }, 850);
  };

  const feelingSpec = getKidFeelingSpec(feeling);
  const currentTrayParts = PART_CATALOG[activeCategory];

  return (
    <div
      data-screen={screen}
      className="min-h-screen flex flex-col transition-colors duration-500 select-none overflow-x-clip"
      style={{ backgroundColor: feelingSpec.calmBg }}
    >
      {/* Permanent Top Navigation Bar: Home (House) + Back (Arrow) ALWAYS in top-left corner */}
      <header className="sticky top-0 z-30 px-3 sm:px-7 py-2.5 sm:py-3 bg-white/80 backdrop-blur-md border-b border-black/6">
        <div className="max-w-[1200px] mx-auto flex items-center justify-between gap-2 sm:gap-4">
          {/* Left Corner: Permanent Home & Back Picture Buttons */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={handleGoHome}
              aria-label="Home"
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white border-2 border-[#DBEAFE] hover:border-[#2563EB] flex flex-col items-center justify-center active:scale-95 transition-all cursor-pointer shadow-xs"
            >
              <HomeHouseSvg className="w-8 h-8" />
              <span className="text-[10px] font-medium text-[#6B7280] leading-none mt-0.5">
                Home
              </span>
            </button>

            <button
              type="button"
              onClick={handleGoBack}
              aria-label="Back"
              disabled={screen === 'feeling' && !replayingEpisode}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white border-2 border-[#E5E7EB] hover:border-[#111318] disabled:opacity-35 flex flex-col items-center justify-center active:scale-95 transition-all cursor-pointer shadow-xs"
            >
              <BackArrowSvg className="w-8 h-8" />
              <span className="text-[10px] font-medium text-[#6B7280] leading-none mt-0.5">
                Back
              </span>
            </button>
          </div>

          {/* Center: Friendly Waving Helper Buddy + Quiet 6-Dot Visual Progress (No Timers!) */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const hintByScreen: Record<KidScreenId, string> = {
                  feeling: 'Tap a face!',
                  builder: 'Tap pieces or roll the dice!',
                  draw: 'Draw with colours, or tap next!',
                  story: 'Pick what happens!',
                  animate: 'Tap play to see your friend move!',
                  gallery: 'Tap a gold star to watch!',
                };
                triggerHelper(hintByScreen[screen], 520);
              }}
              aria-label="Hear helper character"
              className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-white/90 border border-black/8 hover:border-[#3B82F6] transition-all cursor-pointer"
            >
              <HelperBuddySvg
                waving={helperWaving}
                className={`w-11 h-11 transition-transform duration-200 ${
                  helperWaving ? 'scale-110 -rotate-3' : ''
                }`}
              />
              {helperEcho && (
                <span className="hidden md:inline text-xs font-medium text-[#4B5563] max-w-[180px] truncate">
                  {helperEcho}
                </span>
              )}
            </button>

            {/* Quiet visual step dots (no reading needed) */}
            <div className="hidden sm:flex items-center gap-1.5" aria-hidden="true">
              {(['feeling', 'builder', 'draw', 'story', 'animate', 'gallery'] as KidScreenId[]).map(
                (s) => (
                  <span
                    key={s}
                    className={`rounded-full transition-all ${
                      s === screen ? 'w-6 h-2.5 bg-[#1D4ED8]' : 'w-2.5 h-2.5 bg-black/15'
                    }`}
                  />
                )
              )}
            </div>
          </div>

          {/* Right Corner: Gold Star Gallery Shortcut + Small Hidden Therapist Corner Button */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => goToScreen('gallery', 'Your gallery!')}
              aria-label="Gallery"
              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 flex flex-col items-center justify-center active:scale-95 transition-all cursor-pointer shadow-xs ${
                screen === 'gallery'
                  ? 'bg-[#FEF9C3] border-[#EAB308]'
                  : 'bg-white border-[#FEF08A] hover:border-[#EAB308]'
              }`}
            >
              <GoldStarSvg className="w-8 h-8" />
              <span className="text-[10px] font-medium text-[#6B7280] leading-none mt-0.5">
                {episodes.length + songs.length + films.length}
              </span>
            </button>

            {/* Small discreet corner button so children stay focused on the big pictures */}
            <button
              type="button"
              onClick={onOpenTherapist}
              aria-label="Therapist view"
              title="Therapist view"
              className="w-11 h-11 rounded-xl text-[#9CA3AF] hover:text-[#374151] hover:bg-black/5 flex items-center justify-center transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content — Strictly ONE Screen, ONE Job */}
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-7 py-6 sm:py-9 flex flex-col justify-between">
        {/* ============================================================
            SCREEN 1: PICK A FEELING (4 Big Faces)
           ============================================================ */}
        {screen === 'feeling' && (
          <section
            aria-label="Pick a feeling"
            className="flex-1 flex flex-col items-center justify-center gap-8"
          >
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6 w-full">
              {KID_FEELINGS.map((item) => {
                const selected = hasPickedFeeling && feeling === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={item.therapistLabel}
                    aria-pressed={selected}
                    onClick={() => handlePickFeeling(item.id)}
                    className={`min-w-[120px] min-h-[190px] sm:min-h-[240px] p-6 rounded-3xl border-4 flex flex-col items-center justify-center gap-4 transition-all active:scale-95 cursor-pointer ${
                      selected
                        ? 'scale-[1.03] shadow-md'
                        : 'bg-white/95 border-white hover:scale-[1.02] shadow-xs'
                    }`}
                    style={
                      selected
                        ? { backgroundColor: item.cardBg, borderColor: item.borderHex }
                        : undefined
                    }
                  >
                    <FeelingFaceSvg feeling={item.id} className="w-28 h-28 sm:w-36 sm:h-36" />
                    {/* Tiny quiet therapist caption only */}
                    <span className="text-xs font-medium text-[#6B7280]">
                      {item.therapistLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <button
                type="button"
                data-testid="kids-home-music-button"
                aria-label="Open Music Room"
                onClick={() => {
                  kidAudio.tapAndSpeak('Music Room!', 560);
                  onOpenMusicRoom();
                }}
                className="min-w-[152px] min-h-[82px] px-6 py-3 rounded-3xl bg-[#FFFBEB] border-4 border-[#F59E0B] hover:bg-[#FEF3C7] flex items-center justify-center gap-2.5 shadow-sm active:scale-95 transition-all cursor-pointer"
              >
                <MusicStageNoteSvg className="w-14 h-14" />
                <span className="text-xs font-medium text-[#713F12]">Music Room</span>
              </button>

              <button
                type="button"
                data-testid="kids-home-film-button"
                aria-label="Open Film Room"
                onClick={() => {
                  kidAudio.tapAndSpeak('Film Room!', 580);
                  onOpenFilmRoom();
                }}
                className="min-w-[152px] min-h-[82px] px-6 py-3 rounded-3xl bg-[#FFF1F2] border-4 border-[#F43F5E] hover:bg-[#FFE4E6] flex items-center justify-center gap-2.5 shadow-sm active:scale-95 transition-all cursor-pointer"
              >
                <ClapperBoardSvg className="w-14 h-14" />
                <span className="text-xs font-medium text-[#9F1239]">Film Room</span>
              </button>

              <button
                type="button"
                aria-label="Next: Build a character"
                onClick={() => goToScreen('builder', 'Build your friend!')}
                className="min-w-[172px] min-h-[82px] px-9 py-4 rounded-3xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white flex items-center justify-center gap-3 shadow-md active:scale-95 transition-all cursor-pointer"
              >
                <NextArrowSvg className="w-10 h-10" />
                <span className="text-xs font-medium text-white/80">Next</span>
              </button>
            </div>
          </section>
        )}

        {/* ============================================================
            SCREEN 2: BUILD A CHARACTER (Left Tray + Center Stage + Dice)
           ============================================================ */}
        {screen === 'builder' && (
          <section aria-label="Build a character" className="flex-1 flex flex-col gap-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch flex-1">
              {/* Left Tray: 5 Big Category Pictures + At Most 4 Big Piece Tiles (>=120px wide) */}
              <div className="lg:col-span-5 bg-white/95 rounded-3xl border-2 border-black/8 p-4 sm:p-5 flex flex-col gap-5">
                {/* Category Picture Strip */}
                <div
                  role="tablist"
                  aria-label="Character piece categories"
                  className="grid grid-cols-5 gap-2"
                >
                  {PART_CATEGORIES.map((cat) => {
                    const active = activeCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        aria-label={cat.therapistLabel}
                        onClick={() => {
                          setActiveCategory(cat.id);
                          triggerHelper(cat.spokenLabel, 510);
                        }}
                        className={`min-h-[68px] p-2 rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer ${
                          active
                            ? 'bg-[#EFF6FF] border-[#1D4ED8]'
                            : 'bg-[#F9FAFB] border-transparent hover:border-[#D1D5DB]'
                        }`}
                      >
                        <CategoryIconSvg category={cat.id} className="w-10 h-10" />
                        <span className="text-[10px] font-medium text-[#6B7280]">
                          {cat.therapistLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* 4 Big Piece Buttons (Drag OR Tap to Snap!) */}
                <div className="grid grid-cols-2 gap-3.5 flex-1">
                  {currentTrayParts.map((piece) => {
                    const chosen = parts[piece.category] === piece.id;
                    return (
                      <button
                        key={piece.id}
                        type="button"
                        aria-label={piece.therapistLabel}
                        aria-pressed={chosen}
                        onPointerDown={(e) => handlePartPointerDown(e, piece.category, piece.id)}
                        onPointerMove={handlePartPointerMove}
                        onPointerUp={handlePartPointerUp}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            applyPartToStage(piece.category, piece.id);
                          }
                        }}
                        className={`min-w-[120px] min-h-[124px] p-4 rounded-2xl border-3 flex flex-col items-center justify-center gap-2 touch-none transition-all active:scale-95 cursor-grab active:cursor-grabbing ${
                          chosen
                            ? 'bg-[#EFF6FF] border-[#1D4ED8] shadow-xs'
                            : 'bg-[#FAFAFB] border-[#E5E7EB] hover:border-[#93C5FD]'
                        }`}
                      >
                        <PartPreviewSvg
                          category={piece.category}
                          partId={piece.id}
                          className="w-20 h-20 pointer-events-none"
                        />
                        <span className="text-[11px] text-[#6B7280] pointer-events-none">
                          {piece.therapistLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Center Large Character Stage + Big Shuffle Dice */}
              <div className="lg:col-span-7 flex flex-col gap-5">
                <div
                  ref={stageRef}
                  data-testid="builder-character-stage"
                  className={`flex-1 min-h-[320px] rounded-3xl border-4 bg-white/95 flex flex-col items-center justify-center p-6 relative transition-all ${
                    dragGhost?.moved
                      ? 'border-dashed border-[#1D4ED8] bg-[#EFF6FF]/60'
                      : snapHighlight
                        ? 'border-[#22C55E] scale-[1.01]'
                        : 'border-white shadow-xs'
                  }`}
                >
                  <CharacterSvg
                    parts={parts}
                    className={`w-64 h-64 sm:w-72 sm:h-72 transition-transform duration-200 ${
                      snapHighlight ? 'scale-105' : ''
                    }`}
                  />
                </div>

                {/* Bottom Big Controls: Dice Shuffle + Next Arrow */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <button
                    type="button"
                    aria-label="Shuffle random character"
                    onClick={handleShuffleCharacter}
                    className="min-w-[140px] min-h-[76px] px-7 py-4 rounded-3xl bg-white border-3 border-[#F59E0B] hover:bg-[#FFFBEB] flex items-center justify-center gap-3 active:scale-95 transition-all cursor-pointer shadow-xs"
                  >
                    <DiceSvg className="w-11 h-11" />
                    <span className="text-xs font-medium text-[#6B7280]">Shuffle</span>
                  </button>

                  <button
                    type="button"
                    aria-label="Next: Draw"
                    onClick={() => goToScreen('draw', 'Draw a picture!')}
                    className="min-w-[170px] min-h-[76px] px-10 py-4 rounded-3xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white flex items-center justify-center gap-3 shadow-md active:scale-95 transition-all cursor-pointer"
                  >
                    <NextArrowSvg className="w-10 h-10" />
                    <span className="text-xs font-medium text-white/80">Next</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Floating Drag Ghost while dragging a piece */}
            {dragGhost && dragGhost.moved && (
              <div
                className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2 scale-110"
                style={{ left: dragGhost.x, top: dragGhost.y }}
              >
                <div className="p-3 rounded-3xl bg-white/95 border-3 border-[#1D4ED8] shadow-lg">
                  <PartPreviewSvg
                    category={dragGhost.category}
                    partId={dragGhost.partId}
                    className="w-24 h-24"
                  />
                </div>
              </div>
            )}
          </section>
        )}

        {/* ============================================================
            SCREEN 3: DRAW (OPTIONAL)
           ============================================================ */}
        {screen === 'draw' && (
          <section aria-label="Draw" className="flex-1 flex flex-col justify-between gap-6">
            <KidDrawCanvas
              feeling={feeling}
              parts={parts}
              initialDataUrl={drawingDataUrl}
              onChangeDrawing={setDrawingDataUrl}
              onHelperSpeak={(phrase) => triggerHelper(phrase, 530)}
            />

            <div className="flex justify-center pt-2">
              <button
                type="button"
                aria-label="Next: What happens?"
                onClick={() => goToScreen('story', 'What happens next?')}
                className="min-w-[180px] min-h-[76px] px-10 py-4 rounded-3xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white flex items-center justify-center gap-3 shadow-md active:scale-95 transition-all cursor-pointer"
              >
                <NextArrowSvg className="w-10 h-10" />
                <span className="text-xs font-medium text-white/80">Next</span>
              </button>
            </div>
          </section>
        )}

        {/* ============================================================
            SCREEN 4: "WHAT HAPPENS?" (3 Big Picture Story Cards)
           ============================================================ */}
        {screen === 'story' && (
          <section
            aria-label="What happens?"
            className="flex-1 flex flex-col items-center justify-center gap-8"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 w-full max-w-4xl">
              {KID_STORIES.map((card) => {
                const active = story === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    aria-label={card.therapistLabel}
                    aria-pressed={active}
                    onClick={() => {
                      setStory(card.id);
                      triggerHelper(card.spokenPhrase, 530);
                    }}
                    className={`min-w-[140px] min-h-[220px] p-6 rounded-3xl border-4 flex flex-col items-center justify-center gap-4 transition-all active:scale-95 cursor-pointer ${
                      active
                        ? 'bg-white border-[#1D4ED8] scale-[1.03] shadow-md'
                        : 'bg-white/95 border-white hover:scale-[1.02] shadow-xs'
                    }`}
                  >
                    <StoryCardSvg story={card.id} className="w-36 h-32" />
                    <span className="text-xs font-medium text-[#6B7280]">
                      {card.therapistLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-center pt-2">
              <button
                type="button"
                aria-label="Next: Bring it to life"
                onClick={() => {
                  goToScreen('animate', 'Tap play!');
                  setIsAnimating(true);
                }}
                className="min-w-[180px] min-h-[76px] px-10 py-4 rounded-3xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white flex items-center justify-center gap-3 shadow-md active:scale-95 transition-all cursor-pointer"
              >
                <NextArrowSvg className="w-10 h-10" />
                <span className="text-xs font-medium text-white/80">Next</span>
              </button>
            </div>
          </section>
        )}

        {/* ============================================================
            SCREEN 5: BRING IT TO LIFE (Giant Play Button + Gold Star Save)
           ============================================================ */}
        {screen === 'animate' && (
          <section
            aria-label="Bring it to life"
            className="flex-1 flex flex-col items-center justify-center gap-7"
          >
            <div className="w-full max-w-3xl rounded-3xl border-4 border-white shadow-md overflow-hidden bg-white aspect-[16/10] relative">
              <CharacterCanvasStage
                feeling={feeling}
                parts={parts}
                story={story}
                drawingDataUrl={drawingDataUrl}
                playing={isAnimating}
              />

              {/* Celebratory Gold Star overlay on Save */}
              {justSavedStar && (
                <div
                  role="status"
                  className="absolute inset-0 bg-white/75 backdrop-blur-xs flex items-center justify-center"
                >
                  <GoldStarSvg className="w-36 h-36 scale-110 transition-transform" />
                </div>
              )}
            </div>

            {/* Giant Play Button + Big Gold Star Save Button */}
            <div className="flex flex-wrap items-center justify-center gap-5">
              <button
                type="button"
                aria-label={isAnimating ? 'Pause animation' : 'Play animation'}
                onClick={() => {
                  const next = !isAnimating;
                  setIsAnimating(next);
                  triggerHelper(
                    next
                      ? `${feelingSpec.spokenWord} ${getKidStorySpec(story).spokenPhrase}`
                      : 'Pause',
                    next ? 560 : 440
                  );
                }}
                className="min-w-[190px] min-h-[96px] px-12 py-5 rounded-3xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white flex items-center justify-center gap-4 shadow-lg active:scale-95 transition-all cursor-pointer"
              >
                {isAnimating ? (
                  <Pause className="w-12 h-12" aria-hidden="true" />
                ) : (
                  <Play className="w-12 h-12 fill-white" aria-hidden="true" />
                )}
                <span className="text-xs font-medium text-white/85">
                  {isAnimating ? 'Pause' : 'Play'}
                </span>
              </button>

              <button
                type="button"
                aria-label="Save to Gallery with Gold Star"
                onClick={handleSaveToGallery}
                className="min-w-[160px] min-h-[96px] px-9 py-5 rounded-3xl bg-[#FEF9C3] border-4 border-[#EAB308] hover:bg-[#FEF08A] text-[#111318] flex flex-col items-center justify-center gap-1 shadow-md active:scale-95 transition-all cursor-pointer"
              >
                <GoldStarSvg className="w-12 h-12" />
                <span className="text-[11px] font-medium text-[#713F12]">Save</span>
              </button>
            </div>
          </section>
        )}

        {/* ============================================================
            SCREEN 6: GALLERY (THE PRIDE SCREEN WITH GOLD STARS)
           ============================================================ */}
        {screen === 'gallery' && (
          <section aria-label="Gallery" className="flex-1 flex flex-col gap-7">
            <div
              data-testid="kid-gallery-grid"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              {/* Big New Episode Card */}
              <button
                type="button"
                aria-label="Make a new character"
                onClick={handleStartNewEpisode}
                className="min-h-[240px] rounded-3xl border-4 border-dashed border-[#93C5FD] bg-white/85 hover:bg-white hover:border-[#1D4ED8] flex flex-col items-center justify-center gap-3 active:scale-95 transition-all cursor-pointer"
              >
                <div className="w-20 h-20 rounded-full bg-[#EFF6FF] flex items-center justify-center text-[#1D4ED8]">
                  <Plus className="w-12 h-12" aria-hidden="true" />
                </div>
                <span className="text-xs font-medium text-[#6B7280]">New Episode</span>
              </button>

              {/* Saved Film Room Movies with Film-Reel Badge + Gold Star + First-Frame Thumbnail */}
              {films.map((film, idx) => {
                const filmFeeling = getKidFeelingSpec(film.feeling);
                const modeSpec = getFilmModeSpec(film.mode);
                return (
                  <button
                    key={film.id}
                    type="button"
                    data-testid={`gallery-film-card-${film.id}`}
                    aria-label={`Premiere movie ${idx + 1}: ${modeSpec.therapistLabel}, ${filmFeeling.therapistLabel}`}
                    onClick={() => {
                      kidAudio.tapAndSpeak('Premiere time!', 600);
                      onPlayFilmInPremiere(film);
                    }}
                    className="relative min-h-[240px] rounded-3xl border-4 border-white shadow-sm hover:scale-[1.02] active:scale-95 transition-all overflow-hidden flex flex-col items-center justify-center p-5 cursor-pointer"
                    style={{ backgroundColor: modeSpec.cardBg }}
                  >
                    {/* Gold Star badge in top-right */}
                    <div className="absolute top-3 right-3 z-20">
                      <GoldStarSvg className="w-11 h-11 drop-shadow-xs" />
                    </div>

                    {/* Film-Reel badge in top-left */}
                    <div className="absolute top-3 left-3 z-20">
                      <FilmReelBadgeSvg className="w-11 h-11 drop-shadow-xs" />
                    </div>

                    {film.thumbnailDataUrl ? (
                      <div className="w-full h-36 rounded-2xl overflow-hidden border-2 border-white shadow-xs bg-slate-900 mt-4">
                        <img
                          src={film.thumbnailDataUrl}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="relative w-44 h-40 flex items-center justify-center mt-2">
                        <CharacterSvg parts={film.parts} className="w-36 h-36" />
                      </div>
                    )}

                    <span className="mt-2.5 text-[11px] font-medium text-[#525866]">
                      Movie · {modeSpec.therapistLabel}
                    </span>
                  </button>
                );
              })}

              {/* Saved Music Room Songs with Gold Star + Music-Note Badge */}
              {songs.map((song, idx) => {
                const songFeeling = getKidFeelingSpec(song.feeling);
                const labelSpec = getFavouriteLabelSpec(song.pictureLabel);
                return (
                  <button
                    key={song.id}
                    type="button"
                    data-testid={`gallery-song-card-${song.id}`}
                    aria-label={`Dance party song ${idx + 1}: ${songFeeling.therapistLabel}, ${labelSpec.therapistLabel}`}
                    onClick={() => {
                      kidAudio.tapAndSpeak('Dance party!', 580);
                      onPlaySongInDanceParty(song);
                    }}
                    className="relative min-h-[240px] rounded-3xl border-4 border-white shadow-sm hover:scale-[1.02] active:scale-95 transition-all overflow-hidden flex flex-col items-center justify-center p-5 cursor-pointer"
                    style={{ backgroundColor: songFeeling.calmBg }}
                  >
                    {/* Gold Star badge in top-right */}
                    <div className="absolute top-3 right-3">
                      <GoldStarSvg className="w-11 h-11 drop-shadow-xs" />
                    </div>

                    {/* Music-Note badge in top-left */}
                    <div className="absolute top-3 left-3">
                      <MusicNoteBadgeSvg className="w-11 h-11 drop-shadow-xs" />
                    </div>

                    <div className="relative w-44 h-44 flex items-center justify-center">
                      <CharacterSvg parts={song.parts} className="w-36 h-36" />
                      <div className="absolute bottom-1 right-1 bg-white/95 rounded-2xl p-1.5 shadow-xs border border-black/8">
                        <FavouriteLabelSvg label={song.pictureLabel} className="w-10 h-10" />
                      </div>
                    </div>

                    <span className="mt-2 text-[11px] font-medium text-[#525866]">
                      Song · {songFeeling.therapistLabel} · {labelSpec.therapistLabel}
                    </span>
                  </button>
                );
              })}

              {episodes.map((ep, idx) => {
                const epFeeling = getKidFeelingSpec(ep.feeling);
                const epStory = getKidStorySpec(ep.story);
                return (
                  <button
                    key={ep.id}
                    type="button"
                    aria-label={`Replay episode ${idx + 1}: ${epFeeling.therapistLabel}, ${epStory.therapistLabel}`}
                    onClick={() => {
                      setReplayingEpisode(ep);
                      setReplayPlaying(true);
                      triggerHelper(`${epFeeling.spokenWord} ${epStory.spokenPhrase}`, 550);
                    }}
                    className="relative min-h-[240px] rounded-3xl border-4 border-white shadow-sm hover:scale-[1.02] active:scale-95 transition-all overflow-hidden flex flex-col items-center justify-center p-5 cursor-pointer"
                    style={{ backgroundColor: epFeeling.calmBg }}
                  >
                    {/* Proud Gold Star badge on every episode */}
                    <div className="absolute top-3 right-3">
                      <GoldStarSvg className="w-11 h-11 drop-shadow-xs" />
                    </div>

                    {/* Feeling Face indicator in top-left */}
                    <div className="absolute top-3 left-3">
                      <FeelingFaceSvg feeling={ep.feeling} className="w-11 h-11" />
                    </div>

                    {/* Character & Optional Drawing Thumbnail */}
                    <div className="relative w-44 h-44 flex items-center justify-center">
                      {ep.drawingDataUrl && (
                        <img
                          src={ep.drawingDataUrl}
                          alt=""
                          className="absolute inset-0 w-full h-full object-contain opacity-75 pointer-events-none"
                        />
                      )}
                      <CharacterSvg parts={ep.parts} className="relative z-10 w-40 h-40" />
                    </div>

                    <span className="mt-2 text-[11px] font-medium text-[#6B7280]">
                      {epFeeling.therapistLabel} · {epStory.therapistLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Gallery Replay Lightbox */}
      {replayingEpisode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Replaying episode"
          className="fixed inset-0 z-50 bg-[#111318]/75 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8"
        >
          <div className="w-full max-w-3xl bg-white rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <GoldStarSvg className="w-10 h-10" />
                <FeelingFaceSvg feeling={replayingEpisode.feeling} className="w-10 h-10" />
                <span className="text-xs font-medium text-[#6B7280]">
                  {getKidFeelingSpec(replayingEpisode.feeling).therapistLabel} ·{' '}
                  {getKidStorySpec(replayingEpisode.story).therapistLabel}
                </span>
              </div>
              <button
                type="button"
                aria-label="Close replay"
                onClick={() => {
                  setReplayingEpisode(null);
                  kidAudio.playPop(440);
                }}
                className="w-14 h-14 rounded-2xl bg-[#F3F4F6] hover:bg-[#E5E7EB] flex items-center justify-center cursor-pointer"
              >
                <X className="w-7 h-7 text-[#111318]" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden border-2 border-[#E5E7EB] aspect-[16/10]">
              <CharacterCanvasStage
                feeling={replayingEpisode.feeling}
                parts={replayingEpisode.parts}
                story={replayingEpisode.story}
                drawingDataUrl={replayingEpisode.drawingDataUrl}
                playing={replayPlaying}
              />
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                aria-label={replayPlaying ? 'Pause replay' : 'Play replay'}
                onClick={() => {
                  setReplayPlaying((p) => !p);
                  kidAudio.playPop(500);
                }}
                className="min-w-[160px] min-h-[72px] px-10 py-3 rounded-3xl bg-[#1D4ED8] text-white flex items-center justify-center gap-3 active:scale-95 cursor-pointer"
              >
                {replayPlaying ? (
                  <Pause className="w-9 h-9" aria-hidden="true" />
                ) : (
                  <Play className="w-9 h-9 fill-white" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Picture-First Home Choice Overlay (Start Over vs Main Front Page) */}
      {showHomeChoice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Home choices"
          data-testid="home-choice-modal"
          onClick={() => {
            setShowHomeChoice(false);
            kidAudio.playPop(440);
          }}
          className="fixed inset-0 z-50 bg-[#111318]/45 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white rounded-3xl border border-[#E5E7EB] p-6 sm:p-8 shadow-xl space-y-6"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <HelperBuddySvg waving={true} className="w-12 h-12 shrink-0" />
                <div>
                  <p className="font-display text-lg font-bold text-[#111318]">
                    Where would you like to go?
                  </p>
                  <p className="text-xs text-[#6B7280]">
                    Main Front Page keeps your character and drawing ready
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close home choices"
                onClick={() => {
                  setShowHomeChoice(false);
                  kidAudio.playPop(440);
                }}
                className="w-12 h-12 rounded-2xl bg-[#F3F4F6] hover:bg-[#E5E7EB] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <X className="w-6 h-6 text-[#111318]" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                aria-label="Start Over"
                onClick={handleConfirmStartOver}
                className="min-w-[120px] min-h-[152px] p-4 rounded-3xl border-4 border-[#FDE68A] bg-[#FFFBEB] hover:border-[#F59E0B] hover:scale-[1.02] active:scale-95 transition-all flex flex-col items-center justify-center gap-2 cursor-pointer"
              >
                <StartOverSvg className="w-16 h-16" />
                <span className="font-display text-sm font-bold text-[#111318]">Start Over</span>
                <span className="text-[11px] text-[#6B7280]">Pick a new feeling</span>
              </button>

              <button
                type="button"
                aria-label="Music Room"
                onClick={() => {
                  setShowHomeChoice(false);
                  kidAudio.tapAndSpeak('Music Room!', 560);
                  onOpenMusicRoom();
                }}
                className="min-w-[120px] min-h-[152px] p-4 rounded-3xl border-4 border-[#FDE68A] bg-[#FEFCE8] hover:border-[#EAB308] hover:scale-[1.02] active:scale-95 transition-all flex flex-col items-center justify-center gap-2 cursor-pointer"
              >
                <MusicStageNoteSvg className="w-16 h-16" />
                <span className="font-display text-sm font-bold text-[#111318]">Music Room</span>
                <span className="text-[11px] text-[#6B7280]">Sing, tap &amp; dance</span>
              </button>

              <button
                type="button"
                aria-label="Film Room"
                onClick={() => {
                  setShowHomeChoice(false);
                  kidAudio.tapAndSpeak('Film Room!', 580);
                  onOpenFilmRoom();
                }}
                className="min-w-[120px] min-h-[152px] p-4 rounded-3xl border-4 border-[#FECDD3] bg-[#FFF1F2] hover:border-[#E11D48] hover:scale-[1.02] active:scale-95 transition-all flex flex-col items-center justify-center gap-2 cursor-pointer"
              >
                <ClapperBoardSvg className="w-16 h-16" />
                <span className="font-display text-sm font-bold text-[#111318]">Film Room</span>
                <span className="text-[11px] text-[#6B7280]">Toys, puppets &amp; draw</span>
              </button>

              <button
                type="button"
                aria-label="Main Front Page"
                onClick={handleConfirmFrontPage}
                className="min-w-[120px] min-h-[152px] p-4 rounded-3xl border-4 border-[#BFDBFE] bg-[#EFF6FF] hover:border-[#1D4ED8] hover:scale-[1.02] active:scale-95 transition-all flex flex-col items-center justify-center gap-2 cursor-pointer"
              >
                <FrontPageSvg className="w-16 h-16" />
                <span className="font-display text-sm font-bold text-[#111318]">
                  Main Front Page
                </span>
                <span className="text-[11px] text-[#525866]">Keeps your work ready</span>
              </button>
            </div>

            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowHomeChoice(false);
                  kidAudio.playPop(440);
                }}
                className="min-h-[52px] px-7 py-3 rounded-2xl bg-[#F3F4F6] hover:bg-[#E5E7EB] text-sm font-semibold text-[#111318] active:scale-95 transition-all cursor-pointer"
              >
                Keep Playing
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
