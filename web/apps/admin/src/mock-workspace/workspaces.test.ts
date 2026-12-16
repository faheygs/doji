import { describe, expect, it } from 'vitest';
import {
  allowedWorkspaces,
  workspaceFromPath,
  workspaceNavigation,
  workspacePath,
  workspaces,
} from './workspaces';

describe('mock workspace boundaries', () => {
  it('separates employee experience from work area menus', () => {
    expect(workspaceNavigation('administration').map((n) => n.label)).toEqual([
      'Overview',
      'Platform health',
      'Access & groups',
    ]);
    expect(workspaceNavigation('employee').map((n) => n.label)).toEqual([
      'Employee home',
      'Employee directory',
      'My profile',
      'Security',
      'Settings',
    ]);
    expect(workspaces.moderation.areas).toEqual(['Reports', 'Submitted Dojis']);
    expect(workspaceNavigation('moderation').map((n) => n.label)).toEqual([
      'Overview',
      'My work',
      'Reports',
      'Removal requests',
      'Submitted Dojis',
    ]);
    expect(workspaces.business.areas).toEqual(['Business']);
    expect(workspaces.hr.areas).toEqual(['HR']);
  });
  it('limits simulated role choices without claiming live authorization', () => {
    expect(allowedWorkspaces('owner')).toHaveLength(5);
    expect(allowedWorkspaces('moderator')).toEqual(['moderation', 'employee']);
    expect(allowedWorkspaces('hr')).toEqual(['hr', 'employee']);
    expect(workspaceFromPath('/unknown')).toBeUndefined();
    expect(workspaceFromPath('/hr/onboarding/avery.stone')).toBe('hr');
  });
  it('keeps links scoped while preserving filters and shared destination ownership', () => {
    expect(workspacePath('/work/DJ-238?status=Resolved', 'moderation')).toBe(
      '/moderation/work/DJ-238?status=Resolved',
    );
    expect(workspacePath('/directory?view=hierarchy', 'hr')).toBe('/hr/directory?view=hierarchy');
    expect(workspacePath('/directory', 'moderation')).toBe('/employee/directory');
    expect(workspacePath('/onboarding/new', 'administration')).toBe('/hr/onboarding/new');
    expect(workspacePath('/access', 'hr')).toBe('/administration/access');
    expect(workspacePath('/me/security', 'hr')).toBe('/employee/security');
    expect(workspacePath('/business/work', 'hr')).toBe('/business/work');
  });
});
