// Explicit Staging-only HR or employee-directory installation. No provider bodies printed.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync,writeFileSync,mkdtempSync,unlinkSync,rmdirSync,existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,resolve,isAbsolute } from 'node:path';
const [mode,workspace,evidence,surface='hr']=process.argv.slice(2),root=resolve(import.meta.dirname,'..'),ref='ohrcupagdoilkwhecict';
assert.ok([5,6].includes(process.argv.length));assert.ok(['hr','directory'].includes(surface));assert.ok(['preflight','validate','install','enable','verify'].includes(mode!));
const family=surface==='directory'?'employee_people':'employee_hr';
assert.ok(workspace&&evidence&&isAbsolute(workspace)&&isAbsolute(evidence)&&!resolve(evidence).toLowerCase().startsWith(root.toLowerCase()));
assert.equal(JSON.parse(readFileSync(join(workspace,'supabase/.temp/linked-project.json'),'utf8')).ref,ref);
if(existsSync(join(workspace,'supabase/.temp/project-ref')))assert.equal(readFileSync(join(workspace,'supabase/.temp/project-ref'),'utf8').trim(),ref);
function query(body:string):Record<string,unknown>[] {
 const directory=mkdtempSync(join(tmpdir(),'doji-hr-')),file=join(directory,'query.sql');
 try{
  writeFileSync(file,body,{flag:'wx'});
  const raw=execFileSync(process.execPath,['node_modules/supabase/dist/supabase.js','db','query','--file',file,'--linked','--workdir',workspace!,'--output-format','json'],
   {cwd:root,encoding:'utf8',timeout:45000,maxBuffer:2e6,stdio:['ignore','pipe','pipe']});
  const result:unknown=JSON.parse(raw.slice(raw.indexOf('{')));
  assert.ok(result&&typeof result==='object'&&'rows' in result&&Array.isArray(result.rows));return result.rows as Record<string,unknown>[];
 }catch{throw Error('Staging HR query failed. Provider details suppressed; inspect before retrying.');}
 finally{unlinkSync(file);rmdirSync(directory);}
}
const source=(name:string)=>readFileSync(join(root,'supabase/overlays',name),'utf8').replaceAll('\r\n','\n');
const forward=source(family+'_v1.sql'),rollback=source(family+'_v1.rollback.sql');
const hash=(value:string)=>createHash('sha256').update(value).digest('hex'),hashes={forward:hash(forward),rollback:hash(rollback)};
const fingerprint=`select md5(string_agg(pg_get_functiondef(oid)||coalesce(proacl::text,''),'|' order by oid)) from pg_proc where prokind='f'
 and pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace,'portal_identity_private'::regnamespace)
 and not (pronamespace='portal_identity_private'::regnamespace and proname like '${family}_%')`;
const employees=`select md5(coalesce(jsonb_agg(to_jsonb(e) order by id)::text,'')) from public.admin_employees e`;
const policies=`select md5(coalesce(string_agg(row_to_json(p)::text,'' order by p.oid),'')) from pg_policy p`;
const signature=`portal_identity_private.${family}_rpc_v1(text,text,text,text,boolean,text,jsonb)`;
const [current]=query(`begin read only;set local statement_timeout='5s';select (${fingerprint}) as fingerprint,(${employees}) as employees,(${policies}) as policies,
 to_regprocedure('${signature}') is not null as installed,pg_database_size(current_database()) as database_bytes,
 (select enabled from portal_identity_private.employee_rpc_settings) as bridge,
 exists(select 1 from portal_identity_private.realms where realm='employee' and enabled and audience='client_01M51GRQJVKXFZ98RG21MK7J64') as staging_realm;
 rollback;`);
assert.ok(current);assert.equal(current.bridge,true);assert.equal(current.staging_realm,true);
const receipt=join(evidence,'preflight.json');
if(mode==='preflight'){
 assert.equal(current.installed,false);writeFileSync(receipt,JSON.stringify({ref,hashes,...current},null,2),{flag:'wx'});
 writeFileSync(join(evidence,'retaining-rollback.sql'),rollback,{flag:'wx'});
 console.log(JSON.stringify({status:`Staging ${surface} preflight passed`,databaseBytes:current.database_bytes}));
}else{
 const before=JSON.parse(readFileSync(receipt,'utf8'));assert.equal(before.ref,ref);assert.deepEqual(before.hashes,hashes);
 for(const key of ['fingerprint','employees','policies'])assert.equal(current[key],before[key],`Existing ${key} drift`);
 const guard=`do $$begin if (${fingerprint})<>'${before.fingerprint}' or (${employees})<>'${before.employees}' or (${policies})<>'${before.policies}'
 then raise exception 'Existing contracts or access changed';end if;end$$;`;
 const body=(value:string)=>value.replace(/^begin;$/m,'').replace(/^commit;$/m,'');
 if(mode==='validate'||mode==='install'){
  assert.equal(current.installed,false);
  if(mode==='install')assert.deepEqual(JSON.parse(readFileSync(join(evidence,'validated.json'),'utf8')).hashes,hashes);
  const checks=`do $$begin if not has_function_privilege('doji_employee_application','${signature}','execute') or
   exists(select 1 from unnest(array['anon','authenticated','service_role','doji_employee','doji_business','doji_identity_resolver']) r where has_function_privilege(r,'${signature}','execute'))
   then raise exception 'Invalid HR grants';end if;end$$;`;
  const rehearsal=mode==='validate'?`update portal_identity_private.${family}_settings set enabled=true;
   ${body(rollback)}do $$begin if exists(select 1 from portal_identity_private.${family}_settings where enabled) or
   has_function_privilege('doji_employee_application','${signature}','execute') then raise exception 'Retaining rollback failed';end if;end$$;`:'';
  query(`begin;set local search_path=public,extensions;${guard}${body(forward)}${checks}${rehearsal}${guard}select true as verified;${mode==='validate'?'rollback':'commit'};`);
  writeFileSync(join(evidence,mode==='validate'?'validated.json':'installed.json'),JSON.stringify({ref,hashes,at:new Date().toISOString()},null,2),{flag:'wx'});
  console.log(mode==='validate'?'PASS: Staging install/grants/rollback rehearsal; all changes rolled back.':`PASS: ${surface} installed disabled; existing contracts and employee access unchanged.`);
 }else{
  assert.equal(current.installed,true);assert.deepEqual(JSON.parse(readFileSync(join(evidence,'installed.json'),'utf8')).hashes,hashes);
  if(mode==='enable')query(`begin;set local lock_timeout='2s';set local statement_timeout='5s';${guard}update portal_identity_private.${family}_settings set enabled=true where singleton;commit;select true as verified;`);
  const result=query(`begin read only;select enabled from portal_identity_private.${family}_settings where singleton;rollback;`);
  writeFileSync(join(evidence,'verification.json'),JSON.stringify({ref,hashes,result,existingContractsUnchanged:true,at:new Date().toISOString()},null,2));
  console.log(JSON.stringify({result,existingContractsUnchanged:true}));
 }
}
