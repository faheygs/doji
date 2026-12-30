import React from 'react';
import { act, render } from '@testing-library/react-native';
import { ActivityIndicator, Text } from 'react-native';
import { focusManager, onlineManager } from '@tanstack/react-query';
import { ReadConnectionNotice } from '../../components/ui/ReadConnectionNotice';
import { ReadLoading } from '../../components/ui/ReadLoading';
import { ReadFailureFeedback } from '../../components/ui/ReadFailureFeedback';
import { SkeletonSwap } from '../../components/ui/SkeletonSwap';
import { Button } from '../../components/ui/Button';

jest.mock('../../contexts/ThemeContext', () => ({ useTheme: () => ({ colors: require('../../constants/theme').darkColors }) }));
beforeEach(() => { onlineManager.setOnline(true); focusManager.setFocused(true); });
afterEach(() => { onlineManager.setOnline(true); focusManager.setFocused(true); });

test('offline notice survives route content changes, disappears on recovery and does not mistake background for offline', () => {
  const ui = render(<ReadConnectionNotice />);
  expect(ui.queryByText(/You're offline/)).toBeNull();
  act(() => onlineManager.setOnline(false));
  expect(ui.getByText("You're offline. Reconnect to update.")).toBeTruthy();
  act(() => focusManager.setFocused(false));
  expect(ui.queryByText(/You're offline/)).toBeNull();
  act(() => { onlineManager.setOnline(true); focusManager.setFocused(true); });
  expect(ui.queryByText(/You're offline/)).toBeNull();
});

test('cold read progress becomes static connection feedback; warm content stays mounted', () => {
  const ui = render(<SkeletonSwap loading skeleton={<ActivityIndicator />}><Text>Saved rows</Text></SkeletonSwap>);
  expect(ui.UNSAFE_queryAllByType(ActivityIndicator)).toHaveLength(1);
  act(() => onlineManager.setOnline(false));
  expect(ui.UNSAFE_queryAllByType(ActivityIndicator)).toHaveLength(0);
  expect(ui.getByText('Waiting for a connection')).toBeTruthy();
  expect(ui.queryByText('Saved rows')).toBeNull();
  ui.rerender(<SkeletonSwap loading={false} skeleton={<ActivityIndicator />}><Text>Saved rows</Text></SkeletonSwap>);
  expect(ui.getByText('Saved rows')).toBeTruthy();
});

test('read indicator stops offline and retries show no busy spinner while paused', () => {
  const ui = render(<><ReadLoading /><ReadFailureFeedback message="Could not refresh rankings. Showing saved rankings." retrying onRetry={jest.fn()} /></>);
  expect(ui.UNSAFE_getByType(Button).props.loading).toBe(true);
  act(() => onlineManager.setOnline(false));
  expect(ui.UNSAFE_queryAllByType(ActivityIndicator)).toHaveLength(0);
  expect(ui.UNSAFE_getByType(Button).props.loading).toBe(false);
  expect(ui.UNSAFE_getByType(Button).props.disabled).toBe(true);
  expect(ui.getByText('Could not refresh rankings. Showing saved rankings.')).toBeTruthy();
  act(() => onlineManager.setOnline(true));
  expect(ui.UNSAFE_getByType(Button).props.disabled).toBe(false);
});
