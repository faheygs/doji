import { useId, useRef, useState } from 'react';
import { Box, Button, Checkbox, Divider, ListItemIcon, ListItemText, MenuItem, MenuList, Paper, Stack, TextField, Typography } from '@mui/material';
import ArrowForward from '@mui/icons-material/ArrowForward';
import ArrowBack from '@mui/icons-material/ArrowBack';
import type { employeeDirectory } from '@doji/portal-data/employee-team';

type Employee = ReturnType<typeof employeeDirectory>[number];
export function EmployeeTransferList({ employees, members, disabled, onChange, directory }: {
  employees: Employee[]; members: string[]; disabled: boolean; onChange(members: string[]): void;
  directory?: { employees: Employee[]; search: string; setSearch(value: string): void; unavailable: boolean; footer: React.ReactNode };
}) {
  const id = useId();
  const [search, setSearch] = useState('');
  const [checked, setChecked] = useState<string[]>([]);
  const left = useRef<HTMLUListElement>(null), right = useRef<HTMLUListElement>(null);
  const available = (directory?.employees ?? employees).filter(e => e.status === 'active' && !members.includes(e.id) &&
    (directory || `${e.name} ${e.email}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())));
  const selected = members.map(member => employees.find(e => e.id === member)).filter((e): e is Employee => !!e);
  const adding = available.filter(e => checked.includes(e.id)).map(e => e.id);
  const removing = selected.filter(e => checked.includes(e.id)).map(e => e.id);
  const move = (add: boolean) => {
    onChange(add ? [...members, ...adding] : members.filter(member => !removing.includes(member)));
    setChecked([]);
    // Transfer buttons disable after moving; keep keyboard focus in the destination.
    requestAnimationFrame(() => {
      const destination = (add ? right : left).current;
      const item = destination?.querySelector<HTMLElement>('[role="menuitemcheckbox"]');
      (item ?? destination)?.focus();
    });
  };
  const list = (items: Employee[], side: 'left' | 'right', title: string) => <Paper variant="outlined" sx={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
    <Stack spacing={1.5} sx={{ p: 2, minHeight: 112 }}>
      <Typography id={`${id}-${side}`} component="h3" variant="subtitle1">{title}{side === 'right' ? ` (${members.length})` : ''}</Typography>
      {side === 'left' ? <TextField size="small" label="Search employees" value={directory?.search ?? search} disabled={disabled}
        onChange={event => (directory?.setSearch ?? setSearch)(event.target.value)} /> : <Typography variant="body2" color="text.secondary">{checked.filter(member => members.includes(member)).length} selected</Typography>}
    </Stack>
    <Divider />
    <MenuList ref={side === 'left' ? left : right} tabIndex={0} aria-labelledby={`${id}-${side}`} sx={{ height: 320, overflow: 'auto' }}>
      {items.map(employee => <MenuItem key={employee.id} role="menuitemcheckbox" aria-checked={checked.includes(employee.id)}
        disabled={disabled || (side === 'left' && directory?.unavailable)} onClick={() => setChecked(current => current.includes(employee.id) ? current.filter(value => value !== employee.id) : [...current, employee.id])}>
        <ListItemIcon><Checkbox checked={checked.includes(employee.id)} tabIndex={-1} disableRipple slotProps={{ input: { 'aria-hidden': true } }} /></ListItemIcon>
        <ListItemText primary={employee.name} secondary={employee.email} slotProps={{ primary: { noWrap: true }, secondary: { noWrap: true } }} />
      </MenuItem>)}
      {!items.length && !(side === 'left' && directory?.unavailable) && <Typography component="li" color="text.secondary" sx={{ p: 2, listStyle: 'none' }}>{side === 'right' ? 'No members' : (directory?.search ?? search).trim() ? 'No matching employees' : 'No employees to add'}</Typography>}
    </MenuList>
    {side === 'left' && directory && <Box sx={{ p: 1 }}>{directory.footer}</Box>}
  </Paper>;
  return <Box sx={{ display: 'flex', gap: 2, flexDirection: { xs: 'column', md: 'row' }, alignItems: 'stretch' }}>
    {list(available, 'left', 'Available employees')}
    <Stack direction={{ xs: 'row', md: 'column' }} spacing={1} sx={{ justifyContent: 'center', alignItems: 'center' }}>
      <Button variant="outlined" aria-label="Add selected employees" disabled={disabled || directory?.unavailable || !adding.length || members.length + adding.length > 100} onClick={() => move(true)}><ArrowForward /></Button>
      <Button variant="outlined" aria-label="Remove selected members" disabled={disabled || !removing.length} onClick={() => move(false)}><ArrowBack /></Button>
    </Stack>
    {list(selected, 'right', 'Members')}
  </Box>;
}
