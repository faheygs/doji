import { validWorkflowBatch, type WorkflowBatch } from './mobileWorkflowTelemetry.ts';

export const submissionPhases = ['upload', 'submit', 'receipt', 'feed'] as const;
export const accountPhases = ['sign_in', 'sign_up', 'session_restore', 'session_refresh', 'profile_save'] as const;
export type SubmissionObservation = {
  journey: string;
  sequence: number;
  phase: (typeof submissionPhases)[number] | (typeof accountPhases)[number];
  outcome: 'failed' | 'confirmed' | 'rendered' | 'unconfirmed' | 'rejected' | 'signed_out' | 'confirmation_needed';
  observedAt: number;
  elapsedMs: number;
  offline: boolean;
};
export type SubmissionReportBatch = WorkflowBatch & {
  version: 2;
  observations: SubmissionObservation[];
  limited: boolean;
};
const submissionExactKeys = (value: object, keys: string) => Object.keys(value).sort().join(',') === keys;
export function validSubmissionObservation(
  value: unknown,
  now: number,
): value is SubmissionObservation {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as SubmissionObservation;
  return (
    submissionExactKeys(v, 'elapsedMs,journey,observedAt,offline,outcome,phase,sequence') &&
    typeof v.journey === 'string' &&
    /^diag:[a-z0-9:-]{10,170}$/.test(v.journey) &&
    Number.isSafeInteger(v.sequence) &&
    v.sequence > 0 &&
    v.sequence <= 1000000000 &&
    (submissionPhases.some(phase => phase === v.phase) || accountPhases.some(phase => phase === v.phase)) &&
    (accountPhases.some(phase => phase === v.phase)
      ? ['failed', 'confirmed', 'unconfirmed', 'rejected', ...(v.phase === 'session_restore' ? ['signed_out'] : []), ...(v.phase === 'sign_up' ? ['confirmation_needed'] : [])].includes(v.outcome)
      : ['failed', 'confirmed', 'rendered'].includes(v.outcome)) &&
    (v.phase === 'feed' ? v.outcome !== 'confirmed' : v.outcome !== 'rendered') &&
    Number.isSafeInteger(v.observedAt) &&
    v.observedAt >= now - 86400000 &&
    v.observedAt <= now + 30000 &&
    Number.isSafeInteger(v.elapsedMs) &&
    v.elapsedMs >= 0 &&
    v.elapsedMs <= 86400000 &&
    typeof v.offline === 'boolean'
  );
}
/** Versioned, bounded diagnostic evidence only; no account, content, path or raw error fields. */
export function validSubmissionReport(value: unknown, now: number): value is SubmissionReportBatch {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as SubmissionReportBatch;
  if (
    !submissionExactKeys(v, 'id,issuedAt,limited,observations,platform,rows,version') ||
    v.version !== 2 ||
    typeof v.limited !== 'boolean' ||
    !Number.isSafeInteger(v.issuedAt) ||
    v.issuedAt < now - 86400000 ||
    v.issuedAt > now + 30000 ||
    !Array.isArray(v.rows) ||
    !Array.isArray(v.observations) ||
    v.observations.length > 24 ||
    (!v.rows.length && !v.observations.length)
  )
    return false;
  // Reuse the v1 category/count validator without relaxing its public wire contract.
  if (
    !validWorkflowBatch(
      {
        id: v.id,
        issuedAt: now,
        platform: v.platform,
        rows: v.rows.length
          ? v.rows
          : [{ phase: 'submit', outcome: 'started', count: 1, capped: false }],
      },
      now,
    )
  )
    return false;
  const seen = new Set<number>();
  return v.observations.every((event) => {
    if (!validSubmissionObservation(event, now) || seen.has(event.sequence)) return false;
    seen.add(event.sequence);
    return event.observedAt <= v.issuedAt + 30000;
  });
}
