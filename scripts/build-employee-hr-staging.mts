// Fresh capture, narrow employee-only diff and retaining runtime rollback required.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { employeeBundleSections } from './build-employee-moderation-staging.mts';
import { reserveOutput } from './build-admin-staging.mts';
const root=resolve(import.meta.dirname,'..'),entry='supabase/functions/employee-portal-v2/index.ts';
const allowed=new Set(['infra/portal-identity/employee-hr-contracts.mts','infra/portal-identity/employee-application-adapter.mts',
 'infra/portal-identity/restricted-sql.mts','infra/portal-identity/employee-runtime.mts',entry]);
export function assertHrPackage(before:string,after:string){
 const old=employeeBundleSections(before),next=employeeBundleSections(after);
 const changes=[...new Set([...old.keys(),...next.keys()])].filter(name=>old.get(name)!==next.get(name));
 assert.deepEqual(changes.filter(name=>!allowed.has(name)),[],'Unrelated employee runtime drift');
 assert.ok(next.has('infra/portal-identity/employee-hr-contracts.mts'));
 assert.ok(!old.has('infra/portal-identity/employee-hr-contracts.mts'),'HR already present; inspect before replacing');
 return changes;
}
export async function buildHrStaging(capture:string,output:string){
 const {build}=await import('../infra/doji-orchestrator/node_modules/esbuild/lib/main.js');
 const before=await readFile(join(capture,entry),'utf8');
 const imports=await readFile(join(root,'supabase/functions/employee-portal-v2/deno.json'),'utf8');
 assert.deepEqual(JSON.parse(await readFile(join(capture,'supabase/functions/employee-portal-v2/deno.json'),'utf8')),JSON.parse(imports));
 const result=await build({absWorkingDir:root,entryPoints:[entry],bundle:true,format:'esm',platform:'neutral',target:'esnext',
  external:['pg','ably','jose','node:*'],write:false,plugins:[{name:'staging-hr',setup(builder){
   builder.onLoad({filter:/supabase[\\/]functions[\\/]employee-portal-v2[\\/]index\.ts$/},async args=>{
    const source=await readFile(args.path,'utf8'),marker='          ...config,';
    assert.equal(source.split(marker).length,2);
    return {loader:'ts',contents:`if (Deno.env.get('SUPABASE_URL') !== 'https://ohrcupagdoilkwhecict.supabase.co') throw Error('Staging employee bindings rejected');\n`+
     source.replace(marker,marker+'\n          moderationWorkflowEnabled: true,\n          moderationRecoveryEnabled: true,\n          employeeAccessEnabled: true,\n          employeeHrEnabled: true,')};
   });
  }}]});
 assert.equal(result.outputFiles.length,1);const code=result.outputFiles[0]!.text;
 const changes=assertHrPackage(before,code),target=await reserveOutput(output),directory=join(target,'supabase/functions/employee-portal-v2');
 await mkdir(directory,{recursive:true});await writeFile(join(directory,'index.ts'),code,{flag:'wx'});
 await writeFile(join(directory,'deno.json'),imports,{flag:'wx'});
 await writeFile(join(target,'supabase/config.toml'),'project_id = "doji-staging-hr"\n[functions.employee-portal-v2]\nverify_jwt = false\n',{flag:'wx'});
 const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
 await writeFile(join(target,'manifest.json'),JSON.stringify({projectRef:'ohrcupagdoilkwhecict',function:'employee-portal-v2',
  before:digest(before),after:digest(code),changes,rollback:'Disable HR and revoke HR bridge execution; restore captured employee runtime. Retain all HR records and receipts.'},null,2),{flag:'wx'});
 return target;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 assert.equal(process.argv.length,4);console.log(await buildHrStaging(process.argv[2]!,process.argv[3]!));
}
