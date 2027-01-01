import { expect,it } from 'vitest';
import { directoryFixture,directoryPerson } from '../../../tests/employee-directory-fixture';
import { readDirectory,readWorkInformation } from './employee-directory';
const signal=()=>new AbortController().signal;
it('allows only directory reads for employee_directory, never HR or access-management reads',async()=>{
 const f=await directoryFixture();
 expect((await readWorkInformation(f.controller,'self',signal()))?.id).toBe(directoryPerson.id);
 for(const path of ['/hr/record','/administration/access','/portal/admin/operators'])await expect(f.controller.read('employee_directory',path,path.includes('operators')?undefined:{},v=>v,signal())).rejects.toThrow();
 expect(f.state.requests).toHaveLength(1);await f.controller.signOut();
});
it('keeps the new contract off by default and validates exact identities',async()=>{
 const f=await directoryFixture(false);await expect(readWorkInformation(f.controller,'self',signal())).rejects.toThrow();expect(f.state.requests).toHaveLength(0);await f.controller.signOut();
});
it('projects only work fields even if an upstream includes extra HR data',async()=>{
 const f=await directoryFixture();Object.assign(f.state.rows[0]!,{personalEmail:'private@example.test',roles:['admin'],startDate:'2027-01-01'});
 const page=await readDirectory(f.controller,{search:'',after:null,view:'all',manager:null},signal());expect(page.items[0]).toEqual(directoryPerson);
 await f.controller.signOut();
});
