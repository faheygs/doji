import type { EmployeeRouteContract } from './employee-route-contracts.mts';
export const employeeDirectorySql = 'select portal_identity_private.employee_people_rpc_v1($1,$2,$3,$4,$5,$6,$7::jsonb) as result';
export const employeeDirectoryRoutes: Readonly<Record<string,string>> = /* @__PURE__ */ Object.freeze({
  '/employee/directory': 'employee_people_page_v1', '/employee/person': 'employee_people_record_v1', '/employee/me': 'employee_people_self_v1',
});
export const employeeDirectoryContracts = /* @__PURE__ */ freeze({
  employee_people_page_v1: { fields: ['p_search','p_after','p_view','p_manager'], types: ['text','uuid','text','uuid'], defaults: { p_search:'',p_after:null,p_view:'all',p_manager:null } },
  employee_people_record_v1: { fields:['p_id'],types:['uuid'],defaults:{} },
  employee_people_self_v1: { fields:[],types:[],defaults:{} },
  employee_people_channels_v1: { fields:[],types:[],defaults:{} },
});
function freeze(values: Record<string,EmployeeRouteContract>): Readonly<Record<string,EmployeeRouteContract>> {
  for(const c of Object.values(values)) { Object.freeze(c.fields);Object.freeze(c.types);Object.freeze(c.defaults);Object.freeze(c); }
  return Object.freeze(values);
}
