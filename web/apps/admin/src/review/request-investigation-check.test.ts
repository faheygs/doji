import { expect, it } from 'vitest';
import { requestInvestigation } from '../../../../packages/portal-data/src/request-investigation';
import { requestInvestigationFixture } from '../../../../tests/request-investigation-fixture';
import { requestInvestigationCheck } from './request-investigation-check';

const now = Date.parse('2027-01-01T12:00:00Z');
it('links current failure evidence to investigation and preserves unresolved history without traffic', () => {
  const data = requestInvestigationFixture(now);
  expect(requestInvestigationCheck(requestInvestigation(data), now)).toMatchObject({ state: 'watch', label: 'Needs review', section: 3, action: 'Investigate requests' });
  expect(requestInvestigationCheck(requestInvestigation({ ...data, rows: [] }), now)).toMatchObject({ state: 'watch', label: 'No recovery observed' });
  const other = requestInvestigationFixture(now, false);
  expect(requestInvestigationCheck(requestInvestigation({ ...data, rows: [{ ...other.rows[0], operation: 'profile' }] }), now).state).toBe('watch');
});
it('keeps stale, unavailable, disabled and empty evidence unknown', () => {
  const data = requestInvestigationFixture(now, false);
  for (const input of [undefined, { status: 'disabled' }, { ...data, status: 'unavailable' }, requestInvestigationFixture(now - 181000, false)]) {
    expect(requestInvestigationCheck(requestInvestigation(input), now).state).toBe('unknown');
  }
  expect(requestInvestigationCheck(requestInvestigation({ ...data, rows: [], history: [] }), now).state).toBe('unknown');
  expect(requestInvestigationCheck(requestInvestigation({ ...data, rows: [{ ...data.rows[0], successes: 0, unknown: 1 }] }), now).state).toBe('unknown');
});
it('shows measured recovery while retaining slow and delayed-wake problems', () => {
  const data = requestInvestigationFixture(now, false);
  expect(requestInvestigationCheck(requestInvestigation(data), now)).toMatchObject({ state: 'healthy', label: 'No problems observed' });
  for (const changed of [{ total_ms: 1500, max_ms: 1500 }, { relay_delays: 1 }]) {
    expect(requestInvestigationCheck(requestInvestigation({ ...data, rows: [{ ...data.rows[0], ...changed }] }), now).state).toBe('watch');
  }
});
