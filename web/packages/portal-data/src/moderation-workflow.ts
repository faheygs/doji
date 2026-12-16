import { employeeModerationRoutes } from '../../../../infra/portal-identity/employee-moderation-contracts.mts';
import type { createBusinessOwnership } from './business-claim';

export type ModerationWorkflowRequest = { name: string; args: Record<string, unknown> };
const routes = new Map(Object.entries(employeeModerationRoutes).map(([path, name]) => [name, path]));
const commands = new Set([
  'admin_assign_report_v1', 'admin_request_report_information_v1',
  'admin_escalate_report_workflow_v1', 'admin_assign_moderation_v2',
]);

export function createModerationWorkflow(options: Parameters<typeof createBusinessOwnership>[0], enabled: boolean) {
  return async (input: ModerationWorkflowRequest, beforeSend: () => void = () => {}) => {
    if (!enabled) throw Error('Moderation workflow is not enabled.');
    const path = routes.get(input.name);
    if (!path) throw Error('Unsupported moderation workflow.');
    const payload = structuredClone(input.args);
    const captured = options.state();
    const suggestion = payload.p_kind === 'suggestion' || payload.p_kind === 'suggestions';
    const capability = suggestion ? 'operations_read' : 'moderation_read';
    const current = () => {
      const state = options.state();
      if (!captured.session || state.phase !== 'ready' || state.session !== captured.session ||
        !state.operator?.capabilities[capability] ||
        (commands.has(input.name) && !suggestion && !state.operator.capabilities.moderation_write))
        throw Error('Employee moderation permission required.');
      options.transport.assertSessionFresh();
    };
    current();
    beforeSend();
    current();
    const result = await options.transport.request(path, { method: 'POST', body: payload });
    current();
    options.touch();
    return result;
  };
}
