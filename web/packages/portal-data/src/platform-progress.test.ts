import { expect, it } from 'vitest';
import { platformProgress, progressFresh } from './platform-progress';
import { progressFixture } from '../../../tests/platform-progress-fixture';
it('projects bounded progress and drops private/unrecognized fields', () => {
  const value = progressFixture();
  expect(platformProgress({ ...value, secret: 'private' })).toEqual(platformProgress(value));
  const result = platformProgress(value);
  expect(result.cleanup.status).toBe('ready');
  expect(result.readiness.status).toBe('ready');
});
it('distinguishes disabled, missing, stale and recovered observations', () => {
  expect(platformProgress(null).cleanup.status).toBe('unavailable');
  expect(platformProgress({ status: 'disabled' }).readiness.status).toBe('disabled');
  const now = Date.now();
  expect(progressFresh(new Date(now - 180001).toISOString(), now)).toBe(false);
  expect(progressFresh(new Date(now + 30001).toISOString(), now)).toBe(false);
  expect(progressFresh(new Date(now).toISOString(), now)).toBe(true);
});
it('isolates failed and malformed sources without turning them into zero', () => {
  const value = progressFixture();
  expect(platformProgress({ ...value, cleanup: { status: 'unavailable' } }).readiness.status).toBe(
    'ready',
  );
  for (const media of [
    { ...value.cleanup.media, count: -1 },
    { ...value.cleanup.media, count: 101 },
    { ...value.cleanup.media, held: 4 },
    { ...value.cleanup.media, limited: true },
    { ...value.cleanup.media, oldest_at: null },
    { ...value.cleanup.media, oldest_at: 'bad' },
  ])
    expect(
      platformProgress({ ...value, cleanup: { ...value.cleanup, media } }).cleanup.status,
    ).toBe('unavailable');
  for (const next of [
    { ...value.readiness.next, issues: ['secret'] },
    { ...value.readiness.next, state: 'healthy' },
    { ...value.readiness.next, phase: 'unknown' },
    { ...value.readiness.next, activated_at: 'bad' },
  ])
    expect(
      platformProgress({ ...value, readiness: { ...value.readiness, next } }).readiness.status,
    ).toBe('unavailable');
  expect(platformProgress(progressFixture()).cleanup.status).toBe('ready');
});
