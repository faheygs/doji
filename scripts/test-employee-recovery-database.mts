// Focused recovery qualification: owned, network-disabled database; no hosted target.
import assert from 'node:assert/strict';
import { createCleanRoom } from './database/clean-room.mts';
import { source } from './database/integration.mts';
import {
  installDevelopmentBase,
  developmentDefinitions,
  developmentRealmSql,
  provisionDevelopmentFixture,
} from './database/admin-development-fixture.mts';
import { buildAdminDevelopmentSql } from './build-admin-development-sql.mts';
import { verifyEmployeeModerationRecovery } from './database/employee-moderation-recovery.mts';

assert.equal(process.argv.length, 2);
const room = createCleanRoom();
const sql = (body: string) =>
  room.sql('set role postgres;set search_path=public,extensions;\n' + body);
const member = '99790000-0000-4000-8000-000000000001';
try {
  await room.start();
  await installDevelopmentBase(room);
  sql(developmentRealmSql);
  sql(buildAdminDevelopmentSql(developmentDefinitions(sql)));
  provisionDevelopmentFixture(sql);
  for (const name of [
    'report_conversation_v1',
    'report_conversation_commands_v1',
    'report_ownership_v1',
    'safety_removal_conversation_v1',
    'safety_removal_reply_workflow_v1',
    'safety_removal_ownership_v1',
    'submitted_doji_terminal_v1',
  ])
    sql(source(`supabase/overlays/${name}.sql`));
  sql(`update portal_identity_private.employee_rpc_settings set enabled=true;
    update staff_workflow_private.settings set enabled=true,extended_enabled=true;
    update report_conversation_private.settings set enabled=true;
    update report_ownership_private.settings set enabled=true;
    insert into auth.users(id,aud,role,email,raw_user_meta_data)
    values('${member}','authenticated','authenticated','recovery@test.invalid',
      jsonb_build_object('terms_version','2026-08-20','privacy_version','2026-08-20',
        'terms_accepted_at',now(),'privacy_accepted_at',now()));
    insert into public.profiles(id,username,display_name)
    values('${member}','recovery_fixture','Synthetic recovery member');`);
  console.log('Focused recovery fixture ready.');
  await verifyEmployeeModerationRecovery(room, sql, member);
} finally {
  room.stop();
}
