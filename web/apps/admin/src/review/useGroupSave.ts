import { useEffect, useRef, useState } from 'react';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type { AccessInput } from '@doji/portal-data/employee-access';
import { pendingAccess, retainAccess, type AccessDraft } from './AccessChangeDialog';

export function useGroupSave(controller: EmployeeSessionController, onSaved: (input: AccessInput) => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const pending = pendingAccess(controller);
  const retry = pending?.input.action === 'create-group' || pending?.input.action === 'replace-members';
  const save = async (draft?: AccessDraft) => {
    const session = controller.getSnapshot().session;
    if (!session || inFlight.current) return;
    const retained = pendingAccess(controller);
    if (retained && retained.input.action !== 'create-group' && retained.input.action !== 'replace-members') return;
    if (!retained && (!draft || (draft.action !== 'create-group' && draft.action !== 'replace-members'))) return;
    const attempt = retained ?? { input: { ...draft!, requestId: crypto.randomUUID(), reason: '' } as AccessInput, title: 'Save group' };
    const current = () => mounted.current && controller.getSnapshot().session === session;
    retainAccess(session, attempt); inFlight.current = true; setBusy(true); setError('');
    try {
      await controller.accessCommand(attempt.input, new AbortController().signal);
    } catch (e) {
      inFlight.current = false;
      if (!current()) return;
      const status = e && typeof e === 'object' && 'status' in e ? Number(e.status) : 0;
      if ([400, 403, 409].includes(status)) {
        retainAccess(session);
        setError(status === 409 ? 'This group changed. Reload the latest details before saving.' :
          status === 403 ? 'You no longer have permission to manage groups.' : 'Group could not be saved. Check the name and selected members.');
      } else setError('Group save could not be confirmed. Retry will send the same change.');
      setBusy(false); return;
    }
    retainAccess(session);
    try { if (current()) await onSaved(attempt.input); }
    catch { if (current()) setError('Group saved, but the latest details could not be loaded. Retry loading the page.'); }
    finally { inFlight.current = false; if (current()) setBusy(false); }
  };
  return { busy, error, retry, save };
}
