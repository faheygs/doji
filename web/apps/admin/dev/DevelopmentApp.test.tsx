import { StrictMode, useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createEmployeeSession } from '@doji/portal-data/employee';
import { DevelopmentApp } from './DevelopmentApp';
import type { developmentTransport } from './development-transport';

vi.mock('@doji/portal-data/employee', () => ({ createEmployeeSession: vi.fn() }));
vi.mock('./ActiveDevelopmentWorkspace', () => ({
  ActiveDevelopmentWorkspace: ({ choose }: { choose(): void }) => {
    const [draft, setDraft] = useState('');
    return (
      <>
        <input
          aria-label="Synthetic draft"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button onClick={choose}>Choose persona</button>
      </>
    );
  },
}));
const catalog = {
  developer: 'synthetic',
  csrf: 'c'.repeat(43),
  selected: 'reviewer',
  personas: [{ id: 'reviewer', label: 'Synthetic reviewer' }],
};
const signOut = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(createEmployeeSession).mockReturnValue({
    getSnapshot: () => ({ operator: { user_id: 'reviewer' } }),
    signOut,
  } as unknown as ReturnType<typeof createEmployeeSession>);
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unexpected network');
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());
it.each([false, true])(
  'retains a draft when persona selection is cancelled (read failure: %s)',
  async (fail) => {
    const request = vi.fn().mockResolvedValueOnce(catalog);
    if (fail) request.mockRejectedValueOnce(Error('Synthetic directory failure'));
    else request.mockResolvedValueOnce(catalog);
    render(
      <StrictMode>
        <DevelopmentApp
          request={request}
          transport={vi.fn() as unknown as typeof developmentTransport}
        />
      </StrictMode>,
    );
    const draft = await screen.findByLabelText('Synthetic draft');
    fireEvent.change(draft, { target: { value: 'Unsaved synthetic review' } });
    expect(request).toHaveBeenCalledTimes(1);
    fireEvent.click(await screen.findByRole('button', { name: 'Choose persona' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled());
    if (fail) {
      expect(screen.getByRole('button', { name: 'Impersonate User' })).toBeDisabled();
      expect(screen.getByText('Synthetic directory failure')).toBeVisible();
    }
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByLabelText('Synthetic draft')).toHaveValue('Unsaved synthetic review');
    expect(createEmployeeSession).toHaveBeenCalledTimes(1);
    expect(signOut).not.toHaveBeenCalled();
    expect(request.mock.calls.every(([path]) => path === 'personas')).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  },
);
