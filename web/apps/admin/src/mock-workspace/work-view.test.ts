import { describe, expect, it } from 'vitest';
import { initialRecords } from './model';
import { attentionRecords, inWorkView, workView } from './work-view';
import { workColumnVisibility } from './work-columns';

describe('moderation page scope', () => {
  it('keeps record types independent of default column visibility', () => {
    expect(initialRecords.every((record) => Boolean(record.type))).toBe(true);
    expect(workColumnVisibility(true, false)).toEqual({ type: true, owner: false, summary: false });
    expect(workColumnVisibility(false, true)).toEqual({ type: false, owner: true, summary: false });
  });
  it('uses dedicated pages without excluding completed records', () => {
    for (const [path, ids] of [
      ['/moderation/my-work', ['SAFE-1042', 'DJ-237']],
      ['/moderation/reports', ['RPT-1041', 'RPT-1038']],
      ['/moderation/removal-requests', ['SAFE-1042']],
      ['/moderation/submitted-dojis/DJ-238', ['DJ-238', 'DJ-237']],
    ] as const) {
      const records = initialRecords.filter((r) => ['Reports', 'Submitted Dojis'].includes(r.area));
      expect(
        records.filter((r) => inWorkView(r, workView(path), 'Gavin Fahey')).map((r) => r.id),
      ).toEqual(ids);
    }
    expect(workView('/hr/work/HR-031').path).toBe('/work');
    for (const path of ['/hr/my-work', '/business/my-work']) {
      expect(workView(path)).toMatchObject({ path: '/my-work', mine: true, title: 'My work' });
    }
  });
  it('includes only unassigned open records through the two-hour boundary, earliest first', () => {
    const record = initialRecords[1]!;
    const records = [
      { ...record, id: 'soon', hours: 2 },
      { ...record, id: 'later', hours: 2.01 },
      { ...record, id: 'assigned', owner: 'Gavin Fahey' },
      { ...record, id: 'done', status: 'Resolved' as const },
      { ...record, id: 'overdue', hours: -3 },
      { ...record, id: 'now', hours: 0 },
    ];
    expect(attentionRecords(records).map((r) => r.id)).toEqual(['overdue', 'now', 'soon']);
    expect(records[0]!.id).toBe('soon');
    expect(attentionRecords([])).toEqual([]);
  });
});
