import type { BackdropOption, FeelingId, StageActor } from '../types/studio';
import { getBackdropMeta } from './studioLogic';

export function createDefaultStageActors(feeling: FeelingId): StageActor[] {
  const characterColors: Record<FeelingId, string> = {
    happy: '#F59E0B',
    sad: '#3B82F6',
    angry: '#E11D48',
    scared: '#8B5CF6',
  };

  return [
    {
      id: 'hero-clay',
      kind: 'clay-character',
      label: 'Clay Friend',
      x: 0.36,
      y: 0.64,
      rotation: 0,
      scale: 1,
      color: characterColors[feeling],
    },
    {
      id: 'brick-red',
      kind: 'duplo-red',
      label: 'Red Duplo',
      x: 0.66,
      y: 0.72,
      rotation: 0,
      scale: 1,
      color: '#DC2626',
    },
    {
      id: 'brick-blue',
      kind: 'duplo-blue',
      label: 'Blue Duplo',
      x: 0.76,
      y: 0.6,
      rotation: 0,
      scale: 1,
      color: '#2563EB',
    },
    {
      id: 'brick-yellow',
      kind: 'duplo-yellow',
      label: 'Yellow Duplo',
      x: 0.2,
      y: 0.74,
      rotation: -4,
      scale: 0.95,
      color: '#EAB308',
    },
    {
      id: 'clay-star',
      kind: 'clay-prop',
      label: 'Clay Toy',
      x: 0.54,
      y: 0.76,
      rotation: 0,
      scale: 0.9,
      color: '#10B981',
    },
  ];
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

function drawDuploBrick(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string,
  rotationDeg: number,
  scale: number,
  selected: boolean
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.scale(scale, scale);

  // Soft tabletop lamp shadow
  ctx.fillStyle = 'rgba(17, 19, 24, 0.16)';
  ctx.beginPath();
  ctx.ellipse(6, 26, 46, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Brick body
  drawRoundedRect(ctx, -44, -18, 88, 42, 6);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(17, 19, 24, 0.18)';
  ctx.stroke();

  // Highlight ridge on top edge
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  drawRoundedRect(ctx, -40, -15, 80, 10, 3);
  ctx.fill();

  // Three Duplo studs
  for (const sx of [-26, 0, 26]) {
    drawRoundedRect(ctx, sx - 9, -28, 18, 12, 4);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(17, 19, 24, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(sx - 6, -26, 12, 3);
  }

  if (selected) {
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#111318';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -52, -34, 104, 66, 10);
    ctx.stroke();
  }

  ctx.restore();
}

function drawClayCharacter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string,
  feeling: FeelingId,
  rotationDeg: number,
  scale: number,
  selected: boolean
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.scale(scale, scale);

  // Tabletop cast shadow
  ctx.fillStyle = 'rgba(17, 19, 24, 0.18)';
  ctx.beginPath();
  ctx.ellipse(8, 54, 46, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Chunky clay feet
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(-18, 46, 15, 11, -0.1, 0, Math.PI * 2);
  ctx.ellipse(18, 46, 15, 11, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Chunky clay arms
  const armAngle = feeling === 'happy' ? -0.6 : feeling === 'angry' ? -0.3 : 0.35;
  ctx.save();
  ctx.translate(-38, 2);
  ctx.rotate(armAngle);
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 22, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(38, 2);
  ctx.rotate(-armAngle);
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 22, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Main tactile clay body (slightly organic dome)
  ctx.beginPath();
  ctx.moveTo(-38, 24);
  ctx.bezierCurveTo(-44, -26, -28, -54, 0, -54);
  ctx.bezierCurveTo(28, -54, 44, -26, 38, 24);
  ctx.bezierCurveTo(34, 46, -34, 46, -38, 24);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(17, 19, 24, 0.14)';
  ctx.stroke();

  // Little clay ears
  ctx.beginPath();
  ctx.arc(-22, -46, 11, 0, Math.PI * 2);
  ctx.arc(22, -46, 11, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();

  // Soft clay highlight (matte hand-rolled texture)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.beginPath();
  ctx.ellipse(-14, -28, 12, 7, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Eyes (little black clay beads)
  ctx.fillStyle = '#18181B';
  ctx.beginPath();
  ctx.arc(-13, -14, 5.5, 0, Math.PI * 2);
  ctx.arc(13, -14, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Eye glints
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-14.5, -16, 1.8, 0, Math.PI * 2);
  ctx.arc(11.5, -16, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Expression by feeling
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';

  if (feeling === 'happy') {
    ctx.beginPath();
    ctx.arc(0, -4, 14, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    // Rosy clay cheeks
    ctx.fillStyle = 'rgba(244, 63, 94, 0.32)';
    ctx.beginPath();
    ctx.arc(-22, -4, 5.5, 0, Math.PI * 2);
    ctx.arc(22, -4, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (feeling === 'sad') {
    ctx.beginPath();
    ctx.arc(0, 12, 11, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
    // Slanted eyebrows
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-21, -24);
    ctx.lineTo(-9, -27);
    ctx.moveTo(21, -24);
    ctx.lineTo(9, -27);
    ctx.stroke();
  } else if (feeling === 'angry') {
    ctx.beginPath();
    ctx.moveTo(-12, 6);
    ctx.lineTo(0, 2);
    ctx.lineTo(12, 6);
    ctx.stroke();
    // Furrowed brows
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-22, -25);
    ctx.lineTo(-7, -20);
    ctx.moveTo(22, -25);
    ctx.lineTo(7, -20);
    ctx.stroke();
  } else {
    // Scared: surprised O mouth & raised brows
    ctx.beginPath();
    ctx.ellipse(0, 6, 7, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-13, -24, 6, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(13, -24, 6, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }

  if (selected) {
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#111318';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -56, -64, 112, 128, 14);
    ctx.stroke();
  }

  ctx.restore();
}

function drawClayProp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string,
  rotationDeg: number,
  scale: number,
  selected: boolean
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(17, 19, 24, 0.16)';
  ctx.beginPath();
  ctx.ellipse(4, 24, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft clay ball / miniature clay turtle shell prop
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 2, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(17, 19, 24, 0.14)';
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.beginPath();
  ctx.ellipse(-7, -7, 7, 4, -0.6, 0, Math.PI * 2);
  ctx.fill();

  if (selected) {
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#111318';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -30, -28, 60, 60, 10);
    ctx.stroke();
  }

  ctx.restore();
}

export function renderTabletopStage(
  canvas: HTMLCanvasElement,
  backdropId: string,
  feeling: FeelingId,
  actors: StageActor[],
  selectedActorId: string | null = null,
  showStageGuides = false
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const width = canvas.width;
  const height = canvas.height;
  const backdrop: BackdropOption = getBackdropMeta(backdropId);

  // Wall chart paper sweep
  const wallGrad = ctx.createLinearGradient(0, 0, 0, height * 0.66);
  wallGrad.addColorStop(0, backdrop.paperHex);
  wallGrad.addColorStop(1, backdrop.accentHex);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, height * 0.66);

  // Tabletop paper crease & floor
  const floorGrad = ctx.createLinearGradient(0, height * 0.62, 0, height);
  floorGrad.addColorStop(0, backdrop.floorHex);
  floorGrad.addColorStop(1, backdrop.paperHex);
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, height * 0.62, width, height * 0.38);

  // Subtle paper horizon fold shadow
  ctx.fillStyle = 'rgba(17, 19, 24, 0.08)';
  ctx.fillRect(0, height * 0.615, width, 6);

  // Warm overhead lamp pool
  const lampGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.22,
    20,
    width * 0.5,
    height * 0.55,
    width * 0.62
  );
  lampGrad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  lampGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = lampGrad;
  ctx.fillRect(0, 0, width, height);

  // Optional subtle registration marks on table corners (like masking tape)
  if (showStageGuides) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, width - 40, height - 40);
  }

  // Sort actors by Y so foreground overlaps background naturally
  const sorted = [...actors].sort((a, b) => a.y - b.y);
  for (const actor of sorted) {
    const px = actor.x * width;
    const py = actor.y * height;
    const isSelected = actor.id === selectedActorId;

    if (actor.kind === 'clay-character') {
      drawClayCharacter(ctx, px, py, actor.color, feeling, actor.rotation, actor.scale, isSelected);
    } else if (actor.kind === 'clay-prop') {
      drawClayProp(ctx, px, py, actor.color, actor.rotation, actor.scale, isSelected);
    } else {
      drawDuploBrick(ctx, px, py, actor.color, actor.rotation, actor.scale, isSelected);
    }
  }
}

/**
 * Synthesizes an animated multi-frame stop-motion sequence for pre-seeded
 * Season 1 episodes so every episode in the Gallery Wall plays smoothly at 7 fps.
 */
export function generateSeedEpisodeFrames(
  backdropId: string,
  feeling: FeelingId,
  variant: 'jump' | 'hug' | 'hide' | 'rebuild',
  frameCount = 12
): string[] {
  if (typeof document === 'undefined') return [];
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;

  const frames: string[] = [];
  const baseActors = createDefaultStageActors(feeling);

  for (let i = 0; i < frameCount; i++) {
    const t = frameCount > 1 ? i / (frameCount - 1) : 0;
    const actors = baseActors.map((a) => ({ ...a }));
    const hero = actors[0];
    const redBrick = actors[1];
    const clayToy = actors[4];

    if (variant === 'jump') {
      hero.x = 0.24 + t * 0.44;
      hero.y = 0.66 - Math.sin(t * Math.PI * 2) * 0.14;
      hero.rotation = Math.sin(t * Math.PI * 4) * 10;
    } else if (variant === 'hug') {
      hero.x = 0.26 + t * 0.22;
      hero.y = 0.66 - Math.abs(Math.sin(t * Math.PI * 3)) * 0.04;
      clayToy.x = 0.68 - t * 0.14;
      clayToy.y = 0.72 - Math.abs(Math.sin(t * Math.PI * 3)) * 0.03;
    } else if (variant === 'hide') {
      hero.x = 0.34 + t * 0.24;
      hero.y = 0.64 + Math.sin(t * Math.PI) * 0.06;
      hero.scale = 1 - Math.sin(t * Math.PI) * 0.18;
      redBrick.rotation = t > 0.35 && t < 0.7 ? -16 : 0;
    } else {
      // rebuild tower
      hero.x = 0.28 + t * 0.18;
      hero.rotation = t < 0.4 ? -12 * Math.sin(t * Math.PI * 2) : 0;
      redBrick.y = t < 0.45 ? 0.74 : 0.72 - (t - 0.45) * 0.12;
      actors[2].y = t < 0.5 ? 0.76 : 0.58 - (t - 0.5) * 0.12;
      actors[2].x = t < 0.5 ? 0.76 : 0.66;
    }

    renderTabletopStage(canvas, backdropId, feeling, actors, null, false);
    frames.push(canvas.toDataURL('image/jpeg', 0.82));
  }

  return frames;
}
