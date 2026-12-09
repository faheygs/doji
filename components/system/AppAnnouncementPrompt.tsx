import { useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { AppDialog } from '../ui/AppDialog';
import { useAppAnnouncement } from '../../hooks/useAppAnnouncement';
import { normalizeHref, safeReplace } from '../../lib/routes';

const PARTICIPATION_PATHS = new Set([
  '/challenge', '/camera', '/poll', '/task', '/format',
  '/(app)/challenge', '/(app)/camera', '/(app)/poll', '/(app)/task', '/(app)/format',
]);

export function AppAnnouncementPrompt({ enabled }: { enabled: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [settled, setSettled] = useState(false);
  const [busy, setBusy] = useState<'dismissed' | 'cta' | null>(null);
  const [failure, setFailure] = useState('');
  const inFlight = useRef(false);
  const participating = PARTICIPATION_PATHS.has(pathname);
  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(() => setSettled(true), 2_500);
    return () => clearTimeout(timer);
  }, [enabled]);
  const { data, recordAction } = useAppAnnouncement(enabled && settled && !participating);

  if (failure) return <AppDialog visible title="Announcement needs attention" message={failure}
    onDismiss={() => setFailure('')} actions={[{ label: 'Close', onPress: () => setFailure('') }]} />;
  if (!data || participating) return null;
  const ctaUrl = data.cta_url;
  const act = async (action: 'dismissed' | 'cta') => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(action);
    let recorded = false;
    try {
      await recordAction({ id: data.id, action });
      recorded = true;
      if (action === 'cta' && ctaUrl) {
        const inApp = normalizeHref(ctaUrl);
        if (inApp) safeReplace(router, inApp);
        else if (ctaUrl.startsWith('https://')) await Linking.openURL(ctaUrl);
      }
    } catch {
      setFailure(recorded ? 'Could not open the announcement link. Check your connection and browser settings.'
        : 'Announcement update could not be confirmed. Check your connection before trying again.');
    } finally { inFlight.current = false; setBusy(null); }
  };
  const close = () => void act('dismissed');
  return (
    <AppDialog
      visible
      title={data.title}
      message={data.body}
      dismissible={!busy}
      onDismiss={close}
      layout="stacked"
      actions={[
        ...(data.cta_label && ctaUrl
          ? [{
              label: data.cta_label,
              disabled: Boolean(busy), loading: busy === 'cta', loadingLabel: 'Opening…',
              onPress: () => act('cta'),
            }]
          : []),
        { label: 'Not now', variant: 'cancel' as const, onPress: close, disabled: Boolean(busy), loading: busy === 'dismissed', loadingLabel: 'Dismissing…' },
      ]}
    />
  );
}
