import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import { createEmployeeSession, type EmployeeSessionController } from '@doji/portal-data/employee';
import { StagingEnvironment } from '../src/connected/StagingEnvironment';
import { localStagingFlags } from './transport';
import { ActiveDevelopmentWorkspace } from './ActiveDevelopmentWorkspace';
type Catalog = {
  developer: string;
  csrf: string;
  selected: string | null;
  personas: { id: string; label: string }[];
};
function catalog(value: unknown): Catalog {
  const result = value as Catalog | null;
  if (
    !result ||
    typeof result.developer !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(result.csrf) ||
    !Array.isArray(result.personas) ||
    result.personas.length > 100 ||
    !result.personas.every((p) => typeof p.id === 'string' && typeof p.label === 'string')
  )
    throw Error('Staging employee list unavailable.');
  return result;
}
export function DevelopmentApp({
  request,
  transport,
}: {
  request: typeof import('./development-transport').developmentRequest;
  transport: typeof import('./development-transport').developmentTransport;
}) {
  const [list, setList] = useState<Catalog | null>(null);
  const [selected, setSelected] = useState('');
  const [controller, setController] = useState<EmployeeSessionController | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const loading = useRef(false);
  const bootstrapped = useRef(false);
  const load = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    setBusy(true);
    setError('');
    try {
      const next = catalog(await request('personas'));
      setList(next);
      if (next.selected && next.personas.some((p) => p.id === next.selected)) {
        setSelected(next.selected);
        setController(createEmployeeSession(localStagingFlags, {}, transport(next.csrf)));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Staging unavailable.');
    } finally {
      setBusy(false);
      loading.current = false;
    }
  }, [request, transport]);
  useEffect(() => {
    // React refresh reruns effects; keep the existing session and its drafts.
    if (bootstrapped.current) return;
    bootstrapped.current = true;
    void load();
  }, [load]);
  async function choose() {
    if (busy) return;
    setError('');
    setSelected(controller?.getSnapshot().operator?.user_id ?? '');
    setDialogOpen(true);
    // Keep the current workspace mounted so cancelling preserves its drafts.
    setBusy(true);
    try {
      setList(catalog(await request('personas')));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Employee directory unavailable.');
    } finally {
      setBusy(false);
    }
  }
  async function start() {
    if (!list || !selected || busy || error) return;
    setBusy(true);
    setError('');
    try {
      if (controller) {
        await controller.signOut();
        if (controller.getSnapshot().phase === 'cleanup-error')
          throw Error('Could not end the previous session. Try again before switching users.');
        setController(null);
      }
      const current = catalog(await request('personas'));
      const result = (await request('select', current.csrf, { persona: selected })) as {
        csrf?: string;
      };
      if (!result.csrf || !/^[A-Za-z0-9_-]{43}$/.test(result.csrf))
        throw Error('Persona selection unavailable.');
      // A full document navigation also removes record drafts and the previous user's route.
      location.replace('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Staging unavailable.');
      if (controller?.getSnapshot().phase !== 'cleanup-error') setList(null);
    } finally {
      setBusy(false);
    }
  }
  return (
    <StagingEnvironment>
      {controller && list ? (
        <ActiveDevelopmentWorkspace controller={controller} choose={choose} />
      ) : null}
      <Dialog
        open={dialogOpen || !controller}
        fullWidth
        maxWidth="sm"
        onClose={() => {
          if (!busy && controller) setDialogOpen(false);
        }}
        aria-labelledby="impersonate-title"
        aria-describedby="impersonate-description"
      >
        <DialogTitle id="impersonate-title">Impersonate user</DialogTitle>
        <DialogContent>
          <Stack spacing={3}>
            <DialogContentText id="impersonate-description">
              Select an active staging employee. Switching reloads the portal and discards unsaved
              changes.
            </DialogContentText>
            {error && <Alert severity="error">{error}</Alert>}
            {list ? (
              <>
                <TextField
                  select
                  label="User"
                  value={selected}
                  disabled={busy || !!error}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  {list.personas.map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                      {p.label}
                    </MenuItem>
                  ))}
                </TextField>
                {!list.personas.length && (
                  <Alert severity="info">
                    No active staging employees are available to your developer credential.
                  </Alert>
                )}
              </>
            ) : (
              <Button disabled={busy} onClick={() => void load()}>
                {busy ? 'Connecting…' : 'Retry connection'}
              </Button>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          {controller && (
            <Button disabled={busy} onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
          )}
          <Button
            variant="contained"
            disabled={busy || !!error || !list?.personas.some((p) => p.id === selected)}
            onClick={() => void start()}
          >
            Impersonate User
          </Button>
        </DialogActions>
      </Dialog>
    </StagingEnvironment>
  );
}
