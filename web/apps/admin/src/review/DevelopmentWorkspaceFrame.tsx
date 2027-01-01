import { useState, type ReactNode } from 'react';
import { AppBar, Box, Divider, IconButton, Toolbar, Typography, useMediaQuery, useTheme } from '@mui/material';
import MenuRounded from '@mui/icons-material/MenuRounded';
import { BrandLockup } from '@doji/ui';
import { WorkspaceSidebar } from '../workspace/WorkspaceSidebar';
import { workspaceNavigation, workspaces } from '../workspace/navigation';
import type { EmployeeConnection } from '../connected/employee-realtime';
import { DevelopmentApps } from './DevelopmentApps';
import { DevelopmentAccountMenu } from './DevelopmentAccountMenu';

export function DevelopmentWorkspaceFrame({ children, workspace, overview, connection, environment, name, signOut, accountAction }: {
  children: ReactNode;
  workspace: keyof typeof workspaces;
  overview: boolean;
  connection: EmployeeConnection;
  environment?: 'development' | 'staging';
  name: string;
  signOut(): void;
  accountAction?: { label: string; onClick(): void };
}) {
  const theme = useTheme();
  const compact = useMediaQuery(theme.breakpoints.down('md'));
  const [expanded, setExpanded] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  return <Box sx={compact ? undefined : { '&& .doji-sidebar .MuiDrawer-paper': { top: 108, height: 'calc(100dvh - 108px)' } }}>
    <WorkspaceSidebar expanded={compact ? mobileOpen : expanded} setExpanded={compact ? setMobileOpen : setExpanded} mobile={compact} nav={workspaceNavigation(workspace)} />
    <AppBar position="fixed" color="inherit" elevation={0} className="doji-workspace-header"
      sx={{ left: 0, top: 32, width: '100%', zIndex: compact ? theme.zIndex.appBar : theme.zIndex.drawer + 1, borderBottom: 1, borderColor: 'divider' }}>
      <Toolbar sx={{ minHeight: '76px !important', gap: compact ? 1 : 2, px: { xs: 1, sm: 2 }, flexWrap: compact ? 'wrap' : 'nowrap', alignContent: 'center' }}>
        {compact ? <IconButton aria-label="Open navigation" aria-controls="workspace-navigation" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}><MenuRounded /></IconButton>
          : <><BrandLockup label="Doji" /><Divider orientation="vertical" flexItem sx={{ my: 2.5 }} /></>}
        <Typography sx={{ flex: 1, minWidth: 0, fontWeight: 650, fontSize: compact ? 14 : undefined }}>
          {workspaces[workspace].name}
          {!compact && <Typography component="span" variant="caption" color="warning.main"> {environment === 'staging' ? 'STAGING' : 'DEV · STAGING'}</Typography>}
        </Typography>
        {!compact && <Typography variant="caption" role="status">Live updates: {connection}</Typography>}
        <DevelopmentApps compact={compact} />
        <DevelopmentAccountMenu name={name} signOut={signOut} {...(accountAction ? { accountAction } : {})} />
        {compact && <Typography variant="caption" role="status" sx={{ width: '100%', textAlign: 'center', color: 'text.secondary' }}>
          {environment === 'staging' ? 'STAGING' : 'DEV · STAGING'} · Live updates: {connection}
        </Typography>}
      </Toolbar>
    </AppBar>
    <Box component="main" className="doji-workspace-main" sx={{
      ml: compact ? 0 : expanded ? '256px' : '76px', minWidth: 0,
      pt: overview ? '88px' : '104px', px: { xs: 2, lg: 4 }, pb: overview ? 2 : 5,
      minHeight: 'calc(100dvh - 32px)',
      '&:has([data-table-page])': {
        height: 'calc(100dvh - 32px)', minHeight: 0, pb: 2, display: 'flex', flexDirection: 'column',
        '& > .doji-page-enter': { flex: 1, minHeight: 0 },
        '& [data-table-page]': { height: '100%', minHeight: 0, '& > :first-child': { minHeight: 72, flexShrink: 0 } },
      },
    }}>{children}</Box>
  </Box>;
}
