import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { ProtectedEvidence } from './ProtectedEvidence';

const references = [
  {
    slot: 'photo',
    kind: 'image' as const,
    availability: 'available',
    bucket: 'post-media',
    path: 'synthetic/photo.jpg',
  },
];
function setup(restricted = false, fail = false) {
  const readEvidence = vi.fn().mockImplementation(async () => {
    if (fail) throw Error('synthetic denied');
    return { url: 'https://synthetic.invalid/photo.jpg', expiresAt: Date.now() + 270000 };
  });
  render(
    <StrictMode>
      <ProtectedEvidence
        autoPreview
        controller={{ readEvidence } as unknown as EmployeeSessionController}
        references={references}
        restricted={restricted}
        title="Evidence"
        description="Protected content"
      />
    </StrictMode>,
  );
  return readEvidence;
}
it('authorizes once and collapses without replacing the media or issuing another read', async () => {
  const read = setup();
  const image = await screen.findByRole('img', { name: 'Reported photo' });
  expect(image).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Collapse photo' }));
  await waitFor(() => expect(image).not.toBeVisible());
  fireEvent.click(screen.getByRole('button', { name: 'Show photo' }));
  await waitFor(() => expect(image).toBeVisible());
  expect(read).toHaveBeenCalledTimes(1);
});
it('does not automatically display restricted content', async () => {
  const read = setup(true);
  expect(await screen.findByRole('button', { name: 'Open photo' })).toBeVisible();
  expect(read).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Open photo' }));
  await screen.findByRole('img', { name: 'Reported photo' });
  expect(read).toHaveBeenCalledTimes(1);
});
it('keeps failed authorization explicit without automatic retries', async () => {
  const read = setup(false, true);
  expect(await screen.findByText(/Evidence could not be opened/)).toBeVisible();
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
  expect(read).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Open photo' }));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
});

it('keeps the loaded photo beyond URL expiry without a timer, extra read or expiration warning', async () => {
  const read = setup();
  const image = await screen.findByRole('img', { name: 'Reported photo' });
  fireEvent.load(image);
  vi.useFakeTimers();
  try {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600_000);
    });
    expect(image).toBeVisible();
    expect(read).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/expired/i)).not.toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});

it('reauthorizes one failed expired-URL request and does not loop if the replacement also fails', async () => {
  const read = setup();
  const image = await screen.findByRole('img', { name: 'Reported photo' });
  const now = Date.now();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now + 300_000);
  try {
    read.mockResolvedValueOnce({
      url: 'https://synthetic.invalid/fresh.jpg',
      expiresAt: now + 570_000,
    });
    fireEvent.error(image);
    await waitFor(() =>
      expect(screen.getByRole('img')).toHaveAttribute('src', 'https://synthetic.invalid/fresh.jpg'),
    );
    expect(read).toHaveBeenCalledTimes(2);
    clock.mockReturnValue(now + 600_000);
    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByText(/protected media could not load/i)).toBeVisible();
    expect(read).toHaveBeenCalledTimes(2);
  } finally {
    clock.mockRestore();
  }
});

it('removes media if reauthorization is denied instead of retaining or publicly fetching it', async () => {
  const read = setup();
  const image = await screen.findByRole('img', { name: 'Reported photo' });
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 300_000);
  try {
    read.mockRejectedValueOnce(Error('permission revoked'));
    fireEvent.error(image);
    expect(await screen.findByText(/Evidence could not be opened/)).toBeVisible();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(read).toHaveBeenCalledTimes(2);
  } finally {
    clock.mockRestore();
  }
});

it('does not automatically retry an ordinary image failure before URL expiry', async () => {
  const read = setup();
  fireEvent.error(await screen.findByRole('img', { name: 'Reported photo' }));
  expect(screen.getByText(/protected media could not load/i)).toBeVisible();
  expect(read).toHaveBeenCalledTimes(1);
});

it('keeps restricted media recovery opt-in even after URL expiry', async () => {
  const read = setup(true);
  fireEvent.click(await screen.findByRole('button', { name: 'Open photo' }));
  const image = await screen.findByRole('img', { name: 'Reported photo' });
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 300_000);
  try {
    fireEvent.error(image);
    expect(screen.getByText(/protected media could not load/i)).toBeVisible();
    expect(read).toHaveBeenCalledTimes(1);
  } finally {
    clock.mockRestore();
  }
});

it('fences a late authorization result when its report or session is unmounted', async () => {
  let resolve!: (value: { url: string; expiresAt: number }) => void;
  let signal!: AbortSignal;
  const readEvidence = vi
    .fn()
    .mockImplementation((_ref: unknown, _restricted: boolean, abort: AbortSignal) => {
      signal = abort;
      return new Promise((done) => {
        resolve = done;
      });
    });
  const view = render(
    <ProtectedEvidence
      autoPreview
      controller={{ readEvidence } as unknown as EmployeeSessionController}
      references={references}
      restricted={false}
      title="Evidence"
      description="Protected content"
    />,
  );
  await waitFor(() => expect(readEvidence).toHaveBeenCalledTimes(1));
  view.unmount();
  expect(signal.aborted).toBe(true);
  await act(async () => {
    resolve({ url: 'https://synthetic.invalid/late.jpg', expiresAt: Date.now() + 270000 });
  });
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});
