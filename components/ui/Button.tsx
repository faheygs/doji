import React, { useMemo, type ReactNode } from 'react';
import {
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  View,
  ViewStyle,
  StyleProp,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Radius, Spacing } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

type ButtonLabel =
  | { children: string | number | readonly (string | number)[]; accessibilityLabel?: string }
  | { children: ReactNode; accessibilityLabel: string };

type Props = ButtonLabel & {
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  loadingLabel?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  fullWidth?: boolean;
  /** Shown to the left of the label (hidden while loading). */
  leftIcon?: ReactNode;
};

export function Button({
  onPress,
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  loadingLabel,
  disabled = false,
  style,
  fullWidth = false,
  leftIcon,
  accessibilityLabel,
}: Props) {
  const { colors } = useTheme();
  // Android can retain a removed content description; explicitly restore the action name.
  // Non-text children require their own label instead of guessing component contents.
  const actionLabel = accessibilityLabel ?? React.Children.toArray(children).join('');
  const spokenLabel = loading ? accessibilityLabel ?? loadingLabel ?? actionLabel : actionLabel;

  const handlePress = () => {
    if (disabled || loading) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  const spinnerColor =
    variant === 'primary' ? colors.onPrimary : variant === 'danger' ? colors.error : colors.text;

  const labelColor =
    variant === 'primary'
      ? colors.onPrimary
      : variant === 'danger'
        ? colors.error
        : variant === 'ghost'
          ? colors.link
          : colors.text;

  const variantStyle = useMemo(() => {
    switch (variant) {
      case 'primary':
        return { backgroundColor: colors.primary };
      case 'secondary':
        return {
          backgroundColor: 'transparent',
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: colors.border,
        };
      case 'ghost':
        return { backgroundColor: 'transparent' };
      case 'danger':
        return {
          backgroundColor: 'transparent',
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: colors.error,
        };
      default:
        return {};
    }
  }, [variant, colors]);

  return (
    <TouchableOpacity
      onPress={handlePress}
      activeOpacity={0.85}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={spokenLabel}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={[
        styles.base,
        variantStyle,
        styles[size],
        fullWidth && styles.fullWidth,
        disabled && !loading && styles.disabled,
        style,
      ]}
    >
      {loading ? <ActivityIndicator accessible={false} size="small" color={spinnerColor} /> : (
        <View style={styles.labelRow}>
          {leftIcon ? <View style={styles.leadingIcon}>{leftIcon}</View> : null}
          <Text variant={size === 'sm' ? 'label' : 'headingMedium'} color={labelColor} style={styles.label}>
            {children}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  leadingIcon: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  sm: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    minHeight: 48,
  },
  md: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    minHeight: 48,
  },
  lg: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    minHeight: 52,
  },
  fullWidth: {
    width: '100%',
  },
  disabled: {
    opacity: 0.35,
  },
  label: {
    textAlign: 'center',
    flexShrink: 1,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
});
