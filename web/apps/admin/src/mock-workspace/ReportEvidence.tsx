import { useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { Person, Section } from './Patterns';
import type { WorkRecord } from './model';

export function ReportEvidence({ record }: { record: WorkRecord }) {
  const c = record.report!;
  const [revealed, setRevealed] = useState(false);
  return (
    <Stack spacing={3}>
      <Section title="Reported content">
        <Stack spacing={2}>
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ flexWrap: 'wrap', alignItems: 'center' }}
          >
            <Typography variant="body2">
              {c.target.kind} · {c.target.id}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Visibility: {c.visibility}
            </Typography>
          </Stack>
          <Person name={c.target.author} secondary={'@' + c.target.username} />
          {c.evidence !== 'available' ? (
            <Alert severity="warning">
              {c.evidence === 'missing'
                ? 'The target is no longer available. No violation finding has been inferred.'
                : 'Evidence could not be loaded. Decisions are blocked; the report is not empty.'}
            </Alert>
          ) : c.restricted && !revealed ? (
            <Box sx={{ p: 3, bgcolor: 'action.hover', borderRadius: 2 }}>
              <Typography sx={{ mb: 2 }}>Restricted evidence is hidden by default.</Typography>
              <Button onClick={() => setRevealed(true)}>View synthetic evidence summary</Button>
            </Box>
          ) : (
            <Box sx={{ p: 3, bgcolor: 'action.hover', borderRadius: 2 }}>
              <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {c.target.text}
              </Typography>
              {c.restricted && (
                <Button sx={{ mt: 2 }} onClick={() => setRevealed(false)}>
                  Hide summary
                </Button>
              )}
            </Box>
          )}
          <Typography color="text.secondary">{c.target.context}</Typography>
        </Stack>
      </Section>
      <Section title="Report details">
        <Stack spacing={2}>
          <Typography>
            <strong>Reported reason:</strong> {c.category}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Received {c.received} · Synthetic intake
          </Typography>
          <Typography>{c.reports[0]?.reason}</Typography>
          <Divider />
          <Typography variant="body2">
            Reports are allegations, not established violations. Reporter identities stay internal.
          </Typography>
          <Accordion disableGutters elevation={0}>
            <AccordionSummary
              expandIcon={<ExpandMore />}
              aria-controls="linked-report-details"
              id="linked-report-heading"
            >
              <Typography>
                {c.reports.length} report{c.reports.length === 1 ? '' : 's'} on this target
              </Typography>
            </AccordionSummary>
            <AccordionDetails id="linked-report-details">
              <Stack spacing={2} divider={<Divider />}>
                {c.reports.map((r) => (
                  <Stack key={r.id} spacing={1}>
                    <Typography variant="body2" color="text.secondary">
                      {r.id}
                    </Typography>
                    <Person name={r.reporter} />
                    <Typography>{r.reason}</Typography>
                  </Stack>
                ))}
              </Stack>
            </AccordionDetails>
          </Accordion>
        </Stack>
      </Section>
      {record.type === 'Removal request' && (
        <Section title="Removal intake">
          <Stack spacing={2}>
            <Typography>
              Requester: depicted person · Identity and authority recorded in the restricted intake.
            </Typography>
            <Typography>
              Request: nonconsensual intimate imagery · Exact target identified.
            </Typography>
            <Typography>
              Contact and signed statement: present in this synthetic fixture.
            </Typography>
            <Alert severity="warning">
              The legal deadline is independent of assignment and requests for more information.
              Closing as removed requires verified access revocation and identical-copy review.
            </Alert>
          </Stack>
        </Section>
      )}
    </Stack>
  );
}
