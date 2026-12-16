import { useLocation, useParams } from 'react-router-dom';
import { Alert } from '@mui/material';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { DevelopmentIdeaRecord } from './DevelopmentIdeaRecord';
import { DevelopmentRemovalRecord } from './DevelopmentRemovalRecord';
import { DevelopmentAppeal } from './DevelopmentAppeal';
import { DevelopmentReport } from './DevelopmentReport';

export function DevelopmentModerationWork({
  controller,
  kind: fixedKind,
}: {
  controller: EmployeeSessionController;
  kind?: string;
}) {
  const params = useParams(),
    location = useLocation();
  const id = params.id ?? '',
    kind = fixedKind ?? params.kind;
  const mine = location.pathname.startsWith('/moderation/my-work/');
  const back =
    '/moderation/' +
    (mine
      ? 'my-work'
      : kind === 'suggestion'
        ? 'submitted-dojis'
        : kind === 'appeal'
          ? 'reports'
          : 'removal-requests') +
    location.search;
  if (!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id))
    return <Alert severity="error">Record unavailable.</Alert>;
  if (kind === 'suggestion')
    return (
      <DevelopmentIdeaRecord key={id} controller={controller} id={id} back={back} />
    );
  if (kind === 'external_intake')
    return (
      <DevelopmentRemovalRecord key={id} controller={controller} id={id} back={back} />
    );
  if (kind === 'report') {
    const request = new URLSearchParams(location.search).get('request');
    const returnTo =
      request && /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(request)
        ? '/moderation/removal-requests/external_intake/' + request
        : back;
    return (
      <DevelopmentReport key={id} controller={controller} id={id} back={returnTo} />
    );
  }
  if (kind === 'appeal')
    return <DevelopmentAppeal key={id} controller={controller} id={id} back={back} />;
  return <Alert severity="error">This record is not part of moderation.</Alert>;
}
