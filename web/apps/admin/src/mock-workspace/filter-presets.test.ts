import { expect, it } from 'vitest';
import { selectedPreset, workFilterPresets } from './filter-presets';

it('uses one native criterion per preset and resolves the current viewer', () => {
  const presets = workFilterPresets('Gavin Fahey');
  expect(presets.map((p) => p.label)).toEqual([
    'All',
    'Assigned to me',
    'Unassigned',
    'In progress',
    'Urgent',
  ]);
  expect(presets.map((p) => p.model.items.length)).toEqual([0, 1, 1, 1, 1]);
  expect(presets[1]!.model.items[0]).toEqual({
    field: 'owner',
    operator: 'equals',
    value: 'Gavin Fahey',
  });
  expect(workFilterPresets('Jordan Lee')[1]!.model.items[0]!.value).toBe('Jordan Lee');
  for (const preset of presets) expect(selectedPreset(preset.model, presets)).toBe(preset.label);
});

it('matches column-menu state without relying on generated item ids', () => {
  const presets = workFilterPresets('Gavin Fahey');
  expect(
    selectedPreset(
      { items: [{ id: 42, field: 'status', operator: 'equals', value: 'In progress' }] },
      presets,
    ),
  ).toBe('In progress');
  expect(
    selectedPreset(
      { items: [{ field: 'status', operator: 'contains', value: 'In progress' }] },
      presets,
    ),
  ).toBeUndefined();
  expect(
    selectedPreset(
      { items: [{ field: 'status', operator: 'equals', value: 'Resolved' }] },
      presets,
    ),
  ).toBeUndefined();
  expect(
    selectedPreset({ items: [{ field: 'title', operator: 'contains' }] }, presets),
  ).toBeUndefined();
  expect(selectedPreset({ items: [], quickFilterValues: ['report'] }, presets)).toBeUndefined();
  expect(selectedPreset({ items: [] }, presets)).toBe('All');
});
