// Owned network-disabled PostgreSQL; never connects to a hosted database.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createCleanRoom } from './database/clean-room.mts';
import { installDevelopmentBase, developmentRealmSql, developmentFixtureId as id } from './database/admin-development-fixture.mts';
import { quote, source } from './database/integration.mts';
import { errorOutput } from './database/contracts.mts';
assert.equal(process.argv.length,2);
const room = createCleanRoom();
const sql = (query: string) => room.sql('set role postgres;set search_path=public,extensions;\n'+query);
const client='client_01M3T5GJM7JZVQQ7CGHNJD0QMZ';
const call = (name: string,args: unknown,subject='user_hr_1',mfa=true) => JSON.parse(sql(`begin;set local role doji_employee_application;
 select portal_identity_private.employee_hr_rpc_v1('https://api.workos.com/user_management/${client}','${client}',
 '${subject}','session_hr',${mfa},${quote(name)},${quote(JSON.stringify(args))}::jsonb);commit;`));
const page = (kind='employee',more: Record<string,unknown>={}) => call('employee_hr_page_v1',{
 p_kind:kind,p_search:'',p_after:null,p_view:'all',p_manager:null,p_status:'all',p_owner:null,...more });
const get = (kind: string,target: string) => call('employee_hr_record_v1',{p_kind:kind,p_id:target}).record;
const save = (kind: string,target: string,expectedRevision: number,data: unknown,requestId=randomUUID()) => ({kind,target,expectedRevision,data,requestId});
const command = (input: unknown,subject?: string) => call('employee_hr_command_v1',{p_input:input},subject);
try {
 await room.start();await installDevelopmentBase(room);sql(developmentRealmSql);
 sql(`update portal_identity_private.employee_rpc_settings set enabled=true;
 ${[1,2,3,4].map(n=>`select portal_identity_private.bind_identity('employee','user_hr_${n}','${id(n)}','Synthetic HR test');
 select portal_identity_private.prepare_employee_actor_v1('${id(n)}','Synthetic HR test');
 select portal_identity_private.set_principal_state('${id(n)}',1,'active','Synthetic HR test');
 insert into public.admin_employees(id,display_name,status,roles) values('${id(n)}','HR test ${n}','active',array['${n===1?'super_admin':'moderator'}']);
 insert into portal_identity_private.employee_contacts(id,email,verified_at) values('${id(n)}','hr${n}@test.invalid',now());`).join('\n')}`);
 const fingerprint=()=>sql(`select md5(string_agg(pg_get_functiondef(p.oid)||coalesce(p.proacl::text,''),'' order by p.oid))
 from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace)`);
 const memberBefore=fingerprint(),employeesBefore=sql('select jsonb_agg(to_jsonb(e) order by id) from public.admin_employees e');
 sql(source('supabase/overlays/employee_hr_v1.sql'));
 assert.throws(()=>page());sql('update portal_identity_private.employee_hr_settings set enabled=true');
 const signature='portal_identity_private.employee_hr_rpc_v1(text,text,text,text,boolean,text,jsonb)';
 for(const role of ['anon','authenticated','service_role','doji_employee','doji_business','doji_identity_resolver'])
  assert.equal(sql(`select has_function_privilege('${role}','${signature}','execute')`),'f');
 assert.throws(()=>call('employee_hr_record_v1',{p_kind:'employee',p_id:id(2)},'user_hr_2'));
 assert.throws(()=>call('employee_hr_record_v1',{p_kind:'employee',p_id:id(2)},'user_hr_1',false));
 assert.throws(()=>call('employee_hr_record_v1',{p_kind:'employee',p_id:id(2),extra:true}));
 assert.equal(page().items.length,4);assert.equal(get('employee',id(2)).revision,0);
 assert.equal(get('onboarding',id(99)),null);
 const work=save('employee',id(2),0,{team:'Operations',title:'Coordinator',managerId:id(1)});
 assert.equal(command(work).after.revision,1);assert.equal(command(work).replayed,true);
 assert.throws(()=>command({...work,data:{...work.data as object,title:'Different'}}));
 assert.throws(()=>command({...work,requestId:randomUUID()}));
 assert.equal(page('employee',{p_view:'reports',p_manager:id(1)}).items[0].id,id(2));
 command(save('employee',id(3),0,{team:'Ops',title:'Associate',managerId:id(2)}));
 for(const managerId of [id(1),id(2),id(3)]) assert.throws(()=>command(save('employee',id(1),0,{team:'',title:'',managerId})));
 assert.throws(()=>command(save('employee',id(2),1,{team:'',title:'',managerId:id(99)})));
 assert.throws(()=>command(save('employee',id(2),1,{team:'',title:'',managerId:null,roles:['super_admin']})));
 const hire={name:'Synthetic new hire',email:'hire@test.invalid',team:'People',title:'Coordinator',managerId:id(1),ownerId:id(1),
  startDate:'2027-02-01',timezone:'America/Denver',status:'preparing'};
 const create=save('onboarding',id(20),0,hire);
 const created=command(create);assert.match(created.after.recordId,/^HR-\d{4,}$/);assert.equal(command(create).replayed,true);
 assert.equal(command(save('onboarding',id(20),1,{...hire,status:'ready'})).after.status,'ready');
 assert.equal(page('onboarding',{p_status:'ready',p_owner:id(1)}).items.length,1);
 assert.equal(page('onboarding',{p_owner:id(2)}).items.length,0);
 for(const patch of [{ownerId:null},{email:'invalid'},{timezone:'Not/Real'},{status:'active'},
  {status:'ready',startDate:null},{status:'ready',managerId:null},{status:'ready',team:''},{name:''}])
  assert.throws(()=>command(save('onboarding',id(21),0,{...hire,...patch})));
 assert.equal(command(save('onboarding',id(20),2,{...hire,status:'cancelled'})).after.status,'cancelled');
 assert.equal(page('onboarding',{p_status:'cancelled'}).items.length,1,'History remains visible');
 assert.equal(sql('select jsonb_agg(to_jsonb(e) order by id) from public.admin_employees e'),employeesBefore,'No identity or access mutation');
 assert.equal(sql(`select count(*) from public.domain_event_outbox where topic='staff:access:directory' and event_type='employee.directory.changed'`),'5');
 assert.equal(sql(`select count(*) from portal_identity_private.employee_hr_receipts`),'5');
 assert.throws(()=>page('employee',{p_search:'x'.repeat(161)}));
 assert.equal(page('employee',{p_search:'%'}).items.length,0);
 sql(`insert into portal_identity_private.employee_onboarding(id,name,owner_id) select
 ('99000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'Pagination hire '||n,'${id(1)}' from generate_series(1,101) n`);
 const first=page('onboarding'),second=page('onboarding',{p_after:first.items.at(-1).id}),third=page('onboarding',{p_after:second.items.at(-1).id});
 assert.deepEqual([first.items.length,second.items.length,third.items.length],[50,50,2]);
 assert.deepEqual([first.hasMore,second.hasMore,third.hasMore],[true,true,false]);
 assert.equal(page('onboarding',{p_search:'Pagination hire 101'}).items.length,1);
 const count=sql('select count(*) from portal_identity_private.employee_onboarding;select count(*) from portal_identity_private.employee_hr_receipts');
 sql(source('supabase/overlays/employee_hr_v1.rollback.sql'));assert.throws(()=>page());
 assert.equal(sql('select count(*) from portal_identity_private.employee_onboarding;select count(*) from portal_identity_private.employee_hr_receipts'),count);
 assert.equal(fingerprint(),memberBefore);
 console.log('PASS: HR permissions/MFA, bounded search, records, cycle prevention, owner/readiness validation, stale edits, exact retry, private hints and retaining rollback; member contracts unchanged.');
} catch(error){console.error(errorOutput(error,'stderr')||error);process.exitCode=1;} finally {await room.stop();}
