import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RelatedCaseBrowser } from '../src/review/RelatedCaseBrowser';
import type { RelatedCase } from '../src/review/related-report-history';

beforeEach(() =>
  vi.stubGlobal('fetch', () => {
    throw Error('Unmocked request');
  }),
);
afterEach(() => vi.unstubAllGlobals());
const cases: RelatedCase[] = ['RPT-0001', 'RPT-0002'].map((reference) => ({
  id: reference,
  reference,
  events: [
    {
      id: reference,
      report_id: reference,
      reference,
      kind: 'report',
      at: '2026-12-01T12:00:00Z',
      state: 'pending',
      policy: 'spam_scam',
      action: null,
      severity: null,
      context: {
        actor: null,
        statement: `Complaint ${reference}`,
        reason: null,
        reviewer: null,
        reviewed_at: null,
        decision_id: null,
      },
    },
  ],
}));
const view = (groups: RelatedCase[]) => (
  <MemoryRouter>
    <RelatedCaseBrowser groups={groups} complete />
  </MemoryRouter>
);

it('shows one case, preserves explicit selection through reorder and removes stale details', () => {
  const { rerender } = render(view(cases));
  expect(screen.getByRole('article', { name: 'RPT-0001' })).toBeVisible();
  expect(screen.queryByRole('article', { name: 'RPT-0002' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: /RPT-0002/ }));
  expect(screen.getByRole('article', { name: 'RPT-0002' })).toBeVisible();
  rerender(view([...cases].reverse()));
  expect(screen.getByRole('tab', { name: /RPT-0002/ })).toHaveAttribute('aria-selected', 'true');
  rerender(view([cases[0]!]));
  expect(screen.getByRole('article', { name: 'RPT-0001' })).toBeVisible();
  expect(screen.queryByRole('article', { name: 'RPT-0002' })).not.toBeInTheDocument();
});
it('uses MUI vertical keyboard navigation with labelled panels', () => {
  render(view(cases));
  const first = screen.getByRole('tab', { name: /RPT-0001/ });
  const second = screen.getByRole('tab', { name: /RPT-0002/ });
  first.focus();
  fireEvent.keyDown(first, { key: 'ArrowDown' });
  expect(second).toHaveFocus();
  fireEvent.click(second);
  expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', second.id);
  for (const tab of screen.getAllByRole('tab')) {
    expect(document.getElementById(tab.getAttribute('aria-controls')!)).not.toBeNull();
  }
});
