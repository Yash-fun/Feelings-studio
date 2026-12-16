import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PARTS,
  PART_CATALOG,
  computeFeelingAnimationFrame,
  countFeelingsAcrossEpisodes,
  createDefaultKidStudioDraft,
  createKidEpisodeRecord,
  getNextScreen,
  getPreviousScreen,
  hasActiveKidDraft,
  isDropNearStage,
  shuffleCharacterParts,
  snapPartToCharacter,
} from './pictureStudioLogic';

test('PART_CATALOG caps choices to at most 4 per category for calm kid decisions', () => {
  for (const [category, items] of Object.entries(PART_CATALOG)) {
    assert.ok(items.length <= 4, `${category} should have <= 4 options`);
    assert.ok(items.length >= 2, `${category} should have at least 2 options`);
  }
});

test('shuffleCharacterParts always yields valid part IDs for every slot', () => {
  const parts = shuffleCharacterParts(() => 0.6);
  assert.ok(PART_CATALOG.body.some((p) => p.id === parts.body));
  assert.ok(PART_CATALOG.eyes.some((p) => p.id === parts.eyes));
  assert.ok(PART_CATALOG.mouth.some((p) => p.id === parts.mouth));
  assert.ok(PART_CATALOG.arms.some((p) => p.id === parts.arms));
  assert.ok(PART_CATALOG.hat.some((p) => p.id === parts.hat));
});

test('isDropNearStage allows forgiving touches slightly outside the stage edge', () => {
  const rect = { left: 200, top: 100, right: 600, bottom: 500 };
  assert.equal(isDropNearStage(400, 300, rect), true);
  assert.equal(isDropNearStage(160, 120, rect, 56), true);
  assert.equal(isDropNearStage(20, 20, rect, 56), false);
});

test('snapPartToCharacter snaps valid parts into the matching slot without losing other parts', () => {
  const next = snapPartToCharacter(DEFAULT_PARTS, 'hat', 'hat-crown');
  assert.equal(next.hat, 'hat-crown');
  assert.equal(next.body, DEFAULT_PARTS.body);

  const unchanged = snapPartToCharacter(DEFAULT_PARTS, 'hat', 'unknown-hat');
  assert.deepEqual(unchanged, DEFAULT_PARTS);
});

test('screen navigation moves cleanly through the 6 child screens', () => {
  assert.equal(getNextScreen('feeling'), 'builder');
  assert.equal(getNextScreen('builder'), 'draw');
  assert.equal(getNextScreen('draw'), 'story');
  assert.equal(getNextScreen('story'), 'animate');
  assert.equal(getNextScreen('animate'), 'gallery');
  assert.equal(getPreviousScreen('gallery'), 'animate');
  assert.equal(getPreviousScreen('feeling'), 'feeling');
});

test('computeFeelingAnimationFrame gives distinct gentle physics per feeling', () => {
  const happy = computeFeelingAnimationFrame('happy', 0.5);
  const sad = computeFeelingAnimationFrame('sad', 1.2);
  const angry = computeFeelingAnimationFrame('angry', 0.3);
  const scared = computeFeelingAnimationFrame('scared', 0.8);

  assert.ok(happy.offsetY < 0, 'Happy should bounce upward');
  assert.ok(sad.offsetY > 0 && sad.saturation < 0.8, 'Sad should droop with duller colors');
  assert.ok(Math.abs(angry.offsetX) > 0, 'Angry should shake');
  assert.ok(scared.scaleX < 0.9 && scared.scaleY < 0.9, 'Scared should shrink');
});

test('createKidEpisodeRecord creates a zero-typing saved episode and counts feelings accurately', () => {
  const ep1 = createKidEpisodeRecord({
    feeling: 'happy',
    parts: DEFAULT_PARTS,
    story: 'gets-hug',
    drawingDataUrl: null,
    now: 1765785600000,
  });
  const ep2 = createKidEpisodeRecord({
    feeling: 'scared',
    parts: DEFAULT_PARTS,
    story: 'loud-noise',
    drawingDataUrl: 'data:image/png;base64,abc',
    now: 1765785700000,
  });

  assert.equal(ep1.feeling, 'happy');
  assert.equal(ep1.story, 'gets-hug');
  const counts = countFeelingsAcrossEpisodes([ep1, ep2]);
  assert.equal(counts.happy, 1);
  assert.equal(counts.scared, 1);
  assert.equal(counts.sad, 0);
});

test('createDefaultKidStudioDraft and hasActiveKidDraft accurately detect mid-session work', () => {
  const fresh = createDefaultKidStudioDraft();
  assert.equal(fresh.screen, 'feeling');
  assert.equal(hasActiveKidDraft(fresh), false);

  assert.equal(hasActiveKidDraft({ ...fresh, hasPickedFeeling: true }), true);
  assert.equal(hasActiveKidDraft({ ...fresh, screen: 'builder' }), true);
  assert.equal(
    hasActiveKidDraft({ ...fresh, parts: { ...fresh.parts, hat: 'hat-crown' } }),
    true
  );
  assert.equal(
    hasActiveKidDraft({ ...fresh, drawingDataUrl: 'data:image/png;base64,xyz' }),
    true
  );
  assert.equal(hasActiveKidDraft({ ...fresh, screen: 'gallery' }), false);
});
