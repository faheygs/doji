import { Link, useLocation } from 'react-router-dom';
import {
  Box,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Tooltip,
  Typography,
} from '@mui/material';
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import { WorkspaceIcon } from '@doji/ui';

export function WorkspaceSidebar({
  expanded,
  setExpanded,
  nav,
}: {
  expanded: boolean;
  setExpanded: (value: boolean) => void;
  nav: { path: string; label: string; icon: string; group: string }[];
}) {
  const location = useLocation();
  const width = expanded ? 256 : 76;
  return (
    <Drawer
      variant="permanent"
      className="doji-sidebar"
      open={expanded}
      sx={{
        width,
        flexShrink: 0,
        '& .MuiDrawer-paper': {
          width,
          top: 76,
          height: 'calc(100dvh - 76px)',
          overflow: 'hidden',
          boxSizing: 'border-box',
        },
      }}
    >
      <Box
        component="nav"
        id="workspace-navigation"
        aria-label="Workspace navigation"
        sx={{ p: 1.5, flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}
      >
        {[...new Set(nav.map((n) => n.group))].map((group) => (
          <Box key={group} sx={{ mb: 2 }}>
            <Typography
              className="doji-nav-label"
              variant="overline"
              color="text.secondary"
              sx={{
                px: 1.5,
                display: 'block',
                height: 32,
                whiteSpace: 'nowrap',
                opacity: expanded ? 1 : 0,
                visibility: expanded ? 'visible' : 'hidden',
              }}
            >
              {group}
            </Typography>
            <List component="div" disablePadding>
              {nav
                .filter((n) => n.group === group)
                .map((item) => {
                  const selected =
                    location.pathname === item.path ||
                    (item.path.split('/').filter(Boolean).length > 1 &&
                      location.pathname.startsWith(item.path + '/'));
                  return (
                    <Tooltip title={expanded ? '' : item.label} placement="right" key={item.path}>
                      <ListItemButton
                        component={Link}
                        to={item.path}
                        selected={selected}
                        aria-label={item.label}
                        aria-current={selected ? 'page' : undefined}
                        sx={{ px: 1.5, mb: 0.5, gap: 1.5 }}
                      >
                        <ListItemIcon sx={{ minWidth: 24, color: 'inherit' }}>
                          <WorkspaceIcon path={item.icon} />
                        </ListItemIcon>
                        <ListItemText
                          className="doji-nav-label"
                          sx={{
                            whiteSpace: 'nowrap',
                            opacity: expanded ? 1 : 0,
                            visibility: expanded ? 'visible' : 'hidden',
                          }}
                          primary={item.label}
                          slotProps={{
                            primary: { variant: 'body2', sx: { fontWeight: selected ? 700 : 500 } },
                          }}
                        />
                      </ListItemButton>
                    </Tooltip>
                  );
                })}
            </List>
          </Box>
        ))}
      </Box>
      <Divider />
      <Box sx={{ p: 2, flexShrink: 0 }}>
        <Tooltip title={expanded ? 'Collapse navigation' : 'Expand navigation'} placement="right">
          <IconButton
            aria-label={expanded ? 'Collapse navigation' : 'Expand navigation'}
            aria-expanded={expanded}
            aria-controls="workspace-navigation"
            onClick={() => setExpanded(!expanded)}
          >
            <ChevronLeftRounded
              className="doji-nav-toggle"
              sx={{ transform: expanded ? 'rotate(0deg)' : 'rotate(180deg)' }}
            />
          </IconButton>
        </Tooltip>
      </Box>
    </Drawer>
  );
}
