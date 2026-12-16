import { createEmployeeModerationRecovery } from './employee-moderation-recovery.mts';
import {
  employeeSharedStagingClient,
  employeeSharedIssuerClient,
  employeeStagingOrigin,
  employeeStagingProject,
} from './employee-contracts.mts';
import type { EmployeeApplication, PortalExecute } from './employee-contracts.mts';

export const recoveryOperation = 'employee_moderation_recovery_v1';
export function withEmployeeRecovery(
  application: EmployeeApplication,
  execute: PortalExecute,
  config: {
    moderationRecoveryEnabled?: boolean;
    origin: string;
    clientId: string;
    issuerClientId?: string;
    database: { projectRef: string };
  },
): EmployeeApplication {
  if (config.moderationRecoveryEnabled !== true) return application;
  if (
    config.origin !== employeeStagingOrigin ||
    config.database.projectRef !== employeeStagingProject ||
    config.clientId !== employeeSharedStagingClient ||
    config.issuerClientId !== employeeSharedIssuerClient
  )
    throw Error('Employee recovery configuration unavailable');
  const recover = createEmployeeModerationRecovery(execute, {
    enabled: true,
    environment: 'staging',
    project: employeeStagingProject,
  });
  return {
    authorize: (...args) => application.authorize(...args),
    async command(actor, input, signal) {
      if (input.name === recoveryOperation) return recover(actor, input.args, signal);
      // Old tabs must not bypass the journal or its owner check once enabled.
      if (
        [
          'admin_decide_report_v3',
          'admin_review_moderation_appeal',
          'admin_safety_removal_command_v1',
        ].includes(input.name) ||
        (input.name === 'admin_editorial_command_v1' && input.args.p_kind === 'suggestions')
      )
        throw Object.assign(Error('Reopen this record before continuing.'), { status: 409 });
      return application.command(actor, input, signal);
    },
  };
}
