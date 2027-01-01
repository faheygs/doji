import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeApplicationAdapter } from '../infra/portal-identity/employee-application-adapter.mts';
import { employeeDirectorySql, employeeDirectoryContracts } from '../infra/portal-identity/employee-directory-contracts.mts';
import { employeeDirectRoute } from '../infra/portal-identity/employee-direct-routes.mts';
import { createEmployeeResources } from '../infra/portal-identity/employee-resources.mts';
import { testEmployee as actor } from './employee-test-fixtures.mts';
const signal=()=>AbortSignal.timeout(1000);
test('directory contracts and routes are fixed, frozen and off by default',async()=>{
 for(const c of Object.values(employeeDirectoryContracts))for(const v of [c,c.fields,c.types,c.defaults])assert.ok(Object.isFrozen(v));
 assert.throws(()=>employeeDirectRoute('/employee/directory','POST',{}));
 assert.throws(()=>employeeDirectRoute('/employee/me','GET',{employeeDirectoryEnabled:true}));
 assert.equal(employeeDirectRoute('/employee/me','POST',{employeeDirectoryEnabled:true}),'employee_people_self_v1');
 assert.equal(employeeDirectRoute('/employee/private','POST',{employeeDirectoryEnabled:true}),null);
 await assert.rejects(createEmployeeApplicationAdapter(async()=>assert.fail()).command(actor,{name:'employee_people_self_v1',args:{}},signal()),{status:403});
});
test('directory uses the dedicated bridge and rejects identity injection',async()=>{
 let count=0;
 const app=createEmployeeApplicationAdapter(async(role,sql,args)=>{
  count++;assert.equal(role,'doji_employee_application');assert.equal(sql,employeeDirectorySql);
  assert.equal(args[5],'employee_people_self_v1');assert.equal(args[6],'{}');return {};
 },{employeeDirectoryEnabled:true});
 await app.command(actor,{name:'employee_people_self_v1',args:{}},signal());
 await assert.rejects(app.command(actor,{name:'employee_people_self_v1',args:{p_id:'other'}},signal()),{status:400});
 await assert.rejects(app.command({...actor,mfaVerified:false} as unknown as typeof actor,{name:'employee_people_self_v1',args:{}},signal()),{status:403});
 assert.equal(count,1);
});
test('directory-only tokens contain no private HR, workflow or moderation channels',async()=>{
 const user_id='98000000-0000-4000-8000-000000000002';let active=true;let channels:unknown=['staff:access:people'];
 const app=createEmployeeResources({authorize:async()=>{if(!active)throw Error('revoked');return {user_id,capabilities:{moderation_read:false}};},
  command:async(_actor,input)=>{assert.equal(input.name,'employee_people_channels_v1');return channels;}},
 {employeeDirectoryEnabled:true,storageOrigin:'https://ohrcupagdoilkwhecict.supabase.co',signStorage:async()=>assert.fail(),
  signRealtime:async(request)=>{assert.deepEqual(request.capability,{'staff:access:people':['subscribe']});return request;}});
 await app.command(actor,{name:'portal_realtime_token_v1',args:{}},signal());
 channels=['staff:access:directory'];await assert.rejects(app.command(actor,{name:'portal_realtime_token_v1',args:{}},signal()));
 channels=['staff:access:people'];active=false;await assert.rejects(app.command(actor,{name:'portal_realtime_token_v1',args:{}},signal()));
 await assert.rejects(app.command(actor,{name:'employee_people_channels_v1',args:{}},signal()));
});
