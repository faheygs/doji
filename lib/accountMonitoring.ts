import type { accountPhases, SubmissionObservation } from '../contracts/submissionReporting';
import { newCommandId } from './idempotency';
import { mobileDiagnosticSnapshot, recordAccountObservation } from './mobileDiagnosticContext';
import { stagingSubmissionReportingEnabled } from './submissionReportStorage';

type Phase = (typeof accountPhases)[number];
type Outcome = Exclude<SubmissionObservation['outcome'], 'rendered'>;
type Observer = { finish(outcome: Outcome): void };
const idle: Observer = { finish() {} };

/** Diagnostic identity only; never the command key, member ID, email or auth token. */
export function accountOperation(phase: Phase) {
  let journey: string | undefined;
  let owner: unknown;
  let generation = 0;
  return {
    begin(): Observer {
      try {
      if (!stagingSubmissionReportingEnabled()) return idle;
      const context = mobileDiagnosticSnapshot();
      if (owner !== context.session_id) { journey = undefined; owner = context.session_id; }
      journey ??= newCommandId('diag');
      const id = journey, started = Date.now(), startedGeneration = generation;
      let settled = false;
      return {
        finish(outcome) {
          if (settled || startedGeneration !== generation) return;
          // An uncertain response may later resolve through the original observation or explicit retry.
          settled = outcome !== 'unconfirmed';
          try {
            if (context.authenticated === true && mobileDiagnosticSnapshot().session_id !== context.session_id) return;
            recordAccountObservation(id, phase, outcome, Date.now() - started);
          } catch { /* Monitoring cannot change an auth or profile result. */ }
          if (['confirmed', 'rejected', 'signed_out', 'confirmation_needed'].includes(outcome)) journey = undefined;
        },
      };
      } catch { return idle; }
    },
    reset() { generation += 1; journey = undefined; },
  };
}

/** Expected policy/credential rejections are distinct from transport/service failures. */
export function accountFailure(error: unknown, profile = false): Outcome {
  const value = error && typeof error === 'object' ? error as { code?: string; status?: number } : {};
  if (['P0001', '23505', '23514', '22023', '42501', 'invalid_credentials', 'email_not_confirmed',
    'user_already_exists', 'signup_disabled', 'refresh_token_not_found', 'refresh_token_already_used',
    'weak_password', 'validation_failed', 'user_banned'].includes(value.code ?? '')) return 'rejected';
  if (profile) return 'unconfirmed';
  return 'failed';
}
