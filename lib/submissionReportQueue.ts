import type { WorkflowCount } from '../contracts/mobileWorkflowTelemetry';
import {
  validSubmissionReport,
  type SubmissionReportBatch,
  type SubmissionObservation,
} from '../contracts/submissionReporting';

export type ReportQueueSnapshot = {
  pending: SubmissionReportBatch | null;
  waiting: SubmissionReportBatch | null;
  waitingSince: number | null;
};
/** One immutable request plus one bounded waiting buffer; storage is separately Staging-gated. */
export class SubmissionReportQueue {
  private counts = new Map<string, WorkflowCount>();
  private observations: SubmissionObservation[] = [];
  private limited = false;
  private pending: SubmissionReportBatch | undefined;
  private waitingSince: number | undefined;
  private sequence = 0;
  add(rows: WorkflowCount[], events: SubmissionObservation[] = []): void {
    if (rows.length || events.length) this.waitingSince ??= Date.now();
    for (const row of rows) {
      const key = `${row.phase}:${row.outcome}`,
        prior = this.counts.get(key);
      const count = row.count + (prior?.count ?? 0);
      this.counts.set(key, {
        ...row,
        count: Math.min(15000, count),
        capped: row.capped || !!prior?.capped || count > 15000,
      });
    }
    this.observations.push(...events.map((event) => ({ ...event, sequence: ++this.sequence })));
    if (this.observations.length > 24) {
      this.observations = this.observations.slice(-24);
      this.limited = true;
    }
  }
  hasWork(): boolean {
    return !!this.pending || this.counts.size > 0 || this.observations.length > 0;
  }
  hasObservations(): boolean {
    return !!this.pending?.observations.length || this.observations.length > 0;
  }
  batch(
    id: () => string,
    platform: 'ios' | 'android',
    now: number,
  ): SubmissionReportBatch | undefined {
    this.expire(now);
    if (this.pending) return this.pending;
    if (!this.counts.size && !this.observations.length) return;
    const events = this.observations.filter((event) => now - event.observedAt <= 86400000);
    this.limited ||= events.length !== this.observations.length;
    this.observations = events;
    if (!this.counts.size && !events.length) return;
    this.pending = {
      version: 2,
      id: id(),
      issuedAt: now,
      platform,
      rows: [...this.counts.values()],
      observations: events,
      limited: this.limited || events.length !== this.observations.length,
    };
    this.counts.clear();
    this.observations = [];
    this.limited = false;
    this.waitingSince = undefined;
    return this.pending;
  }
  private expire(now: number): void {
    if (
      this.waitingSince !== undefined &&
      (now - this.waitingSince >= 86400000 || this.waitingSince > now + 30000)
    ) {
      this.counts.clear();
      this.observations = [];
      this.waitingSince = undefined;
      this.limited = true;
    }
    if (this.pending && !validSubmissionReport(this.pending, now)) {
      this.pending = undefined;
      this.limited = true;
    }
  }
  snapshot(platform: 'ios' | 'android', now: number): ReportQueueSnapshot {
    this.expire(now);
    const waiting =
      this.counts.size || this.observations.length
        ? {
            version: 2 as const,
            id: 'wf:local-waiting-buffer',
            issuedAt: now,
            platform,
            rows: [...this.counts.values()],
            observations: this.observations,
            limited: this.limited,
          }
        : null;
    return JSON.parse(
      JSON.stringify({
        pending: this.pending ?? null,
        waiting,
        waitingSince: this.waitingSince ?? null,
      }),
    ) as ReportQueueSnapshot;
  }
  /** Called once before transport starts; observations collected during storage reads stay queued. */
  restore(saved: ReportQueueSnapshot, now: number): void {
    const liveRows = [...this.counts.values()],
      liveEvents = this.observations;
    const liveSince = this.waitingSince;
    this.clear();
    this.pending = saved.pending ?? undefined;
    this.sequence = Math.max(
      0,
      ...(saved.pending?.observations ?? []).map((e) => e.sequence),
      ...(saved.waiting?.observations ?? []).map((e) => e.sequence),
    );
    if (saved.waiting) {
      this.counts = new Map(saved.waiting.rows.map((r) => [`${r.phase}:${r.outcome}`, r]));
      this.observations = saved.waiting.observations;
      this.limited = saved.waiting.limited;
      this.waitingSince = saved.waitingSince ?? undefined;
    }
    this.expire(now);
    this.add(liveRows, liveEvents);
    if (liveSince !== undefined)
      this.waitingSince = Math.min(this.waitingSince ?? liveSince, liveSince);
  }
  acknowledge(id: string): void {
    if (this.pending?.id === id) this.pending = undefined;
  }
  clear(): void {
    this.pending = undefined;
    this.counts.clear();
    this.observations = [];
    this.limited = false;
    this.waitingSince = undefined;
    this.sequence = 0;
  }
}
