import { Box, Divider, Stack, Typography } from '@mui/material';
import FlagOutlined from '@mui/icons-material/FlagOutlined';
import GavelOutlined from '@mui/icons-material/GavelOutlined';
import ForumOutlined from '@mui/icons-material/ForumOutlined';
import { Person } from '../workspace/RecordPrimitives';
import type { CaseEvent, RelatedCase } from './related-report-history';
import type { HistoryPerson } from './report-history-contract';
import { readable } from './ReportReview';
import { CaseHistoryPanel } from './CaseHistoryPanel';

function Attribution({
  person,
  at,
  role,
}: {
  person: HistoryPerson | undefined;
  at: string | null;
  role: string;
}) {
  const time =
    at && Number.isFinite(Date.parse(at))
      ? new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'long' })
      : 'Time unavailable';
  return <Person name={person?.name ?? 'Identity unavailable'} secondary={`${role} · ${time}`} />;
}
function Statement({ label, text }: { label: string; text: string | null | undefined }) {
  return (
    <Box>
      <Typography variant="subtitle2" component="p" sx={{ mb: 0.5 }}>
        {label}
      </Typography>
      <Typography
        variant="body1"
        sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxWidth: '78ch' }}
      >
        {text?.trim() ? text : 'Not recorded.'}
      </Typography>
    </Box>
  );
}
function AppealContext({ appeal, linked }: { appeal: CaseEvent; linked: boolean }) {
  const context = appeal.context;
  const outcome =
    {
      upheld: 'Decision upheld',
      reversed: 'Decision overturned',
      pending: 'Awaiting appeal review',
      closed_account_deleted: 'Appeal closed after account deletion',
    }[appeal.state] ?? readable(appeal.state);
  return (
    <CaseHistoryPanel
      title="Appeal"
      subtitle={appeal.reference ?? 'Reference unavailable'}
      icon={ForumOutlined}
      tone="secondary"
    >
      {!linked && (
        <Typography variant="body2" color="text.secondary">
          The original decision is not in the loaded history.
        </Typography>
      )}
      <Attribution person={context?.actor} at={appeal.at} role="Submitted" />
      <Statement label="What they challenged" text={context?.statement} />
      <Divider />
      <Box sx={{ bgcolor: 'action.hover', borderRadius: 1, p: 2 }}>
        <Stack spacing={2}>
          <Typography variant="overline" color="text.secondary">
            Appeal review
          </Typography>
          <Typography variant="h6" component="h5">
            {outcome}
          </Typography>
          {appeal.state !== 'pending' || context?.reviewed_at ? (
            <>
              <Attribution
                person={context?.reviewer}
                at={context?.reviewed_at ?? null}
                role="Appeal reviewed"
              />
              <Statement label="Why this outcome was reached" text={context?.reason} />
            </>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No appeal review recorded yet.
            </Typography>
          )}
        </Stack>
      </Box>
    </CaseHistoryPanel>
  );
}
export function RelatedCaseContext({ group }: { group: RelatedCase }) {
  const chronological = [...group.events].reverse();
  const report = chronological.find((event) => event.kind === 'report');
  const decisions = chronological.filter((event) => event.kind === 'decision');
  const appeals = chronological.filter((event) => event.kind === 'appeal');
  const decisionIds = new Set(decisions.map((event) => event.id));
  return (
    <Stack spacing={0}>
      {report && (
        <CaseHistoryPanel
          title="The report"
          subtitle={readable(report.policy)}
          icon={FlagOutlined}
          tone="neutral"
        >
          <Attribution person={report.context?.actor} at={report.at} role="Reported" />
          <Statement
            label="Reporter’s complaint"
            text={
              report.context?.statement_source === 'preserved_intake'
                ? (report.context.statement ?? 'Original reporter statement unavailable.')
                : 'Original reporter statement unavailable.'
            }
          />
        </CaseHistoryPanel>
      )}
      {decisions.map((decision) => {
        const linkedAppeals = appeals.filter(
          (appeal) => appeal.context?.decision_id === decision.id,
        );
        return (
          <Box
            component="section"
            aria-label={`Decision and appeals ${decision.id}`}
            key={decision.id}
          >
            <CaseHistoryPanel
              title="Original decision"
              subtitle={readable(decision.action ?? 'unavailable')}
              icon={GavelOutlined}
              tone="primary"
            >
              <Attribution
                person={decision.context?.actor}
                at={decision.at}
                role="Decision recorded"
              />
              <Box
                component="dl"
                sx={{ m: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 1 }}
              >
                <Typography component="dt" variant="body2" color="text.secondary">
                  Policy
                </Typography>
                <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                  {readable(decision.policy)}
                </Typography>
                <Typography component="dt" variant="body2" color="text.secondary">
                  Current standing
                </Typography>
                <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                  {readable(decision.state)}
                </Typography>
              </Box>
              <Divider />
              <Statement label="Why this decision was made" text={decision.context?.reason} />
            </CaseHistoryPanel>
            {linkedAppeals.length > 0 && (
              <Stack spacing={2}>
                {linkedAppeals.map((appeal) => (
                  <AppealContext key={appeal.id} appeal={appeal} linked />
                ))}
              </Stack>
            )}
          </Box>
        );
      })}
      {appeals
        .filter((appeal) => !decisionIds.has(appeal.context?.decision_id ?? ''))
        .map((appeal) => (
          <AppealContext key={appeal.id} appeal={appeal} linked={false} />
        ))}
    </Stack>
  );
}
