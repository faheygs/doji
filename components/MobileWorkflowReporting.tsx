import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { useAuthStore } from '../stores/useAuthStore';
import {
  mobileDiagnosticSnapshot,
  takeWorkflowOutcomeCounts,
  submissionReportQueue,
  subscribeWorkflowReports,
} from '../lib/mobileDiagnosticContext';
import { createMobileWorkflowReporter } from '../lib/mobileWorkflowReporter';
import { newCommandId } from '../lib/idempotency';
import { createSubmissionReportSender } from '../lib/submissionReportSender';
import {
  submissionReportStorage,
  stagingSubmissionReportingEnabled,
} from '../lib/submissionReportStorage';

/** Independent optional diagnostics; never awaited by auth, reads, submissions or navigation. */
export function MobileWorkflowReporting() {
  const userId = useAuthStore((state) => state.session?.user.id);
  useEffect(() => {
    if (
      process.env.EXPO_PUBLIC_WORKFLOW_REPORTING_ENABLED !== 'true' ||
      (Platform.OS !== 'ios' && Platform.OS !== 'android') ||
      !userId
    )
      return;
    const platform = Platform.OS;
    const current = () => {
      const session = useAuthStore.getState().session;
      const diagnostic = mobileDiagnosticSnapshot();
      return session?.user.id === userId && typeof diagnostic.session_id === 'string'
        ? { session: diagnostic.session_id, token: session.access_token, platform }
        : null;
    };
    if (stagingSubmissionReportingEnabled()) {
      const outbox = submissionReportStorage.open(userId, platform, submissionReportQueue);
      let ready = false,
        closed = false;
      const sender = createSubmissionReportSender({
        queue: submissionReportQueue,
        current,
        available: () => {
          const diagnostic = mobileDiagnosticSnapshot();
          return (
            ready &&
            AppState.currentState === 'active' &&
            diagnostic.network_connected !== false &&
            diagnostic.network_reachable !== false
          );
        },
        id: () => newCommandId('wf'),
        now: Date.now,
        fetch,
        persist: outbox.save,
      });
      const changed = () => {
        if (!ready || closed) return;
        void outbox.save();
        sender.changed();
      };
      const unsubscribe = subscribeWorkflowReports(changed);
      const lifecycle = AppState.addEventListener('change', changed);
      void outbox.ready
        .catch(() => undefined)
        .then(() => {
          if (closed) return;
          ready = true;
          changed();
        });
      return () => {
        closed = true;
        unsubscribe();
        lifecycle.remove();
        sender.dispose();
        void outbox.save().finally(outbox.close);
      };
    }
    const reporter = createMobileWorkflowReporter({
      enabled: true,
      environment: process.env.EXPO_PUBLIC_WORKFLOW_REPORTING_ENVIRONMENT ?? '',
      url: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
      now: Date.now,
      fetch,
      take: takeWorkflowOutcomeCounts,
      id: () => newCommandId('wf'),
      current,
    });
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void reporter.foreground().catch(() => undefined);
    });
    return () => {
      subscription.remove();
      reporter.dispose();
    };
  }, [userId]);
  return null;
}
