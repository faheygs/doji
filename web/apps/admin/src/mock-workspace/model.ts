import { areas, type Area, type WorkRecord, type WorkStatus } from './work-record';
import { initialReport } from './report-fixtures';
export { areas, type Area, type WorkRecord, type WorkStatus, type RecordType } from './work-record';
export type Employee = {
  name: string;
  username: string;
  managerUsername: string | null;
  team: string;
  title: string;
  status: 'Active' | 'Preparing' | 'Disabled';
  access: string;
};
export const personas = {
  owner: { name: 'Gavin Fahey', role: 'Primary owner', areas: [...areas], admin: true },
  moderator: {
    name: 'Jordan Lee',
    role: 'Moderation reviewer',
    areas: ['Reports', 'Submitted Dojis'] as Area[],
    admin: false,
  },
  hr: { name: 'Alex Morgan', role: 'HR specialist', areas: ['HR'] as Area[], admin: false },
};
export type Persona = keyof typeof personas;
export const ownersFor = (area: Area) =>
  area === 'HR' ? ['Gavin Fahey', 'Alex Morgan'] : ['Gavin Fahey', 'Jordan Lee'];
const recordFixtures: Omit<WorkRecord, 'history'>[] = [
  {
    id: 'SAFE-1042',
    type: 'Removal request',
    title: 'Intimate image removal request',
    area: 'Reports',
    status: 'In progress',
    priority: 'Urgent',
    owner: 'Gavin Fahey',
    due: 'Due in 2 hours',
    hours: 2,
    summary: 'Restricted removal request. No sensitive evidence is included in this preview.',
  },
  {
    id: 'RPT-1041',
    type: 'Report',
    title: 'Repeated unwanted contact',
    area: 'Reports',
    status: 'Pending review',
    priority: 'High',
    owner: null,
    due: 'Overdue by 1 hour',
    hours: -1,
    summary:
      'Three linked reports describe repeated contact. Review the context and record the outcome.',
  },
  {
    id: 'DJ-238',
    type: 'Submitted Doji',
    title: 'Find something that makes you smile',
    area: 'Submitted Dojis',
    status: 'Pending review',
    priority: 'Standard',
    owner: null,
    due: 'Due tomorrow',
    hours: 24,
    summary:
      'Photo Doji. Review safety, clarity and suitability. Approval adds it to the eligible pool; it does not schedule or publish it.',
  },
  {
    id: 'BIZ-086',
    type: 'Business application',
    title: 'Local partner application',
    area: 'Business',
    status: 'Information needed',
    priority: 'Standard',
    owner: 'Jordan Lee',
    due: 'Follow up tomorrow',
    hours: 30,
    summary:
      'The applicant needs to confirm the business contact. No messages are sent by this preview.',
  },
  {
    id: 'HR-031',
    type: 'Employee onboarding',
    title: 'Prepare Avery Stone’s onboarding',
    area: 'HR',
    status: 'In progress',
    priority: 'Standard',
    owner: 'Gavin Fahey',
    due: 'Due before start date',
    hours: 48,
    summary:
      'Accepted hire. Prepare work identity, access and required documents before employee setup.',
  },
  {
    id: 'RPT-1038',
    type: 'Report',
    title: 'Reported profile impersonation',
    area: 'Reports',
    status: 'Resolved',
    priority: 'Standard',
    owner: 'Jordan Lee',
    due: 'Completed yesterday',
    hours: 999,
    summary: 'No violation found. Decision and communication history are retained.',
  },
  {
    id: 'DJ-237',
    type: 'Submitted Doji',
    title: 'Describe your weekend in three words',
    area: 'Submitted Dojis',
    status: 'Resolved',
    priority: 'Standard',
    owner: 'Gavin Fahey',
    due: 'Completed yesterday',
    hours: 999,
    summary: 'Approved for the eligible pool. Not scheduled or published.',
  },
  {
    id: 'BIZ-085',
    type: 'Business inquiry',
    title: 'Community event inquiry',
    area: 'Business',
    status: 'Pending review',
    priority: 'Standard',
    owner: null,
    due: 'Due in 3 days',
    hours: 72,
    summary: 'Review the inquiry and record the next step.',
  },
];
export const initialRecords: WorkRecord[] = recordFixtures.map((r) => ({
  ...r,
  report: initialReport(r.id),
  history: ['Sample record created.'],
}));
export const initialEmployees: Employee[] = [
  {
    name: 'Gavin Fahey',
    username: 'example.owner',
    managerUsername: null,
    team: 'Leadership',
    title: 'Owner',
    status: 'Active',
    access: 'Primary owner',
  },
  {
    name: 'Jordan Lee',
    username: 'jordan.lee',
    managerUsername: 'example.owner',
    team: 'Trust & Safety',
    title: 'Moderation specialist',
    status: 'Active',
    access: 'Moderation reviewer',
  },
  {
    name: 'Alex Morgan',
    username: 'alex.morgan',
    managerUsername: 'example.owner',
    team: 'People',
    title: 'HR specialist',
    status: 'Active',
    access: 'HR specialist',
  },
  {
    name: 'Casey Rivera',
    username: 'casey.rivera',
    managerUsername: 'example.owner',
    team: 'Trust & Safety',
    title: 'Community moderator',
    status: 'Active',
    access: 'Moderation reviewer',
  },
  {
    name: 'Morgan Chen',
    username: 'morgan.chen',
    managerUsername: 'example.owner',
    team: 'Engineering',
    title: 'Software engineer',
    status: 'Active',
    access: 'Platform observer',
  },
  {
    name: 'Taylor Brooks',
    username: 'taylor.brooks',
    managerUsername: 'example.owner',
    team: 'Business',
    title: 'Partnerships specialist',
    status: 'Active',
    access: 'Business reviewer',
  },
  {
    name: 'Avery Stone',
    username: 'avery.stone',
    managerUsername: 'example.owner',
    team: 'Trust & Safety',
    title: 'Community moderator',
    status: 'Preparing',
    access: 'Moderation reviewer',
  },
];
export function prioritize(records: WorkRecord[]) {
  const rank = { Urgent: 0, High: 1, Standard: 2 };
  return [...records].sort(
    (a, b) => rank[a.priority] - rank[b.priority] || a.hours - b.hours || a.id.localeCompare(b.id),
  );
}
export function assignRecord(record: WorkRecord, owner: string, reason: string): WorkRecord {
  if (
    record.status === 'Resolved' ||
    !ownersFor(record.area).includes(owner) ||
    record.owner === owner
  )
    return record;
  if (record.owner && !reason.trim()) return record;
  return {
    ...record,
    owner,
    history: [
      `${record.owner ? 'Reassigned' : 'Assigned'} to ${owner}.${reason.trim() ? ' ' + reason.trim() : ''}`,
      ...record.history,
    ],
  };
}
export function decideRecord(record: WorkRecord, status: WorkStatus, reason: string): WorkRecord {
  if (!record.owner || record.status === 'Resolved' || !reason.trim()) return record;
  return { ...record, status, history: [`${status}: ${reason.trim()}`, ...record.history] };
}
export function onboardingGate(complete: boolean, started: boolean, failed: boolean) {
  if (!complete) return 'Setup incomplete';
  if (!started) return 'Ready for start date';
  return failed ? 'Access activation failed' : 'Active employee';
}
