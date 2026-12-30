import { useSyncExternalStore } from 'react';
import { focusManager, onlineManager } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Spacing } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { Text } from './Text';

const subscribe = (notify: () => void) => {
  const online = onlineManager.subscribe(notify);
  const focus = focusManager.subscribe(notify);
  return () => { online(); focus(); };
};
// Background suspension also pauses reads, but is not evidence of being offline.
const offline = () => focusManager.isFocused() && !onlineManager.isOnline();

/** One persistent notice across member routes, including pages showing warm cache. */
export function ReadConnectionNotice() {
  const disconnected = useSyncExternalStore(subscribe, offline, offline);
  const { colors } = useTheme();
  if (!disconnected) return null;
  return <SafeAreaView accessible accessibilityLiveRegion="polite" edges={['bottom']} style={{ backgroundColor: colors.surface }}>
    <Text variant="bodySmall"
      style={{ paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm }}>
      You're offline. Reconnect to update.
    </Text>
  </SafeAreaView>;
}
