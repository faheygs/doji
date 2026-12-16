import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useCursorPageMeta } from './useCursorPageMeta';

it('retains pagination during page reads, and only confirms the end after a successful result', () => {
  type Page = { items: unknown[]; next_cursor: unknown } | undefined;
  const view = renderHook(
    ({ scope, page, data }: { scope: string; page: number; data: Page }) =>
      useCursorPageMeta(scope, { page, pageSize: 20 }, data),
    { initialProps: { scope: 'all', page: 0, data: undefined as Page } },
  );
  expect(view.result.current.rowCount).toBe(-1);
  view.rerender({
    scope: 'all',
    page: 0,
    data: { items: Array(20), next_cursor: { key: 'next' } },
  });
  const previous = view.result.current;
  view.rerender({ scope: 'all', page: 1, data: undefined });
  expect(view.result.current).toBe(previous);
  expect(view.result.current.paginationMeta.hasNextPage).toBe(true);
  view.rerender({ scope: 'all', page: 1, data: { items: [1], next_cursor: null } });
  expect(view.result.current.rowCount).toBe(21);
  view.rerender({ scope: 'all', page: 0, data: undefined });
  expect(view.result.current.rowCount).toBe(21);
  view.rerender({ scope: 'new-filter-or-identity', page: 0, data: undefined });
  expect(view.result.current.rowCount).toBe(-1);
});
