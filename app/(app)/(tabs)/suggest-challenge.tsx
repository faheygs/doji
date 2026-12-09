import { useMemo, useState, useCallback } from 'react';
import { View, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import * as Haptics from 'expo-haptics';
import { webScrollParentStyle } from '@/constants/theme';
import { useTheme } from '@/contexts/ThemeContext';
import { TAB_SCREEN_SAFE_AREA_EDGES } from '@/lib/safeAreaLayout';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { AppTextInput } from '@/components/ui/AppTextInput';
import { AppKeyboardAwareScrollView } from '@/components/ui/AppKeyboardAwareScrollView';
import { IconPlus, IconClose, IconCamera, IconComment, IconUsers } from '@/components/icons/Icons';
import { IcnBarChart } from '@/components/icons/BadgeIcons';
import { executeCommand } from '@/lib/commandGateway';
import { useAuthStore } from '@/stores/useAuthStore';
import { hashSuggestionBody } from '@/lib/hashString';
import { filterContent } from '@/lib/contentFilter';
import { useActionIntent } from '@/hooks/useActionIntent';
import { actionFailureMessage } from '@/lib/actionFeedback';
import { minLength, maxLength, validationMessage } from '@/lib/formValidation';
import type { AnswerRule } from '@/types/database';
import { InlineFeedback, type InlineFeedbackData } from '@/components/ui/InlineFeedback';
import { useSuggestChallengeStyles } from '@/components/challenge/useSuggestChallengeStyles';

const BODY_MIN = 8;
const BODY_MAX = 500;
const OPTION_MAX = 100;
const POLL_OPTION_MAX = 8;

const KINDS = [
  {
    key: 'poll' as const,
    label: 'Poll',
    shortLabel: 'Poll',
    hint: 'Two or more choices; everyone votes for one.',
    Icon: IcnBarChart,
  },
  {
    key: 'wyr' as const,
    label: 'Would you rather',
    shortLabel: 'WYR',
    hint: 'Two or more contrasting options to choose between.',
    Icon: IconUsers,
  },
  {
    key: 'question' as const,
    label: 'Question',
    shortLabel: 'Question',
    hint: 'Open prompt — others answer in free text.',
    Icon: IconComment,
  },
  {
    key: 'format_question' as const,
    label: 'Format question',
    shortLabel: 'Format',
    hint: 'Define how answers must be formatted (word count or starting letter).',
    Icon: IconComment,
  },
  {
    key: 'photo_idea' as const,
    label: 'Photo idea',
    shortLabel: 'Photo',
    hint: 'Something people snap a picture for.',
    Icon: IconCamera,
  },
];

type KindKey = (typeof KINDS)[number]['key'];
type FormatRuleKind = 'starts_with_letter' | 'exact_word_count';
type SuggestionInput = { kind: KindKey; body: string; bodyHash: string; options: string[] | { answer_rule: AnswerRule } };
function emptyOptionRows(n: number): string[] {
  return Array.from({ length: n }, () => '');
}

export default function SuggestChallengeScreen() {
  const { colors } = useTheme();
  const styles = useSuggestChallengeStyles();
  const userId = useAuthStore((s) => s.session?.user?.id);
  const [kind, setKind] = useState<KindKey>('poll');
  const [body, setBody] = useState('');
  const [optionRows, setOptionRows] = useState<string[]>(() => emptyOptionRows(2));
  const [formatRuleKind, setFormatRuleKind] = useState<FormatRuleKind>('exact_word_count');
  const [formatLetter, setFormatLetter] = useState('S');
  const [formatWordCount, setFormatWordCount] = useState('2');
  const [saving, setSaving] = useState(false);
  const intent = useActionIntent<SuggestionInput>('suggestion-submit');
  const [submitFeedback, setSubmitFeedback] = useState<InlineFeedbackData | null>(null);
  const needsOptions = kind === 'poll' || kind === 'wyr';
  const needsFormatRule = kind === 'format_question';
  const selectedKind = KINDS.find((k) => k.key === kind) ?? KINDS[0];
  const resetOptionsForKind = useCallback((k: KindKey) => {
    if (k === 'poll' || k === 'wyr') {
      setOptionRows(emptyOptionRows(2));
    } else {
      setOptionRows([]);
    }
    if (k === 'format_question') {
      setFormatRuleKind('exact_word_count');
      setFormatLetter('S');
      setFormatWordCount('2');
    }
  }, []);
  const buildFormatRule = useCallback((): AnswerRule | null => {
    if (formatRuleKind === 'starts_with_letter') {
      const letter = formatLetter.trim().slice(0, 1).toUpperCase();
      if (!letter) return null;
      return { type: 'starts_with_letter', letter };
    }
    const count = parseInt(formatWordCount, 10);
    if (!Number.isFinite(count) || count < 1 || count > 20) return null;
    return { type: 'exact_word_count', count };
  }, [formatRuleKind, formatLetter, formatWordCount]);
  const bodyValidation = useMemo(() => {
    const minimum = minLength(body, BODY_MIN);
    return minimum.ok ? maxLength(body.trim(), BODY_MAX) : minimum;
  }, [body]);
  const filledOptions = useMemo(
    () => optionRows.map((o) => o.trim()).filter((o) => o && (kind !== 'poll' || o.toLowerCase() !== 'other')),
    [optionRows, kind],
  );
  const optionsValidation = useMemo(() => {
    if (!needsOptions) return { ok: true as const };
    if (kind === 'wyr' && filledOptions.length !== 2) {
      return { ok: false as const, message: 'Would you rather needs exactly two choices.' };
    }
    if (filledOptions.length > POLL_OPTION_MAX) {
      return { ok: false as const, message: `Use no more than ${POLL_OPTION_MAX} choices.` };
    }
    if (filledOptions.some((option) => option.length > OPTION_MAX)) {
      return { ok: false as const, message: `Keep each choice under ${OPTION_MAX} characters.` };
    }
    if (filledOptions.length >= 2) return { ok: true as const };
    return {
      ok: false as const,
      message: `Add at least two choices (${filledOptions.length}/2).`,
    };
  }, [needsOptions, kind, filledOptions]);
  const formatValidation = useMemo(() => {
    if (!needsFormatRule) return { ok: true as const };
    return buildFormatRule()
      ? { ok: true as const }
      : { ok: false as const, message: 'Set a valid format rule.' };
  }, [needsFormatRule, buildFormatRule]);

  const canSubmit = !!userId && (intent.uncertain || (bodyValidation.ok && optionsValidation.ok && formatValidation.ok)) && !saving;

  const bodyHint =
    body.trim().length === 0
      ? `At least ${BODY_MIN} characters`
      : `${body.trim().length}/${BODY_MAX}`;

  const addOption = () => {
    Haptics.selectionAsync();
    setOptionRows((r) => [...r, '']);
  };

  const removeOption = (index: number) => {
    Haptics.selectionAsync();
    setOptionRows((r) => (r.length <= 2 ? r : r.filter((_, i) => i !== index)));
  };

  const setOptionAt = (index: number, text: string) => {
    setOptionRows((r) => r.map((v, i) => (i === index ? text : v)));
  };
  const finishOption = () => {
    if (kind !== 'poll') return;
    setOptionRows((rows) => {
      const choices = rows.filter((row) => row.trim().toLowerCase() !== 'other');
      while (choices.length < 2) choices.push('');
      return choices;
    });
  };

  const submit = async () => {
    if (saving) return;
    if (intent.pendingInput) { await sendSuggestion(intent.pendingInput); return; }
    setSubmitFeedback(null);
    const text = body.trim();
    if (!bodyValidation.ok) {
      setSubmitFeedback({ tone: 'error', message: bodyValidation.message });
      return;
    }

    const bodyFilter = filterContent(text);
    if (!bodyFilter.ok) { setSubmitFeedback({ tone: 'error', message: bodyFilter.reason }); return; }

    let options: string[] = [];
    let answerRule: AnswerRule | null = null;
    if (needsOptions) {
      options = filledOptions;
      if (!optionsValidation.ok) {
        setSubmitFeedback({ tone: 'error', message: optionsValidation.message });
        return;
      }
    }
    if (needsFormatRule) {
      answerRule = buildFormatRule();
      if (!answerRule) {
        setSubmitFeedback({
          tone: 'error',
          message: formatValidation.message ?? 'Set a valid format rule.',
        });
        return;
      }
    }

    const rejectedOption = options.map(filterContent).find(result => !result.ok);
    if (rejectedOption && !rejectedOption.ok) { setSubmitFeedback({ tone: 'error', message: rejectedOption.reason }); return; }
    const suggestionOptions = needsFormatRule && answerRule ? { answer_rule: answerRule } : options;
    const bodyHash = hashSuggestionBody(JSON.stringify({ kind, body: text, options: suggestionOptions }));
    await sendSuggestion({ kind, body: text, bodyHash, options: suggestionOptions });
  };

  const sendSuggestion = async (input: SuggestionInput) => {
    if (!userId) return;
    setSaving(true);
    setSubmitFeedback(null);
    try {
      await intent.run(input, async (original, commandId, isCurrent) => {
        const { error } = await executeCommand('submit_challenge_suggestion', {
          p_kind: original.kind, p_body: original.body, p_body_hash: original.bodyHash,
          p_options: original.options, p_idempotency_key: commandId,
        }, { expectedUserId: userId, isCurrent });
        if (error) throw error;
      });
      Toast.show({ type: 'success', text1: 'Thanks! Your idea was submitted.' });
      setBody('');
      resetOptionsForKind(kind);
    } catch (error) {
      const duplicate = error && typeof error === 'object' && 'code' in error && error.code === '23505';
      setSubmitFeedback(duplicate ? { tone: 'info', title: 'This idea is already in the pool', message: 'Thanks — identical submissions are grouped together.' }
        : { tone: 'error', message: actionFailureMessage('Idea submission', error) });
    } finally {
      setSaving(false);
    }
  };

  const SelectedKindIcon = selectedKind.Icon;

  return (
    <SafeAreaView
      edges={TAB_SCREEN_SAFE_AREA_EDGES}
      style={[styles.container, webScrollParentStyle]}
    >
      <AppKeyboardAwareScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text variant="displayMedium" style={styles.headerTitle}>
            Suggest a challenge
          </Text>
          <Text variant="micro" color={colors.textTertiary} style={styles.headerSubtitle}>
            Ideas go into the community pool for future daily Dojis.
          </Text>
        </View>

        {intent.uncertain && intent.pendingInput ? <Card style={styles.formCard}>
          <Text variant="headingMedium">Original submission</Text>
          <Text>{intent.pendingInput.body}</Text>
          {Array.isArray(intent.pendingInput.options) ? intent.pendingInput.options.map((option, index) => <Text key={index}>{option}</Text>) : null}
          <InlineFeedback message="Submission not confirmed. Retry sends this original idea without creating a new request." />
        </Card> : <Card style={styles.formCard}>
          <View style={[styles.typeHero, { backgroundColor: colors.primaryPale }]}>
            <SelectedKindIcon size={28} color={colors.primary} />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.typeChipScroll}
            keyboardShouldPersistTaps="handled"
          >
            {KINDS.map((k) => {
              const active = k.key === kind;
              const KindIcon = k.Icon;
              return (
                <TouchableOpacity
                  key={k.key}
                  disabled={saving}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setKind(k.key);
                    resetOptionsForKind(k.key);
                  }}
                  activeOpacity={0.85}
                  style={[
                    styles.typeChip,
                    {
                      borderColor: active ? colors.primary : colors.border,
                      backgroundColor: active ? colors.primaryLight : colors.surfaceMuted,
                    },
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active, disabled: saving }}
                  accessibilityLabel={k.label}
                >
                  <KindIcon size={16} color={active ? colors.primary : colors.textSecondary} />
                  <Text
                    variant="micro"
                    color={active ? colors.primary : colors.textSecondary}
                    style={{ fontWeight: active ? '700' : '600' }}
                  >
                    {k.shortLabel}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text variant="micro" color={colors.textTertiary} style={styles.typeHint}>
            {selectedKind.hint}
          </Text>

          <View style={styles.divider} />

          <View style={styles.sectionBlock}>
            <Text variant="label" color={colors.textSecondary} style={styles.sectionLabel}>
              {needsOptions || needsFormatRule ? 'Your question' : 'Your idea'}
            </Text>
            <Text variant="micro" color={colors.textTertiary} style={styles.sectionHint}>
              {needsOptions
                ? 'What should everyone vote on?'
                : needsFormatRule
                  ? 'Ask the question, then set the format rule below.'
                  : 'Describe the challenge in a sentence or two.'}
            </Text>
            <Input
              value={body}
              onChangeText={setBody}
              placeholder={
                needsOptions ? 'e.g. Best snack for a road trip?' : 'Describe your challenge…'
              }
              multiline
              editable={!saving}
              maxLength={BODY_MAX}
              style={styles.bodyInput}
              error={body.trim().length > 0 ? validationMessage(bodyValidation) : undefined}
              hint={bodyHint}
              success={
                bodyValidation.ok && body.trim().length >= BODY_MIN ? 'Looks good' : undefined
              }
            />
          </View>

          {needsOptions ? (
            <>
              <View style={styles.divider} />
              <View style={styles.sectionBlock}>
                <Text variant="label" color={colors.textSecondary} style={styles.sectionLabel}>
                  Answer choices
                </Text>
                <Text variant="micro" color={colors.textTertiary} style={styles.sectionHint}>
                  {kind === 'poll'
                    ? 'Add at least two choices. Doji adds “Other” automatically and removes it from entered choices.'
                    : 'Exactly two choices'}
                </Text>
                {optionRows.map((row, i) => (
                  <View key={`opt-${i}`} style={styles.optionRow}>
                    <AppTextInput
                      style={[styles.optionInput, { flex: 1 }]}
                      value={row}
                      onChangeText={(t) => setOptionAt(i, t)}
                      onBlur={finishOption}
                      placeholder={`Option ${i + 1}`}
                      placeholderTextColor={colors.textTertiary}
                      editable={!saving}
                      maxLength={OPTION_MAX}
                    />
                    {optionRows.length > 2 ? (
                      <TouchableOpacity
                        disabled={saving}
                        onPress={() => removeOption(i)}
                        style={styles.iconBtn}
                        accessibilityLabel={`Remove option ${i + 1}`}
                        accessibilityState={{ disabled: saving }}
                      >
                        <IconClose size={20} color={colors.textSecondary} />
                      </TouchableOpacity>
                    ) : (
                      <View style={{ width: 36 }} />
                    )}
                  </View>
                ))}
                {kind === 'poll' && optionRows.length < POLL_OPTION_MAX ? (
                  <TouchableOpacity
                    disabled={saving}
                    onPress={addOption}
                    style={styles.addOptionBtn}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel="Add poll option"
                    accessibilityState={{ disabled: saving }}
                  >
                    <IconPlus size={20} color={colors.primary} />
                    <Text variant="label" color={colors.primary}>
                      Add option
                    </Text>
                  </TouchableOpacity>
                ) : null}
                {!optionsValidation.ok && filledOptions.length > 0 ? (
                  <InlineFeedback tone="error" message={optionsValidation.message} />
                ) : null}
              </View>
            </>
          ) : null}

          {needsFormatRule ? (
            <>
              <View style={styles.divider} />
              <View style={styles.sectionBlock}>
                <Text variant="label" color={colors.textSecondary} style={styles.sectionLabel}>
                  Answer format
                </Text>
                <Text variant="micro" color={colors.textTertiary} style={styles.sectionHint}>
                  Everyone&apos;s reply must follow this rule
                </Text>
                <View style={styles.ruleRow}>
                  {(
                    [
                      { key: 'exact_word_count' as const, label: 'Word count' },
                      { key: 'starts_with_letter' as const, label: 'Starts with letter' },
                    ] as const
                  ).map((r) => {
                    const active = formatRuleKind === r.key;
                    return (
                      <TouchableOpacity
                        key={r.key}
                        disabled={saving}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: active, disabled: saving }}
                        onPress={() => {
                          Haptics.selectionAsync();
                          setFormatRuleKind(r.key);
                        }}
                        style={[
                          styles.ruleChip,
                          {
                            borderColor: active ? colors.primary : colors.border,
                            backgroundColor: active ? colors.primaryLight : colors.surfaceMuted,
                          },
                        ]}
                      >
                        <Text
                          variant="micro"
                          color={active ? colors.primary : colors.textSecondary}
                          style={{ fontWeight: '700' }}
                        >
                          {r.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {formatRuleKind === 'starts_with_letter' ? (
                  <View style={styles.formatControl}>
                    <Text variant="bodySmall" color={colors.textSecondary}>
                      Must start with
                    </Text>
                    <AppTextInput
                      style={styles.letterInput}
                      value={formatLetter}
                      onChangeText={(t) => setFormatLetter(t.slice(0, 1))}
                      maxLength={1}
                      autoCapitalize="characters"
                      editable={!saving}
                    />
                  </View>
                ) : (
                  <View style={styles.formatControl}>
                    <Text variant="bodySmall" color={colors.textSecondary}>
                      Exactly
                    </Text>
                    <TouchableOpacity
                      disabled={saving}
                      style={styles.stepperBtn}
                      onPress={() =>
                        setFormatWordCount(
                          String(Math.max(1, parseInt(formatWordCount, 10) - 1 || 1)),
                        )
                      }
                      accessibilityLabel="Decrease word count"
                      accessibilityState={{ disabled: saving }}
                    >
                      <Text variant="headingMedium">−</Text>
                    </TouchableOpacity>
                    <Text variant="headingMedium" style={{ minWidth: 28, textAlign: 'center' }}>
                      {formatWordCount}
                    </Text>
                    <TouchableOpacity
                      disabled={saving}
                      style={styles.stepperBtn}
                      onPress={() =>
                        setFormatWordCount(
                          String(Math.min(20, (parseInt(formatWordCount, 10) || 1) + 1)),
                        )
                      }
                      accessibilityLabel="Increase word count"
                      accessibilityState={{ disabled: saving }}
                    >
                      <Text variant="headingMedium">+</Text>
                    </TouchableOpacity>
                    <Text variant="bodySmall" color={colors.textSecondary}>
                      words
                    </Text>
                  </View>
                )}
                {!formatValidation.ok && body.trim().length >= BODY_MIN ? (
                  <Text variant="bodySmall" color={colors.error} style={{ textAlign: 'center' }}>
                    {formatValidation.message}
                  </Text>
                ) : null}
              </View>
            </>
          ) : null}
        </Card>}

        {submitFeedback ? <InlineFeedback {...submitFeedback} /> : null}

        <Button
          onPress={() => void submit()}
          loading={saving}
          loadingLabel="Submitting idea…"
          disabled={!canSubmit}
          size="lg"
          fullWidth
        >
          {intent.uncertain ? 'Retry original idea' : 'Submit to pool'}
        </Button>

        <Card style={styles.tipCard}>
          <Text variant="bodySmall" color={colors.textSecondary} style={styles.tipText}>
            Earn the Pitch Perfect badge when you submit. If your idea is picked for a daily Doji,
            you&apos;ll unlock Spotlight.
          </Text>
        </Card>
      </AppKeyboardAwareScrollView>
    </SafeAreaView>
  );
}
