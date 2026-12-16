import { useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { inWorkView, workView } from './work-view';
import { Link } from './navigation';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { decideRecord, type WorkStatus } from './model';
import { useMock } from './state';
import { Assignment } from './Assignment';
import { ReportDetail } from './ReportDetail';
import { Heading, Person, RecordStatus, Section } from './Patterns';

export function WorkDetail() {
  const { id } = useParams();
  const { search, pathname } = useLocation();
  const view = workView(pathname);
  const { visibleRecords, updateRecord, viewer, setNotice, hires } = useMock();
  const hire = Object.values(hires).find((h) => h.recordId === id);
  const record = visibleRecords.find((r) => r.id === id && inWorkView(r, view, viewer.name));
  const [note, setNote] = useState('');
  const [decision, setDecision] = useState<WorkStatus | null>(null);
  const [reason, setReason] = useState('');
  if (!record)
    return (
      <Heading
        title="Record unavailable"
        description="This sample record is not available to the selected preview role."
      />
    );
  if (record.report)
    return <ReportDetail key={record.id + viewer.name} record={record} back={view.path + search} />;
  const closed = record.status === 'Resolved';
  const begin = (status: WorkStatus) => {
    setReason('');
    setDecision(status);
  };
  return (
    <Stack spacing={3}>
      <Button component={Link} to={view.path + search} sx={{ alignSelf: 'flex-start' }}>
        Back to records
      </Button>
      <Heading
        title={record.title}
        description={`${record.type} · ${record.id}`}
        action={<RecordStatus record={record} />}
      />
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,2fr) minmax(280px,1fr)' },
          gap: 3,
        }}
      >
        <Stack spacing={3}>
          <Section title="Review context">
            <Typography>{record.summary}</Typography>
            {record.area === 'Submitted Dojis' && (
              <Box sx={{ mt: 3, p: 3, borderRadius: 2, bgcolor: 'action.hover' }}>
                <Typography variant="overline">Submitted prompt · Photo</Typography>
                <Typography variant="h5" sx={{ mt: 1 }}>
                  {record.title}
                </Typography>
                <Divider sx={{ my: 2 }} />
                <Person name="Casey Rivera" secondary="Sample contributor" />
              </Box>
            )}
            {record.id === 'SAFE-1042' && (
              <Alert severity="warning" sx={{ mt: 2 }}>
                Illustrative internal target: 2 hours. Illustrative legal deadline: 26 hours. No
                sensitive material is displayed.
              </Alert>
            )}
            {record.area === 'HR' && hire && (
              <Button component={Link} to={'/onboarding/' + hire.username} sx={{ mt: 2 }}>
                Open onboarding record
              </Button>
            )}
          </Section>
          <Section title="Decision">
            {!record.owner && (
              <Alert severity="info" sx={{ mb: 2 }}>
                Assign an owner before taking a review action.
              </Alert>
            )}
            {closed ? (
              <Typography>
                This review is complete. The outcome is retained in activity below.
              </Typography>
            ) : (
              <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                <Button
                  variant="contained"
                  disabled={!record.owner}
                  onClick={() => begin('Resolved')}
                >
                  {record.area === 'Submitted Dojis' ? 'Approve Doji' : 'Resolve record'}
                </Button>
                <Button disabled={!record.owner} onClick={() => begin('Information needed')}>
                  Request information
                </Button>
                <Button disabled={!record.owner} onClick={() => begin('In progress')}>
                  Start review
                </Button>
              </Stack>
            )}
          </Section>
          <Section title="Internal notes">
            <Stack spacing={2}>
              <TextField
                multiline
                minRows={3}
                fullWidth
                label="Add a note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                helperText="Visible to authorized coworkers in this mock workspace."
              />
              <Button
                variant="contained"
                disabled={!note.trim()}
                sx={{ alignSelf: 'flex-start' }}
                onClick={() => {
                  updateRecord({
                    ...record,
                    history: [`${viewer.name}: ${note.trim()}`, ...record.history],
                  });
                  setNote('');
                  setNotice('Note added to the sample record.');
                }}
              >
                Add note
              </Button>
            </Stack>
          </Section>
          <Section title="Activity">
            <Stack divider={<Divider />} spacing={2}>
              {record.history.map((event, i) => (
                <Box key={i}>
                  <Typography variant="body2" color="text.secondary">
                    {i === 0 ? 'Latest sample event' : 'Earlier sample event'}
                  </Typography>
                  <Typography sx={{ mt: 0.5 }}>{event}</Typography>
                </Box>
              ))}
            </Stack>
          </Section>
        </Stack>
        <Stack spacing={3}>
          <Section title="Ownership">
            <Assignment record={record} />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
              Assigned records may be reassigned, never returned to Unassigned.
            </Typography>
          </Section>
          <Section title="Priority & target">
            <Typography sx={{ fontWeight: 650 }}>{record.priority}</Typography>
            <Typography sx={{ mt: 1 }}>{record.due}</Typography>
            <Typography variant="body2" color="text.secondary">
              Internal service target · Sample timing
            </Typography>
          </Section>
        </Stack>
      </Box>
      <Dialog
        open={Boolean(decision)}
        onClose={() => setDecision(null)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="decision-title"
      >
        <DialogTitle id="decision-title">
          {decision === 'Resolved'
            ? 'Confirm review outcome'
            : decision === 'Information needed'
              ? 'Request information'
              : 'Start review'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography>{record.title}</Typography>
            <TextField
              autoFocus
              required
              multiline
              minRows={3}
              label={decision === 'Information needed' ? 'Information needed' : 'Decision reason'}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <Alert severity="info">
              Preview only. No member action, outbound message, scheduling or publishing occurs.
            </Alert>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setDecision(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!reason.trim() || !record.owner}
            onClick={() => {
              if (decision) updateRecord(decideRecord(record, decision, reason));
              setDecision(null);
              setNotice('Sample review updated. No live action was taken.');
            }}
          >
            Confirm decision
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
