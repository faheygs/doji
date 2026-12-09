import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { ActivityIndicator, Linking, Platform } from 'react-native';
import { SupportLinkAction } from '../../components/settings/SupportLinkAction';
import { SettingsRow } from '../../components/settings/SettingsGroup';

jest.mock('../../contexts/ThemeContext', () => ({
  useTheme: () => ({ colors: require('../../constants/theme').darkColors }),
}));

beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.restoreAllMocks());

test.each(['ios', 'android'] as const)('%s support action shows progress, prevents duplicate opens and recovers visibly', async os => {
  jest.replaceProperty(Platform, 'OS', os);
  let rejectOpen!: (error: Error) => void;
  const open = jest.spyOn(Linking, 'openURL').mockImplementationOnce(() => new Promise((_resolve, reject) => {
    rejectOpen = reject;
  })).mockResolvedValue(undefined);
  const ui = render(<SupportLinkAction />);
  const press = ui.UNSAFE_getByType(SettingsRow).props.onPress;
  act(() => { press(); press(); });
  expect(open).toHaveBeenCalledTimes(1);
  expect(ui.getByText('Opening support…')).toBeTruthy();
  expect(ui.UNSAFE_getByType(ActivityIndicator)).toBeTruthy();
  expect(ui.getByRole('button').props.accessibilityState).toEqual({ disabled: true, busy: true });
  await act(async () => rejectOpen(Error('private native failure')));
  expect(ui.getByRole('alert')).toBeTruthy();
  expect(ui.getByText(/Could not open Help & support/)).toBeTruthy();
  expect(ui.queryByText('private native failure')).toBeNull();
  expect(ui.queryByText('Opening support…')).toBeNull();
  expect(ui.getByRole('button').props.accessibilityState).toEqual({ disabled: false, busy: false });
  await act(async () => fireEvent.press(ui.getByText('Help & support')));
  expect(open).toHaveBeenCalledTimes(2);
  expect(open).toHaveBeenLastCalledWith('https://dojipro.com/support/');
  expect(ui.queryByRole('alert')).toBeNull();
});
