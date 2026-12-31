import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { captureProfileAccount, useAuthStore } from '../../stores/useAuthStore';
import { InlineFeedback } from '../ui/InlineFeedback';
import { Button } from '../ui/Button';
import { Spacing } from '../../constants/theme';
import { actionFailureMessage } from '../../lib/actionFeedback';

/** The retry reuses the retained patch/key, including any already-uploaded avatar. */
export function ProfileSaveRecovery({ onSaved, error, testID }: {
  onSaved?: () => void;
  error?: string;
  testID?: string;
}) {
  const state = useAuthStore((s) => s.profileSaveState);
  const retry = useAuthStore((s) => s.retryProfileUpdate);
  const userId = useAuthStore((s) => s.session?.user?.id);
  const [failure, setFailure] = useState('');
  const [retrying, setRetrying] = useState(false);
  const lock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { setFailure(''); }, [userId]);
  useEffect(() => { if (state === 'saving') setFailure(''); }, [state]);
  const retrySave = async () => {
    if (lock.current) return;
    lock.current = true;
    setRetrying(true);
    const account = captureProfileAccount();
    setFailure('');
    try {
      await retry();
      if (mounted.current && account.isCurrent()) onSaved?.();
    } catch (cause) {
      if (mounted.current && account.isCurrent()) setFailure(actionFailureMessage('Profile update', cause));
    } finally {
      lock.current = false;
      if (mounted.current) setRetrying(false);
    }
  };
  // Routine settings persist silently; explicit Save controls own their progress UI.
  if (!retrying && (state === 'saving' || (state !== 'uncertain' && !failure && !error))) return null;
  return (
    <View style={{ gap: Spacing.sm }}>
      {!retrying ? <InlineFeedback
        tone="error"
        testID={testID}
        message={state === 'uncertain'
          ? 'Profile save not confirmed. Check your connection and retry.'
          : failure || error || ''}
      /> : null}
      {state === 'uncertain' || retrying ? (
        <Button onPress={() => { void retrySave(); }} loading={retrying} loadingLabel="Retrying save…">
          Retry previous save
        </Button>
      ) : null}
    </View>
  );
}
