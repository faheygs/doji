import type { UserEvent } from '../types/database';
import { canSubmitChallenge } from '../lib/participationGate';
import { useServerCountdown } from './useServerCountdown';

/** Re-evaluate the submit control when the displayed server deadline expires. */
export function useParticipationAvailability(event: UserEvent | null | undefined) {
  useServerCountdown(event?.expires_at, { enabled: event?.status === 'pending' });
  return canSubmitChallenge(event);
}
