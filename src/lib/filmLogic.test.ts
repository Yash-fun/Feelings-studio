import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FILM_MODES,
  FILM_STICKERS,
  MAX_FREE_VIDEO_SECONDS,
  PUPPET_MOVES,
  computePuppetTransform,
  createKidFilmRecord,
  createPlacedSticker,
  getMostChosenFilmMode,
  getPreviousFilmScreen,
  movePlacedSticker,
  normalizePuppetMoves,
  undoLastStopMotionFrame,
} from './filmLogic';

test('FILM_MODES has 4 big choices, PUPPET_MOVES has 4 moves, and FILM_STICKERS has 8 stickers', () => {
  assert.equal(FILM_MODES.length, 4);
  assert.deepEqual(
    FILM_MODES.map((m) => m.id),
    ['toys', 'stop-motion', 'puppet', 'drawing']
  );
  assert.equal(PUPPET_MOVES.length, 4);
  assert.deepEqual(
    PUPPET_MOVES.map((m) => m.id),
    ['walk', 'jump', 'wave', 'dance']
  );
  assert.equal(FILM_STICKERS.length, 8);
});

test('undoLastStopMotionFrame removes only the last frame, never everything', () => {
  assert.deepEqual(undoLastStopMotionFrame(['f1', 'f2', 'f3']), ['f1', 'f2']);
  assert.deepEqual(undoLastStopMotionFrame(['f1']), []);
  assert.deepEqual(undoLastStopMotionFrame([]), []);
});

test('Sticker placement and drag movement clamp safely within the stage', () => {
  const s1 = createPlacedSticker('star', 0);
  const s2 = createPlacedSticker('crown', 1);
  assert.notEqual(s1.x, s2.x);

  const moved = movePlacedSticker([s1, s2], s1.uid, 1.4, -0.2);
  assert.equal(moved[0].x, 0.92);
  assert.equal(moved[0].y, 0.08);
  assert.equal(moved[1].x, s2.x);
});

test('Puppet moves normalize timestamps and compute distinct animations', () => {
  const normalized = normalizePuppetMoves([
    { move: 'dance', offsetMs: 2400 },
    { move: 'jump', offsetMs: 600 },
  ]);
  assert.deepEqual(normalized, [
    { move: 'jump', offsetMs: 0 },
    { move: 'dance', offsetMs: 1800 },
  ]);

  const jumpPose = computePuppetTransform('jump', 0.3);
  assert.ok(jumpPose.offsetY < 0, 'jump should lift character upward');
  const walkPose = computePuppetTransform('walk', 0.4);
  assert.notEqual(walkPose.offsetX, 0);
});

test('createKidFilmRecord clamps duration to 30s and getMostChosenFilmMode picks the top mode', () => {
  const parts = {
    body: 'body-sunny',
    eyes: 'eyes-happy',
    mouth: 'mouth-smile',
    arms: 'arms-wave',
    hat: 'hat-crown',
  };
  const c1 = createKidFilmRecord({
    mode: 'stop-motion',
    feeling: 'happy',
    moodMusicEnabled: true,
    durationSeconds: 99,
    frameCount: 8,
    stickers: [],
    parts,
    thumbnailDataUrl: null,
    hasVideoBlob: false,
    hasFramesPayload: true,
    hasAudioBlob: false,
  });
  const c2 = createKidFilmRecord({
    mode: 'stop-motion',
    feeling: 'sad',
    moodMusicEnabled: false,
    durationSeconds: 5,
    frameCount: 6,
    stickers: [],
    parts,
    thumbnailDataUrl: null,
    hasVideoBlob: false,
    hasFramesPayload: true,
    hasAudioBlob: false,
  });
  const c3 = createKidFilmRecord({
    mode: 'puppet',
    feeling: 'happy',
    moodMusicEnabled: true,
    durationSeconds: 7,
    frameCount: 0,
    stickers: [],
    parts,
    thumbnailDataUrl: null,
    hasVideoBlob: false,
    hasFramesPayload: false,
    hasAudioBlob: true,
  });

  assert.equal(c1.durationSeconds, MAX_FREE_VIDEO_SECONDS);
  assert.equal(getMostChosenFilmMode([c1, c2, c3]).id, 'stop-motion');
});

test('getPreviousFilmScreen navigates back cleanly without dead ends', () => {
  assert.equal(getPreviousFilmScreen('pick', 'toys'), 'exit');
  assert.equal(getPreviousFilmScreen('toys', 'toys'), 'pick');
  assert.equal(getPreviousFilmScreen('stop-motion', 'stop-motion'), 'pick');
  assert.equal(getPreviousFilmScreen('decorate', 'puppet'), 'puppet');
  assert.equal(getPreviousFilmScreen('premiere', 'drawing'), 'decorate');
});
