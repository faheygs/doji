import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useAuthStore } from '../../stores/useAuthStore';
import { Spacing } from '../../constants/theme';
import { Button } from '../ui/Button';
import { InlineFeedback } from '../ui/InlineFeedback';

export function SignOutAction({ label = 'Sign out' }: { label?: string }) {
  const signOut = useAuthStore((state) => state.signOut);
  const lock = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError('');
    try {
      await signOut();
    } catch {
      setError('Sign out did not finish. Check your connection and try signing out again.');
    } finally {
      lock.current = false;
      setPending(false);
    }
  };
  return (
    <View style={{ gap: Spacing.sm }}>
      <Button
        accessibilityLabel={label}
        variant="secondary"
        fullWidth
        onPress={() => void submit()}
        loading={pending}
        loadingLabel="Signing out…"
      >
        {label}
      </Button>
      {error ? <InlineFeedback message={error} /> : null}
    </View>
  );
}
