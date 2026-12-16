import type { ReportCase } from './report-model';

export function initialReport(id: string): ReportCase | undefined {
  if (!['RPT-1041', 'RPT-1038', 'SAFE-1042'].includes(id)) return undefined;
  const safety = id === 'SAFE-1042';
  const closed = id === 'RPT-1038';
  return {
    revision: 0,
    received: '22 Nov 2026, 08:30 Mountain',
    restricted: safety,
    category: safety
      ? 'Nonconsensual intimate imagery'
      : closed
        ? 'Impersonation'
        : 'Harassment and bullying',
    evidence: 'available',
    visibility: 'Visible',
    target: {
      id: safety ? 'POST-482' : closed ? 'MEM-219' : 'COMMENT-781',
      kind: safety ? 'Post' : closed ? 'Profile' : 'Comment',
      author: closed ? 'Robin Ellis' : 'Sam Parker',
      username: closed ? 'robin.ellis' : 'sam.parker',
      text: safety
        ? 'Sensitive media is omitted from this synthetic preview.'
        : closed
          ? 'Robin Ellis · Weekend walks, books and photography.'
          : 'You keep ignoring me. I will comment on every post until you answer.',
      context: safety
        ? 'Exact reported post identified. Media access and identical copies require separate verification.'
        : closed
          ? 'Reporter alleged impersonation. The reviewed profile did not claim the reporter’s identity.'
          : 'Reply to Casey Rivera’s “Weekend walk” post. Earlier context: “Please stop contacting me.”',
    },
    reports: safety
      ? [
          {
            id: 'SAFE-1042',
            reporter: 'Depicted person (identity withheld)',
            reason: 'I did not consent to this image being shared. Please remove it.',
          },
        ]
      : closed
        ? [{ id, reporter: 'Casey Rivera', reason: 'This profile may be pretending to be me.' }]
        : [
            {
              id,
              reporter: 'Casey Rivera',
              reason: 'I asked this person to stop. They keep commenting.',
            },
            {
              id: 'RPT-1040',
              reporter: 'Alex Quinn',
              reason: 'Repeated unwanted contact in this thread.',
            },
            {
              id: 'RPT-1039',
              reporter: 'Jamie Reed',
              reason: 'This comment targets the post author.',
            },
          ],
    ...(closed
      ? {
          decision: {
            action: 'no_violation' as const,
            label: 'No violation found',
            reason: 'The profile does not claim to represent the reporter.',
            notice: 'We reviewed the reported profile and did not find impersonation.',
            policy: '',
            severity: '',
            account: 'Unchanged',
            actor: 'Jordan Lee',
            at: '2026-11-21T17:00:00Z',
          },
        }
      : {}),
    events: [
      {
        at: closed ? '2026-11-21T15:30:00Z' : '2026-11-22T15:30:00Z',
        actor: 'Intake',
        text: 'Report received. Allegations await review.',
      },
    ],
  };
}
