import { Stack, Typography } from '@mui/material';
import { roleLabels, type AccessHistory } from '@doji/portal-data/employee-access';
import type { EmployeeRole } from '@doji/portal-data/employee-team';

export type HistoryPerson = { id: string; name: string };
function values(value: unknown, field: string): string[] | null {
  if (!value || typeof value !== 'object') return null;
  const items = (value as Record<string, unknown>)[field];
  return Array.isArray(items) && items.every(item => typeof item === 'string') ? items : null;
}
const join = (items: string[]) => new Intl.ListFormat(undefined, { style: 'long', type: 'conjunction' }).format(items);
function changes(row: AccessHistory, people: HistoryPerson[]) {
  if (row.action === 'disable') return ['disabled employee access'];
  const field = row.action === 'replace' ? 'roles' : 'members';
  const before = row.action === 'create-group' ? [] : values(row.result.before, field);
  const after = values(row.result.after, field);
  if (!before || !after) return [field === 'roles' ? 'updated access' : 'updated the group'];
  const label = (id: string) => field === 'roles' ? roleLabels[id as EmployeeRole] ?? id
    : people.find(person => person.id === id)?.name ?? 'a member no longer in the directory';
  const added = after.filter(id => !before.includes(id)).map(label);
  const removed = before.filter(id => !after.includes(id)).map(label);
  if (row.action === 'create-group') return [added.length ? `created the group with ${join(added)}` : 'created the group'];
  return [added.length ? `added ${join(added)}` : '', removed.length ? `removed ${join(removed)}` : '']
    .filter(Boolean).concat(!added.length && !removed.length ? [field === 'roles' ? 'updated access' : 'updated the group'] : []);
}
export function EmployeeAccessHistoryEntry({ row, people = [] }: { row: AccessHistory; people?: HistoryPerson[] }) {
  return <Stack spacing={.5} sx={{ py: 1 }}>
    {changes(row, people).map(change => <Typography key={change} variant="body2" sx={{ overflowWrap: 'anywhere' }}>
      {row.actor_name} {change} · <Typography component="time" dateTime={row.occurred_at} variant="body2" color="text.secondary">
        {new Date(row.occurred_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
      </Typography>
    </Typography>)}
  </Stack>;
}
