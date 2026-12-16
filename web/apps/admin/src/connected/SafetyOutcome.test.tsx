import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { safetyRecord } from '@doji/portal-data/safety-record';
import { safetyFixture, safetyId } from '../../../../tests/safety-fixture';
import { SafetyOutcome } from './SafetyOutcome';

beforeEach(() =>
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unexpected network');
    }),
  ),
);
afterEach(() => vi.unstubAllGlobals());

it('offers an explicit identical retry even when a newer record is read-only', () => {
  const controller = {
    getSnapshot: () => ({ operator: { capabilities: {} } }),
  } as unknown as EmployeeSessionController;
  const command = {
    busy: false,
    uncertain: true,
    blocked: false,
    message: 'Unconfirmed action',
    submit: vi.fn(async () => true as const),
    refreshed: vi.fn(() => false),
  };
  render(
    <SafetyOutcome
      controller={controller}
      item={{ ...safetyRecord(safetyFixture(), safetyId), canWrite: false }}
      fetching={false}
      refresh={vi.fn()}
      command={command}
    />,
  );
  expect(screen.getByText('You have read-only access to this case.')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Retry same action' }));
  expect(command.submit).toHaveBeenCalledWith();
  expect(command.submit).toHaveBeenCalledTimes(1);
  expect(fetch).not.toHaveBeenCalled();
});
