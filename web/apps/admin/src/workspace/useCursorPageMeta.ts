import { useMemo, useRef } from 'react';
import type { GridPaginationModel } from '@mui/x-data-grid';

/** Keep MUI's last known pagination metadata during a read, never infer zero from loading. */
export function useCursorPageMeta(
  scope: string,
  page: GridPaginationModel,
  data: { items: readonly unknown[]; next_cursor: unknown } | undefined,
) {
  const previous = useRef({ scope, rowCount: -1, paginationMeta: { hasNextPage: true } });
  return useMemo(() => {
    if (previous.current.scope !== scope) {
      previous.current = { scope, rowCount: -1, paginationMeta: { hasNextPage: true } };
    }
    if (data) {
      previous.current = {
        scope,
        rowCount: data.next_cursor ? -1 : page.page * page.pageSize + data.items.length,
        paginationMeta: { hasNextPage: !!data.next_cursor },
      };
    }
    return previous.current;
  }, [scope, page.page, page.pageSize, data]);
}
