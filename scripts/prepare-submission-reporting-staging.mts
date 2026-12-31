// Local server packaging only. The captured Staging entry and every unrelated module must be unchanged.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir,readFile,writeFile } from 'node:fs/promises';
import { join,resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { employeeBundleSections } from './build-employee-moderation-staging.mts';
import { reserveOutput } from './build-admin-staging.mts';
import { buildMobileWorkflowStagingEdge } from './build-staging-edge.mts';
const root=resolve(import.meta.dirname,'..'),entry='supabase/functions/employee-portal-v2/index.ts';
const approved=new Set(['contracts/submissionReporting.ts','infra/portal-identity/submission-history-read.mts',
  'infra/portal-identity/account-history-read.mts',
  'infra/portal-identity/mobile-workflow-read.mts','infra/portal-identity/employee-mobile-workflows.mts']);
export function assertSubmissionReadScope(before:string,after:string) {
  const old=employeeBundleSections(before),next=employeeBundleSections(after);
  const changed=[...new Set([...old.keys(),...next.keys()])].filter(name=>old.get(name)!==next.get(name));
  assert.deepEqual(changed.filter(name=>!approved.has(name)),[],'Unrelated employee runtime drift');
  assert.ok(changed.length>0,'No reporting change');
  for(const name of approved) assert.ok(next.has(name),`Missing ${name}`);
  assert.match(next.get(entry)!,/https:\/\/ohrcupagdoilkwhecict\.supabase\.co/);
  return changed;
}
export async function prepareSubmissionReportingStaging(capture:string,output:string) {
  const {build}=await import('../infra/doji-orchestrator/node_modules/esbuild/lib/main.js');
  const before=await readFile(join(capture,entry),'utf8');
  const capturedEntry=employeeBundleSections(before).get(entry)!;
  // Preserve the exact already-deployed entry, including its existing gates; never introduce or enable a gate here.
  const sourceEntry=await readFile(join(root,entry),'utf8');
  const imports=sourceEntry.split('\n').filter(line=>/^import /.test(line)).join('\n');
  const deno=await readFile(join(root,'supabase/functions/employee-portal-v2/deno.json'),'utf8');
  assert.deepEqual(JSON.parse(await readFile(join(capture,'supabase/functions/employee-portal-v2/deno.json'),'utf8')),JSON.parse(deno));
  const result=await build({absWorkingDir:root,entryPoints:[entry],bundle:true,format:'esm',platform:'neutral',target:'esnext',
    external:['pg','ably','jose','node:*'],write:false,metafile:true,
    plugins:[{name:'preserve-captured-staging-entry',setup(builder){builder.onLoad({filter:/supabase[\\/]functions[\\/]employee-portal-v2[\\/]index\.ts$/},async()=>
      ({loader:'ts',contents:imports+'\n'+capturedEntry}));}}]});
  assert.equal(result.outputFiles.length,1);const code=result.outputFiles[0]!.text,changes=assertSubmissionReadScope(before,code);
  const target=await reserveOutput(output),directory=join(target,'supabase/functions/employee-portal-v2');
  await mkdir(directory,{recursive:true});await writeFile(join(directory,'index.ts'),code,{flag:'wx'});
  await writeFile(join(directory,'deno.json'),deno,{flag:'wx'});
  await writeFile(join(target,'supabase/config.toml'),'project_id = "doji-staging-submission-history"\n[functions.employee-portal-v2]\nverify_jwt = false\n',{flag:'wx'});
  const digest=(text:string)=>createHash('sha256').update(text).digest('hex');
  await writeFile(join(target,'manifest.json'),JSON.stringify({projectRef:'ohrcupagdoilkwhecict',function:'employee-portal-v2',changes,
    before:digest(before),after:digest(code),inputs:Object.keys(result.metafile.inputs).sort(),rollback:'Restore captured runtime and apply account_monitoring_v1.rollback.sql. Keep existing submission reporting enabled and retain all history.'},null,2),{flag:'wx'});
  return target;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  assert.equal(process.argv.length,5,'Expected captured employee package, new employee output and new reporting output');
  console.log(await prepareSubmissionReportingStaging(process.argv[2]!,process.argv[3]!));
  console.log(await buildMobileWorkflowStagingEdge(process.argv[4]!));
}
