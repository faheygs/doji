import { Box, Button, Divider, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Link as RouterLink } from 'react-router-dom';
import type { RelatedCase } from './related-report-history';
import { caseOutcome } from './related-case-outcome';
import { RelatedCaseContext } from './RelatedCaseContext';

export function RelatedCaseCard({ group, complete }: { group: RelatedCase; complete: boolean }) {
  const outcome = caseOutcome(group, complete);
  const reference = group.reference ?? 'Related case';
  return (
    <Stack
      component="article"
      aria-label={reference}
      spacing={3}
      className="doji-record-enter"
      sx={{ containerType: 'inline-size', containerName: 'case-history' }}
    >
      <Box
        sx={(theme) => ({
          p: 3,
          borderRadius: 2,
          background: `linear-gradient(110deg, ${alpha(theme.palette.secondary.main, 0.12)}, ${alpha(theme.palette.primary.main, 0.07)})`,
        })}
      >
        <Stack spacing={2.5}>
          <Stack
            direction="row"
            sx={{ justifyContent: 'space-between', alignItems: 'center' }}
            spacing={2}
          >
            <Box>
              <Typography variant="overline" color="text.secondary">
                {reference}
              </Typography>
              <Typography variant="h5" component="h3">
                {outcome.headline}
              </Typography>
            </Box>
            <Button
              variant="outlined"
              component={RouterLink}
              to={'/moderation/reports/' + group.id}
              sx={{ flexShrink: 0 }}
            >
              Open case
            </Button>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {outcome.reported}
          </Typography>
        </Stack>
      </Box>
      <Divider />
      <RelatedCaseContext group={group} />
    </Stack>
  );
}
