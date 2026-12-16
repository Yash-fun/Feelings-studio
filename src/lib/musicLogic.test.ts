import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_VOLUME_LIMIT,
  MAX_RECORDING_SECONDS,
  SOUND_PADS,
  VOICE_EFFECTS,
  clampVolumeLimit,
  computeMicMeterScale,
  computeRmsFromTimeDomain,
  countSongsByFeeling,
  createKidSongRecord,
  formatSingingMinutes,
  getNextVoiceEffect,
  getPreviousMusicScreen,
  getVoicePlaybackRate,
  normalizePadEvents,
} from './musicLogic';

test('SOUND_PADS contains all 6 requested pads with /sounds/*.wav files', () => {
  assert.equal(SOUND_PADS.length, 6);
  const ids = SOUND_PADS.map((p) => p.id);
  assert.deepEqual(ids, ['cat', 'dog', 'drum', 'bell', 'piano', 'clap']);
  for (const pad of SOUND_PADS) {
    assert.ok(pad.soundPath.startsWith('/sounds/') && pad.soundPath.endsWith('.wav'));
  }
});

test('Voice changer playback rates match mouse 1.5, giant 0.7, normal 1.0 and cycles cleanly', () => {
  assert.equal(VOICE_EFFECTS.length, 4);
  assert.equal(getVoicePlaybackRate('normal'), 1.0);
  assert.equal(getVoicePlaybackRate('mouse'), 1.5);
  assert.equal(getVoicePlaybackRate('giant'), 0.7);
  assert.equal(getNextVoiceEffect('normal'), 'mouse');
  assert.equal(getNextVoiceEffect('mouse'), 'giant');
  assert.equal(getNextVoiceEffect('giant'), 'robot');
  assert.equal(getNextVoiceEffect('robot'), 'normal');
});

test('Therapist volume limit clamps strictly between gentle bounds', () => {
  assert.equal(clampVolumeLimit(0.05), 0.2);
  assert.equal(clampVolumeLimit(1.5), 0.85);
  assert.equal(clampVolumeLimit(0.6), 0.6);
  assert.equal(clampVolumeLimit(Number.NaN), DEFAULT_VOLUME_LIMIT);
});

test('Mic meter scale and RMS computation stay bounded and responsive', () => {
  assert.equal(computeMicMeterScale(0), 1);
  assert.ok(computeMicMeterScale(0.5) > 1.3);
  assert.equal(computeMicMeterScale(5), 1.65);

  const silence = new Uint8Array(32).fill(128);
  assert.equal(computeRmsFromTimeDomain(silence), 0);

  const loud = new Uint8Array(32).map((_, idx) => (idx % 2 === 0 ? 220 : 36));
  assert.ok(computeRmsFromTimeDomain(loud) > 0.5);
});

test('Pad tune normalization shifts timestamps to start at 0 and clamps to 60s', () => {
  const normalized = normalizePadEvents([
    { padId: 'bell', offsetMs: 1450 },
    { padId: 'cat', offsetMs: 500 },
    { padId: 'drum', offsetMs: 85000 },
  ]);
  assert.deepEqual(normalized, [
    { padId: 'cat', offsetMs: 0 },
    { padId: 'bell', offsetMs: 950 },
    { padId: 'drum', offsetMs: MAX_RECORDING_SECONDS * 1000 },
  ]);
});

test('Song creation clamps duration, marks favourites, and counts by feeling', () => {
  const s1 = createKidSongRecord({
    activity: 'favourite',
    feeling: 'happy',
    voiceEffect: 'mouse',
    pictureLabel: 'rocket',
    durationSeconds: 120,
    parts: {
      body: 'body-sunny',
      eyes: 'eyes-happy',
      mouth: 'mouth-smile',
      arms: 'arms-wave',
      hat: 'hat-crown',
    },
    hasAudioBlob: true,
  });
  assert.equal(s1.durationSeconds, MAX_RECORDING_SECONDS);
  assert.equal(s1.isFavourite, true);

  const counts = countSongsByFeeling([s1]);
  assert.equal(counts.happy, 1);
  assert.equal(counts.sad, 0);
  assert.equal(formatSingingMinutes(90), '1.5 min');
});

test('Music screen back navigation flows predictably without dead ends', () => {
  assert.equal(getPreviousMusicScreen('hub', 'sing'), 'exit');
  assert.equal(getPreviousMusicScreen('mood', 'sing'), 'hub');
  assert.equal(getPreviousMusicScreen('sing', 'sing'), 'mood');
  assert.equal(getPreviousMusicScreen('pads', 'pads'), 'mood');
  assert.equal(getPreviousMusicScreen('favourite', 'favourite'), 'mood');
  assert.equal(getPreviousMusicScreen('dance', 'pads'), 'pads');
});
