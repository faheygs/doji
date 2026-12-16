import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Avatar,
  Box,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  Tooltip,
  Typography,
} from '@mui/material';

export function DevelopmentAccountMenu({
  name,
  signOut,
  accountAction,
}: {
  name: string;
  signOut(): void;
  accountAction?: { label: string; onClick(): void };
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = () => setAnchor(null);
  return (
    <>
      <Tooltip title="Your account">
        <IconButton
          aria-label="Your account"
          aria-haspopup="menu"
          aria-expanded={!!anchor}
          onClick={(event) => setAnchor(event.currentTarget)}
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
            {name
              .split(' ')
              .map((part) => part[0])
              .join('')}
          </Avatar>
        </IconButton>
      </Tooltip>
      <Menu anchorEl={anchor} open={!!anchor} onClose={close}>
        <Box sx={{ px: 2, py: 1 }}>
          <Typography sx={{ fontWeight: 650 }}>{name}</Typography>
        </Box>
        <Divider />
        {[
          ['Employee home', '/employee'],
          ['My profile', '/employee/profile'],
          ['Security', '/employee/security'],
          ['Settings', '/employee/settings'],
        ].map(([label, to]) => (
          <MenuItem key={to} component={Link} to={to!} onClick={close}>
            {label}
          </MenuItem>
        ))}
        <Divider />
        {accountAction && (
          <MenuItem
            onClick={() => {
              close();
              accountAction.onClick();
            }}
          >
            {accountAction.label}
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            close();
            signOut();
          }}
        >
          Sign out
        </MenuItem>
      </Menu>
    </>
  );
}
