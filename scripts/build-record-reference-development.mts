// Pure preparation: preserve the exact live Dev dispatcher and all existing authorization.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
export function buildRecordReferenceDevelopment(definition: string) {
  const signature = 'admin_development_private.invoke_v1(text,uuid,text,jsonb,uuid)';
  assert.ok(
    definition.startsWith('CREATE OR REPLACE FUNCTION admin_development_private.invoke_v1('),
  );
  const anchor = 'into result using args;';
  assert.equal(definition.split(anchor).length, 2, 'Expected one authorized dispatch anchor');
  assert.ok(!definition.includes('portal_reference_private'), 'Already installed');
  const md5 = createHash('md5').update(definition).digest('hex');
  return `begin;set local lock_timeout='2s';set local statement_timeout='8s';
 do $guard$begin if md5(pg_get_functiondef('${signature}'::regprocedure))<>'${md5}' then
 raise exception 'Dev dispatcher drifted';end if;end$guard$;
 ${definition.replace(anchor, anchor + '\n  result:=portal_reference_private.project(p_name,args,result);')};
 commit;`;
}
