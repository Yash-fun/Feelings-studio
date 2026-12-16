import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORKSPACE_COMMANDS,
  WORKSPACE_PRICING_TIERS,
  filterWorkspaceCommands,
  getTierDisplayPrice,
} from './workspaceCatalog';

test('filterWorkspaceCommands returns full catalog when blank and narrows accurately on query', () => {
  assert.equal(filterWorkspaceCommands('').length, WORKSPACE_COMMANDS.length);
  assert.equal(filterWorkspaceCommands('   ').length, WORKSPACE_COMMANDS.length);

  const teddyResults = filterWorkspaceCommands('teddy');
  assert.equal(teddyResults.length, 1);
  assert.equal(teddyResults[0].targetView, 'play-learn');

  const multiTerm = filterWorkspaceCommands('svg sql');
  assert.equal(multiTerm.length, 1);
  assert.equal(multiTerm[0].targetView, 'layers');

  const empty = filterWorkspaceCommands('nonexistent-xyz-query');
  assert.equal(empty.length, 0);
});

test('getTierDisplayPrice switches between monthly and discounted annual pricing', () => {
  const starter = WORKSPACE_PRICING_TIERS.find((t) => t.id === 'starter')!;
  const therapist = WORKSPACE_PRICING_TIERS.find((t) => t.id === 'therapist')!;

  assert.equal(getTierDisplayPrice(starter, 'monthly'), 0);
  assert.equal(getTierDisplayPrice(starter, 'annual'), 0);

  assert.equal(getTierDisplayPrice(therapist, 'monthly'), 19);
  assert.equal(getTierDisplayPrice(therapist, 'annual'), 15);
  assert.ok(getTierDisplayPrice(therapist, 'annual') < getTierDisplayPrice(therapist, 'monthly'));
});
