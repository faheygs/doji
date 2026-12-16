import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { allowedWorkspaces, workspaceFromPath, workspaces } from './workspaces';
import { personas, type Employee, type Persona, type WorkRecord } from './model';
import {
  blankHire,
  createHire,
  hireError,
  hireReadiness,
  initialWorkflow,
  type Hire,
  type HireDraft,
  type Setup,
} from './hiring';
import type { ReportDraft } from './report-types';

function useMockState() {
  const [workflow, setWorkflow] = useState(initialWorkflow);
  const { records, hires } = workflow;
  const employees = useMemo(
    () =>
      workflow.employees.map((employee) => {
        const hire = hires[employee.username];
        if (!hire || employee.status === 'Disabled') return employee;
        const active =
          hireReadiness(employee, hire) &&
          hire.setup.completed === 4 &&
          hire.setup.started &&
          !hire.setup.failed;
        return { ...employee, status: active ? ('Active' as const) : ('Preparing' as const) };
      }),
    [workflow.employees, hires],
  );
  const [hireDraft, setHireDraft] = useState<HireDraft>({ ...blankHire });
  const [reportDrafts, setReportDrafts] = useState<
    Record<string, { revision: number; draft: ReportDraft }>
  >({});
  const [persona, setPersona] = useState<Persona>('owner');
  const [mode, setMode] = useState<'light' | 'dark'>('dark');
  const [notice, setNotice] = useState('');
  const [personal, setPersonal] = useState({ email: 'owner@example.com', phone: '', photo: false });
  const viewer = personas[persona];
  const { pathname } = useLocation();
  const availableWorkspaces = allowedWorkspaces(persona);
  const workspace = workspaceFromPath(pathname) ?? 'employee';
  const workspaceAllowed = availableWorkspaces.includes(workspace);
  const workspaceAreas = workspaceAllowed
    ? workspaces[workspace].areas.filter((a) => viewer.areas.includes(a))
    : [];
  return {
    workspace,
    workspaceAllowed,
    workspaceAreas,
    availableWorkspaces,
    records,
    employees,
    persona,
    setPersona,
    viewer,
    mode,
    setMode,
    notice,
    setNotice,
    hires,
    hireDraft,
    setHireDraft,
    reportDrafts,
    setReportDrafts,
    createEmployee: (draft: HireDraft) => {
      const error = hireError(workflow, draft);
      if (error) return error;
      setWorkflow((current) => createHire(current, draft));
      setHireDraft({ ...blankHire });
      return null;
    },
    updateHire: (hire: Hire) =>
      setWorkflow((current) => ({
        ...current,
        hires: current.hires[hire.username]
          ? { ...current.hires, [hire.username]: hire }
          : current.hires,
      })),
    setSetup: (username: string, setup: Setup) =>
      setWorkflow((current) => {
        const hire = current.hires[username];
        return hire
          ? { ...current, hires: { ...current.hires, [username]: { ...hire, setup } } }
          : current;
      }),
    personal,
    setPersonal,
    visibleRecords: records.filter((record) => workspaceAreas.includes(record.area)),
    updateRecord: (record: WorkRecord) =>
      setWorkflow((current) => ({
        ...current,
        records: current.records.map((r) => (r.id === record.id ? record : r)),
      })),
    updateEmployee: (employee: Employee) =>
      setWorkflow((current) => ({
        ...current,
        employees: current.employees.map((e) => (e.username === employee.username ? employee : e)),
      })),
    reset: () => {
      setWorkflow(initialWorkflow());
      setHireDraft({ ...blankHire });
      setReportDrafts({});
      setNotice('Sample work and employee records reset.');
    },
  };
}
const MockContext = createContext<ReturnType<typeof useMockState> | null>(null);
export function MockProvider({ children }: { children: ReactNode }) {
  const state = useMockState();
  return <MockContext.Provider value={state}>{children}</MockContext.Provider>;
}
export function useMock() {
  const value = useContext(MockContext);
  if (!value) throw new Error('Mock workspace provider is required');
  return value;
}
