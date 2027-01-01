// Employee-only same-origin routing. No new shared Worker/member endpoints.
import { employeeModerationRoutes } from './employee-moderation-contracts.mts';
import { employeeAccessRoutes } from './employee-access-contracts.mts';
import { employeeHrRoutes } from './employee-hr-contracts.mts';
import { employeeDirectoryRoutes } from './employee-directory-contracts.mts';
export interface EmployeeFeatureGates {
  employeeDirectoryEnabled?: boolean;
  employeeHrEnabled?: boolean;
  employeeAccessEnabled?: boolean;
  moderationRecoveryEnabled?: boolean;
  moderationWorkflowEnabled?: boolean;
  healthSnapshotEnabled?: boolean;
  announcementComposeEnabled?: boolean;
  historyReadsEnabled?: boolean;
  businessApplicationsEnabled?: boolean;
  businessPrivacyEnabled?: boolean;
  staffWorkflowEnabled?: boolean;
}
const direct: Readonly<Record<string, string>> = Object.freeze({
  '/staff-workflow/personal': 'get_admin_personal_work_page_v1',
  '/announcements/lifecycle': 'get_admin_announcement_lifecycle_page_v1',
  '/announcements/compose': 'admin_announcement_compose_v1',
  '/safety/page': 'get_admin_safety_removals_v1',
  '/safety/case': 'get_admin_safety_removal_v1',
  '/safety/target': 'get_admin_safety_target_v1',
  '/safety/create-report': 'admin_create_safety_report_v1',
  '/safety/command': 'admin_safety_removal_command_v1',
  '/business/page': 'get_admin_business_applications_page_v1',
  '/business/item': 'get_admin_business_application_v1',
  '/business/command': 'admin_business_application_command_v1',
  '/business-privacy/page': 'get_admin_business_privacy_page_v1',
  '/business-privacy/case': 'get_admin_business_privacy_case_v1',
  '/business-privacy/access': 'get_admin_business_privacy_access_v1',
  '/business-privacy/correction': 'get_admin_business_privacy_correction_v1',
  '/business-privacy/open': 'admin_business_privacy_open_v1',
  '/business-privacy/command': 'admin_business_privacy_command_v1',
  '/staff-workflow/page': 'get_admin_owned_work_page_v1',
  '/staff-workflow/inbox': 'get_admin_staff_work_page_v1',
  '/staff-workflow/safety': 'get_admin_safety_work_page_v1',
  '/staff-workflow/channels': 'get_admin_staff_event_channels_v1',
  '/staff-workflow/ownership': 'get_admin_case_ownership_v1',
  '/staff-workflow/command': 'admin_case_ownership_command_v1',
  '/staff-workflow/assignees': 'get_admin_case_assignees_v1',
});
export function employeeDirectRoute(path: string, method: string, config: EmployeeFeatureGates) {
  const deny = (message: string, status: number): never => {
    throw Object.assign(Error(message), { status });
  };
  // The retained browser entry cannot expose Staging directory routes.
  if ((import.meta as ImportMeta & { env?: { MODE?: string } }).env?.MODE !== 'connected' && Object.hasOwn(employeeDirectoryRoutes, path)) {
    if (method !== 'POST') deny('Invalid portal request.', 400);
    if (config.employeeDirectoryEnabled !== true) deny('Employee directory is not enabled.', 403);
    return employeeDirectoryRoutes[path]!;
  }
  if (Object.hasOwn(employeeHrRoutes, path)) {
    if (method !== 'POST') deny('Invalid portal request.', 400);
    if (config.employeeHrEnabled !== true) deny('HR is not enabled.', 403);
    return employeeHrRoutes[path]!;
  }
  if (Object.hasOwn(employeeAccessRoutes, path)) {
    if (method !== 'POST') deny('Invalid portal request.', 400);
    if (config.employeeAccessEnabled !== true)
      deny('Employee access management is not enabled.', 403);
    return employeeAccessRoutes[path]!;
  }
  if (path === '/moderation/recovery') {
    if (method !== 'POST') deny('Invalid portal request.', 400);
    if (config.moderationRecoveryEnabled !== true)
      deny('Decision recovery is not enabled.', 403);
    return 'employee_moderation_recovery_v1';
  }
  if (Object.hasOwn(employeeModerationRoutes, path)) {
    if (method !== 'POST') deny('Invalid portal request.', 400);
    if (config.moderationWorkflowEnabled !== true)
      deny('Moderation workflow is not enabled.', 403);
    return employeeModerationRoutes[path]!;
  }
  if (!Object.hasOwn(direct, path)) return null;
  if (method !== 'POST') deny('Invalid portal request.', 400);
  if (
    ['/staff-workflow/personal', '/announcements/lifecycle'].includes(path) &&
    config.historyReadsEnabled !== true
  )
    deny('History reads are not enabled.', 403);
  if (path === '/announcements/compose' && config.announcementComposeEnabled !== true)
    deny('Announcement composition is not enabled.', 403);
  if (path.startsWith('/business/') && config.businessApplicationsEnabled !== true)
    deny('Business review is not enabled.', 403);
  if (path.startsWith('/business-privacy/') && config.businessPrivacyEnabled !== true)
    deny('Business privacy is not enabled.', 403);
  if (path.startsWith('/staff-workflow/') && config.staffWorkflowEnabled !== true)
    deny('Staff workflow is not enabled.', 403);
  return direct[path] ?? null;
}
