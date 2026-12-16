import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STARTER_LAYERED_SCENE_SVG,
  inspectSvgMarkup,
  moveSvgLayerOrder,
  stripUnsafeSvgMarkup,
  toggleSvgLayerVisibility,
  updateSvgLayerFillColor,
  updateSvgTextElement,
} from './svgLayersLogic';
import {
  computeDifficultySettings,
  createInitialGameWorld,
  createRunSnapshot,
  formatGameTime,
  stepGameWorld,
  type InputFrame,
} from './clayQuestGameLogic';

const IDLE_INPUT: InputFrame = {
  left: false,
  right: false,
  jumpHeld: false,
  jumpJustPressed: false,
  jumpJustReleased: false,
  dashJustPressed: false,
};

test('SVG layer inspector extracts groups and text elements accurately', () => {
  const inspected = inspectSvgMarkup(STARTER_LAYERED_SCENE_SVG);
  assert.equal(inspected.layers.length, 5);
  assert.equal(inspected.layers[0].label, 'Sunlit Sky');
  assert.equal(inspected.texts.length, 1);
  assert.equal(inspected.texts[0].text, 'Brave Clay Garden');
});

test('SVG layer visibility, z-order, fill recolor, and live text editing preserve valid XML', () => {
  const toggled = toggleSvgLayerVisibility(STARTER_LAYERED_SCENE_SVG, 1);
  assert.equal(inspectSvgMarkup(toggled).layers[1].visible, false);

  const reordered = moveSvgLayerOrder(STARTER_LAYERED_SCENE_SVG, 0, 'down');
  const reorderedLayers = inspectSvgMarkup(reordered).layers;
  assert.equal(reorderedLayers[0].id, 'layer-hills');
  assert.equal(reorderedLayers[1].id, 'layer-sky');

  const editedText = updateSvgTextElement(STARTER_LAYERED_SCENE_SVG, 0, 'Sunny Day <Story>');
  assert.equal(inspectSvgMarkup(editedText).texts[0].text, 'Sunny Day &lt;Story&gt;');

  const recolored = updateSvgLayerFillColor(STARTER_LAYERED_SCENE_SVG, 0, '#DBEAFE');
  assert.equal(inspectSvgMarkup(recolored).layers[0].primaryFill, '#DBEAFE');
});

test('stripUnsafeSvgMarkup removes scripts, foreignObject, and inline event handlers', () => {
  const dirty =
    '<svg viewBox="0 0 100 100"><script>alert(1)</script><g id="layer-a" onclick="evil()"><rect width="50" height="50" fill="#ff0000" /></g></svg>';
  const clean = stripUnsafeSvgMarkup(dirty);
  assert.equal(clean.includes('<script'), false);
  assert.equal(clean.includes('onclick'), false);
  assert.equal(clean.includes('<rect'), true);
});

test('Clay Garden Dash survives opening seconds without input and clamps dt safely', () => {
  const world = createInitialGameWorld(0);
  for (let i = 0; i < 120; i++) {
    stepGameWorld(world, 0.25, IDLE_INPUT, () => 0.5); // huge rawDt clamped to 0.05s
  }
  assert.equal(world.outcome, 'none');
  assert.equal(world.hp, 3);
  assert.ok(world.elapsedSeconds <= 6.1 && world.elapsedSeconds >= 5.9);
});

test('Clay Garden Dash handles jumping, star pickup, victory threshold, and reachable defeat', () => {
  const world = createInitialGameWorld(100);
  const jumpEv = stepGameWorld(
    world,
    0.016,
    { ...IDLE_INPUT, jumpHeld: true, jumpJustPressed: true },
    () => 0.5
  );
  assert.equal(jumpEv.jumped, true);
  assert.ok(world.player.vy < 0);

  // Move a star directly onto the player to trigger victory at targetStarsForVictory
  world.starsCollected = world.targetStarsForVictory - 1;
  world.stars.push({
    id: 999,
    x: world.player.x,
    y: world.player.y,
    radius: 16,
    bobPhase: 0,
    collected: false,
    kind: 'star',
  });
  const winEv = stepGameWorld(world, 0.016, IDLE_INPUT, () => 0.5);
  assert.equal(winEv.starPicked, true);
  assert.equal(winEv.finished, true);
  assert.equal(world.outcome, 'victory');
  assert.equal(createRunSnapshot(world).outcome, 'victory');
  assert.ok(world.floatingCues.some((cue) => cue.active && cue.text.startsWith('+')));

  // Verify reachable defeat when HP drops to 0
  const loseWorld = createInitialGameWorld(0);
  loseWorld.hp = 1;
  loseWorld.enemies.push({
    id: 500,
    policy: 'rolling-golem',
    x: loseWorld.player.x,
    y: loseWorld.player.y,
    vx: -200,
    vy: 0,
    radius: 24,
    phase: 0,
    telegraphTimer: 0,
    activeAttack: false,
    hp: 1,
    koTimer: 0,
  });
  const hurtEv = stepGameWorld(loseWorld, 0.016, IDLE_INPUT, () => 0.5);
  assert.equal(hurtEv.playerHurt, true);
  assert.equal(loseWorld.hp, 0);

  // Advance past defeat beat
  for (let i = 0; i < 12; i++) {
    stepGameWorld(loseWorld, 0.05, IDLE_INPUT, () => 0.5);
  }
  assert.equal(loseWorld.outcome, 'gameover');
});

test('computeDifficultySettings ramps speed, spawn cadence, and enemy cap smoothly', () => {
  const early = computeDifficultySettings(0);
  const late = computeDifficultySettings(80);
  assert.ok(late.scrollSpeed > early.scrollSpeed);
  assert.ok(late.spawnInterval < early.spawnInterval);
  assert.ok(late.maxConcurrentEnemies > early.maxConcurrentEnemies);
});

test('formatGameTime formats elapsed seconds cleanly as M:SS', () => {
  assert.equal(formatGameTime(0), '0:00');
  assert.equal(formatGameTime(9.9), '0:09');
  assert.equal(formatGameTime(65), '1:05');
  assert.equal(formatGameTime(-4), '0:00');
});
