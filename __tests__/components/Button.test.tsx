import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { Button } from '../../components/ui/Button';
import { darkColors, lightColors } from '../../constants/theme';

let mockColors = lightColors;
jest.mock('../../contexts/ThemeContext', () => ({ useTheme: () => ({ colors: mockColors }) }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light' },
}));
beforeEach(() => {
  jest.clearAllMocks();
  mockColors = lightColors;
});

test('pending action shows only a spinner while retaining its accessible label', () => {
  const view = render(<Button loading disabled loadingLabel="Posting…" onPress={jest.fn()}>Share</Button>);
  expect(view.queryByText('Posting…')).toBeNull();
  expect(view.queryByText('Share')).toBeNull();
  expect(view.UNSAFE_getByType(ActivityIndicator)).toBeTruthy();
  expect(view.getByRole('button', { name: 'Posting…' }).props.accessibilityState).toEqual({ disabled: true, busy: true });
  expect(view.getByRole('button')).not.toHaveStyle({ opacity: 0.35 });
});

test('an enabled press invokes the actual callback once with light feedback', () => {
  const onPress = jest.fn();
  const view = render(<Button onPress={onPress}>Continue</Button>);
  fireEvent.press(view.getByRole('button', { name: 'Continue' }));
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
});

test.each([false, true])('completion restores an explicit action label, disabled=%s', (disabled) => {
  const onPress = jest.fn();
  const view = render(<Button loading loadingLabel="Submitting idea…" onPress={onPress}>Submit to pool</Button>);
  expect(view.getByRole('button').props.accessibilityLabel).toBe('Submitting idea…');
  view.rerender(<Button disabled={disabled} loadingLabel="Submitting idea…" onPress={onPress}>Submit to pool</Button>);
  const button = view.getByRole('button', { name: 'Submit to pool' });
  expect(button.props.accessibilityLabel).toBe('Submit to pool');
  expect(button.props.accessibilityState).toEqual({ busy: false, disabled });
  expect(view.queryByRole('button', { name: 'Submitting idea…' })).toBeNull();
  expect(view.UNSAFE_queryByType(ActivityIndicator)).toBeNull();
});

test('failure and repeated retry transitions use the current action name', () => {
  const onPress = jest.fn();
  const view = render(<Button loading loadingLabel="Posting…" onPress={onPress}>Share</Button>);
  for (let attempt = 0; attempt < 2; attempt++) {
    view.rerender(<Button loadingLabel="Posting…" onPress={onPress}>Retry original post</Button>);
    const retry = view.getByRole('button', { name: 'Retry original post' });
    expect(retry.props.accessibilityLabel).toBe('Retry original post');
    expect(retry.props.accessibilityState).toEqual({ busy: false, disabled: false });
    fireEvent.press(retry);
    view.rerender(<Button loading loadingLabel="Posting…" onPress={onPress}>Retry original post</Button>);
    expect(view.getByRole('button', { name: 'Posting…' }).props.accessibilityState.busy).toBe(true);
  }
  expect(onPress).toHaveBeenCalledTimes(2);
});

test('interpolated text and updated numbers restore the full visible label', () => {
  const view = render(<Button loading loadingLabel="Completing purchase…" onPress={jest.fn()}>Buy for {25} Sparks</Button>);
  view.rerender(<Button onPress={jest.fn()}>Buy for {30} Sparks</Button>);
  expect(view.getByRole('button', { name: 'Buy for 30 Sparks' }).props.accessibilityLabel).toBe('Buy for 30 Sparks');
});

test('explicit labels for rich content take precedence throughout loading', () => {
  const view = render(<Button accessibilityLabel="Save profile" onPress={jest.fn()}><Text>Save</Text></Button>);
  for (const loading of [true, false, true, false]) {
    view.rerender(<Button accessibilityLabel="Save profile" loadingLabel="Saving…" loading={loading} onPress={jest.fn()}><Text>Save</Text></Button>);
    expect(view.getByRole('button', { name: 'Save profile' }).props.accessibilityLabel).toBe('Save profile');
  }
});

test.each([{ disabled: true }, { loading: true }, { disabled: true, loading: true }])(
  'pending/disabled actions are inert: %j',
  (props) => {
    const onPress = jest.fn();
    const view = render(
      <Button {...props} accessibilityLabel="Save" onPress={onPress}>
        Save
      </Button>,
    );
    const button = view.getByRole('button', { name: 'Save' });
    expect(button).toBeDisabled();
    expect(button.props.accessibilityState.busy).toBe(props.loading === true);
    fireEvent.press(button);
    // Also exercise the handler's defensive guard, not just RN's disabled prop.
    view.UNSAFE_getByType(TouchableOpacity).props.onPress();
    expect(onPress).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
  },
);

describe.each([
  ['light', lightColors],
  ['dark', darkColors],
] as const)('%s theme', (_name, colors) => {
  test.each(['primary', 'secondary', 'ghost', 'danger'] as const)(
    '%s uses the shared palette for label and loading indicator',
    (variant) => {
      mockColors = colors;
      const view = render(
        <Button variant={variant} onPress={jest.fn()} leftIcon={<Text>Icon</Text>}>
          Action
        </Button>,
      );
      const labelColor =
        variant === 'primary'
          ? colors.onPrimary
          : variant === 'danger'
            ? colors.error
            : variant === 'ghost'
              ? colors.link
              : colors.text;
      expect(view.getByText('Action')).toHaveStyle({ color: labelColor });
      expect(view.getByRole('button')).toHaveStyle({
        backgroundColor: variant === 'primary' ? colors.primary : 'transparent',
      });
      if (variant === 'danger' || variant === 'secondary')
        expect(view.getByRole('button')).toHaveStyle({
          borderColor: variant === 'danger' ? colors.error : colors.border,
        });
      expect(view.getByText('Icon')).toBeTruthy();
      view.rerender(
        <Button variant={variant} onPress={jest.fn()} loading leftIcon={<Text>Icon</Text>}>
          Action
        </Button>,
      );
      expect(view.queryByText('Action')).toBeNull();
      expect(view.getByRole('button', { name: 'Action' })).toBeTruthy();
      expect(view.queryByText('Icon')).toBeNull();
      expect(view.UNSAFE_getByType(ActivityIndicator).props.color).toBe(
        variant === 'primary'
          ? colors.onPrimary
          : variant === 'danger'
            ? colors.error
            : colors.text,
      );
    },
  );
});

test.each([
  ['sm', 48],
  ['md', 48],
  ['lg', 52],
] as const)('%s respects minimum control size and explicit layout overrides', (size, minHeight) => {
  const view = render(
    <Button size={size} fullWidth style={{ marginTop: 7 }} onPress={jest.fn()}>
      Action
    </Button>,
  );
  expect(view.getByRole('button')).toHaveStyle({ minHeight, width: '100%', marginTop: 7 });
});
