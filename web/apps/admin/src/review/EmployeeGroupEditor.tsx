import { useState } from 'react';
import { Alert, Button, Stack, TextField } from '@mui/material';
import type { employeeDirectory } from '@doji/portal-data/employee-team';
import type { EmployeeGroup } from '@doji/portal-data/employee-access';
import { EmployeeTransferList } from './EmployeeTransferList';
import type { AccessDraft } from './AccessChangeDialog';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { EmployeeSearchStatus, useAccessEmployees } from './useAccessEmployees';

export function EmployeeGroupEditor({ group, employees, blocked, busy = false, submit, controller }: {
  group?: EmployeeGroup; employees: ReturnType<typeof employeeDirectory>; blocked: boolean; busy?: boolean;
  controller?: EmployeeSessionController;
  submit(draft: AccessDraft, title: string): void;
}) {
  const [draft, setDraft] = useState<{ name: string; members: string[]; revision: number | null } | null>(null);
  const name = draft?.name ?? group?.name ?? '';
  const members = draft?.members ?? group?.members ?? [];
  const directory = useAccessEmployees(controller);
  const memberDirectory = useAccessEmployees(controller, members);
  const people = [...new Map([...employees, ...directory.employees, ...memberDirectory.employees].map(e => [e.id, e])).values()];
  const change = (patch: Partial<{ name: string; members: string[] }>) => setDraft({ name, members, revision: draft?.revision ?? group?.revision ?? null, ...patch });
  const missing = members.some(id => !people.some(e => e.id === id));
  const stale = !!draft && draft.revision !== (group?.revision ?? null);
  const changed = !group || name !== group.name || [...members].sort().join() !== [...group.members].sort().join();
  const disabled = blocked || stale || missing || (!!controller && (memberDirectory.query.isError || memberDirectory.query.fetchStatus === 'paused'));
  return <Stack spacing={3}>
    <TextField label="Group name" required value={name} disabled={disabled} onChange={e => change({ name: e.target.value })}
      slotProps={{ htmlInput: { maxLength: 80 } }} sx={{ maxWidth: 560 }} />
    {controller && members.length > 0 && <EmployeeSearchStatus directory={memberDirectory} />}
    {missing && !memberDirectory.query.isFetching && !memberDirectory.query.isError && <Alert severity="warning"
      action={controller ? <Button onClick={() => void memberDirectory.query.refetch()}>Retry members</Button> : undefined}>Some members are unavailable.</Alert>}
    {stale && <Alert severity="warning" action={<Button onClick={() => setDraft(null)}>Reload selection</Button>}>This group changed. Review the latest members before saving.</Alert>}
    <EmployeeTransferList employees={people} members={members} disabled={disabled} onChange={value => change({ members: value })}
      {...(controller ? { directory: { employees: directory.employees, search: directory.search, setSearch: directory.setSearch,
        unavailable: directory.query.isPending || directory.query.isError || directory.searching || directory.query.fetchStatus === 'paused',
        footer: <EmployeeSearchStatus directory={directory} /> } } : {})} />
    <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
      {group && changed && <Button disabled={blocked} onClick={() => setDraft(null)}>Cancel</Button>}
      <Button variant="contained" loading={busy} disabled={disabled || !changed || !name.trim()}
        onClick={() => submit({ action: group ? 'replace-members' : 'create-group', target: group?.id ?? crypto.randomUUID(),
          expectedRevision: draft?.revision ?? group?.revision ?? null, name: name.trim(), members: [...members].sort() }, group ? 'Save group changes' : 'Create group')}>
        {group ? 'Save changes' : 'Create group'}
      </Button>
    </Stack>
  </Stack>;
}
