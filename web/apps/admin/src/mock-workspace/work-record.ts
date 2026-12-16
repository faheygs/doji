import type { ReportCase } from './report-model';
export const areas = ['Reports', 'Submitted Dojis', 'Business', 'HR'] as const;
export type Area = (typeof areas)[number];
export type WorkStatus = 'Pending review' | 'In progress' | 'Information needed' | 'Resolved';
export type RecordType =
  | 'Report'
  | 'Removal request'
  | 'Submitted Doji'
  | 'Business application'
  | 'Business inquiry'
  | 'Employee onboarding';
export type WorkRecord = {
  id: string;
  title: string;
  type: RecordType;
  area: Area;
  status: WorkStatus;
  priority: 'Urgent' | 'High' | 'Standard';
  owner: string | null;
  due: string;
  hours: number;
  summary: string;
  history: string[];
  report?: ReportCase | undefined;
};
