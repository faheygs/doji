import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { Spacing } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { InlineFeedback } from '../ui/InlineFeedback';
import { SettingsRow } from './SettingsGroup';

export function SupportLinkAction() {
  const { colors } = useTheme();
  const lock = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const open = async () => {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError('');
    try {
      await Linking.openURL('https://dojipro.com/support/');
    } catch {
      setError('Could not open Help & support. Try again, or open dojipro.com/support in your browser.');
    } finally {
      lock.current = false;
      setPending(false);
    }
  };
  return (
    <View>
      <SettingsRow label="Help & support" busy={pending}
        subtitle={pending ? 'Opening support…' : 'Support, safety, and account help'}
        right={pending ? <ActivityIndicator color={colors.accent} /> : undefined}
        onPress={() => void open()} />
      {error ? <View style={{ padding: Spacing.md }}><InlineFeedback message={error} /></View> : null}
    </View>
  );
}
