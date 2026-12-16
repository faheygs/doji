import { useState } from 'react';
import { Box, Stack, Tab, Tabs, Typography } from '@mui/material';
import type { RelatedCase } from './related-report-history';
import { caseOutcome } from './related-case-outcome';
import { RelatedCaseCard } from './RelatedCaseCard';

export function RelatedCaseBrowser({
  groups,
  complete,
}: {
  groups: RelatedCase[];
  complete: boolean;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Reconciliation may remove a case; never leave its stale details selected.
  const selected = groups.find((group) => group.id === selectedId) ?? groups[0];
  if (!selected) return null;
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          '@': 'minmax(0, 1fr)',
          '@1000/report-workspace': '240px minmax(0, 1fr)',
        },
        gap: 3,
      }}
    >
      <Box
        sx={{
          minWidth: 0,
          borderRight: { '@': 0, '@1000/report-workspace': 1 },
          borderColor: 'divider',
          pr: { '@': 0, '@1000/report-workspace': 2 },
        }}
      >
        <Typography component="p" variant="subtitle2" sx={{ mb: 2 }}>
          Case history · {groups.length}
          {complete ? '' : ' loaded'}
        </Typography>
        <Tabs
          orientation="vertical"
          value={selected.id}
          onChange={(_, id: string) => setSelectedId(id)}
          aria-label="Related cases"
          sx={{ '& .MuiTabs-indicator': { left: 0 } }}
        >
          {groups.map((group) => (
            <Tab
              key={group.id}
              value={group.id}
              id={`related-tab-${group.id}`}
              aria-controls={`related-panel-${group.id}`}
              sx={{
                alignItems: 'stretch',
                textAlign: 'left',
                maxWidth: 'none',
                mb: 1,
                borderRadius: 1,
                '&.Mui-selected': { bgcolor: 'action.selected' },
              }}
              label={
                <Stack component="span" spacing={0.5}>
                  <Typography component="span" variant="subtitle2">
                    {group.reference ?? 'Related case'}
                  </Typography>
                  <Typography component="span" variant="body2" color="text.primary">
                    {caseOutcome(group, complete).headline}
                  </Typography>
                  <Typography component="span" variant="caption" color="text.secondary">
                    {caseOutcome(group, complete).reported}
                  </Typography>
                </Stack>
              }
            />
          ))}
        </Tabs>
      </Box>
      <Box sx={{ minWidth: 0 }}>
        {groups.map((group) => (
          <Box
            key={group.id}
            role="tabpanel"
            id={`related-panel-${group.id}`}
            aria-labelledby={`related-tab-${group.id}`}
            hidden={group.id !== selected.id}
          >
            {group.id === selected.id && <RelatedCaseCard group={group} complete={complete} />}
          </Box>
        ))}
      </Box>
    </Box>
  );
}
