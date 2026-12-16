import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { employeeRecordReferences } from './employee-record-references.mts';

const source = readFileSync(
  new URL('../supabase/overlays/portal_identity_employee_rpc_v1.sql', import.meta.url),
  'utf8',
);
const original = source
  .slice(
    source.indexOf('create function portal_identity_private.employee_rpc_v1('),
    source.indexOf('revoke all on function portal_identity_private.employee_actor_v1'),
  )
  .replace('create function', 'CREATE OR REPLACE FUNCTION')
  .trim()
  .replace(/;$/, '');
const candidate = employeeRecordReferences(original);
assert.ok(
  candidate.updated.includes('result:=portal_reference_private.project(p_name,p_args,result)'),
);
assert.ok(
  candidate.updated.indexOf('Unexpected employee reference page') >
    candidate.updated.indexOf('end case;'),
);
assert.ok(candidate.updated.includes("r.kind='suggestion' and r.record_id=(e.value->>'id')::uuid"));
assert.ok(candidate.updated.includes('order by e.ordinality'));
assert.ok(candidate.updated.includes("jsonb_array_length(result->'items')>50"));
assert.ok(candidate.install.includes('as $$'));
assert.ok(candidate.rollback.includes(original));
assert.throws(() => employeeRecordReferences(candidate.updated));
assert.throws(() => employeeRecordReferences(original.replace(' end case;', '')));
console.log(
  'PASS: employee-only post-authorization projection, bounded ordered references, exact drift guard and retaining inverse.',
);
