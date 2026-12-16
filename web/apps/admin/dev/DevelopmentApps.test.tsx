import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DevelopmentApps } from '../src/review/DevelopmentApps';
import { DevelopmentDesign } from './DevelopmentDesign';
import { developmentDocument } from './development-document';

beforeEach(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    })),
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unmocked external request');
    }),
  );
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => vi.unstubAllGlobals());

it('keeps all five app destinations in the connected document without mock links', () => {
  render(<DevelopmentApps />);
  fireEvent.click(screen.getByRole('button', { name: 'App launcher' }));
  const dialog = screen.getByRole('dialog', { name: 'Your apps' });
  const previews = within(dialog).getByRole('list', { name: 'Workspaces' });
  expect(within(previews).getAllByRole('link')).toHaveLength(5);
  for (const id of ['administration', 'moderation', 'business', 'hr', 'employee'])
    expect(previews.querySelector(`a[href="#/${id}"]`)).not.toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});

it.each(['administration', 'moderation', 'business', 'hr', 'employee'])(
  'keeps the complete %s design and mock authority isolated from live requests',
  (area) => {
    render(
      <MemoryRouter initialEntries={['/' + area]}>
        <DevelopmentDesign />
      </MemoryRouter>,
    );
    expect(screen.getByRole('navigation', { name: 'Workspace navigation' })).toBeVisible();
    expect(
      screen.getByText('Mock data only. No emails, access changes or live actions.'),
    ).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Connected moderation' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Existing portal' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mock preview' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Reset sample records' }));
    expect(fetch).not.toHaveBeenCalled();
  },
);

it('opens the complete moderation design at the Dev root with every queue', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <DevelopmentDesign />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('heading', { name: 'Good to see you, Gavin.' })).toBeVisible();
  const nav = screen.getByRole('navigation', { name: 'Workspace navigation' });
  for (const name of ['Overview', 'My work', 'Reports', 'Removal requests', 'Submitted Dojis'])
    expect(within(nav).getByRole('link', { name })).toBeVisible();
  expect(fetch).not.toHaveBeenCalled();
});

it('serves real Staging at the Dev root and requires an explicit offline preview document', () => {
  for (const path of ['/', '/index.html', '/moderation', '/connected-moderation.html/extra'])
    expect(developmentDocument(path, true)).toBe('persona');
  expect(developmentDocument('/workspace-preview.html?test=1', true)).toBe('design');
  expect(developmentDocument('/connected-moderation.html?test=1', true)).toBe('persona');
  for (const path of ['/', '/workspace-preview.html', '/connected-moderation.html'])
    expect(developmentDocument(path, false)).toBe('login');
});
