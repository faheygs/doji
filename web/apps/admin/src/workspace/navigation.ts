type WorkArea = 'Reports' | 'Submitted Dojis' | 'Business' | 'HR';
export const workspaces = {
  administration: {
    name: 'Administration',
    description: 'Platform health, employee access and groups.',
    areas: [] as WorkArea[],
  },
  moderation: {
    name: 'Moderation',
    description: 'Reports, removal requests and submitted Dojis awaiting review.',
    areas: ['Reports', 'Submitted Dojis'] as WorkArea[],
  },
  business: {
    name: 'Business',
    description: 'Internal business applications and requests.',
    areas: ['Business'] as WorkArea[],
  },
  hr: {
    name: 'HR',
    description: 'Employee onboarding, work information and reporting lines.',
    areas: ['HR'] as WorkArea[],
  },
  employee: {
    name: 'Employee experience',
    description: 'Your profile, security, settings and colleagues.',
    areas: [] as WorkArea[],
  },
};
export type Workspace = keyof typeof workspaces;
export function workspaceFromPath(path: string): Workspace | undefined {
  const segment = path.split('/')[1];
  return segment && Object.hasOwn(workspaces, segment) ? (segment as Workspace) : undefined;
}
export function workspacePath(path: string, workspace: Workspace): string {
  if (workspaceFromPath(path)) return path;
  if (path === '/me' || path.startsWith('/me/')) return '/employee' + path.slice(3);
  if (/^\/(onboarding|employee-setup)(\/|$)/.test(path)) return '/hr' + path;
  if (/^\/(health|access)(\?|$)/.test(path)) return '/administration' + path;
  if (path.startsWith('/directory')) return (workspace === 'hr' ? '/hr' : '/employee') + path;
  return '/' + workspace + (path === '/' ? '' : path);
}
export function workspaceNavigation(workspace: Workspace) {
  const config = workspaces[workspace];
  const nav = [
    { label: workspace === 'employee' ? 'Employee home' : 'Overview', path: '/', icon: '/' },
  ];
  if (config.areas.length)
    nav.push({
      label: 'My work',
      path: '/my-work',
      icon: '/my-work',
    });
  if (config.areas.length && workspace !== 'moderation')
    nav.push({ label: 'All records', path: '/work', icon: '/my-work' });
  if (workspace === 'moderation')
    nav.push(
      { label: 'Reports', path: '/reports', icon: '/trust-safety' },
      { label: 'Removal requests', path: '/removal-requests', icon: '/restricted-safety' },
      { label: 'Submitted Dojis', path: '/submitted-dojis', icon: '/community-ideas' },
    );
  if (workspace === 'hr') nav.push({ label: 'Onboarding', path: '/onboarding', icon: '/team' });
  if (workspace === 'hr' || workspace === 'employee')
    nav.push({ label: 'Employee directory', path: '/directory', icon: '/team' });
  if (workspace === 'administration')
    nav.push(
      { label: 'Platform health', path: '/health', icon: '/operations' },
      { label: 'Access & groups', path: '/access', icon: '/restricted-safety' },
    );
  if (workspace === 'employee')
    nav.push(
      { label: 'My profile', path: '/me/profile', icon: '/team' },
      { label: 'Security', path: '/me/security', icon: '/restricted-safety' },
      { label: 'Settings', path: '/me/settings', icon: '/operations' },
    );
  return nav.map((item) => ({
    ...item,
    path: workspacePath(item.path, workspace),
    group: config.name,
  }));
}
