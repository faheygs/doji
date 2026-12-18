import React from 'react';
import { act, cleanup, render } from '@testing-library/react-native';
import { AppState, Platform } from 'react-native';
import { MobileWorkflowReporting } from '../../components/MobileWorkflowReporting';
import { createMobileWorkflowReporter } from '../../lib/mobileWorkflowReporter';
import { createSubmissionReportSender } from '../../lib/submissionReportSender';
const mockSave = jest.fn().mockResolvedValue(true),
  mockClose = jest.fn();
jest.mock('../../lib/submissionReportStorage', () => ({
  stagingSubmissionReportingEnabled: () =>
    process.env.EXPO_PUBLIC_WORKFLOW_REPORTING_ENVIRONMENT === 'staging' &&
    process.env.EXPO_PUBLIC_SUPABASE_URL === 'https://ohrcupagdoilkwhecict.supabase.co',
  submissionReportStorage: {
    open: () => ({ ready: Promise.resolve(), save: mockSave, close: mockClose }),
  },
}));
const mockChanged = jest.fn(),
  mockSenderDispose = jest.fn(),
  mockUnsubscribe = jest.fn();
let mockNetwork = true;
jest.mock('../../lib/submissionReportSender', () => ({
  createSubmissionReportSender: jest.fn(() => ({
    changed: mockChanged,
    dispose: mockSenderDispose,
  })),
}));
let mockUser: string | null = 'synthetic-member';
const mockForeground = jest.fn().mockResolvedValue(undefined),
  mockDispose = jest.fn();
jest.mock('../../lib/mobileWorkflowReporter', () => ({
  createMobileWorkflowReporter: jest.fn(() => ({
    foreground: mockForeground,
    dispose: mockDispose,
  })),
}));
jest.mock('../../lib/mobileDiagnosticContext', () => ({
  mobileDiagnosticSnapshot: () => ({
    session_id: 'synthetic-session',
    network_connected: mockNetwork,
  }),
  takeWorkflowOutcomeCounts: () => [],
  submissionReportQueue: {},
  subscribeWorkflowReports: () => mockUnsubscribe,
}));
jest.mock('../../stores/useAuthStore', () => ({
  useAuthStore: Object.assign(
    (selector: (state: unknown) => unknown) =>
      selector({
        session: mockUser ? { user: { id: mockUser }, access_token: 'synthetic-token' } : null,
      }),
    {
      getState: () => ({
        session: mockUser ? { user: { id: mockUser }, access_token: 'synthetic-token' } : null,
      }),
    },
  ),
}));
const original = Platform.OS;
const originalState = Object.getOwnPropertyDescriptor(AppState, 'currentState')!;
const remove = jest.fn();
let listener: (state: string) => void;
beforeEach(() => {
  jest.clearAllMocks();
  mockUser = 'synthetic-member';
  mockNetwork = true;
  process.env.EXPO_PUBLIC_WORKFLOW_REPORTING_ENABLED = 'true';
  Object.defineProperty(Platform, 'OS', { configurable: true, value: 'ios' });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, callback) => {
    listener = callback as (state: string) => void;
    return { remove };
  });
});
afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
  delete process.env.EXPO_PUBLIC_WORKFLOW_REPORTING_ENABLED;
  delete process.env.EXPO_PUBLIC_WORKFLOW_REPORTING_ENVIRONMENT;
  delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  Object.defineProperty(Platform, 'OS', { configurable: true, value: original });
  Object.defineProperty(AppState, 'currentState', originalState);
});
test.each(['disabled', 'web', 'signed-out'])('%s has no listener or transport', (value) => {
  if (value === 'disabled') delete process.env.EXPO_PUBLIC_WORKFLOW_REPORTING_ENABLED;
  if (value === 'web') Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
  if (value === 'signed-out') mockUser = null;
  render(<MobileWorkflowReporting />);
  expect(AppState.addEventListener).not.toHaveBeenCalled();
  expect(createMobileWorkflowReporter).not.toHaveBeenCalled();
});
test.each(['ios', 'android'])(
  '%s foreground only, fresh token lookup, account fence and cleanup',
  async (platform) => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: platform });
    const view = render(<MobileWorkflowReporting />);
    expect(mockForeground).not.toHaveBeenCalled();
    await act(async () => listener('background'));
    expect(mockForeground).not.toHaveBeenCalled();
    await act(async () => listener('active'));
    expect(mockForeground).toHaveBeenCalledTimes(1);
    const deps = jest.mocked(createMobileWorkflowReporter).mock.calls[0]![0];
    expect(deps.current()).toEqual({
      session: 'synthetic-session',
      token: 'synthetic-token',
      platform,
    });
    expect(deps.id()).toMatch(/^wf:/);
    expect(deps.take()).toEqual([]);
    mockUser = 'other-account';
    expect(deps.current()).toBeNull();
    view.unmount();
    expect(remove).toHaveBeenCalledTimes(1);
    expect(mockDispose).toHaveBeenCalledTimes(1);
  },
);

test('Staging uses acknowledged reporting, respects foreground/network and cleans up on account change', async () => {
  process.env.EXPO_PUBLIC_WORKFLOW_REPORTING_ENVIRONMENT = 'staging';
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://ohrcupagdoilkwhecict.supabase.co';
  Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'active' });
  const view = render(<MobileWorkflowReporting />);
  await act(async () => {});
  expect(createMobileWorkflowReporter).not.toHaveBeenCalled();
  expect(createSubmissionReportSender).toHaveBeenCalledTimes(1);
  expect(mockChanged).toHaveBeenCalledTimes(1);
  const deps = jest.mocked(createSubmissionReportSender).mock.calls[0]![0];
  expect(deps.available()).toBe(true);
  mockNetwork = false;
  expect(deps.available()).toBe(false);
  mockNetwork = true;
  Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'background' });
  expect(deps.available()).toBe(false);
  expect(deps.current()?.token).toBe('synthetic-token');
  mockUser = 'different-member';
  expect(deps.current()).toBeNull();
  view.rerender(<MobileWorkflowReporting />);
  expect(mockSenderDispose).toHaveBeenCalledTimes(1);
  expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
});
