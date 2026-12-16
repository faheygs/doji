import { Box, Paper, Typography } from '@mui/material';
import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded';

export function PortalWelcome({
  name,
  label,
  description,
  compact = false,
}: {
  name: string;
  label: string;
  description: string;
  compact?: boolean;
}) {
  return (
    <Paper
      className="doji-welcome"
      elevation={0}
      sx={{
        p: compact ? 2 : { xs: 3, md: 4 },
        position: 'relative',
        overflow: 'hidden',
        isolation: 'isolate',
        borderRadius: 3,
        border: '1px solid #a879ca',
        boxShadow: '0 12px 36px #623b8520',
        color: '#fff',
        background:
          'radial-gradient(ellipse at 95% 100%,#b44c32 0%,transparent 48%),linear-gradient(112deg,#321a65 0%,#7040a0 100%)',
        '&::after': {
          content: '""',
          position: 'absolute',
          pointerEvents: 'none',
          zIndex: -1,
          width: 280,
          height: 280,
          borderRadius: '50%',
          right: 10,
          top: -95,
          border: '1px solid #ffffff30',
          boxShadow: '0 0 0 34px #ffffff08,0 0 0 68px #ffffff06',
        },
      }}
    >
      <Box sx={{ pr: { md: compact ? 7 : 20 }, maxWidth: 1000 }}>
        <Typography variant="overline" sx={{ letterSpacing: '.12em', color: '#ead9ff' }}>
          {label}
        </Typography>
        <Typography
          component="h1"
          variant="h4"
          tabIndex={-1}
          sx={{
            my: compact ? 0.5 : 1.5,
            outline: 'none',
            fontSize: compact ? '1.6rem' : { xs: '1.8rem', md: '2.2rem' },
          }}
        >
          Good to see you, {name.split(' ')[0]}.
        </Typography>
        <Typography sx={{ color: '#f4eafb' }}>{description}</Typography>
      </Box>
      <Box
        className="doji-welcome-spark"
        aria-hidden="true"
        sx={{
          display: { xs: 'none', md: 'grid' },
          placeItems: 'center',
          position: 'absolute',
          right: compact ? 20 : 48,
          top: compact ? 'calc(50% - 24px)' : 'calc(50% - 56px)',
          width: compact ? 48 : 112,
          height: compact ? 48 : 112,
          borderRadius: '50%',
          background: 'linear-gradient(140deg,#ffd5a640,#ffffff08)',
          border: '1px solid #ffd4a780',
          boxShadow: '0 0 0 12px #ffffff08,0 12px 40px #24103540',
          pointerEvents: 'none',
        }}
      >
        <AutoAwesomeRounded sx={{ fontSize: compact ? 30 : 60, color: '#ffd4a7' }} />
      </Box>
    </Paper>
  );
}
