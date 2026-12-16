import type { WorkRecord } from './work-record';
export type ReportAction =
  | 'start'
  | 'note'
  | 'information'
  | 'resume'
  | 'priority'
  | 'no_violation'
  | 'remove'
  | 'escalate'
  | 'urgent_escalate'
  | 'workflow_escalate'
  | 'reopen'
  | 'reclose'
  | 'verified_removal'
  | 'not_actionable';
export type ReportDraft = {
  action: ReportAction;
  reason: string;
  notice: string;
  policy: string;
  severity: string;
  account: string;
  days: string;
  followUp: string;
  access: string;
  copies: string;
  priority: WorkRecord['priority'];
};
export type ReportCase = {
  revision: number;
  target: {
    id: string;
    kind: 'Post' | 'Comment' | 'Poll response' | 'Profile' | 'Profile photo';
    author: string;
    username: string;
    text: string;
    context: string;
  };
  category: string;
  received: string;
  restricted: boolean;
  evidence: 'available' | 'unavailable' | 'missing';
  visibility: 'Visible' | 'Quarantined' | 'Removed';
  reports: { id: string; reporter: string; reason: string }[];
  decision?: {
    action: ReportAction;
    label: string;
    reason: string;
    notice: string;
    policy: string;
    severity: string;
    account: string;
    actor: string;
    at: string;
  };
  followUp?: { question: string; due: string };
  escalation?: { reason: string; actor: string; at: string };
  response?: { text: string; actor: string; at: string };
  accessReview?: string;
  copiesReview?: string;
  events: { at: string; actor: string; text: string }[];
};
