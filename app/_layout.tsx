import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';
import { sentryReleaseIdentity } from '../lib/releaseIdentity';
import { sanitizeApiFailureEvent } from '../lib/apiFailureTelemetry';
import { sanitizePushRecoveryLog } from '../lib/pushRegistrationRecovery';
import { preserveHermesRuntimeFrames } from '../lib/sentryRuntimeFrames';
if (!Constants.expoConfig?.extra?.dojiCameraComparison)
  Sentry.init({
    dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
    enabled: !__DEV__ && !!process.env.EXPO_PUBLIC_SENTRY_DSN,
    tracesSampleRate: 0.02,
    sendDefaultPii: false,
    beforeSend: sanitizeApiFailureEvent,
    integrations: preserveHermesRuntimeFrames,
    // Only allowlisted recovery records; never collect arbitrary console/native logs.
    enableLogs: true,
    logsOrigin: 'js',
    beforeSendLog: sanitizePushRecoveryLog,
    environment: process.env.EXPO_PUBLIC_APP_ENV,
    ...sentryReleaseIdentity(),
  });

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Stack, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import * as SplashScreen from 'expo-splash-screen';
import { Platform, StyleSheet, View } from 'react-native';
import { webRootViewStyle, webScrollParentStyle } from '../constants/theme';
import { useFonts } from 'expo-font';
import { Sora_800ExtraBold } from '@expo-google-fonts/sora/800ExtraBold';
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';

if (Platform.OS !== 'web') {
  void SplashScreen.preventAutoHideAsync().catch(() => {});
}

/** Web: native screens attach aria-hidden / pointer-events in ways that break scrolling + focus. */
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  try {
    require('react-native-screens').enableScreens(false);
  } catch {
    /* ignore */
  }
}
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../stores/useAuthStore';
import { useTheme } from '../contexts/ThemeContext';
import { buildToastConfig } from '../components/ui/toastTheme';
import { AppIconBadgeSync } from '../components/notifications/AppIconBadgeSync';
import { useAuthGate } from '../hooks/useAuthGate';
import { AppKeyboardToolbar } from '../components/ui/AppKeyboardToolbar';
import { AppProviders } from '../components/AppProviders';
import { AppThemeHost } from '../components/system/AppThemeHost';
import { ErrorState } from '../components/ui/ErrorState';
import { SignOutAction } from '../components/settings/SignOutAction';
import { useNativeNotifications } from '../hooks/useNativeNotifications';
import { initialSessionBootstrap, observeSessionBootstrap, observeSessionChanges } from '../lib/initialSessionBootstrap';
import { StartupBrandScreen } from '../components/branding/StartupBrandScreen';
import { AppUpdatePrompt } from '../components/system/AppUpdatePrompt';
import { AppAnnouncementPrompt } from '../components/system/AppAnnouncementPrompt';
import { recordOperationalFailure } from '../lib/telemetry';
import { startMobileDiagnosticObservers } from '../lib/mobileDiagnosticObservers';
import { setDiagnosticScreen } from '../lib/mobileDiagnosticContext';
import { setDiagnosticActor } from '../lib/mobileDiagnosticSentry';

const FONT_BOOTSTRAP_DEADLINE_MS = 2_500;
const SESSION_BOOTSTRAP_DEADLINE_MS = 8_000;

function BrandedFontsGate({ children }: { children: React.ReactNode }) {
  const [fontsLoaded, fontError] = useFonts({
    DojiWordmark: Sora_800ExtraBold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const [fontDeadlineReached, setFontDeadlineReached] = useState(false);
  const splashHidden = useRef(false);
  const fontsSettled = fontsLoaded || !!fontError || fontDeadlineReached;

  useEffect(() => {
    if (fontsLoaded || fontError) return;
    const timeout = setTimeout(() => setFontDeadlineReached(true), FONT_BOOTSTRAP_DEADLINE_MS);
    return () => clearTimeout(timeout);
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (!fontsSettled) return;
    if (splashHidden.current) return;
    splashHidden.current = true;
    SplashScreen.hideAsync().catch(() => {});
  }, [fontsSettled]);

  if (!fontsSettled) {
    return null;
  }

  return <>{children}</>;
}

function RootLayoutInner() {
  const segments = useSegments();
  const setSession = useAuthStore((s) => s.setSession);
  const setLoading = useAuthStore((s) => s.setLoading);
  const fetchProfile = useAuthStore((s) => s.fetchProfile);
  const { colors, isDark } = useTheme();
  const gate = useAuthGate();
  const [sessionBootstrapError, setSessionBootstrapError] = useState(false);
  const retrySessionBootstrap = useRef<() => void>(() => {});
  useNativeNotifications(gate.canUseApp);
  useEffect(() => startMobileDiagnosticObservers(), []);
  useEffect(() => { setDiagnosticScreen(segments); }, [segments]);

  const toastConfig = useMemo(() => buildToastConfig(colors, isDark), [colors, isDark]);

  useEffect(() => {
    let cancelled = false;
    let cancelBootstrapObservation = () => {};

    const applySession = (session: Awaited<ReturnType<typeof initialSessionBootstrap.get>>) => {
      if (cancelled) return;
      setSessionBootstrapError(false);
      setDiagnosticActor(session?.user?.id ?? null);
      setSession(session);
      if (session?.user?.id) {
        void fetchProfile(session.user.id);
      } else {
        setLoading(false);
      }
    };

    const startSessionBootstrap = () => {
      cancelBootstrapObservation();
      setSessionBootstrapError(false);
      setLoading(true);
      cancelBootstrapObservation = observeSessionBootstrap(
        initialSessionBootstrap.get(),
        SESSION_BOOTSTRAP_DEADLINE_MS,
        {
          onSession: applySession,
          onError: (error) => {
            if (cancelled) return;
            setLoading(false);
            setSessionBootstrapError(true);
            Sentry.captureException(error, {
              tags: { area: 'startup', operation: 'session_restore' },
            });
          },
          onTimeout: () => {
            if (cancelled) return;
            // Keep observing the original request. If the auth lock releases,
            // onSession recovers automatically without making the user sign in.
            setLoading(false);
            setSessionBootstrapError(true);
            recordOperationalFailure(
              'startup',
              'session_restore_timeout',
              new Error('Initial session restoration timed out'),
            );
          },
        },
      );
    };

    retrySessionBootstrap.current = startSessionBootstrap;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(observeSessionChanges((_event, session) => {
      // An auth event is newer than the startup snapshot. Stop the old observer
      // so a delayed getSession result cannot overwrite a sign-in or sign-out.
      cancelBootstrapObservation();
      applySession(session);
    }));

    startSessionBootstrap();

    return () => {
      cancelled = true;
      cancelBootstrapObservation();
      subscription.unsubscribe();
    };
  }, [fetchProfile, setLoading, setSession]);

  if (sessionBootstrapError) {
    return (
      <StartupFrame backgroundColor={colors.background}>
        <ErrorState
          title="Couldn't finish loading Doji"
          message="Your account is safe. Try again to restore your session."
          onRetry={() => retrySessionBootstrap.current()}
        />
      </StartupFrame>
    );
  }

  if (gate.isEmployee) {
    return (
      <StartupFrame backgroundColor={colors.background}>
        <ErrorState
          title="This is your employee account"
          message="Use this account in the Doji staff portal. Sign in with your personal account to use the app."
          action={<SignOutAction label="Sign out of this device" />}
        />
      </StartupFrame>
    );
  }

  if (gate.profileLoadFailed) {
    return (
      <StartupFrame backgroundColor={colors.background}>
        <ErrorState
          title="Couldn't load your account"
          message="Your account is still safe. Check your connection and try again."
          onRetry={() => {
            const userId = useAuthStore.getState().session?.user?.id;
            if (userId) void useAuthStore.getState().fetchProfile(userId);
          }}
        />
      </StartupFrame>
    );
  }

  if (!gate.ready) {
    return <StartupBrandScreen />;
  }

  return (
    <AppThemeHost>
      <GestureHandlerRootView
        style={[styles.flex, { backgroundColor: colors.background }, webRootViewStyle]}
      >
        <SafeAreaProvider style={[styles.flex, { backgroundColor: colors.background }]}>
          <View style={[styles.flex, { backgroundColor: colors.background }]}>
            {gate.canUseApp ? <AppIconBadgeSync /> : null}
            <AppUpdatePrompt enabled={gate.ready} />
            <AppAnnouncementPrompt enabled={gate.canUseApp} />
            <StatusBar style={isDark ? 'light' : 'dark'} />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: [
                  { backgroundColor: colors.background, flex: 1 },
                  webScrollParentStyle,
                ],
              }}
            >
              <Stack.Screen name="index" options={{ headerShown: false }} />
              <Stack.Protected guard={gate.canUseBannedScreen}>
                <Stack.Screen name="banned" />
              </Stack.Protected>
              <Stack.Protected guard={gate.canUseApp}>
                <Stack.Screen name="(app)" />
              </Stack.Protected>
              <Stack.Protected guard={gate.mustFinishOnboarding}>
                <Stack.Screen name="(onboarding)" />
              </Stack.Protected>
              <Stack.Protected guard={gate.canUseAuthGroup}>
                <Stack.Screen name="(auth)" />
              </Stack.Protected>
            </Stack>
            <AppKeyboardToolbar />
            <Toast config={toastConfig} />
          </View>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </AppThemeHost>
  );
}

function StartupFrame({
  backgroundColor,
  children,
}: {
  backgroundColor: string;
  children: React.ReactNode;
}) {
  return (
    <AppThemeHost>
      <GestureHandlerRootView style={[styles.flex, { backgroundColor }, webRootViewStyle]}>
        <SafeAreaProvider style={[styles.flex, { backgroundColor }]}>{children}</SafeAreaProvider>
      </GestureHandlerRootView>
    </AppThemeHost>
  );
}

function RootLayout() {
  return (
    <AppProviders>
      <BrandedFontsGate>
        <RootLayoutInner />
      </BrandedFontsGate>
    </AppProviders>
  );
}

export default Sentry.wrap(RootLayout);

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
});
