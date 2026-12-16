import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { createPortalQueryClient } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { ideaArchiveFixture } from '../../../tests/idea-archive-fixture';
import { DevelopmentIdeaQueue } from '../src/review/DevelopmentIdeaQueue';

afterEach(() => vi.unstubAllGlobals());
it('keeps final decisions in one queue, requests whole-queue filters and retains record navigation', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unmocked external request');
    }),
  );
  const cache = createPortalQueryClient();
  const state = {
    session: { realm: 'employee', subject: 'synthetic', epoch: 'test' },
    operator: { capabilities: { operations_read: true } },
  };
  const read = vi.fn(async (_permission, path, _body, parse) => {
    const filter = new URL(path, 'https://local.invalid').searchParams.get('filter');
    const raw = ideaArchiveFixture(1);
    return parse({
      ...raw,
      items: [
        { ...raw.items[0], reference: 'DJ-0044', status: filter === 'all' ? 'rejected' : filter },
      ],
    });
  });
  const controller = {
    read,
    getSnapshot: () => state,
    subscribe: () => () => {},
  } as unknown as EmployeeSessionController;
  const view = render(
    <QueryClientProvider client={cache}>
      <MemoryRouter initialEntries={['/moderation/submitted-dojis']}>
        <DevelopmentIdeaQueue controller={controller} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  try {
    expect(await screen.findByRole('link', { name: 'DJ-0044' })).toHaveAttribute(
      'href',
      expect.stringContaining('filter=all'),
    );
    expect(read.mock.calls[0]?.[1]).toContain('limit=20');
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Accepted' }));
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    expect(read.mock.calls[1]?.[1]).toContain('filter=approved');
    expect(await screen.findByRole('link', { name: 'DJ-0044' })).toHaveAttribute(
      'href',
      expect.stringContaining('filter=approved'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Rejected' }));
    await waitFor(() => expect(read).toHaveBeenCalledTimes(3));
    expect(read.mock.calls[2]?.[1]).toContain('filter=rejected');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    view.unmount();
    cache.clear();
  }
});
