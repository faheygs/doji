import { useMemo, useRef, useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/contexts/ThemeContext';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { IconBell } from '@/components/icons/Icons';
import { requestPushPermissionAndRegisterToken } from '@/lib/pushNotifications';
import { captureProfileAccount, useAuthStore } from '@/stores/useAuthStore';
import { safeReplace, ROUTES } from '@/lib/routes';
import { mergeNotificationPreferences } from '@/lib/notificationPreferences';
import { InlineFeedback } from '@/components/ui/InlineFeedback';
import { ProfileSaveRecovery } from '@/components/profile/ProfileSaveRecovery';

export default function OnboardingNotificationsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [loading, setLoading] = useState<'enable' | 'skip' | null>(null);
  const inFlight = useRef(false);
  const [setupError, setSetupError] = useState('');
  const updateProfile = useAuthStore((state) => state.updateProfile);
  const saveState = useAuthStore((state) => state.profileSaveState);
  const blocked = Boolean(loading) || Boolean(saveState && saveState !== 'idle');

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: {
          flex: 1,
          backgroundColor: colors.background,
        },
        scroll: {
          flexGrow: 1,
          paddingHorizontal: Spacing.lg,
          paddingTop: Spacing.xxl,
          paddingBottom: Spacing.lg,
          justifyContent: 'center',
          gap: Spacing.lg,
        },
        iconWrap: {
          width: 88,
          height: 88,
          borderRadius: 24,
          backgroundColor: `${colors.primary}15`,
          alignItems: 'center',
          justifyContent: 'center',
          alignSelf: 'center',
        },
        footer: {
          paddingHorizontal: Spacing.lg,
          paddingBottom: Spacing.xxl,
          gap: Spacing.sm,
        },
      }),
    [colors],
  );

  const goNext = async (pushEnabled: boolean, account = captureProfileAccount()) => {
    if (!account.isCurrent() || (saveState && saveState !== 'idle')) return;
    setSetupError('');
    try {
      const profile = useAuthStore.getState().profile;
      await updateProfile({
        onboarding_completed_at: new Date().toISOString(),
        notification_preferences: {
          ...mergeNotificationPreferences(profile?.notification_preferences),
          push_enabled: pushEnabled,
        },
      });
      if (account.isCurrent()) safeReplace(router, ROUTES.feed);
    } catch {
      if (account.isCurrent()) setSetupError('Could not finish setup. Check your connection and try again.');
    }
  };

  const handleEnable = async () => {
    if (blocked || inFlight.current) return;
    inFlight.current = true;
    const account = captureProfileAccount();
    setLoading('enable');
    try {
      const result = await requestPushPermissionAndRegisterToken();
      if (!account.isCurrent()) return;
      if (result === 'deferred') {
        setSetupError('Alert setup was interrupted. Tap Enable Notifications to try again.');
        return;
      }
      if (result === 'error') {
        setSetupError('Could not connect this phone to alerts. Check your connection and try again.');
        return;
      }
      await goNext(result === 'granted', account);
    } catch {
      if (account.isCurrent()) setSetupError('Notification setup could not be completed. Check your connection and try enabling alerts again.');
    } finally {
      inFlight.current = false;
      setLoading(null);
    }
  };

  const handleSkip = async () => {
    if (blocked || inFlight.current) return;
    inFlight.current = true;
    setLoading('skip');
    try { await goNext(false); }
    finally { inFlight.current = false; setLoading(null); }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.iconWrap}>
          <IconBell size={44} color={colors.primary} />
        </View>
        <Text variant="displayMedium" style={{ textAlign: 'center' }}>
          Don't miss the{'\n'}daily Doji
        </Text>
        <Text variant="body" color={colors.textSecondary} style={{ textAlign: 'center', lineHeight: 24 }}>
          Notifications are how you know when the challenge window opens. Tap below and your phone
          will ask you to allow alerts.
        </Text>
      </ScrollView>
      <View style={styles.footer}>
        {setupError ? <InlineFeedback message={setupError} /> : null}
        <ProfileSaveRecovery onSaved={() => {
          setSetupError('');
          if (useAuthStore.getState().profile?.onboarding_completed_at) safeReplace(router, ROUTES.feed);
        }} />
        <Button onPress={() => void handleEnable()} loading={loading === 'enable'} loadingLabel="Setting up alerts…" disabled={blocked} fullWidth size="lg">
          Enable Notifications
        </Button>
        <Button variant="ghost" onPress={() => void handleSkip()} loading={loading === 'skip'} loadingLabel="Finishing setup…" fullWidth size="md" disabled={blocked}>
          Skip for now
        </Button>
      </View>
    </SafeAreaView>
  );
}
