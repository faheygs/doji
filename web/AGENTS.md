# React web workspace

Inherit root requirements. This is a separate npm workspace/lockfile, not part
of the Expo build. Use Node 24; install root dependencies and `npm ci --prefix web`.

| Package | Ownership |
| --- | --- |
| `apps/admin` | Vite, React Router; independent employee portal, full-page records, team management and Operations |
| `apps/business` | Vite, React Router; owned Doji login backed by independent WorkOS, applications, approval/setup/MFA and workspace |
| `apps/site` | Next.js static export, SEO/public/legal routes and retained safety DOM island; read its own AGENTS before code |
| `packages/ui` | MUI/Emotion Doji theme, layouts, shared components and standard verification TextField |
| `packages/portal-data` | Validated, projected reads/commands and session-scoped TanStack Query, never browser DB credentials |

Pinned majors: React 19.3, MUI 9 (community charts/date pickers), TanStack Query 5,
Vite 8, Next 16, TypeScript 6, Vitest 5, Playwright. Read manifests for exact versions.
Do not pull root React 19.2 into web or install paid MUI packages without approval.

## UI and data requirements

- Use MUI controls and their keyboard/focus behavior. Centralize branding in
  `packages/ui/src/theme.tsx`; use Doji orange/violet and readable primary actions.
  Check official MUI documentation and the installed version before changing
  component behavior. Prefer documented props and native interactions; do not
  invent replacement sorting, resizing or pagination when the library provides them.
  Verify the installed version against official documentation before adding overrides.
  A supported customization API is not a reason to replace a native component;
  require a specific product need. Research unresolved behavior and ask the owner
  when documentation and implementation evidence do not settle it.
  Desktop widths must use available space; a centered account form is not a
  width limit for the authenticated workspace. Test desktop and smaller widths.
- Home is greeting/next Doji/attention/quick access, not another queue. My work is
  current-employee assignments. Domain history is a status filter in the same
  table. Use explicit columns, avatars where identity matters, MUI pagination
  and different loading/no-results/unavailable states. Unknown totals stay unknown.
- Records use full-page layouts; consequential confirmations use MUI Dialog.
  Preserve drafts, assignee, navigation filters and uncertain-command retries.
  Do not add routine instruction banners, invented statistics or optimistic health.
- Queries are memory-only and scoped to realm, identity, epoch and authorized
  read area. Logout/lock/permission loss clears caches and fences late work.
  ID-only events invalidate reads; foreground/reconnect reauthorizes. No general
  polling or extra socket topology. The separately gated cached health summary is
  the narrow exception: one summary per visible/online minute, coalesced foreground
  recovery and mounted Operations reconciliation. Summary reads never call providers;
  detail uses stored delivery/workflow data and the existing bounded Sentry cache.
  Neither path may rescan member data or renew idle sessions automatically.
  Keep unavailable/stale/limited coverage explicit. Staging and production use the
  bounded cache; health broadcasts are disabled. Staff workflow realtime is
  unchanged; business realtime remains gated.
- Prepared monitor-history reads share health detail and reconciliation. Keep
  source-time expiry, disabled/unavailable/empty distinctions, and superseded
  versus recovered incidents explicit. Coverage/cleanup/history views share the
  existing deferred backend bundle and unchanged size limits. This source is not
  proof that capture or an independent watchdog has been enabled or qualified.
- Prepared Device reports share health detail and the deferred evidence bundle.
  Counts are incomplete device reports, not unique users, authoritative completions
  or success rates. Keep receipt/read times and disabled/empty/unavailable/stale
  states distinct; capped counts are lower bounds. No added query timer.
- Browser preview/sample fixtures must not enter connected artifacts. No real
  email, moderation or approval action in visual tests. Hosted acceptance is
  separate from fixture tests and requires explicit scope.

## Commands (from web)

`npm run dev:admin` (4310), `dev:business` (4311), `dev:site` (4312) bind loopback.
Default preview config is not a production-auth connection. For verification run
`npm run check`, `npm run build:connected --workspace @doji/admin`,
`npm run test:connected-artifacts`, `npm run test:browser`.
Root `npm run dev:admin` also starts the existing 4310 preview directly with
synthetic data and no login/MFA. Keep this shortcut disconnected; do not turn it
into a shared staging authentication bypass.
Install Playwright Chromium first. Package-only browser suites use dedicated
configs and exact prepared artifacts; do not claim them passed from default tests.
Build outputs under `dist`, `.next`, `out`, generated safety/legal assets and test
reports are ignored. Deployments must preserve the reviewed proxy/config/headers
and remain independent for admin, business and public sites.

Root `npm run build:admin-staging -- <new absolute output directory>` prepares
only the admin staging Pages artifact, with no env files or cloud writes. It runs
the existing connected bundle budgets. The separate staging-only proxy rejects
production bindings. Root `npm run dev:admin:staging-login` separately serves connected
React at `http://127.0.0.1:4313`, through the development-only fixed-staging relay.
No env/API keys are needed; it still requires a named staging login and MFA.
Keep `dev/` out of hosted bundles, preserve loopback/origin/cookie isolation, and
run `npm run test:admin-staging:browser` from web with synthetic upstreams.
Default Vite remains offline. Business/site/mobile staging are deferred.

`HrWorkspace` connects onboarding preparation, employee work records and reporting
lines only when `employeeHrEnabled` is qualified for that environment. Use private
HR commands, not access/identity commands. Keep active identity fields read-only,
ordinary saves reason-free, immutable uncertain retries and session-only drafts.
Reuse directory hints and the `team` read area; no extra socket or polling.
Ready for setup must never create an account, send mail or activate access.

Employee directory and My work information use the separate read-only
`employeeDirectoryEnabled` contract, never HR/Access reads as a fallback. Keep
20-row pages, server-derived self identity and professional fields only. Its
`staff:access:people` hint reconciles `team`; private HR hints stay admin-only.

Connected redesigned screens/clients live in `src/review/`, shared by persona Dev
and real employee-login Dev. `ReviewSessionView` retains the existing access gate;
only the persona bootstrap imports its developer transport. The optional
`moderationWorkflowEnabled` admits fixed employee operations and defaults off.
`review.html` with Vite mode `moderation-staging` is the hosted Staging entry; verify
`web/tests/moderation-staging-artifacts.ts` and preserve existing entry/total budgets.
It rejects non-Staging hosts. The protected Pages builder emits only this Staging
package, with workflow/recovery/access flags and no production artifact. The old connected
entry stays independently tested; it is not an alternate workspace destination.
Signed-in hosted acceptance remains separate from local build success.
The retained `connected` build mode excludes the redesigned Access command and
private access subscriber; `moderation-staging` retains both behind the runtime
flag. Check both artifacts and unchanged budgets when editing this boundary.
Submitted-Doji tables use the authorized page's `review_state` for assignment-aware
status, while `status` remains the decision/filter value. Older endpoints retain
decision-only compatibility; never infer ownership or fetch every row's detail.

Connected Dev reports keep Review/content mounted while standard MUI accordions
toggle Related cases and Activity. Do not remount evidence or refetch media on
these toggles. Original complaint text requires the explicit preserved-intake
contract after a decision; never reuse mutable reviewer notes as testimony.
Transient record-refresh failures retain loaded review content and unsaved selections
with an explicit warning; block new actions until a successful read. Denied or missing
records must remove protected content, not show that stale-read fallback.

Both Dev modes serve `/removal-reply.html` as a separate private-receipt test surface, never an
employee impersonation shortcut. It targets only the fixed Staging intake endpoint;
missing isolated Turnstile configuration disables sending. Do not put private receipt
codes in URLs/storage, expose service credentials, bypass verification or enable
its prepared staff-read aliases before the additive backend contracts are installed.

The local-only `/workspace-preview.html#/` entry connects the proposed MUI workspace
with in-memory mock records, onboarding and employee views. Its role selector is
not authorization; never connect it to live APIs or import it into connected entries.
Its Administration, Moderation, Business, HR and Employee experience routes have
separate navigation and scoped mock records; preserve those boundaries when extending it.
`playwright.workspace-preview.config.ts` verifies these UI-only workflows without
starting the public site or contacting external services.

`dev:admin:staging` uses the separate local persona entry at the same port instead.
Its issued developer token stays in Node, loaded from a private external env file
or shell/vault injection. The gateway/SQL are enabled only in staging; see current-state
guidance for access restrictions. The yellow `DOJI STAGE` strip identifies local
and hosted staging. The avatar-menu impersonation dialog must stay out of hosted
bundles; production never shows the strip.
Never import `dev/development-*` into hosted entries, broaden loopback/CORS checks,
fake MFA or bypass real persona permissions. Switching must discard session data;
test reload, late requests, revocation, and connected artifact exclusion.

The primary persona Dev document uses `DevelopmentWorkspace` with authorized Staging
data and the redesigned shell. All five app destinations stay present; unconnected
views must say unavailable, never fall back to mock rows or simulated success.
`development-main.tsx` owns root startup and directly imports the transport;
`DevelopmentApp` and `ActiveDevelopmentWorkspace` are component-only refresh
boundaries. Component refresh preserves the current session and drafts; transport
changes replace the document. Cancelling persona selection must not unmount work.
Submitted-Doji, removal-request and appeal uncertain intents survive record navigation only within
the same session object. Never treat a refreshed record as a command receipt or
automatically replay an intent. This memory is not durable reload recovery.
The separate `moderationRecoveryEnabled` path is enabled in employee-login Dev
against the installed Staging journal through existing cookie/CSRF RPC. It remains
off for developer impersonation and production. Employee-login live lost-acknowledgement,
full-reload and explicit-retry checks passed for reports, removals, appeals and
submitted Dojis; see the December 15 recovery release record for limits.
`useDecisionRecovery` reads on record mount and shares existing work/safety
invalidation; it never executes on mount, foreground or events. Only explicit
retry executes the original saved key. Failed reads block actions, permission/session
changes fence results, and confirmed receipts do not generate a new decision.
Do not enable another environment without its package, capacity and live qualification.
Connected artifacts retain the unchanged sign-in/core/feature/total budgets.
Shared-UI chunk grouping must preserve recursive dependencies and deferred routes.
Staging claims the complete initial-entry graph before grouping small employee
adapters into one authenticated chunk. Preserve recursive dependencies and verify
that commands never enter sign-in preloads. Route-only controls and investigation
views remain deferred. The retained connected build keeps its own grouping.
Staging alone uses pinned Terser with three safe compression passes and Rolldown's
standard output minification; preserve the existing byte budgets, browser target,
deferred import graph and the retained entry's minifier. Do not enable unsafe
compression or property mangling to meet a byte budget.
Run the emitted-module initialization check as well as source tests and a real
browser smoke check. Passing byte limits alone does not prove module startup.
Do not restore an “Existing portal” link. The connected report view supports information requests, replies and
documented workflow escalation and version-checked report assignment/reassignment
using the proposed design. Assignment uses the gated Staging ownership contracts,
requires a reassignment reason, and never offers clearing an assigned owner.
Removal requests use the separately gated Staging ownership read/command: select
the owner once, then collect only the reassignment reason. Urgent escalation retains
the owner and waiting state. Standard/restricted removal lists request
`external_intake` before server pagination; never mix reports/appeals into that view.
Shared `src/workspace`
components are presentation-only; they must not import mock data or role state.
Decision, priority and reopen dialogs use existing atomic commands with retained
uncertain payloads; source wiring does not prove live acceptance. Connected adapters
retain the HR, employee and administration designs while unavailable data/writes stay
disabled. Existing queue, directory and health reads remain permission-scoped; never
fake whole-queue sorting/filtering by applying it only to one cursor page. Workspace
boundaries are enforced before cursor limits, not by filtering a returned
global page. Dev My work/overview reads must request their workspace and validate
the response scope; cache keys and record/Back links must retain that workspace.
Shared welcome, table and toolbar presentation must not depend on the offline state provider.
Dev Reports/Appeals and Removal requests use `DevelopmentSafetyQueue` and the
Staging-only moderation queue v2 read. Kind, status, restricted and ownership
filters, native MUI column filtering and sorting run before keyset pagination.
Quick status presets clear the column filter; retain explicit owner/queue scope.
Keep session-scoped queue history on record/Back navigation. The overview v2 read
returns authorized aggregate counts and at most five urgent unassigned records,
with explicit standard/restricted coverage; never infer totals from one page.
`DevelopmentAppeal` shares persistent review/evidence presentation and existing
audited commands. Do not treat account-deletion closure as an upheld/reversed
decision, inherit the report owner, or expose release assignment. Appeal assignment
history and required-reason reassignment use the Staging-only assignment v2
contracts, as do submitted Dojis. Keep active independent-employee eligibility,
owner/admin authorization, no unassignment, terminal decisions, source/revision
checks and explicit immutable retries. Choose an owner once; reassignment asks
only for a reason. Assignment history is paginated separately from decisions.
These Dev routes do not authorize hosted exposure or production installation.
Only the explicit
`/workspace-preview.html` URL serves the full offline mock tree.
Its `dev/design-preview.tsx` entry must never import
the connected controller or transport; preview role changes are not authorization.
The hosted-login Dev server does not expose this mock entry. Both Dev entries
share a dedicated dependency cache, separate from the offline preview server.
