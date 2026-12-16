import type { ReactNode } from 'react';
import { Avatar, Box, Paper, Stack, Typography } from '@mui/material';

export function Person({
  name,
  secondary,
  size = 32,
  noWrap = false,
}: {
  name: string;
  secondary?: string;
  size?: number;
  noWrap?: boolean;
}) {
  return (
    <Stack
      component="span"
      direction="row"
      spacing={1.25}
      sx={{ alignItems: 'center', minWidth: 0 }}
    >
      <Avatar
        aria-hidden
        sx={{
          width: size,
          height: size,
          fontSize: size / 2.5,
          bgcolor: 'action.selected',
          color: 'text.primary',
        }}
      >
        {name
          .split(' ')
          .map((part) => part[0])
          .slice(0, 2)
          .join('')}
      </Avatar>
      <Box component="span" sx={{ minWidth: 0 }}>
        <Typography component="span" variant="body2" sx={{ display: 'block', fontWeight: 650 }}>
          {name}
        </Typography>
        {secondary && (
          <Typography
            component="span"
            variant="body2"
            noWrap={noWrap}
            title={noWrap ? name : undefined}
            color="text.secondary"
            sx={{ display: 'block', overflowWrap: 'anywhere' }}
          >
            {secondary}
          </Typography>
        )}
      </Box>
    </Stack>
  );
}
export function Heading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Stack
      direction="row"
      spacing={2}
      sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}
    >
      <Box>
        <Typography variant="h4" component="h1" tabIndex={-1} sx={{ outline: 'none' }}>
          {title}
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.75 }}>
          {description}
        </Typography>
      </Box>
      {action}
    </Stack>
  );
}
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ p: 3 }}>
      <Typography component="h2" variant="h6" sx={{ mb: 2 }}>
        {title}
      </Typography>
      {children}
    </Paper>
  );
}
