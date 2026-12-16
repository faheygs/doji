import { alpha, type ThemeOptions } from '@mui/material/styles';
import type {} from '@mui/x-data-grid/themeAugmentation';

/** Opt-in workspace styling; public/business surfaces retain their released theme. */
export function workspaceTheme(mode: 'light' | 'dark') {
  const dark = mode === 'dark';
  const primary = dark ? '#ffad78' : '#ad410b';
  const secondary = dark ? '#c4a7ff' : '#7041bc';
  const paper = dark ? '#201e27' : '#ffffff';
  const text = dark ? '#f5f1fb' : '#25212f';
  const muted = dark ? '#bab3c7' : '#696175';
  const reduceMotion = { '@media (prefers-reduced-motion: reduce)': { transition: 'none' } };
  return {
    palette: {
      mode,
      primary: { main: primary, contrastText: dark ? '#281307' : '#ffffff' },
      secondary: { main: secondary, dark: '#7041bc', contrastText: dark ? '#201e27' : '#ffffff' },
      background: { default: dark ? '#141319' : '#f7f6fa', paper },
      DataGrid: {
        bg: paper,
        headerBg: dark ? '#393241' : '#ede8f5',
      },
      text: { primary: text, secondary: muted },
      divider: dark ? '#393440' : '#e7e2ec',
      success: { main: dark ? '#82d4b1' : '#21744f', contrastText: dark ? '#201e27' : '#ffffff' },
      warning: { main: dark ? '#f2c270' : '#885b04', contrastText: dark ? '#201e27' : '#ffffff' },
      error: { main: dark ? '#ffa5ac' : '#b52c3b', contrastText: dark ? '#201e27' : '#ffffff' },
    },
    shape: { borderRadius: 12 },
    typography: {
      fontFamily: 'Inter, system-ui, sans-serif',
      h4: { fontSize: '1.8rem', fontWeight: 750, letterSpacing: '-0.04em', lineHeight: 1.2 },
      button: { textTransform: 'none', fontWeight: 650 },
    },
    // Use MUI's motion and focus APIs, including its portal-rendered menus/dialogs.
    motion: { reducedMotion: 'system' },
    focusVisible: { outlineColor: secondary, outlineWidth: '3px', outlineOffset: '3px' },
    transitions: {
      duration: { standard: 220 },
    },
    components: {
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiButton: {
        defaultProps: { variant: 'outlined', disableElevation: true },
        styleOverrides: {
          root: {
            minHeight: 42,
            paddingInline: 18,
            borderRadius: 10,
            whiteSpace: 'nowrap',
            flexShrink: 0,
            ...reduceMotion,
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: { minHeight: 42, borderRadius: 10 },
          input: {
            '&:-webkit-autofill, &:autofill': {
              boxShadow: `0 0 0 100px ${paper} inset`,
              WebkitTextFillColor: text,
              caretColor: text,
            },
          },
          notchedOutline: reduceMotion,
        },
      },
      MuiTableCell: {
        styleOverrides: {
          head: {
            fontSize: 12,
            fontWeight: 650,
            color: muted,
            backgroundColor: dark ? '#292531' : '#f2eef7',
            whiteSpace: 'nowrap',
          },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            minHeight: 44,
            ...reduceMotion,
            '&.Mui-selected': {
              color: primary,
              backgroundColor: alpha(primary, 0.1),
              boxShadow: `inset 3px 0 ${primary}`,
            },
            '&.Mui-selected:hover': { backgroundColor: alpha(primary, 0.16) },
          },
        },
      },
    },
  } satisfies ThemeOptions;
}
