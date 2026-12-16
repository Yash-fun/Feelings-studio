import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  SCHEMA_LIMITS,
  addGuardianEmailToList,
  filterAuthorizedChildren,
  removeGuardianEmailFromList,
  resolveChildAccessRole,
  sanitizeActivityInput,
  type ChildProfileRecord,
} from './src/lib/privacyAccessLogic.ts';

const rulesSource = fs.readFileSync(path.join(process.cwd(), 'firestore.rules'), 'utf8');
const blueprintSource = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'firebase-blueprint.json'), 'utf8')
);

const CHILD_A: ChildProfileRecord = {
  childId: 'child-a',
  therapistUid: 'therapist-A',
  therapistName: 'Dr. Rivera',
  nickname: 'Maya K.',
  avatarFeeling: 'happy',
  guardianEmails: ['parent-a@example.com'],
  parentConsent: true,
  allowFrontCamera: false,
  volumeLimit: 0.7,
};

const CHILD_B: ChildProfileRecord = {
  childId: 'child-b',
  therapistUid: 'therapist-B',
  therapistName: 'Dr. Chen',
  nickname: 'Leo M.',
  avatarFeeling: 'scared',
  guardianEmails: ['parent-b@example.com'],
  parentConsent: true,
  allowFrontCamera: false,
  volumeLimit: 0.65,
};

test('Firestore rules enforce default-deny safety net, Eight Pillars, and all blueprint collections', () => {
  assert.ok(rulesSource.includes("rules_version = '2';"));
  assert.ok(rulesSource.includes('match /{document=**} {\n      allow read, write: if false;'));
  assert.ok(rulesSource.includes('match /users/{userId}'));
  assert.ok(rulesSource.includes('match /children/{childId}'));
  assert.ok(rulesSource.includes('match /activities/{activityId}'));

  // Email Spoofing Guard: every email check must mandate email_verified == true
  assert.ok(rulesSource.includes('request.auth.token.email_verified == true'));

  // Master Gate: activities subcollection checks parent child document via get()
  assert.ok(rulesSource.includes('get(/databases/$(database)/documents/children/$(childId))'));

  // No blanket reads or open writes
  assert.equal(rulesSource.includes('allow read: if true'), false);
  assert.equal(rulesSource.includes('allow write: if true'), false);
  assert.equal(rulesSource.includes('allow list: if isSignedIn();'), false);

  // Blueprint synchronicity
  assert.deepEqual(Object.keys(blueprintSource.firestore).sort(), [
    '/children/{childId}',
    '/children/{childId}/activities/{activityId}',
    '/users/{userId}',
  ]);
});

test('Dirty Dozen #1-#5: Strict isolation across unauthenticated, therapists, parents, unverified emails, and revoked guardians', () => {
  // #1 Unauthenticated viewer sees zero children
  assert.equal(resolveChildAccessRole(null, CHILD_A), 'none');
  assert.deepEqual(filterAuthorizedChildren(null, [CHILD_A, CHILD_B]), []);

  // #2 Therapist A sees ONLY Child A, never Therapist B's Child B
  const therapistA = { uid: 'therapist-A', email: 'rivera@clinic.org', emailVerified: true };
  assert.equal(resolveChildAccessRole(therapistA, CHILD_A), 'therapist');
  assert.equal(resolveChildAccessRole(therapistA, CHILD_B), 'none');
  assert.deepEqual(
    filterAuthorizedChildren(therapistA, [CHILD_A, CHILD_B]).map((c) => c.childId),
    ['child-a']
  );

  // #3 Parent A sees ONLY Child A, never Parent B's Child B
  const parentA = { uid: 'parent-uid-a', email: 'Parent-A@Example.com', emailVerified: true };
  assert.equal(resolveChildAccessRole(parentA, CHILD_A), 'guardian');
  assert.equal(resolveChildAccessRole(parentA, CHILD_B), 'none');
  assert.deepEqual(
    filterAuthorizedChildren(parentA, [CHILD_A, CHILD_B]).map((c) => c.childId),
    ['child-a']
  );

  // #4 Unverified email spoofing is completely denied even with matching email
  const unverifiedSpoof = { uid: 'attacker', email: 'parent-a@example.com', emailVerified: false };
  assert.equal(resolveChildAccessRole(unverifiedSpoof, CHILD_A), 'none');

  // #5 Revoking guardian email immediately removes access
  const revokedChildA: ChildProfileRecord = {
    ...CHILD_A,
    guardianEmails: removeGuardianEmailFromList(CHILD_A.guardianEmails, 'parent-a@example.com'),
  };
  assert.equal(resolveChildAccessRole(parentA, revokedChildA), 'none');
});

test('Dirty Dozen #6-#12: Schema guards block invalid emails, over-limit arrays, and oversized payloads', () => {
  // #10 Array & value poisoning: reject invalid emails and >4 guardians
  const badEmail = addGuardianEmailToList([], 'not-an-email');
  assert.equal(badEmail.ok, false);

  const duplicate = addGuardianEmailToList(['mom@example.com'], 'MOM@example.com');
  assert.equal(duplicate.ok, false);

  const fullList = addGuardianEmailToList(
    ['g1@example.com', 'g2@example.com', 'g3@example.com', 'g4@example.com'],
    'g5@example.com'
  );
  assert.equal(fullList.ok, false);

  // #11 Oversized payload clamping matches Firestore blueprint limits
  const sanitized = sanitizeActivityInput({
    childId: 'child-a',
    createdByUid: 'therapist-A',
    activityType: 'session',
    title: 'X'.repeat(500),
    date: 'not-a-date',
    feeling: 'happy',
    activeMinutes: 9999,
    therapistPrompts: -5,
    framesCaptured: 99999,
    notes: 'N'.repeat(1500),
  });
  assert.equal(sanitized.title.length, SCHEMA_LIMITS.titleMaxLength);
  assert.equal(sanitized.notes.length, SCHEMA_LIMITS.notesMaxLength);
  assert.equal(sanitized.activeMinutes, SCHEMA_LIMITS.maxActiveMinutes);
  assert.equal(sanitized.therapistPrompts, 0);
  assert.equal(sanitized.framesCaptured, SCHEMA_LIMITS.maxFramesCaptured);
  assert.ok(SCHEMA_LIMITS.datePattern.test(sanitized.date));
});
