import type { GridFilterModel } from '@mui/x-data-grid';

export type FilterPreset = { label: string; model: GridFilterModel };

export function workFilterPresets(viewer: string): FilterPreset[] {
  return [
    { label: 'All', model: { items: [] } },
    {
      label: 'Assigned to me',
      model: { items: [{ field: 'owner', operator: 'equals', value: viewer }] },
    },
    {
      label: 'Unassigned',
      model: { items: [{ field: 'owner', operator: 'equals', value: 'Unassigned' }] },
    },
    {
      label: 'In progress',
      model: { items: [{ field: 'status', operator: 'equals', value: 'In progress' }] },
    },
    {
      label: 'Urgent',
      model: { items: [{ field: 'priority', operator: 'equals', value: 'Urgent' }] },
    },
  ];
}

export function selectedPreset(model: GridFilterModel, presets: FilterPreset[]) {
  if (model.quickFilterValues?.length) return undefined;
  return presets.find(
    ({ model: preset }) =>
      preset.items.length === model.items.length &&
      preset.items.every((item, index) => {
        const active = model.items[index]!;
        return (
          item.field === active.field &&
          item.operator === active.operator &&
          item.value === active.value
        );
      }),
  )?.label;
}
