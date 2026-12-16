import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  Alert,
  Button,
  CardMedia,
  CircularProgress,
  Collapse,
  Stack,
  Typography,
} from '@mui/material';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type { EvidenceReference } from '@doji/portal-data/moderation-evidence';

export function ProtectedEvidenceItem({
  controller,
  reference,
  restricted,
  autoPreview,
  embedded,
}: {
  controller: EmployeeSessionController;
  reference: EvidenceReference;
  restricted: boolean;
  autoPreview: boolean;
  embedded: boolean;
}) {
  const regionId = useId();
  const [expanded, setExpanded] = useState(true);
  const autoStarted = useRef(false);
  const scope = useRef<AbortController | null>(null);
  const running = useRef(false);
  const recovered = useRef(false);
  const [value, setValue] = useState<{ url: string; expiresAt: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const abort = new AbortController();
    scope.current = abort;
    return () => abort.abort();
  }, []);
  const open = useCallback(async () => {
    const abort = scope.current;
    if (!abort || abort.signal.aborted || running.current) return;
    running.current = true;
    setBusy(true);
    setMessage('');
    setValue(null);
    try {
      const next = await controller.readEvidence(reference, restricted, abort.signal);
      if (!abort.signal.aborted) setValue(next);
    } catch {
      if (!abort.signal.aborted)
        setMessage('Evidence could not be opened. No public-media fallback was used.');
    } finally {
      running.current = false;
      if (!abort.signal.aborted) setBusy(false);
    }
  }, [controller, reference, restricted]);
  useEffect(() => {
    // One authorized initial read, never timer-driven renewal. Restricted
    // evidence remains opt-in to avoid unexpectedly exposing sensitive content.
    let cancelled = false;
    queueMicrotask(() => {
      if (
        !cancelled &&
        autoPreview &&
        !restricted &&
        !autoStarted.current &&
        reference.availability === 'available'
      ) {
        autoStarted.current = true;
        void open();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [autoPreview, restricted, reference.availability, open]);
  function mediaFailed() {
    // URL expiry limits subsequent fetches, not the lifetime of already rendered
    // pixels. Recover one failed expired-URL fetch through the same authorization
    // path; never poll, loop on failures, or use a public fallback.
    if (
      autoPreview &&
      !restricted &&
      value &&
      Date.now() >= value.expiresAt &&
      !recovered.current
    ) {
      recovered.current = true;
      void open();
      return;
    }
    setValue(null);
    setMessage('The protected media could not load. Try opening it again.');
  }
  const label = reference.slot.replaceAll('_', ' ');
  return (
    <Stack sx={{ gap: 2 }}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Typography>{label}</Typography>
        {value && (
          <Button
            variant="outlined"
            size="small"
            aria-expanded={expanded}
            aria-controls={regionId}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Collapse' : 'Show'} {label}
          </Button>
        )}
      </Stack>
      {reference.availability !== 'available' ? (
        <Alert severity="warning">
          Evidence unavailable: {reference.availability.replaceAll('_', ' ')}.
        </Alert>
      ) : (
        !value && (
          <Button
            variant="outlined"
            disabled={busy}
            onClick={() => {
              setExpanded(true);
              recovered.current = false;
              void open();
            }}
          >
            Open {label}
          </Button>
        )
      )}
      {busy && <CircularProgress aria-label="Authorizing evidence" />}
      {message && <Alert severity="info">{message}</Alert>}
      <Collapse in={expanded} id={regionId}>
        {value &&
          (reference.kind === 'image' ? (
            <CardMedia
              component="img"
              src={value.url}
              alt={'Reported ' + label}
              referrerPolicy="no-referrer"
              sx={{
                width: '100%',
                height: embedded ? 360 : 560,
                objectFit: 'contain',
                bgcolor: 'background.default',
                borderRadius: 1,
              }}
              onError={mediaFailed}
            />
          ) : (
            <CardMedia
              component="video"
              src={value.url}
              controls
              preload="metadata"
              sx={{
                width: '100%',
                maxHeight: embedded ? 360 : 560,
                bgcolor: 'background.default',
                borderRadius: 1,
              }}
              onError={mediaFailed}
            />
          ))}
      </Collapse>
    </Stack>
  );
}
