import { useState } from 'react';
import { Link, useNavigate } from './navigation';
import { Alert, Button, Checkbox, FormControlLabel, Stack, Typography } from '@mui/material';
import { useMock } from './state';
import { Heading } from './Patterns';
import { HireFields } from './HireFields';

export function NewEmployee() {
  const { employees, hireDraft, setHireDraft, createEmployee, setNotice } = useMock();
  const [error, setError] = useState('');
  const navigate = useNavigate();
  return (
    <Stack spacing={3} sx={{ maxWidth: 1000 }}>
      <Button component={Link} to="/onboarding" sx={{ alignSelf: 'flex-start' }}>
        Back to onboarding
      </Button>
      <Heading
        title="New employee"
        description="Prepare onboarding for someone who has accepted their offer."
      />
      <Typography color="text.secondary">
        Save what you know now. Missing setup details can be completed on the record. This does not
        send an email, create credentials or activate access.
      </Typography>
      <Stack
        component="form"
        spacing={3}
        onSubmit={(event) => {
          event.preventDefault();
          const result = createEmployee(hireDraft);
          if (result) {
            setError(result);
            return;
          }
          setNotice(
            'Employee draft created in this preview only. No email sent or access activated.',
          );
          navigate('/onboarding/' + hireDraft.username.trim().toLowerCase());
        }}
      >
        <HireFields draft={hireDraft} onChange={setHireDraft} employees={employees} creating />
        <FormControlLabel
          control={
            <Checkbox
              checked={hireDraft.accepted}
              onChange={(_, accepted) => setHireDraft({ ...hireDraft, accepted })}
            />
          }
          label="The offer has been accepted"
        />
        {error && <Alert severity="error">{error}</Alert>}
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Button type="submit" variant="contained">
            Save employee draft
          </Button>
          <Button component={Link} to="/onboarding">
            Back without saving
          </Button>
        </Stack>
        <Typography variant="body2" color="text.secondary">
          Unsaved fields stay here while this preview is open. Reloading resets all sample data.
        </Typography>
      </Stack>
    </Stack>
  );
}
