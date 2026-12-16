import type { Persona } from './model';
import type { Workspace } from '../workspace/navigation';
export * from '../workspace/navigation';
export const allowedWorkspaces = (persona: Persona): Workspace[] =>
  persona === 'owner'
    ? ['administration', 'moderation', 'business', 'hr', 'employee']
    : persona === 'hr'
      ? ['hr', 'employee']
      : ['moderation', 'employee'];
