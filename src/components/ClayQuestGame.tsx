import { useCallback, useEffect, useRef, useState } from 'react';
import { useAdultAuth } from './AdultAuthContext';
import {
  listGameScoresApi,
  recordGameScoreApi,
  type SavedGameScore,
} from '../lib/adultApiClient';
import {
  createInitialGameWorld,
  createRunSnapshot,
  formatGameTime,
  stepGameWorld,
  type GameSnapshot,
  type GameStatus,
  type GameWorld,
  type InputFrame,
} from '../lib/clayQuestGameLogic';

interface ClayQuestGameProps {
  onExitGame: () => void;
}

class GameSfxSynth {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq: number, duration: number, type: OscillatorType = 'sine', gainPeak = 0.14) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    const jitter = 0.94 + Math.random() * 0.12;
    osc.frequency.setValueAtTime(freq * jitter, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  jump() {
    this.playTone(420, 0.14, 'triangle', 0.12);
  }
  dash() {
    this.playTone(580, 0.11, 'sine', 0.11);
  }
  star() {
    this.playTone(680, 0.12, 'sine', 0.14);
    setTimeout(() => this.playTone(880, 0.14, 'sine', 0.12), 55);
  }
  bonk() {
    this.playTone(260, 0.16, 'square', 0.12);
  }
  hurt() {
    this.playTone(150, 0.24, 'sawtooth', 0.15);
  }
  victory() {
    [523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.22, 'triangle', 0.14), idx * 90);
    });
  }
}

const sfx = new GameSfxSynth();

let cachedSkyGrad: CanvasGradient | null = null;
let cachedSkyHeight = 0;

const DUPLO_COLORS = ['#EF4444', '#3B82F6', '#FACC15', '#FB923C'] as const;

function drawWorldToCanvas(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  status: GameStatus,
  ambientTime: number
) {
  const { width, height, groundY } = world;
  const scrollTime = status === 'playing' ? world.elapsedSeconds : ambientTime;
  ctx.save();

  // Camera shake from decaying trauma^2
  if (world.shakeTrauma > 0) {
    const mag = world.shakeTrauma * world.shakeTrauma * 14;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  // 1. Warm sunlit sky gradient (cached across frames)
  if (!cachedSkyGrad || cachedSkyHeight !== height) {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#BFDBFE');
    sky.addColorStop(0.58, '#EFF6FF');
    sky.addColorStop(1, '#FEF3C7');
    cachedSkyGrad = sky;
    cachedSkyHeight = height;
  }
  ctx.fillStyle = cachedSkyGrad;
  ctx.fillRect(0, 0, width, height);

  // Sun with soft outer glow halo
  const sunX = width * 0.83;
  const sunY = 88;
  ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 64 + Math.sin(scrollTime * 2) * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FEF9C3';
  ctx.beginPath();
  ctx.arc(sunX - 10, sunY - 12, 14, 0, Math.PI * 2);
  ctx.fill();

  // Parallax puffy clay clouds
  const cloudScroll = scrollTime * 18;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 290 - cloudScroll) % (width + 180) + width + 180) % (width + 180) - 90;
    const cy = 74 + (i % 2) * 38;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 54, 22, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 26, cy - 11, 34, 21, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 24, cy - 6, 26, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far pastel mint hills
  const farHillScroll = scrollTime * 26;
  ctx.fillStyle = '#D1FAE5';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  for (let x = 0; x <= width + 60; x += 60) {
    const wave =
      Math.sin((x + farHillScroll) * 0.0065) * 38 + Math.cos((x + farHillScroll) * 0.011) * 18;
    ctx.lineTo(x, groundY - 94 + wave);
  }
  ctx.lineTo(width, groundY);
  ctx.closePath();
  ctx.fill();

  // Mid emerald clay hills
  const hillScroll = scrollTime * 52;
  ctx.fillStyle = '#86EFAC';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  for (let x = 0; x <= width + 60; x += 60) {
    const wave =
      Math.sin((x + hillScroll) * 0.009) * 28 + Math.cos((x + hillScroll) * 0.015) * 14;
    ctx.lineTo(x, groundY - 48 + wave);
  }
  ctx.lineTo(width, groundY);
  ctx.closePath();
  ctx.fill();

  // Scrolling Duplo garden blocks & meadow flowers along horizon edge
  const propScroll = scrollTime * 115;
  for (let i = 0; i < 6; i++) {
    const bx = ((i * 210 - propScroll) % (width + 160) + width + 160) % (width + 160) - 80;
    if (i % 2 === 0) {
      const col = DUPLO_COLORS[(i / 2) % DUPLO_COLORS.length];
      ctx.fillStyle = col;
      ctx.strokeStyle = 'rgba(17, 19, 24, 0.18)';
      ctx.lineWidth = 2;
      ctx.fillRect(bx, groundY - 22, 42, 22);
      ctx.strokeRect(bx, groundY - 22, 42, 22);
      ctx.fillRect(bx + 7, groundY - 28, 10, 6);
      ctx.fillRect(bx + 25, groundY - 28, 10, 6);
    } else {
      ctx.fillStyle = '#16A34A';
      ctx.fillRect(bx + 8, groundY - 16, 4, 16);
      ctx.fillStyle = i === 1 ? '#F472B6' : '#FBBF24';
      ctx.beginPath();
      ctx.arc(bx + 10, groundY - 19, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(bx + 10, groundY - 19, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Foreground garden floor
  ctx.fillStyle = '#22C55E';
  ctx.fillRect(0, groundY, width, 16);
  ctx.fillStyle = '#15803D';
  ctx.fillRect(0, groundY + 16, width, height - groundY - 16);

  // Pickups (Feeling Stars & Clay Hearts) with kid-visible glow halo
  for (const s of world.stars) {
    const bobY = s.y + Math.sin(s.bobPhase) * 8;
    ctx.save();
    ctx.translate(s.x, bobY);
    if (s.kind === 'heart') {
      ctx.fillStyle = 'rgba(251, 113, 133, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 1, s.radius + 9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FB7185';
      ctx.strokeStyle = '#9F1239';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-6, -3, 8.5, 0, Math.PI * 2);
      ctx.arc(6, -3, 8.5, 0, Math.PI * 2);
      ctx.moveTo(-14, 0);
      ctx.lineTo(0, 15);
      ctx.lineTo(14, 0);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFE4E6';
      ctx.beginPath();
      ctx.arc(-7, -5, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const pulse = 1 + Math.sin(s.bobPhase * 1.4) * 0.1;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
      ctx.beginPath();
      ctx.arc(0, 0, (s.radius + 9) * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? s.radius + 1.5 : (s.radius + 1.5) * 0.48;
        const a = (Math.PI * i) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner star glint + cheerful star eyes
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.arc(-4, -4, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 3 Distinct Clay Enemy Archetypes
  for (const e of world.enemies) {
    // Ground contact shadow under ground/low enemies
    const distAboveGround = Math.max(0, groundY - e.y);
    ctx.globalAlpha = Math.max(0.08, 0.22 - distAboveGround * 0.0008);
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.ellipse(e.x, groundY + 3, Math.max(12, e.radius * 0.9), 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.koTimer > 0) {
      ctx.globalAlpha = Math.max(0.2, e.koTimer / 0.35);
      ctx.rotate((0.35 - e.koTimer) * 14);
    }

    if (e.policy === 'rolling-golem') {
      ctx.rotate(-e.x * 0.04);
      ctx.fillStyle = '#B45309';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Clay sheen
      ctx.fillStyle = 'rgba(254, 243, 199, 0.25)';
      ctx.beginPath();
      ctx.ellipse(-6, -10, 9, 5, -0.35, 0, Math.PI * 2);
      ctx.fill();
      // Eyes & cheeky frown
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(-7, -4, 4.5, 0, Math.PI * 2);
      ctx.arc(7, -4, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111318';
      ctx.beginPath();
      ctx.arc(-7, -4, 2.2, 0, Math.PI * 2);
      ctx.arc(7, -4, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.policy === 'bouncing-cloud') {
      ctx.fillStyle = '#64748B';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-10, 4, 15, 0, Math.PI * 2);
      ctx.arc(10, 4, 15, 0, Math.PI * 2);
      ctx.arc(0, -8, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Puff eyes + spark bolt
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-5, -4, 3.5, 0, Math.PI * 2);
      ctx.arc(5, -4, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-2, 8);
      ctx.lineTo(6, 8);
      ctx.lineTo(-4, 23);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Swooping Crow with clear windup telegraph ring
      if (e.telegraphTimer > 0) {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.88)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 11 + Math.sin(e.telegraphTimer * 24) * 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = e.telegraphTimer > 0 ? '#DC2626' : '#5B21B6';
      ctx.strokeStyle = '#1E1B4B';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, e.radius + 4, e.radius - 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Wing flap
      const wingY = Math.sin(e.phase * 2.5) * 12;
      ctx.beginPath();
      ctx.moveTo(-6, -4);
      ctx.lineTo(14, -14 + wingY);
      ctx.lineTo(12, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Bright yellow beak + eye so kids spot direction easily
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-e.radius - 2, -2);
      ctx.lineTo(-e.radius - 13, 2);
      ctx.lineTo(-e.radius - 2, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-9, -4, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111318';
      ctx.beginPath();
      ctx.arc(-10, -4, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Clay Hero Companion shadow + dash trail + 3D clay shine
  const p = world.player;
  const heroDistOffGround = Math.max(0, groundY - p.radius - p.y);
  const heroShadowWidth = Math.max(12, p.radius - heroDistOffGround * 0.08);
  ctx.fillStyle = 'rgba(17, 24, 39, 0.2)';
  ctx.beginPath();
  ctx.ellipse(p.x, groundY + 4, heroShadowWidth, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  if (p.dashActiveTimer > 0) {
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.72)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const ly = p.y - 12 + i * 12;
      ctx.beginPath();
      ctx.moveTo(p.x - p.facing * 24, ly);
      ctx.lineTo(p.x - p.facing * (54 + i * 8), ly);
      ctx.stroke();
    }
  }

  const idleBob =
    status === 'title' ? Math.sin(ambientTime * 3.2) * 5 : Math.sin(p.gaitDist * 0.08) * 3;
  ctx.save();
  ctx.translate(p.x, p.y + idleBob);
  ctx.scale(p.scaleX * p.facing, p.scaleY);

  if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 14) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  // Little clay boots synced to movement gait
  const footSwing = p.grounded ? Math.sin(p.gaitDist * 0.14) * 5 : 4;
  ctx.fillStyle = '#EA580C';
  ctx.strokeStyle = '#9A3412';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(-9 - footSwing, p.radius + 1, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(9 + footSwing, p.radius + 1, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Clay Body + highlight sheen
  ctx.fillStyle = world.hitFlashTimer > 0 ? '#FFFFFF' : '#FB923C';
  ctx.strokeStyle = '#9A3412';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, p.radius, p.radius + 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (world.hitFlashTimer <= 0) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.beginPath();
    ctx.ellipse(-7, -14, 11, 5.5, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Rosy clay cheeks
    ctx.fillStyle = 'rgba(244, 63, 94, 0.38)';
    ctx.beginPath();
    ctx.arc(-13, 3, 5, 0, Math.PI * 2);
    ctx.arc(14, 3, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Big bright eyes & wide smile
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(7, -7, 7.5, 0, Math.PI * 2);
  ctx.arc(-5, -7, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111318';
  ctx.beginPath();
  ctx.arc(9, -7, 3.2, 0, Math.PI * 2);
  ctx.arc(-3, -7, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(10, -8.5, 1.2, 0, Math.PI * 2);
  ctx.arc(-2, -8.5, 1.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#7C2D12';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(2, 4, 9.5, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.restore();

  // Pooled particles
  for (let i = 0; i < world.particles.length; i++) {
    const pt = world.particles[i];
    if (!pt.active) continue;
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pooled floating score & wave cues
  ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < world.floatingCues.length; i++) {
    const cue = world.floatingCues[i];
    if (!cue.active) continue;
    ctx.globalAlpha = Math.min(1, (cue.life / cue.maxLife) * 1.4);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.strokeText(cue.text, cue.x, cue.y);
    ctx.fillStyle = cue.color;
    ctx.fillText(cue.text, cue.x, cue.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function ClayQuestGame({ onExitGame }: ClayQuestGameProps) {
  const { user, sessionToken } = useAdultAuth();
  const [status, setStatus] = useState<GameStatus>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'playing' : 'title';
  });
  const [muted, setMuted] = useState(false);
  const [snapshot, setSnapshot] = useState<GameSnapshot | null>(null);
  const [highScores, setHighScores] = useState<SavedGameScore[]>([]);
  const [bestLocal, setBestLocal] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('fs_clay_dash_best') || '0') || 0;
    } catch {
      return 0;
    }
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<GameWorld>(createInitialGameWorld(bestLocal));
  const statusRef = useRef<GameStatus>(status);
  const sessionTokenRef = useRef<string | null>(sessionToken);
  const playerNameRef = useRef<string>(user?.displayName || 'Clay Explorer');

  // Direct DOM refs for 60Hz HUD updates without triggering React re-renders
  const scoreElRef = useRef<HTMLSpanElement | null>(null);
  const starsElRef = useRef<HTMLSpanElement | null>(null);
  const waveElRef = useRef<HTMLSpanElement | null>(null);
  const timeElRef = useRef<HTMLSpanElement | null>(null);
  const hpRefs = useRef<Array<SVGSVGElement | null>>([]);
  const damageOverlayRef = useRef<HTMLDivElement | null>(null);

  const keysHeldRef = useRef<Set<string>>(new Set());
  const justPressedRef = useRef<{ jump: boolean; dash: boolean }>({ jump: false, dash: false });
  const jumpJustReleasedRef = useRef(false);

  statusRef.current = status;
  sessionTokenRef.current = sessionToken;
  playerNameRef.current = user?.displayName || 'Clay Explorer';

  // Sync body dataset.state for Game Shell state verification
  useEffect(() => {
    document.body.dataset.state = status;
    return () => {
      delete document.body.dataset.state;
    };
  }, [status]);

  const loadLeaderboard = useCallback(async () => {
    if (!sessionTokenRef.current) return;
    try {
      const scores = await listGameScoresApi(sessionTokenRef.current);
      setHighScores(scores);
      const top = scores[0]?.score ?? 0;
      if (top > bestLocal) {
        setBestLocal(top);
        worldRef.current.bestScore = top;
      }
    } catch {
      // Non-fatal
    }
  }, [bestLocal]);

  useEffect(() => {
    if (sessionToken && user) {
      void loadLeaderboard();
    }
  }, [sessionToken, user, loadLeaderboard]);

  const lastHudRef = useRef<{
    score: number;
    stars: number;
    wave: number;
    hp: number;
    timeText: string;
  }>({
    score: -1,
    stars: -1,
    wave: -1,
    hp: -1,
    timeText: '',
  });

  const syncDomHud = useCallback((w: GameWorld) => {
    const score = Math.round(w.score);
    if (lastHudRef.current.score !== score) {
      lastHudRef.current.score = score;
      if (scoreElRef.current) scoreElRef.current.textContent = String(score);
    }
    if (lastHudRef.current.stars !== w.starsCollected) {
      lastHudRef.current.stars = w.starsCollected;
      if (starsElRef.current)
        starsElRef.current.textContent = `${w.starsCollected}/${w.targetStarsForVictory}`;
    }
    if (lastHudRef.current.wave !== w.wave) {
      lastHudRef.current.wave = w.wave;
      if (waveElRef.current) waveElRef.current.textContent = String(w.wave);
    }
    const timeText = formatGameTime(w.elapsedSeconds);
    if (lastHudRef.current.timeText !== timeText) {
      lastHudRef.current.timeText = timeText;
      if (timeElRef.current) timeElRef.current.textContent = timeText;
    }

    if (lastHudRef.current.hp !== w.hp) {
      lastHudRef.current.hp = w.hp;
      for (let i = 0; i < 3; i++) {
        const svg = hpRefs.current[i];
        if (!svg) continue;
        svg.dataset.filled = i < w.hp ? 'true' : 'false';
        svg.style.opacity = i < w.hp ? '1' : '0.3';
      }
      if (damageOverlayRef.current) {
        damageOverlayRef.current.style.opacity = w.hp === 1 ? '0.55' : '0';
      }
    }
  }, []);

  const startFreshRun = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    keysHeldRef.current.clear();
    justPressedRef.current = { jump: false, dash: false };
    jumpJustReleasedRef.current = false;

    const fresh = createInitialGameWorld(Math.max(bestLocal, worldRef.current.bestScore));
    worldRef.current = fresh;
    lastHudRef.current = { score: -1, stars: -1, wave: -1, hp: -1, timeText: '' };
    setSnapshot(null);
    setStatus('playing');
    syncDomHud(fresh);
  }, [bestLocal, syncDomHud]);

  const togglePause = useCallback(() => {
    setStatus((prev) => {
      if (prev === 'playing') return 'paused';
      if (prev === 'paused') return 'playing';
      return prev;
    });
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      sfx.muted = next;
      return next;
    });
  }, []);

  // Keyboard bindings (window-level) + focus-loss hygiene
  useEffect(() => {
    const clearHeld = () => {
      keysHeldRef.current.clear();
      justPressedRef.current = { jump: false, dash: false };
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const curStatus = statusRef.current;
      if (curStatus === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startFreshRun();
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        toggleMute();
        return;
      }

      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (curStatus === 'playing' || curStatus === 'paused') {
          e.preventDefault();
          togglePause();
        }
        return;
      }

      if (e.key === 'r' || e.key === 'R') {
        if (curStatus === 'playing' || curStatus === 'paused' || curStatus === 'gameover') {
          e.preventDefault();
          startFreshRun();
        }
        return;
      }

      if (curStatus !== 'playing') return;

      const lower = e.key.toLowerCase();
      if (!e.repeat) {
        if (lower === ' ' || lower === 'w' || e.key === 'ArrowUp') {
          e.preventDefault();
          justPressedRef.current.jump = true;
        }
        if (e.key === 'Shift' || lower === 'e') {
          justPressedRef.current.dash = true;
        }
      }
      keysHeldRef.current.add(lower);
      keysHeldRef.current.add(e.key);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const lower = e.key.toLowerCase();
      if (lower === ' ' || lower === 'w' || e.key === 'ArrowUp') {
        jumpJustReleasedRef.current = true;
      }
      keysHeldRef.current.delete(lower);
      keysHeldRef.current.delete(e.key);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeld);
    document.addEventListener('visibilitychange', clearHeld);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeld);
      document.removeEventListener('visibilitychange', clearHeld);
    };
  }, [startFreshRun, toggleMute, togglePause]);

  // Isolated 60Hz Canvas simulation loop (mounts once)
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let ambientTime = 0;
    let drewStaticPause = false;

    const tick = (now: number) => {
      const rawDt = (now - lastTs) / 1000;
      lastTs = now;
      const dt = Math.min(Math.max(0, rawDt), 0.05);

      const curStatus = statusRef.current;
      const w = worldRef.current;

      if (curStatus === 'title' || curStatus === 'playing') {
        ambientTime += dt;
        drewStaticPause = false;
      }

      if (curStatus === 'playing') {
        const held = keysHeldRef.current;
        const input: InputFrame = {
          left: held.has('a') || held.has('ArrowLeft'),
          right: held.has('d') || held.has('ArrowRight'),
          jumpHeld: held.has(' ') || held.has('w') || held.has('ArrowUp'),
          jumpJustPressed: justPressedRef.current.jump,
          jumpJustReleased: jumpJustReleasedRef.current,
          dashJustPressed: justPressedRef.current.dash,
        };
        justPressedRef.current.jump = false;
        justPressedRef.current.dash = false;
        jumpJustReleasedRef.current = false;

        const ev = stepGameWorld(w, dt, input);
        if (ev.jumped) sfx.jump();
        if (ev.dashed) sfx.dash();
        if (ev.starPicked || ev.heartPicked) sfx.star();
        if (ev.enemyBonked) sfx.bonk();
        if (ev.playerHurt) sfx.hurt();

        syncDomHud(w);

        if (ev.finished) {
          if (w.outcome === 'victory') sfx.victory();
          const snap = createRunSnapshot(w);
          setSnapshot(snap);
          setBestLocal(snap.bestScore);
          try {
            localStorage.setItem('fs_clay_dash_best', String(snap.bestScore));
          } catch {
            // Ignore storage restrictions
          }
          setStatus('gameover');
          if (sessionTokenRef.current) {
            void recordGameScoreApi(sessionTokenRef.current, {
              playerName: playerNameRef.current,
              score: snap.score,
              starsCollected: snap.starsCollected,
              waveReached: snap.wave,
              durationSeconds: snap.elapsedSeconds,
              outcome: snap.outcome,
            })
              .then(() => loadLeaderboard())
              .catch(() => {});
          }
        }
      }

      const shouldDraw = curStatus === 'title' || curStatus === 'playing' || !drewStaticPause;
      if (shouldDraw) {
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            drawWorldToCanvas(ctx, w, curStatus, ambientTime);
            if (curStatus === 'paused' || curStatus === 'gameover') {
              drewStaticPause = true;
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [loadLeaderboard, syncDomHud]);

  return (
    <div
      data-testid="clay-quest-game-shell"
      className="fixed inset-0 z-50 bg-[#DBEAFE] overflow-hidden select-none flex items-center justify-center"
    >
      {/* Full-viewport Playfield Canvas */}
      <canvas
        ref={canvasRef}
        width={960}
        height={560}
        data-testid="clay-quest-canvas"
        className="w-full h-full object-cover"
      />

      {/* Low-HP peripheral vignette (no backdrop-blur!) */}
      <div
        ref={damageOverlayRef}
        className="fixed inset-0 pointer-events-none transition-opacity duration-200"
        style={{
          opacity: 0,
          boxShadow: 'inset 0 0 90px rgba(220, 38, 38, 0.45)',
        }}
        aria-hidden="true"
      />

      {/* Title Screen Overlay */}
      {status === 'title' && (
        <div className="fixed inset-0 flex flex-col justify-between p-5 sm:p-10">
          <div className="max-w-xl space-y-5">
            {/* Custom Inline SVG Title Lockup */}
            <svg
              viewBox="0 0 460 132"
              className="w-full max-w-[440px] h-auto drop-shadow-sm"
              role="img"
              aria-label="Play Clay: Garden Dash"
            >
              <rect
                x="6"
                y="10"
                width="448"
                height="112"
                rx="26"
                fill="#FFFFFF"
                stroke="#1D4ED8"
                strokeWidth="5"
              />
              {/* Clay Friend Portrait */}
              <circle cx="58" cy="66" r="28" fill="#FB923C" stroke="#9A3412" strokeWidth="3.5" />
              <ellipse cx="50" cy="48" rx="9" ry="4" fill="#FFFFFF" opacity="0.45" />
              <circle cx="52" cy="59" r="3.5" fill="#111318" />
              <circle cx="66" cy="59" r="3.5" fill="#111318" />
              <path
                d="M49 72 Q59 81 69 72"
                fill="none"
                stroke="#7C2D12"
                strokeWidth="3"
                strokeLinecap="round"
              />
              {/* Golden Star Accent */}
              <polygon
                points="420,28 424,39 436,39 426,46 430,57 420,50 410,57 414,46 404,39 416,39"
                fill="#FACC15"
                stroke="#92400E"
                strokeWidth="2"
              />
              <text
                x="104"
                y="60"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontSize="32"
                fontWeight="800"
                fill="#111318"
              >
                Play Clay
              </text>
              <text
                x="104"
                y="90"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontSize="14.5"
                fontWeight="700"
                fill="#1D4ED8"
              >
                GARDEN DASH · COLLECT 25 STARS TO WIN
              </text>
            </svg>

            {/* Clear Kid-Friendly Visual Guide */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3 max-w-[440px]">
              <div className="p-3 rounded-2xl bg-[rgba(255,255,255,0.95)] border-2 border-[#FDE68A] text-center">
                <p className="font-display text-sm font-bold text-[#92400E]">1. Grab Stars</p>
                <p className="text-xs text-[#4B5563] mt-0.5">Collect 25 to win</p>
              </div>
              <div className="p-3 rounded-2xl bg-[rgba(255,255,255,0.95)] border-2 border-[#BFDBFE] text-center">
                <p className="font-display text-sm font-bold text-[#1D4ED8]">2. Jump & Dash</p>
                <p className="text-xs text-[#4B5563] mt-0.5">Bonk clay baddies</p>
              </div>
              <div className="p-3 rounded-2xl bg-[rgba(255,255,255,0.95)] border-2 border-[#FECDD3] text-center">
                <p className="font-display text-sm font-bold text-[#9F1239]">3. 3 Hearts</p>
                <p className="text-xs text-[#4B5563] mt-0.5">Watch for swoops</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                data-start="true"
                onClick={startFreshRun}
                className="px-8 py-4 text-lg font-extrabold text-white bg-[#1D4ED8] border-b-4 border-[#1E3A8A] rounded-2xl shadow-lg hover:bg-[#2563EB] active:translate-y-0.5 cursor-pointer"
              >
                Play Clay Now
              </button>
              <button
                type="button"
                onClick={onExitGame}
                className="px-6 py-4 text-sm font-bold text-[#111318] bg-white border-2 border-[#D1D5DB] rounded-2xl hover:bg-[#F3F4F6] cursor-pointer"
              >
                Back to Studio
              </button>
            </div>

            {highScores.length > 0 && (
              <div className="inline-block px-4 py-2.5 rounded-xl bg-white/95 border border-[#BFDBFE] text-xs text-[#1E3A8A] font-semibold">
                Personal Best: {highScores[0].score} pts ({highScores[0].starsCollected} stars)
              </div>
            )}
          </div>

          <p
            className="text-xs sm:text-sm font-semibold text-[#F0FDF4] tracking-wide"
            style={{ textShadow: '0 1px 2px rgba(0, 0, 0, 0.55)' }}
          >
            A/D or Arrows Move · Space/W Jump · Shift Dash · P/Esc Pause · M Mute
          </p>
        </div>
      )}

      {/* Playing HUD (Zero-Filter, Compact Corner Clusters, >=85% Clear Center) */}
      {(status === 'playing' || status === 'paused') && (
        <div className="fixed inset-0 pointer-events-none p-4 sm:p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4">
            {/* Left Cluster: Vitality Hearts + Tabular Counters */}
            <div className="flex flex-wrap items-center gap-4 sm:gap-5 px-4 sm:px-5 py-2.5 rounded-2xl bg-[rgba(255,255,255,0.95)] border-2 border-[#93C5FD] shadow-sm">
              <div className="flex items-center gap-1.5" aria-label="Health">
                {[0, 1, 2].map((idx) => (
                  <svg
                    key={idx}
                    ref={(el) => {
                      hpRefs.current[idx] = el;
                    }}
                    viewBox="0 0 24 24"
                    className="w-7 h-7 transition-opacity"
                  >
                    <path
                      d="M12 21s-7-4.6-9.2-8.7C1 9.1 2.7 5 6.8 5c2.2 0 3.9 1.2 5.2 2.9C13.3 6.2 15 5 17.2 5 21.3 5 23 9.1 21.2 12.3 19 16.4 12 21 12 21z"
                      fill="#FB7185"
                      stroke="#9F1239"
                      strokeWidth="2"
                    />
                  </svg>
                ))}
              </div>

              <div className="flex items-baseline gap-4 sm:gap-5 tabular-nums">
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Score
                  </span>
                  <span
                    ref={scoreElRef}
                    data-testid="hud-score"
                    className="font-mono text-2xl font-bold text-[#111318]"
                  >
                    0
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Stars
                  </span>
                  <span
                    ref={starsElRef}
                    data-testid="hud-stars"
                    className="font-mono text-2xl font-bold text-[#B45309]"
                  >
                    0/25
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Wave
                  </span>
                  <span
                    ref={waveElRef}
                    className="font-mono text-2xl font-bold text-[#1D4ED8]"
                  >
                    1
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Time
                  </span>
                  <span
                    ref={timeElRef}
                    data-testid="hud-time"
                    className="font-mono text-2xl font-bold text-[#0F766E]"
                  >
                    0:00
                  </span>
                </div>
              </div>
            </div>

            {/* Right Cluster: Square Utility Buttons */}
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                aria-label={muted ? 'Unmute sound [M]' : 'Mute sound [M]'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  toggleMute();
                }}
                className="w-11 h-11 rounded-xl bg-[rgba(255,255,255,0.95)] border-2 border-[#93C5FD] flex items-center justify-center text-[#111318] font-bold text-xs cursor-pointer hover:bg-white"
              >
                {muted ? 'OFF' : 'SFX'}
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause [P]"
                onClick={(e) => {
                  e.currentTarget.blur();
                  togglePause();
                }}
                className="w-11 h-11 rounded-xl bg-[rgba(255,255,255,0.95)] border-2 border-[#93C5FD] flex items-center justify-center text-[#111318] font-bold text-xs cursor-pointer hover:bg-white"
              >
                II
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Restart [R]"
                onClick={(e) => {
                  e.currentTarget.blur();
                  startFreshRun();
                }}
                className="w-11 h-11 rounded-xl bg-[rgba(255,255,255,0.95)] border-2 border-[#93C5FD] flex items-center justify-center text-[#111318] font-bold text-xs cursor-pointer hover:bg-white"
              >
                R
              </button>
            </div>
          </div>

          {/* On-screen Touch Controls (visible on mobile/touch) */}
          <div className="pointer-events-auto flex sm:hidden items-end justify-between gap-4">
            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Move left"
                onPointerDown={() => keysHeldRef.current.add('ArrowLeft')}
                onPointerUp={() => keysHeldRef.current.delete('ArrowLeft')}
                onPointerLeave={() => keysHeldRef.current.delete('ArrowLeft')}
                className="w-14 h-14 rounded-2xl bg-[rgba(255,255,255,0.92)] border-2 border-[#93C5FD] font-bold text-lg text-[#111318]"
              >
                ◀
              </button>
              <button
                type="button"
                aria-label="Move right"
                onPointerDown={() => keysHeldRef.current.add('ArrowRight')}
                onPointerUp={() => keysHeldRef.current.delete('ArrowRight')}
                onPointerLeave={() => keysHeldRef.current.delete('ArrowRight')}
                className="w-14 h-14 rounded-2xl bg-[rgba(255,255,255,0.92)] border-2 border-[#93C5FD] font-bold text-lg text-[#111318]"
              >
                ▶
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onPointerDown={() => {
                  justPressedRef.current.dash = true;
                }}
                className="px-4 h-14 rounded-2xl bg-[rgba(255,255,255,0.92)] border-2 border-[#93C5FD] font-bold text-sm text-[#1D4ED8]"
              >
                Dash
              </button>
              <button
                type="button"
                onPointerDown={() => {
                  justPressedRef.current.jump = true;
                  keysHeldRef.current.add(' ');
                }}
                onPointerUp={() => {
                  keysHeldRef.current.delete(' ');
                  jumpJustReleasedRef.current = true;
                }}
                className="px-5 h-14 rounded-2xl bg-[#1D4ED8] text-white font-bold text-sm"
              >
                Jump
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {status === 'paused' && (
        <div className="fixed inset-0 bg-[rgba(17,19,24,0.48)] flex items-center justify-center p-4">
          <div className="w-full max-w-sm p-6 rounded-2xl bg-white border-2 border-[#BFDBFE] shadow-2xl text-center space-y-5">
            <h2 className="font-display text-2xl font-bold text-[#111318]">Paused</h2>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={togglePause}
                className="w-full py-3 rounded-xl bg-[#1D4ED8] text-white font-semibold hover:bg-[#1E40AF] cursor-pointer"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={startFreshRun}
                className="w-full py-3 rounded-xl bg-[#F3F4F6] text-[#111318] font-semibold hover:bg-[#E5E7EB] cursor-pointer"
              >
                Restart Run
              </button>
              <button
                type="button"
                onClick={onExitGame}
                className="w-full py-3 rounded-xl border border-[#D1D5DB] text-[#374151] font-semibold hover:bg-[#F9FAFB] cursor-pointer"
              >
                Exit to Studio
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory / Game Over Modal */}
      {status === 'gameover' && snapshot && (
        <div className="fixed inset-0 bg-[rgba(17,19,24,0.52)] flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 sm:p-7 rounded-2xl bg-white border-2 border-[#BFDBFE] shadow-2xl space-y-5">
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                {snapshot.outcome === 'victory' ? 'Stage Clear!' : 'Run Finished'}
              </p>
              <h2 className="mt-1 font-display text-3xl font-bold text-[#111318]">
                {snapshot.outcome === 'victory' ? 'Garden Stars Collected!' : 'Nice Effort!'}
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center tabular-nums">
              <div className="p-3 rounded-xl bg-[#FAFAFB] border border-[#E5E7EB]">
                <span className="block text-[11px] font-bold uppercase text-[#6B7280]">Score</span>
                <span className="font-mono text-xl font-bold text-[#111318]">{snapshot.score}</span>
              </div>
              <div className="p-3 rounded-xl bg-[#FAFAFB] border border-[#E5E7EB]">
                <span className="block text-[11px] font-bold uppercase text-[#6B7280]">Best</span>
                <span className="font-mono text-xl font-bold text-[#1D4ED8]">{snapshot.bestScore}</span>
              </div>
              <div className="p-3 rounded-xl bg-[#FAFAFB] border border-[#E5E7EB]">
                <span className="block text-[11px] font-bold uppercase text-[#6B7280]">Stars</span>
                <span className="font-mono text-xl font-bold text-[#B45309]">
                  {snapshot.starsCollected}/25
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#FAFAFB] border border-[#E5E7EB]">
                <span className="block text-[11px] font-bold uppercase text-[#6B7280]">Time</span>
                <span className="font-mono text-xl font-bold text-[#0F766E]">
                  {formatGameTime(snapshot.elapsedSeconds)}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={startFreshRun}
                className="flex-1 py-3 rounded-xl bg-[#1D4ED8] text-white font-semibold hover:bg-[#1E40AF] cursor-pointer"
              >
                {snapshot.outcome === 'victory' ? 'Play Again' : 'Try Again'}
              </button>
              <button
                type="button"
                onClick={onExitGame}
                className="flex-1 py-3 rounded-xl border border-[#D1D5DB] text-[#111318] font-semibold hover:bg-[#F3F4F6] cursor-pointer"
              >
                Back to Studio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
