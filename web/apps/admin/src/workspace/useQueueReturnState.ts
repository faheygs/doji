import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { GridPaginationModel } from '@mui/x-data-grid';
type QueueCursor = { value: string; id: string } | null;

type Position = { pagination: GridPaginationModel; cursors: QueueCursor[] };
const initial: Position = { pagination: { page: 0, pageSize: 20 }, cursors: [null] };

/** Browser history keeps a queue's position; a different session cannot reuse it. */
export function useQueueReturnState(sessionScope: string, filterScope: string) {
  const location = useLocation();
  const navigate = useNavigate();
  const saved = (
    location.state as {
      queuePosition?: {
        session: string;
        filter: string;
        value: Position;
      };
    } | null
  )?.queuePosition;
  const value =
    saved?.session === sessionScope &&
    saved.filter === filterScope &&
    [5, 10, 20].includes(saved.value?.pagination?.pageSize) &&
    Number.isSafeInteger(saved.value.pagination.page) &&
    saved.value.pagination.page >= 0 &&
    Array.isArray(saved.value.cursors) &&
    saved.value.cursors.length > saved.value.pagination.page &&
    saved.value.cursors[0] === null &&
    saved.value.cursors.every((cursor, index) =>
      index === 0
        ? cursor === null
        : !!cursor &&
          typeof cursor.value === 'string' &&
          cursor.value.length <= 500 &&
          /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(cursor.id),
    )
      ? saved.value
      : initial;
  const returnState = useMemo(
    () => ({ queuePosition: { session: sessionScope, filter: filterScope, value } }),
    [sessionScope, filterScope, value],
  );
  return {
    ...value,
    returnState,
    setPosition(next: Position) {
      void navigate(location.pathname + location.search, {
        replace: true,
        state: { queuePosition: { session: sessionScope, filter: filterScope, value: next } },
      });
    },
  };
}
