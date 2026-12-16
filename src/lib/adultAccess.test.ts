import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessTherapistNotes,
  canDeleteEpisode,
  canManageChild,
  canReadChild,
  canReadEpisodes,
  canWriteEpisode,
  createAdultMathChallenge,
  resolveViewerRoleForChild,
  verifyAdultMathAnswer,
  type ChildProfile,
} from './adultAccessTypes.ts';
import {
  generateResetCode,
  hashPassword,
  hashResetCode,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './adultAuthCrypto.ts';

const sampleChild: ChildProfile = {
  childId: 'child-sunny-1',
  nickname: 'Sunny',
  avatar: 'owl',
  avatarFeeling: 'happy',
  parentId: 'parent-a',
  parentName: 'Priya',
  therapistIds: ['therapist-1'],
  linkedTherapists: [{ id: 'therapist-1', email: 'dr.arjun@example.com', displayName: 'Dr. Arjun' }],
  consentRecorded: true,
  consentDate: '2026-12-15',
  allowFrontCamera: false,
  volumeLimit: 0.7,
  createdAtMs: 1700000000000,
};

test('server permission rules enforce strict parent & assigned-therapist isolation', () => {
  const parentA = { id: 'parent-a', role: 'parent' as const };
  const parentB = { id: 'parent-b', role: 'parent' as const };
  const assignedTherapist = { id: 'therapist-1', role: 'therapist' as const };
  const otherTherapist = { id: 'therapist-2', role: 'therapist' as const };

  // Parent A owns Sunny
  assert.equal(resolveViewerRoleForChild(parentA, sampleChild), 'parent');
  assert.equal(canReadChild(parentA, sampleChild), true);
  assert.equal(canManageChild(parentA, sampleChild), true);
  assert.equal(canReadEpisodes(parentA, sampleChild), true);
  assert.equal(canWriteEpisode(parentA, sampleChild, 'episode'), true);
  assert.equal(canWriteEpisode(parentA, sampleChild, 'session'), false);
  // Parent CANNOT read therapist-only private notes
  assert.equal(canAccessTherapistNotes(parentA, sampleChild), false);

  // Parent B cannot read, manage, or write anything for Sunny
  assert.equal(resolveViewerRoleForChild(parentB, sampleChild), 'none');
  assert.equal(canReadChild(parentB, sampleChild), false);
  assert.equal(canManageChild(parentB, sampleChild), false);
  assert.equal(canReadEpisodes(parentB, sampleChild), false);
  assert.equal(canWriteEpisode(parentB, sampleChild, 'episode'), false);
  assert.equal(canAccessTherapistNotes(parentB, sampleChild), false);

  // Assigned Therapist can read Sunny, log sessions, and access therapist-only private notes,
  // but CANNOT delete or manage Parent A's child profile
  assert.equal(resolveViewerRoleForChild(assignedTherapist, sampleChild), 'therapist');
  assert.equal(canReadChild(assignedTherapist, sampleChild), true);
  assert.equal(canManageChild(assignedTherapist, sampleChild), false);
  assert.equal(canReadEpisodes(assignedTherapist, sampleChild), true);
  assert.equal(canWriteEpisode(assignedTherapist, sampleChild, 'session'), true);
  assert.equal(canAccessTherapistNotes(assignedTherapist, sampleChild), true);

  // Unassigned Therapist is completely blocked
  assert.equal(resolveViewerRoleForChild(otherTherapist, sampleChild), 'none');
  assert.equal(canReadChild(otherTherapist, sampleChild), false);
  assert.equal(canReadEpisodes(otherTherapist, sampleChild), false);
  assert.equal(canAccessTherapistNotes(otherTherapist, sampleChild), false);

  // Episode deletion: parent can delete any episode; therapist can delete only their own
  assert.equal(canDeleteEpisode(parentA, sampleChild, { createdByUid: 'therapist-1' }), true);
  assert.equal(canDeleteEpisode(assignedTherapist, sampleChild, { createdByUid: 'therapist-1' }), true);
  assert.equal(canDeleteEpisode(assignedTherapist, sampleChild, { createdByUid: 'parent-a' }), false);
  assert.equal(canDeleteEpisode(otherTherapist, sampleChild, { createdByUid: 'therapist-1' }), false);
});

test('scrypt password hashing produces unique salted hashes and verifies accurately', async () => {
  const hash1 = await hashPassword('SafeStudioPass123!');
  const hash2 = await hashPassword('SafeStudioPass123!');

  assert.notEqual(hash1, hash2);
  assert.equal(await verifyPassword('SafeStudioPass123!', hash1), true);
  assert.equal(await verifyPassword('WrongPass123!', hash1), false);
  assert.equal(await verifyPassword('SafeStudioPass123!', 'malformed-hash'), false);
});

test('HMAC session token signs, verifies, detects tampering, and enforces expiry', () => {
  const token = signSessionToken(
    {
      uid: 'parent-a',
      email: 'priya@example.com',
      role: 'parent',
      displayName: 'Priya',
    },
    { ttlMs: 60_000, secret: 'unit-test-secret' }
  );

  const verified = verifySessionToken(token, { secret: 'unit-test-secret' });
  assert.ok(verified);
  assert.equal(verified.uid, 'parent-a');
  assert.equal(verified.role, 'parent');

  // Tampered token rejected
  assert.equal(verifySessionToken(`${token}x`, { secret: 'unit-test-secret' }), null);
  // Wrong signing secret rejected
  assert.equal(verifySessionToken(token, { secret: 'other-secret' }), null);
  // Expired token rejected
  assert.equal(
    verifySessionToken(token, { secret: 'unit-test-secret', nowMs: Date.now() + 120_000 }),
    null
  );
});

test('password reset code hashes deterministically as a 6-digit code', () => {
  const { code, codeHash } = generateResetCode();
  assert.match(code, /^[0-9]{6}$/);
  assert.equal(hashResetCode(code), codeHash);
  assert.notEqual(hashResetCode('000000'), codeHash);
});

test('Adult Lock math challenge asks for the number right after a + b and validates answers', () => {
  const challenge = createAdultMathChallenge(0); // 7 + 5 -> number right after is 13
  assert.equal(challenge.a, 7);
  assert.equal(challenge.b, 5);
  assert.equal(challenge.expectedAnswer, 13);
  assert.equal(challenge.choices.length, 4);
  assert.ok(challenge.choices.includes(13));
  assert.equal(verifyAdultMathAnswer(challenge, 13), true);
  assert.equal(verifyAdultMathAnswer(challenge, 12), false);
});
