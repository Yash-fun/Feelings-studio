import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Circle,
  Music,
  Pause,
  Play,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  CharacterParts,
  KidFeelingId,
  TherapistTrackerState,
} from '../types/pictureStudio';
import type {
  FavouriteLabelId,
  KidSongRecord,
  MusicActivityId,
  MusicEngagementStats,
  MusicScreenId,
  PadTapEvent,
  SoundPadId,
  VoiceEffectId,
} from '../types/musicRoom';
import { KID_FEELINGS, getKidFeelingSpec } from '../lib/pictureStudioLogic';
import {
  FAVOURITE_LABELS,
  MOOD_BACKING_SPECS,
  MUSIC_ACTIVITIES,
  SOUND_PADS,
  VOICE_EFFECTS,
  computeMicMeterScale,
  createKidSongRecord,
  getFavouriteLabelSpec,
  getNextVoiceEffect,
  getPreviousMusicScreen,
  getSoundPadSpec,
  getVoiceEffectSpec,
  normalizePadEvents,
} from '../lib/musicLogic';
import { kidAudio } from '../lib/kidAudio';
import { createFriendlyMelodyBlob, musicEngine } from '../lib/musicEngine';
import { getSongBlobFromIdb, saveSongBlobToIdb } from '../lib/musicStorage';
import {
  BackArrowSvg,
  CharacterSvg,
  FeelingFaceSvg,
  FrontPageSvg,
  GoldStarSvg,
  HelperBuddySvg,
  HomeHouseSvg,
  NextArrowSvg,
} from './KidIllustrations';
import {
  AdultSpeakerSvg,
  FavouriteLabelSvg,
  FavouriteStarCardSvg,
  GiantMicSvg,
  MusicNoteBadgeSvg,
  MusicStageNoteSvg,
  PlayMakeCardSvg,
  SingMicCardSvg,
  SoundPadSvg,
  TryAgainArrowsSvg,
  VoiceEffectSvg,
} from './MusicIllustrations';
import { CharacterCanvasStage } from './CharacterCanvasStage';
import { ClapperBoardSvg } from './FilmIllustrations';

interface MusicRoomAppProps {
  characterParts: CharacterParts;
  initialFeeling: KidFeelingId;
  drawingDataUrl: string | null;
  songs: KidSongRecord[];
  initialDanceSong?: KidSongRecord | null;
  tracker: TherapistTrackerState;
  musicStats: MusicEngagementStats;
  onSaveSong: (song: KidSongRecord) => void;
  onRecordPadTap: () => void;
  onRecordSingingSeconds: (seconds: number) => void;
  onOpenTherapist: () => void;
  onOpenGallery: () => void;
  onOpenKidsStudio: () => void;
  onOpenFilmRoom?: () => void;
  onExitToFrontPage: () => void;
  onSilentTickSecond: () => void;
}

export function MusicRoomApp({
  characterParts,
  initialFeeling,
  drawingDataUrl,
  songs,
  initialDanceSong = null,
  tracker,
  musicStats,
  onSaveSong,
  onRecordPadTap,
  onRecordSingingSeconds,
  onOpenTherapist,
  onOpenGallery,
  onOpenKidsStudio,
  onOpenFilmRoom,
  onExitToFrontPage,
  onSilentTickSecond,
}: MusicRoomAppProps) {
  const [screen, setScreen] = useState<MusicScreenId>(() =>
    initialDanceSong ? 'dance' : 'hub'
  );
  const [activity, setActivity] = useState<MusicActivityId>(
    initialDanceSong?.activity ?? 'sing'
  );
  const [feeling, setFeeling] = useState<KidFeelingId>(
    initialDanceSong?.feeling ?? initialFeeling
  );
  const [backingOn, setBackingOn] = useState<boolean>(false);

  // Recording & Voice Changer state
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedDuration, setRecordedDuration] = useState<number>(0);
  const [isPlayingPreview, setIsPlayingPreview] = useState<boolean>(false);
  const [voiceEffect, setVoiceEffect] = useState<VoiceEffectId>(
    initialDanceSong?.voiceEffect ?? 'normal'
  );
  const [micLevel, setMicLevel] = useState<number>(0);

  // Screen C: Play and make (6 sound pads + recorded tune sequence)
  const [jigglingPad, setJigglingPad] = useState<SoundPadId | null>(null);
  const [isRecordingTune, setIsRecordingTune] = useState<boolean>(false);
  const [padEvents, setPadEvents] = useState<PadTapEvent[]>([]);
  const tuneStartRef = useRef<number>(0);
  const jiggleTimeoutRef = useRef<number | null>(null);

  // Screen D: My favourite song
  const [adultCueActive, setAdultCueActive] = useState<boolean>(false);
  const [selectedLabel, setSelectedLabel] = useState<FavouriteLabelId>('rocket');

  // Screen E: Dance Party
  const [danceSong, setDanceSong] = useState<KidSongRecord | null>(initialDanceSong);
  const [danceBlob, setDanceBlob] = useState<Blob | null>(null);
  const [isDancing, setIsDancing] = useState<boolean>(false);
  const [justSavedStar, setJustSavedStar] = useState<boolean>(false);
  const danceEnergyRef = useRef<number>(0);

  // Home Choice Overlay
  const [showHomeChoice, setShowHomeChoice] = useState<boolean>(false);

  // Friendly Waving Helper Buddy
  const [helperWaving, setHelperWaving] = useState<boolean>(false);
  const [helperEcho, setHelperEcho] = useState<string>('');
  const waveTimeoutRef = useRef<number | null>(null);

  // Preload all 6 pad WAV files & sync therapist sound/volume settings
  useEffect(() => {
    musicEngine.preloadPads();
  }, []);

  useEffect(() => {
    kidAudio.setEnabled(tracker.soundEnabled);
    musicEngine.setEnabled(tracker.soundEnabled);
  }, [tracker.soundEnabled]);

  useEffect(() => {
    musicEngine.setVolumeLimit(musicStats.volumeLimit);
  }, [musicStats.volumeLimit]);

  // Silent background session second counter (never shown to child)
  useEffect(() => {
    const id = window.setInterval(() => {
      onSilentTickSecond();
    }, 1000);
    return () => window.clearInterval(id);
  }, [onSilentTickSecond]);

  // Stop all audio cleanly when unmounting
  useEffect(() => {
    return () => {
      musicEngine.stopAll();
    };
  }, []);

  // Load initialDanceSong blob if opened directly from Gallery
  useEffect(() => {
    if (!initialDanceSong) return;
    setDanceSong(initialDanceSong);
    setFeeling(initialDanceSong.feeling);
    setVoiceEffect(initialDanceSong.voiceEffect);
    setScreen('dance');
    void (async () => {
      const stored = initialDanceSong.hasAudioBlob
        ? await getSongBlobFromIdb(initialDanceSong.id)
        : null;
      setDanceBlob(stored);
    })();
  }, [initialDanceSong]);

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

  const triggerHelper = useCallback((spokenText: string, pitch = 500) => {
    kidAudio.tapAndSpeak(spokenText, pitch);
    setHelperEcho(spokenText);
    setHelperWaving(true);
    if (waveTimeoutRef.current) window.clearTimeout(waveTimeoutRef.current);
    waveTimeoutRef.current = window.setTimeout(() => {
      setHelperWaving(false);
    }, 1100);
  }, []);

  const stopActiveAudio = useCallback(() => {
    musicEngine.stopMoodBacking();
    musicEngine.stopPadSequence();
    musicEngine.stopPlayback();
    setBackingOn(false);
    setIsPlayingPreview(false);
    setIsDancing(false);
    danceEnergyRef.current = 0;
  }, []);

  const resetCurrentTake = useCallback(() => {
    stopActiveAudio();
    setIsRecording(false);
    setRecordedBlob(null);
    setRecordedDuration(0);
    setMicLevel(0);
    setIsRecordingTune(false);
    setPadEvents([]);
    setAdultCueActive(false);
  }, [stopActiveAudio]);

  const goToScreen = (next: MusicScreenId, spoken?: string) => {
    stopActiveAudio();
    setScreen(next);
    if (spoken) {
      triggerHelper(spoken, 520);
    } else {
      kidAudio.playPop(510);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleGoBack = () => {
    if (showHomeChoice) {
      setShowHomeChoice(false);
      kidAudio.playPop(440);
      return;
    }
    const prev = getPreviousMusicScreen(screen, activity);
    if (prev === 'exit') {
      stopActiveAudio();
      kidAudio.playPop(460);
      onOpenKidsStudio();
      return;
    }
    goToScreen(prev);
  };

  const handleGoHome = () => {
    stopActiveAudio();
    setShowHomeChoice(true);
    triggerHelper('Music Room, Kids Studio, or Front Page?', 500);
  };

  // Screen A: Toggle mood backing music
  const handlePickMood = (id: KidFeelingId) => {
    const spec = getKidFeelingSpec(id);
    setFeeling(id);
    triggerHelper(spec.spokenWord, 540);
    musicEngine.startMoodBacking(id);
    setBackingOn(true);
  };

  const handleToggleBacking = () => {
    if (backingOn) {
      musicEngine.stopMoodBacking();
      setBackingOn(false);
      kidAudio.playPop(440);
    } else {
      musicEngine.startMoodBacking(feeling);
      setBackingOn(true);
      kidAudio.playPop(560);
    }
  };

  // Screen B / C / D: Giant Red Microphone Record / Stop
  const handleToggleMic = async () => {
    if (isRecording) {
      const result = await musicEngine.stopRecording();
      musicEngine.stopPadSequence();
      setIsRecording(false);
      setMicLevel(0);
      if (result) {
        setRecordedBlob(result.blob);
        setRecordedDuration(result.durationSeconds);
        onRecordSingingSeconds(result.durationSeconds);
        triggerHelper('Great singing! Tap play to hear it!', 580);
      }
      return;
    }

    stopActiveAudio();
    kidAudio.playPop(580);
    setRecordedBlob(null);
    setIsRecording(true);

    // If on Play & Make with a recorded pad tune, play the tune while recording voice on top!
    if (screen === 'pads' && padEvents.length > 0) {
      musicEngine.playPadSequence(padEvents, (pid) => {
        setJigglingPad(pid);
        if (jiggleTimeoutRef.current) window.clearTimeout(jiggleTimeoutRef.current);
        jiggleTimeoutRef.current = window.setTimeout(() => setJigglingPad(null), 260);
      });
    }

    const { mode } = await musicEngine.startRecording(feeling, {
      onLevel: (lvl) => setMicLevel(lvl),
      onAutoStop: (result) => {
        setIsRecording(false);
        setMicLevel(0);
        setRecordedBlob(result.blob);
        setRecordedDuration(result.durationSeconds);
        onRecordSingingSeconds(result.durationSeconds);
        triggerHelper('Awesome song! Tap play!', 580);
      },
    });

    if (mode === 'fallback') {
      // Friendly wave — never show an error or red cross!
      setHelperEcho('Friendly sing-along mode');
      setHelperWaving(true);
    }
  };

  // Replay recorded audio (with current voice changer effect)
  const handleTogglePreviewPlay = async () => {
    if (isPlayingPreview) {
      musicEngine.stopPlayback();
      musicEngine.stopPadSequence();
      setIsPlayingPreview(false);
      setMicLevel(0);
      kidAudio.playPop(440);
      return;
    }

    if (!recordedBlob && padEvents.length === 0) {
      triggerHelper('Tap the big red button first!', 480);
      return;
    }

    setIsPlayingPreview(true);
    if (padEvents.length > 0) {
      musicEngine.playPadSequence(padEvents, (pid) => {
        setJigglingPad(pid);
        if (jiggleTimeoutRef.current) window.clearTimeout(jiggleTimeoutRef.current);
        jiggleTimeoutRef.current = window.setTimeout(() => setJigglingPad(null), 260);
      });
    }

    if (recordedBlob) {
      await musicEngine.playRecordingBlob(recordedBlob, voiceEffect, {
        onLevel: (lvl) => setMicLevel(lvl),
        onEnded: () => {
          setIsPlayingPreview(false);
          setMicLevel(0);
        },
      });
    } else {
      const totalMs =
        padEvents.length > 0 ? padEvents[padEvents.length - 1].offsetMs + 750 : 900;
      window.setTimeout(() => {
        setIsPlayingPreview(false);
      }, totalMs);
    }
  };

  const handleCycleVoice = () => {
    const next = getNextVoiceEffect(voiceEffect);
    setVoiceEffect(next);
    const spec = getVoiceEffectSpec(next);
    triggerHelper(spec.spokenWord, next === 'mouse' ? 680 : next === 'giant' ? 320 : 520);
  };

  // Screen C: Tap a Sound Pad
  const handleTapPad = (padId: SoundPadId) => {
    musicEngine.playPad(padId);
    onRecordPadTap();
    setJigglingPad(padId);
    if (jiggleTimeoutRef.current) window.clearTimeout(jiggleTimeoutRef.current);
    jiggleTimeoutRef.current = window.setTimeout(() => setJigglingPad(null), 280);

    if (isRecordingTune) {
      const now = performance.now();
      const offsetMs = padEvents.length === 0 ? 0 : now - tuneStartRef.current;
      if (padEvents.length === 0) {
        tuneStartRef.current = now;
      }
      setPadEvents((prev) => [...prev, { padId, offsetMs: Math.round(offsetMs) }]);
    }
  };

  const handleToggleRecordTune = () => {
    if (isRecordingTune) {
      setIsRecordingTune(false);
      setPadEvents((prev) => normalizePadEvents(prev));
      triggerHelper('Tune ready! Tap play or sing!', 560);
    } else {
      stopActiveAudio();
      setPadEvents([]);
      tuneStartRef.current = performance.now();
      setIsRecordingTune(true);
      triggerHelper('Tap the pictures to make a tune!', 540);
    }
  };

  // Save current song to IndexedDB + Gallery, then launch Screen E: Dance Party!
  const handleKeepSong = async () => {
    stopActiveAudio();

    const durationSec = Math.max(
      2,
      recordedDuration ||
        (padEvents.length > 0
          ? Math.ceil((padEvents[padEvents.length - 1].offsetMs + 900) / 1000)
          : 4)
    );

    const blobToSave =
      recordedBlob ?? (padEvents.length === 0 ? createFriendlyMelodyBlob(feeling, 4) : null);

    const record = createKidSongRecord({
      activity,
      feeling,
      voiceEffect,
      pictureLabel: selectedLabel,
      durationSeconds: durationSec,
      padEvents,
      parts: characterParts,
      hasAudioBlob: Boolean(blobToSave),
      isFavourite: activity === 'favourite',
    });

    if (blobToSave) {
      await saveSongBlobToIdb(record.id, blobToSave);
    }

    onSaveSong(record);
    kidAudio.playStarChime();
    setJustSavedStar(true);
    setHelperWaving(true);
    kidAudio.speak('Gold star! Time for a dance party!');

    setDanceSong(record);
    setDanceBlob(blobToSave);

    window.setTimeout(() => {
      setJustSavedStar(false);
      setScreen('dance');
      void startDancePlayback(record, blobToSave, record.voiceEffect);
    }, 750);
  };

  // Screen E: Start / Stop Dance Party
  const startDancePlayback = async (
    songToPlay: KidSongRecord,
    blobOverride?: Blob | null,
    effectOverride?: VoiceEffectId
  ) => {
    stopActiveAudio();
    const activeEffect = effectOverride ?? voiceEffect;
    setIsDancing(true);

    if (songToPlay.padEvents.length > 0) {
      musicEngine.playPadSequence(songToPlay.padEvents);
    }

    let audioBlob = blobOverride ?? danceBlob;
    if (!audioBlob && songToPlay.hasAudioBlob) {
      audioBlob = await getSongBlobFromIdb(songToPlay.id);
      setDanceBlob(audioBlob);
    }

    // If a seeded song has no stored mic blob, synthesize a friendly melody so Dance Party always sings!
    const playableBlob =
      audioBlob ??
      (songToPlay.padEvents.length === 0
        ? createFriendlyMelodyBlob(songToPlay.feeling, Math.min(6, songToPlay.durationSeconds))
        : null);

    if (playableBlob) {
      await musicEngine.playRecordingBlob(playableBlob, activeEffect, {
        onLevel: (lvl) => {
          danceEnergyRef.current = lvl;
        },
        onEnded: () => {
          danceEnergyRef.current = 0;
          setIsDancing(false);
        },
      });
    } else {
      // Pad-only tune dance
      const durationMs =
        songToPlay.padEvents.length > 0
          ? songToPlay.padEvents[songToPlay.padEvents.length - 1].offsetMs + 1100
          : 3500;
      danceEnergyRef.current = 0.55;
      window.setTimeout(() => {
        danceEnergyRef.current = 0;
        setIsDancing(false);
      }, durationMs);
    }
  };

  const handleOpenFavouriteInDance = async (song: KidSongRecord) => {
    stopActiveAudio();
    setDanceSong(song);
    setFeeling(song.feeling);
    setVoiceEffect(song.voiceEffect);
    setActivity(song.activity);
    const stored = song.hasAudioBlob ? await getSongBlobFromIdb(song.id) : null;
    setDanceBlob(stored);
    setScreen('dance');
    triggerHelper('Dance party!', 580);
    void startDancePlayback(song, stored, song.voiceEffect);
  };

  const feelingSpec = getKidFeelingSpec(feeling);
  const voiceSpec = getVoiceEffectSpec(voiceEffect);
  const favouriteSongs = songs.filter((s) => s.isFavourite || s.activity === 'favourite');
  const micScale = isRecording ? computeMicMeterScale(micLevel) : 1;
  const activeDanceParts = danceSong?.parts ?? characterParts;
  const activeDanceFeeling = danceSong?.feeling ?? feeling;

  return (
    <div
      data-music-screen={screen}
      className="min-h-screen flex flex-col transition-colors duration-500 select-none overflow-x-clip"
      style={{ backgroundColor: feelingSpec.calmBg }}
    >
      {/* Permanent Top Navigation Bar: Home (House) + Back (Arrow) ALWAYS in top-left corner */}
      <header className="sticky top-0 z-30 px-3 sm:px-7 py-2.5 sm:py-3 bg-white/85 backdrop-blur-md border-b border-black/6">
        <div className="max-w-[1200px] mx-auto flex items-center justify-between gap-2 sm:gap-4">
          {/* Permanent Home + Back Corner */}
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
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white border-2 border-[#E5E7EB] hover:border-[#111318] flex flex-col items-center justify-center active:scale-95 transition-all cursor-pointer shadow-xs"
            >
              <BackArrowSvg className="w-8 h-8" />
              <span className="text-[10px] font-medium text-[#6B7280] leading-none mt-0.5">
                Back
              </span>
            </button>
          </div>

          {/* Center: Friendly Waving Helper Buddy */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                const hints: Record<MusicScreenId, string> = {
                  hub: 'Pick a music game!',
                  mood: 'Pick a feeling for your music!',
                  sing: 'Tap the big red button and sing!',
                  pads: 'Tap the animals and instruments!',
                  favourite: 'Sing along to your favourite song!',
                  dance: 'Watch your friend dance!',
                };
                triggerHelper(hints[screen], 520);
              }}
              aria-label="Hear helper character"
              className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-white/95 border border-black/8 hover:border-[#3B82F6] transition-all cursor-pointer"
            >
              <HelperBuddySvg
                waving={helperWaving}
                className={`w-11 h-11 shrink-0 transition-transform duration-200 ${
                  helperWaving ? 'scale-110 -rotate-3' : ''
                }`}
              />
              {helperEcho && (
                <span className="hidden md:inline text-xs font-medium text-[#4B5563] max-w-[190px] truncate">
                  {helperEcho}
                </span>
              )}
            </button>
          </div>

          {/* Right Corner: Gold Star Gallery + Discreet Therapist Setup */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                stopActiveAudio();
                kidAudio.playPop(520);
                onOpenGallery();
              }}
              aria-label="Gallery"
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white border-2 border-[#FEF08A] hover:border-[#EAB308] flex flex-col items-center justify-center active:scale-95 transition-all cursor-pointer shadow-xs"
            >
              <GoldStarSvg className="w-8 h-8" />
              <span className="text-[10px] font-medium text-[#6B7280] leading-none mt-0.5">
                {songs.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                stopActiveAudio();
                onOpenTherapist();
              }}
              aria-label="Therapist setup and view"
              title="Therapist setup and view"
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
            MUSIC ROOM HUB: 3 Big Pictures (Sing, Play & Make, Favourite)
           ============================================================ */}
        {screen === 'hub' && (
          <section
            aria-label="Music Room"
            className="flex-1 flex flex-col items-center justify-center gap-8"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 w-full max-w-4xl">
              {MUSIC_ACTIVITIES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.therapistLabel}
                  onClick={() => {
                    resetCurrentTake();
                    setActivity(item.id);
                    goToScreen('mood', `${item.spokenPrompt} Pick a feeling!`);
                  }}
                  className="min-w-[140px] min-h-[230px] sm:min-h-[260px] p-6 rounded-3xl border-4 bg-white/95 hover:scale-[1.03] active:scale-95 transition-all flex flex-col items-center justify-center gap-4 shadow-sm cursor-pointer"
                  style={{ borderColor: item.borderHex, backgroundColor: item.cardBg }}
                >
                  {item.id === 'sing' && <SingMicCardSvg className="w-32 h-32 sm:w-36 sm:h-36" />}
                  {item.id === 'pads' && <PlayMakeCardSvg className="w-32 h-32 sm:w-36 sm:h-36" />}
                  {item.id === 'favourite' && (
                    <FavouriteStarCardSvg className="w-32 h-32 sm:w-36 sm:h-36" />
                  )}
                  <span className="text-xs font-medium text-[#525866]">{item.therapistLabel}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* ============================================================
            SCREEN A: PICK A MOOD FOR THE MUSIC (4 Big Feeling Faces)
           ============================================================ */}
        {screen === 'mood' && (
          <section
            aria-label="Pick a mood for the music"
            className="flex-1 flex flex-col items-center justify-center gap-8"
          >
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6 w-full">
              {KID_FEELINGS.map((item) => {
                const selected = feeling === item.id;
                const backingSpec = MOOD_BACKING_SPECS[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`${item.therapistLabel} music: ${backingSpec.therapistDescription}`}
                    aria-pressed={selected}
                    onClick={() => handlePickMood(item.id)}
                    className={`min-w-[120px] min-h-[190px] sm:min-h-[240px] p-6 rounded-3xl border-4 flex flex-col items-center justify-center gap-3 transition-all active:scale-95 cursor-pointer ${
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
                    <span className="text-xs font-medium text-[#525866]">
                      {item.therapistLabel}
                    </span>
                    <span className="text-[11px] text-[#6B7280] text-center">
                      {backingSpec.therapistDescription}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <button
                type="button"
                aria-label={backingOn ? 'Pause mood music' : 'Play mood music'}
                aria-pressed={backingOn}
                onClick={handleToggleBacking}
                className="min-w-[130px] min-h-[76px] px-6 py-4 rounded-3xl bg-white border-3 border-[#E5E7EB] hover:border-[#1D4ED8] flex items-center justify-center gap-2.5 active:scale-95 transition-all cursor-pointer shadow-xs"
              >
                {backingOn ? (
                  <Volume2 className="w-9 h-9 text-[#1D4ED8]" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-9 h-9 text-[#6B7280]" aria-hidden="true" />
                )}
                <span className="text-xs font-medium text-[#525866]">
                  {backingOn ? 'Music On' : 'Music Off'}
                </span>
              </button>

              <button
                type="button"
                aria-label="Next: Start music activity"
                onClick={() => {
                  const spokenByActivity: Record<MusicActivityId, string> = {
                    sing: 'Tap the big red button and sing!',
                    pads: 'Tap the pictures to play!',
                    favourite: 'Ready for your favourite song!',
                  };
                  goToScreen(activity, spokenByActivity[activity]);
                }}
                className="min-w-[180px] min-h-[76px] px-10 py-4 rounded-3xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white flex items-center justify-center gap-3 shadow-md active:scale-95 transition-all cursor-pointer"
              >
                <NextArrowSvg className="w-10 h-10" />
                <span className="text-xs font-medium text-white/85">Next</span>
              </button>
            </div>
          </section>
        )}

        {/* ============================================================
            SCREEN B: SING MY SONG (Giant Red Mic + Meter + Keep/Retry/Voice)
           ============================================================ */}
        {screen === 'sing' && (
          <section
            aria-label="Sing my song"
            className="flex-1 flex flex-col items-center justify-center gap-8"
          >
            {/* Quiet Mood Backing Toggle */}
            <div className="flex items-center justify-center">
              <button
                type="button"
                aria-label={backingOn ? 'Turn off backing sound' : 'Turn on backing sound'}
                aria-pressed={backingOn}
                onClick={handleToggleBacking}
                className={`min-h-[54px] px-5 py-2.5 rounded-2xl border-2 flex items-center gap-2.5 cursor-pointer transition-all ${
                  backingOn
                    ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]'
                    : 'bg-white/90 border-black/10 text-[#525866]'
                }`}
              >
                <Music className="w-5 h-5" aria-hidden="true" />
                <span className="text-xs font-medium">
                  {backingOn ? `${feelingSpec.therapistLabel} backing on` : 'Add mood sound'}
                </span>
              </button>
            </div>

            {/* Center Stage: Giant Red Microphone with Live Growing Volume Circle OR Big Play Button */}
            <div className="relative flex flex-col items-center justify-center py-6">
              {/* Live visual volume meter circle (scales smoothly with voice loudness) */}
              <div
                data-testid="mic-volume-meter"
                aria-hidden="true"
                className={`absolute rounded-full pointer-events-none transition-transform duration-75 ${
                  isRecording ? 'bg-[#F43F5E]/25' : 'bg-transparent'
                }`}
                style={{
                  width: '220px',
                  height: '220px',
                  transform: `scale(${micScale})`,
                }}
              />

              <div className="relative z-10 flex flex-wrap items-center justify-center gap-6">
                <button
                  type="button"
                  data-testid="giant-mic-button"
                  aria-label={isRecording ? 'Stop recording' : 'Start singing'}
                  aria-pressed={isRecording}
                  onClick={handleToggleMic}
                  className={`w-44 h-44 sm:w-52 sm:h-52 rounded-full border-8 border-white shadow-xl flex flex-col items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer ${
                    isRecording
                      ? 'bg-[#BE123C] ring-8 ring-[#FDA4AF]/60'
                      : 'bg-[#E11D48] hover:bg-[#BE123C]'
                  }`}
                >
                  {isRecording ? (
                    <Square className="w-16 h-16 fill-white text-white" aria-hidden="true" />
                  ) : (
                    <GiantMicSvg className="w-24 h-24" />
                  )}
                  <span className="text-xs font-medium text-white/90">
                    {isRecording ? 'Stop' : 'Sing'}
                  </span>
                </button>

                {recordedBlob && !isRecording && (
                  <button
                    type="button"
                    data-testid="replay-song-button"
                    aria-label={isPlayingPreview ? 'Pause my song' : 'Play my song'}
                    onClick={handleTogglePreviewPlay}
                    className="w-36 h-36 sm:w-44 sm:h-44 rounded-full border-8 border-white bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-xl flex flex-col items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer"
                  >
                    {isPlayingPreview ? (
                      <Pause className="w-16 h-16" aria-hidden="true" />
                    ) : (
                      <Play className="w-16 h-16 fill-white ml-1" aria-hidden="true" />
                    )}
                    <span className="text-xs font-medium text-white/90">
                      {isPlayingPreview ? 'Pause' : 'Play'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Bottom 3 Picture Buttons: Keep it ⭐, Try again 🔄, Change voice 🤖 */}
            <div className="grid grid-cols-3 gap-3 sm:gap-5 w-full max-w-2xl">
              <button
                type="button"
                aria-label="Keep it"
                disabled={!recordedBlob || isRecording}
                onClick={handleKeepSong}
                className="min-w-[100px] min-h-[126px] p-4 rounded-3xl border-4 border-[#EAB308] bg-[#FEF9C3] hover:bg-[#FEF08A] disabled:opacity-45 flex flex-col items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer shadow-xs"
              >
                <GoldStarSvg className="w-14 h-14 sm:w-16 sm:h-16" />
                <span className="text-[11px] font-medium text-[#713F12]">Keep it</span>
              </button>

              <button
                type="button"
                aria-label="Try again"
                disabled={isRecording}
                onClick={() => {
                  resetCurrentTake();
                  triggerHelper('Let us sing again!', 520);
                }}
                className="min-w-[100px] min-h-[126px] p-4 rounded-3xl border-4 border-[#BFDBFE] bg-white hover:bg-[#EFF6FF] disabled:opacity-45 flex flex-col items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer shadow-xs"
              >
                <TryAgainArrowsSvg className="w-14 h-14 sm:w-16 sm:h-16" />
                <span className="text-[11px] font-medium text-[#525866]">Try again</span>
              </button>

              <button
                type="button"
                data-testid="voice-changer-button"
                aria-label={`Change voice: currently ${voiceSpec.therapistLabel}`}
                onClick={handleCycleVoice}
                className="min-w-[100px] min-h-[126px] p-4 rounded-3xl border-4 flex flex-col items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer shadow-xs"
                style={{
                  backgroundColor: voiceSpec.cardBg,
                  borderColor: voiceSpec.borderHex,
                }}
              >
                <VoiceEffectSvg effect={voiceEffect} className="w-14 h-14 sm:w-16 sm:h-16" />
                <span className="text-[11px] font-medium text-[#374151]">
                  {voiceSpec.therapistLabel}
                </span>
              </button>
            </div>
          </section>
        )}

        {/* ============================================================
            SCREEN C: PLAY AND MAKE (6 Big Sound Pads + Record Tune + Voice Over)
           ============================================================ */}
        {screen === 'pads' && (
          <section
            aria-label="Play and make"
            className="flex-1 flex flex-col items-center justify-center gap-6"
          >
            {/* 6 Big Picture Pads: Cat, Dog, Drum, Bell, Piano, Clap */}
            <div
              data-testid="sound-pads-grid"
              className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-5 w-full max-w-4xl"
            >
              {SOUND_PADS.map((pad) => {
                const jiggling = jigglingPad === pad.id;
                return (
                  <button
                    key={pad.id}
                    type="button"
                    data-testid={`sound-pad-${pad.id}`}
                    aria-label={pad.therapistLabel}
                    onClick={() => handleTapPad(pad.id)}
                    className={`min-w-[120px] min-h-[144px] sm:min-h-[172px] p-4 sm:p-5 rounded-3xl border-4 flex flex-col items-center justify-center gap-2 transition-transform duration-150 cursor-pointer shadow-xs ${
                      jiggling ? 'scale-105 -rotate-3 shadow-md' : 'hover:scale-[1.02] active:scale-95'
                    }`}
                    style={{
                      backgroundColor: pad.cardBg,
                      borderColor: pad.borderHex,
                    }}
                  >
                    <SoundPadSvg
                      pad={pad.id}
                      className={`w-24 h-24 sm:w-28 sm:h-28 transition-transform duration-150 ${
                        jiggling ? 'scale-110 rotate-6' : ''
                      }`}
                    />
                    <span className="text-xs font-medium text-[#525866]">{pad.therapistLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Quiet visual note-dots showing recorded taps */}
            {padEvents.length > 0 && (
              <div
                aria-label={`${padEvents.length} sounds in tune`}
                className="flex flex-wrap items-center justify-center gap-1.5 px-4 py-2 rounded-2xl bg-white/80 border border-black/6 max-w-xl"
              >
                {padEvents.slice(-14).map((ev, idx) => (
                  <span
                    key={`${ev.padId}-${idx}`}
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: getSoundPadSpec(ev.padId).borderHex }}
                  />
                ))}
              </div>
            )}

            {/* 4 Big Picture Controls: Record Tune, Sing Over, Play Tune, Keep It ⭐ */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 w-full max-w-4xl pt-1">
              <button
                type="button"
                data-testid="record-tune-button"
                aria-label={isRecordingTune ? 'Stop recording tune' : 'Record my tune'}
                aria-pressed={isRecordingTune}
                onClick={handleToggleRecordTune}
                className={`min-w-[120px] min-h-[92px] p-3.5 rounded-3xl border-4 flex flex-col items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer shadow-xs ${
                  isRecordingTune
                    ? 'bg-[#FFE4E6] border-[#E11D48] text-[#9F1239]'
                    : 'bg-white border-[#FDBA74] text-[#111318] hover:bg-[#FFF7ED]'
                }`}
              >
                {isRecordingTune ? (
                  <Square className="w-8 h-8 fill-[#E11D48] text-[#E11D48]" aria-hidden="true" />
                ) : (
                  <Circle className="w-8 h-8 fill-[#E11D48] text-[#E11D48]" aria-hidden="true" />
                )}
                <span className="text-[11px] font-medium text-[#525866]">
                  {isRecordingTune ? 'Stop tune' : 'Record tune'}
                </span>
              </button>

              <button
                type="button"
                data-testid="pads-sing-over-button"
                aria-label={isRecording ? 'Stop voice over' : 'Add my voice'}
                aria-pressed={isRecording}
                onClick={handleToggleMic}
                className={`min-w-[120px] min-h-[92px] p-3.5 rounded-3xl border-4 flex flex-col items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer shadow-xs ${
                  isRecording
                    ? 'bg-[#BE123C] border-white text-white'
                    : 'bg-[#E11D48] border-white text-white hover:bg-[#BE123C]'
                }`}
              >
                {isRecording ? (
                  <Square className="w-8 h-8 fill-white" aria-hidden="true" />
                ) : (
                  <GiantMicSvg className="w-10 h-10" />
                )}
                <span className="text-[11px] font-medium text-white/90">
                  {isRecording ? 'Stop voice' : 'Add voice'}
                </span>
              </button>

              <button
                type="button"
                data-testid="play-tune-button"
                aria-label={isPlayingPreview ? 'Stop tune' : 'Play my tune'}
                disabled={padEvents.length === 0 && !recordedBlob}
                onClick={handleTogglePreviewPlay}
                className="min-w-[120px] min-h-[92px] p-3.5 rounded-3xl border-4 border-[#BFDBFE] bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-45 text-white flex flex-col items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer shadow-xs"
              >
                {isPlayingPreview ? (
                  <Pause className="w-9 h-9" aria-hidden="true" />
                ) : (
                  <Play className="w-9 h-9 fill-white" aria-hidden="true" />
                )}
                <span className="text-[11px] font-medium text-white/90">
                  {isPlayingPreview ? 'Pause' : 'Play'}
                </span>
              </button>

              <button
                type="button"
                data-testid="keep-pads-song-button"
                aria-label="Keep it with Gold Star"
                disabled={padEvents.length === 0 && !recordedBlob}
                onClick={handleKeepSong}
                className="min-w-[120px] min-h-[92px] p-3.5 rounded-3xl border-4 border-[#EAB308] bg-[#FEF9C3] hover:bg-[#FEF08A] disabled:opacity-45 flex flex-col items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer shadow-xs"
              >
                <GoldStarSvg className="w-10 h-10" />
                <span className="text-[11px] font-medium text-[#713F12]">Keep it</span>
              </button>
            </div>
          </section>
        )}

        {/* ============================================================
            SCREEN D: MY FAVOURITE SONG (Adult Song Cue + Child Mic + Shelf)
           ============================================================ */}
        {screen === 'favourite' && (
          <section
            aria-label="My favourite song"
            className="flex-1 flex flex-col items-center gap-7"
          >
            {/* Main Dual Picture Controls: Adult Play Song + Child Giant Mic */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-4xl">
              {/* Adult: Play song on own phone/speaker */}
              <div className="p-6 rounded-3xl bg-white/95 border-4 border-[#BFDBFE] flex flex-col items-center justify-between gap-4 text-center">
                <button
                  type="button"
                  aria-label={adultCueActive ? 'Song playing on adult speaker' : 'Adult play song cue'}
                  aria-pressed={adultCueActive}
                  onClick={() => {
                    const next = !adultCueActive;
                    setAdultCueActive(next);
                    triggerHelper(
                      next ? 'Play the song now and sing along!' : 'Ready when you are!',
                      520
                    );
                  }}
                  className={`w-40 h-40 rounded-3xl border-4 flex flex-col items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer ${
                    adultCueActive
                      ? 'bg-[#EFF6FF] border-[#1D4ED8] scale-[1.03]'
                      : 'bg-[#F8FAFC] border-[#DBEAFE] hover:border-[#3B82F6]'
                  }`}
                >
                  <AdultSpeakerSvg className="w-24 h-24" />
                  <span className="text-xs font-medium text-[#1D4ED8]">
                    {adultCueActive ? 'Playing' : 'Play song'}
                  </span>
                </button>
                <p className="text-xs text-[#525866] max-w-[34ch]">
                  Therapist: Play the child&apos;s favourite song from your phone or speaker
                  (headset helps keep the voice clear). Only the child&apos;s voice is recorded.
                </p>
              </div>

              {/* Child: Giant Red Microphone + Meter */}
              <div className="p-6 rounded-3xl bg-white/95 border-4 border-[#FECDD3] flex flex-col items-center justify-center gap-5 relative">
                <div className="relative flex items-center justify-center py-2">
                  <div
                    aria-hidden="true"
                    className={`absolute rounded-full pointer-events-none transition-transform duration-75 ${
                      isRecording ? 'bg-[#F43F5E]/25' : 'bg-transparent'
                    }`}
                    style={{
                      width: '180px',
                      height: '180px',
                      transform: `scale(${micScale})`,
                    }}
                  />
                  <button
                    type="button"
                    data-testid="favourite-mic-button"
                    aria-label={isRecording ? 'Stop singing' : 'Record my favourite song'}
                    aria-pressed={isRecording}
                    onClick={handleToggleMic}
                    className={`relative z-10 w-40 h-40 rounded-full border-8 border-white shadow-lg flex flex-col items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer ${
                      isRecording ? 'bg-[#BE123C]' : 'bg-[#E11D48] hover:bg-[#BE123C]'
                    }`}
                  >
                    {isRecording ? (
                      <Square className="w-14 h-14 fill-white text-white" aria-hidden="true" />
                    ) : (
                      <GiantMicSvg className="w-20 h-20" />
                    )}
                    <span className="text-xs font-medium text-white/90">
                      {isRecording ? 'Stop' : 'Sing'}
                    </span>
                  </button>
                </div>

                {/* Replay + Keep + Voice row */}
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    aria-label={isPlayingPreview ? 'Pause recording' : 'Play recording'}
                    disabled={!recordedBlob || isRecording}
                    onClick={handleTogglePreviewPlay}
                    className="min-w-[96px] min-h-[64px] px-4 py-2 rounded-2xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-40 text-white flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isPlayingPreview ? (
                      <Pause className="w-6 h-6" aria-hidden="true" />
                    ) : (
                      <Play className="w-6 h-6 fill-white" aria-hidden="true" />
                    )}
                    <span className="text-xs font-medium">Play</span>
                  </button>

                  <button
                    type="button"
                    aria-label={`Change voice: ${voiceSpec.therapistLabel}`}
                    onClick={handleCycleVoice}
                    className="min-w-[96px] min-h-[64px] px-3 py-2 rounded-2xl border-2 flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: voiceSpec.cardBg,
                      borderColor: voiceSpec.borderHex,
                    }}
                  >
                    <VoiceEffectSvg effect={voiceEffect} className="w-9 h-9" />
                    <span className="text-[11px] font-medium text-[#374151]">
                      {voiceSpec.therapistLabel}
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-label="Save to My Favourites"
                    disabled={!recordedBlob || isRecording}
                    onClick={handleKeepSong}
                    className="min-w-[104px] min-h-[64px] px-4 py-2 rounded-2xl border-3 border-[#EAB308] bg-[#FEF9C3] hover:bg-[#FEF08A] disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <GoldStarSvg className="w-8 h-8" />
                    <span className="text-xs font-medium text-[#713F12]">Keep</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Therapist Picture Badge Picker (No copyrighted song titles!) */}
            <div className="w-full max-w-4xl p-5 rounded-3xl bg-white/95 border border-black/8 space-y-3">
              <p className="text-xs font-medium text-[#525866]">
                Picture label for this favourite song (therapist picks a picture badge)
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {FAVOURITE_LABELS.map((badge) => {
                  const chosen = selectedLabel === badge.id;
                  return (
                    <button
                      key={badge.id}
                      type="button"
                      aria-label={`Label: ${badge.therapistLabel}`}
                      aria-pressed={chosen}
                      onClick={() => {
                        setSelectedLabel(badge.id);
                        triggerHelper(badge.spokenWord, 540);
                      }}
                      className={`min-h-[82px] p-2.5 rounded-2xl border-3 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                        chosen ? 'scale-[1.04] shadow-xs' : 'bg-[#FAFAFB] border-transparent'
                      }`}
                      style={
                        chosen
                          ? { backgroundColor: badge.cardBg, borderColor: badge.borderHex }
                          : undefined
                      }
                    >
                      <FavouriteLabelSvg label={badge.id} className="w-11 h-11" />
                      <span className="text-[10px] font-medium text-[#525866]">
                        {badge.therapistLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* My Favourites Shelf */}
            <div className="w-full max-w-4xl space-y-3">
              <p className="text-xs font-medium text-[#525866]">My favourites shelf</p>
              <div
                data-testid="favourites-shelf"
                className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4"
              >
                {favouriteSongs.map((song) => {
                  const badgeSpec = getFavouriteLabelSpec(song.pictureLabel);
                  const fSpec = getKidFeelingSpec(song.feeling);
                  return (
                    <button
                      key={song.id}
                      type="button"
                      aria-label={`Play favourite song: ${badgeSpec.therapistLabel}`}
                      onClick={() => void handleOpenFavouriteInDance(song)}
                      className="relative min-h-[154px] p-4 rounded-3xl border-4 border-white shadow-xs hover:scale-[1.03] active:scale-95 transition-all flex flex-col items-center justify-center gap-2 cursor-pointer"
                      style={{ backgroundColor: fSpec.cardBg }}
                    >
                      <div className="absolute top-2.5 right-2.5">
                        <GoldStarSvg className="w-8 h-8" />
                      </div>
                      <div className="absolute top-2.5 left-2.5">
                        <MusicNoteBadgeSvg className="w-8 h-8" />
                      </div>
                      <FavouriteLabelSvg label={song.pictureLabel} className="w-16 h-16 mt-3" />
                      <span className="text-[11px] font-medium text-[#525866]">
                        {badgeSpec.therapistLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* ============================================================
            SCREEN E: DANCE PARTY (Character dances to the child's voice!)
           ============================================================ */}
        {screen === 'dance' && (
          <section
            aria-label="Dance party"
            data-testid="dance-party-screen"
            className="flex-1 flex flex-col items-center justify-center gap-6"
          >
            <div className="w-full max-w-3xl rounded-3xl border-4 border-white shadow-md overflow-hidden bg-white aspect-[16/10] relative">
              <CharacterCanvasStage
                feeling={activeDanceFeeling}
                parts={activeDanceParts}
                story="gets-hug"
                drawingDataUrl={drawingDataUrl}
                playing={isDancing}
                danceMode={true}
                audioEnergyRef={danceEnergyRef}
              />

              {/* Gold Star badge in corner */}
              <div className="absolute top-3 right-3 flex items-center gap-2 pointer-events-none">
                <MusicNoteBadgeSvg className="w-11 h-11 drop-shadow-xs" />
                <GoldStarSvg className="w-11 h-11 drop-shadow-xs" />
              </div>

              {justSavedStar && (
                <div
                  role="status"
                  className="absolute inset-0 bg-white/75 backdrop-blur-xs flex items-center justify-center"
                >
                  <GoldStarSvg className="w-36 h-36 scale-110 transition-transform" />
                </div>
              )}
            </div>

            {/* Big Play Dance + Voice Changer Strip + Gallery */}
            <div className="flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                data-testid="dance-play-button"
                aria-label={isDancing ? 'Pause dance party' : 'Play dance party'}
                onClick={() => {
                  if (isDancing) {
                    stopActiveAudio();
                    kidAudio.playPop(440);
                  } else if (danceSong) {
                    void startDancePlayback(danceSong, danceBlob, voiceEffect);
                  }
                }}
                className="min-w-[180px] min-h-[88px] px-10 py-4 rounded-3xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white flex items-center justify-center gap-3 shadow-lg active:scale-95 transition-all cursor-pointer"
              >
                {isDancing ? (
                  <Pause className="w-11 h-11" aria-hidden="true" />
                ) : (
                  <Play className="w-11 h-11 fill-white" aria-hidden="true" />
                )}
                <span className="text-xs font-medium text-white/90">
                  {isDancing ? 'Pause' : 'Dance'}
                </span>
              </button>

              <button
                type="button"
                aria-label="Go to Gallery"
                onClick={() => {
                  stopActiveAudio();
                  kidAudio.playPop(540);
                  onOpenGallery();
                }}
                className="min-w-[136px] min-h-[88px] px-6 py-4 rounded-3xl border-4 border-[#EAB308] bg-[#FEF9C3] hover:bg-[#FEF08A] flex flex-col items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer shadow-xs"
              >
                <GoldStarSvg className="w-11 h-11" />
                <span className="text-[11px] font-medium text-[#713F12]">Gallery</span>
              </button>
            </div>

            {/* 4 Picture-Only Voice Effect Buttons right inside Dance Party! */}
            <div
              aria-label="Choose voice effect"
              className="grid grid-cols-4 gap-2.5 sm:gap-4 w-full max-w-2xl"
            >
              {VOICE_EFFECTS.map((effect) => {
                const active = voiceEffect === effect.id;
                return (
                  <button
                    key={effect.id}
                    type="button"
                    aria-label={effect.therapistLabel}
                    aria-pressed={active}
                    onClick={() => {
                      setVoiceEffect(effect.id);
                      if (danceSong) {
                        void startDancePlayback(danceSong, danceBlob, effect.id);
                      } else {
                        triggerHelper(effect.spokenWord, 520);
                      }
                    }}
                    className={`min-h-[96px] p-3 rounded-2xl border-3 flex flex-col items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer ${
                      active ? 'scale-[1.04] shadow-sm' : 'bg-white/90 border-white'
                    }`}
                    style={
                      active
                        ? { backgroundColor: effect.cardBg, borderColor: effect.borderHex }
                        : undefined
                    }
                  >
                    <VoiceEffectSvg effect={effect.id} className="w-12 h-12 sm:w-14 sm:h-14" />
                    <span className="text-[10px] font-medium text-[#525866] text-center">
                      {effect.therapistLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Picture-First Home Choice Overlay */}
      {showHomeChoice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Home choices"
          onClick={() => {
            setShowHomeChoice(false);
            kidAudio.playPop(440);
          }}
          className="fixed inset-0 z-50 bg-[#111318]/45 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white rounded-3xl border border-[#E5E7EB] p-6 sm:p-8 shadow-xl space-y-6"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <HelperBuddySvg waving={true} className="w-12 h-12 shrink-0" />
                <div>
                  <p className="font-display text-lg font-bold text-[#111318]">
                    Where would you like to go?
                  </p>
                  <p className="text-xs text-[#6B7280]">
                    Your songs and character stay safely saved on this device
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
                className="w-12 h-12 rounded-2xl bg-[#F3F4F6] hover:bg-[#E5E7EB] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-6 h-6 text-[#111318]" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                aria-label="Music Room Start"
                onClick={() => {
                  setShowHomeChoice(false);
                  resetCurrentTake();
                  goToScreen('hub', 'Music Room!');
                }}
                className="min-h-[150px] p-4 rounded-3xl border-4 border-[#FDE68A] bg-[#FFFBEB] hover:border-[#F59E0B] flex flex-col items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer"
              >
                <MusicStageNoteSvg className="w-16 h-16" />
                <span className="font-display text-sm font-bold text-[#111318]">Music Room</span>
              </button>

              <button
                type="button"
                aria-label="Kids Picture Studio"
                onClick={() => {
                  setShowHomeChoice(false);
                  stopActiveAudio();
                  kidAudio.playPop(500);
                  onOpenKidsStudio();
                }}
                className="min-h-[150px] p-4 rounded-3xl border-4 border-[#A7F3D0] bg-[#ECFDF5] hover:border-[#10B981] flex flex-col items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer"
              >
                <CharacterSvg parts={characterParts} className="w-16 h-16" />
                <span className="font-display text-sm font-bold text-[#111318]">Kids Studio</span>
              </button>

              {onOpenFilmRoom && (
                <button
                  type="button"
                  aria-label="Film Room"
                  onClick={() => {
                    setShowHomeChoice(false);
                    stopActiveAudio();
                    kidAudio.tapAndSpeak('Film Room!', 580);
                    onOpenFilmRoom();
                  }}
                  className="min-h-[150px] p-4 rounded-3xl border-4 border-[#FECDD3] bg-[#FFF1F2] hover:border-[#E11D48] flex flex-col items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer"
                >
                  <ClapperBoardSvg className="w-16 h-16" />
                  <span className="font-display text-sm font-bold text-[#111318]">Film Room</span>
                </button>
              )}

              <button
                type="button"
                aria-label="Main Front Page"
                onClick={() => {
                  setShowHomeChoice(false);
                  stopActiveAudio();
                  kidAudio.playPop(480);
                  onExitToFrontPage();
                }}
                className="min-h-[150px] p-4 rounded-3xl border-4 border-[#BFDBFE] bg-[#EFF6FF] hover:border-[#1D4ED8] flex flex-col items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer"
              >
                <FrontPageSvg className="w-16 h-16" />
                <span className="font-display text-sm font-bold text-[#111318]">
                  Main Front Page
                </span>
              </button>
            </div>

            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowHomeChoice(false);
                  kidAudio.playPop(440);
                }}
                className="min-h-[48px] px-7 py-2.5 rounded-2xl bg-[#F3F4F6] hover:bg-[#E5E7EB] text-sm font-semibold text-[#111318] cursor-pointer"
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
