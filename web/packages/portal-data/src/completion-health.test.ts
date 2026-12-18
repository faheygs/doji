import { expect, it } from 'vitest';
import { completionHealth } from './completion-health';
import { completionFixture } from '../../../tests/completion-health-fixture';

it('keeps only bounded aggregate evidence and distinguishes unknown sources', () => {
  const fixture = completionFixture();
  expect(completionHealth({ ...fixture, private: 'discard' })).toEqual(completionHealth(fixture));
  for (const status of ['disabled', 'unsupported', 'unavailable'])
    expect(completionHealth({ status }).status).toBe(status);
  expect(completionHealth({ status: 'empty', observed_at: fixture.observed_at }).status).toBe(
    'empty',
  );
  expect(completionHealth(null).status).toBe('unavailable');
});
it('rejects invalid, inconsistent and unbounded readings without presenting zero', () => {
  for (const patch of [
    { checked: 101 },
    { matched: -1 },
    { matched: 1.5 },
    { invalid: 3 },
    { missing: 1 },
    { limited: true },
    { limited: 'true' },
    { sparks: 41 },
    { sparks: 2001 },
    { policy: 'new' },
    { event_id: 'private' },
    { observed_at: 'bad' },
    { failed_at: 'bad' },
    { recovered_at: new Date().toISOString() },
    { observed_at: 'a'.repeat(51) },
    { failed_at: '2026-12-18', recovered_at: '2026-12-17' },
  ])
    expect(completionHealth({ ...completionFixture(), ...patch }).status).toBe('unavailable');
});
