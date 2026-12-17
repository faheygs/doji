import { useState } from 'react';
import { Alert, Button, Checkbox, FormControlLabel, Stack, Typography } from '@mui/material';
import { employeeRoles, type EmployeeRole, type employeeDirectory } from '@doji/portal-data/employee-team';
import { roleLabels } from '@doji/portal-data/employee-access';
import type { AccessDraft } from './AccessChangeDialog';

export function EmployeeAccessEditor({ employee, blocked, submit }: {
  employee: ReturnType<typeof employeeDirectory>[number]; blocked: boolean;
  submit(draft: AccessDraft, title: string): void;
}) {
  const [draft, setDraft] = useState<{ roles: EmployeeRole[]; version: string } | null>(null);
  const roles = draft?.roles ?? employee.roles;
  const stale = !!draft && draft.version !== employee.changedAt;
  const changed = [...roles].sort().join() !== [...employee.roles].sort().join();
  const disabled = blocked || stale || employee.status === 'disabled';
  return <Stack spacing={2}>
    {employee.status === 'pending' && <Alert severity="info">Prepared access only. Saving does not activate this employee.</Alert>}
    {employee.status === 'disabled' && <Alert severity="info">Employee access is disabled. Reactivation is a separate workflow.</Alert>}
    {stale && <Alert severity="warning" action={<Button onClick={() => setDraft(null)}>Reload selection</Button>}>Access changed while you were editing. Review the latest selection before saving.</Alert>}
    <Stack component="fieldset" sx={{ border: 0, p: 0, m: 0 }}>
      <Typography component="legend" variant="subtitle1">Access roles</Typography>
      {employeeRoles.map(role => <FormControlLabel key={role} sx={{ my: .5, alignItems: 'flex-start' }}
        control={<Checkbox checked={roles.includes(role)} disabled={disabled} onChange={(_, checked) => setDraft({
          version: draft?.version ?? employee.changedAt,
          roles: checked ? [...roles, role] : roles.filter(r => r !== role),
        })} />}
        label={roleLabels[role]} />)}
    </Stack>
    <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
      <Button variant="contained" disabled={disabled || !changed} onClick={() => submit({
        action: 'replace', target: employee.id, expectedVersion: draft?.version ?? employee.changedAt, roles: [...roles].sort(),
      }, `Update access for ${employee.name}`)}>Update access</Button>
      <Button variant="contained" color="error" disabled={blocked || employee.status === 'disabled'} onClick={() => submit({
        action: 'disable', target: employee.id, expectedVersion: employee.changedAt, roles: [],
      }, `Disable ${employee.name}`)}>Disable employee</Button>
    </Stack>
  </Stack>;
}
