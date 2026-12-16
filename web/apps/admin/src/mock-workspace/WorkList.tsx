import { useLocation } from 'react-router-dom';
import { useMemo } from 'react';
import { Stack } from '@mui/material';
import { workView, inWorkView } from './work-view';
import { useMock } from './state';
import { Heading } from './Patterns';
import { RecordGrid } from './RecordGrid';
import { workColumns, workColumnVisibility } from './work-columns';
import { workFilterPresets } from './filter-presets';

export function WorkList() {
  const { visibleRecords, viewer, persona } = useMock();
  const { pathname } = useLocation();
  const view = useMemo(() => workView(pathname), [pathname]);
  const presets = useMemo(
    () =>
      workFilterPresets(viewer.name).filter(
        (preset) => !view.mine || !['Assigned to me', 'Unassigned'].includes(preset.label),
      ),
    [viewer.name, view.mine],
  );
  const initialVisibility = useMemo(
    () => workColumnVisibility(view.mine, Boolean(view.type)),
    [view.mine, view.type],
  );
  const rows = useMemo(
    () =>
      visibleRecords
        .filter((record) => inWorkView(record, view, viewer.name))
        .map((record) => ({ ...record, href: view.path + '/' + record.id })),
    [visibleRecords, view, viewer.name],
  );
  return (
    <Stack data-table-page spacing={3}>
      <Heading
        title={view.title || 'All records'}
        description="Review, assign and follow through. Completed work stays in this same view."
      />
      <RecordGrid
        key={pathname + persona}
        rows={rows}
        columns={workColumns}
        label="Work records"
        presets={presets}
        initialVisibility={initialVisibility}
      />
    </Stack>
  );
}
