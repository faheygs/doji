import { useState } from 'react';
import { Alert, Button, Stack, Typography } from '@mui/material';
import type { WorkRecord } from './model';
import { useMock } from './state';
import { Link } from './navigation';
import { Heading, Section } from './Patterns';
import { ReportEvidence } from './ReportEvidence';
import { ReportReview } from './ReportReview';
import { ReportOwnership } from './ReportOwnership';
import { ReportActivity } from './ReportActivity';
import { ReportPriority } from './ReportPriority';
import { ReportActions } from './ReportActions';
import { ReportRecordLayout } from '../workspace/ReportRecordLayout';
import { workspacePath } from './workspaces';

export function ReportDetail({ record, back }: { record: WorkRecord; back: string }) {
  const { viewer, workspace } = useMock();
  const [tab, setTab] = useState(0);
  const c = record.report!;
  if (c.restricted && !viewer.admin)
    return (
      <Stack spacing={3}>
        <Button component={Link} to={back} sx={{ alignSelf: 'flex-start' }}>
          Back
        </Button>
        <Heading
          title="Restricted review"
          description="This record requires restricted safety access. Its evidence and actions are not available to this preview role."
        />
      </Stack>
    );
  return (
    <ReportRecordLayout
      title={record.title}
      description={`${record.type} · ${record.id}`}
      back={workspacePath(back, workspace)}
      tab={tab}
      setTab={setTab}
      action={<ReportActions record={record} review={() => setTab(1)} />}
      panels={[
        <ReportEvidence key="evidence" record={record} />,
        <ReportReview key="review" record={record} />,
        <ReportActivity key="activity" record={record} />,
      ]}
      sidebar={
        <>
          <Section title="Ownership">
            <ReportOwnership record={record} />
          </Section>
          <Section title="Review details">
            <Stack spacing={2}>
              <Typography component="div">
                <strong>Status:</strong> <span>{record.status}</span>
              </Typography>
              <Typography>
                <strong>Priority:</strong> {record.priority}
              </Typography>
              {c.restricted && (
                <Typography color="warning.main">Restricted safety review</Typography>
              )}
              {record.status !== 'Resolved' && (
                <Typography component="div">
                  <strong>Internal target:</strong> <span>{record.due}</span>
                </Typography>
              )}
              {record.type === 'Removal request' && (
                <Alert severity="warning">
                  Legal deadline: 24 Nov 2026, 08:30 Mountain (synthetic valid-request receipt + 48
                  hours). Take action as soon as possible; assignment and follow-up do not extend
                  it.
                </Alert>
              )}
              <ReportPriority record={record} />
            </Stack>
          </Section>
        </>
      }
    />
  );
}
