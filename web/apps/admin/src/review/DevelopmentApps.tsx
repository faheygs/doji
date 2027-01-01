import { useState } from 'react';
import {
  Box,
  Button,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Popover,
  Typography,
} from '@mui/material';
import AppsRounded from '@mui/icons-material/AppsRounded';
import { workspaces } from '../workspace/navigation';

export function DevelopmentApps({ compact = false }: { compact?: boolean }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <Button
        variant="outlined"
        startIcon={compact ? undefined : <AppsRounded />}
        sx={compact ? { minWidth: 44, px: 1 } : undefined}
        aria-label="App launcher"
        aria-haspopup="dialog"
        aria-expanded={!!anchor}
        aria-controls={anchor ? 'dev-apps' : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        {compact ? <AppsRounded /> : 'Apps'}
      </Button>
      <Popover
        id="dev-apps"
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-labelledby': 'dev-apps-title',
            sx: { width: 420, maxWidth: 'calc(100vw - 32px)', p: 2 },
          },
        }}
      >
        <Typography id="dev-apps-title" variant="h6" sx={{ px: 2, pb: 1 }}>
          Your apps
        </Typography>
        <List disablePadding aria-label="Workspaces">
          {Object.entries(workspaces).map(([id, { name, description }]) => (
            <ListItem key={id} disablePadding>
              <ListItemButton
                component="a"
                href={'#/' + id}
                onClick={() => setAnchor(null)}
                sx={{ borderRadius: 2, mb: 1, py: 1.5 }}
              >
                <ListItemText
                  primary={name}
                  secondary={description}
                  slotProps={{
                    primary: { sx: { fontWeight: 650 } },
                    secondary: { sx: { mt: 0.5 } },
                  }}
                />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="outlined" onClick={() => setAnchor(null)}>
            Close
          </Button>
        </Box>
      </Popover>
    </>
  );
}
