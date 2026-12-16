// Pure preparation from exact reviewed definitions; never connects to a database.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import type { DevelopmentDefinition } from './build-admin-development-sql.mts';
const quote = (s: string) => `'${s.replaceAll("'", "''")}'`;
function once(source: string, old: string, replacement: string) {
  assert.equal(source.split(old).length, 2, 'Expected one exact report-read anchor: ' + old);
  return source.replace(old, replacement);
}
export function buildReportConversationReads(definitions: readonly DevelopmentDefinition[]) {
  const names = ['get_admin_staff_work_page_v1', 'get_admin_personal_work_page_v1'];
  const pending =
    'exists(select 1 from report_conversation_private.requests q where q.report_id=r.id and q.responded_at is null)';
  const state = `case when ${pending} then 'waiting' else 'ready' end`;
  const sql: string[] = ["begin;set local lock_timeout='2s';set local statement_timeout='15s';"];
  for (const name of names) {
    const matches = definitions.filter((d) => d.schema === 'public' && d.name === name);
    assert.equal(matches.length, 1, 'One reviewed work-read definition required');
    const original = matches[0]!;
    const next = name.replace('_v1', '_conversation_v1');
    const signature = original.signature.replace(name, next);
    const md5 = createHash('md5').update(original.definition).digest('hex');
    sql.push(`do $guard$begin if md5(pg_get_functiondef(${quote(original.signature)}::regprocedure))<>${quote(md5)} then
      raise exception 'Report work-read definition drifted';end if;end$guard$;`);
    let body = once(
      original.definition,
      'CREATE OR REPLACE FUNCTION public.' + name + '(',
      'CREATE FUNCTION public.' + next + '(',
    );
    if (name === names[0]) {
      body = once(body, "'ready'::text work_state", state + ' work_state');
      body = once(
        body,
        "and (p_state in ('all','ready'))",
        "and (p_state='all' or p_state=" + state + ')',
      );
    } else
      body = once(
        body,
        "case when r.status='pending' then 'ready' else 'closed' end work_state",
        `case when r.status<>'pending' then 'closed' when ${pending} then 'waiting' else 'ready' end work_state`,
      );
    // A disabled candidate must fail closed, not imply that pending work is ready.
    body = once(
      body,
      'begin\n',
      'begin\n perform report_conversation_private.require_enabled();\n',
    );
    sql.push(
      body + ';',
      `revoke all on function ${signature} from public,anon,authenticated,service_role,
      doji_employee,doji_business,doji_employee_application,doji_staging_development;
      grant execute on function ${signature} to doji_employee;`,
    );
    sql.push(`insert into admin_development_private.routes(name,target,fields,types,defaults)
      select ${quote(next)},${quote(signature)}::regprocedure,fields,types,defaults
      from admin_development_private.routes where name=${quote(name)};`);
  }
  sql.push('commit;');
  return sql.join('\n');
}
