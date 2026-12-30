import { StyleSheet, View } from 'react-native';
import { Spacing } from '../../constants/theme';
import { InlineFeedback } from './InlineFeedback';
import { Button } from './Button';
import { useReadAvailability } from '../../hooks/useReadAvailability';

/** Shared, persistent read-recovery feedback; never renders a raw API message. */
export function ReadFailureFeedback({ message, retrying, onRetry }: {
  message: string;
  retrying: boolean;
  onRetry: () => void;
}) {
  const available = useReadAvailability();
  return <View style={styles.container}>
    <InlineFeedback message={message} />
    <Button variant="secondary" size="sm" loading={retrying && available} disabled={!available} onPress={onRetry}
      accessibilityLabel="Try loading again">Try again</Button>
  </View>;
}

const styles = StyleSheet.create({ container: { margin: Spacing.md, gap: Spacing.sm } });
