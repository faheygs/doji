import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Divider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { RemovalSecurityCheck } from './RemovalSecurityCheck';
import {
  sendRemovalReceipt,
  type RemovalConversation,
  type ReplyIntent,
} from './removal-reply-client';

/** Receipt authority is separate from the employee persona. Nothing is stored in URLs or browser storage. */
export function DevelopmentRemovalReply({ siteKey }: { siteKey: string }) {
  const [id, setId] = useState(''),
    [secret, setSecret] = useState(''),
    [body, setBody] = useState('');
  const [conversation, setConversation] = useState<RemovalConversation | null>(null);
  const [verification, setVerification] = useState(''),
    [generation, setGeneration] = useState(0);
  const [busy, setBusy] = useState(false),
    [intent, setIntent] = useState<ReplyIntent | null>(null);
  const [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const inFlight = useRef(false);
  useEffect(() => {
    if (!intent && !busy) return;
    const guard = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [intent, busy]);
  async function submit(reply: boolean) {
    if (inFlight.current) return;
    setError('');
    setNotice('');
    if (!verification) {
      setError('Complete the security check first.');
      return;
    }
    let pending = intent;
    if (reply && !pending) {
      if (!conversation?.request_id || !body.trim() || body.length > 3000) {
        setError('Enter a response of 1–3,000 characters.');
        return;
      }
      pending = Object.freeze({
        id: id.trim(),
        secret: secret.trim(),
        requestId: conversation.request_id,
        commandId: crypto.randomUUID(),
        message: body,
      });
      setIntent(pending);
    }
    inFlight.current = true;
    setBusy(true);
    try {
      const result = await sendRemovalReceipt(
        reply && pending
          ? { ...pending, action: 'reply' }
          : { action: 'conversation', id: id.trim(), secret: secret.trim() },
        verification,
      );
      if (result.messages) {
        setConversation(result);
        setNotice('Request loaded.');
      } else {
        setIntent(null);
        setBody('');
        setConversation(null);
        setNotice('Your response was received and recorded for review.');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not confirm the response. Retry unchanged.');
      if (!reply) setConversation(null);
      if (e && typeof e === 'object' && 'status' in e && e.status === 409) {
        setIntent(null);
        setConversation(null);
      }
    } finally {
      setVerification('');
      setGeneration((n) => n + 1);
      setBusy(false);
      inFlight.current = false;
    }
  }
  const locked = busy || !!intent;
  return (
    <Stack spacing={3} sx={{ maxWidth: 800, mx: 'auto', p: 3 }}>
      <Typography variant="h4" component="h1">
        Your removal request
      </Typography>
      <Alert severity="warning">
        Staging test only. Use your synthetic request’s private receipt—not an employee login.
      </Alert>
      {!siteKey ? (
        <Alert severity="info">
          Staging requester security is not configured. No request can be sent.
        </Alert>
      ) : null}
      <Card variant="outlined">
        <CardContent>
          <Stack spacing={2}>
            <TextField
              label="Receipt reference"
              value={id}
              disabled={locked}
              onChange={(e) => {
                setId(e.target.value);
                setConversation(null);
              }}
            />
            <TextField
              label="Private receipt code"
              type="password"
              autoComplete="off"
              value={secret}
              disabled={locked}
              onChange={(e) => {
                setSecret(e.target.value);
                setConversation(null);
              }}
            />
            <Button
              variant="outlined"
              disabled={!siteKey || locked}
              onClick={() => void submit(false)}
            >
              Check request
            </Button>
          </Stack>
        </CardContent>
      </Card>
      {conversation && (
        <Card variant="outlined">
          <CardContent>
            <Stack spacing={2} divider={<Divider />}>
              <Typography variant="h6">
                {conversation.state === 'needs_information'
                  ? 'Information requested'
                  : conversation.state === 'reviewing'
                    ? 'Under review'
                    : 'Request status'}
              </Typography>
              <Typography>{conversation.message}</Typography>
              {conversation.messages.map((message) => (
                <Box key={message.id}>
                  <Typography variant="subtitle2">
                    {message.sender === 'requester' ? 'You' : 'Doji review team'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(message.at).toLocaleString()}
                  </Typography>
                  <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {message.body}
                  </Typography>
                </Box>
              ))}
              {conversation.request_id && (
                <TextField
                  label="Your response"
                  multiline
                  minRows={3}
                  value={body}
                  disabled={locked}
                  slotProps={{ htmlInput: { maxLength: 3000 } }}
                  helperText="Text only. Do not attach or reproduce harmful imagery."
                  onChange={(e) => setBody(e.target.value)}
                />
              )}
            </Stack>
          </CardContent>
        </Card>
      )}
      {siteKey && (
        <RemovalSecurityCheck key={generation} siteKey={siteKey} onToken={setVerification} />
      )}
      {error && <Alert severity="error">{error}</Alert>}
      {notice && <Alert severity="success">{notice}</Alert>}
      {(conversation?.request_id || intent) && (
        <Button variant="contained" disabled={!siteKey || busy} onClick={() => void submit(true)}>
          {busy ? 'Sending…' : intent ? 'Retry identical response' : 'Send response'}
        </Button>
      )}
    </Stack>
  );
}
