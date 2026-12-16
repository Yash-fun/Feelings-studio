import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  MAX_FREE_VIDEO_SECONDS,
  STOP_MOTION_INTERVAL_MS,
  undoLastStopMotionFrame,
} from '../lib/filmLogic';
import { kidAudio } from '../lib/kidAudio';
import { Play, Square } from 'lucide-react';
import {
  CameraShutterSvg,
  FlipCameraSvg,
  HelperAdultCameraSvg,
  UndoBinSvg,
} from './FilmIllustrations';
import { NextArrowSvg } from './KidIllustrations';

export interface CameraCaptureResult {
  mode: 'toys' | 'stop-motion';
  videoBlob: Blob | null;
  frames: string[];
  thumbnailDataUrl: string | null;
  durationSeconds: number;
}

interface FilmCameraStageProps {
  mode: 'toys' | 'stop-motion';
  allowFrontCamera: boolean;
  onFrameCaptured: () => void;
  onComplete: (result: CameraCaptureResult) => void;
}

export const FilmCameraStage: React.FC<FilmCameraStageProps> = ({
  mode,
  allowFrontCamera,
  onFrameCaptured,
  onComplete,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const tabletopCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const firstThumbRef = useRef<string | null>(null);

  // Camera state: defaults strictly to back camera ('environment')
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraState, setCameraState] = useState<'loading' | 'live' | 'fallback'>('loading');

  // Free video recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordElapsed, setRecordElapsed] = useState(0);
  const recStartRef = useRef<number>(0);

  // Stop-motion state
  const [frames, setFrames] = useState<string[]>([]);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [previewFrameIdx, setPreviewFrameIdx] = useState(0);
  const [shutterFlash, setShutterFlash] = useState(false);

  // Interactive tabletop toy coordinates (for graceful zero-camera fallback)
  const toyPosRef = useRef<{ x: number; y: number; tilt: number; hop: number }>({
    x: 0.5,
    y: 0.58,
    tilt: 0,
    hop: 0,
  });
  const draggingToyRef = useRef(false);

  const stopCameraTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  // Reset facingMode back to 'environment' if therapist disables front camera
  useEffect(() => {
    if (!allowFrontCamera && facingMode === 'user') {
      setFacingMode('environment');
    }
  }, [allowFrontCamera, facingMode]);

  const startCamera = useCallback(
    async (requestedFacing: 'environment' | 'user') => {
      stopCameraTracks();
      setCameraState('loading');

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setCameraState('fallback');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: requestedFacing } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraState('live');
      } catch {
        // Never show an error cross! Switch to friendly waving helper + interactive Toy Stage.
        setCameraState('fallback');
      }
    },
    [stopCameraTracks]
  );

  useEffect(() => {
    void startCamera(facingMode);
    return () => {
      stopCameraTracks();
    };
  }, [facingMode, startCamera, stopCameraTracks]);

  // Draw the cheerful interactive Tabletop Toy Stage whenever cameraState === 'fallback'
  useEffect(() => {
    if (cameraState !== 'fallback') return;
    const canvas = tabletopCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const render = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const t = now / 1000;
      const toy = toyPosRef.current;

      // Warm wooden desk background
      ctx.fillStyle = '#E7CFA8';
      ctx.fillRect(0, 0, w, h);

      // Cobalt chart paper tabletop backdrop (hands-only framing style)
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.roundRect(36, 32, w - 72, h - 64, 24);
      ctx.fill();

      // Subtle paper sheen
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.ellipse(w * 0.35, h * 0.28, 220, 90, -0.15, 0, Math.PI * 2);
      ctx.fill();

      // Colorful building blocks on the left of the mat
      const drawBlock = (bx: number, by: number, bw: number, bh: number, color: string) => {
        ctx.fillStyle = color;
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 8);
        ctx.fill();
        ctx.stroke();
        // Studs
        ctx.beginPath();
        ctx.roundRect(bx + 12, by - 10, 18, 10, 4);
        ctx.roundRect(bx + bw - 30, by - 10, 18, 10, 4);
        ctx.fill();
        ctx.stroke();
      };
      drawBlock(78, h - 134, 86, 54, '#EF4444');
      drawBlock(148, h - 134, 72, 54, '#FACC15');
      drawBlock(104, h - 188, 82, 54, '#22C55E');

      // Cute movable yellow clay cat toy on the mat
      const cx = toy.x * w;
      const cy = toy.y * h - Math.abs(Math.sin(t * 2.5)) * (isRecording ? 10 : 3) - toy.hop;
      toy.hop *= 0.88;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(toy.tilt);

      // Soft tabletop shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 56, 54, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      // Clay cat body
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(-46, -42, 92, 92, 38);
      ctx.fill();
      ctx.stroke();

      // Cat ears
      ctx.beginPath();
      ctx.moveTo(-34, -36);
      ctx.lineTo(-24, -64);
      ctx.lineTo(-8, -42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(34, -36);
      ctx.lineTo(24, -64);
      ctx.lineTo(8, -42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Eyes & happy smile
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(-16, -6, 6, 0, Math.PI * 2);
      ctx.arc(16, -6, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 6, 13, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();

      // Whiskers
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-36, 4);
      ctx.lineTo(-22, 6);
      ctx.moveTo(22, 6);
      ctx.lineTo(36, 4);
      ctx.stroke();

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [cameraState, isRecording]);

  const moveTabletopToy = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = tabletopCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0.18, Math.min(0.84, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.24, Math.min(0.76, (e.clientY - rect.top) / rect.height));
    const dx = nx - toyPosRef.current.x;
    toyPosRef.current = {
      x: nx,
      y: ny,
      tilt: Math.max(-0.22, Math.min(0.22, dx * 2.2)),
      hop: 16,
    };
  };

  // Capture a still JPEG data URL from live <video> or fallback <canvas>
  const captureStillDataUrl = useCallback((): string | null => {
    if (cameraState === 'live' && videoRef.current && videoRef.current.videoWidth > 0) {
      const off = document.createElement('canvas');
      off.width = 640;
      off.height = 400;
      const ctx = off.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(videoRef.current, 0, 0, off.width, off.height);
      return off.toDataURL('image/jpeg', 0.82);
    }
    if (tabletopCanvasRef.current) {
      return tabletopCanvasRef.current.toDataURL('image/jpeg', 0.82);
    }
    return null;
  }, [cameraState]);

  // Free Video: stop recording cleanly
  const stopFreeVideoRecording = useCallback(() => {
    setIsRecording(false);
    const recorder = recorderRef.current;
    const elapsed = Math.max(
      1,
      Math.min(MAX_FREE_VIDEO_SECONDS, Math.round((performance.now() - recStartRef.current) / 1000))
    );

    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'video/webm';
        const videoBlob =
          chunksRef.current.length > 0 ? new Blob(chunksRef.current, { type: mimeType }) : null;
        const thumb = firstThumbRef.current ?? captureStillDataUrl();
        recorderRef.current = null;
        chunksRef.current = [];
        onComplete({
          mode: 'toys',
          videoBlob,
          frames: thumb ? [thumb] : [],
          thumbnailDataUrl: thumb,
          durationSeconds: elapsed,
        });
      };
      try {
        recorder.stop();
      } catch {
        const thumb = firstThumbRef.current ?? captureStillDataUrl();
        onComplete({
          mode: 'toys',
          videoBlob: null,
          frames: thumb ? [thumb] : [],
          thumbnailDataUrl: thumb,
          durationSeconds: elapsed,
        });
      }
      return;
    }

    const thumb = firstThumbRef.current ?? captureStillDataUrl();
    onComplete({
      mode: 'toys',
      videoBlob: null,
      frames: thumb ? [thumb] : [],
      thumbnailDataUrl: thumb,
      durationSeconds: elapsed,
    });
  }, [captureStillDataUrl, onComplete]);

  // Recording progress timer + 30-second auto-stop cap
  useEffect(() => {
    if (!isRecording) return;
    const interval = window.setInterval(() => {
      const elapsed = (performance.now() - recStartRef.current) / 1000;
      setRecordElapsed(Math.min(MAX_FREE_VIDEO_SECONDS, elapsed));
      if (elapsed >= MAX_FREE_VIDEO_SECONDS) {
        stopFreeVideoRecording();
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, [isRecording, stopFreeVideoRecording]);

  const handleToggleFreeRecord = () => {
    if (isRecording) {
      kidAudio.tapAndSpeak('Done!', 540);
      stopFreeVideoRecording();
      return;
    }

    kidAudio.tapAndSpeak('Action!', 560);
    firstThumbRef.current = captureStillDataUrl();
    recStartRef.current = performance.now();
    setRecordElapsed(0);
    chunksRef.current = [];

    let captureStream: MediaStream | null = null;
    if (cameraState === 'live' && streamRef.current) {
      captureStream = streamRef.current;
    } else if (tabletopCanvasRef.current && typeof tabletopCanvasRef.current.captureStream === 'function') {
      try {
        captureStream = tabletopCanvasRef.current.captureStream(24);
      } catch {
        captureStream = null;
      }
    }

    if (captureStream && typeof MediaRecorder !== 'undefined') {
      try {
        const recorder = new MediaRecorder(captureStream);
        recorderRef.current = recorder;
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            chunksRef.current.push(ev.data);
          }
        };
        recorder.start(200);
      } catch {
        recorderRef.current = null;
      }
    }

    setIsRecording(true);
  };

  // Stop-motion: snap a single frame
  const handleSnapFrame = () => {
    setIsPlayingPreview(false);
    const dataUrl = captureStillDataUrl();
    if (!dataUrl) return;
    kidAudio.playPop(620);
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 160);
    setFrames((prev) => [...prev, dataUrl]);
    onFrameCaptured();
    // Gently nudge toy slightly on fallback tap if child didn't drag it yet
    if (cameraState === 'fallback') {
      toyPosRef.current.hop = 14;
    }
  };

  // Stop-motion: undo ONLY the last frame
  const handleUndoLastFrame = () => {
    if (frames.length === 0) return;
    setIsPlayingPreview(false);
    kidAudio.tapAndSpeak('Back one picture', 420);
    setFrames((prev) => undoLastStopMotionFrame(prev));
  };

  // Stop-motion preview loop at ~7 fps
  useEffect(() => {
    if (!isPlayingPreview || frames.length === 0) return;
    setPreviewFrameIdx(0);
    const timer = window.setInterval(() => {
      setPreviewFrameIdx((prev) => (prev + 1) % frames.length);
    }, STOP_MOTION_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isPlayingPreview, frames]);

  const handleFinishStopMotion = () => {
    if (frames.length === 0) return;
    setIsPlayingPreview(false);
    kidAudio.tapAndSpeak('Great movie!', 600);
    onComplete({
      mode: 'stop-motion',
      videoBlob: null,
      frames,
      thumbnailDataUrl: frames[0] ?? null,
      durationSeconds: Math.max(2, Math.ceil(frames.length / 7)),
    });
  };

  const progressRatio = Math.min(1, recordElapsed / MAX_FREE_VIDEO_SECONDS);
  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const lastFrameUrl = frames.length > 0 ? frames[frames.length - 1] : null;

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col items-center gap-4">
      {/* Main Live Camera / Tabletop Stage Viewport */}
      <div
        className={`relative w-full aspect-[16/10] max-h-[54vh] rounded-[28px] overflow-hidden border-4 shadow-lg bg-slate-900 transition-all ${
          isRecording
            ? 'border-red-500 ring-8 ring-red-400/40'
            : 'border-white'
        }`}
      >
        {/* Live Camera Video */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-full object-cover ${cameraState === 'live' ? 'block' : 'hidden'}`}
        />

        {/* Friendly Zero-Error Interactive Tabletop Toy Stage Fallback */}
        {cameraState === 'fallback' && (
          <div className="relative w-full h-full">
            <canvas
              ref={tabletopCanvasRef}
              width={680}
              height={425}
              data-testid="film-tabletop-fallback-canvas"
              onPointerDown={(e) => {
                draggingToyRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                moveTabletopToy(e);
                kidAudio.playPop(540);
              }}
              onPointerMove={(e) => {
                if (draggingToyRef.current) moveTabletopToy(e);
              }}
              onPointerUp={() => {
                draggingToyRef.current = false;
              }}
              className="w-full h-full block touch-none cursor-grab active:cursor-grabbing"
            />
            {/* Friendly waving helper badge — no red cross! */}
            <div className="absolute top-3 left-3 flex items-center gap-2 bg-white/95 border-2 border-amber-300 rounded-2xl px-3 py-1.5 shadow-sm">
              <HelperAdultCameraSvg className="w-10 h-10 shrink-0" />
              <div className="text-left">
                <p className="text-[11px] font-bold text-slate-800 leading-tight">
                  Play Toy Stage
                </p>
                <p className="text-[10px] text-slate-500 leading-tight">
                  Drag toy or ask an adult for camera
                </p>
              </div>
              <button
                type="button"
                onClick={() => void startCamera(facingMode)}
                className="ml-1 px-2.5 py-1 rounded-xl bg-amber-100 hover:bg-amber-200 text-[10px] font-bold text-amber-900"
              >
                Try Camera
              </button>
            </div>
          </div>
        )}

        {/* Loading state */}
        {cameraState === 'loading' && (
          <div className="w-full h-full flex flex-col items-center justify-center bg-sky-50 text-slate-700 gap-2">
            <HelperAdultCameraSvg className="w-24 h-24 animate-bounce" />
            <span className="text-xs font-bold text-slate-500">Opening camera...</span>
          </div>
        )}

        {/* Stop-Motion Onion Skin Overlay (previous frame at opacity 0.35) */}
        {mode === 'stop-motion' && !isPlayingPreview && lastFrameUrl && (
          <img
            src={lastFrameUrl}
            alt=""
            aria-hidden="true"
            data-testid="stop-motion-onion-skin"
            className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none select-none"
          />
        )}

        {/* Stop-Motion Playback Preview Overlay (~7 fps) */}
        {mode === 'stop-motion' && isPlayingPreview && frames[previewFrameIdx] && (
          <img
            src={frames[previewFrameIdx]}
            alt="Stop motion preview"
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}

        {/* Red screen edge tint while recording Free Video */}
        {isRecording && (
          <div
            data-testid="recording-edge-tint"
            className="absolute inset-0 pointer-events-none border-[10px] border-red-500/65 shadow-[inset_0_0_55px_rgba(239,68,68,0.45)]"
          />
        )}

        {/* Soft shutter flash on stop-motion capture */}
        {shutterFlash && (
          <div className="absolute inset-0 bg-white/75 pointer-events-none transition-opacity" />
        )}

        {/* Small Flip-Camera button off to the side — ONLY shown when therapist enables "Allow front camera" */}
        {allowFrontCamera && !isRecording && (
          <button
            type="button"
            onClick={() => {
              kidAudio.playPop(520);
              setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
            }}
            aria-label="Flip camera"
            data-testid="flip-camera-btn"
            className="absolute top-3 right-3 w-12 h-12 rounded-2xl bg-white/90 hover:bg-white border-2 border-slate-200 shadow-md flex items-center justify-center active:scale-95 transition-transform"
          >
            <FlipCameraSvg className="w-7 h-7" />
          </button>
        )}

        {/* Subtle frame count / timer badge for therapist */}
        {mode === 'toys' && isRecording && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-red-600 text-white px-3.5 py-1 rounded-full text-xs font-extrabold tracking-wide shadow">
            REC {Math.ceil(recordElapsed)}s / {MAX_FREE_VIDEO_SECONDS}s
          </div>
        )}
      </div>

      {/* Screen B Controls: Giant Red Record Button with 30s Filling Circle */}
      {mode === 'toys' && (
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={handleToggleFreeRecord}
            aria-label={isRecording ? 'Stop recording video' : 'Record video'}
            data-testid="free-video-record-btn"
            className="relative w-36 h-36 rounded-full bg-white shadow-xl border-4 border-red-200 flex items-center justify-center active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-400"
          >
            <svg viewBox="0 0 128 128" className="absolute inset-0 w-full h-full -rotate-90" aria-hidden="true">
              <circle
                cx="64"
                cy="64"
                r={ringRadius}
                fill="none"
                stroke="#FEE2E2"
                strokeWidth="9"
              />
              <circle
                cx="64"
                cy="64"
                r={ringRadius}
                fill="none"
                stroke="#EF4444"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringCircumference * (1 - progressRatio)}
                className="transition-all duration-100"
              />
            </svg>
            <span
              className={`relative z-10 flex items-center justify-center transition-all ${
                isRecording
                  ? 'w-14 h-14 rounded-2xl bg-red-600 shadow-inner'
                  : 'w-20 h-20 rounded-full bg-red-500 shadow-md'
              }`}
            >
              {isRecording && <Square className="w-7 h-7 fill-white text-white" aria-hidden="true" />}
            </span>
          </button>
          <span className="text-[11px] font-bold text-slate-600">
            {isRecording ? 'Tap to stop' : 'Tap to record (up to 30s)'}
          </span>
        </div>
      )}

      {/* Screen C Controls: Stop-Motion Shutter, Film Strip, Play, Undo-Last Bin, Done */}
      {mode === 'stop-motion' && (
        <div className="w-full flex flex-col items-center gap-3">
          {/* Action Row: Undo-Last Bin | Giant Camera Shutter | Play Preview | Done Arrow */}
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={handleUndoLastFrame}
              disabled={frames.length === 0}
              aria-label="Remove last photo"
              data-testid="stop-motion-undo-btn"
              className="min-w-[104px] min-h-[88px] px-4 py-2 rounded-3xl bg-amber-50 border-4 border-amber-300 shadow-md flex flex-col items-center justify-center gap-1 disabled:opacity-40 active:scale-95 transition-transform"
            >
              <UndoBinSvg className="w-11 h-11" />
              <span className="text-[10px] font-bold text-amber-900">Undo last</span>
            </button>

            <button
              type="button"
              onClick={handleSnapFrame}
              aria-label="Take photo"
              data-testid="stop-motion-snap-btn"
              className="min-w-[136px] min-h-[112px] px-6 py-3 rounded-[32px] bg-sky-500 hover:bg-sky-600 border-4 border-white shadow-xl flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
            >
              <CameraShutterSvg className="w-16 h-16" />
              <span className="text-[11px] font-extrabold text-white">Take photo</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (frames.length === 0) return;
                kidAudio.playPop(580);
                setIsPlayingPreview((prev) => !prev);
              }}
              disabled={frames.length === 0}
              aria-label={isPlayingPreview ? 'Stop movie preview' : 'Play stop motion movie'}
              data-testid="stop-motion-play-btn"
              className="min-w-[104px] min-h-[88px] px-4 py-2 rounded-3xl bg-emerald-500 hover:bg-emerald-600 border-4 border-white shadow-md flex flex-col items-center justify-center gap-1 disabled:opacity-40 active:scale-95 transition-transform"
            >
              {isPlayingPreview ? (
                <Square className="w-9 h-9 fill-white text-white" aria-hidden="true" />
              ) : (
                <Play className="w-9 h-9 fill-white text-white ml-0.5" aria-hidden="true" />
              )}
              <span className="text-[10px] font-bold text-white">
                {isPlayingPreview ? 'Stop' : 'Watch'}
              </span>
            </button>

            {frames.length > 0 && (
              <button
                type="button"
                onClick={handleFinishStopMotion}
                aria-label="Decorate movie"
                data-testid="stop-motion-done-btn"
                className="min-w-[120px] min-h-[88px] px-5 py-2 rounded-3xl bg-amber-400 hover:bg-amber-500 border-4 border-white shadow-lg flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
              >
                <NextArrowSvg className="w-10 h-10 text-slate-900" />
                <span className="text-[11px] font-extrabold text-slate-900">Decorate</span>
              </button>
            )}
          </div>

          {/* Film-Strip Thumbnail Row */}
          <div
            data-testid="stop-motion-filmstrip"
            className="w-full rounded-2xl bg-slate-900/90 border-2 border-slate-700 p-2.5 flex items-center gap-2.5 overflow-x-auto min-h-[84px]"
          >
            {frames.length === 0 ? (
              <div className="w-full text-center text-xs font-semibold text-slate-400">
                Film strip — tap the camera to snap your first picture
              </div>
            ) : (
              frames.map((frame, idx) => (
                <div
                  key={`sm-frame-${idx}`}
                  className={`relative shrink-0 w-24 h-16 rounded-xl overflow-hidden border-2 ${
                    isPlayingPreview && previewFrameIdx === idx
                      ? 'border-amber-400 ring-2 ring-amber-300'
                      : 'border-white/70'
                  }`}
                >
                  <img
                    src={frame}
                    alt={`Photo ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-0.5 right-1 bg-black/70 text-white text-[10px] font-bold px-1.5 rounded">
                    {idx + 1}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
