import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeApplicationAdapter } from '../infra/portal-identity/employee-application-adapter.mts';
import { employeeHrSql, employeeHrContracts } from '../infra/portal-identity/employee-hr-contracts.mts';
import { employeeDirectRoute } from '../infra/portal-identity/employee-direct-routes.mts';
import { testEmployee as actor } from './employee-test-fixtures.mts';
const signal=()=>AbortSignal.timeout(1000);
test('HR schemas remain deeply frozen when consumed by the server',()=>{
 assert.equal(Object.isFrozen(employeeHrContracts),true);
 for(const contract of Object.values(employeeHrContracts)){
  for(const value of [contract,contract.fields,contract.types,contract.defaults]) assert.equal(Object.isFrozen(value),true);
 }
 assert.ok(employeeHrContracts.employee_hr_command_v1);
 assert.deepEqual(employeeHrContracts.employee_hr_command_v1.fields,['p_input']);
});
test('HR routes are explicitly gated and never accept GET or arbitrary names',()=>{
 assert.throws(()=>employeeDirectRoute('/hr/page','POST',{}));
 assert.throws(()=>employeeDirectRoute('/hr/command','GET',{employeeHrEnabled:true}));
 assert.equal(employeeDirectRoute('/hr/command','POST',{employeeHrEnabled:true}),'employee_hr_command_v1');
 assert.equal(employeeDirectRoute('/hr/delete','POST',{employeeHrEnabled:true}),null);
});
test('HR commands use one restricted SQL call and reject claims or identity injection',async()=>{
 let count=0;
 const app=createEmployeeApplicationAdapter(async(role,sql,args)=>{
  count++;assert.equal(role,'doji_employee_application');assert.equal(sql,employeeHrSql);
  assert.equal(args[5],'employee_hr_page_v1');assert.equal(JSON.parse(String(args[6])).p_kind,'employee');return {};
 },{employeeHrEnabled:true});
 await app.command(actor,{name:'employee_hr_page_v1',args:{p_kind:'employee'}},signal());
 await assert.rejects(app.command(actor,{name:'employee_hr_page_v1',args:{p_kind:'employee',actor_id:'other'}},signal()),{status:400});
 await assert.rejects(app.command({...actor,mfaVerified:false} as unknown as typeof actor,{name:'employee_hr_page_v1',args:{p_kind:'employee'}},signal()),{status:403});
 await assert.rejects(createEmployeeApplicationAdapter(async()=>assert.fail()).command(actor,{name:'employee_hr_page_v1',args:{p_kind:'employee'}},signal()),{status:403});
 assert.equal(count,1);
});
test('HR validation and conflicts return safe definite failures, transport failures remain uncertain',async()=>{
 for(const [code,status] of [['22023',400],['22007',400],['23514',400],['PT409',409],['42501',403],['08006',503]] as const){
  const app=createEmployeeApplicationAdapter(async()=>{throw Object.assign(Error('private payload'),{code});},{employeeHrEnabled:true});
  await assert.rejects(app.command(actor,{name:'employee_hr_command_v1',args:{p_input:{}}},signal()),error=>{
   assert.ok(error instanceof Error);assert.equal((error as Error&{status:number}).status,status);assert.ok(!error.message.includes('private'));return true;
  });
 }
});
