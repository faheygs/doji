import { ReadLoading } from '../../components/ui/ReadLoading';
import { useMemo, useState, useCallback, useEffect, useRef } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Spacing, Radius } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { TAB_SCREEN_SAFE_AREA_EDGES } from '../../lib/safeAreaLayout';
import { Text } from '../../components/ui/Text';
import { Button } from '../../components/ui/Button';
import { useParticipationAvailability } from '../../hooks/useParticipationAvailability';
import { canSubmitChallenge } from '../../lib/participationGate';
import { IconClose } from '../../components/icons/Icons';
import { ErrorState } from '../../components/ui/ErrorState';
import { AppTextInput } from '../../components/ui/AppTextInput';
import { AppKeyboardAwareScrollView } from '../../components/ui/AppKeyboardAwareScrollView';
import { useUserEvent } from '../../hooks/useUserEvent';
import { usePollVote } from '../../hooks/usePollVote';
import type { PollOption } from '../../types/database';
import { backOrHome, navigateToFeedAfterChallengeComplete } from '../../lib/navigationReturn';
import { maxLength, required } from '../../lib/formValidation';
import { dojiSubmissionErrorCopy } from '../../lib/dojiSubmissionError';
import { occurrenceCommandId } from '../../lib/idempotency';
import { ChallengeTimer } from '../../components/challenge/ChallengeTimer';
import { ConnectedDojiContributorCredit } from '../../components/challenge/DojiContributorCredit';
import { isWouldYouRatherChallenge } from '../../lib/challengeDisplay';
import { InlineFeedback } from '../../components/ui/InlineFeedback';

export default function PollScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const {
    data: userEvent,
    isLoading: eventLoading,
    isPaused: eventPaused,
    isError: eventError,
    refetch: refetchEvent,
  } = useUserEvent();
  const pollVote = usePollVote(userEvent?.id);
  const available = useParticipationAvailability(userEvent);
  const [selected, setSelected] = useState<string | null>(null);
  const [otherText, setOtherText] = useState('');
  const [submitError, setSubmitError] = useState<{ title?: string; message: string } | null>(null);
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  const submitLockRef = useRef(false);

  useEffect(() => {
    if (eventLoading) return;
    if (!userEvent) return;
    const t = userEvent.challenge?.type;
    if (t && t !== 'poll') {
      router.replace('/(app)/challenge');
    }
  }, [eventLoading, userEvent, router]);

  const challenge = userEvent?.challenge;
  const challengeId = challenge?.id;

  const options = useMemo(
    () => (challenge?.poll_options ?? []) as PollOption[],
    [challenge?.poll_options],
  );
  const optionsError = !eventLoading && challenge?.type === 'poll' && options.length < 2;

  const isWouldYouRather = isWouldYouRatherChallenge(challenge);
  const visibleOptions = useMemo(
    () => (isWouldYouRather ? options.filter((option) => !option.is_other) : options),
    [isWouldYouRather, options],
  );
  const selectedOption = visibleOptions.find((o) => o.id === (pollVote.pendingInput?.optionId ?? selected));
  const isOtherSelected = Boolean(selectedOption?.is_other);

  useEffect(() => {
    if (!isOtherSelected) return;
    const t = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 120);
    return () => clearTimeout(t);
  }, [isOtherSelected]);

  const handleVote = useCallback(async () => {
    if (submitLockRef.current) return;
    setSubmitError(null);
    if (!challengeId || !userEvent || (!pollVote.uncertain && (!selected || !canSubmitChallenge(userEvent)))) return;
    if (!pollVote.uncertain && isOtherSelected && !otherText.trim()) {
      setSubmitError({ message: 'Type an answer for Other.' });
      return;
    }
    const optionIndex = visibleOptions.findIndex((o) => o.id === selected);
    submitLockRef.current = true;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    pollVote.mutate(
      pollVote.pendingInput ?? {
        challengeId,
        optionId: selected!,
        optionIndex,
        userEventId: userEvent.id,
        customText: isOtherSelected ? otherText.trim() : null,
        commandId: occurrenceCommandId('poll-vote', userEvent.id),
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
        onSettled: () => {
          submitLockRef.current = false;
        },
      },
    );
  }, [selected, challengeId, userEvent, visibleOptions, pollVote, router, isOtherSelected, otherText]);

  const otherValidation = useMemo(() => {
    if (!isOtherSelected) return null;
    const trimmed = otherText.trim();
    if (!trimmed) return required(otherText, 'Enter your answer for Other.');
    return maxLength(otherText, 100);
  }, [isOtherSelected, otherText]);

  const canSubmit =
    (pollVote.uncertain || (available && Boolean(selectedOption) && (!isOtherSelected || otherValidation?.ok === true))) && !pollVote.isPending;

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
        content: {
          flexGrow: 1,
          paddingHorizontal: Spacing.lg,
          paddingTop: Spacing.md,
          paddingBottom: Spacing.lg,
          gap: Spacing.lg,
          alignItems: 'center',
        },
        title: { textAlign: 'center' },
        optionsList: { width: '100%', gap: Spacing.sm },
        option: {
          borderRadius: Radius.lg,
          borderWidth: 2,
          padding: Spacing.md,
          alignItems: 'center',
        },
        otherInput: {
          width: '100%',
          marginTop: Spacing.sm,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: colors.border,
          borderRadius: Radius.md,
          paddingHorizontal: Spacing.md,
          paddingVertical: Spacing.sm,
          color: colors.text,
          backgroundColor: colors.surface,
          fontSize: 16,
          minHeight: 48,
        },
        keyboardRoot: {
          flex: 1,
        },
        footer: {
          width: '100%',
          paddingVertical: Spacing.lg,
        },
        voteButton: {
          width: '100%',
          height: 52,
          borderRadius: Radius.md,
          alignItems: 'center',
          justifyContent: 'center',
        },
      }),
    [colors],
  );

  if (eventLoading || (eventPaused && !userEvent)) {
    return (
      <SafeAreaView edges={TAB_SCREEN_SAFE_AREA_EDGES} style={styles.container}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ReadLoading color={colors.text} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (optionsError || eventError) {
    return (
      <SafeAreaView edges={TAB_SCREEN_SAFE_AREA_EDGES} style={styles.container}>
        <View style={styles.header}>
          <ChallengeTimer
            expiresAt={userEvent?.status === 'buy_in_open' ? null : userEvent?.expires_at}
            onExpire={() => void refetchEvent()}
          />
          <TouchableOpacity
            onPress={() => backOrHome(router)}
            hitSlop={16}
            style={{ padding: Spacing.sm }}
            accessibilityRole="button"
            accessibilityLabel="Close poll"
          >
            <IconClose size={22} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
        <ErrorState
          title="Couldn't load poll"
          message="Check your connection and try again."
          onRetry={() => {
            void refetchEvent();
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={TAB_SCREEN_SAFE_AREA_EDGES} style={styles.container}>
      <View style={styles.keyboardRoot}>
        <View style={styles.header}>
          <ChallengeTimer
            expiresAt={userEvent?.status === 'buy_in_open' ? null : userEvent?.expires_at}
            onExpire={() => void refetchEvent()}
          />
          <TouchableOpacity
            onPress={() => backOrHome(router)}
            hitSlop={16}
            style={{ padding: Spacing.sm }}
            accessibilityRole="button"
            accessibilityLabel="Close poll"
          >
            <IconClose size={22} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <AppKeyboardAwareScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Text variant="displayMedium" style={styles.title}>
            {challenge?.title ?? 'Poll'}
          </Text>

          {challenge?.description ? (
            <Text variant="body" color={colors.textSecondary} style={{ textAlign: 'center' }}>
              {challenge.description}
            </Text>
          ) : null}

          <ConnectedDojiContributorCredit eventId={userEvent?.daily_event_id} />
          <View style={styles.optionsList}>
            {visibleOptions.map((opt) => {
              const isSelected = (pollVote.pendingInput?.optionId ?? selected) === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  disabled={pollVote.locked || pollVote.isPending}
                  onPress={() => {
                    Haptics.selectionAsync();
                    if (pollVote.locked || pollVote.isPending) return;
                    setSelected(opt.id);
                    setSubmitError(null);
                    if (!opt.is_other) setOtherText('');
                  }}
                  activeOpacity={0.85}
                  accessibilityRole="radio"
                  accessibilityLabel={opt.text}
                  accessibilityState={{ checked: isSelected, disabled: pollVote.locked || pollVote.isPending }}
                  style={[
                    styles.option,
                    {
                      borderColor: isSelected ? colors.primary : colors.border,
                      backgroundColor: isSelected ? `${colors.primary}14` : colors.surface,
                    },
                  ]}
                >
                  <Text
                    variant="body"
                    color={isSelected ? colors.primary : colors.text}
                    style={{ fontWeight: isSelected ? '700' : '400' }}
                  >
                    {opt.text}
                  </Text>
                </TouchableOpacity>
              );
            })}
            {isOtherSelected ? (
              <View style={{ width: '100%' }}>
                <AppTextInput
                  value={pollVote.pendingInput?.customText ?? otherText}
                  editable={!pollVote.locked && !pollVote.isPending}
                  onChangeText={(value) => {
                    setOtherText(value);
                    setSubmitError(null);
                  }}
                  placeholder="Type your answer…"
                  placeholderTextColor={colors.textTertiary}
                  style={[
                    styles.otherInput,
                    otherValidation && !otherValidation.ok
                      ? { borderColor: colors.error, borderWidth: 1 }
                      : null,
                  ]}
                  maxLength={100}
                  autoFocus
                  onFocus={() => scrollRef.current?.scrollToEnd({ animated: true })}
                />
                <Text
                  variant="bodySmall"
                  color={
                    otherValidation && !otherValidation.ok ? colors.error : colors.textTertiary
                  }
                  style={{ marginTop: Spacing.xs, textAlign: 'center' }}
                >
                  {otherValidation && !otherValidation.ok
                    ? otherValidation.message
                    : `${otherText.length}/100`}
                </Text>
              </View>
            ) : null}
          </View>
          {submitError ? (
            <InlineFeedback title={submitError.title} message={submitError.message} />
          ) : null}
          {pollVote.uncertain && !submitError ? <InlineFeedback message="Vote not confirmed. Retry your original vote or return to the feed to check its status." /> : null}
          <View style={styles.footer}>
            <Button
              onPress={handleVote}
              accessibilityLabel={pollVote.uncertain ? 'Retry original vote' : selected ? 'Submit vote' : 'Pick an option before submitting'}
              disabled={!canSubmit}
              loading={pollVote.isPending}
              loadingLabel="Submitting vote…"
              fullWidth
            >
              {pollVote.uncertain ? 'Retry original vote' : selected ? 'Submit Vote' : 'Pick an option'}
            </Button>
          </View>
        </AppKeyboardAwareScrollView>
      </View>
    </SafeAreaView>
  );
}
