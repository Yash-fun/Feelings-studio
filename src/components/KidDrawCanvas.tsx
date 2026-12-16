import { useEffect, useRef, useState } from 'react';
import type { CharacterParts, KidFeelingId } from '../types/pictureStudio';
import { DRAW_BRUSHES, DRAW_COLORS, getKidFeelingSpec } from '../lib/pictureStudioLogic';
import { kidAudio } from '../lib/kidAudio';
import { CharacterSvg, TrashCanSvg, UndoArrowSvg } from './KidIllustrations';

interface StrokePoint {
  x: number;
  y: number;
}

interface Stroke {
  color: string;
  size: number;
  points: StrokePoint[];
}

interface KidDrawCanvasProps {
  feeling: KidFeelingId;
  parts: CharacterParts;
  initialDataUrl: string | null;
  onChangeDrawing: (dataUrl: string | null) => void;
  onHelperSpeak: (phrase: string) => void;
}

export function KidDrawCanvas({
  feeling,
  parts,
  initialDataUrl,
  onChangeDrawing,
  onHelperSpeak,
}: KidDrawCanvasProps) {
  const [selectedColor, setSelectedColor] = useState<string>(DRAW_COLORS[1].hex);
  const [selectedBrush, setSelectedBrush] = useState<number>(DRAW_BRUSHES[2].size);
  const [strokes, setStrokes] = useState<Stroke[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const baseImageRef = useRef<HTMLImageElement | null>(null);
  const lastEmittedUrlRef = useRef<string | null>(null);
  const feelingSpec = getKidFeelingSpec(feeling);

  useEffect(() => {
    // Skip reloading if this URL is the one we just emitted from our own stroke
    if (initialDataUrl === lastEmittedUrlRef.current && baseImageRef.current) {
      return;
    }
    if (!initialDataUrl) {
      baseImageRef.current = null;
      lastEmittedUrlRef.current = null;
      setStrokes([]);
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }
    const img = new Image();
    img.onload = () => {
      baseImageRef.current = img;
      redrawCanvas(strokes);
    };
    img.src = initialDataUrl;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDataUrl]);

  const redrawCanvas = (list: Stroke[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (baseImageRef.current) {
      ctx.drawImage(baseImageRef.current, 0, 0, canvas.width, canvas.height);
    }

    for (const stroke of list) {
      if (stroke.points.length === 0) continue;
      ctx.strokeStyle = stroke.color;
      ctx.fillStyle = stroke.color;
      ctx.lineWidth = stroke.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (stroke.points.length === 1) {
        ctx.beginPath();
        ctx.arc(stroke.points[0].x, stroke.points[0].y, stroke.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
        ctx.stroke();
      }
    }
  };

  useEffect(() => {
    redrawCanvas(strokes);
  }, [strokes]);

  const exportCurrentDrawing = (nextStrokes: Stroke[], keepBase: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (nextStrokes.length === 0 && !keepBase) {
      lastEmittedUrlRef.current = null;
      onChangeDrawing(null);
      return;
    }
    redrawCanvas(nextStrokes);
    const dataUrl = canvas.toDataURL('image/png');
    lastEmittedUrlRef.current = dataUrl;
    onChangeDrawing(dataUrl);
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    const stroke: Stroke = {
      color: selectedColor,
      size: selectedBrush,
      points: [pt],
    };
    activeStrokeRef.current = stroke;
    kidAudio.playPop(540);
    setStrokes((prev) => [...prev, stroke]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const current = activeStrokeRef.current;
    if (!current) return;
    const pt = getCanvasPoint(e);
    current.points.push(pt);
    redrawCanvas([...strokes.slice(0, -1), current]);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setStrokes((prev) => {
      const next = [...prev.slice(0, -1), { ...finished, points: [...finished.points] }];
      window.setTimeout(() => exportCurrentDrawing(next, Boolean(baseImageRef.current)), 0);
      return next;
    });
  };

  const handleUndo = () => {
    kidAudio.playPop(420);
    onHelperSpeak('Back one step');
    setStrokes((prev) => {
      const next = prev.slice(0, -1);
      window.setTimeout(() => exportCurrentDrawing(next, Boolean(baseImageRef.current)), 0);
      return next;
    });
  };

  const handleClear = () => {
    kidAudio.playPop(360);
    onHelperSpeak('Clean page!');
    baseImageRef.current = null;
    setStrokes([]);
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    onChangeDrawing(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 bg-white/95 rounded-3xl border-2 border-black/8 p-5 space-y-6">
        <div>
          <p className="text-[11px] font-medium text-[#6B7280] mb-3 text-center">Colours</p>
          <div className="grid grid-cols-3 gap-3 justify-items-center">
            {DRAW_COLORS.map((col) => {
              const active = selectedColor === col.hex;
              return (
                <button
                  key={col.id}
                  type="button"
                  aria-label={`Choose ${col.spoken} crayon`}
                  aria-pressed={active}
                  onClick={() => {
                    setSelectedColor(col.hex);
                    onHelperSpeak(col.spoken);
                  }}
                  className={`w-16 h-16 rounded-full flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
                    active ? 'ring-4 ring-[#111318] scale-105' : 'ring-2 ring-black/10 hover:scale-105'
                  }`}
                  style={{ backgroundColor: col.hex }}
                />
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-black/8">
          <p className="text-[11px] font-medium text-[#6B7280] mb-3 text-center">Brush size</p>
          <div className="flex items-center justify-center gap-4">
            {DRAW_BRUSHES.map((brush) => {
              const active = selectedBrush === brush.size;
              return (
                <button
                  key={brush.id}
                  type="button"
                  aria-label={brush.spoken}
                  aria-pressed={active}
                  onClick={() => {
                    setSelectedBrush(brush.size);
                    onHelperSpeak(brush.spoken);
                  }}
                  className={`w-16 h-16 rounded-2xl border-2 flex items-center justify-center transition-all cursor-pointer ${
                    active
                      ? 'border-[#1D4ED8] bg-[#EFF6FF] scale-105'
                      : 'border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]'
                  }`}
                >
                  <span
                    className="rounded-full block"
                    style={{
                      width: `${brush.size + 8}px`,
                      height: `${brush.size + 8}px`,
                      backgroundColor: selectedColor,
                    }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-black/8 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleUndo}
            aria-label="Undo last drawing line"
            className="min-h-[76px] rounded-2xl bg-[#F8FAFC] border-2 border-[#E2E8F0] hover:border-[#94A3B8] flex flex-col items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer"
          >
            <UndoArrowSvg className="w-9 h-9" />
            <span className="text-[11px] text-[#64748B]">Undo</span>
          </button>

          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear drawing page"
            className="min-h-[76px] rounded-2xl bg-[#F8FAFC] border-2 border-[#E2E8F0] hover:border-[#94A3B8] flex flex-col items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer"
          >
            <TrashCanSvg className="w-9 h-9" />
            <span className="text-[11px] text-[#64748B]">Clear</span>
          </button>
        </div>
      </div>

      <div className="lg:col-span-8">
        <div
          className="relative rounded-3xl border-4 border-white shadow-sm overflow-hidden aspect-[16/10]"
          style={{ backgroundColor: feelingSpec.cardBg }}
        >
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-25">
            <CharacterSvg parts={parts} className="w-56 h-56" />
          </div>

          <canvas
            ref={canvasRef}
            width={680}
            height={420}
            data-testid="kid-draw-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="relative z-10 w-full h-full block touch-none cursor-crosshair"
          />
        </div>
      </div>
    </div>
  );
}
