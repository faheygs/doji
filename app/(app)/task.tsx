import { ReadLoading } from '../../components/ui/ReadLoading';
import { useMemo, useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Spacing } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { TAB_SCREEN_SAFE_AREA_EDGES } from '../../lib/safeAreaLayout';
import { Text } from '../../components/ui/Text';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useParticipationAvailability } from '../../hooks/useParticipationAvailability';
import { canSubmitChallenge } from '../../lib/participationGate';
import { AppKeyboardAwareScrollView } from '../../components/ui/AppKeyboardAwareScrollView';
import { IconClose } from '../../components/icons/Icons';
import { useUserEvent, useCreatePost } from '../../hooks/useUserEvent';
import { backOrHome, navigateToFeedAfterChallengeComplete } from '../../lib/navigationReturn';
import { required, validationMessage } from '../../lib/formValidation';
import { ErrorState } from '../../components/ui/ErrorState';
import { dojiSubmissionErrorCopy } from '../../lib/dojiSubmissionError';
import { ChallengeTimer } from '../../components/challenge/ChallengeTimer';
import { ConnectedDojiContributorCredit } from '../../components/challenge/DojiContributorCredit';
import { InlineFeedback } from '../../components/ui/InlineFeedback';

export default function TaskScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { data: userEvent, isLoading, isPaused, isError, refetch } = useUserEvent();
  const createPost = useCreatePost(userEvent?.id);
  const available = useParticipationAvailability(userEvent);
  const [answer, setAnswer] = useState('');
  const [submitError, setSubmitError] = useState<{ title?: string; message: string } | null>(null);

  const challenge = userEvent?.challenge;
  const answerValidation = useMemo(() => required(answer, 'Enter an answer.'), [answer]);
  const canSubmit = (createPost.uncertain || (available && answerValidation.ok)) && !createPost.isPending;

  useEffect(() => {
    if (isLoading) return;
    if (!userEvent) return;
    const t = userEvent.challenge?.type;
    if (t && t !== 'task') {
      router.replace('/(app)/challenge');
    }
  }, [isLoading, userEvent, router]);

  const handleSubmit = useCallback(async () => {
    if (!userEvent || createPost.isPending || (!createPost.uncertain && (!canSubmitChallenge(userEvent) || !answer.trim()))) return;
    setSubmitError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    createPost.mutate(
      createPost.pendingInput ?? {
        userEventId: userEvent.id,
        photoUri: null,
        frontPhotoUri: null,
        videoUri: null,
        caption: answer.trim(),
        isLate: false,
        postType: 'task_complete',
      },
      {
        onSuccess: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          navigateToFeedAfterChallengeComplete(router);
        },
        onError: (err: Error) => {
          const copy = dojiSubmissionErrorCopy(err);
          setSubmitError({ title: copy.title, message: copy.message });
        },
      },
    );
  }, [userEvent, answer, createPost, router]);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: { flex: 1, backgroundColor: colors.background },
        header: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: Spacing.lg,
          paddingTop: Spacing.sm,
        },
        scroll: { flexGrow: 1 },
        content: {
          flex: 1,
          paddingHorizontal: Spacing.lg,
          paddingTop: Spacing.xl,
          gap: Spacing.lg,
        },
        title: { textAlign: 'center' },
        inputWrap: { flex: 1, minHeight: 120 },
        footer: { width: '100%', paddingVertical: Spacing.lg },
      }),
    [colors],
  );

  if (isLoading || (isPaused && !userEvent)) {
    return (
      <SafeAreaView edges={TAB_SCREEN_SAFE_AREA_EDGES} style={styles.container}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ReadLoading color={colors.text} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (isError) {
    return (
      <SafeAreaView edges={TAB_SCREEN_SAFE_AREA_EDGES} style={styles.container}>
        <ErrorState
          title="Couldn't load challenge"
          message="Check your connection and try again."
          onRetry={() => void refetch()}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={TAB_SCREEN_SAFE_AREA_EDGES} style={styles.container}>
      <View style={{ flex: 1 }}>
        <View style={styles.header}>
          <ChallengeTimer
            expiresAt={userEvent?.status === 'buy_in_open' ? null : userEvent?.expires_at}
            onExpire={() => void refetch()}
          />
          <TouchableOpacity
            onPress={() => backOrHome(router)}
            hitSlop={16}
            style={{ padding: Spacing.sm }}
            accessibilityRole="button"
            accessibilityLabel="Close challenge"
          >
            <IconClose size={22} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <AppKeyboardAwareScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.content}>
            <Text variant="displayMedium" style={styles.title}>
              {challenge?.title ?? 'Challenge'}
            </Text>

            {challenge?.description ? (
              <Text variant="body" color={colors.textSecondary} style={{ textAlign: 'center' }}>
                {challenge.description}
              </Text>
            ) : null}

            <ConnectedDojiContributorCredit eventId={userEvent?.daily_event_id} />
            <View style={styles.inputWrap}>
              <Input
                placeholder="Type your answer..."
                value={createPost.pendingInput?.caption ?? answer}
                editable={!createPost.locked && !createPost.isPending}
                onChangeText={(value) => {
                  setAnswer(value);
                  setSubmitError(null);
                }}
                multiline
                autoFocus
                containerStyle={{ flex: 1 }}
                hint={answer.trim().length === 0 ? 'Your answer is required' : undefined}
                error={answer.length > 0 ? validationMessage(answerValidation) : undefined}
              />
            </View>
            {submitError ? (
              <InlineFeedback title={submitError.title} message={submitError.message} />
            ) : null}
            {createPost.uncertain && !submitError ? <InlineFeedback message="Submission not confirmed. Retry your original answer or return to the feed to check its status." /> : null}
            <View style={styles.footer}>
              <Button
                onPress={handleSubmit}
                accessibilityLabel={createPost.uncertain ? 'Retry original answer' : 'Submit answer'}
                disabled={!canSubmit}
                loading={createPost.isPending}
                loadingLabel="Submitting answer…"
                fullWidth
              >
                {createPost.uncertain ? 'Retry original answer' : 'Submit Answer'}
              </Button>
            </View>
          </View>
        </AppKeyboardAwareScrollView>
      </View>
    </SafeAreaView>
  );
}
