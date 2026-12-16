import { createContext, useContext, type ComponentType, type ReactNode } from 'react';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type { ModerationRecord } from '@doji/portal-data/moderation-record';

export type ConversationMode = 'ready' | 'waiting' | 'unavailable';
export type ReportConversationProps = {
  controller: EmployeeSessionController;
  item: ModerationRecord;
  children(mode: ConversationMode): ReactNode;
};
// The local entry supplies qualification UI. Hosted artifacts contain no Dev transport.
export const ReportConversationContext =
  createContext<ComponentType<ReportConversationProps> | null>(null);
export function ReportConversationExtension(props: ReportConversationProps) {
  const Extension = useContext(ReportConversationContext);
  return Extension && !props.item.appeal ? <Extension {...props} /> : props.children('ready');
}
