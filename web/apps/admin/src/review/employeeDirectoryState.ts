import { useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { readDirectory,readWorkInformation,type DirectoryOptions } from '@doji/portal-data/employee-directory';
export function useDirectorySession(controller:EmployeeSessionController){
 const state=useSyncExternalStore(controller.subscribe,controller.getSnapshot);
 return {state,permitted:state.phase==='ready'&&controller.employeeDirectoryEnabled===true};
}
export const directoryDenied=(error:unknown)=>!!error&&typeof error==='object'&&'status' in error&&[401,403,404].includes(Number(error.status));
export function useDirectory(controller:EmployeeSessionController,options:DirectoryOptions){
 const {state,permitted}=useDirectorySession(controller);
 const query=useQuery({queryKey:state.session?portalKey(state.session,'team',{view:'employee-directory',filter:JSON.stringify(options)}):['disabled-directory'],
  enabled:permitted,queryFn:({signal})=>readDirectory(controller,options,signal)});
 return {query,permitted,data:permitted&&!directoryDenied(query.error)?query.data:undefined};
}
export function useWorkInformation(controller:EmployeeSessionController,id:string){
 const {state,permitted}=useDirectorySession(controller);
 const query=useQuery({queryKey:state.session?portalKey(state.session,'team',{view:'employee-work',id}):['disabled-work'],
  enabled:permitted&&!!id,queryFn:({signal})=>readWorkInformation(controller,id,signal)});
 return {query,permitted,data:permitted&&!directoryDenied(query.error)?query.data:undefined};
}
