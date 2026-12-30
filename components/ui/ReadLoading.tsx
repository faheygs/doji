import { ActivityIndicator, type ActivityIndicatorProps } from 'react-native';
import { useReadAvailability } from '../../hooks/useReadAvailability';
import { PausedReadFeedback } from './PausedReadFeedback';

/** Read-only progress. Save/upload progress must keep its own command lifetime. */
export function ReadLoading(props: ActivityIndicatorProps) {
  const available = useReadAvailability();
  return available ? <ActivityIndicator {...props} /> : <PausedReadFeedback paused subject="this content" />;
}
