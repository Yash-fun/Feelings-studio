import React, { useEffect, useRef, useState } from 'react';
import { DRAW_BRUSHES, DRAW_COLORS } from '../lib/pictureStudioLogic';
import { kidAudio } from '../lib/kidAudio';
import { NextArrowSvg, TrashCanSvg, UndoArrowSvg } from './KidIllustrations';

export interface DrawingFilmResult {
  videoBlob: Blob | null;
  frames: string[];
  thumbnailDataUrl: string | null;
  durationSeconds: number;
}

interface FilmDrawingStageProps {
  onComplete: (result: DrawingFilmResult) => void;
}

export const FilmDrawingStage: React.FC<FilmDrawingStageProps> = ({ onComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const historyRef = useRef<string[]>([]);
  const timelapseFramesRef = useRef<string[]>([]);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recStartRef = useRef<number>(0);

  const [color, setColor] = useState<string>(DRAW_COLORS[0].hex);
  const [brushSize, setBrushSize] = useState<number>(DRAW_BRUSHES[2].size); // Thick finger-friendly default
  const [strokeCount, setStrokeCount] = useState(0);
  const [isRecording, setIsRecording] = useState(false);

  const fillPaperWhite = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    fillPaperWhite(ctx, canvas.width, canvas.height);
    const blankUrl = canvas.toDataURL('image/jpeg', 0.8);
    historyRef.current = [blankUrl];
    timelapseFramesRef.current = [blankUrl];

    return () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  const ensureRecordingStarted = () => {
    if (isRecording) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    recStartRef.current = performance.now();
    chunksRef.current = [];
    setIsRecording(true);

    if (typeof canvas.captureStream === 'function' && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = canvas.captureStream(24);
        const recorder = new MediaRecorder(stream);
        recorderRef.current = recorder;
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            chunksRef.current.push(ev.data);
          }
        };
        recorder.start(250);
      } catch {
        recorderRef.current = null;
      }
    }
  };

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ensureRecordingStarted();
    drawingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);

    const pt = getPoint(e);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const snap = canvas.toDataURL('image/jpeg', 0.8);
    historyRef.current.push(snap);
    if (historyRef.current.length > 24) {
      historyRef.current.shift();
    }
    timelapseFramesRef.current.push(snap);
    setStrokeCount((c) => c + 1);
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || historyRef.current.length <= 1) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    kidAudio.tapAndSpeak('Undo', 420);
    historyRef.current.pop();
    const prevUrl = historyRef.current[historyRef.current.length - 1];
    const img = new Image();
    img.onload = () => {
      fillPaperWhite(ctx, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.src = prevUrl;
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    kidAudio.tapAndSpeak('Clean paper', 400);
    fillPaperWhite(ctx, canvas.width, canvas.height);
    const blankUrl = canvas.toDataURL('image/jpeg', 0.8);
    historyRef.current = [blankUrl];
    timelapseFramesRef.current = [blankUrl];
    setStrokeCount(0);
  };

  const handleFinishDrawingFilm = () => {
    const canvas = canvasRef.current;
    const thumb = canvas ? canvas.toDataURL('image/jpeg', 0.82) : null;
    const frames =
      timelapseFramesRef.current.length > 1
        ? [...timelapseFramesRef.current]
        : thumb
          ? [thumb]
          : [];
    const elapsed = recStartRef.current
      ? Math.max(2, Math.min(30, Math.round((performance.now() - recStartRef.current) / 1000)))
      : 3;

    kidAudio.tapAndSpeak('Movie ready!', 600);
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = () => {
        const mime = recorder.mimeType || 'video/webm';
        const videoBlob =
          chunksRef.current.length > 0 ? new Blob(chunksRef.current, { type: mime }) : null;
        recorderRef.current = null;
        chunksRef.current = [];
        onComplete({
          videoBlob,
          frames,
          thumbnailDataUrl: thumb,
          durationSeconds: elapsed,
        });
      };
      try {
        recorder.stop();
      } catch {
        onComplete({
          videoBlob: null,
          frames,
          thumbnailDataUrl: thumb,
          durationSeconds: elapsed,
        });
      }
      return;
    }

    onComplete({
      videoBlob: null,
      frames,
      thumbnailDataUrl: thumb,
      durationSeconds: elapsed,
    });
  };

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col items-center gap-4">
      {/* Large Drawing Canvas */}
      <div className="relative w-full aspect-[16/10] max-h-[50vh] rounded-[28px] overflow-hidden border-4 border-white shadow-lg bg-white">
        <canvas
          ref={canvasRef}
          width={680}
          height={425}
          data-testid="film-drawing-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full block touch-none cursor-crosshair"
        />
        {isRecording && (
          <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-red-600/95 text-white px-3 py-1 rounded-full text-[11px] font-extrabold shadow">
            <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
            Filming your drawing
          </div>
        )}
      </div>

      {/* Big Color Dots + 3 Brush Sizes + Undo + Trash + Done */}
      <div className="w-full flex flex-wrap items-center justify-center gap-3 bg-white/90 rounded-3xl p-3 border-2 border-slate-200 shadow-sm">
        {/* 6 Big Colour Dots */}
        <div className="flex items-center gap-2.5">
          {DRAW_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                kidAudio.tapAndSpeak(c.spoken, 520);
                setColor(c.hex);
              }}
              aria-label={c.spoken}
              style={{ backgroundColor: c.hex }}
              className={`w-12 h-12 rounded-full border-4 transition-transform active:scale-95 ${
                color === c.hex
                  ? 'border-slate-900 scale-110 shadow-md'
                  : 'border-white shadow'
              }`}
            />
          ))}
        </div>

        <div className="h-8 w-px bg-slate-200 hidden sm:block" />

        {/* 3 Brush Sizes */}
        <div className="flex items-center gap-2">
          {DRAW_BRUSHES.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                kidAudio.playPop(480);
                setBrushSize(b.size);
              }}
              aria-label={b.spoken}
              className={`w-12 h-12 rounded-2xl border-2 flex items-center justify-center active:scale-95 transition-transform ${
                brushSize === b.size
                  ? 'border-blue-600 bg-blue-50'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <span
                style={{
                  width: Math.max(10, Math.min(28, b.size * 0.85)),
                  height: Math.max(10, Math.min(28, b.size * 0.85)),
                  backgroundColor: color,
                }}
                className="rounded-full block"
              />
            </button>
          ))}
        </div>

        <div className="h-8 w-px bg-slate-200 hidden sm:block" />

        {/* Undo, Clear, Done */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            aria-label="Undo stroke"
            className="w-14 h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-300 flex items-center justify-center active:scale-95"
          >
            <UndoArrowSvg className="w-7 h-7 text-slate-800" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear drawing"
            className="w-14 h-12 rounded-2xl bg-rose-50 hover:bg-rose-100 border-2 border-rose-200 flex items-center justify-center active:scale-95"
          >
            <TrashCanSvg className="w-7 h-7 text-rose-700" />
          </button>
          <button
            type="button"
            onClick={handleFinishDrawingFilm}
            aria-label="Decorate drawing movie"
            data-testid="drawing-film-done-btn"
            className="min-w-[120px] h-12 px-4 rounded-2xl bg-amber-400 hover:bg-amber-500 border-2 border-amber-500 text-slate-900 font-extrabold text-xs flex items-center justify-center gap-1.5 shadow active:scale-95"
          >
            <span>{strokeCount > 0 ? 'Decorate' : 'Next'}</span>
            <NextArrowSvg className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
};
