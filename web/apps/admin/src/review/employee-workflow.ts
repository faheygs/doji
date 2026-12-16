import type { EmployeeSessionController } from '@doji/portal-data/employee';

export function employeeWorkflowRequest(
  controller: EmployeeSessionController,
  input: { name: string; args: Record<string, unknown> },
  beforeSend?: () => void,
) {
  return controller.moderationWorkflow(input, beforeSend);
}
