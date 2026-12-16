// Focused regression entry; no remote targets, credentials, services or downloads.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { createCleanRoom } from './database/clean-room.mts';
import { source } from './database/integration.mts';
import {
  installDevelopmentBase,
  developmentDefinitions,
  developmentRealmSql,
  provisionDevelopmentFixture,
} from './database/admin-development-fixture.mts';
import { buildAdminDevelopmentSql } from './build-admin-development-sql.mts';
import { buildRecordReferenceDevelopment } from './build-record-reference-development.mts';
import { verifyReportEvidence } from './database/report-evidence.mts';
import { verifyEvidenceCompletion } from './database/report-evidence-completion.mts';

assert.equal(process.argv.length, 2, 'No remote targets accepted');
const room = createCleanRoom();
const sql = (s: string) => room.sql('set role postgres;set search_path=public,extensions;\n' + s);
const hash = createHash('sha256').update('a'.repeat(43)).digest('hex');
const call = (actor: string, name: string, args: Record<string, unknown>) =>
  JSON.parse(
    sql(`set session authorization doji_staging_development_login;set role doji_staging_development;
   select admin_development_private.invoke_v1('${hash}','${actor}','${name}',
   $args$${JSON.stringify(args)}$args$::jsonb,'${randomUUID()}');`),
  );
try {
  await room.start();
  await installDevelopmentBase(room);
  const base = developmentDefinitions(sql);
  sql(developmentRealmSql);
  sql(buildAdminDevelopmentSql(base));
  provisionDevelopmentFixture(sql);
  sql('update admin_development_private.settings set enabled=true');
  sql(source('supabase/overlays/portal_record_references_v1.sql'));
  sql(
    buildRecordReferenceDevelopment(
      JSON.parse(
        sql(
          "select to_json(pg_get_functiondef('admin_development_private.invoke_v1(text,uuid,text,jsonb,uuid)'::regprocedure))",
        ),
      ) as string,
    ),
  );
  sql(source('supabase/overlays/report_intake_preservation_v1.sql'));
  sql(`update portal_reference_private.settings set enabled=true;
   update report_intake_private.settings set enabled=true;
   insert into auth.users(id,aud,role,email,email_confirmed_at,raw_user_meta_data)
   select ('99010000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'authenticated','authenticated',
   'evidence-'||n||'@test.invalid',now(),jsonb_build_object('terms_version','2026-08-20',
   'privacy_version','2026-08-20','terms_accepted_at',now(),'privacy_accepted_at',now()) from generate_series(1,2)n;
   insert into public.profiles(id,username,display_name,timezone)
   select id,'evidence_'||right(id::text,1),'Synthetic member','America/Denver'
   from auth.users where email like 'evidence-%@test.invalid';`);
  verifyReportEvidence(sql, call);
  verifyEvidenceCompletion(sql, call);
} finally {
  room.stop();
}
