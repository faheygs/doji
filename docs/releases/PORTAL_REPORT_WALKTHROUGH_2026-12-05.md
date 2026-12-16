# Staging report walkthrough December 5 2026

Scope: localhost Dev at port 4313, connected to Staging `ohrcupagdoilkwhecict`.
No production, schema, permission, provider or build changes. The owner approved
synthetic report creation and uploaded the photo through @iphonetest1 in Staging.

## Retained test records

| Reference | Staging UUID | Purpose and final state |
| --- | --- | --- |
| RPT-0024 | `99350000-0000-4000-8000-000000000001` | Account report; pending and unassigned for the owner's assignment walkthrough |
| RPT-0025 | `99350000-0000-4000-8000-000000000002` | Separate verification report; assigned to Gavin, information request answered, In progress in Dev |
| RPT-0027 | `99350000-0000-4000-8000-000000000003` | Picture report; pending and unassigned, linked to the owner's Staging post |

The account fixtures use Test atlas 001 as reporter and Test atlas 021 as subject.
The picture report uses Test atlas 001 as reporter and @iphonetest1 as subject.
Its post is `1168b30d-a4b2-4369-a9ca-c8bea0ea21b3`, created December 5 at
17:28:45.762043 UTC. The existing stored image and visible post were unchanged.
No decision was made on any of these three reports.

Creation sources are `supabase/overlays/report_assignment_staging_fixture.sql`
and `supabase/overlays/report_picture_staging_fixture.sql`. Both default to rollback,
guard exact identities/records and absent admin-email configuration, and reject
replay. Rehearsals passed before separate commits. Reference sequence gaps from
rolled-back rehearsals are expected; references were not reset or fabricated.
No fixture generated a moderation notice or admin-email request. Preserve these
rows, reference mappings, request/reply and audit history; cleanup is a separate
authorized operation, not replay of the fixtures or deletion of evidence.

## Connected acceptance

- Empty Assign focused Owner and showed the inline assignee error without a write.
- Assign to me populated Gavin without saving. Explicit Assign persisted ownership,
  changed Pending to In progress and exposed Actions without browser refresh.
- Activity showed the saved assignment with actor, time and reason.
- Request information required a valid message, then updated conversation, status
  and activity. While waiting, ordinary closing/removal/repeated requests were absent.
- A synthetic reporter reply used the existing `member_reply_report_information_v1`
  under transaction-local authenticated claims for the exact test reporter. No Auth
  account or grant changed. Request `f2139c3a-7527-406b-84ae-9901e00dd8ed`, command
  key `staging-report-reply-20261205-0025`, returned `replayed=false`.
  The mounted record displayed the reply, In progress and restored ordinary actions
  without refresh. This qualifies backend-to-portal reconciliation, not a new phone
  reply acceptance run.
- Related cases showed distinct original decision and appeal reasons, actor names
  and dates, including the existing overturned historical case.
- Close and safety-action dialogs were inspected for required fields and cancelled;
  no closing, quarantine, removal, ban or appeal decision was executed this pass.
- RPT-0027 authorized and rendered the real protected Staging photo in Review,
  next to the complaint, with content type, visibility, posted time, Doji and audience.
  No public-media fallback or copied/mock image was used.

## Local corrections and checks

Assignment now uses MUI Button's supported loading state during its command and
read reconciliation; it does not offer Retry while the first request is running.
The staged owner remains visible through reconciliation. Assignment success,
rejection and uncertain outcomes use distinct MUI Alert severities. Message fields
state their existing 10–1,000-character requirement.

Eligible assigned reviewers retain the documented restricted safety exception while
waiting; ordinary decisions remain unavailable. The existing restricted permissions
and required action fields still apply. This menu correction is local Dev source,
not qualification of an executed restricted command.

74 focused tests passed across nine report/assignment/conversation/history/command
files. Web TypeScript and changed-file ESLint passed. Tests cover delayed save/read
reconciliation, explicit identical retry, revoked eligibility, required assignment,
waiting actions and live invalidation. This is not a full release-gate run.

## Outstanding before complete workflow qualification

- Legacy decision commands overwrite `reports.notes`. Immutable complaint storage
  and preservation need a separately approved Staging backend correction; Dev does
  not attribute overwritten decision text to the reporter.
- The hosted queue still returns generic Content report titles, duplicating Type.
  Meaningful bounded queue projection needs a separate backend read correction;
  do not add per-row detail fetches to decorate the table.
- This pass did not execute final enforcement, reversal, media retention/restoration
  or a fresh phone reply. Existing historical fixtures are not command acceptance.

The user-facing picture screenshot is private local evidence, not a tracked asset.
