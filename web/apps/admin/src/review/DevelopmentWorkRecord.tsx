import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Alert, Box, Button, Divider, Stack, TextField, Typography } from '@mui/material';
import { portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { readIdeaRecord } from '@doji/portal-data/idea-record';
import { readBusinessRecord, applicationFields } from '@doji/portal-data/business-record';
import { readSafetyRecord, requestFields } from '@doji/portal-data/safety-record';
import { Heading, Person, Section } from '../workspace/RecordPrimitives';

type ReviewData = {
  reference?: string | undefined;
  title: string;
  status: string;
  owner: string;
  author?: string;
  target?: string | null;
  fields: { label: string; value: string }[];
  history: { id: string; action: string; at: string; reason: string }[];
};
export async function readDevelopmentWorkRecord(
  controller: EmployeeSessionController,
  kind: string,
  id: string,
  signal: AbortSignal,
): Promise<ReviewData> {
  if (kind === 'suggestion') {
    const { idea, owner } = await readIdeaRecord(controller, id, signal);
    return {
      title: 'Submitted Doji',
      reference: idea.reference,
      status: idea.status,
      owner: owner.label || (owner.assignedTo ? 'Assigned employee' : 'Unassigned'),
      author: idea.author,
      fields: [
        { label: 'Submitted prompt', value: idea.body },
        { label: 'Doji type', value: idea.kind },
        ...idea.options.map((value, index) => ({ label: 'Option ' + (index + 1), value })),
      ],
      history: idea.history.map((row) => ({
        id: row.id,
        action: row.action,
        at: row.at,
        reason: row.reason,
      })),
    };
  }
  if (kind === 'business_application') {
    const { application, owner } = await readBusinessRecord(controller, id, signal);
    return {
      title: 'Business application',
      reference: application.reference,
      status: application.state,
      owner: owner.owner_label || (owner.assigned_to ? 'Assigned employee' : 'Unassigned'),
      fields: applicationFields.map(([key, label]) => ({
        label,
        value: application.details[key] ?? '',
      })),
      history: application.history.map((row) => ({
        id: String(row.revision),
        action: row.action,
        at: row.occurred_at,
        reason: row.internal_note || row.response,
      })),
    };
  }
  if (kind === 'external_intake') {
    const item = await readSafetyRecord(controller, id, signal, 'restricted_safety');
    return {
      title: 'Removal request',
      reference: item.reference,
      status: item.state,
      owner: item.assignedTo ? 'Assigned employee · name unavailable' : 'Unassigned',
      target: item.deadlineAt,
      fields: requestFields.map((key) => ({
        label: key.replaceAll('_', ' '),
        value: item.request[key],
      })),
      history: item.history.map((row) => ({
        id: row.id,
        action: row.action,
        at: row.at,
        reason: row.note || row.message,
      })),
    };
  }
  throw Error('This record type does not have a connected read in the redesigned workspace yet.');
}
export function DevelopmentWorkRecord({
  controller,
  kind: fixedKind,
}: {
  controller: EmployeeSessionController;
  kind?: string;
}) {
  const params = useParams();
  const id = params.id ?? '';
  const kind = fixedKind ?? params.kind ?? '';
  const { pathname } = useLocation();
  const inWorkspace = pathname.startsWith('/business/')
    ? ['business_application', 'business_privacy'].includes(kind)
    : ['report', 'appeal', 'suggestion', 'external_intake'].includes(kind);
  const state = controller.getSnapshot();
  const query = useQuery({
    enabled: inWorkspace && !!state.session,
    queryKey: state.session
      ? portalKey(state.session, kind === 'external_intake' ? 'safety' : 'work', {
          record: kind,
          id,
        })
      : ['denied-record'],
    queryFn: ({ signal }) => readDevelopmentWorkRecord(controller, kind, id, signal),
  });
  const data = query.isError ? undefined : query.data;
  if (!inWorkspace)
    return <Alert severity="warning">This record belongs to another workspace.</Alert>;
  const back = pathname.includes('/my-work/')
    ? pathname.startsWith('/business')
      ? '/business/my-work'
      : '/moderation/my-work'
    : pathname.startsWith('/business')
      ? '/business/work'
      : kind === 'suggestion'
        ? '/moderation/submitted-dojis'
        : '/moderation/removal-requests';
  return (
    <Stack spacing={3}>
      <Button component={Link} to={back} sx={{ alignSelf: 'flex-start' }}>
        Back
      </Button>
      <Heading title={data?.title ?? 'Review record'} description={data?.reference ?? id} />
      {query.isError && (
        <Alert
          severity="error"
          action={<Button onClick={() => void query.refetch()}>Retry</Button>}
        >
          Record unavailable. No sample evidence is displayed.
        </Alert>
      )}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,2fr) minmax(280px,1fr)' },
          gap: 3,
        }}
      >
        <Stack spacing={3}>
          <Section title="Review context">
            <Stack spacing={2}>
              {data ? (
                <>
                  {data.author && <Person name={data.author} />}
                  {data.fields.map((field) => (
                    <Box key={field.label}>
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ textTransform: 'capitalize' }}
                      >
                        {field.label}
                      </Typography>
                      <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                        {field.value || 'Not supplied'}
                      </Typography>
                    </Box>
                  ))}
                </>
              ) : (
                <Typography>
                  {query.isPending ? 'Loading Staging record…' : 'Unavailable'}
                </Typography>
              )}
            </Stack>
          </Section>
          <Section title="Decision">
            <Typography>
              The designed decision workflow for this record type is not connected. No actions are
              simulated.
            </Typography>
            <Stack direction="row" spacing={1.5} sx={{ mt: 2 }}>
              <Button variant="contained" disabled>
                {kind === 'suggestion' ? 'Approve Doji' : 'Resolve record'}
              </Button>
              <Button variant="outlined" disabled>
                Request information
              </Button>
            </Stack>
          </Section>
          <Section title="Internal notes">
            <TextField
              fullWidth
              multiline
              minRows={3}
              label="Add a note"
              disabled
              value=""
              helperText="Note saving is not connected for this record type."
            />
            <Button variant="contained" disabled sx={{ mt: 2 }}>
              Add note
            </Button>
          </Section>
          <Section title="Activity">
            <Stack spacing={2} divider={<Divider />}>
              {data?.history.map((row) => (
                <Box key={row.id}>
                  <Typography variant="body2" color="text.secondary">
                    {new Date(row.at).toLocaleString()}
                  </Typography>
                  <Typography>{row.action}</Typography>
                  {row.reason && (
                    <Typography sx={{ whiteSpace: 'pre-wrap' }}>{row.reason}</Typography>
                  )}
                </Box>
              ))}
              {data && !data.history.length && (
                <Typography>No events returned by the authorized record read.</Typography>
              )}
              {!data && <Typography>History unavailable until the record loads.</Typography>}
            </Stack>
          </Section>
        </Stack>
        <Stack spacing={3}>
          <Section title="Ownership">
            <TextField
              fullWidth
              disabled
              label="Owner"
              value={data?.owner ?? ''}
              helperText="Ownership changes are not connected for this record type."
            />
          </Section>
          <Section title="Priority & target">
            <Typography>Status: {data?.status ?? 'Unavailable'}</Typography>
            <Typography sx={{ mt: 1 }}>
              Target: {data?.target ? new Date(data.target).toLocaleString() : 'Not supplied'}
            </Typography>
            <Typography sx={{ mt: 1 }}>Priority: Not available</Typography>
          </Section>
        </Stack>
      </Box>
    </Stack>
  );
}
