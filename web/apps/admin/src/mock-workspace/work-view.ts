import type { RecordType, WorkRecord } from './model';

const queues: Record<string, { area: string; type: RecordType; title: string }> = {
  reports: { area: 'Reports', type: 'Report', title: 'Reports' },
  'removal-requests': { area: 'Reports', type: 'Removal request', title: 'Removal requests' },
  'submitted-dojis': { area: 'Submitted Dojis', type: 'Submitted Doji', title: 'Submitted Dojis' },
};
export function recordQueuePath(record: WorkRecord) {
  const queue = Object.entries(queues).find(([, value]) => value.type === record.type);
  return '/' + (queue?.[0] ?? 'work');
}

export function workView(pathname: string) {
  const segment = pathname.split('/')[2] || 'work';
  const queue = queues[segment];
  const mine = segment === 'my-work';
  return {
    path: '/' + (queue || mine ? segment : 'work'),
    area: queue?.area ?? '',
    type: queue?.type,
    mine,
    title: queue?.title ?? (mine ? 'My work' : ''),
  };
}

export function inWorkView(record: WorkRecord, view: ReturnType<typeof workView>, viewer: string) {
  return (
    (!view.area || record.area === view.area) &&
    (!view.type || record.type === view.type) &&
    (!view.mine || record.owner === viewer)
  );
}

// Explicit preview horizon, not a change to any operational SLA.
export const attentionHours = 2;
export const needsOwnerSoon = (record: WorkRecord) =>
  !record.owner && record.status !== 'Resolved' && record.hours <= attentionHours;
export const attentionRecords = (records: WorkRecord[]) =>
  records.filter(needsOwnerSoon).sort((a, b) => a.hours - b.hours || a.id.localeCompare(b.id));
