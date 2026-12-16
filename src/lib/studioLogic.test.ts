import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateClipDurationSeconds,
  computeTherapistAnalytics,
  duplicateFrameAtIndex,
  filterEpisodes,
  formatSessionsToCsv,
  generateDeterministicQrMatrix,
  removeFrameAtIndex,
  validateEpisodeSave,
  validateManualSession,
} from './studioLogic';
import type { EpisodeMetadata, SessionMetricRecord } from '../types/studio';

test('calculateClipDurationSeconds handles valid and edge inputs', () => {
  assert.equal(calculateClipDurationSeconds(21, 7), 3);
  assert.equal(calculateClipDurationSeconds(16, 8), 2);
  assert.equal(calculateClipDurationSeconds(0, 7), 0);
  assert.equal(calculateClipDurationSeconds(10, 0), 0);
});

test('timeline frame duplicate and remove keep immutability and bounds', () => {
  const frames = ['f1', 'f2', 'f3'];
  assert.deepEqual(duplicateFrameAtIndex(frames, 1), ['f1', 'f2', 'f2', 'f3']);
  assert.deepEqual(removeFrameAtIndex(frames, 0), ['f2', 'f3']);
  assert.deepEqual(removeFrameAtIndex(frames, 99), ['f1', 'f2', 'f3']);
});

test('validateEpisodeSave enforces consent, initials, title, character, and minimum frames', () => {
  const invalid = validateEpisodeSave({
    title: '  ',
    characterName: '',
    frameCount: 1,
    guardianConsent: false,
    guardianInitials: '',
  });
  assert.equal(invalid.valid, false);
  assert.equal(invalid.errors.length, 4);

  const missingInitials = validateEpisodeSave({
    title: 'Sunny Jump',
    characterName: 'Milo',
    frameCount: 8,
    guardianConsent: true,
    guardianInitials: ' ',
  });
  assert.equal(missingInitials.valid, false);
  assert.equal(missingInitials.errors.length, 1);

  const valid = validateEpisodeSave({
    title: 'Sunny Jump',
    characterName: 'Milo',
    frameCount: 8,
    guardianConsent: true,
    guardianInitials: 'A.P.',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.errors.length, 0);
});

test('validateManualSession rejects empty labels or out-of-range numbers', () => {
  const bad = validateManualSession({
    label: '',
    date: '',
    activeMinutes: 0,
    therapistPrompts: -1,
    framesCaptured: -5,
  });
  assert.equal(bad.valid, false);
  assert.equal(bad.errors.length, 5);

  const good = validateManualSession({
    label: 'Session 5 — Bridge',
    date: '2026-12-15',
    activeMinutes: 22,
    therapistPrompts: 3,
    framesCaptured: 18,
  });
  assert.equal(good.valid, true);
});

test('computeTherapistAnalytics separates baseline vs pilot and engagement vs learning', () => {
  const records: SessionMetricRecord[] = [
    {
      id: 'b1',
      date: '2026-11-10',
      label: 'Baseline 1',
      phase: 'baseline',
      activeMinutes: 10,
      therapistPrompts: 10,
      framesCaptured: 0,
      clipsCompleted: 0,
      feelingTagged: 'sad',
      learningStatus: 'exploring',
      notes: 'Free play baseline',
    },
    {
      id: 'p1',
      date: '2026-11-20',
      label: 'Pilot 1',
      phase: 'pilot',
      activeMinutes: 20,
      therapistPrompts: 6,
      framesCaptured: 18,
      clipsCompleted: 1,
      feelingTagged: 'happy',
      learningStatus: 'with-prompt',
      notes: 'Engaged well, needed prompt to name feeling',
    },
    {
      id: 'p2',
      date: '2026-11-27',
      label: 'Pilot 2',
      phase: 'pilot',
      activeMinutes: 24,
      therapistPrompts: 4,
      framesCaptured: 22,
      clipsCompleted: 1,
      feelingTagged: 'happy',
      learningStatus: 'independent',
      notes: 'Named feeling right away',
    },
  ];

  const summary = computeTherapistAnalytics(records);
  assert.equal(summary.avgActiveMinutesBaseline, 10);
  assert.equal(summary.avgActiveMinutesPilot, 22);
  assert.equal(summary.timeOnTaskGainPercent, 120);
  assert.equal(summary.avgPromptsBaseline, 10);
  assert.equal(summary.avgPromptsPilot, 5);
  assert.equal(summary.promptReductionPercent, 50);
  assert.equal(summary.totalFramesCaptured, 40);
  assert.equal(summary.totalClipsCompleted, 2);
  assert.equal(summary.independentNamingRate, 50);
  assert.equal(summary.engagedButStillLearningCount, 1);
  assert.equal(summary.emotionCounts.happy, 2);
  assert.equal(summary.emotionCounts.sad, 1);
});

test('filterEpisodes filters accurately by feeling and template', () => {
  const eps: EpisodeMetadata[] = [
    {
      id: 'e1',
      seriesTitle: 'Our Feelings, Season 1',
      episodeNumber: 1,
      title: 'Ep 1',
      characterName: 'Pip',
      feeling: 'happy',
      role: 'builder',
      template: 'happy-day',
      storyPrompt: 'Gets a hug',
      backdropId: 'sunlight',
      fps: 7,
      frameCount: 12,
      moodSound: 'marimba',
      hasVoiceOver: false,
      reflectionNote: 'Smiling',
      learningStatus: 'independent',
      activeMinutes: 18,
      therapistPrompts: 4,
      guardianConsent: true,
      guardianInitials: 'M.K.',
      createdAt: '2026-12-01',
      thumbnailDataUrl: '',
    },
    {
      id: 'e2',
      seriesTitle: 'Our Feelings, Season 1',
      episodeNumber: 2,
      title: 'Ep 2',
      characterName: 'Bramble',
      feeling: 'scared',
      role: 'camera',
      template: 'bad-day',
      storyPrompt: 'Loud noise',
      backdropId: 'lavender',
      fps: 7,
      frameCount: 15,
      moodSound: 'quiet-tiptoe',
      hasVoiceOver: false,
      reflectionNote: 'Hiding',
      learningStatus: 'with-prompt',
      activeMinutes: 20,
      therapistPrompts: 5,
      guardianConsent: true,
      guardianInitials: 'M.K.',
      createdAt: '2026-12-05',
      thumbnailDataUrl: '',
    },
  ];

  assert.equal(filterEpisodes(eps, 'all', 'all').length, 2);
  assert.equal(filterEpisodes(eps, 'scared', 'all').length, 1);
  assert.equal(filterEpisodes(eps, 'happy', 'bad-day').length, 0);
});

test('formatSessionsToCsv escapes commas, quotes, and spreadsheet formula prefixes', () => {
  const csv = formatSessionsToCsv([
    {
      id: 's1',
      date: '2026-12-10',
      label: 'Pilot, Episode 1',
      phase: 'pilot',
      activeMinutes: 19,
      therapistPrompts: 3,
      framesCaptured: 16,
      clipsCompleted: 1,
      feelingTagged: 'happy',
      learningStatus: 'independent',
      notes: 'Child said "happy jump"',
    },
    {
      id: 's2',
      date: '2026-12-11',
      label: '=HYPERLINK("https://evil.example","click")',
      phase: 'pilot',
      activeMinutes: 15,
      therapistPrompts: 2,
      framesCaptured: 12,
      clipsCompleted: 1,
      feelingTagged: 'sad',
      learningStatus: 'exploring',
      notes: '+SUM(A1:A5)',
    },
  ]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[1].includes('"Pilot, Episode 1"'));
  assert.ok(lines[1].includes('"Child said ""happy jump"""'));
  assert.ok(lines[2].includes(`"'=HYPERLINK(""https://evil.example"",""click"")"`));
  assert.ok(lines[2].includes(`'+SUM(A1:A5)`));
});

test('generateDeterministicQrMatrix builds a reproducible 21x21 matrix with finder squares', () => {
  const m1 = generateDeterministicQrMatrix('feelings-studio://episode/ep-1');
  const m2 = generateDeterministicQrMatrix('feelings-studio://episode/ep-1');
  assert.equal(m1.length, 21);
  assert.equal(m1[0].length, 21);
  assert.deepEqual(m1, m2);
  // Top-left finder corner must be filled
  assert.equal(m1[0][0], true);
  assert.equal(m1[3][3], true);
});
