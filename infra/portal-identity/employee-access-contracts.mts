import type { EmployeeRouteContract } from './employee-route-contracts.mts';
export const employeeAccessSql =
  'select portal_identity_private.employee_access_rpc_v1($1,$2,$3,$4,$5,$6,$7::jsonb) as result';
export const employeeAccessRoutes: Readonly<Record<string, string>> = Object.freeze({
  '/administration/access': 'employee_access_snapshot_v1',
  '/administration/command': 'employee_access_command_v1',
  '/administration/history': 'employee_access_history_v1',
  '/administration/employees': 'employee_access_directory_v2',
});
export const employeeAccessContracts: Readonly<Record<string, EmployeeRouteContract>> = {
  employee_access_snapshot_v1: { fields: [], types: [], defaults: {} },
  employee_access_directory_v2: {
    fields: ['p_search', 'p_after', 'p_ids'], types: ['text', 'uuid', 'jsonb'],
    defaults: { p_search: '', p_after: null, p_ids: null },
  },
  employee_access_command_v1: { fields: ['p_input'], types: ['jsonb'], defaults: {} },
  employee_access_history_v1: {
    fields: ['p_target', 'p_before_at', 'p_before_id'],
    types: ['uuid', 'timestamp with time zone', 'uuid'],
    defaults: { p_before_at: null, p_before_id: null },
  },
  employee_access_channels_v1: { fields: [], types: [], defaults: {} },
};
for (const contract of Object.values(employeeAccessContracts)) {
  Object.freeze(contract.fields); Object.freeze(contract.types); Object.freeze(contract.defaults);
  Object.freeze(contract);
}
Object.freeze(employeeAccessContracts);
