import { createEmployeeSession } from '../packages/portal-data/src/employee-session';
import type { DirectoryPerson } from '../packages/portal-data/src/employee-directory';
import { teamActor } from './team-fixture';
export const directoryPerson:DirectoryPerson={id:teamActor,name:'Synthetic teammate',email:'work@example.test',team:'Operations',title:'Coordinator',managerId:null,managerName:null};
export async function directoryFixture(enabled=true){
 const state={rows:[structuredClone(directoryPerson)],failure:0,requests:[] as {name:string;args:Record<string,unknown>}[],admin:false};
 const controller=createEmployeeSession({independentEmployeeIdentity:true,employeeDirectoryEnabled:enabled,employeeHrEnabled:true},{
  origin:'https://admin-staging.dojipro.com',upstream:async(url,init)=>{
   if(url.endsWith('/api/session'))return Response.json({signedIn:true,assurance:'aal2',csrf:'c'.repeat(43),operator:{user_id:teamActor,display_name:'Synthetic teammate',capabilities:{operator_manage:state.admin,moderation_read:true}}});
   if(url.endsWith('/auth/logout'))return Response.json({signedOut:true});
   const body=JSON.parse(String(init?.body)) as {name:string;args:Record<string,unknown>};state.requests.push(body);
   if(state.failure)return Response.json({error:'Synthetic read unavailable'},{status:state.failure});
   if(body.name==='employee_people_page_v1'){
    const rows=state.rows.filter(row=>(!body.args.p_after||row.id>String(body.args.p_after))&&row.name.includes(String(body.args.p_search))&&
     (body.args.p_view!=='reports'||row.managerId===body.args.p_manager));
    return Response.json({items:rows.slice(0,20),hasMore:rows.length>20});
   }
   if(body.name==='employee_people_self_v1')return Response.json({record:state.rows.find(row=>row.id===teamActor)??null});
   if(body.name==='employee_people_record_v1')return Response.json({record:state.rows.find(row=>row.id===body.args.p_id)??null});
   throw Error('Unmocked directory request: '+body.name);
  },
 });
 await controller.restore();controller.getSnapshot().cache!.setDefaultOptions({queries:{retry:false}});
 return {controller,state};
}
