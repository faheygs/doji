// Synthetic local PostgreSQL only. No hosted writes or identity provisioning.
import assert from 'node:assert/strict';
import { createCleanRoom } from './database/clean-room.mts';
import { installDevelopmentBase, developmentRealmSql, developmentFixtureId as id } from './database/admin-development-fixture.mts';
import { quote, source } from './database/integration.mts';
import { errorOutput } from './database/contracts.mts';
assert.equal(process.argv.length,2);
const room=createCleanRoom();
const sql=(q:string)=>room.sql('set role postgres;set search_path=public,extensions;\n'+q);
const client='client_01M3T5GJM7JZVQQ7CGHNJD0QMZ';
const call=(name:string,args:unknown={},subject='user_people_2',mfa=true)=>JSON.parse(sql(`begin;set local role doji_employee_application;
 select portal_identity_private.employee_people_rpc_v1('https://api.workos.com/user_management/${client}','${client}',
 '${subject}','session_people',${mfa},${quote(name)},${quote(JSON.stringify(args))}::jsonb);commit;`));
const page=(args:Record<string,unknown>={})=>call('employee_people_page_v1',{p_search:'',p_after:null,p_view:'all',p_manager:null,...args});
try{
 await room.start();await installDevelopmentBase(room);sql(developmentRealmSql);
 sql(`update portal_identity_private.employee_rpc_settings set enabled=true;
 ${Array.from({length:24},(_,i)=>i+1).map(n=>`select portal_identity_private.bind_identity('employee','user_people_${n}','${id(n)}','Synthetic directory test');
 select portal_identity_private.prepare_employee_actor_v1('${id(n)}','Synthetic directory test');
 select portal_identity_private.set_principal_state('${id(n)}',1,'active','Synthetic directory test');
 insert into public.admin_employees(id,display_name,status,roles) values('${id(n)}','Directory test ${n}','active',array['${n===1?'super_admin':'moderator'}']);
 insert into portal_identity_private.employee_contacts(id,email,verified_at) values('${id(n)}','people${n}@test.invalid',now());`).join('\n')}`);
 sql(source('supabase/overlays/employee_hr_v1.sql'));
 sql(`update portal_identity_private.employee_hr_settings set enabled=true;
 insert into portal_identity_private.employee_work_records(employee_id,team,title,manager_id) values('${id(2)}','People','Coordinator','${id(1)}');
 insert into portal_identity_private.employee_onboarding(id,name,personal_email,owner_id) values('${id(98)}','Private hire','private@test.invalid','${id(1)}');`);
 const identity=()=>sql('select jsonb_agg(to_jsonb(e) order by id) from public.admin_employees e');
 const members=()=>sql(`select md5(string_agg(pg_get_functiondef(oid)||coalesce(proacl::text,''),'' order by oid)) from pg_proc
 where prokind='f' and pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace)`);
 const before=identity(),memberBefore=members();
 sql(source('supabase/overlays/employee_people_v1.sql'));assert.throws(()=>page());
 sql('update portal_identity_private.employee_people_settings set enabled=true');
 const first=page(),second=page({p_after:first.items.at(-1).id});
 assert.deepEqual([first.items.length,second.items.length,first.hasMore,second.hasMore],[20,4,true,false]);
 const self=call('employee_people_self_v1').record;
 assert.deepEqual(Object.keys(self).sort(),['id','name','email','team','title','managerId','managerName'].sort());
 assert.equal(self.id,id(2));assert.equal(self.title,'Coordinator');assert.equal(self.managerName,'Directory test 1');
 assert.equal(page({p_view:'reports',p_manager:id(1)}).items[0].id,id(2));
 assert.equal(page({p_search:'Coordinator'}).items.length,1);assert.equal(page({p_search:'%'}).items.length,0);
 assert.equal(call('employee_people_record_v1',{p_id:id(98)}).record,null);
 assert.throws(()=>call('employee_people_self_v1',{p_id:id(1)}));
 assert.throws(()=>page({p_search:'x'.repeat(161)}));assert.throws(()=>page({private:true}));
 assert.throws(()=>call('employee_people_self_v1',{},'user_people_2',false));
 assert.throws(()=>call('employee_people_self_v1',{},'user_unknown'));
 const signature='portal_identity_private.employee_people_rpc_v1(text,text,text,text,boolean,text,jsonb)';
 for(const role of ['anon','authenticated','service_role','doji_employee','doji_business','doji_identity_resolver'])
  assert.equal(sql(`select has_function_privilege('${role}','${signature}','execute')`),'f');
 assert.throws(()=>sql(`set role doji_employee_application;select * from portal_identity_private.employee_work_records;`));
 assert.throws(()=>sql(`set role doji_employee_application;select portal_identity_private.employee_hr_rpc_v1(
 'https://api.workos.com/user_management/${client}','${client}','user_people_2','session_people',true,'employee_hr_record_v1','{"p_kind":"employee","p_id":"${id(2)}"}');`));
 assert.deepEqual(call('employee_people_channels_v1'),['staff:access:people']);
 sql(`update portal_identity_private.employee_work_records set title='Senior coordinator' where employee_id='${id(2)}';`);
 assert.equal(call('employee_people_self_v1').record.title,'Senior coordinator');
 assert.equal(sql(`select count(*) from public.domain_event_outbox where topic='staff:access:people' and event_type='employee.people.changed'`),'1');
 sql(`update portal_identity_private.employee_onboarding set title='Private change' where id='${id(98)}'`);
 assert.equal(sql(`select count(*) from public.domain_event_outbox where topic='staff:access:people'`),'1');
 assert.equal(identity(),before);
 sql(`update public.admin_employees set status='disabled' where id='${id(1)}'`);
 assert.equal(call('employee_people_record_v1',{p_id:id(1)}).record,null);assert.equal(call('employee_people_self_v1').record.managerId,null);
 assert.equal(sql(`select count(*) from public.domain_event_outbox where topic='staff:access:people'`),'2');
 sql(`update public.admin_employees set status='active' where id='${id(1)}'`);
 const saved=sql('select jsonb_agg(to_jsonb(w)) from portal_identity_private.employee_work_records w');
 sql(source('supabase/overlays/employee_people_v1.rollback.sql'));assert.throws(()=>page());
 assert.equal(sql('select jsonb_agg(to_jsonb(w)) from portal_identity_private.employee_work_records w'),saved);
 assert.equal(identity(),before);assert.equal(members(),memberBefore);
 console.log('PASS: safe directory projection, self scope, non-admin access, HR isolation, MFA, 20-row paging, live hints and retaining rollback.');
}catch(error){console.error(errorOutput(error,'stderr')||error);process.exitCode=1;}finally{await room.stop();}
