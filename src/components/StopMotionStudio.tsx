import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Layers,
  Mic,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Square,
  Trash2,
  Undo2,
  Volume2,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Hand,
} from 'lucide-react';
import type {
  ChildRoleId,
  EpisodeMediaPayload,
  EpisodeMetadata,
  EpisodeTemplateId,
  FeelingId,
  LearningStatus,
  MoodSoundId,
  StageActor,
} from '../types/studio';
import {
  BACKDROPS,
  FEELINGS,
  ROLES,
  STORY_CARDS,
  TEMPLATES,
  calculateClipDurationSeconds,
  duplicateFrameAtIndex,
  getFeelingMeta,
  getRoleMeta,
  getTemplateMeta,
  removeFrameAtIndex,
  validateEpisodeSave,
} from '../lib/studioLogic';
import { createDefaultStageActors, renderTabletopStage } from '../lib/stageRenderer';
import { soundEngine } from '../lib/soundEngine';

type StudioTab = 'setup' | 'film' | 'watch' | 'talk';
type CaptureSource = 'stage' | 'camera';

interface StopMotionStudioProps {
  initialRole?: ChildRoleId;
  nextEpisodeNumber: number;
  onEpisodeSaved: (meta: EpisodeMetadata, media: EpisodeMediaPayload) => Promise<void>;
  onOpenGallery: () => void;
}

const MOOD_SOUNDS: Array<{ id: MoodSoundId; label: string; hint: string }> = [
  { id: 'none', label: 'Quiet (No Music)', hint: 'Voice-over only' },
  { id: 'marimba', label: 'Cheerful Marimba', hint: 'Bright, bouncy notes' },
  { id: 'rainy-piano', label: 'Rainy Piano', hint: 'Gentle, slow chords' },
  { id: 'drum-stomp', label: 'Drum Stomp', hint: 'Steady stomping beat' },
  { id: 'quiet-tiptoe', label: 'Quiet Tip-Toe', hint: 'Careful, soft steps' },
];

export function StopMotionStudio({
  initialRole = 'builder',
  nextEpisodeNumber,
  onEpisodeSaved,
  onOpenGallery,
}: StopMotionStudioProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>('setup');

  // Session setup state
  const [feeling, setFeeling] = useState<FeelingId>('happy');
  const [backdropId, setBackdropId] = useState<string>('sunlight');
  const [role, setRole] = useState<ChildRoleId>(initialRole);
  const [template, setTemplate] = useState<EpisodeTemplateId>('meet-character');
  const [storyPrompt, setStoryPrompt] = useState<string>(STORY_CARDS[1].title);
  const [title, setTitle] = useState<string>(`Episode ${nextEpisodeNumber}: My Clay Friend`);
  const [characterName, setCharacterName] = useState<string>('Sunny');

  // Therapist companion live tracking
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [timerRunning, setTimerRunning] = useState<boolean>(true);
  const [therapistPrompts, setTherapistPrompts] = useState<number>(0);

  // Capture & Onion Skin state
  const [captureSource, setCaptureSource] = useState<CaptureSource>('stage');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [onionSkinEnabled, setOnionSkinEnabled] = useState<boolean>(true);
  const [onionOpacity, setOnionOpacity] = useState<number>(0.38);
  const [shutterFlash, setShutterFlash] = useState<boolean>(false);

  // Interactive tabletop stage actors
  const [actors, setActors] = useState<StageActor[]>(() => createDefaultStageActors('happy'));
  const [selectedActorId, setSelectedActorId] = useState<string>('hero-clay');
  const draggingActorRef = useRef<string | null>(null);

  // Captured stop-motion timeline
  const [frames, setFrames] = useState<string[]>([]);

  // Watch & Audio state
  const [fps, setFps] = useState<number>(7);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playheadIndex, setPlayheadIndex] = useState<number>(0);
  const [moodSound, setMoodSound] = useState<MoodSoundId>('marimba');

  // Voice-over MediaRecorder state
  const [isRecordingAudio, setIsRecordingAudio] = useState<boolean>(false);
  const [voiceOverUrl, setVoiceOverUrl] = useState<string | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  // Talk & Save state
  const [reflectionNote, setReflectionNote] = useState<string>('');
  const [learningStatus, setLearningStatus] = useState<LearningStatus>('independent');
  const [manualActiveMinutes, setManualActiveMinutes] = useState<string>('');
  const [guardianConsent, setGuardianConsent] = useState<boolean>(false);
  const [guardianInitials, setGuardianInitials] = useState<string>('');
  const [saveErrors, setSaveErrors] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [savedSuccessTitle, setSavedSuccessTitle] = useState<string | null>(null);

  const switchTab = (next: StudioTab) => {
    setActiveTab(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // Refs for video & canvases
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const playbackCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Sync external role selection when launched from Landing role cards
  useEffect(() => {
    setRole(initialRole);
  }, [initialRole]);

  // Active session clock
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Update clay character tint when feeling changes
  useEffect(() => {
    const colorByFeeling: Record<FeelingId, string> = {
      happy: '#F59E0B',
      sad: '#3B82F6',
      angry: '#E11D48',
      scared: '#8B5CF6',
    };
    setActors((prev) =>
      prev.map((a) => (a.id === 'hero-clay' ? { ...a, color: colorByFeeling[feeling] } : a))
    );
  }, [feeling]);

  // Render tabletop stage canvas whenever actors, backdrop, feeling, or selection changes
  useEffect(() => {
    if (activeTab !== 'film' || captureSource !== 'stage') return;
    const canvas = stageCanvasRef.current;
    if (!canvas) return;
    renderTabletopStage(canvas, backdropId, feeling, actors, selectedActorId, true);
  }, [activeTab, captureSource, backdropId, feeling, actors, selectedActorId]);

  // Manage live camera stream when captureSource === 'camera' and on Film tab
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  }, []);

  useEffect(() => {
    if (activeTab !== 'film' || captureSource !== 'camera') {
      stopCamera();
      return;
    }

    let cancelled = false;
    setCameraError(null);

    async function startCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Camera access is unavailable in this browser. Switch to the Tabletop Practice Stage to keep filming.'
        );
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraReady(true);
      } catch {
        if (!cancelled) {
          setCameraError(
            'No webcam detected or camera permission was declined. You can use the Tabletop Practice Stage right away.'
          );
        }
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [activeTab, captureSource, facingMode, stopCamera]);

  // Stop audio & playback when leaving Watch tab or unmounting
  useEffect(() => {
    if (activeTab !== 'watch') {
      setIsPlaying(false);
      soundEngine.stopMoodLoop();
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
        audioPlayerRef.current.currentTime = 0;
      }
    }
  }, [activeTab]);

  useEffect(() => {
    return () => {
      stopCamera();
      soundEngine.stopMoodLoop();
    };
  }, [stopCamera]);

  // Playback canvas draw effect
  const drawFrameToPlaybackCanvas = useCallback(
    (frameIdx: number) => {
      const canvas = playbackCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const src = frames[frameIdx];
      if (!src) {
        ctx.fillStyle = '#F3F4F6';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        return;
      }

      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = src;
    },
    [frames]
  );

  useEffect(() => {
    if (activeTab !== 'watch') return;
    if (frames.length === 0) return;
    const safeIdx = Math.min(playheadIndex, frames.length - 1);
    drawFrameToPlaybackCanvas(safeIdx);
  }, [activeTab, playheadIndex, frames, drawFrameToPlaybackCanvas]);

  useEffect(() => {
    if (!isPlaying || frames.length === 0) {
      soundEngine.stopMoodLoop();
      return;
    }

    soundEngine.startMoodLoop(moodSound);
    if (voiceOverUrl && audioPlayerRef.current) {
      audioPlayerRef.current.currentTime = 0;
      void audioPlayerRef.current.play().catch(() => {
        // Ignore autoplay restrictions
      });
    }

    const intervalMs = Math.max(60, Math.round(1000 / fps));
    const timer = window.setInterval(() => {
      setPlayheadIndex((prev) => (prev + 1) % frames.length);
    }, intervalMs);

    return () => {
      window.clearInterval(timer);
      soundEngine.stopMoodLoop();
    };
  }, [isPlaying, fps, frames.length, moodSound, voiceOverUrl]);

  // Capture a frame from either Tabletop Stage or Live Camera
  const handleCaptureFrame = useCallback(() => {
    let capturedDataUrl: string | null = null;

    if (captureSource === 'stage') {
      const offscreen = document.createElement('canvas');
      offscreen.width = 640;
      offscreen.height = 360;
      renderTabletopStage(offscreen, backdropId, feeling, actors, null, false);
      capturedDataUrl = offscreen.toDataURL('image/jpeg', 0.86);
    } else if (captureSource === 'camera' && videoRef.current && cameraReady) {
      const video = videoRef.current;
      const offscreen = document.createElement('canvas');
      offscreen.width = 640;
      offscreen.height = 360;
      const ctx = offscreen.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, offscreen.width, offscreen.height);
        capturedDataUrl = offscreen.toDataURL('image/jpeg', 0.86);
      }
    }

    if (!capturedDataUrl) return;

    soundEngine.playShutterClick();
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 140);

    setFrames((prev) => [...prev, capturedDataUrl!]);
    setSaveErrors([]);
    setSavedSuccessTitle(null);
  }, [captureSource, backdropId, feeling, actors, cameraReady]);

  // Spacebar shortcut while on Film tab (when not typing in an input)
  useEffect(() => {
    if (activeTab !== 'film') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleCaptureFrame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, handleCaptureFrame]);

  // Dragging props on the Tabletop Stage
  const getNormalizedCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(0.92, Math.max(0.08, (e.clientX - rect.left) / rect.width));
    const y = Math.min(0.88, Math.max(0.2, (e.clientY - rect.top) / rect.height));
    return { x, y };
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getNormalizedCoords(e);
    // Pick nearest actor within hit radius
    let bestId: string | null = null;
    let bestDist = 0.14;
    for (const actor of actors) {
      const dist = Math.hypot(actor.x - x, actor.y - y);
      if (dist < bestDist) {
        bestDist = dist;
        bestId = actor.id;
      }
    }
    if (bestId) {
      setSelectedActorId(bestId);
      draggingActorRef.current = bestId;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const activeId = draggingActorRef.current;
    if (!activeId) return;
    const { x, y } = getNormalizedCoords(e);
    setActors((prev) => prev.map((a) => (a.id === activeId ? { ...a, x, y } : a)));
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingActorRef.current) {
      draggingActorRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const nudgeSelectedActor = (dx: number, dy: number, dRot = 0) => {
    setActors((prev) =>
      prev.map((a) =>
        a.id === selectedActorId
          ? {
              ...a,
              x: Math.min(0.92, Math.max(0.08, Number((a.x + dx).toFixed(3)))),
              y: Math.min(0.88, Math.max(0.2, Number((a.y + dy).toFixed(3)))),
              rotation: a.rotation + dRot,
            }
          : a
      )
    );
  };

  // Voice-over MediaRecorder controls
  const startVoiceRecording = async () => {
    setVoiceStatus(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceStatus('Microphone recording is unavailable in this browser. Choose a mood soundtrack instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            setVoiceOverUrl(reader.result);
            setVoiceStatus('Voice-over recorded and synced to playback.');
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingAudio(true);
      setVoiceStatus('Recording child voice-over… speak like your character!');
    } catch {
      setVoiceStatus('Microphone access was blocked. You can still pair the clip with mood music.');
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecordingAudio(false);
  };

  // Save episode to IndexedDB + localStorage
  const handleSaveEpisode = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateEpisodeSave({
      title,
      characterName,
      frameCount: frames.length,
      guardianConsent,
      guardianInitials,
    });

    if (!validation.valid) {
      setSaveErrors(validation.errors);
      return;
    }

    setSaveErrors([]);
    setIsSaving(true);

    const autoMinutes = Math.max(1, Math.round(elapsedSeconds / 60) || 1);
    const parsedManual = Number(manualActiveMinutes);
    const activeMinutes =
      manualActiveMinutes.trim() !== '' && Number.isFinite(parsedManual) && parsedManual >= 1
        ? Math.min(120, Math.round(parsedManual))
        : autoMinutes;
    const id = `ep-${Date.now()}`;
    const today = new Date().toISOString().slice(0, 10);

    const meta: EpisodeMetadata = {
      id,
      seriesTitle: 'Our Feelings, Season 1',
      episodeNumber: nextEpisodeNumber,
      title: title.trim(),
      characterName: characterName.trim(),
      feeling,
      role,
      template,
      storyPrompt,
      backdropId,
      fps,
      frameCount: frames.length,
      moodSound,
      hasVoiceOver: Boolean(voiceOverUrl),
      reflectionNote:
        reflectionNote.trim() ||
        `${characterName.trim()} felt ${getFeelingMeta(feeling).label.toLowerCase()} during this scene.`,
      learningStatus,
      activeMinutes,
      therapistPrompts,
      guardianConsent,
      guardianInitials: guardianInitials.trim().toUpperCase(),
      createdAt: today,
      thumbnailDataUrl: frames[Math.floor(frames.length / 2)] ?? frames[0],
    };

    await onEpisodeSaved(meta, {
      id,
      frames,
      voiceOverDataUrl: voiceOverUrl,
    });

    setIsSaving(false);
    setSavedSuccessTitle(meta.title);
  };

  const formattedClock = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(
    elapsedSeconds % 60
  ).padStart(2, '0')}`;

  const lastFrameUrl = frames.length > 0 ? frames[frames.length - 1] : null;
  const feelingMeta = getFeelingMeta(feeling);
  const roleMeta = getRoleMeta(role);
  const templateMeta = getTemplateMeta(template);

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8 pb-20">
      {/* Therapist Session Companion Bar */}
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <span className="font-display font-bold text-[#111318]">
            Our Feelings, Season 1 · Episode {nextEpisodeNumber}
          </span>
          <span className="text-[#6B7280]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#4B5563]">
            Role: <strong className="text-[#111318] font-semibold">{roleMeta.label}</strong>
          </span>
          <span className="text-[#6B7280]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#4B5563]">
            Feeling:{' '}
            <strong className="font-semibold" style={{ color: feelingMeta.colorHex }}>
              {feelingMeta.label}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Active Time on Task Clock */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F5F6F8] border border-[#E5E7EB]">
            <span className="text-xs text-[#525866]">Time on task</span>
            <span
              data-testid="session-clock"
              className="font-mono text-sm font-semibold text-[#111318] tabular-nums"
            >
              {formattedClock}
            </span>
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              aria-label={timerRunning ? 'Pause session timer' : 'Resume session timer'}
              className="p-1 rounded hover:bg-[#E5E7EB] text-[#374151] cursor-pointer"
            >
              {timerRunning ? (
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* One-Tap Therapist Prompt Counter */}
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTherapistPrompts((c) => c + 1)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#111318] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg hover:bg-[#DBEAFE] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
              <span>Therapist Prompt</span>
              <span
                data-testid="prompt-count"
                className="font-mono text-xs font-bold text-[#1D4ED8] tabular-nums ml-0.5"
              >
                {therapistPrompts}
              </span>
            </button>
            {therapistPrompts > 0 && (
              <button
                type="button"
                onClick={() => setTherapistPrompts((c) => Math.max(0, c - 1))}
                aria-label="Undo last therapist prompt"
                className="p-2 rounded-lg border border-[#E5E7EB] text-[#525866] hover:bg-[#F5F6F8] cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4-Step Studio Segmented Navigation */}
      <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Stop-motion studio steps"
          className="inline-flex flex-wrap items-center gap-1 p-1.5 bg-[#ECEEF2] rounded-xl"
        >
          {(
            [
              { id: 'setup', label: '1. Pick & Plan' },
              { id: 'film', label: `2. Film (${frames.length})` },
              { id: 'watch', label: '3. Watch & Voice' },
              { id: 'talk', label: '4. Talk & Save' },
            ] as const
          ).map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => switchTab(tab.id)}
                className={`px-4 py-2.5 text-sm font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  selected
                    ? 'bg-white text-[#111318] shadow-xs'
                    : 'text-[#525866] hover:text-[#111318]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <p className="text-xs text-[#6B7280] flex items-center gap-1.5">
          <Hand className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
          <span>Hands, clay, and Lego only—keep faces out of frame.</span>
        </p>
      </div>

      {/* STEP 1: PICK & PLAN */}
      {activeTab === 'setup' && (
        <section className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-8">
            {/* Feeling of the Day */}
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-7">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-xl font-bold text-[#111318]">
                  01. Pick a feeling of the day
                </h2>
                <span className="font-mono text-xs text-[#6B7280]">3 min</span>
              </div>
              <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {FEELINGS.map((item) => {
                  const isSelected = feeling === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setFeeling(item.id);
                        const mapBackdrop: Record<FeelingId, string> = {
                          happy: 'sunlight',
                          sad: 'sky',
                          angry: 'coral',
                          scared: 'lavender',
                        };
                        setBackdropId(mapBackdrop[item.id]);
                      }}
                      className={`p-4 rounded-xl border-2 text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#FAFAFB] shadow-xs'
                          : 'bg-white border-[#E5E7EB] hover:border-[#9CA3AF]'
                      }`}
                      style={isSelected ? { borderColor: item.colorHex, backgroundColor: item.softBg } : undefined}
                    >
                      <span
                        className="block w-5 h-5 rounded-md mb-3"
                        style={{ backgroundColor: item.colorHex }}
                        aria-hidden="true"
                      />
                      <span className="block font-display text-lg font-bold text-[#111318]">
                        {item.label}
                      </span>
                      <span className="mt-1 block text-xs text-[#4B5563]">{item.shortPrompt}</span>
                    </button>
                  );
                })}
              </div>

              {/* Paper Backdrop Swatches */}
              <div className="mt-6 pt-5 border-t border-[#E5E7EB]">
                <p className="text-sm font-semibold text-[#111318]">Chart paper backdrop colour</p>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  {BACKDROPS.map((bg) => {
                    const active = backdropId === bg.id;
                    return (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() => setBackdropId(bg.id)}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-[#111318] bg-[#111318] text-white'
                            : 'border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F5F6F8]'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-black/15"
                          style={{ backgroundColor: bg.paperHex }}
                          aria-hidden="true"
                        />
                        {bg.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Child's Role & Template */}
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-7">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-xl font-bold text-[#111318]">
                  02. Choose a job & episode template
                </h2>
                <span className="font-mono text-xs text-[#6B7280]">Build · 10 min</span>
              </div>

              <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {ROLES.map((r) => {
                  const active = role === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRole(r.id)}
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-[#E5E7EB] bg-white text-[#111318] hover:border-[#9CA3AF]'
                      }`}
                    >
                      <span className="block font-semibold text-sm">{r.label}</span>
                      <span className="mt-1 block text-xs text-[#525866] leading-snug">
                        {r.actionHint}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 pt-5 border-t border-[#E5E7EB]">
                <p className="text-sm font-semibold text-[#111318] mb-3">Episode template</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {TEMPLATES.map((tpl) => {
                    const active = template === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setTemplate(tpl.id);
                          setTitle(`${tpl.title} — ${characterName || 'My Character'}`);
                        }}
                        className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                            : 'border-[#E5E7EB] bg-white hover:border-[#9CA3AF]'
                        }`}
                      >
                        <span className="block text-sm font-bold text-[#111318]">{tpl.title}</span>
                        <span className="mt-1 block text-xs text-[#525866]">{tpl.episodePrompt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Plan Card & Character Details */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-7">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-xl font-bold text-[#111318]">
                  03. Plan what happens
                </h2>
                <span className="font-mono text-xs text-[#6B7280]">3 min</span>
              </div>
              <p className="mt-1.5 text-sm text-[#525866]">
                Pick one picture prompt card: “What happens to your character?”
              </p>

              <div className="mt-4 space-y-2.5">
                {STORY_CARDS.map((card) => {
                  const active = storyPrompt === card.title;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setStoryPrompt(card.title)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                          : 'border-[#E5E7EB] bg-white hover:bg-[#FAFAFB]'
                      }`}
                    >
                      <span className="block text-sm font-semibold text-[#111318]">
                        {card.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-[#525866]">{card.prompt}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 pt-5 border-t border-[#E5E7EB] space-y-4">
                <div>
                  <label htmlFor="character-name" className="block text-sm font-semibold text-[#111318]">
                    Character name
                  </label>
                  <input
                    id="character-name"
                    type="text"
                    value={characterName}
                    onChange={(e) => setCharacterName(e.target.value)}
                    placeholder="Enter character name"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg text-[#111318]"
                  />
                </div>
                <div>
                  <label htmlFor="episode-title" className="block text-sm font-semibold text-[#111318]">
                    Episode title
                  </label>
                  <input
                    id="episode-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Enter episode title"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg text-[#111318]"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => switchTab('film')}
                className="mt-6 w-full py-4 px-5 text-base font-bold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Camera className="w-5 h-5" aria-hidden="true" />
                Start Filming Frames
              </button>
            </div>
          </div>
        </section>
      )}

      {/* STEP 2: FILM (CAMERA + ONION SKIN + TABLETOP PRACTICE STAGE) */}
      {activeTab === 'film' && (
        <section className="mt-7 grid grid-cols-1 lg:grid-cols-12 gap-7">
          {/* Viewport + Onion Skin Overlay */}
          <div className="lg:col-span-8 space-y-5">
            {/* Capture source & Onion skin bar */}
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="inline-flex items-center gap-1 p-1 bg-[#F3F4F6] rounded-lg">
                <button
                  type="button"
                  onClick={() => setCaptureSource('stage')}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    captureSource === 'stage'
                      ? 'bg-white text-[#111318] shadow-xs'
                      : 'text-[#525866] hover:text-[#111318]'
                  }`}
                >
                  Tabletop Practice Stage
                </button>
                <button
                  type="button"
                  onClick={() => setCaptureSource('camera')}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    captureSource === 'camera'
                      ? 'bg-white text-[#111318] shadow-xs'
                      : 'text-[#525866] hover:text-[#111318]'
                  }`}
                >
                  Live Browser Camera
                </button>
              </div>

              {/* Onion Skin Controls */}
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#111318] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onionSkinEnabled}
                    onChange={(e) => setOnionSkinEnabled(e.target.checked)}
                    className="w-4 h-4 accent-[#1D4ED8] rounded"
                  />
                  <Layers className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                  Onion Skin
                </label>

                <div className="flex items-center gap-2">
                  <label htmlFor="onion-opacity" className="text-xs text-[#525866]">
                    Ghost
                  </label>
                  <input
                    id="onion-opacity"
                    type="range"
                    min={0.1}
                    max={0.75}
                    step={0.05}
                    value={onionOpacity}
                    disabled={!onionSkinEnabled}
                    onChange={(e) => setOnionOpacity(Number(e.target.value))}
                    className="w-24 accent-[#1D4ED8]"
                  />
                  <span className="font-mono text-xs text-[#374151] tabular-nums w-9">
                    {Math.round(onionOpacity * 100)}%
                  </span>
                </div>

                {captureSource === 'camera' && (
                  <button
                    type="button"
                    onClick={() =>
                      setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))
                    }
                    className="px-3 py-1.5 text-xs font-semibold border border-[#D1D5DB] rounded-lg hover:bg-[#F3F4F6] cursor-pointer"
                  >
                    Flip Camera
                  </button>
                )}
              </div>
            </div>

            {/* Main 16:9 Stage / Live Camera Frame */}
            <div className="relative rounded-2xl overflow-hidden border border-[#D1D5DB] bg-[#111318] aspect-video">
              {captureSource === 'stage' ? (
                <canvas
                  ref={stageCanvasRef}
                  width={640}
                  height={360}
                  data-testid="tabletop-stage-canvas"
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  className="w-full h-full block touch-none cursor-grab active:cursor-grabbing"
                />
              ) : (
                <div className="w-full h-full relative flex items-center justify-center bg-[#111318]">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  {cameraError && (
                    <div className="absolute inset-0 bg-[#111318]/90 text-white p-8 flex flex-col items-center justify-center text-center">
                      <Camera className="w-8 h-8 text-[#93C5FD] mb-3" aria-hidden="true" />
                      <p className="text-base font-semibold max-w-md">{cameraError}</p>
                      <button
                        type="button"
                        onClick={() => setCaptureSource('stage')}
                        className="mt-5 px-5 py-2.5 text-sm font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] cursor-pointer"
                      >
                        Use Tabletop Practice Stage
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Onion Skin Previous Frame Overlay */}
              {onionSkinEnabled && lastFrameUrl && (
                <img
                  src={lastFrameUrl}
                  alt="Onion skin ghost of previous captured frame"
                  data-testid="onion-skin-overlay"
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
                  style={{ opacity: onionOpacity }}
                />
              )}

              {/* Shutter Flash */}
              {shutterFlash && (
                <div
                  className="absolute inset-0 bg-white/75 pointer-events-none transition-opacity"
                  aria-hidden="true"
                />
              )}

              {/* Quiet corner frame indicator */}
              <div className="absolute top-3 left-3 px-3 py-1 rounded-md bg-black/65 text-white text-xs font-mono tabular-nums pointer-events-none">
                Frames: {frames.length} / {templateMeta.targetFrames} target
              </div>
              {onionSkinEnabled && lastFrameUrl && (
                <div className="absolute top-3 right-3 px-3 py-1 rounded-md bg-black/65 text-white text-xs pointer-events-none">
                  Onion skin on (Frame {frames.length})
                </div>
              )}
            </div>

            {/* Stage Fine-Motor Nudge Controls (when in Tabletop Practice Stage) */}
            {captureSource === 'stage' && (
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#525866] mr-1">Move piece:</span>
                  {actors.map((actor) => (
                    <button
                      key={actor.id}
                      type="button"
                      onClick={() => setSelectedActorId(actor.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                        selectedActorId === actor.id
                          ? 'bg-[#111318] text-white border-[#111318]'
                          : 'bg-white text-[#374151] border-[#D1D5DB] hover:bg-[#F5F6F8]'
                      }`}
                    >
                      {actor.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => nudgeSelectedActor(-0.045, 0, -4)}
                    aria-label="Move selected piece left"
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg border border-[#D1D5DB] bg-white hover:bg-[#F3F4F6] cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    Left
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeSelectedActor(0, -0.055, 0)}
                    aria-label="Hop selected piece up"
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg border border-[#D1D5DB] bg-white hover:bg-[#F3F4F6] cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" aria-hidden="true" />
                    Hop
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeSelectedActor(0.045, 0, 4)}
                    aria-label="Move selected piece right"
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg border border-[#D1D5DB] bg-white hover:bg-[#F3F4F6] cursor-pointer"
                  >
                    Right
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActors(createDefaultStageActors(feeling))}
                    aria-label="Reset tabletop pieces"
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg border border-[#D1D5DB] text-[#525866] hover:bg-[#F3F4F6] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset
                  </button>
                </div>
              </div>
            )}

            {/* Filmstrip Timeline */}
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5">
              <div className="flex items-center justify-between gap-4 mb-3">
                <h3 className="font-display text-base font-bold text-[#111318]">
                  Captured Filmstrip ({frames.length} {frames.length === 1 ? 'frame' : 'frames'})
                </h3>
                <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                  {calculateClipDurationSeconds(frames.length, fps)}s at {fps} fps
                </span>
              </div>

              {frames.length === 0 ? (
                <div className="py-8 px-4 rounded-xl bg-[#FAFAFB] border border-dashed border-[#D1D5DB] text-center">
                  <p className="text-sm font-medium text-[#374151]">
                    No frames yet. Move your clay character slightly and press the big Capture Photo button.
                  </p>
                </div>
              ) : (
                <div
                  data-testid="filmstrip-list"
                  className="flex gap-3 overflow-x-auto pb-2"
                >
                  {frames.map((frameUrl, idx) => (
                    <div
                      key={`${idx}-${frameUrl.slice(-16)}`}
                      className="shrink-0 w-32 rounded-xl border border-[#E5E7EB] overflow-hidden bg-[#FAFAFB]"
                    >
                      <div className="relative aspect-video bg-[#111318]">
                        <img
                          src={frameUrl}
                          alt={`Captured frame ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-black/70 text-white rounded">
                          #{idx + 1}
                        </span>
                      </div>
                      <div className="p-1.5 flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => setFrames((prev) => duplicateFrameAtIndex(prev, idx))}
                          aria-label={`Duplicate frame ${idx + 1}`}
                          className="flex-1 inline-flex items-center justify-center py-1 rounded hover:bg-[#E5E7EB] text-[#374151] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setFrames((prev) => removeFrameAtIndex(prev, idx))}
                          aria-label={`Delete frame ${idx + 1}`}
                          className="flex-1 inline-flex items-center justify-center py-1 rounded hover:bg-[#FEE2E2] text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: HUGE Big-Button Capture Control */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-[#525866]">
                  Story card · {templateMeta.title}
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-[#111318]">
                  {storyPrompt}
                </h2>
                <p className="mt-2 text-sm text-[#4B5563] leading-relaxed">
                  Move <strong>{characterName || 'your character'}</strong> a tiny bit, check the
                  faint onion-skin outline, then press the big blue button (or Spacebar).
                </p>
              </div>

              {/* HUGE CAPTURE BUTTON */}
              <div className="mt-8">
                <button
                  type="button"
                  onClick={handleCaptureFrame}
                  disabled={captureSource === 'camera' && !cameraReady}
                  className="w-full min-h-[112px] px-6 py-6 rounded-2xl bg-[#1D4ED8] hover:bg-[#1E40AF] active:scale-[0.98] disabled:bg-[#9CA3AF] text-white flex flex-col items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Camera className="w-9 h-9" aria-hidden="true" />
                  <span className="font-display text-2xl font-bold tracking-tight">
                    Capture Photo
                  </span>
                </button>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={frames.length === 0}
                    onClick={() => setFrames((prev) => prev.slice(0, -1))}
                    className="py-3 px-4 rounded-xl border border-[#D1D5DB] bg-white text-sm font-semibold text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-45 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Undo2 className="w-4 h-4" aria-hidden="true" />
                    Undo Frame
                  </button>
                  <button
                    type="button"
                    disabled={frames.length < 2}
                    onClick={() => {
                      setPlayheadIndex(0);
                      switchTab('watch');
                      setIsPlaying(true);
                    }}
                    className="py-3 px-4 rounded-xl bg-[#111318] text-white text-sm font-semibold hover:bg-[#272A34] disabled:opacity-45 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-4 h-4" aria-hidden="true" />
                    Watch Clip
                  </button>
                </div>
              </div>

              <div className="mt-7 pt-5 border-t border-[#E5E7EB] space-y-2 text-xs text-[#525866]">
                <p>
                  <strong className="text-[#111318]">Tip for small hands:</strong> About 15 to 30
                  photos make a smooth 2-to-4 second loop, or start with 3 frames for a quick test.
                </p>
                <p>
                  <strong className="text-[#111318]">Helper option:</strong> The child can move the
                  clay while a partner presses Capture.
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* STEP 3: WATCH & VOICE-OVER */}
      {activeTab === 'watch' && (
        <section className="mt-7 grid grid-cols-1 lg:grid-cols-12 gap-7">
          <div className="lg:col-span-8 space-y-5">
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#111318]">
                    {title || 'Untitled Episode'}
                  </h2>
                  <p className="text-xs text-[#525866] mt-0.5">
                    {frames.length} frames · {calculateClipDurationSeconds(frames.length, fps)}s loop at{' '}
                    {fps} fps
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <label htmlFor="fps-slider" className="text-xs font-semibold text-[#374151]">
                    Speed
                  </label>
                  <input
                    id="fps-slider"
                    type="range"
                    min={4}
                    max={12}
                    step={1}
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value))}
                    className="w-24 accent-[#1D4ED8]"
                  />
                  <span className="font-mono text-xs font-semibold text-[#111318] tabular-nums w-12">
                    {fps} fps
                  </span>
                </div>
              </div>

              {frames.length === 0 ? (
                <div className="aspect-video rounded-xl bg-[#FAFAFB] border border-dashed border-[#D1D5DB] flex flex-col items-center justify-center p-8 text-center">
                  <p className="text-base font-semibold text-[#111318]">
                    Capture at least 2 frames first to watch your stop-motion clip.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('film')}
                    className="mt-4 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] cursor-pointer"
                  >
                    Back to Film
                  </button>
                </div>
              ) : (
                <>
                  <div className="relative rounded-xl overflow-hidden border border-[#E5E7EB] bg-[#111318] aspect-video">
                    <canvas
                      ref={playbackCanvasRef}
                      width={640}
                      height={360}
                      data-testid="playback-canvas"
                      className="w-full h-full block"
                    />
                    <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded bg-black/70 text-white font-mono text-xs tabular-nums">
                      Frame {Math.min(playheadIndex + 1, frames.length)} / {frames.length}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => setIsPlaying((p) => !p)}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1D4ED8] text-white text-sm font-bold hover:bg-[#1E40AF] cursor-pointer"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-4 h-4" aria-hidden="true" />
                          Pause Clip
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4" aria-hidden="true" />
                          Play Stop-Motion
                        </>
                      )}
                    </button>

                    <div className="flex-1 min-w-[180px] flex items-center gap-3">
                      <label htmlFor="frame-scrubber" className="text-xs text-[#525866] whitespace-nowrap">
                        Scrub frame
                      </label>
                      <input
                        id="frame-scrubber"
                        type="range"
                        min={0}
                        max={Math.max(0, frames.length - 1)}
                        value={Math.min(playheadIndex, Math.max(0, frames.length - 1))}
                        onChange={(e) => {
                          setIsPlaying(false);
                          setPlayheadIndex(Number(e.target.value));
                        }}
                        className="w-full accent-[#1D4ED8]"
                      />
                    </div>
                  </div>
                </>
              )}
              {voiceOverUrl && (
                <audio ref={audioPlayerRef} src={voiceOverUrl} className="hidden" />
              )}
            </div>
          </div>

          {/* Right Column: Voice-Over & Mood Soundtrack */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6">
              <div className="flex items-center gap-2">
                <Mic className="w-5 h-5 text-[#1D4ED8]" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold text-[#111318]">
                  Child Voice-Over
                </h3>
              </div>
              <p className="mt-1.5 text-sm text-[#525866]">
                Hearing their own voice brings the clay character to life.
              </p>

              <div className="mt-4 flex flex-wrap gap-2.5">
                {!isRecordingAudio ? (
                  <button
                    type="button"
                    onClick={startVoiceRecording}
                    className="flex-1 py-3 px-4 rounded-xl bg-[#E11D48] text-white text-sm font-semibold hover:bg-[#BE123C] inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Mic className="w-4 h-4" aria-hidden="true" />
                    Record Voice
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopVoiceRecording}
                    className="flex-1 py-3 px-4 rounded-xl bg-[#111318] text-white text-sm font-semibold hover:bg-[#272A34] inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Square className="w-4 h-4" aria-hidden="true" />
                    Stop Recording
                  </button>
                )}

                {voiceOverUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setVoiceOverUrl(null);
                      setVoiceStatus('Voice-over removed.');
                    }}
                    className="py-3 px-3.5 rounded-xl border border-[#D1D5DB] text-xs font-semibold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              {voiceStatus && (
                <p className="mt-3 text-xs text-[#4B5563] leading-relaxed">{voiceStatus}</p>
              )}

              <div className="mt-6 pt-5 border-t border-[#E5E7EB]">
                <div className="flex items-center gap-2 mb-3">
                  <Volume2 className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                  <h4 className="text-sm font-semibold text-[#111318]">Character Mood Music</h4>
                </div>
                <div className="space-y-2">
                  {MOOD_SOUNDS.map((sound) => {
                    const active = moodSound === sound.id;
                    return (
                      <button
                        key={sound.id}
                        type="button"
                        onClick={() => setMoodSound(sound.id)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'border-[#E5E7EB] bg-white text-[#111318] hover:bg-[#FAFAFB]'
                        }`}
                      >
                        <span className="text-xs font-semibold">{sound.label}</span>
                        <span className="text-[11px] text-[#6B7280]">{sound.hint}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  switchTab('talk');
                }}
                className="mt-6 w-full py-3.5 px-5 rounded-xl bg-[#111318] text-white text-sm font-semibold hover:bg-[#272A34] cursor-pointer"
              >
                Continue to Talk & Save
              </button>
            </div>
          </div>
        </section>
      )}

      {/* STEP 4: TALK & SAVE (REFLECTION + LEARNING CHECK + CONSENT) */}
      {activeTab === 'talk' && (
        <section className="mt-7 max-w-3xl mx-auto">
          <form
            onSubmit={handleSaveEpisode}
            className="bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 space-y-7"
          >
            <div>
              <p className="text-xs font-medium text-[#1D4ED8]">
                Step 6 · Talk & Reflect (5 min)
              </p>
              <h2 className="mt-1 font-display text-3xl font-bold text-[#111318]">
                “How does your character feel?”
              </h2>
              <p className="mt-2 text-sm text-[#4B5563] leading-relaxed">
                The stop-motion clip is the celebration; talking about the character’s emotion is
                where the learning happens.
              </p>
            </div>

            {/* Emotion Tag Confirmation */}
            <div>
              <p className="text-sm font-semibold text-[#111318] mb-2.5">
                Confirm the episode’s feeling tag
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {FEELINGS.map((item) => {
                  const selected = feeling === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFeeling(item.id)}
                      className={`px-4 py-3 rounded-xl border-2 text-sm font-bold transition-colors cursor-pointer ${
                        selected ? '' : 'border-[#E5E7EB] bg-white text-[#374151]'
                      }`}
                      style={
                        selected
                          ? {
                              borderColor: item.colorHex,
                              backgroundColor: item.softBg,
                              color: '#111318',
                            }
                          : undefined
                      }
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Child's Response */}
            <div>
              <label htmlFor="reflection-note" className="block text-sm font-semibold text-[#111318]">
                What did the child say about {characterName || 'their character'}?
              </label>
              <textarea
                id="reflection-note"
                rows={3}
                value={reflectionNote}
                onChange={(e) => setReflectionNote(e.target.value)}
                placeholder="Write a brief note on what the child shared"
                className="mt-2 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-xl text-[#111318]"
              />
            </div>

            {/* Learning vs Engagement Check */}
            <div>
              <p className="text-sm font-semibold text-[#111318]">
                Learning check: Can the child name the feeling their character shows?
              </p>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Tracked separately from time-on-task engagement in the Therapist Dashboard.
              </p>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { id: 'independent', label: 'Named independently' },
                    { id: 'with-prompt', label: 'Named with prompt' },
                    { id: 'exploring', label: 'Still exploring' },
                  ] as const
                ).map((opt) => {
                  const active = learningStatus === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLearningStatus(opt.id)}
                      className={`px-4 py-3 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#FAFAFB]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Guardian Consent & Local Storage Confirmation */}
            <div className="p-5 rounded-xl bg-[#FAFAFB] border border-[#E5E7EB] space-y-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={guardianConsent}
                  onChange={(e) => setGuardianConsent(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#1D4ED8] rounded"
                />
                <span className="text-sm text-[#111318] leading-relaxed">
                  <strong>Parent or guardian consent confirmed.</strong> Only hands, clay, and Lego
                  appear in this clip. Save privately on this device (IndexedDB)—never uploaded or
                  shared publicly.
                </span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="guardian-initials"
                    className="block text-xs font-semibold text-[#374151]"
                  >
                    Guardian or therapist initials
                  </label>
                  <input
                    id="guardian-initials"
                    type="text"
                    maxLength={8}
                    value={guardianInitials}
                    onChange={(e) => setGuardianInitials(e.target.value)}
                    placeholder="Enter initials"
                    className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg text-[#111318]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="talk-active-minutes"
                    className="block text-xs font-semibold text-[#374151]"
                  >
                    Total active building + filming minutes (optional override)
                  </label>
                  <input
                    id="talk-active-minutes"
                    type="number"
                    min={1}
                    max={120}
                    value={manualActiveMinutes}
                    onChange={(e) => setManualActiveMinutes(e.target.value)}
                    placeholder={`Auto: ${Math.max(1, Math.round(elapsedSeconds / 60) || 1)} min`}
                    className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg text-[#111318] font-mono tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Validation Errors */}
            {saveErrors.length > 0 && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]"
              >
                <p className="font-semibold mb-1">Please finish these steps before saving:</p>
                <ul className="list-disc pl-5 space-y-1">
                  {saveErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Saved Success Banner */}
            {savedSuccessTitle && (
              <div
                role="status"
                className="p-5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-2.5">
                  <Check className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-sm">
                      Saved “{savedSuccessTitle}” to Our Feelings, Season 1!
                    </p>
                    <p className="text-xs mt-0.5">
                      Episode media is stored locally on this device and logged to the Therapist
                      Dashboard.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenGallery}
                  className="px-4 py-2 text-xs font-semibold bg-[#065F46] text-white rounded-lg hover:bg-[#047857] whitespace-nowrap cursor-pointer"
                >
                  View in Gallery
                </button>
              </div>
            )}

            {/* Summary & Submit */}
            <div className="pt-4 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-[#525866] font-mono tabular-nums">
                {frames.length} frames · {Math.max(1, Math.round(elapsedSeconds / 60) || 1)} min
                logged · {therapistPrompts} therapist prompts
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#1D4ED8] text-white text-sm font-bold hover:bg-[#1E40AF] disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                {isSaving ? 'Saving to Device…' : 'Save Episode to Season 1'}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
