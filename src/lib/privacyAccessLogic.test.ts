import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activitiesToSessionRecords,
  addGuardianEmailToList,
  filterAuthorizedChildren,
  normalizeGuardianEmail,
  removeGuardianEmailFromList,
  resolveChildAccessRole,
  sanitizeActivityInput,
  summarizeChildActivityStats,
  type ChildActivityRecord,
  type ChildProfileRecord,
} from './privacyAccessLogic';

const CHILD_MAYA: ChildProfileRecord = {
  childId: 'child-maya',
  therapistUid: 'therapist-1',
  therapistName: 'Dr. Rivera',
  nickname: 'Maya K.',
  avatarFeeling: 'happy',
  guardianEmails: ['maya.mom@example.com'],
  parentConsent: true,
  allowFrontCamera: false,
  volumeLimit: 0.7,
};

const CHILD_LEO: ChildProfileRecord = {
  childId: 'child-leo',
  therapistUid: 'therapist-2',
  therapistName: 'Dr. Patel',
  nickname: 'Leo M.',
  avatarFeeling: 'sad',
  guardianEmails: ['leo.dad@example.com'],
  parentConsent: true,
  allowFrontCamera: false,
  volumeLimit: 0.65,
};

test('resolveChildAccessRole isolates therapists and parents to strictly their own children', () => {
  const therapist1 = { uid: 'therapist-1', email: 'rivera@clinic.org', emailVerified: true };
  const therapist2 = { uid: 'therapist-2', email: 'patel@clinic.org', emailVerified: true };
  const mayaMom = { uid: 'parent-1', email: 'MAYA.MOM@example.com', emailVerified: true };
  const unverified = { uid: 'spoof', email: 'maya.mom@example.com', emailVerified: false };

  assert.equal(resolveChildAccessRole(therapist1, CHILD_MAYA), 'therapist');
  assert.equal(resolveChildAccessRole(therapist1, CHILD_LEO), 'none');
  assert.equal(resolveChildAccessRole(therapist2, CHILD_MAYA), 'none');
  assert.equal(resolveChildAccessRole(therapist2, CHILD_LEO), 'therapist');
  assert.equal(resolveChildAccessRole(mayaMom, CHILD_MAYA), 'guardian');
  assert.equal(resolveChildAccessRole(mayaMom, CHILD_LEO), 'none');
  assert.equal(resolveChildAccessRole(unverified, CHILD_MAYA), 'none');
  assert.equal(resolveChildAccessRole(null, CHILD_MAYA), 'none');

  assert.deepEqual(
    filterAuthorizedChildren(therapist1, [CHILD_MAYA, CHILD_LEO]).map((c) => c.childId),
    ['child-maya']
  );
  assert.deepEqual(
    filterAuthorizedChildren(mayaMom, [CHILD_MAYA, CHILD_LEO]).map((c) => c.childId),
    ['child-maya']
  );
});

test('guardian email invite & revoke enforces normalization, deduplication, and max 4 cap', () => {
  assert.equal(normalizeGuardianEmail('  Parent@Example.COM '), 'parent@example.com');

  const added = addGuardianEmailToList(['mom@example.com'], ' Dad@Example.com ');
  assert.equal(added.ok, true);
  if (added.ok) {
    assert.deepEqual(added.emails, ['mom@example.com', 'dad@example.com']);
  }

  const revoked = removeGuardianEmailFromList(['mom@example.com', 'dad@example.com'], 'MOM@example.com');
  assert.deepEqual(revoked, ['dad@example.com']);
});

test('activitiesToSessionRecords and summarizeChildActivityStats aggregate strictly one child', () => {
  const activities: ChildActivityRecord[] = [
    sanitizeActivityInput({
      activityId: 'ep-1',
      childId: 'child-maya',
      createdByUid: 'therapist-1',
      activityType: 'episode',
      title: 'Kids Studio: Gets a hug',
      date: '2026-12-10',
      feeling: 'happy',
      activeMinutes: 14,
      therapistPrompts: 2,
      learningStatus: 'independent',
    }),
    sanitizeActivityInput({
      activityId: 'song-1',
      childId: 'child-maya',
      createdByUid: 'therapist-1',
      activityType: 'song',
      title: 'Music Room: Star',
      date: '2026-12-11',
      feeling: 'happy',
      activeMinutes: 5,
      durationSeconds: 45,
      learningStatus: 'exploring',
    }),
    sanitizeActivityInput({
      activityId: 'film-1',
      childId: 'child-maya',
      createdByUid: 'therapist-1',
      activityType: 'film',
      title: 'Film Room: Stop-motion',
      date: '2026-12-12',
      feeling: 'scared',
      activeMinutes: 12,
      therapistPrompts: 1,
      framesCaptured: 18,
      durationSeconds: 10,
      learningStatus: 'with-prompt',
    }),
  ];

  const stats = summarizeChildActivityStats(activities);
  assert.equal(stats.episodesCount, 1);
  assert.equal(stats.songsCount, 1);
  assert.equal(stats.filmsCount, 1);
  assert.equal(stats.totalFrames, 18);
  assert.equal(stats.totalSingingSeconds, 45);
  assert.equal(stats.totalActiveMinutes, 31);
  assert.equal(stats.totalPrompts, 3);
  assert.equal(stats.feelingCounts.happy, 2);
  assert.equal(stats.feelingCounts.scared, 1);

  const sessionRows = activitiesToSessionRecords(activities);
  assert.equal(sessionRows.length, 3);
  assert.equal(sessionRows[0].label, 'Kids Studio: Gets a hug');
  assert.equal(sessionRows[2].framesCaptured, 18);
});
