import { act,fireEvent,render,screen,waitFor } from '@testing-library/react';
import { expect,it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { directoryFixture,directoryPerson } from '../../../../tests/employee-directory-fixture';
import { DevelopmentDirectory } from './DevelopmentPeople';
import { EmployeeWorkInformation } from './EmployeeWorkInformation';
async function setup(profile=false,path='/employee/directory'){
 const f=await directoryFixture(),cache=f.controller.getSnapshot().cache!;
 const view=render(<MemoryRouter initialEntries={[path]}><QueryClientProvider client={cache}>{profile?<EmployeeWorkInformation controller={f.controller}/>:<DevelopmentDirectory controller={f.controller}/>}</QueryClientProvider></MemoryRouter>);
 return {...f,cache,update:()=>act(async()=>{await cache.invalidateQueries();}),close:async()=>{view.unmount();await f.controller.signOut();}};
}
it('shows self work details without admin authority or private HR reads',async()=>{
 const f=await setup(true);expect(await screen.findByText('Coordinator')).toBeVisible();
 expect(screen.getByText('work@example.test')).toBeVisible();expect(screen.getByText('My work information')).toBeVisible();
 expect(f.state.requests).toEqual([{name:'employee_people_self_v1',args:{}}]);
 f.state.rows[0]={...directoryPerson,title:'Senior coordinator'};await f.update();expect(await screen.findByText('Senior coordinator')).toBeVisible();
 expect(screen.queryByText('Coordinator')).not.toBeInTheDocument();await f.close();
});
it('retains cached work on transient failure but removes it on denial',async()=>{
 const f=await setup(true);await screen.findByText('Coordinator');
 f.state.failure=503;await f.update();expect(await screen.findByRole('alert')).toHaveTextContent('last loaded');expect(screen.getByText('Coordinator')).toBeVisible();
 f.state.failure=403;await f.update();await waitFor(()=>expect(screen.queryByText('Coordinator')).not.toBeInTheDocument());
 f.state.failure=0;fireEvent.click(screen.getByRole('button',{name:'Retry'}));expect(await screen.findByText('Coordinator')).toBeVisible();await f.close();
});
it('pages bounded rows and searches without exposing access controls',async()=>{
 const f=await setup();await screen.findByText('Synthetic teammate');
 f.state.rows=Array.from({length:21},(_,i)=>({...directoryPerson,id:`10000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`,name:`Teammate ${i+1}`}));
 await f.update();await waitFor(()=>expect(screen.getAllByRole('row')).toHaveLength(21));
 const next=screen.getByRole('button',{name:'Go to next page'});
 await waitFor(()=>expect(next).toBeEnabled());fireEvent.click(next);
 expect(await screen.findByText('Teammate 21')).toBeVisible();expect(screen.getAllByRole('row')).toHaveLength(2);
 // Opening the view must not schedule a search reset over a subsequent page change.
 await act(async()=>{await new Promise<void>(resolve=>{setTimeout(resolve,300);});});
 expect(screen.getByText('Teammate 21')).toBeVisible();
 fireEvent.change(screen.getByRole('textbox',{name:'Search employees'}),{target:{value:'No match'}});
 expect(await screen.findByText('No matching employees.')).toBeVisible();expect(screen.queryByRole('button',{name:'Save'})).not.toBeInTheDocument();await f.close();
});
it('queries reporting lines and links to exact records',async()=>{
 const f=await setup(false,'/employee/directory?view=hierarchy');await screen.findByText('Synthetic teammate');
 expect(screen.getByRole('link',{name:/Synthetic teammate/})).toHaveAttribute('href','/employee/directory/'+directoryPerson.id);
 fireEvent.click(screen.getByRole('button',{name:'View direct reports'}));
 expect(await screen.findByText('No direct reports.')).toBeVisible();
 await waitFor(()=>expect(f.state.requests.some(r=>r.args.p_view==='reports'&&r.args.p_manager===directoryPerson.id)).toBe(true));await f.close();
});
