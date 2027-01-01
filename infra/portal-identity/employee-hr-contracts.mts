import type { EmployeeRouteContract } from './employee-route-contracts.mts';
export const employeeHrSql =
  'select portal_identity_private.employee_hr_rpc_v1($1,$2,$3,$4,$5,$6,$7::jsonb) as result';
export const employeeHrRoutes: Readonly<Record<string, string>> = Object.freeze({
  '/hr/page': 'employee_hr_page_v1', '/hr/record': 'employee_hr_record_v1', '/hr/command': 'employee_hr_command_v1',
});
// Freeze only this new value; browser route consumers do not need SQL schemas.
export const employeeHrContracts = /* @__PURE__ */ freezeContracts({
  employee_hr_page_v1: {
    fields: ['p_kind', 'p_search', 'p_after', 'p_view', 'p_manager', 'p_status', 'p_owner'],
    types: ['text', 'text', 'uuid', 'text', 'uuid', 'text', 'uuid'],
    defaults: { p_search: '', p_after: null, p_view: 'all', p_manager: null, p_status: 'all', p_owner: null },
  },
  employee_hr_record_v1: { fields: ['p_kind', 'p_id'], types: ['text', 'uuid'], defaults: {} },
  employee_hr_command_v1: { fields: ['p_input'], types: ['jsonb'], defaults: {} },
});
function freezeContracts(contracts: Record<string, EmployeeRouteContract>): Readonly<Record<string, EmployeeRouteContract>> {
  for (const contract of Object.values(contracts)) {
    Object.freeze(contract.fields); Object.freeze(contract.types); Object.freeze(contract.defaults); Object.freeze(contract);
  }
  return Object.freeze(contracts);
}
