import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type { AccessInput } from '@doji/portal-data/employee-access';
import type { PortalSession } from '@doji/portal-data';

export type AccessDraft = AccessInput extends infer T ? T extends AccessInput ? Omit<T, 'requestId' | 'reason'> : never : never;
type Pending = { input: AccessInput; title: string };
const uncertain = new WeakMap<PortalSession, Pending>();
export function retainAccess(session: PortalSession, pending?: Pending) {
  if (pending) uncertain.set(session, pending); else uncertain.delete(session);
}
export function pendingAccess(controller: EmployeeSessionController) {
  const session = controller.getSnapshot().session;
  return session ? uncertain.get(session) : undefined;
}
export function AccessChangeDialog({ controller, draft, title, onClose, onSaved }: {
  controller: EmployeeSessionController; draft: AccessDraft | null; title: string;
  onClose(): void; onSaved(input: AccessInput): Promise<void>;
}) {
  const session = controller.getSnapshot().session;
  const retained = session ? uncertain.get(session) : undefined;
  const [reason, setReason] = useState(retained?.input.reason ?? '');
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState(retained ? 'The previous change is unconfirmed. Retry sends the identical change.' : '');
  const [pending, setPending] = useState<Pending | undefined>(retained);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const current = () => active.current && controller.getSnapshot().session === session;
  const save = async () => {
    if (busy || confirmed || !session || (!pending && (!draft || reason.trim().length < 10))) return;
    const attempt = pending ?? { input: { ...draft!, reason: reason.trim(), requestId: crypto.randomUUID() } as AccessInput, title };
    uncertain.set(session, attempt);
    setPending(attempt); setBusy(true); setError('');
    try {
      await controller.accessCommand(attempt.input, new AbortController().signal);
    } catch (e) {
      if (!current()) return;
      const status = e && typeof e === 'object' && 'status' in e ? e.status : undefined;
      if ([400, 403, 409].includes(Number(status))) {
        uncertain.delete(session); setPending(undefined);
        setError(status === 409 ? 'This record changed. Cancel, review the latest values and try again.' :
          status === 403 ? 'You no longer have permission to make this change.' : 'The change was rejected. Check the selection; at least one active super administrator must remain.');
      } else setError('This change could not be confirmed. Retry sends the same change without duplicating it.');
      setBusy(false); return;
    }
    uncertain.delete(session);
    if (!current()) return;
    setPending(undefined);
    // A failed read after a confirmed write must never offer another write.
    try {
      await onSaved(attempt.input);
      if (current()) { setBusy(false); onClose(); }
    } catch {
      if (current()) {
        setBusy(false);
        setError('Change saved, but the latest details could not be loaded. Close this dialog and retry loading the page.');
        setConfirmed(true);
      }
    }
  };
  return <Dialog open={!!draft || !!pending} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" aria-labelledby="access-confirm-title">
    <DialogTitle id="access-confirm-title">{pending?.title ?? title}</DialogTitle>
    <DialogContent><Stack spacing={2} sx={{ pt: 1 }}>
      <Typography>Changes are recorded with your name, time and reason.</Typography>
      {(pending?.input.action ?? draft?.action) === 'replace' && <Typography>The selected roles replace existing access. Roles left out are removed.</Typography>}
      {(pending?.input.action ?? draft?.action) === 'disable' && <Typography>This employee will lose portal access. Their history is retained.</Typography>}
      <TextField required autoFocus label="Reason" multiline minRows={2} value={reason} disabled={busy || !!pending}
        onChange={e => setReason(e.target.value)} slotProps={{ htmlInput: { maxLength: 1000 } }} helperText="10–1,000 characters. Internal audit history only." />
      {error && <Alert severity="error">{error}</Alert>}
    </Stack></DialogContent>
    <DialogActions sx={{ p: 3 }}>
      <Button variant="outlined" disabled={busy} onClick={onClose}>{pending ? 'Close' : 'Cancel'}</Button>
      <Button variant="contained" color={(pending?.input.action ?? draft?.action) === 'disable' ? 'error' : 'primary'}
        loading={busy} disabled={confirmed || (!pending && reason.trim().length < 10)} onClick={() => void save()}>
        {pending ? 'Retry identical change' : 'Confirm change'}
      </Button>
    </DialogActions>
  </Dialog>;
}
