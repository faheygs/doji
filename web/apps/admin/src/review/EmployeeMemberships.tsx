import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Autocomplete, Button, List, ListItem, Stack, TextField, Typography } from '@mui/material';
import type { EmployeeGroup } from '@doji/portal-data/employee-access';
import type { AccessDraft } from './AccessChangeDialog';
import { groupPath } from './EmployeeGroups';

export function EmployeeMemberships({ employeeId, groups, blocked, submit }: {
  employeeId: string; groups: EmployeeGroup[]; blocked: boolean; submit(draft: AccessDraft): void;
}) {
  const [selected, setSelected] = useState<EmployeeGroup | null>(null);
  const joined = groups.filter(group => group.members.includes(employeeId));
  const available = groups.filter(group => !group.members.includes(employeeId));
  const change = (group: EmployeeGroup, add: boolean) => submit({ action: 'replace-members', target: group.id,
    expectedRevision: group.revision, name: group.name,
    members: add ? [...group.members, employeeId].sort() : group.members.filter(member => member !== employeeId) });
  const choice = available.find(group => group.id === selected?.id) ?? null;
  return <Stack spacing={2}>
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
      <Autocomplete options={available} value={choice} onChange={(_, value) => setSelected(value)}
        getOptionLabel={group => group.name} isOptionEqualToValue={(a, b) => a.id === b.id} disabled={blocked}
        sx={{ flex: 1 }} renderInput={params => <TextField {...params} label="Add to group" size="small" />} />
      <Button variant="outlined" disabled={blocked || !choice || choice.members.length >= 100} onClick={() => { if (choice) change(choice, true); }}>Add</Button>
    </Stack>
    <List disablePadding aria-label="Employee groups">
      {joined.map(group => <ListItem key={group.id} disableGutters divider sx={{ gap: 2 }}>
        <Button component={Link} to={groupPath(group.id)} sx={{ justifyContent: 'flex-start', mr: 'auto' }}>{group.name}</Button>
        <Button disabled={blocked} aria-label={`Remove from ${group.name}`} onClick={() => change(group, false)}>Remove</Button>
      </ListItem>)}
    </List>
    {!joined.length && <Typography color="text.secondary">No group memberships.</Typography>}
  </Stack>;
}
