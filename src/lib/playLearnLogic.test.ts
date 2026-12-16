import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TEDDY_SCENARIOS,
  checkMatchPair,
  createDefaultPlayLearnProgress,
  createGameModule,
  createMatchDeck,
  evaluateTeddyChoice,
  getJarFillRatio,
  getTeddyCandidateFeelings,
  recordPlayLearnPrompt,
  recordPlayLearnSuccess,
  recordPlayLearnTap,
  recordPlayLearnTime,
} from './playLearnLogic';

test('getTeddyCandidateFeelings scales cleanly to therapist step 2, 3, or 4 while always including answer', () => {
  const scenario = TEDDY_SCENARIOS[0]; // sad
  for (const step of [2, 3, 4] as const) {
    const options = getTeddyCandidateFeelings(scenario, step);
    assert.equal(options.length, step);
    assert.ok(options.some((o) => o.id === scenario.correctFeeling));
  }
});

test('evaluateTeddyChoice gives gentle retry on wrong tap and positive match on correct feeling', () => {
  const scenario = TEDDY_SCENARIOS[1]; // happy
  const wrong = evaluateTeddyChoice(scenario, 'scared');
  assert.equal(wrong.matched, false);
  assert.equal(wrong.gentleRetry, true);
  assert.ok(wrong.message.includes('try another'));

  const right = evaluateTeddyChoice(scenario, 'happy');
  assert.equal(right.matched, true);
  assert.equal(right.gentleRetry, false);
});

test('createMatchDeck builds 2, 3, or 4 pairs and checkMatchPair validates pairs accurately', () => {
  const deck2 = createMatchDeck(2, 42);
  assert.equal(deck2.length, 4);

  const deck3 = createMatchDeck(3, 42);
  assert.equal(deck3.length, 6);

  const deck4 = createMatchDeck(4, 42);
  assert.equal(deck4.length, 8);

  const happyA = deck4.find((c) => c.cardId === 'happy-a')!;
  const happyB = deck4.find((c) => c.cardId === 'happy-b')!;
  const sadA = deck4.find((c) => c.cardId === 'sad-a')!;

  assert.equal(checkMatchPair(happyA, happyB), true);
  assert.equal(checkMatchPair(happyA, happyA), false);
  assert.equal(checkMatchPair(happyA, sadA), false);
});

test('Star Jar and silent therapist logs only increase and track plays, taps, prompts, and time', () => {
  let state = createDefaultPlayLearnProgress();
  assert.equal(state.starsInJar, 0);

  state = recordPlayLearnTap(state, 'teddy-feelings');
  state = recordPlayLearnTap(state, 'teddy-feelings');
  state = recordPlayLearnPrompt(state, 'teddy-feelings');
  state = recordPlayLearnTime(state, 'teddy-feelings', 14);
  state = recordPlayLearnSuccess(state, 'teddy-feelings', 6);

  assert.equal(state.starsInJar, 1);
  assert.equal(state.logs['teddy-feelings'].taps, 2);
  assert.equal(state.logs['teddy-feelings'].prompts, 1);
  assert.equal(state.logs['teddy-feelings'].plays, 1);
  assert.equal(state.logs['teddy-feelings'].elapsedSeconds, 20);

  // Fill to capacity (12) -> ratio = 1
  for (let i = 1; i < 12; i += 1) {
    state = recordPlayLearnSuccess(state, 'faces-match');
  }
  assert.equal(state.starsInJar, 12);
  assert.equal(getJarFillRatio(state.starsInJar, state.jarCapacity), 1);
});

test('createGameModule binds uniform start, stop, and onSuccess callbacks', () => {
  const events: string[] = [];
  const mod = createGameModule('bubble-breathing', {
    onStart: (id) => events.push(`start:${id}`),
    onStop: (id) => events.push(`stop:${id}`),
    onSuccess: (id) => events.push(`success:${id}`),
  });
  mod.start();
  mod.onSuccess();
  mod.stop();
  assert.deepEqual(events, [
    'start:bubble-breathing',
    'success:bubble-breathing',
    'stop:bubble-breathing',
  ]);
});
