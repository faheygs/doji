import { Spacing } from '../../constants/theme';
import { InlineFeedback } from './InlineFeedback';

/** A paused TanStack read is neither an active request nor a successful empty result. */
export function PausedReadFeedback({ paused, subject }: { paused?: boolean; subject: string }) {
  if (!paused) return null;
  return <InlineFeedback tone="info" title="Waiting for a connection"
    message={`We'll load ${subject} when you're back online.`}
    style={{ margin: Spacing.md }} />;
}
