import { initialEmployees, initialRecords, type Employee, type WorkRecord } from './model';

export const accessPackages = [
  'No access',
  'Moderation reviewer',
  'HR specialist',
  'Platform observer',
  'Business reviewer',
];
export type Setup = { prepared: boolean; completed: number; started: boolean; failed: boolean };
export const blankSetup: Setup = { prepared: false, completed: 0, started: false, failed: false };
export type Hire = {
  username: string;
  recordId: string;
  personalEmail: string;
  startLocal: string;
  timeZone: string;
  setup: Setup;
};
export type HireDraft = {
  name: string;
  username: string;
  personalEmail: string;
  team: string;
  title: string;
  managerUsername: string;
  access: string;
  startLocal: string;
  timeZone: string;
  owner: string;
  accepted: boolean;
};
export const blankHire: HireDraft = {
  name: '',
  username: '',
  personalEmail: '',
  team: '',
  title: '',
  managerUsername: 'example.owner',
  access: 'No access',
  startLocal: '',
  timeZone: 'America/Denver',
  owner: 'Gavin Fahey',
  accepted: false,
};
export type MockWorkflow = {
  employees: Employee[];
  records: WorkRecord[];
  hires: Record<string, Hire>;
};
export function initialWorkflow(): MockWorkflow {
  return {
    employees: initialEmployees,
    records: initialRecords,
    hires: {
      'avery.stone': {
        username: 'avery.stone',
        recordId: 'HR-031',
        personalEmail: 'avery.stone@example.com',
        startLocal: '2026-11-23T09:00',
        timeZone: 'America/Denver',
        setup: { ...blankSetup },
      },
    },
  };
}
export function hireReadiness(employee: Employee, hire: Hire) {
  return Boolean(
    hire.personalEmail &&
    hire.startLocal &&
    employee.team &&
    employee.title &&
    employee.managerUsername &&
    hire.setup.prepared,
  );
}
export function hireError(workflow: MockWorkflow, draft: HireDraft): string | null {
  const username = draft.username.trim().toLowerCase();
  if (!draft.name.trim()) return 'Enter the employee’s full name.';
  if (!/^[a-z][a-z0-9._-]{2,31}$/.test(username))
    return 'Use 3–32 characters for the username, starting with a letter: letters, numbers, dots, hyphens or underscores.';
  if (workflow.employees.some((e) => e.username.toLowerCase() === username))
    return 'That username already belongs to an employee. Open the existing record or choose another username.';
  if (!draft.accepted)
    return 'Confirm that the offer has been accepted before creating onboarding.';
  if (draft.personalEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.personalEmail.trim()))
    return 'Enter a valid personal email or leave it blank for this draft.';
  if (
    !workflow.employees.some((e) => e.username === draft.managerUsername && e.status === 'Active')
  )
    return 'Choose an active employee as the manager.';
  if (!accessPackages.includes(draft.access)) return 'Choose an available access package.';
  if (!['Gavin Fahey', 'Alex Morgan'].includes(draft.owner))
    return 'Choose an authorized HR owner.';
  return null;
}
export function createHire(workflow: MockWorkflow, draft: HireDraft): MockWorkflow {
  const error = hireError(workflow, draft);
  if (error) throw new Error(error);
  const username = draft.username.trim().toLowerCase();
  const employee: Employee = {
    name: draft.name.trim(),
    username,
    managerUsername: draft.managerUsername,
    team: draft.team.trim(),
    title: draft.title.trim(),
    access: draft.access,
    status: 'Preparing',
  };
  const highestId = Math.max(
    31,
    ...workflow.records.filter((r) => /^HR-\d+$/.test(r.id)).map((r) => Number(r.id.slice(3))),
  );
  const recordId = 'HR-' + String(highestId + 1).padStart(3, '0');
  const hire: Hire = {
    username,
    recordId,
    personalEmail: draft.personalEmail.trim(),
    startLocal: draft.startLocal,
    timeZone: draft.timeZone,
    setup: { ...blankSetup },
  };
  const record: WorkRecord = {
    id: recordId,
    type: 'Employee onboarding',
    title: `Prepare ${employee.name}’s onboarding`,
    area: 'HR',
    status: 'In progress',
    priority: 'Standard',
    owner: draft.owner,
    due: draft.startLocal ? 'Before start date' : 'Start date not set',
    hours: 999,
    summary:
      'Accepted hire. Prepare work identity, access and required documents before employee setup.',
    history: [`Accepted-hire draft created and assigned to ${draft.owner}.`],
  };
  return {
    employees: [...workflow.employees, employee],
    records: [...workflow.records, record],
    hires: { ...workflow.hires, [username]: hire },
  };
}
