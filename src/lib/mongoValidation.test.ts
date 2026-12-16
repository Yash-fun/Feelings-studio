import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidMongoUriFormat,
  parseCreateActivityBody,
  parseCreateChildBody,
  parseGuardianEmailList,
  parseSafeId,
  parseUpdateSettingsBody,
  parseUserAccountBody,
} from './mongoValidation';

test('parseSafeId rejects NoSQL operator objects, traversal, and oversized IDs', () => {
  assert.equal(parseSafeId('child-123_abc'), 'child-123_abc');
  assert.equal(parseSafeId({ $ne: '' }), null);
  assert.equal(parseSafeId({ $gt: '' }), null);
  assert.equal(parseSafeId('$where'), null);
  assert.equal(parseSafeId('../etc/passwd'), null);
  assert.equal(parseSafeId('a'.repeat(129)), null);
  assert.equal(parseSafeId(''), null);
});

test('parseCreateChildBody validates nickname, feeling, and blocks NoSQL injection payloads', () => {
  const valid = parseCreateChildBody({
    nickname: '  Maya K. ',
    avatarFeeling: 'happy',
    guardianEmails: ['Parent@Example.COM'],
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.nickname, 'Maya K.');
    assert.deepEqual(valid.data.guardianEmails, ['parent@example.com']);
  }

  const nosqlNick = parseCreateChildBody({ nickname: { $ne: null } });
  assert.equal(nosqlNick.ok, false);

  const nosqlEmail = parseGuardianEmailList([{ $regex: '.*' }]);
  assert.equal(nosqlEmail.ok, false);

  const tooMany = parseGuardianEmailList([
    'a@example.com',
    'b@example.com',
    'c@example.com',
    'd@example.com',
    'e@example.com',
  ]);
  assert.equal(tooMany.ok, false);
});

test('parseUpdateSettingsBody and parseUserAccountBody enforce strict primitive types', () => {
  const badSettings = parseUpdateSettingsBody({
    parentConsent: 'true',
    allowFrontCamera: false,
    volumeLimit: 0.7,
  });
  assert.equal(badSettings.ok, false);

  const clamped = parseUpdateSettingsBody({
    parentConsent: true,
    allowFrontCamera: false,
    volumeLimit: 5,
  });
  assert.equal(clamped.ok, true);
  if (clamped.ok) {
    assert.equal(clamped.data.volumeLimit, 1.0);
  }

  const badAccount = parseUserAccountBody({ accountType: { $ne: 'guardian' } }, 'Dr. Lee');
  assert.equal(badAccount.ok, false);
});

test('parseCreateActivityBody sets callerUid authoritatively and clamps numeric bounds', () => {
  const parsed = parseCreateActivityBody(
    {
      activityType: 'episode',
      title: 'Kids Studio: Gets a hug',
      feeling: 'happy',
      activeMinutes: 999,
      therapistPrompts: -4,
      framesCaptured: 24,
      createdByUid: 'spoofed-attacker-uid',
    },
    'child-1',
    'verified-therapist-uid'
  );
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.data.createdByUid, 'verified-therapist-uid');
    assert.equal(parsed.data.childId, 'child-1');
    assert.equal(parsed.data.activeMinutes, 240);
    assert.equal(parsed.data.therapistPrompts, 0);
  }

  assert.equal(isValidMongoUriFormat('mongodb+srv://user:pass@cluster.mongodb.net/db'), true);
  assert.equal(isValidMongoUriFormat('mongodb://127.0.0.1:27017/feelings'), true);
  assert.equal(isValidMongoUriFormat('http://example.com'), false);
  assert.equal(isValidMongoUriFormat(''), false);
});
