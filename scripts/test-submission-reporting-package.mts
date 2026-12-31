import assert from 'node:assert/strict';
import test from 'node:test';
import {assertSubmissionReadScope} from './prepare-submission-reporting-staging.mts';
const before=`// supabase/functions/employee-portal-v2/index.ts
const origin='https://ohrcupagdoilkwhecict.supabase.co';
// infra/portal-identity/employee-http.mts
const auth=true;`;
const after=before+`
// contracts/submissionReporting.ts
const submission=true;
// infra/portal-identity/submission-history-read.mts
const history=true;
// infra/portal-identity/account-history-read.mts
const accounts=true;
// infra/portal-identity/mobile-workflow-read.mts
const mobile=true;
// infra/portal-identity/employee-mobile-workflows.mts
const employee=true;`;
test('reporting package rejects every unrelated module or entry change',()=>{
  assert.equal(assertSubmissionReadScope(before,after).length,5);
  assert.throws(()=>assertSubmissionReadScope(before,after.replace('auth=true','auth=false')),/Unrelated/);
  assert.throws(()=>assertSubmissionReadScope(before,after.replace('ohrcupagdoilkwhecict','tvixsmqxotuvyjqzmjla')),/Unrelated/);
  assert.throws(()=>assertSubmissionReadScope(before,before),/No reporting change/);
});
