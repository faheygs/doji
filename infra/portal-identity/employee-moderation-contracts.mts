import type { EmployeeRouteContract } from './employee-route-contracts.mts';

// Employee-only dispatch to existing atomic Staging workflows. This does not
// expose the developer gateway or let the browser choose a SQL function.
export const employeeModerationSql =
  'select portal_identity_private.employee_moderation_rpc_v1($1,$2,$3,$4,$5,$6,$7::jsonb) as result';
export const employeeModerationRoutes: Readonly<Record<string, string>> = Object.freeze({
  '/moderation/overview-v2': 'admin_moderation_overview_v2',
  '/moderation/queue-v2': 'admin_moderation_queue_v2',
  '/moderation/report/conversation': 'admin_report_conversation_v1',
  '/moderation/report/history': 'admin_report_user_history_v2',
  '/moderation/report/assignees': 'admin_report_assignment_v1',
  '/moderation/report/assign': 'admin_assign_report_v1',
  '/moderation/report/request-information': 'admin_request_report_information_v1',
  '/moderation/report/escalate': 'admin_escalate_report_workflow_v1',
  '/moderation/assignees': 'admin_moderation_assignment_v2',
  '/moderation/assign': 'admin_assign_moderation_v2',
  '/moderation/assignment-history': 'admin_moderation_assignment_history_v2',
  '/moderation/removal/assignees': 'admin_safety_assignment_v1',
  '/moderation/removal/conversation': 'get_admin_safety_conversation_v1',
  '/moderation/submission': 'get_admin_idea_review_v1',
});
export const employeeModerationContracts: Readonly<Record<string, EmployeeRouteContract>> = {
  admin_moderation_overview_v2: { fields: ['p_queue'], types: ['text'], defaults: {} },
  admin_moderation_queue_v2: { fields: ['p_query'], types: ['jsonb'], defaults: {} },
  admin_report_conversation_v1: {
    fields: ['p_report_id', 'p_before_at', 'p_before_id', 'p_limit'],
    types: ['uuid', 'timestamp with time zone', 'uuid', 'integer'],
    defaults: { p_before_at: null, p_before_id: null, p_limit: 20 },
  },
  admin_report_user_history_v2: {
    fields: ['p_report_id', 'p_kind', 'p_before_at', 'p_before_id', 'p_limit'],
    types: ['uuid', 'text', 'timestamp with time zone', 'uuid', 'integer'],
    defaults: { p_kind: 'report', p_before_at: null, p_before_id: null, p_limit: 20 },
  },
  admin_report_assignment_v1: {
    fields: ['p_report_id', 'p_after'], types: ['uuid', 'uuid'], defaults: { p_after: null },
  },
  admin_assign_report_v1: {
    fields: ['p_report_id', 'p_command_id', 'p_target', 'p_expected_owner', 'p_expected_updated_at', 'p_reason'],
    types: ['uuid', 'uuid', 'uuid', 'uuid', 'timestamp with time zone', 'text'], defaults: {},
  },
  admin_request_report_information_v1: {
    fields: ['p_report_id', 'p_request_id', 'p_question', 'p_follow_up'],
    types: ['uuid', 'uuid', 'text', 'date'], defaults: { p_follow_up: null },
  },
  admin_escalate_report_workflow_v1: {
    fields: ['p_report_id', 'p_command_id', 'p_reason'], types: ['uuid', 'uuid', 'text'], defaults: {},
  },
  admin_moderation_assignment_v2: {
    fields: ['p_kind', 'p_id', 'p_after'], types: ['text', 'uuid', 'uuid'], defaults: { p_after: null },
  },
  admin_assign_moderation_v2: {
    fields: ['p_kind', 'p_id', 'p_revision', 'p_source_version', 'p_target', 'p_request_id', 'p_reason'],
    types: ['text', 'uuid', 'bigint', 'text', 'uuid', 'uuid', 'text'], defaults: {},
  },
  admin_moderation_assignment_history_v2: {
    fields: ['p_kind', 'p_id', 'p_before'], types: ['text', 'uuid', 'bigint'], defaults: { p_before: null },
  },
  admin_safety_assignment_v1: {
    fields: ['p_id', 'p_after'], types: ['uuid', 'uuid'], defaults: { p_after: null },
  },
  get_admin_safety_conversation_v1: { fields: ['p_id'], types: ['uuid'], defaults: {} },
  get_admin_idea_review_v1: { fields: ['p_kind', 'p_id'], types: ['text', 'uuid'], defaults: {} },
};
for (const contract of Object.values(employeeModerationContracts)) {
  Object.freeze(contract.fields);
  Object.freeze(contract.types);
  Object.freeze(contract.defaults);
  Object.freeze(contract);
}
Object.freeze(employeeModerationContracts);
