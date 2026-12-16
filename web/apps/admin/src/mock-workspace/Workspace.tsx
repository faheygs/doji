import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AppBar,
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  Snackbar,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import { Sidebar } from './Sidebar';
import { PageEntrance } from './PageEntrance';
import AppsRounded from '@mui/icons-material/AppsRounded';
import { DojiWorkspaceTheme } from '@doji/ui/workspace-theme';
import { BrandLockup } from '@doji/ui';
import { useMock } from './state';
import { personas, type Persona } from './model';
import { WorkspaceRoutes } from './WorkspaceRoutes';
import { AppLauncher } from './AppLauncher';
import { PreviewIndex } from './PreviewIndex';
import { workspaces, workspacePath } from './workspaces';

export function MockWorkspace() {
  const state = useMock();
  const { viewer, mode, notice, setNotice } = state;
  const [expanded, setExpanded] = useState(true);
  const [account, setAccount] = useState<HTMLElement | null>(null);
  const [preview, setPreview] = useState<HTMLElement | null>(null);
  const [apps, setApps] = useState<HTMLElement | null>(null);
  const location = useLocation();
  const overview = location.pathname === '/moderation';
  const navigate = useNavigate();
  const width = expanded ? 256 : 76;
  useEffect(() => {
    document.title =
      location.pathname === '/'
        ? 'Doji · Portal previews'
        : 'Doji · ' + workspaces[state.workspace].name + ' preview';
    document.querySelector<HTMLElement>('main h1')?.focus();
    window.scrollTo(0, 0);
  }, [location.pathname, state.workspace]);
  const go = (path: string) => {
    setAccount(null);
    navigate(workspacePath(path, state.workspace));
  };
  if (location.pathname === '/')
    return (
      <DojiWorkspaceTheme mode={mode} expressive>
        <PreviewIndex />
      </DojiWorkspaceTheme>
    );
  return (
    <DojiWorkspaceTheme mode={mode} expressive>
      <Sidebar expanded={expanded} setExpanded={setExpanded} />
      <AppBar
        className="doji-workspace-header"
        position="fixed"
        color="inherit"
        elevation={0}
        sx={{
          left: 0,
          width: '100%',
          zIndex: (theme) => theme.zIndex.drawer + 1,
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Toolbar sx={{ minHeight: '76px !important', gap: 2 }}>
          <BrandLockup label="Doji" />
          <Divider orientation="vertical" flexItem sx={{ my: 2.5 }} />
          <Typography sx={{ flex: 1, fontWeight: 650 }}>
            {workspaces[state.workspace].name}
          </Typography>
          <Button
            size="small"
            onClick={(event) => setPreview(event.currentTarget)}
            aria-haspopup="menu"
          >
            Mock preview
          </Button>
          <Button
            variant="outlined"
            startIcon={<AppsRounded />}
            aria-label="App launcher"
            aria-haspopup="dialog"
            aria-expanded={Boolean(apps)}
            aria-controls={apps ? 'employee-app-launcher' : undefined}
            onClick={(event) => setApps(event.currentTarget)}
          >
            Apps
          </Button>
          <Tooltip title="Your account">
            <IconButton
              onClick={(event) => setAccount(event.currentTarget)}
              aria-label="Your account"
              aria-haspopup="menu"
            >
              <Avatar
                sx={{
                  width: 36,
                  height: 36,
                  bgcolor: 'secondary.main',
                  color: 'secondary.contrastText',
                  fontSize: 14,
                }}
              >
                {viewer.name
                  .split(' ')
                  .map((s) => s[0])
                  .join('')}
              </Avatar>
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>
      <Menu anchorEl={account} open={Boolean(account)} onClose={() => setAccount(null)}>
        <Box sx={{ px: 2, py: 1 }}>
          <Typography sx={{ fontWeight: 650 }}>{viewer.name}</Typography>
          <Typography variant="body2" color="text.secondary">
            {viewer.role}
          </Typography>
        </Box>
        <Divider />
        <MenuItem onClick={() => go('/me')}>Employee home</MenuItem>
        <MenuItem onClick={() => go('/me/profile')}>My profile</MenuItem>
        <MenuItem onClick={() => go('/me/security')}>Security</MenuItem>
        <MenuItem onClick={() => go('/me/settings')}>Settings</MenuItem>
      </Menu>
      <Menu anchorEl={preview} open={Boolean(preview)} onClose={() => setPreview(null)}>
        <Box sx={{ px: 2, py: 1, maxWidth: 300 }}>
          <Typography variant="body2">
            Synthetic data · No live services.
            <br />
            Changes reset on page reload.
          </Typography>
        </Box>
        <Divider />
        {(Object.keys(personas) as Persona[]).map((key) => (
          <MenuItem
            key={key}
            selected={state.persona === key}
            onClick={() => {
              state.setPersona(key);
              setPreview(null);
            }}
          >
            Preview as {personas[key].role}
          </MenuItem>
        ))}
        <Divider />
        <MenuItem
          onClick={() => {
            state.reset();
            setPreview(null);
          }}
        >
          Reset sample records
        </MenuItem>
      </Menu>
      <AppLauncher anchor={apps} close={() => setApps(null)} />
      <Box
        component="main"
        className="doji-workspace-main"
        sx={{
          ml: `${width}px`,
          pt: overview ? '88px' : '104px',
          px: { xs: 2, lg: 4 },
          pb: overview ? 2 : 5,
          minHeight: '100vh',
          '&:has([data-table-page])': {
            height: '100dvh',
            minHeight: 0,
            pb: 2,
            display: 'flex',
            flexDirection: 'column',
            '& > .MuiStack-root': { flexShrink: 0 },
            '& > .doji-page-enter': { flex: 1, minHeight: 0 },
            '& [data-table-page]': {
              height: '100%',
              minHeight: 0,
              '& > :first-child': { minHeight: 72, flexShrink: 0 },
            },
          },
        }}
      >
        <Stack direction="row" spacing={1} sx={{ mb: overview ? 1.5 : 3, alignItems: 'center' }}>
          <Chip size="small" variant="outlined" color="secondary" label="Design preview" />
          <Typography variant="body2" color="text.secondary">
            Mock data only. No emails, access changes or live actions.
          </Typography>
        </Stack>
        <PageEntrance>
          <WorkspaceRoutes />
        </PageEntrance>
      </Box>
      <Snackbar open={Boolean(notice)} onClose={() => setNotice('')} autoHideDuration={5000}>
        <Alert
          severity="success"
          role="status"
          action={
            <Button color="inherit" size="small" onClick={() => setNotice('')}>
              Dismiss
            </Button>
          }
        >
          {notice}
        </Alert>
      </Snackbar>
    </DojiWorkspaceTheme>
  );
}
