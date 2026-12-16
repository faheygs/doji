import { Box, MenuItem, Stack, TextField, Typography } from '@mui/material';
import type { Employee } from './model';
import { accessPackages, type HireDraft } from './hiring';
import { Person, Section } from './Patterns';

export function HireFields({
  draft,
  onChange,
  employees,
  creating = false,
}: {
  draft: HireDraft;
  onChange: (draft: HireDraft) => void;
  employees: Employee[];
  creating?: boolean;
}) {
  const set = (key: keyof HireDraft, value: string) => onChange({ ...draft, [key]: value });
  return (
    <Stack spacing={3}>
      <Section title="Employee information">
        <Stack spacing={2.5}>
          <TextField
            required
            label="Full name"
            value={draft.name}
            onChange={(e) => set('name', e.target.value)}
          />
          <TextField
            required
            label="Username"
            value={draft.username}
            disabled={!creating}
            onChange={(e) => set('username', e.target.value)}
            helperText={
              draft.username
                ? `Work email: ${draft.username.trim().toLowerCase()}@dojipro.com · Preview only; no mailbox created`
                : 'Unique employee username. This determines their work email.'
            }
          />
          <TextField
            type="email"
            label="Personal email"
            value={draft.personalEmail}
            onChange={(e) => set('personalEmail', e.target.value)}
            helperText="May be completed later in the draft; required before employee setup. Use test data only."
          />
        </Stack>
      </Section>
      <Section title="Work & prepared access">
        <Stack spacing={2.5}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
            <TextField
              label="Team"
              value={draft.team}
              onChange={(e) => set('team', e.target.value)}
            />
            <TextField
              label="Job title"
              value={draft.title}
              onChange={(e) => set('title', e.target.value)}
            />
          </Box>
          <TextField
            select
            label="Reports to"
            value={draft.managerUsername}
            onChange={(e) => set('managerUsername', e.target.value)}
          >
            {employees
              .filter((e) => e.status === 'Active' && e.username !== draft.username)
              .map((e) => (
                <MenuItem key={e.username} value={e.username}>
                  <Person name={e.name} />
                </MenuItem>
              ))}
          </TextField>
          <TextField
            select
            label="Prepared access package"
            value={draft.access}
            onChange={(e) => set('access', e.target.value)}
            helperText="Preparation only. Permissions do not become active when this draft is saved."
          >
            {accessPackages.map((role) => (
              <MenuItem key={role} value={role}>
                {role}
              </MenuItem>
            ))}
          </TextField>
          <Typography variant="body2" color="text.secondary">
            The employee sets their own password and MFA during setup. Photo is optional. Neither
            mailbox nor mailing-group membership grants application access.
          </Typography>
        </Stack>
      </Section>
      <Section title="Start & ownership">
        <Stack spacing={2.5}>
          <TextField
            type="datetime-local"
            label="Start date & time"
            value={draft.startLocal}
            onChange={(e) => set('startLocal', e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            helperText="Optional for the draft; required before employee setup."
          />
          <TextField
            select
            label="Start time zone"
            value={draft.timeZone}
            onChange={(e) => set('timeZone', e.target.value)}
          >
            {[
              'America/Denver',
              'America/Los_Angeles',
              'America/Chicago',
              'America/New_York',
              'UTC',
            ].map((zone) => (
              <MenuItem key={zone} value={zone}>
                {zone}
              </MenuItem>
            ))}
          </TextField>
          {creating && (
            <TextField
              select
              label="Onboarding owner"
              value={draft.owner}
              onChange={(e) => set('owner', e.target.value)}
            >
              {['Gavin Fahey', 'Alex Morgan'].map((name) => (
                <MenuItem key={name} value={name}>
                  <Person name={name} />
                </MenuItem>
              ))}
            </TextField>
          )}
        </Stack>
      </Section>
    </Stack>
  );
}
