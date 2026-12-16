'use client';

import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import type { PropsWithChildren } from 'react';
import { workspaceTheme } from './workspace-theme';
import { workspacePersonality } from './workspace-personality';

const themes = {
  light: createTheme(workspaceTheme('light')),
  dark: createTheme(workspaceTheme('dark')),
};
const expressiveThemes = {
  light: createTheme(workspaceTheme('light'), workspacePersonality('light')),
  dark: createTheme(workspaceTheme('dark'), workspacePersonality('dark')),
};

/** Separate entry keeps public-site theme code out of the employee sign-in bundle. */
export function DojiWorkspaceTheme({
  children,
  mode = 'light',
  expressive = false,
}: PropsWithChildren<{ mode?: 'light' | 'dark'; expressive?: boolean }>) {
  return (
    <ThemeProvider theme={(expressive ? expressiveThemes : themes)[mode]}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}
