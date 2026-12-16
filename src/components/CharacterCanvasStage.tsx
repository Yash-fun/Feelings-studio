import { useEffect, useRef, type MutableRefObject } from 'react';
import type { CharacterParts, KidFeelingId, KidStoryId } from '../types/pictureStudio';
import {
  computeFeelingAnimationFrame,
  getKidFeelingSpec,
  getPartOption,
} from '../lib/pictureStudioLogic';

import type { PuppetMoveId } from '../types/filmRoom';
import { computePuppetTransform } from '../lib/filmLogic';

interface CharacterCanvasStageProps {
  feeling: KidFeelingId;
  parts: CharacterParts;
  story: KidStoryId;
  drawingDataUrl: string | null;
  playing: boolean;
  danceMode?: boolean;
  puppetMove?: PuppetMoveId | null;
  audioEnergyRef?: MutableRefObject<number>;
  className?: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function CharacterCanvasStage({
  feeling,
  parts,
  story,
  drawingDataUrl,
  playing,
  danceMode = false,
  puppetMove = null,
  audioEnergyRef,
  className = 'w-full h-full block',
}: CharacterCanvasStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingImgRef = useRef<HTMLImageElement | null>(null);
  const elapsedRef = useRef<number>(0);

  useEffect(() => {
    if (!drawingDataUrl) {
      drawingImgRef.current = null;
      return;
    }
    const img = new Image();
    img.onload = () => {
      drawingImgRef.current = img;
    };
    img.src = drawingDataUrl;
  }, [drawingDataUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const feelingSpec = getKidFeelingSpec(feeling);
    const bodyColor = getPartOption('body', parts.body).color;
    let rafId = 0;
    let lastTime = performance.now();

    const drawScene = (t: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const rawEnergy = playing && audioEnergyRef ? Math.max(0, Math.min(1, audioEnergyRef.current)) : 0;
      const baseAnim = playing
        ? computeFeelingAnimationFrame(feeling, t)
        : { offsetX: 0, offsetY: 0, rotationDeg: 0, scaleX: 1, scaleY: 1, saturation: 1 };
      const puppetAnim = puppetMove
        ? computePuppetTransform(puppetMove, t)
        : null;
      const anim = puppetAnim
        ? {
            offsetX: puppetAnim.offsetX,
            offsetY: puppetAnim.offsetY,
            rotationDeg: puppetAnim.rotationDeg,
            scaleX: puppetAnim.scaleX,
            scaleY: puppetAnim.scaleY,
            saturation: 1,
          }
        : baseAnim;

      // Voice-reactive scale & bounce boost for Dance Party or Puppet Show
      const voiceBoost = danceMode || puppetMove ? 1 + rawEnergy * 0.2 : 1;
      const voiceJumpY = danceMode ? -rawEnergy * 24 : 0;

      ctx.save();
      ctx.clearRect(0, 0, w, h);

      ctx.fillStyle = feelingSpec.calmBg;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle =
        feeling === 'sad'
          ? '#DBEAFE'
          : feeling === 'happy'
            ? '#FEF08A'
            : feeling === 'angry'
              ? '#FFE4E6'
              : '#EDE9FE';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.96, w * 0.62, h * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle glowing stage sound ring in Dance Party mode
      if (danceMode) {
        const ringR = 105 + rawEnergy * 68;
        ctx.save();
        ctx.strokeStyle = feelingSpec.borderHex;
        ctx.globalAlpha = playing ? 0.25 + rawEnergy * 0.45 : 0.14;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.54, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (drawingImgRef.current) {
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.drawImage(drawingImgRef.current, 0, 0, w, h);
        ctx.restore();
      }

      // Floating musical notes in Dance Party mode
      if (danceMode && playing) {
        const noteColors = ['#1D4ED8', '#E11D48', '#D97706', '#059669'];
        for (let i = 0; i < 4; i++) {
          const nx = w * (0.16 + i * 0.22) + Math.sin(t * 2 + i) * 14;
          const ny = h * 0.34 - ((t * 32 + i * 38) % 90) - rawEnergy * 18;
          ctx.save();
          ctx.translate(nx, ny);
          ctx.fillStyle = noteColors[i % noteColors.length];
          ctx.strokeStyle = noteColors[i % noteColors.length];
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(4, 0);
          ctx.lineTo(4, -22);
          ctx.lineTo(14, -25);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(0, 2, 7, 5, -0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      if (playing && feeling === 'happy') {
        const colors = ['#F59E0B', '#10B981', '#3B82F6', '#F43F5E'];
        for (let i = 0; i < 6; i++) {
          const px = w * (0.14 + i * 0.14);
          const py = h * 0.22 + Math.sin(t * 2.2 + i * 1.1) * 14;
          ctx.fillStyle = colors[i % colors.length];
          ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.arc(px, py, 7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (playing && feeling === 'sad') {
        ctx.fillStyle = '#60A5FA';
        ctx.globalAlpha = 0.45;
        for (let i = 0; i < 5; i++) {
          const rx = w * (0.18 + i * 0.16);
          const ry = ((t * 48 + i * 70) % (h * 0.72)) + 20;
          ctx.beginPath();
          ctx.ellipse(rx, ry, 4, 9, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (playing && feeling === 'angry') {
        ctx.fillStyle = '#FB7185';
        ctx.globalAlpha = 0.35;
        const puff = (t * 24) % 24;
        ctx.beginPath();
        ctx.arc(w * 0.34 - puff, h * 0.26 - puff * 0.5, 11, 0, Math.PI * 2);
        ctx.arc(w * 0.66 + puff, h * 0.26 - puff * 0.5, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      if (!danceMode && story === 'lost-toy') {
        const toyX = w * 0.74 + Math.sin(t * 1.4) * 26;
        const toyY = h * 0.74;
        ctx.save();
        ctx.translate(toyX, toyY);
        ctx.rotate(Math.sin(t * 1.4) * 0.25);
        ctx.fillStyle = '#EF4444';
        drawRoundedRect(ctx, -26, -15, 52, 30, 7);
        ctx.fill();
        drawRoundedRect(ctx, -18, -23, 13, 9, 3);
        ctx.fill();
        drawRoundedRect(ctx, 5, -23, 13, 9, 3);
        ctx.fill();
        ctx.restore();
      } else if (!danceMode && story === 'gets-hug') {
        for (let i = 0; i < 3; i++) {
          const hx = w * (0.28 + i * 0.22);
          const hy = h * 0.32 - ((t * 22 + i * 30) % 42);
          ctx.save();
          ctx.translate(hx, hy);
          ctx.fillStyle = '#F43F5E';
          ctx.globalAlpha = 0.75;
          ctx.beginPath();
          ctx.moveTo(0, 6);
          ctx.bezierCurveTo(-12, -4, -12, -16, 0, -8);
          ctx.bezierCurveTo(12, -16, 12, -4, 0, 6);
          ctx.fill();
          ctx.restore();
        }
      } else if (!danceMode && story === 'loud-noise') {
        ctx.save();
        ctx.translate(w * 0.78, h * 0.66);
        ctx.fillStyle = '#7C3AED';
        drawRoundedRect(ctx, -28, -16, 56, 40, 10);
        ctx.fill();
        ctx.fillStyle = '#DDD6FE';
        ctx.beginPath();
        ctx.ellipse(0, -16, 28, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        if (playing) {
          const ringR = 16 + ((t * 36) % 34);
          ctx.strokeStyle = '#8B5CF6';
          ctx.globalAlpha = Math.max(0.08, 0.55 - ringR / 90);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, -20, ringR, Math.PI * 1.1, Math.PI * 1.9);
          ctx.stroke();
        }
        ctx.restore();
      }

      const cx = w * 0.5 + anim.offsetX;
      const groundY = h * 0.78;
      ctx.fillStyle = 'rgba(17, 19, 24, 0.14)';
      ctx.beginPath();
      ctx.ellipse(cx, groundY + 12, 64 * anim.scaleX * voiceBoost, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, h * 0.54 + anim.offsetY + voiceJumpY);
      ctx.rotate((anim.rotationDeg * Math.PI) / 180);
      ctx.scale(anim.scaleX * voiceBoost, anim.scaleY * voiceBoost);

      if (anim.saturation < 0.9) {
        ctx.filter = `saturate(${Math.round(anim.saturation * 100)}%)`;
      }

      ctx.strokeStyle = bodyColor;
      ctx.lineWidth = 20;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const armWave =
        playing && (feeling === 'happy' || danceMode || puppetMove === 'wave' || puppetMove === 'dance')
          ? Math.sin(t * (puppetMove === 'wave' ? 9 : 6)) * (16 + rawEnergy * 12)
          : 0;

      if (parts.arms === 'arms-wave') {
        ctx.beginPath();
        ctx.moveTo(-62, 6);
        ctx.quadraticCurveTo(-96, -12, -96, -46 + armWave);
        ctx.moveTo(62, 6);
        ctx.quadraticCurveTo(96, -12, 96, -46 - armWave);
        ctx.stroke();
      } else if (parts.arms === 'arms-hug') {
        ctx.beginPath();
        ctx.moveTo(-62, 10);
        ctx.quadraticCurveTo(-98, 12, -88, -16);
        ctx.moveTo(62, 10);
        ctx.quadraticCurveTo(98, 12, 88, -16);
        ctx.stroke();
      } else if (parts.arms === 'arms-hips') {
        ctx.beginPath();
        ctx.moveTo(-62, 4);
        ctx.lineTo(-96, 22);
        ctx.lineTo(-62, 40);
        ctx.moveTo(62, 4);
        ctx.lineTo(96, 22);
        ctx.lineTo(62, 40);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(-62, 6);
        ctx.quadraticCurveTo(-82, 34, -76, 56);
        ctx.moveTo(62, 6);
        ctx.quadraticCurveTo(82, 34, 76, 56);
        ctx.stroke();
      }

      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.ellipse(-28, 76, 21, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(28, 76, 21, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      if (parts.body === 'body-coral') {
        ctx.beginPath();
        ctx.arc(-44, -64, 21, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(44, -64, 21, 0, Math.PI * 2);
        ctx.fill();
      }

      if (parts.body === 'body-mint') {
        ctx.beginPath();
        ctx.ellipse(0, 6, 72, 72, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (parts.body === 'body-sky') {
        drawRoundedRect(ctx, -64, -72, 128, 148, 58);
        ctx.fill();
      } else {
        drawRoundedRect(ctx, -66, -70, 132, 146, 54);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 34, 34, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#18181B';
      ctx.fillStyle = '#18181B';
      if (parts.eyes === 'eyes-happy') {
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(-38, -14);
        ctx.quadraticCurveTo(-25, -30, -12, -14);
        ctx.moveTo(12, -14);
        ctx.quadraticCurveTo(25, -30, 38, -14);
        ctx.stroke();
      } else if (parts.eyes === 'eyes-sleepy') {
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-38, -16);
        ctx.quadraticCurveTo(-25, -6, -12, -16);
        ctx.moveTo(12, -16);
        ctx.quadraticCurveTo(25, -6, 38, -16);
        ctx.stroke();
      } else if (parts.eyes === 'eyes-wide') {
        ctx.lineWidth = 4;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-25, -16, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(25, -16, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#18181B';
        ctx.beginPath();
        ctx.arc(-25, -16, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(25, -16, 6.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(-25, -16, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(25, -16, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-28, -20, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(22, -20, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      if (parts.mouth === 'mouth-smile') {
        ctx.beginPath();
        ctx.moveTo(-24, 12);
        ctx.quadraticCurveTo(0, 38, 24, 12);
        ctx.stroke();
      } else if (parts.mouth === 'mouth-frown') {
        ctx.beginPath();
        ctx.moveTo(-22, 28);
        ctx.quadraticCurveTo(0, 8, 22, 28);
        ctx.stroke();
      } else if (parts.mouth === 'mouth-grump') {
        ctx.beginPath();
        ctx.moveTo(-24, 22);
        ctx.lineTo(-12, 14);
        ctx.lineTo(0, 22);
        ctx.lineTo(12, 14);
        ctx.lineTo(24, 22);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(0, 22, 11, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (parts.hat === 'hat-crown') {
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#B45309';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-38, -64);
        ctx.lineTo(-30, -100);
        ctx.lineTo(-10, -80);
        ctx.lineTo(0, -108);
        ctx.lineTo(10, -80);
        ctx.lineTo(30, -100);
        ctx.lineTo(38, -64);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (parts.hat === 'hat-cap') {
        ctx.fillStyle = '#2563EB';
        ctx.beginPath();
        ctx.arc(0, -64, 42, Math.PI, 0);
        ctx.fill();
        drawRoundedRect(ctx, -44, -68, 108, 12, 6);
        ctx.fillStyle = '#1D4ED8';
        ctx.fill();
      } else if (parts.hat === 'hat-leaf') {
        ctx.strokeStyle = '#15803D';
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(0, -66);
        ctx.quadraticCurveTo(0, -88, 10, -100);
        ctx.stroke();
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.ellipse(-14, -92, 18, 10, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#16A34A';
        ctx.beginPath();
        ctx.ellipse(16, -86, 16, 9, -0.35, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (playing) {
        elapsedRef.current += dt;
      }
      drawScene(elapsedRef.current);
      if (playing) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    drawScene(elapsedRef.current);
    if (playing) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [feeling, parts, story, playing, drawingDataUrl, danceMode, puppetMove]);

  return (
    <canvas
      ref={canvasRef}
      width={680}
      height={420}
      data-testid="character-animation-canvas"
      className={className}
    />
  );
}
