import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const ideaQueueDispatcher =
  'portal_identity_private.employee_rpc_v1(text,text,text,text,boolean,text,jsonb)';

/** Project only an already-authorized, bounded employee page; preserve its dispatcher and ACL. */
export function employeeIdeaQueueState(original: string) {
  original = original.trimEnd();
  assert.ok(
    original.startsWith('CREATE OR REPLACE FUNCTION portal_identity_private.employee_rpc_v1('),
  );
  const anchor = ' end case;';
  assert.equal(original.split(anchor).length, 2, 'Expected one authorized dispatch');
  assert.ok(!original.includes('Unexpected employee idea state page'), 'Already projected');
  const projection = readFileSync(
    new URL('../supabase/overlays/employee_idea_queue_state_v1.fragment.sql', import.meta.url),
    'utf8',
  ).replaceAll('\r\n', '\n');
  const updated = original.replace(anchor, () => anchor + '\n' + projection);
  const hash = (body: string) => createHash('md5').update(body).digest('hex');
  const wrap = (before: string, after: string, rehearsal = false) => `begin;
set local lock_timeout='2s';set local statement_timeout='8s';
do $guard$begin
if md5(rtrim(pg_get_functiondef('${ideaQueueDispatcher}'::regprocedure),E'\\n\\r '))<>'${hash(before)}' then
 raise exception 'Employee dispatcher drifted';end if;
end$guard$;
${after};
${rehearsal ? 'rollback' : 'commit'};`;
  return {
    updated,
    install: wrap(original, updated),
    validate: wrap(original, updated, true),
    rollback: wrap(updated, original),
    originalHash: hash(original),
    installedHash: hash(updated),
  };
}
