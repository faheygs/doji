import { Stack, Typography } from '@mui/material';
import type { WorkRecord } from './model';
import { Person, Section } from './Patterns';

export function ReportReview({ record }: { record: WorkRecord }) {
  const c = record.report!;
  return (
    <Stack spacing={3}>
      {c.escalation && (
        <Section title="Escalated for attention">
          <Stack spacing={1.5}>
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>{c.escalation.reason}</Typography>
            <Person
              name={c.escalation.actor}
              secondary={new Date(c.escalation.at).toLocaleString()}
            />
          </Stack>
        </Section>
      )}
      {c.followUp && (
        <Section title="Awaiting information">
          <Stack spacing={1.5}>
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>{c.followUp.question}</Typography>
            {c.followUp.due && <Typography>Follow-up date: {c.followUp.due}</Typography>}
          </Stack>
        </Section>
      )}
      {c.response && (
        <Section title="Response received">
          <Stack spacing={1.5}>
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>{c.response.text}</Typography>
            <Person name={c.response.actor} secondary={new Date(c.response.at).toLocaleString()} />
          </Stack>
        </Section>
      )}
      {c.decision && (
        <Section title="Recorded decision">
          <Stack spacing={1.5}>
            <Typography sx={{ fontWeight: 650 }}>{c.decision.label}</Typography>
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>{c.decision.reason}</Typography>
            {c.decision.policy && (
              <Typography>
                <strong>Policy:</strong> {c.decision.policy.replaceAll('_', ' ')}
                {' · '}
                <strong>Severity:</strong> {c.decision.severity.replace('_', ' ')}
              </Typography>
            )}
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>
              <strong>Member / requester response:</strong> {c.decision.notice}
            </Typography>
            <Typography>
              <strong>Content:</strong> {c.visibility} · <strong>Account:</strong>{' '}
              {c.decision.account.replaceAll('_', ' ')}
            </Typography>
            <Person name={c.decision.actor} secondary={new Date(c.decision.at).toLocaleString()} />
          </Stack>
        </Section>
      )}
      {(c.accessReview || c.copiesReview) && (
        <Section title="Removal verification">
          <Stack spacing={1.5}>
            {c.accessReview && (
              <Typography>
                <strong>Access verification:</strong> {c.accessReview}
              </Typography>
            )}
            {c.copiesReview && (
              <Typography>
                <strong>Copy review:</strong> {c.copiesReview}
              </Typography>
            )}
          </Stack>
        </Section>
      )}
      {!c.followUp && !c.response && !c.decision && !c.escalation && (
        <Section title="Review summary">
          <Typography color="text.secondary">
            {record.owner
              ? 'No review findings recorded yet.'
              : 'Review has not started. This record is awaiting assignment.'}
          </Typography>
        </Section>
      )}
    </Stack>
  );
}
