import { describe, expect, it, vi } from 'vitest';
import { Button, getContrastRatio } from '@mui/material';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DojiTheme, createDojiTheme } from './theme';
import { DojiWorkspaceTheme } from './WorkspaceTheme';
import { createTheme } from '@mui/material/styles';
import { workspaceTheme } from './workspace-theme';
import { workspacePersonality } from './workspace-personality';

describe('desktop workspace foundations', () => {
  it.each(['light', 'dark'] as const)(
    'distinguishes grid headers with readable text in %s',
    (mode) => {
      const theme = workspaceTheme(mode);
      const header = theme.palette.DataGrid.headerBg;
      expect(header).not.toBe(theme.palette.DataGrid.bg);
      expect(header).not.toBe(theme.palette.background.default);
      expect(getContrastRatio(theme.palette.text.primary, header)).toBeGreaterThanOrEqual(4.5);
    },
  );
  it.each(['light', 'dark'] as const)('separates floating menus from %s surfaces', (mode) => {
    const theme = createTheme(workspaceTheme(mode), workspacePersonality(mode));
    const surface = theme.components?.MuiPopover?.styleOverrides?.paper as {
      backgroundColor: string;
      border: string;
      boxShadow: string;
    };
    const edge = surface.border.split(' ').at(-1)!;
    for (const background of [
      surface.backgroundColor,
      theme.palette.background.paper,
      theme.palette.background.default,
    ]) {
      expect(getContrastRatio(edge, background)).toBeGreaterThanOrEqual(3);
    }
    for (const text of [
      theme.palette.text.primary,
      theme.palette.text.secondary,
      theme.palette.primary.main,
    ]) {
      expect(getContrastRatio(text, surface.backgroundColor)).toBeGreaterThanOrEqual(4.5);
    }
    expect(surface.boxShadow).not.toBe('none');
    expect(theme.components?.MuiMenu?.styleOverrides?.paper).toEqual(surface);
  });
  it.each(['light', 'dark'] as const)(
    'opts into personality without changing semantics in %s',
    (mode) => {
      const base = createTheme(workspaceTheme(mode));
      const expressive = createTheme(workspaceTheme(mode), workspacePersonality(mode));
      expect(base.components?.MuiCssBaseline).toBeUndefined();
      for (const key of ['mode', 'background', 'text', 'primary', 'secondary', 'error'] as const) {
        expect(expressive.palette[key]).toEqual(base.palette[key]);
      }
      expect(expressive.components?.MuiButton?.defaultProps).toEqual(
        base.components?.MuiButton?.defaultProps,
      );
      expect(expressive.components?.MuiButton?.styleOverrides?.root).toMatchObject({
        whiteSpace: 'nowrap',
        flexShrink: 0,
        '@media (prefers-reduced-motion: reduce)': { transition: 'none', animation: 'none' },
      });
      expect(expressive.components?.MuiCssBaseline?.styleOverrides).toMatchObject({
        '.doji-welcome-spark': {
          animation: 'doji-spark-in 650ms cubic-bezier(.16, 1, .3, 1)',
          '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
        },
      });
    },
  );
  it.each(['light', 'dark'] as const)('keeps text, fills and focus readable in %s', (mode) => {
    const theme = createDojiTheme(mode, true);
    for (const surface of [theme.palette.background.default, theme.palette.background.paper]) {
      for (const color of [
        theme.palette.text.primary,
        theme.palette.text.secondary,
        theme.palette.primary.main,
        theme.palette.secondary.main,
        theme.palette.error.main,
        theme.palette.warning.main,
        theme.palette.success.main,
      ]) {
        expect(getContrastRatio(color, surface)).toBeGreaterThanOrEqual(4.5);
      }
    }
    for (const key of ['primary', 'secondary', 'error', 'warning', 'success'] as const) {
      const color = theme.palette[key];
      expect(getContrastRatio(color.main, color.contrastText)).toBeGreaterThanOrEqual(4.5);
    }
    expect(theme.spacing(1)).toBe('8px');
    expect(theme.shape.borderRadius).toBe(12);
    expect(theme.focusVisible).toMatchObject({
      outlineWidth: '3px',
      outlineColor: theme.palette.secondary.main,
    });
    expect(theme.motion.reducedMotion).toBe('system');
    expect(theme.transitions.duration.standard).toBe(220);
    expect(theme.components?.MuiButton?.defaultProps).toMatchObject({
      variant: 'outlined',
      disableElevation: true,
    });
    expect(theme.components?.MuiButton?.styleOverrides?.root).toMatchObject({
      whiteSpace: 'nowrap',
      flexShrink: 0,
    });
    expect(theme.components?.MuiOutlinedInput?.styleOverrides?.input).toMatchObject({
      '&:-webkit-autofill, &:autofill': {
        WebkitTextFillColor: theme.palette.text.primary,
        boxShadow: `0 0 0 100px ${theme.palette.background.paper} inset`,
      },
    });
  });

  it('keeps MUI button variants, keyboard activation and disabled/loading semantics', async () => {
    const user = userEvent.setup();
    const action = vi.fn();
    const { rerender } = render(
      <DojiWorkspaceTheme>
        <Button onClick={action}>Secondary action</Button>
        <Button variant="contained">Primary action</Button>
        <Button color="error" variant="contained">
          Remove item
        </Button>
        <Button disabled>Unavailable action</Button>
      </DojiWorkspaceTheme>,
    );
    const secondary = screen.getByRole('button', { name: 'Secondary action' });
    expect(secondary).toHaveClass('MuiButton-outlined');
    expect(screen.getByRole('button', { name: 'Primary action' })).toHaveClass(
      'MuiButton-contained',
    );
    expect(screen.getByRole('button', { name: 'Remove item' })).toHaveClass('MuiButton-contained');
    expect(screen.getByRole('button', { name: 'Unavailable action' })).toBeDisabled();
    await user.tab();
    expect(secondary).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(action).toHaveBeenCalledTimes(1);
    rerender(
      <DojiTheme desktopWorkspace>
        <Button loading onClick={action}>
          Save
        </Button>
      </DojiTheme>,
    );
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(action).toHaveBeenCalledTimes(1);
  });
});
