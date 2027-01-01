import { useQuery } from '@tanstack/react-query';
import { portalKey } from '@doji/portal-data';
import { readEmployeeTeam } from '@doji/portal-data/employee-team';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
/** Administration counts retain their restricted read; the public directory never uses it. */
export function useDevelopmentTeam(controller:EmployeeSessionController){
 const state=controller.getSnapshot(),permitted=state.operator?.capabilities.operator_manage===true;
 const query=useQuery({queryKey:state.session?portalKey(state.session,'team',{read:'directory'}):['denied-team'],
  enabled:permitted&&!!state.session,queryFn:({signal})=>readEmployeeTeam(controller,signal)});
 return {query,permitted,rows:query.isError||!permitted?[]:(query.data??[])};
}
