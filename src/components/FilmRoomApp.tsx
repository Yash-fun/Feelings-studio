import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { CharacterParts, KidFeelingId } from '../types/pictureStudio';
import type {
  FilmEngagementStats,
  FilmMediaPayload,
  FilmModeId,
  FilmScreenId,
  KidFilmRecord,
  PlacedSticker,
  PuppetMoveEvent,
  PuppetMoveId,
  StickerId,
} from '../types/filmRoom';
import {
  FILM_MODES,
  FILM_STICKERS,
  STOP_MOTION_INTERVAL_MS,
  createKidFilmRecord,
  createPlacedSticker,
  getPreviousFilmScreen,
  movePlacedSticker,
} from '../lib/filmLogic';
import { getFilmMediaFromIdb, saveFilmMediaToIdb } from '../lib/filmStorage';
import { KID_FEELINGS, getKidFeelingSpec } from '../lib/pictureStudioLogic';
import { kidAudio } from '../lib/kidAudio';
import { createFriendlyMelodyBlob, musicEngine } from '../lib/musicEngine';
import { CharacterCanvasStage } from './CharacterCanvasStage';
import { FilmCameraStage, type CameraCaptureResult } from './FilmCameraStage';
import { FilmPuppetStage, type PuppetShowResult } from './FilmPuppetStage';
import { FilmDrawingStage, type DrawingFilmResult } from './FilmDrawingStage';
import {
  ClapperBoardSvg,
  FilmModeCardSvg,
  FilmReelBadgeSvg,
  StickerSvg,
} from './FilmIllustrations';
import { MusicStageNoteSvg } from './MusicIllustrations';
import {
  BackArrowSvg,
  FeelingFaceSvg,
  FrontPageSvg,
  GoldStarSvg,
  HomeHouseSvg,
  StartOverSvg,
  UndoArrowSvg,
} from './KidIllustrations';
import { Play, SlidersHorizontal, Square, Volume2, VolumeX } from 'lucide-react';

interface DraftFilm {
  mode: FilmModeId;
  videoBlob: Blob | null;
  audioBlob: Blob | null;
  frames: string[];
  puppetMoves: PuppetMoveEvent[];
  thumbnailDataUrl: string | null;
  durationSeconds: number;
}

interface FilmRoomAppProps {
  feeling: KidFeelingId;
  parts: CharacterParts;
  soundEnabled: boolean;
  onToggleSound: () => void;
  filmStats: FilmEngagementStats;
  initialPremiereFilm?: KidFilmRecord | null;
  onClearInitialPremiereFilm?: () => void;
  onFrameCaptured: () => void;
  onSaveFilm: (record: KidFilmRecord) => void;
  onOpenKidsStudio: () => void;
  onOpenMusicRoom: () => void;
  onOpenGallery: () => void;
  onReturnToFrontPage: () => void;
  onOpenTherapistCorner: () => void;
}

export const FilmRoomApp: React.FC<FilmRoomAppProps> = ({
  feeling,
  parts,
  soundEnabled,
  onToggleSound,
  filmStats,
  initialPremiereFilm,
  onClearInitialPremiereFilm,
  onFrameCaptured,
  onSaveFilm,
  onOpenKidsStudio,
  onOpenMusicRoom,
  onOpenGallery,
  onReturnToFrontPage,
  onOpenTherapistCorner,
}) => {
  const [screen, setScreen] = useState<FilmScreenId>(
    initialPremiereFilm ? 'premiere' : 'pick'
  );
  const [activeMode, setActiveMode] = useState<FilmModeId>(
    initialPremiereFilm?.mode ?? 'toys'
  );
  const [showHomeChoices, setShowHomeChoices] = useState(false);

  // Draft captured clip before saving
  const [draft, setDraft] = useState<DraftFilm | null>(null);
  const [stickers, setStickers] = useState<PlacedSticker[]>(
    initialPremiereFilm?.stickers ?? []
  );
  const [moodFeeling, setMoodFeeling] = useState<KidFeelingId>(
    initialPremiereFilm?.feeling ?? feeling
  );
  const [moodMusicEnabled, setMoodMusicEnabled] = useState<boolean>(
    initialPremiereFilm?.moodMusicEnabled ?? true
  );

  // Active saved premiere record + loaded media payload
  const [premiereFilm, setPremiereFilm] = useState<KidFilmRecord | null>(
    initialPremiereFilm ?? null
  );
  const [premiereMedia, setPremiereMedia] = useState<FilmMediaPayload | null>(null);
  const [curtainsOpen, setCurtainsOpen] = useState(false);

  // Playback state shared between Decorate & Premiere
  const [isPlaying, setIsPlaying] = useState(false);
  const [frameIdx, setFrameIdx] = useState(0);
  const [activePuppetMove, setActivePuppetMove] = useState<PuppetMoveId | null>('wave');
  const [videoObjectUrl, setVideoObjectUrl] = useState<string | null>(null);

  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const draggingStickerUidRef = useRef<string | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const audioEnergyRef = useRef<number>(0);
  const playbackTimersRef = useRef<number[]>([]);

  const clearPlaybackTimers = useCallback(() => {
    for (const id of playbackTimersRef.current) {
      window.clearTimeout(id);
    }
    playbackTimersRef.current = [];
  }, []);

  const stopAllPlayback = useCallback(() => {
    clearPlaybackTimers();
    musicEngine.stopMoodBacking();
    musicEngine.stopPlayback();
    audioEnergyRef.current = 0;
    if (videoElRef.current) {
      videoElRef.current.pause();
      videoElRef.current.currentTime = 0;
    }
    setIsPlaying(false);
  }, [clearPlaybackTimers]);

  // Sync sound engine enabled state
  useEffect(() => {
    kidAudio.setEnabled(soundEnabled);
    musicEngine.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      stopAllPlayback();
    };
  }, [stopAllPlayback]);

  // Load media payload from IndexedDB if opening an existing film directly into Premiere
  useEffect(() => {
    if (!initialPremiereFilm) return;
    setPremiereFilm(initialPremiereFilm);
    setActiveMode(initialPremiereFilm.mode);
    setStickers(initialPremiereFilm.stickers);
    setMoodFeeling(initialPremiereFilm.feeling);
    setMoodMusicEnabled(initialPremiereFilm.moodMusicEnabled);
    setScreen('premiere');
    setCurtainsOpen(false);

    let cancelled = false;
    void (async () => {
      const payload = await getFilmMediaFromIdb(initialPremiereFilm.id);
      if (!cancelled) {
        setPremiereMedia(payload);
      }
    })();

    const openTimer = window.setTimeout(() => {
      setCurtainsOpen(true);
      musicEngine.playPad('clap');
      kidAudio.playStarChime();
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(openTimer);
    };
  }, [initialPremiereFilm]);

  // Manage object URL for videoBlob playback (either draft in Decorate or saved media in Premiere)
  const activeVideoBlob =
    screen === 'decorate' ? draft?.videoBlob ?? null : premiereMedia?.videoBlob ?? null;

  useEffect(() => {
    if (!activeVideoBlob) {
      setVideoObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(activeVideoBlob);
    setVideoObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [activeVideoBlob]);

  // Active frames array for stop-motion / drawing preview or premiere
  const activeFrames =
    screen === 'decorate'
      ? draft?.frames ?? []
      : premiereMedia?.frames ??
        (premiereFilm?.thumbnailDataUrl ? [premiereFilm.thumbnailDataUrl] : []);

  // Frame loop timer when playing stop-motion or drawing timelapse frames
  useEffect(() => {
    if (!isPlaying || videoObjectUrl || activeFrames.length <= 1) return;
    setFrameIdx(0);
    const id = window.setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % activeFrames.length);
    }, STOP_MOTION_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [isPlaying, videoObjectUrl, activeFrames]);

  const handleSelectMode = (mode: FilmModeId, spokenPrompt: string) => {
    stopAllPlayback();
    kidAudio.tapAndSpeak(spokenPrompt, 540);
    setActiveMode(mode);
    setDraft(null);
    setStickers([]);
    setScreen(mode);
  };

  const handleCameraComplete = (result: CameraCaptureResult) => {
    setDraft({
      mode: result.mode,
      videoBlob: result.videoBlob,
      audioBlob: null,
      frames: result.frames,
      puppetMoves: [],
      thumbnailDataUrl: result.thumbnailDataUrl,
      durationSeconds: result.durationSeconds,
    });
    setStickers([]);
    setMoodFeeling(feeling);
    setMoodMusicEnabled(true);
    setScreen('decorate');
    kidAudio.speak('Add stickers or music!');
  };

  const handlePuppetComplete = (result: PuppetShowResult) => {
    setDraft({
      mode: 'puppet',
      videoBlob: null,
      audioBlob: result.audioBlob,
      frames: [],
      puppetMoves: result.puppetMoves,
      thumbnailDataUrl: null,
      durationSeconds: result.durationSeconds,
    });
    setStickers([]);
    setMoodFeeling(feeling);
    setMoodMusicEnabled(true);
    setScreen('decorate');
    kidAudio.speak('Add stickers or music!');
  };

  const handleDrawingComplete = (result: DrawingFilmResult) => {
    setDraft({
      mode: 'drawing',
      videoBlob: result.videoBlob,
      audioBlob: null,
      frames: result.frames,
      puppetMoves: [],
      thumbnailDataUrl: result.thumbnailDataUrl,
      durationSeconds: result.durationSeconds,
    });
    setStickers([]);
    setMoodFeeling(feeling);
    setMoodMusicEnabled(true);
    setScreen('decorate');
    kidAudio.speak('Add stickers or music!');
  };

  // Sticker interactions (Screen F: tap to add, drag with Pointer Events to move)
  const handleAddSticker = (stickerId: StickerId, spokenWord: string) => {
    kidAudio.tapAndSpeak(spokenWord, 620);
    setStickers((prev) => [...prev, createPlacedSticker(stickerId, prev.length)]);
  };

  const handleUndoSticker = () => {
    if (stickers.length === 0) return;
    kidAudio.playPop(420);
    setStickers((prev) => prev.slice(0, -1));
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const uid = draggingStickerUidRef.current;
    const box = stageBoxRef.current;
    if (!uid || !box) return;
    const rect = box.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setStickers((prev) => movePlacedSticker(prev, uid, nx, ny));
  };

  const handleStagePointerUp = () => {
    draggingStickerUidRef.current = null;
  };

  const handleSelectMoodMusic = (nextFeeling: KidFeelingId, spokenLabel: string) => {
    kidAudio.tapAndSpeak(spokenLabel, 540);
    if (moodMusicEnabled && moodFeeling === nextFeeling) {
      setMoodMusicEnabled(false);
      musicEngine.stopMoodBacking();
      return;
    }
    setMoodFeeling(nextFeeling);
    setMoodMusicEnabled(true);
    musicEngine.startMoodBacking(nextFeeling);
    window.setTimeout(() => {
      if (!isPlaying) {
        musicEngine.stopMoodBacking();
      }
    }, 2600);
  };

  // Save clip to IndexedDB and launch Screen G: Premiere with parting curtains + clapping!
  const handleLaunchPremiere = async () => {
    stopAllPlayback();
    const currentDraft: DraftFilm = draft ?? {
      mode: activeMode,
      videoBlob: null,
      audioBlob: null,
      frames: [],
      puppetMoves: [{ move: 'dance', offsetMs: 0 }],
      thumbnailDataUrl: null,
      durationSeconds: 4,
    };

    const record = createKidFilmRecord({
      mode: currentDraft.mode,
      feeling: moodFeeling,
      moodMusicEnabled,
      durationSeconds: currentDraft.durationSeconds,
      frameCount: currentDraft.frames.length,
      stickers,
      puppetMoves: currentDraft.puppetMoves,
      parts,
      thumbnailDataUrl: currentDraft.thumbnailDataUrl,
      hasVideoBlob: Boolean(currentDraft.videoBlob),
      hasFramesPayload: currentDraft.frames.length > 0,
      hasAudioBlob: Boolean(currentDraft.audioBlob),
    });

    const payload: FilmMediaPayload = {
      id: record.id,
      videoBlob: currentDraft.videoBlob,
      audioBlob: currentDraft.audioBlob,
      frames: currentDraft.frames,
    };

    await saveFilmMediaToIdb(payload);
    onSaveFilm(record);

    setPremiereFilm(record);
    setPremiereMedia(payload);
    setCurtainsOpen(false);
    setScreen('premiere');

    window.setTimeout(() => {
      setCurtainsOpen(true);
      musicEngine.playPad('clap');
      kidAudio.playStarChime();
      kidAudio.speak('Yay! Premiere time!');
    }, 260);
  };

  // Play / Stop movie in Decorate or Premiere
  const handleToggleMoviePlayback = async () => {
    if (isPlaying) {
      stopAllPlayback();
      return;
    }

    const modeToPlay = screen === 'decorate' ? draft?.mode ?? activeMode : premiereFilm?.mode ?? activeMode;
    const movesToPlay =
      screen === 'decorate' ? draft?.puppetMoves ?? [] : premiereFilm?.puppetMoves ?? [];
    const audioBlobToPlay =
      screen === 'decorate' ? draft?.audioBlob ?? null : premiereMedia?.audioBlob ?? null;
    const durationSec =
      screen === 'decorate' ? draft?.durationSeconds ?? 5 : premiereFilm?.durationSeconds ?? 5;

    setIsPlaying(true);
    clearPlaybackTimers();

    if (moodMusicEnabled) {
      musicEngine.startMoodBacking(moodFeeling);
    }

    if (videoObjectUrl && videoElRef.current) {
      videoElRef.current.currentTime = 0;
      void videoElRef.current.play().catch(() => {});
    }

    if (modeToPlay === 'puppet') {
      const sequence: PuppetMoveEvent[] =
        movesToPlay.length > 0
          ? movesToPlay
          : [
              { move: 'wave', offsetMs: 0 },
              { move: 'jump', offsetMs: 1200 },
              { move: 'dance', offsetMs: 2400 },
            ];
      for (const ev of sequence) {
        const id = window.setTimeout(() => setActivePuppetMove(ev.move), ev.offsetMs);
        playbackTimersRef.current.push(id);
      }

      const voiceBlob = audioBlobToPlay ?? createFriendlyMelodyBlob(moodFeeling, Math.min(6, durationSec));
      await musicEngine.playRecordingBlob(voiceBlob, 'normal', {
        onLevel: (lvl) => {
          audioEnergyRef.current = lvl;
        },
        onEnded: () => {
          stopAllPlayback();
        },
      });
      return;
    }

    // Auto-stop after clip duration for stop-motion / drawing / silent video
    const endTimer = window.setTimeout(() => {
      stopAllPlayback();
    }, Math.max(4, durationSec) * 1000);
    playbackTimersRef.current.push(endTimer);
  };

  const handleBack = () => {
    stopAllPlayback();
    kidAudio.playPop(440);
    if (initialPremiereFilm && screen === 'premiere') {
      onClearInitialPremiereFilm?.();
      onOpenGallery();
      return;
    }
    const prev = getPreviousFilmScreen(screen, activeMode);
    if (prev === 'exit') {
      onOpenKidsStudio();
    } else {
      setScreen(prev);
    }
  };

  const handleStartOver = () => {
    stopAllPlayback();
    onClearInitialPremiereFilm?.();
    setShowHomeChoices(false);
    setDraft(null);
    setPremiereFilm(null);
    setPremiereMedia(null);
    setStickers([]);
    setScreen('pick');
    kidAudio.tapAndSpeak('Film Room!', 560);
  };

  const stageBgSpec = getKidFeelingSpec(moodFeeling);
  const displayMode =
    screen === 'premiere' && premiereFilm ? premiereFilm.mode : draft?.mode ?? activeMode;
  const displayParts =
    screen === 'premiere' && premiereFilm ? premiereFilm.parts : parts;
  const displayStickers =
    screen === 'premiere' && premiereFilm ? premiereFilm.stickers : stickers;

  const renderMovieViewport = (interactiveStickers: boolean) => (
    <div
      ref={stageBoxRef}
      onPointerMove={interactiveStickers ? handleStagePointerMove : undefined}
      onPointerUp={interactiveStickers ? handleStagePointerUp : undefined}
      onPointerCancel={interactiveStickers ? handleStagePointerUp : undefined}
      className="relative w-full aspect-[16/10] max-h-[48vh] rounded-[28px] overflow-hidden border-4 border-white shadow-xl bg-slate-900 select-none"
    >
      {/* Underlying Media Layer */}
      {displayMode === 'puppet' ? (
        <CharacterCanvasStage
          feeling={moodFeeling}
          parts={displayParts}
          story="gets-hug"
          drawingDataUrl={null}
          playing={isPlaying}
          puppetMove={activePuppetMove}
          audioEnergyRef={audioEnergyRef}
          className="w-full h-full block"
        />
      ) : videoObjectUrl ? (
        <video
          ref={videoElRef}
          src={videoObjectUrl}
          playsInline
          muted
          loop
          className="w-full h-full object-cover"
        />
      ) : activeFrames.length > 0 ? (
        <img
          src={activeFrames[frameIdx % activeFrames.length]}
          alt="Movie frame"
          className="w-full h-full object-cover"
        />
      ) : (
        <div
          style={{ backgroundColor: stageBgSpec.calmBg }}
          className="w-full h-full flex flex-col items-center justify-center gap-3 p-6"
        >
          <ClapperBoardSvg className="w-24 h-24" />
          <span className="text-xs font-bold text-slate-600">Your movie is ready!</span>
        </div>
      )}

      {/* Draggable / Placed Stickers Overlay */}
      {displayStickers.map((stk) => (
        <div
          key={stk.uid}
          data-testid={`placed-sticker-${stk.stickerId}`}
          style={{
            left: `${stk.x * 100}%`,
            top: `${stk.y * 100}%`,
            transform: 'translate(-50%, -50%)',
          }}
          onPointerDown={
            interactiveStickers
              ? (e) => {
                  e.stopPropagation();
                  draggingStickerUidRef.current = stk.uid;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  kidAudio.playPop(640);
                }
              : undefined
          }
          className={`absolute z-20 ${
            interactiveStickers
              ? 'cursor-grab active:cursor-grabbing touch-none hover:scale-110 transition-transform'
              : 'pointer-events-none'
          }`}
        >
          <StickerSvg stickerId={stk.stickerId} className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-md" />
        </div>
      ))}

      {/* Premiere Animated Red Curtains */}
      {screen === 'premiere' && (
        <>
          <div
            aria-hidden="true"
            data-testid="premiere-curtain-left"
            className={`absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-rose-700 via-rose-600 to-red-700 border-r-4 border-amber-300 z-30 transition-transform duration-1000 ease-out pointer-events-none ${
              curtainsOpen ? '-translate-x-[92%]' : 'translate-x-0'
            }`}
          />
          <div
            aria-hidden="true"
            data-testid="premiere-curtain-right"
            className={`absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-rose-700 via-rose-600 to-red-700 border-l-4 border-amber-300 z-30 transition-transform duration-1000 ease-out pointer-events-none ${
              curtainsOpen ? 'translate-x-[92%]' : 'translate-x-0'
            }`}
          />
          {/* Gold Star + Film-Reel Badges in Premiere corner (clear of parted curtains) */}
          <div className="absolute top-3 right-12 z-20 flex items-center gap-1.5 bg-white/95 rounded-2xl px-2.5 py-1 shadow-md border-2 border-amber-300">
            <FilmReelBadgeSvg className="w-8 h-8" />
            <GoldStarSvg className="w-8 h-8" />
          </div>
        </>
      )}
    </div>
  );

  return (
    <div
      style={{ backgroundColor: screen === 'pick' ? '#FFFBEB' : stageBgSpec.calmBg }}
      className="min-h-screen w-full flex flex-col transition-colors duration-500 overflow-x-hidden"
    >
      {/* Permanent Top Navigation Chrome: Home + Back in top-left, Sound + Gallery + Therapist in top-right */}
      <header className="w-full max-w-5xl mx-auto px-4 pt-4 pb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              kidAudio.playPop(500);
              setShowHomeChoices(true);
            }}
            aria-label="Home"
            data-testid="film-home-btn"
            className="w-16 h-16 rounded-2xl bg-white border-4 border-amber-300 shadow-md flex flex-col items-center justify-center active:scale-95 transition-transform"
          >
            <HomeHouseSvg className="w-9 h-9 text-amber-600" />
            <span className="text-[9px] font-bold text-slate-500 leading-none">Home</span>
          </button>

          <button
            type="button"
            onClick={handleBack}
            aria-label="Back"
            data-testid="film-back-btn"
            className="w-16 h-16 rounded-2xl bg-white border-4 border-sky-300 shadow-md flex flex-col items-center justify-center active:scale-95 transition-transform"
          >
            <BackArrowSvg className="w-9 h-9 text-sky-600" />
            <span className="text-[9px] font-bold text-slate-500 leading-none">Back</span>
          </button>
        </div>

        {/* Tiny therapist-only room label */}
        <div className="hidden sm:flex items-center gap-2 bg-white/85 px-3.5 py-1.5 rounded-full border border-slate-200 shadow-xs">
          <ClapperBoardSvg className="w-6 h-6" />
          <span className="text-xs font-extrabold text-slate-700 tracking-wide">
            Film Room
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute sound' : 'Turn sound on'}
            className="w-14 h-14 rounded-2xl bg-white border-2 border-slate-200 shadow-sm flex items-center justify-center active:scale-95 text-slate-700"
          >
            {soundEnabled ? (
              <Volume2 className="w-7 h-7" aria-hidden="true" />
            ) : (
              <VolumeX className="w-7 h-7 text-slate-400" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              stopAllPlayback();
              kidAudio.tapAndSpeak('Gallery', 540);
              onOpenGallery();
            }}
            aria-label="Gallery"
            className="w-14 h-14 rounded-2xl bg-white border-2 border-amber-200 shadow-sm flex items-center justify-center active:scale-95"
          >
            <GoldStarSvg className="w-8 h-8" />
          </button>

          <button
            type="button"
            onClick={() => {
              stopAllPlayback();
              onOpenTherapistCorner();
            }}
            aria-label="Therapist corner"
            data-testid="film-therapist-btn"
            className="w-12 h-12 rounded-2xl bg-white/80 hover:bg-white border border-slate-200 text-slate-500 flex items-center justify-center"
          >
            <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Screen Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-4 flex flex-col items-center justify-center">
        {/* SCREEN A: Pick a way to film (4 big picture cards) */}
        {screen === 'pick' && (
          <div className="w-full max-w-3xl flex flex-col items-center gap-5">
            <div className="flex items-center gap-2.5 bg-white/90 px-4 py-2 rounded-full border-2 border-amber-200 shadow-xs">
              <ClapperBoardSvg className="w-9 h-9" />
              <span className="text-xs font-bold text-slate-600">
                Pick a way to film
              </span>
            </div>

            <div className="w-full grid grid-cols-2 gap-4 sm:gap-6">
              {FILM_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => handleSelectMode(mode.id, mode.spokenPrompt)}
                  aria-label={mode.therapistLabel}
                  data-testid={`film-mode-${mode.id}`}
                  style={{
                    backgroundColor: mode.cardBg,
                    borderColor: mode.borderHex,
                  }}
                  className="min-w-[130px] min-h-[180px] sm:min-h-[210px] p-4 sm:p-6 rounded-[32px] border-4 shadow-lg hover:scale-[1.02] active:scale-95 transition-transform flex flex-col items-center justify-center gap-2"
                >
                  <FilmModeCardSvg mode={mode.id} className="w-28 h-28 sm:w-32 sm:h-32" />
                  <span className="text-xs font-extrabold text-slate-700">
                    {mode.therapistLabel}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* SCREEN B & C: Free Video ("Film my toys") & Stop-Motion ("Make it move") */}
        {(screen === 'toys' || screen === 'stop-motion') && (
          <FilmCameraStage
            mode={screen}
            allowFrontCamera={filmStats.allowFrontCamera}
            onFrameCaptured={onFrameCaptured}
            onComplete={handleCameraComplete}
          />
        )}

        {/* SCREEN D: Puppet Show */}
        {screen === 'puppet' && (
          <FilmPuppetStage
            feeling={feeling}
            parts={parts}
            onComplete={handlePuppetComplete}
          />
        )}

        {/* SCREEN E: Film My Drawing */}
        {screen === 'drawing' && (
          <FilmDrawingStage onComplete={handleDrawingComplete} />
        )}

        {/* SCREEN F: Decorate ("Sticker fun" + "Add mood music") */}
        {screen === 'decorate' && (
          <div className="w-full max-w-4xl flex flex-col items-center gap-4">
            {renderMovieViewport(true)}

            {/* 8 Big Draggable Stickers Tray */}
            <div className="w-full bg-white/95 rounded-3xl p-3 border-2 border-amber-200 shadow-sm flex flex-col gap-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-bold text-slate-500">
                  Sticker fun — tap to add, drag to move
                </span>
                {stickers.length > 0 && (
                  <button
                    type="button"
                    onClick={handleUndoSticker}
                    aria-label="Undo last sticker"
                    className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700"
                  >
                    <UndoArrowSvg className="w-4 h-4" />
                    Undo
                  </button>
                )}
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {FILM_STICKERS.map((stk) => (
                  <button
                    key={stk.id}
                    type="button"
                    onClick={() => handleAddSticker(stk.id, stk.spokenWord)}
                    aria-label={`Add ${stk.therapistLabel} sticker`}
                    data-testid={`sticker-btn-${stk.id}`}
                    className="min-h-[68px] rounded-2xl bg-amber-50/70 hover:bg-amber-100 border-2 border-amber-200 flex items-center justify-center active:scale-90 transition-transform"
                  >
                    <StickerSvg stickerId={stk.id} className="w-12 h-12" />
                  </button>
                ))}
              </div>
            </div>

            {/* Mood Music Row (4 feeling faces) + Play Preview + Premiere Star Button */}
            <div className="w-full flex flex-wrap items-center justify-between gap-3 bg-white/95 rounded-3xl p-3 border-2 border-sky-200 shadow-sm">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold text-slate-500 mr-1">
                  Mood music:
                </span>
                {KID_FEELINGS.map((f) => {
                  const selected = moodMusicEnabled && moodFeeling === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => handleSelectMoodMusic(f.id, f.spokenWord)}
                      aria-label={`${f.therapistLabel} mood music`}
                      data-testid={`film-mood-${f.id}`}
                      style={{
                        backgroundColor: selected ? f.calmBg : '#F8FAFC',
                        borderColor: selected ? f.borderHex : '#E2E8F0',
                      }}
                      className={`w-14 h-14 rounded-2xl border-3 flex items-center justify-center active:scale-95 transition-transform ${
                        selected ? 'ring-2 ring-amber-400 scale-105' : ''
                      }`}
                    >
                      <FeelingFaceSvg feeling={f.id} className="w-11 h-11" />
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 ml-auto">
                <button
                  type="button"
                  onClick={() => void handleToggleMoviePlayback()}
                  aria-label={isPlaying ? 'Stop preview' : 'Preview movie'}
                  className="min-w-[104px] h-16 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white border-4 border-white shadow-md flex items-center justify-center gap-1.5 font-extrabold text-xs active:scale-95"
                >
                  {isPlaying ? (
                    <Square className="w-6 h-6 fill-white" aria-hidden="true" />
                  ) : (
                    <Play className="w-6 h-6 fill-white ml-0.5" aria-hidden="true" />
                  )}
                  <span>{isPlaying ? 'Stop' : 'Watch'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleLaunchPremiere()}
                  aria-label="Premiere movie"
                  data-testid="launch-premiere-btn"
                  className="min-w-[136px] h-16 px-5 rounded-2xl bg-amber-400 hover:bg-amber-500 text-slate-900 border-4 border-white shadow-lg flex items-center justify-center gap-2 font-extrabold text-xs active:scale-95"
                >
                  <GoldStarSvg className="w-9 h-9" />
                  <span>Premiere!</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SCREEN G: Premiere (Parting Curtains, Clapping Sound, Big Play Button, Gold Star) */}
        {screen === 'premiere' && (
          <div className="w-full max-w-4xl flex flex-col items-center gap-5">
            {renderMovieViewport(false)}

            {/* Giant Play Button + Gallery & Make Another */}
            <div className="flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => void handleToggleMoviePlayback()}
                aria-label={isPlaying ? 'Stop premiere movie' : 'Play premiere movie'}
                data-testid="premiere-play-btn"
                className="min-w-[144px] min-h-[112px] px-7 py-3 rounded-[32px] bg-emerald-500 hover:bg-emerald-600 text-white border-4 border-white shadow-xl flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
              >
                {isPlaying ? (
                  <Square className="w-11 h-11 fill-white" aria-hidden="true" />
                ) : (
                  <Play className="w-11 h-11 fill-white ml-0.5" aria-hidden="true" />
                )}
                <span className="text-xs font-extrabold">
                  {isPlaying ? 'Stop' : 'Play Movie'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopAllPlayback();
                  onClearInitialPremiereFilm?.();
                  kidAudio.tapAndSpeak('Gallery', 580);
                  onOpenGallery();
                }}
                aria-label="Go to Gallery"
                data-testid="premiere-gallery-btn"
                className="min-w-[132px] min-h-[112px] px-5 py-3 rounded-[32px] bg-amber-100 hover:bg-amber-200 text-amber-950 border-4 border-amber-400 shadow-lg flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
              >
                <GoldStarSvg className="w-12 h-12" />
                <span className="text-xs font-extrabold">Gallery</span>
              </button>

              <button
                type="button"
                onClick={handleStartOver}
                aria-label="Make another movie"
                data-testid="premiere-another-btn"
                className="min-w-[132px] min-h-[112px] px-5 py-3 rounded-[32px] bg-white hover:bg-sky-50 text-slate-800 border-4 border-sky-300 shadow-lg flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
              >
                <ClapperBoardSvg className="w-12 h-12" />
                <span className="text-xs font-extrabold">New Movie</span>
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Home Choice Overlay (Picture-First, preserves child's work!) */}
      {showHomeChoices && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose where to go"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-xl bg-white rounded-[36px] border-4 border-amber-300 shadow-2xl p-6 flex flex-col items-center gap-5">
            <div className="grid grid-cols-2 gap-4 w-full">
              <button
                type="button"
                onClick={handleStartOver}
                aria-label="Start over in Film Room"
                className="min-h-[124px] p-4 rounded-3xl bg-amber-50 hover:bg-amber-100 border-4 border-amber-300 flex flex-col items-center justify-center gap-1.5 active:scale-95"
              >
                <StartOverSvg className="w-14 h-14" />
                <span className="text-xs font-extrabold text-slate-800">Start Over</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopAllPlayback();
                  setShowHomeChoices(false);
                  onOpenKidsStudio();
                }}
                aria-label="Go to Kids Studio"
                className="min-h-[124px] p-4 rounded-3xl bg-sky-50 hover:bg-sky-100 border-4 border-sky-300 flex flex-col items-center justify-center gap-1.5 active:scale-95"
              >
                <FeelingFaceSvg feeling="happy" className="w-14 h-14" />
                <span className="text-xs font-extrabold text-slate-800">Kids Studio</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopAllPlayback();
                  setShowHomeChoices(false);
                  onOpenMusicRoom();
                }}
                aria-label="Go to Music Room"
                className="min-h-[124px] p-4 rounded-3xl bg-violet-50 hover:bg-violet-100 border-4 border-violet-300 flex flex-col items-center justify-center gap-1.5 active:scale-95"
              >
                <MusicStageNoteSvg className="w-14 h-14" />
                <span className="text-xs font-extrabold text-slate-800">Music Room</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopAllPlayback();
                  setShowHomeChoices(false);
                  onReturnToFrontPage();
                }}
                aria-label="Go to Front Page"
                className="min-h-[124px] p-4 rounded-3xl bg-emerald-50 hover:bg-emerald-100 border-4 border-emerald-300 flex flex-col items-center justify-center gap-1.5 active:scale-95"
              >
                <FrontPageSvg className="w-14 h-14" />
                <span className="text-xs font-extrabold text-slate-800">Front Page</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowHomeChoices(false)}
              className="px-6 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600"
            >
              Keep Playing
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
