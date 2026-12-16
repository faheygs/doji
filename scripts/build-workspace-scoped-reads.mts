import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
type Definition = { signature: string; definition: string };
const digest = (s: string) => createHash('md5').update(s).digest('hex');
const kinds = {
  moderation: ['report', 'appeal', 'suggestion', 'external_intake'],
  business: ['business_application', 'business_privacy'],
} as const;
const once = (source: string, from: string, to: string) => {
  assert.equal(source.split(from).length, 2, 'Workspace read anchor changed: ' + from);
  return source.replace(from, to);
};
/** Exact-definition Staging-only patch; existing all/single-kind callers and ACLs stay intact. */
export function buildWorkspaceScopedReads(definitions: readonly Definition[]) {
  const names = [
    'get_admin_staff_work_page_conversation_v1',
    'get_admin_personal_work_page_conversation_v1',
  ];
  const changes = names.map((name) => {
    const matches = definitions.filter((d) =>
      d.signature.replace(/^public\./, '').startsWith(name + '('),
    );
    assert.equal(matches.length, 1, 'One exact Staging conversation read required');
    const original = matches[0]!;
    assert.ok(
      !original.definition.includes('workspace_moderation'),
      'Workspace scope already installed',
    );
    let next = once(
      original.definition,
      "p_kind not in ('all',",
      "p_kind not in ('workspace_moderation','workspace_business','all',",
    );
    for (const [workspace, members] of Object.entries(kinds))
      for (const kind of members)
        next = once(
          next,
          `p_kind in ('all','${kind}')`,
          `p_kind in ('all','${kind}','workspace_${workspace}')`,
        );
    next = once(
      next,
      'return result;',
      `if p_kind in ('workspace_moderation','workspace_business') then
 result:=result||jsonb_build_object('workspace',replace(p_kind,'workspace_',''),
 'authorized_queues',(select coalesce(jsonb_agg(q),'[]'::jsonb) from jsonb_array_elements_text(result->'authorized_queues') q
 where (p_kind='workspace_moderation' and q in ('report','appeal','suggestion','external_intake'))
 or (p_kind='workspace_business' and q in ('business_application','business_privacy'))));
 end if;
 return result;`,
    );
    return { ...original, next };
  });
  const transaction = (reverse: boolean) =>
    [
      "begin;set local lock_timeout='2s';set local statement_timeout='8s';",
      ...changes.map(
        (
          c,
        ) => `do $guard$begin if md5(pg_get_functiondef('${c.signature}'::regprocedure))<>'${digest(reverse ? c.next : c.definition)}'
 then raise exception 'Workspace read definition drifted';end if;end$guard$;
 ${reverse ? c.definition : c.next};`,
      ),
      'commit;',
    ].join('\n');
  return { apply: transaction(false), rollback: transaction(true) };
}
