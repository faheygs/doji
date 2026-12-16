import { alpha, type ThemeOptions } from '@mui/material/styles';

/** Local preview opt-in: released workspaces retain their qualified appearance. */
export function workspacePersonality(mode: 'light' | 'dark'): ThemeOptions {
  const dark = mode === 'dark';
  const violet = dark ? '#c4a7ff' : '#7041bc';
  const orange = dark ? '#ffad78' : '#ad410b';
  const floatingSurface = {
    backgroundColor: dark ? '#302b3b' : '#ffffff',
    backgroundImage: 'none',
    border: `1px solid ${dark ? '#9486aa' : '#877a98'}`,
    boxShadow: dark
      ? '0 16px 48px #00000080, 0 4px 12px #00000060'
      : '0 16px 48px #24133529, 0 4px 12px #2413351f',
  };
  const feedback =
    'background-color 160ms ease-out, border-color 160ms ease-out, box-shadow 160ms ease-out';
  const glide = '280ms cubic-bezier(.2, 0, 0, 1)';
  const reduced = {
    '@media (prefers-reduced-motion: reduce)': { transition: 'none', animation: 'none' },
  };
  return {
    components: {
      MuiPopover: { styleOverrides: { paper: floatingSurface } },
      MuiMenu: { styleOverrides: { paper: floatingSurface } },
      MuiCssBaseline: {
        styleOverrides: {
          '@keyframes doji-record-in': {
            from: { opacity: 0, transform: 'translateY(6px)' },
            to: { opacity: 1, transform: 'translateY(0)' },
          },
          '.doji-record-enter': { animation: 'doji-record-in 240ms ease-out', ...reduced },
          '@keyframes doji-gradient-drift': {
            from: { backgroundPosition: '100% 50%' },
            to: { backgroundPosition: '0% 50%' },
          },
          '.doji-gradient-greeting': {
            animation: 'doji-gradient-drift 12s linear infinite',
            ...reduced,
            '@media (forced-colors: active)': { animation: 'none' },
          },
          '@keyframes doji-welcome-in': {
            from: { backgroundPosition: '100% 50%' },
            to: { backgroundPosition: '0% 50%' },
          },
          '@keyframes doji-spark-in': {
            from: { opacity: 0, transform: 'rotate(-35deg) scale(.65)' },
            to: { opacity: 1, transform: 'rotate(0) scale(1)' },
          },
          '.doji-sidebar, .doji-sidebar .MuiDrawer-paper': {
            transition: `width ${glide}`,
            ...reduced,
          },
          '.doji-workspace-main': { transition: `margin-left ${glide}`, ...reduced },
          '.doji-nav-toggle': { transition: `transform ${glide}`, ...reduced },
          '.doji-nav-label': { transition: 'opacity 160ms ease-out', ...reduced },
          '.doji-welcome': { animation: 'doji-welcome-in 240ms ease-out', ...reduced },
          '.doji-welcome-spark': {
            animation: 'doji-spark-in 650ms cubic-bezier(.16, 1, .3, 1)',
            ...reduced,
          },
          '.doji-welcome-spark svg': { transition: `transform ${glide}`, ...reduced },
          '@media (hover: hover) and (prefers-reduced-motion: no-preference)': {
            '.doji-welcome:hover .doji-welcome-spark svg': {
              transform: 'rotate(12deg) scale(1.08)',
            },
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            transition: feedback,
            '&.MuiButton-containedPrimary': {
              boxShadow: `0 3px 12px ${alpha(orange, 0.16)}`,
              '@media (hover: hover)': {
                '&:hover': { boxShadow: `0 4px 18px ${alpha(orange, 0.27)}` },
              },
            },
            ...reduced,
          },
        },
      },
      MuiCardActionArea: {
        styleOverrides: {
          root: {
            transition: feedback,
            '@media (hover: hover)': {
              '&:hover': { backgroundColor: alpha(violet, dark ? 0.07 : 0.04) },
            },
            ...reduced,
          },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            transition: feedback,
            '&.Mui-selected': {
              backgroundImage: `linear-gradient(110deg,${alpha(orange, 0.17)},${alpha(violet, 0.14)})`,
              boxShadow: `inset 3px 0 ${orange}`,
            },
            ...reduced,
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundImage: `linear-gradient(175deg,${alpha(violet, 0.12)},transparent 65%)`,
          },
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: ({ ownerState }) => ({
            ...(ownerState.severity === 'success' && {
              border: `1px solid ${alpha(dark ? '#82d4b1' : '#21744f', 0.3)}`,
            }),
          }),
        },
      },
    },
  };
}
