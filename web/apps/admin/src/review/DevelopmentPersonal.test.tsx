import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { hrFixture } from '../../../../tests/hr-fixture';
import { DevelopmentPersonal } from './DevelopmentPersonal';

async function setup(path: string, sessionMode: 'employee' | 'persona' = 'employee') {
  const fixture = await hrFixture();
  const read = vi.fn();
  const controller = { ...fixture.controller, read: async (...args: Parameters<typeof fixture.controller.read>) => {
    read(...args);
    throw new Error('Personal navigation must not issue privileged reads');
  } };
  const setMode = vi.fn();
  const view = render(<MemoryRouter initialEntries={[path]}>
    <DevelopmentPersonal controller={controller} sessionMode={sessionMode} mode="dark" setMode={setMode} />
  </MemoryRouter>);
  return { ...fixture, read, setMode, close: async () => { view.unmount(); await fixture.controller.signOut(); } };
}

it('identifies employee login without inventing credential or recovery status', async () => {
  const f = await setup('/employee/security');
  expect(screen.getByRole('alert')).toHaveTextContent('Signed in with your employee account.');
  expect(screen.queryByText(/impersonat/i)).not.toBeInTheDocument();
  for (const name of ['Change password', 'Manage MFA', 'Manage recovery', 'Manage sessions'])
    expect(screen.getByRole('button', { name })).toBeDisabled();
  expect(f.state.writes).toHaveLength(0);
  await f.close();
});

it('keeps persona sessions distinct from employee sign-in', async () => {
  const f = await setup('/employee/security', 'persona');
  expect(screen.getByRole('alert')).toHaveTextContent('Staging impersonation.');
  expect(screen.queryByText(/Signed in with your employee account/)).not.toBeInTheDocument();
  await f.close();
});

it('links the employee home to colleagues without issuing an admin directory read', async () => {
  const f = await setup('/employee');
  expect(screen.getByRole('link', { name: /Employee directory/ })).toHaveAttribute('href', '/employee/directory');
  expect(screen.getByText('Synthetic employee')).toBeVisible();
  expect(f.read).not.toHaveBeenCalled();
  expect(f.state.writes).toHaveLength(0);
  await f.close();
});

it('changes appearance locally without claiming a saved server preference', async () => {
  const f = await setup('/employee/settings');
  fireEvent.click(screen.getByRole('button', { name: /^Light$/ }));
  expect(f.setMode).toHaveBeenCalledWith('light');
  expect(screen.getByText(/Applies to this browser session/)).toBeVisible();
  expect(f.state.writes).toHaveLength(0);
  await f.close();
});
