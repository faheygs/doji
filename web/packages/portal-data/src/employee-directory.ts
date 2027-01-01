import type { EmployeeSessionController } from './employee-session';
import { record, uuid } from '../../../../website/admin-portal/workflow-contracts.mts';
export type DirectoryPerson = Readonly<{id:string;name:string;email:string;team:string;title:string;managerId:string|null;managerName:string|null}>;
export type DirectoryOptions = {search:string;after:string|null;view:'all'|'reports';manager:string|null};
function person(value:unknown):DirectoryPerson {
  if(!record(value)||!uuid(value.id)||!['name','email','team','title'].every(k=>typeof value[k]==='string'&&value[k].length<=320)||
    !(value.managerId===null||uuid(value.managerId))||!(value.managerName===null||typeof value.managerName==='string'&&value.managerName.length<=160))
    throw Error('Employee information could not be verified.');
  return Object.freeze({id:value.id,name:value.name as string,email:value.email as string,team:value.team as string,title:value.title as string,
    managerId:value.managerId,managerName:value.managerName});
}
export function readDirectory(controller:EmployeeSessionController,options:DirectoryOptions,signal:AbortSignal){
  return controller.read('employee_directory','/employee/directory',{
    p_search:options.search,p_after:options.after,p_view:options.view,p_manager:options.manager,
  },value=>{
    if(!record(value)||!Array.isArray(value.items)||value.items.length>20||typeof value.hasMore!=='boolean')throw Error('Employee directory could not be verified.');
    const items=value.items.map(person);
    if(new Set(items.map(row=>row.id)).size!==items.length || (value.hasMore&&items.length!==20))throw Error('Employee directory could not be verified.');
    return {items,hasMore:value.hasMore};
  },signal);
}
export function readWorkInformation(controller:EmployeeSessionController,id:string|'self',signal:AbortSignal){
  if(id!=='self'&&!uuid(id))throw Error('Employee unavailable.');
  return controller.read('employee_directory',id==='self'?'/employee/me':'/employee/person',id==='self'?{}:{p_id:id},value=>{
    if(!record(value)||!Object.hasOwn(value,'record'))throw Error('Employee information could not be verified.');
    const result=value.record===null?null:person(value.record);
    const expected=id==='self'?controller.getSnapshot().operator?.user_id:id;
    if(result&&result.id!==expected)throw Error('Employee information could not be verified.');
    return result;
  },signal);
}
