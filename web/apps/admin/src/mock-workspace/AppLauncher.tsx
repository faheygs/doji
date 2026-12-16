import {
  Popover,
  Box,
  Typography,
  Button,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  ListItemIcon,
} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import { Link } from 'react-router-dom';
import { useMock } from './state';
import { workspaces } from './workspaces';

export function AppLauncher({ anchor, close }: { anchor: HTMLElement | null; close: () => void }) {
  const { workspace, availableWorkspaces } = useMock();
  return (
    <Popover
      id="employee-app-launcher"
      open={Boolean(anchor)}
      anchorEl={anchor}
      onClose={close}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-labelledby': 'apps-title',
          sx: { width: 420, maxWidth: 'calc(100vw - 32px)', p: 2 },
        },
      }}
    >
      <Typography id="apps-title" variant="h6" sx={{ px: 2, pb: 1 }}>
        Your apps
      </Typography>
      <List aria-label="Available workspaces" disablePadding>
        {availableWorkspaces.map((id) => (
          <ListItem key={id} disablePadding>
            <ListItemButton
              component={Link}
              to={'/' + id}
              onClick={close}
              selected={id === workspace}
              sx={{ borderRadius: 2, mb: 1, py: 2 }}
            >
              <ListItemText
                primary={workspaces[id].name}
                secondary={workspaces[id].description}
                slotProps={{ primary: { sx: { fontWeight: 650 } }, secondary: { sx: { mt: 0.5 } } }}
              />
              {id === workspace && (
                <ListItemIcon sx={{ minWidth: 32, ml: 2 }}>
                  <CheckIcon aria-label="Current workspace" />
                </ListItemIcon>
              )}
            </ListItemButton>
          </ListItem>
        ))}
      </List>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1 }}>
        <Button onClick={close}>Close</Button>
      </Box>
    </Popover>
  );
}
