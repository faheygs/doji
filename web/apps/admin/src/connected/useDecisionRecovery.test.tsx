import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createPortalQueryClient, invalidatePortalAreas } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type {
  RecoveryDraft,
  RecoveryIntent,
  RecoveryRequest,
} from '@doji/portal-data/decision-recovery';
import { useDecisionRecovery } from './useDecisionRecovery';
const id = '99770000-0000-4000-8000-000000000001';
const requestId = '99770000-0000-4000-8000-000000000002';
const draft: RecoveryDraft = {
  kind: 'report',
  id,
  requestId,
  name: 'admin_decide_report_v3',
  args: { p_report_id: id, p_idempotency_key: requestId, p_action: 'no_violation' },
};
const prepared = (): RecoveryIntent => ({
  ...draft,
  state: 'prepared',
  receipt: null,
  rejection: null,
  acknowledged: false,
});
const caches: ReturnType<typeof createPortalQueryClient>[] = [];
beforeEach(() =>
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unexpected network');
    }),
  ),
);
afterEach(() => {
  caches.splice(0).forEach((cache) => cache.clear());
  vi.unstubAllGlobals();
});
function fixture(initial: RecoveryIntent | null = null) {
  let saved = initial;
  const calls: RecoveryRequest[] = [];
  let loseExecute = false,
    losePrepare = false,
    failRead = false,
    decisions = 0;
  const controller = () => {
    const cache = createPortalQueryClient();
    caches.push(cache);
    const state = {
      cache,
      session: { realm: 'employee', subject: id, epoch: crypto.randomUUID() },
    };
    const api = {
      getSnapshot: () => state,
      decisionRecovery: vi.fn(async (request: RecoveryRequest) => {
        calls.push(structuredClone(request));
        if (request.action === 'read' && failRead) throw Error('Synthetic unavailable read');
        if (request.action === 'prepare') {
          saved ??= {
            ...request,
            state: 'prepared',
            receipt: null,
            rejection: null,
            acknowledged: false,
          };
          if (losePrepare) {
            losePrepare = false;
            throw Error('Synthetic lost preparation response');
          }
        }
        if (request.action === 'execute') {
          if (saved?.state === 'prepared') {
            decisions++;
            saved = { ...saved, state: 'confirmed', receipt: { report_id: id } };
          }
          if (loseExecute) {
            loseExecute = false;
            throw Error('Synthetic lost decision response');
          }
        }
        if (request.action === 'acknowledge') saved = null;
        return saved;
      }),
    } as unknown as EmployeeSessionController;
    return { api, state, mount: () => renderHook(() => useDecisionRecovery(api, 'report', id)) };
  };
  return {
    controller,
    calls,
    saved: () => saved,
    decisions: () => decisions,
    loseExecute: () => {
      loseExecute = true;
    },
    losePrepare: () => {
      losePrepare = true;
    },
    failRead: (value: boolean) => {
      failRead = value;
    },
  };
}
it('reopening a prepared decision only reads; explicit retry executes the saved key once', async () => {
  const f = fixture(prepared()),
    c = f.controller(),
    view = c.mount();
  await waitFor(() => expect(view.result.current.uncertain).toBe(true));
  expect(f.calls.map((call) => call.action)).toEqual(['read']);
  await act(async () => {
    await view.result.current.submit();
  });
  expect(f.decisions()).toBe(1);
  expect(f.calls.find((call) => call.action === 'execute')).toEqual({
    action: 'execute',
    kind: 'report',
    id,
    requestId,
  });
  view.unmount();
});
it('a lost confirmation survives a full client reload without a second execution', async () => {
  const f = fixture(),
    first = f.controller().mount();
  await waitFor(() => expect(first.result.current.busy).toBe(false));
  f.loseExecute();
  await act(async () => {
    await first.result.current.submit(draft);
  });
  expect(first.result.current.uncertain).toBe(true);
  first.unmount();
  const second = f.controller().mount();
  await waitFor(() => expect(second.result.current.message).toContain('Action recorded'));
  expect(f.decisions()).toBe(1);
  expect(f.calls.filter((call) => call.action === 'execute')).toHaveLength(1);
  await act(async () => {
    await second.result.current.submit();
  });
  expect(f.calls.filter((call) => call.action === 'execute')).toHaveLength(1);
  second.unmount();
});
it('lost preparation retains the immutable key despite a changed form on explicit retry', async () => {
  const f = fixture(),
    view = f.controller().mount();
  await waitFor(() => expect(view.result.current.busy).toBe(false));
  f.losePrepare();
  await act(async () => {
    await view.result.current.submit(draft);
  });
  expect(view.result.current.uncertain).toBe(true);
  await act(async () => {
    await view.result.current.submit({ ...draft, requestId: crypto.randomUUID() });
  });
  expect(
    f.calls
      .filter((call) => call.action === 'prepare')
      .map((call) => 'requestId' in call && call.requestId),
  ).toEqual([requestId, requestId]);
  expect(f.decisions()).toBe(1);
  view.unmount();
});

it('an authorized event refresh resolves a lost confirmation without another execution', async () => {
  const f = fixture(),
    c = f.controller(),
    view = c.mount();
  await waitFor(() => expect(view.result.current.busy).toBe(false));
  f.loseExecute();
  await act(async () => {
    await view.result.current.submit(draft);
  });
  expect(view.result.current.uncertain).toBe(true);
  await act(async () => {
    await invalidatePortalAreas(c.state.cache, c.api.getSnapshot().session!, ['safety']);
  });
  await waitFor(() => expect(view.result.current.uncertain).toBe(false));
  expect(view.result.current.message).toContain('Action recorded');
  expect(f.decisions()).toBe(1);
  expect(f.calls.filter((call) => call.action === 'execute')).toHaveLength(1);
  view.unmount();
});
it('failed reads block new decisions and explicit refresh does not execute anything', async () => {
  const f = fixture();
  f.failRead(true);
  const view = f.controller().mount();
  await waitFor(() => expect(view.result.current.message).toContain('could not be verified'));
  expect(view.result.current.blocked).toBe(true);
  await act(async () => {
    await view.result.current.submit(draft);
  });
  expect(f.decisions()).toBe(0);
  f.failRead(false);
  act(() => {
    view.result.current.refreshed();
  });
  await waitFor(() => expect(view.result.current.blocked).toBe(false));
  expect(f.calls.every((call) => call.action === 'read')).toBe(true);
  view.unmount();
});
it('rejection is acknowledged only after explicit refresh, never resent', async () => {
  const f = fixture({ ...prepared(), state: 'rejected', rejection: '42501' });
  const view = f.controller().mount();
  await waitFor(() => expect(view.result.current.message).toContain('not accepted'));
  expect(view.result.current.blocked).toBe(true);
  act(() => {
    view.result.current.refreshed();
  });
  await waitFor(() => expect(view.result.current.blocked).toBe(false));
  expect(f.calls.map((call) => call.action)).toEqual(['read', 'acknowledge', 'read']);
  expect(f.decisions()).toBe(0);
  view.unmount();
});
it('session replacement and unmount fence actions, while the disabled gate makes no requests', async () => {
  const f = fixture(),
    c = f.controller(),
    view = c.mount();
  await waitFor(() => expect(view.result.current.busy).toBe(false));
  c.state.session = { ...c.state.session, epoch: crypto.randomUUID() };
  await act(async () => {
    await view.result.current.submit(draft);
  });
  expect(f.decisions()).toBe(0);
  view.unmount();
  const disabled = f.controller();
  Reflect.deleteProperty(disabled.api, 'decisionRecovery');
  const off = disabled.mount();
  expect(off.result.current.enabled).toBe(false);
  await act(async () => {
    await off.result.current.submit(draft);
  });
  expect(f.calls).toHaveLength(1);
  off.unmount();
});

it('allows an explicit save after the action menu refresh has settled', async () => {
  const f = fixture(),
    c = f.controller(),
    view = c.mount();
  await waitFor(() => expect(view.result.current.busy).toBe(false));
  await act(async () => {
    view.result.current.refreshed();
  });
  await waitFor(() => expect(c.state.cache.isFetching()).toBe(0));
  await act(async () => {
    await view.result.current.submit(draft);
  });
  expect(f.decisions()).toBe(1);
  view.unmount();
});

it('does not silently drop a save whose handler outlives a finished background read', async () => {
  const f = fixture(),
    c = f.controller(),
    view = c.mount();
  await waitFor(() => expect(view.result.current.busy).toBe(false));
  let finish!: (value: null) => void;
  vi.mocked(c.api.decisionRecovery!).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  let refresh!: Promise<void>;
  act(() => {
    refresh = invalidatePortalAreas(c.state.cache, c.api.getSnapshot().session!, ['safety']);
  });
  view.rerender();
  const saveAfterRecordCheck = view.result.current.submit;
  await act(async () => {
    finish(null);
    await refresh;
  });
  await act(async () => {
    await saveAfterRecordCheck(draft);
  });
  expect(f.decisions()).toBe(1);
  view.unmount();
});
