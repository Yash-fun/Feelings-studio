export type GameStatus = 'title' | 'playing' | 'paused' | 'gameover';

export type EnemyPolicy = 'rolling-golem' | 'bouncing-cloud' | 'swooping-crow';

export interface GameEnemy {
  id: number;
  policy: EnemyPolicy;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  telegraphTimer: number;
  activeAttack: boolean;
  hp: number;
  koTimer: number; // > 0 when playing KO dissolve/topple animation
}

export interface GameStar {
  id: number;
  x: number;
  y: number;
  radius: number;
  bobPhase: number;
  collected: boolean;
  kind: 'star' | 'heart';
}

export interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface FloatingCueSlot {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

export interface GameSnapshot {
  score: number;
  bestScore: number;
  starsCollected: number;
  wave: number;
  hp: number;
  maxHp: number;
  elapsedSeconds: number;
  outcome: 'victory' | 'gameover';
}

export interface GameWorld {
  width: number;
  height: number;
  groundY: number;
  player: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    grounded: boolean;
    coyoteTimer: number;
    jumpBufferTimer: number;
    dashCooldown: number;
    dashActiveTimer: number;
    invulnTimer: number;
    scaleX: number;
    scaleY: number;
    gaitDist: number;
    facing: 1 | -1;
  };
  hp: number;
  maxHp: number;
  score: number;
  bestScore: number;
  starsCollected: number;
  targetStarsForVictory: number;
  combo: number;
  comboTimer: number;
  wave: number;
  elapsedSeconds: number;
  hitstopTimer: number;
  shakeTrauma: number;
  hitFlashTimer: number;
  spawnTimer: number;
  starSpawnTimer: number;
  nextEntityId: number;
  enemies: GameEnemy[];
  stars: GameStar[];
  particles: ParticleSlot[];
  particleCursor: number;
  floatingCues: FloatingCueSlot[];
  floatingCueCursor: number;
  outcome: 'none' | 'victory' | 'gameover';
  defeatBeatTimer: number;
}

export interface DifficultySettings {
  wave: number;
  scrollSpeed: number;
  spawnInterval: number;
  maxConcurrentEnemies: number;
}

export interface InputFrame {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased: boolean;
  dashJustPressed: boolean;
}

export interface StepEvents {
  jumped: boolean;
  landed: boolean;
  dashed: boolean;
  starPicked: boolean;
  heartPicked: boolean;
  enemyBonked: boolean;
  playerHurt: boolean;
  waveUp: boolean;
  finished: boolean;
}

const PARTICLE_POOL_SIZE = 96;
const FLOATING_CUE_POOL_SIZE = 12;

export function formatGameTime(elapsedSeconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function createInitialGameWorld(bestScore = 0, width = 960, height = 560): GameWorld {
  const groundY = height - 84;
  const particles: ParticleSlot[] = [];
  for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
    particles.push({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.4,
      size: 4,
      color: '#FBBF24',
    });
  }

  const floatingCues: FloatingCueSlot[] = [];
  for (let i = 0; i < FLOATING_CUE_POOL_SIZE; i++) {
    floatingCues.push({
      active: false,
      x: 0,
      y: 0,
      vy: -48,
      life: 0,
      maxLife: 0.75,
      text: '',
      color: '#B45309',
    });
  }

  return {
    width,
    height,
    groundY,
    player: {
      x: Math.round(width * 0.24),
      y: groundY - 26,
      vx: 0,
      vy: 0,
      radius: 26,
      grounded: true,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      dashCooldown: 0,
      dashActiveTimer: 0,
      invulnTimer: 0,
      scaleX: 1,
      scaleY: 1,
      gaitDist: 0,
      facing: 1,
    },
    hp: 3,
    maxHp: 3,
    score: 0,
    bestScore,
    starsCollected: 0,
    targetStarsForVictory: 25,
    combo: 0,
    comboTimer: 0,
    wave: 1,
    elapsedSeconds: 0,
    hitstopTimer: 0,
    shakeTrauma: 0,
    hitFlashTimer: 0,
    spawnTimer: 2.2, // Gentle opening 2+ seconds before first obstacle
    starSpawnTimer: 0.6,
    nextEntityId: 1,
    enemies: [],
    stars: [
      {
        id: 9001,
        x: Math.round(width * 0.62),
        y: groundY - 110,
        radius: 17,
        bobPhase: 0,
        collected: false,
        kind: 'star',
      },
      {
        id: 9002,
        x: Math.round(width * 0.78),
        y: groundY - 150,
        radius: 17,
        bobPhase: 1.4,
        collected: false,
        kind: 'star',
      },
    ],
    particles,
    particleCursor: 0,
    floatingCues,
    floatingCueCursor: 0,
    outcome: 'none',
    defeatBeatTimer: 0,
  };
}

export function computeDifficultySettings(elapsedSeconds: number): DifficultySettings {
  const safeTime = Math.max(0, elapsedSeconds);
  const wave = Math.min(8, 1 + Math.floor(safeTime / 14));
  const ramp = Math.min(1, safeTime / 80);
  return {
    wave,
    scrollSpeed: 210 + ramp * 155,
    spawnInterval: Math.max(0.95, 2.35 - ramp * 1.3),
    maxConcurrentEnemies: wave <= 1 ? 2 : wave <= 3 ? 3 : 4,
  };
}

export function spawnParticles(
  world: GameWorld,
  x: number,
  y: number,
  count: number,
  color: string,
  speedScale = 1
) {
  for (let i = 0; i < count; i++) {
    const slot = world.particles[world.particleCursor];
    world.particleCursor = (world.particleCursor + 1) % world.particles.length;
    const angle = (Math.PI * 2 * i) / count + (world.particleCursor % 5) * 0.17;
    const speed = (95 + ((i * 37) % 120)) * speedScale;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = Math.cos(angle) * speed;
    slot.vy = Math.sin(angle) * speed - 65;
    slot.maxLife = 0.38 + (i % 3) * 0.1;
    slot.life = slot.maxLife;
    slot.size = 4 + (i % 4);
    slot.color = color;
  }
}

export function spawnFloatingCue(
  world: GameWorld,
  x: number,
  y: number,
  text: string,
  color: string
) {
  const slot = world.floatingCues[world.floatingCueCursor];
  world.floatingCueCursor = (world.floatingCueCursor + 1) % world.floatingCues.length;
  slot.active = true;
  slot.x = x;
  slot.y = y;
  slot.vy = -52;
  slot.maxLife = 0.85;
  slot.life = 0.85;
  slot.text = text;
  slot.color = color;
}

export function stepGameWorld(
  world: GameWorld,
  rawDt: number,
  input: InputFrame,
  randomFn: () => number = Math.random
): StepEvents {
  const dt = Math.min(Math.max(0, rawDt), 0.05);
  const events: StepEvents = {
    jumped: false,
    landed: false,
    dashed: false,
    starPicked: false,
    heartPicked: false,
    enemyBonked: false,
    playerHurt: false,
    waveUp: false,
    finished: false,
  };

  // Update visual particles and camera shake in real dt even during hitstop/defeat beat
  world.shakeTrauma = Math.max(0, world.shakeTrauma - dt * 1.9);
  world.hitFlashTimer = Math.max(0, world.hitFlashTimer - dt);
  for (let i = 0; i < world.particles.length; i++) {
    const p = world.particles[i];
    if (!p.active) continue;
    p.life -= dt;
    if (p.life <= 0) {
      p.active = false;
      continue;
    }
    p.vy += 420 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  for (let i = 0; i < world.floatingCues.length; i++) {
    const cue = world.floatingCues[i];
    if (!cue.active) continue;
    cue.life -= dt;
    if (cue.life <= 0) {
      cue.active = false;
      continue;
    }
    cue.y += cue.vy * dt;
  }

  // Handle brief defeat beat before locking gameover
  if (world.defeatBeatTimer > 0) {
    world.defeatBeatTimer -= dt;
    if (world.defeatBeatTimer <= 0) {
      world.outcome = 'gameover';
      events.finished = true;
    }
    return events;
  }

  if (world.outcome !== 'none') {
    return events;
  }

  if (world.hitstopTimer > 0) {
    world.hitstopTimer = Math.max(0, world.hitstopTimer - dt);
    return events;
  }

  const prevWave = world.wave;
  world.elapsedSeconds += dt;
  const diff = computeDifficultySettings(world.elapsedSeconds);
  world.wave = diff.wave;
  if (world.wave > prevWave) {
    events.waveUp = true;
    spawnFloatingCue(world, world.width * 0.5, 130, `Wave ${world.wave}!`, '#1D4ED8');
  }

  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) {
      world.combo = 0;
    }
  }

  const p = world.player;
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.dashActiveTimer = Math.max(0, p.dashActiveTimer - dt);

  // Exponentially damp squash/stretch back toward (1, 1)
  const damp = 1 - Math.exp(-16 * dt);
  p.scaleX += (1 - p.scaleX) * damp;
  p.scaleY += (1 - p.scaleY) * damp;

  // Input buffering & coyote time
  if (input.jumpJustPressed) {
    p.jumpBufferTimer = 0.12;
  } else {
    p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
  }

  if (p.grounded) {
    p.coyoteTimer = 0.1;
  } else {
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
  }

  // Horizontal motion + Dash burst
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0) {
    p.facing = moveDir > 0 ? 1 : -1;
  }

  if (input.dashJustPressed && p.dashCooldown <= 0) {
    p.dashActiveTimer = 0.18;
    p.dashCooldown = 0.9;
    p.vx = p.facing * 540;
    p.scaleX = 1.24;
    p.scaleY = 0.82;
    events.dashed = true;
    spawnParticles(world, p.x, p.y, 7, '#60A5FA', 0.9);
  } else if (p.dashActiveTimer <= 0) {
    const targetVx = moveDir * 310;
    const accel = p.grounded ? 18 : 11;
    p.vx += (targetVx - p.vx) * Math.min(1, accel * dt);
  }

  // Execute buffered jump
  if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
    p.vy = -590;
    p.grounded = false;
    p.coyoteTimer = 0;
    p.jumpBufferTimer = 0;
    p.scaleX = 0.85;
    p.scaleY = 1.18;
    events.jumped = true;
    spawnParticles(world, p.x, p.y + p.radius, 5, '#FDE68A', 0.7);
  }

  // Variable jump height on early release
  if (input.jumpJustReleased && p.vy < -160) {
    p.vy *= 0.45;
  }

  // Gravity & vertical integration
  p.vy += 1550 * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.gaitDist += Math.abs(p.vx) * dt;

  // Keep player inside horizontal arena
  const minX = p.radius + 16;
  const maxX = world.width - p.radius - 16;
  if (p.x < minX) {
    p.x = minX;
    p.vx = Math.max(0, p.vx);
  } else if (p.x > maxX) {
    p.x = maxX;
    p.vx = Math.min(0, p.vx);
  }

  // Ground collision
  const floorY = world.groundY - p.radius;
  if (p.y >= floorY) {
    if (!p.grounded && p.vy > 180) {
      p.scaleX = 1.22;
      p.scaleY = 0.78;
      events.landed = true;
      spawnParticles(world, p.x, world.groundY, 4, '#BBF7D0', 0.6);
    }
    p.y = floorY;
    p.vy = 0;
    p.grounded = true;
  } else {
    p.grounded = false;
  }

  // Spawn stars / hearts
  world.starSpawnTimer -= dt;
  if (world.starSpawnTimer <= 0) {
    world.starSpawnTimer = 1.1 + randomFn() * 0.7;
    const isHeart = world.hp < world.maxHp && randomFn() < 0.14;
    const arcHeight = 52 + randomFn() * 140;
    world.stars.push({
      id: world.nextEntityId++,
      x: world.width + 32,
      y: world.groundY - arcHeight,
      radius: 17,
      bobPhase: randomFn() * Math.PI * 2,
      collected: false,
      kind: isHeart ? 'heart' : 'star',
    });
  }

  // Spawn 3 distinct enemy archetypes respecting maxConcurrentEnemies
  world.spawnTimer -= dt;
  const liveEnemies = world.enemies.filter((e) => e.koTimer <= 0).length;
  if (world.spawnTimer <= 0 && liveEnemies < diff.maxConcurrentEnemies) {
    world.spawnTimer = diff.spawnInterval * (0.8 + randomFn() * 0.4);
    const roll = randomFn();
    const policy: EnemyPolicy =
      world.wave === 1 && roll < 0.5
        ? 'rolling-golem'
        : roll < 0.38
          ? 'rolling-golem'
          : roll < 0.72
            ? 'bouncing-cloud'
            : 'swooping-crow';

    const startY =
      policy === 'rolling-golem'
        ? world.groundY - 24
        : policy === 'bouncing-cloud'
          ? world.groundY - 125
          : world.groundY - 175;

    world.enemies.push({
      id: world.nextEntityId++,
      policy,
      x: world.width + 44,
      y: startY,
      vx: -diff.scrollSpeed * (policy === 'swooping-crow' ? 1.15 : 1),
      vy: 0,
      radius: policy === 'rolling-golem' ? 24 : 22,
      phase: randomFn() * Math.PI * 2,
      telegraphTimer: policy === 'swooping-crow' ? 0.55 : 0,
      activeAttack: false,
      hp: 1,
      koTimer: 0,
    });
  }

  // Update pickups
  for (let i = world.stars.length - 1; i >= 0; i--) {
    const s = world.stars[i];
    s.x -= diff.scrollSpeed * 0.92 * dt;
    s.bobPhase += dt * 4;
    const bobY = s.y + Math.sin(s.bobPhase) * 8;

    const dx = s.x - p.x;
    const dy = bobY - p.y;
    const hitDist = s.radius + p.radius + 4;
    if (!s.collected && dx * dx + dy * dy <= hitDist * hitDist) {
      s.collected = true;
      if (s.kind === 'heart') {
        world.hp = Math.min(world.maxHp, world.hp + 1);
        world.score += 75;
        events.heartPicked = true;
        spawnParticles(world, s.x, bobY, 10, '#FB7185', 1);
        spawnFloatingCue(world, s.x, bobY - 12, '+1 Heart!', '#E11D48');
      } else {
        world.starsCollected += 1;
        world.combo = Math.min(8, world.combo + 1);
        world.comboTimer = 3.0;
        const pts = 50 + (world.combo - 1) * 15;
        world.score += pts;
        events.starPicked = true;
        spawnParticles(world, s.x, bobY, 8, '#FACC15', 0.95);
        spawnFloatingCue(world, s.x, bobY - 12, `+${pts}`, '#D97706');
      }

      if (world.score > world.bestScore) {
        world.bestScore = world.score;
      }

      if (world.starsCollected >= world.targetStarsForVictory) {
        world.outcome = 'victory';
        events.finished = true;
        spawnParticles(world, p.x, p.y, 24, '#34D399', 1.4);
      }
      world.stars.splice(i, 1);
      continue;
    }

    if (s.x < -50) {
      world.stars.splice(i, 1);
    }
  }

  // Update 3 enemy policies + stomp / damage collisions
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const e = world.enemies[i];
    if (e.koTimer > 0) {
      e.koTimer -= dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vy += 900 * dt;
      if (e.koTimer <= 0) {
        world.enemies.splice(i, 1);
      }
      continue;
    }

    e.phase += dt * 5;
    if (e.policy === 'rolling-golem') {
      // Steady ground charger that hops slightly when near player
      e.x += e.vx * dt;
      e.y = world.groundY - e.radius;
    } else if (e.policy === 'bouncing-cloud') {
      // Sine-bouncing aerial orbiter with vertical bob
      e.x += e.vx * 0.9 * dt;
      e.y = world.groundY - 125 + Math.sin(e.phase * 0.85) * 65;
    } else {
      // Swooping Crow: enters, telegraphs for 0.55s at fixed high altitude, then dives toward ground
      if (e.x > world.width * 0.65 || e.telegraphTimer > 0) {
        e.x += e.vx * 0.72 * dt;
        if (e.x <= world.width * 0.78 && e.telegraphTimer > 0) {
          e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
          if (e.telegraphTimer === 0) {
            e.activeAttack = true;
            e.vy = 260;
          }
        }
      } else {
        e.x += e.vx * 1.3 * dt;
        e.y += e.vy * dt;
        if (e.y > world.groundY - e.radius - 10) {
          e.y = world.groundY - e.radius - 10;
          e.vy = -120;
        }
      }
    }

    if (e.x < -70) {
      world.enemies.splice(i, 1);
      continue;
    }

    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const touchDist = e.radius + p.radius - 4;
    if (dx * dx + dy * dy <= touchDist * touchDist) {
      const stomping = p.vy > 80 && p.y < e.y - e.radius * 0.35;
      const dashing = p.dashActiveTimer > 0;
      if (stomping || dashing) {
        // Bonk enemy into KO dissolve state
        e.koTimer = 0.35;
        e.vx = 180;
        e.vy = -260;
        if (stomping) {
          p.vy = -450;
          p.scaleX = 1.16;
          p.scaleY = 0.84;
        }
        world.hitstopTimer = 0.045;
        world.shakeTrauma = Math.min(1, world.shakeTrauma + 0.32);
        world.score += 120;
        if (world.score > world.bestScore) world.bestScore = world.score;
        events.enemyBonked = true;
        spawnParticles(world, e.x, e.y, 16, '#A78BFA', 1.15);
        spawnFloatingCue(world, e.x, e.y - 16, 'BONK! +120', '#7C3AED');
      } else if (p.invulnTimer <= 0) {
        world.hp = Math.max(0, world.hp - 1);
        p.invulnTimer = 1.15;
        p.vx = p.x < e.x ? -240 : 240;
        p.vy = -280;
        world.hitstopTimer = 0.06;
        world.hitFlashTimer = 0.08;
        world.shakeTrauma = Math.min(1, world.shakeTrauma + 0.65);
        world.combo = 0;
        events.playerHurt = true;
        spawnParticles(world, p.x, p.y, 18, '#EF4444', 1.25);

        if (world.hp <= 0) {
          world.defeatBeatTimer = 0.45;
        }
      }
    }
  }

  return events;
}

export function createRunSnapshot(world: GameWorld): GameSnapshot {
  return {
    score: Math.round(world.score),
    bestScore: Math.round(Math.max(world.bestScore, world.score)),
    starsCollected: world.starsCollected,
    wave: world.wave,
    hp: world.hp,
    maxHp: world.maxHp,
    elapsedSeconds: Math.round(world.elapsedSeconds),
    outcome: world.outcome === 'victory' ? 'victory' : 'gameover',
  };
}
