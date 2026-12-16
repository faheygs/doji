import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const signature = 'portal_identity_private.employee_rpc_v1(text,text,text,text,boolean,text,jsonb)';
const projection = `
 if p_name in ('get_admin_report_case_v3','get_admin_appeal_case_v1') then
  result:=portal_reference_private.project(p_name,p_args,result);
 elsif p_name='get_admin_editorial_page_v1' and p_args->>'p_kind'='suggestions'
  and exists(select 1 from portal_reference_private.settings where singleton and enabled) then
  if jsonb_typeof(result->'items') is distinct from 'array' or jsonb_array_length(result->'items')>50 then
   raise exception 'Unexpected employee reference page';end if;
  result:=jsonb_set(result,'{items}',(select coalesce(jsonb_agg(
   e.value||jsonb_build_object('reference',r.reference) order by e.ordinality),'[]'::jsonb)
   from jsonb_array_elements(result->'items') with ordinality e(value,ordinality)
   left join portal_reference_private.records r on r.kind='suggestion' and r.record_id=(e.value->>'id')::uuid));
 end if;
`;
/** Apply only to a freshly captured employee dispatcher; preserve its authorization and ACL. */
export function employeeRecordReferences(original: string) {
  original = original.trimEnd();
  assert.ok(
    original.startsWith('CREATE OR REPLACE FUNCTION portal_identity_private.employee_rpc_v1('),
  );
  const anchor = ' end case;';
  assert.equal(original.split(anchor).length, 2, 'Expected exactly one authorized dispatch');
  assert.ok(!original.includes('Unexpected employee reference page'), 'Already projected');
  const updated = original.replace(anchor, () => anchor + projection);
  const wrap = (
    before: string,
    after: string,
  ) => `begin;set local lock_timeout='2s';set local statement_timeout='8s';
do $guard$begin if md5(rtrim(pg_get_functiondef('${signature}'::regprocedure),E'\\n\\r '))<>'${createHash('md5').update(before).digest('hex')}' then
raise exception 'Employee dispatcher drifted';end if;end$guard$;
${after};
commit;`;
  return { updated, install: wrap(original, updated), rollback: wrap(updated, original) };
}
