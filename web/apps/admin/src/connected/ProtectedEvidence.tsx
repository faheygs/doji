import { lazy, Suspense } from 'react';
import { CircularProgress, Stack, Typography } from '@mui/material';
import { RecordSection } from '@doji/ui';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type { EvidenceReference } from '@doji/portal-data/moderation-evidence';

// Account/text cases do not load the media viewer until they have evidence references.
const EvidenceItem = lazy(() =>
  import('./ProtectedEvidenceItem').then((module) => ({ default: module.ProtectedEvidenceItem })),
);

export function ProtectedEvidence({
  controller,
  references,
  restricted,
  title,
  description,
  autoPreview = false,
  embedded = false,
}: {
  controller: EmployeeSessionController;
  references: EvidenceReference[];
  restricted: boolean;
  title: string;
  description: string;
  autoPreview?: boolean;
  embedded?: boolean;
}) {
  if (!references.length) return null;
  const media = (
    <Suspense fallback={<CircularProgress aria-label="Loading evidence viewer" />}>
      <Stack sx={{ gap: 3 }}>
        {references.map((reference, index) => (
          <EvidenceItem
            key={JSON.stringify(reference) + index}
            controller={controller}
            reference={reference}
            restricted={restricted}
            autoPreview={autoPreview}
            embedded={embedded}
          />
        ))}
      </Stack>
    </Suspense>
  );
  return embedded ? (
    media
  ) : (
    <RecordSection title={title}>
      <Typography sx={{ mb: 2 }}>{description}</Typography>
      {media}
    </RecordSection>
  );
}
