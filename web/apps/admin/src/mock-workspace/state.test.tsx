import { act, renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { blankHire } from './hiring';
import { blankReportDraft } from './report-model';
import { MockProvider, useMock } from './state';

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unexpected network request');
    }),
  );
});
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});
function wrapper({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter initialEntries={['/hr/onboarding']}>
      <MockProvider>{children}</MockProvider>
    </MemoryRouter>
  );
}
const draft = { ...blankHire, name: 'Jamie Park', username: 'jamie.park', accepted: true };

it('connects hire creation, per-person setup and batched details without losing state', () => {
  const { result } = renderHook(useMock, { wrapper });
  const initialCount = result.current.employees.length;
  act(() => {
    expect(result.current.createEmployee(draft)).toBeNull();
  });
  expect(result.current.employees).toHaveLength(initialCount + 1);
  const hire = result.current.hires['jamie.park']!;
  expect(result.current.records.find((record) => record.id === hire.recordId)).toMatchObject({
    area: 'HR',
    owner: 'Gavin Fahey',
  });
  const employee = result.current.employees.find((person) => person.username === 'jamie.park')!;
  const originalAvery = result.current.hires['avery.stone'];
  act(() => {
    result.current.updateEmployee({ ...employee, name: 'Jamie Updated' });
    result.current.updateHire({ ...hire, personalEmail: 'jamie@example.com' });
    result.current.setSetup('jamie.park', { ...hire.setup, prepared: true });
  });
  expect(result.current.employees.find((person) => person.username === 'jamie.park')?.name).toBe(
    'Jamie Updated',
  );
  expect(result.current.hires['jamie.park']).toMatchObject({
    personalEmail: 'jamie@example.com',
    setup: { prepared: true },
  });
  expect(result.current.hires['avery.stone']).toEqual(originalAvery);
  act(() => {
    expect(result.current.createEmployee(draft)).toContain('already belongs');
  });
  expect(result.current.employees).toHaveLength(initialCount + 1);
});

it('projects onboarding readiness into directory status without activating incomplete or disabled hires', () => {
  const { result } = renderHook(useMock, { wrapper });
  const person = () => result.current.employees.find((e) => e.username === 'jamie.park')!;
  act(() => {
    result.current.createEmployee({
      ...draft,
      personalEmail: 'jamie@example.com',
      team: 'Engineering',
      title: 'Engineer',
      startLocal: '2026-12-01T09:00',
    });
  });
  expect(person().status).toBe('Preparing');
  act(() => {
    result.current.setSetup('jamie.park', {
      prepared: true,
      completed: 3,
      started: true,
      failed: false,
    });
  });
  expect(person().status).toBe('Preparing');
  act(() => {
    result.current.setSetup('jamie.park', {
      prepared: true,
      completed: 4,
      started: true,
      failed: false,
    });
  });
  expect(person().status).toBe('Active');
  act(() => {
    result.current.setSetup('jamie.park', {
      prepared: true,
      completed: 4,
      started: true,
      failed: true,
    });
  });
  expect(person().status).toBe('Preparing');
  act(() => {
    result.current.updateEmployee({ ...person(), status: 'Disabled' });
    result.current.setSetup('jamie.park', {
      prepared: true,
      completed: 4,
      started: true,
      failed: false,
    });
  });
  expect(person().status).toBe('Disabled');
});

it('retains separate action drafts and resets all offline workflow state', () => {
  const { result } = renderHook(useMock, { wrapper });
  act(() => {
    result.current.setHireDraft(draft);
    result.current.setReportDrafts({
      'owner:RPT-1041': { revision: 1, draft: { ...blankReportDraft(), reason: 'Owner notes' } },
      'moderator:RPT-1041': {
        revision: 1,
        draft: { ...blankReportDraft(), reason: 'Reviewer notes' },
      },
    });
  });
  expect(result.current.reportDrafts['owner:RPT-1041']?.draft.reason).toBe('Owner notes');
  expect(result.current.reportDrafts['moderator:RPT-1041']?.draft.reason).toBe('Reviewer notes');
  act(() => {
    result.current.createEmployee(draft);
  });
  act(() => {
    result.current.reset();
  });
  expect(result.current.hireDraft).toEqual(blankHire);
  expect(result.current.reportDrafts).toEqual({});
  expect(result.current.hires['jamie.park']).toBeUndefined();
  expect(result.current.employees.some((person) => person.username === 'jamie.park')).toBe(false);
});
