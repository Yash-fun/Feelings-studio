import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getHrefForView,
  getPageSeoMeta,
  getPathForView,
  getRouterBasePrefix,
  normalizePathname,
  resolveAppAssetPath,
  resolveViewFromPath,
} from './routing';
import type { AppView } from '../types/studio';

test('resolveViewFromPath maps known routes and sends unknown paths to not-found', () => {
  assert.equal(resolveViewFromPath('/'), 'landing');
  assert.equal(resolveViewFromPath('/kids-studio'), 'kid-studio');
  assert.equal(resolveViewFromPath('/kids-studio/'), 'kid-studio');
  assert.equal(resolveViewFromPath('/play-learn'), 'play-learn');
  assert.equal(resolveViewFromPath('/music-room'), 'music-room');
  assert.equal(resolveViewFromPath('/film-room'), 'film-room');
  assert.equal(resolveViewFromPath('/camera-studio'), 'studio');
  assert.equal(resolveViewFromPath('/gallery'), 'gallery');
  assert.equal(resolveViewFromPath('/therapist'), 'therapist');
  assert.equal(resolveViewFromPath('/workspace'), 'workspace');
  assert.equal(resolveViewFromPath('/does-not-exist'), 'not-found');
  assert.equal(resolveViewFromPath('/broken/link/404'), 'not-found');
});

test('subpath base prefixes and relative assets resolve cleanly for GitHub Pages hosting', () => {
  assert.equal(getRouterBasePrefix('./', 'http://localhost:3000/src/lib/routing.ts'), '');
  assert.equal(
    getRouterBasePrefix('./', 'https://example.github.io/feelings-studio/assets/index-123.js'),
    '/feelings-studio'
  );
  assert.equal(getRouterBasePrefix('/', ''), '');
  assert.equal(getRouterBasePrefix('/feelings-studio/', ''), '/feelings-studio');

  assert.equal(resolveViewFromPath('/feelings-studio/', '/feelings-studio'), 'landing');
  assert.equal(resolveViewFromPath('/feelings-studio/play-learn', '/feelings-studio'), 'play-learn');
  assert.equal(getHrefForView('play-learn', '/feelings-studio'), '/feelings-studio/play-learn');
  assert.equal(getHrefForView('landing', '/feelings-studio'), '/feelings-studio/');

  assert.equal(resolveAppAssetPath('/favicon.svg', './', ''), './favicon.svg');
  assert.equal(resolveAppAssetPath('/favicon.svg', './', '/feelings-studio'), '/feelings-studio/favicon.svg');
  assert.equal(resolveAppAssetPath('/favicon.svg', '/feelings-studio/', '/feelings-studio'), '/feelings-studio/favicon.svg');
  assert.equal(resolveAppAssetPath('/src/assets/images/hero.jpg', './', ''), './src/assets/images/hero.jpg');
});

test('getPathForView and normalizePathname round-trip cleanly', () => {
  assert.equal(normalizePathname(''), '/');
  assert.equal(normalizePathname('/gallery///'), '/gallery');
  assert.equal(resolveViewFromPath(getPathForView('landing')), 'landing');
  assert.equal(resolveViewFromPath(getPathForView('kid-studio')), 'kid-studio');
  assert.equal(resolveViewFromPath(getPathForView('play-learn')), 'play-learn');
  assert.equal(resolveViewFromPath(getPathForView('music-room')), 'music-room');
  assert.equal(resolveViewFromPath(getPathForView('film-room')), 'film-room');
  assert.equal(resolveViewFromPath(getPathForView('studio')), 'studio');
  assert.equal(resolveViewFromPath(getPathForView('gallery')), 'gallery');
  assert.equal(resolveViewFromPath(getPathForView('therapist')), 'therapist');
  assert.equal(resolveViewFromPath(getPathForView('workspace')), 'workspace');
});

test('getPageSeoMeta provides concise branded titles and descriptions for every view', () => {
  const views: AppView[] = [
    'landing',
    'kid-studio',
    'play-learn',
    'music-room',
    'film-room',
    'studio',
    'gallery',
    'therapist',
    'workspace',
    'not-found',
  ];
  for (const view of views) {
    const meta = getPageSeoMeta(view);
    assert.ok(meta.title.includes('Feelings Studio'), `${view} title must include brand name`);
    assert.ok(meta.title.length >= 25 && meta.title.length <= 65, `${view} title length should be concise`);
    assert.ok(
      meta.description.length >= 100 && meta.description.length <= 165,
      `${view} description should fit search snippet guidelines`
    );
  }
});
