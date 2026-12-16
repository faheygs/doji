import type { ReactNode } from 'react';
import { Avatar, Box, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import type { SvgIconComponent } from '@mui/icons-material';

/** A reading sequence, not a workflow stepper: past decisions remain immutable. */
export function CaseHistoryPanel({
  title,
  subtitle,
  icon: Icon,
  tone,
  children,
}: {
  title: string;
  subtitle: string;
  icon: SvgIconComponent;
  tone: 'primary' | 'secondary' | 'neutral';
  children: ReactNode;
}) {
  return (
    <Box
      component="section"
      aria-label={title}
      sx={{ display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr)', gap: 2 }}
    >
      <Stack sx={{ alignItems: 'center' }} spacing={1}>
        <Avatar
          variant="rounded"
          sx={(theme) => ({
            bgcolor: alpha(
              tone === 'neutral' ? theme.palette.text.primary : theme.palette[tone].main,
              0.15,
            ),
            color: tone === 'neutral' ? 'text.primary' : `${tone}.main`,
          })}
        >
          <Icon />
        </Avatar>
        <Box sx={{ width: 2, flex: 1, minHeight: 24, bgcolor: 'divider' }} />
      </Stack>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            '@': 'minmax(0, 1fr)',
            '@800/case-history': '180px minmax(0, 1fr)',
          },
          gap: 3,
          pb: 4,
          minWidth: 0,
        }}
      >
        <Box>
          <Typography variant="h6" component="h4">
            {title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {subtitle}
          </Typography>
        </Box>
        <Stack spacing={2}>{children}</Stack>
      </Box>
    </Box>
  );
}
