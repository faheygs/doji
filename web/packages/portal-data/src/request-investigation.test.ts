import { expect, it } from 'vitest';
import { requestInvestigation, investigationCurrent } from './request-investigation';
import { requestInvestigationFixture } from '../../../tests/request-investigation-fixture';
it('validates operation evidence, source age and same-operation recovery without retaining arbitrary fields', () => {
  const at = Date.now(), fixture = requestInvestigationFixture(at), parsed = requestInvestigation(fixture);
  expect(parsed.status).toBe('ready'); expect(investigationCurrent(parsed, at)).toBe(true);
  expect(investigationCurrent(parsed, at + 180001)).toBe(false); expect(investigationCurrent(parsed, at - 30001)).toBe(false);
  expect(requestInvestigation(requestInvestigationFixture(at, false)).history?.[0]?.recovery?.successes).toBe(1);
  expect(requestInvestigation({ status: 'disabled' }).status).toBe('disabled');
  const row = fixture.rows[0]!;
  for (const input of [null, {}, { ...fixture, rows: Array(49).fill(row) }, { ...fixture, rows: [row, row] },
    { ...fixture, rows: [{ ...row, operation: 'private' }] }, { ...fixture, rows: [{ ...row, successes: 10 }] },
    { ...fixture, rows: [{ ...row, stages: [] }] }, { ...fixture, history: Array(26).fill(fixture.history[0]) },
    { ...fixture, history: [{ ...fixture.history[0], operation: 'profile' }] }, { ...fixture, window_end: fixture.window_start }])
    expect(requestInvestigation(input).status).toBe('unavailable');
  expect(requestInvestigation({ ...fixture, status: 'unavailable', failure: 'access_denied' }).failure).toBe('access_denied');
  expect(JSON.stringify(requestInvestigation({ ...fixture, private: 'omit', rows: [{ ...row, private: 'omit' }] }))).not.toContain('omit');
});
