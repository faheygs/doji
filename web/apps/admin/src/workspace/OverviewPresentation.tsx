import type { ReactNode } from 'react';
import { Avatar, Box, Paper, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';

export function ModerationWelcome({ name }: { name: string }) {
  return (
    <Box
      component="section"
      aria-label="Moderation welcome"
      sx={{
        py: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 3,
      }}
    >
      <Box>
        <Typography
          className="doji-gradient-greeting"
          component="h1"
          variant="h3"
          tabIndex={-1}
          sx={(theme) => ({
            fontSize: { xs: '2rem', lg: '2.6rem' },
            fontWeight: 750,
            letterSpacing: '-.035em',
            lineHeight: 1.15,
            mb: 1,
            outline: 'none',
            display: 'table',
            color: theme.palette.secondary.main,
            '@supports (background-clip: text)': {
              // Two identical bands make a one-text-width translation loop without a jump.
              backgroundImage: `linear-gradient(90deg, ${theme.palette.secondary.main} 0%, ${theme.palette.secondary.main} 5%, ${theme.palette.primary.main} 20%, ${theme.palette.primary.main} 30%, ${theme.palette.secondary.main} 45%, ${theme.palette.secondary.main} 55%, ${theme.palette.primary.main} 70%, ${theme.palette.primary.main} 80%, ${theme.palette.secondary.main} 95%, ${theme.palette.secondary.main} 100%)`,
              backgroundSize: '200% 100%',
              backgroundPosition: '100% 50%',
              backgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            },
            '@media (forced-colors: active)': {
              backgroundImage: 'none',
              WebkitTextFillColor: 'CanvasText',
            },
          })}
        >
          Good to see you, {name.split(' ')[0]}.
        </Typography>
      </Box>
    </Box>
  );
}

export function OverviewCard({
  title,
  icon,
  accent,
  compact = false,
  children,
}: {
  title: string;
  icon: ReactNode;
  accent: 'primary' | 'secondary' | 'success' | 'warning';
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <Paper
      component="section"
      aria-label={title}
      variant="outlined"
      sx={(theme) => ({
        p: compact ? 2.5 : 3,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        borderRadius: 3,
        backgroundImage: `radial-gradient(ellipse at 100% 0%, ${alpha(theme.palette[accent].main, 0.085)}, transparent 65%)`,
      })}
    >
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <Avatar
          variant="rounded"
          sx={(theme) => ({
            width: compact ? 36 : 44,
            height: compact ? 36 : 44,
            bgcolor: alpha(theme.palette[accent].main, 0.12),
            color: theme.palette[accent].main,
          })}
        >
          {icon}
        </Avatar>
        <Typography component="h2" variant="h6" sx={{ fontSize: '1.1rem', fontWeight: 650 }}>
          {title}
        </Typography>
      </Stack>
      {children}
    </Paper>
  );
}
