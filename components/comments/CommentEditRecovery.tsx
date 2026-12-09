import { useRef, useState } from 'react';
import { View } from 'react-native';
import { Spacing } from '../../constants/theme';
import { actionFailureMessage } from '../../lib/actionFeedback';
import type { useEditComment } from '../../hooks/useCommentMutations';
import { Button } from '../ui/Button';
import { InlineFeedback } from '../ui/InlineFeedback';
import { Text } from '../ui/Text';

export function CommentEditRecovery({
  mutation,
  onSaved,
}: {
  mutation: ReturnType<typeof useEditComment>;
  onSaved: () => void;
}) {
  const lock = useRef(false);
  const [retrying, setRetrying] = useState(false);
  const original = mutation.pendingInput;
  if (!original || (!mutation.uncertain && !retrying)) return null;
  return (
    <View style={{ gap: Spacing.xs }}>
      {mutation.uncertain ? (
        <InlineFeedback message={actionFailureMessage('Comment update', mutation.error)} />
      ) : null}
      <Text variant="bodySmall">{original.body}</Text>
      <Button
        size="sm"
        variant="secondary"
        loading={mutation.isPending || retrying}
        loadingLabel="Saving original edit…"
        onPress={() => {
          if (lock.current) return;
          lock.current = true;
          setRetrying(true);
          mutation.mutate(original, { onSuccess: onSaved, onSettled: () => {
            lock.current = false;
            setRetrying(false);
          } });
        }}
      >
        Retry original edit
      </Button>
    </View>
  );
}
