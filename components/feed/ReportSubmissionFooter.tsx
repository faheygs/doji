import { View } from 'react-native';
import { Spacing } from '../../constants/theme';
import { Button } from '../ui/Button';
import { InlineFeedback } from '../ui/InlineFeedback';

type Props = {
  pending: boolean;
  uncertain?: boolean;
  error: string;
  step: string;
  notesValid: boolean;
  onRetry: () => void;
  onSubmit: () => void;
  onDone: () => void;
};

export function ReportSubmissionFooter({
  pending,
  uncertain,
  error,
  step,
  notesValid,
  onRetry,
  onSubmit,
  onDone,
}: Props) {
  return (
    <View style={{ gap: Spacing.sm }}>
      {pending ? <InlineFeedback tone="info" message="Sending your report…" /> : null}
      {error && step !== 'success' ? <InlineFeedback message={error} /> : null}
      {uncertain ? (
        <>
          <InlineFeedback
            tone="info"
            message="Retry sends your original report, without changing its category or statement."
          />
          <Button fullWidth loading={pending} loadingLabel="Sending report…" onPress={onRetry}>
            Retry original report
          </Button>
        </>
      ) : step === 'notes' ? (
        <Button
          variant="danger"
          fullWidth
          loading={pending}
          loadingLabel="Sending report…"
          disabled={!notesValid || pending}
          onPress={onSubmit}
        >
          Submit report
        </Button>
      ) : step === 'success' ? (
        <Button fullWidth onPress={onDone}>
          Done
        </Button>
      ) : null}
    </View>
  );
}
