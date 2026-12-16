import { lazy, Suspense, useState } from 'react';
import { Accordion, AccordionSummary, AccordionDetails, CircularProgress } from '@mui/material';
import type { ModerationRecord } from '@doji/portal-data/moderation-record';

const Contents = lazy(() =>
  import('./ModerationHistoryContents').then((module) => ({
    default: module.ModerationHistoryContents,
  })),
);

export function ModerationHistory({ item }: { item: ModerationRecord }) {
  const [opened, setOpened] = useState(false);
  return (
    <Accordion
      onChange={(_event, expanded) => {
        if (expanded) setOpened(true);
      }}
      slotProps={{ transition: { unmountOnExit: true } }}
    >
      <AccordionSummary aria-controls="moderation-history-content" id="moderation-history-toggle">
        Case history
      </AccordionSummary>
      <AccordionDetails id="moderation-history-content">
        {opened && (
          <Suspense fallback={<CircularProgress aria-label="Loading case history" />}>
            <Contents
              key={JSON.stringify([
                item.report.history.workflow,
                item.appeal?.history,
                item.appeal?.appeal,
              ])}
              item={item}
            />
          </Suspense>
        )}
      </AccordionDetails>
    </Accordion>
  );
}
