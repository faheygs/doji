import { useMemo, useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  Spacing,
  Radius,
  webScrollParentStyle,
  ACCENT_THEME_CATALOG,
  DEFAULT_ACCENT_THEME,
  type AccentThemeKey,
} from '@/constants/theme';
import { useTheme } from '@/contexts/ThemeContext';
import { TAB_SCREEN_SAFE_AREA_EDGES } from '@/lib/safeAreaLayout';
import { Text } from '@/components/ui/Text';
import { IconChevronLeft } from '@/components/icons/Icons';
import { useAuthStore } from '@/stores/useAuthStore';
import { useOwnedShopItems, useEquipShopItem, isShopItemOwned } from '@/hooks/useShop';
import { goBackWithOptionalReturn, hrefWithReturnTo } from '@/lib/navigationReturn';
import { useNavigationOrigin } from '@/contexts/NavigationOriginContext';
import { ProfileSaveRecovery } from '@/components/profile/ProfileSaveRecovery';
import { InlineFeedback } from '@/components/ui/InlineFeedback';

export default function AppearanceScreen() {
  const router = useRouter();
  const navigationOrigin = useNavigationOrigin();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const { colors, isDark, setPreference, accentTheme, setAccentTheme } = useTheme();
  const userId = useAuthStore((s) => s.session?.user?.id);
  const saveState = useAuthStore((s) => s.profileSaveState);
  const blocked = Boolean(saveState && saveState !== 'idle');
  const [saveError, setSaveError] = useState('');
  const { data: owned = [] } = useOwnedShopItems(userId);
  const equip = useEquipShopItem();

  const selectableThemes = useMemo(() => {
    const defaultTheme = ACCENT_THEME_CATALOG[DEFAULT_ACCENT_THEME];
    const purchased = Object.values(ACCENT_THEME_CATALOG).filter(
      (t) => t.key !== DEFAULT_ACCENT_THEME && isShopItemOwned(owned, t.key),
    );
    return [defaultTheme, ...purchased];
  }, [owned]);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: { flex: 1, backgroundColor: colors.background },
        header: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: Spacing.md,
          paddingHorizontal: Spacing.lg,
          paddingVertical: Spacing.sm,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.border,
        },
        group: {
          marginHorizontal: Spacing.lg,
          marginTop: Spacing.lg,
          backgroundColor: colors.surfaceElevated,
          borderRadius: Radius.lg,
          borderWidth: 1,
          borderColor: colors.border,
          overflow: 'hidden',
        },
        row: {
          flexDirection: 'row',
          alignItems: 'center',
          padding: Spacing.md,
          gap: Spacing.md,
        },
        themeGrid: {
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: Spacing.md,
          paddingHorizontal: Spacing.lg,
          marginTop: Spacing.md,
        },
        swatch: {
          width: 56,
          height: 56,
          borderRadius: Radius.md,
          alignItems: 'center',
          justifyContent: 'center',
        },
        shopLink: {
          marginHorizontal: Spacing.lg,
          marginTop: Spacing.lg,
          padding: Spacing.md,
          borderRadius: Radius.md,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
        },
      }),
    [colors],
  );

  const handleThemeToggle = useCallback(
    (value: boolean) => {
      if (blocked) return;
      setSaveError('');
      Haptics.selectionAsync();
      void setPreference(value ? 'dark' : 'light').catch(() => setSaveError('Could not confirm your appearance change.'));
    },
    [setPreference, blocked],
  );

  const handleAccent = useCallback(
    (key: AccentThemeKey) => {
      if (blocked) return;
      setSaveError('');
      Haptics.selectionAsync();
      if (key === DEFAULT_ACCENT_THEME) {
        void setAccentTheme(key).catch(() => setSaveError('Could not confirm your appearance change.'));
      } else if (isShopItemOwned(owned, key)) {
        // The equip RPC owns cosmetic authorization and the optimistic profile
        // patch; do not issue a second profile command for the same choice.
        void equip.mutateAsync(key).catch(() => setSaveError('Could not confirm your appearance change. Check your connection and current appearance before trying again.'));
      }
    },
    [setAccentTheme, equip, owned, blocked],
  );

  return (
    <SafeAreaView
      edges={TAB_SCREEN_SAFE_AREA_EDGES}
      style={[styles.container, webScrollParentStyle]}
    >
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => goBackWithOptionalReturn(router, returnTo, '/(app)/(tabs)/profile')}
          hitSlop={12}
          accessibilityLabel="Back"
        >
          <IconChevronLeft size={24} color={colors.text} />
        </TouchableOpacity>
        <Text variant="heading">Appearance</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: Spacing.xxl }}>
        {saveError ? <InlineFeedback message={saveError} /> : null}
        <ProfileSaveRecovery onSaved={() => setSaveError('')} />
        <View style={styles.group}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text variant="body" style={{ fontWeight: '600' }}>
                Dark mode
              </Text>
              <Text variant="micro" color={colors.textTertiary}>
                Use dark background
              </Text>
            </View>
            <Switch
              disabled={blocked}
              value={isDark}
              onValueChange={handleThemeToggle}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>
        </View>

        <Text
          variant="label"
          color={colors.textTertiary}
          style={{ marginLeft: Spacing.lg, marginTop: Spacing.lg }}
        >
          ACCENT COLOR
        </Text>
        <View style={styles.themeGrid}>
          {selectableThemes.map((theme) => {
            const active = accentTheme === theme.key;
            const isDefault = theme.key === DEFAULT_ACCENT_THEME;
            return (
              <TouchableOpacity
                key={theme.key}
                disabled={blocked}
                onPress={() => handleAccent(theme.key)}
                style={{ alignItems: 'center', gap: 6, width: 68 }}
              >
                <View
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: theme.color,
                      borderWidth: active ? 3 : 0,
                      borderColor: colors.text,
                    },
                  ]}
                />
                <Text variant="micro" color={colors.textTertiary} style={{ textAlign: 'center' }}>
                  {theme.name}
                </Text>
                {isDefault ? (
                  <Text variant="micro" color={colors.textTertiary}>
                    Default
                  </Text>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>

        {selectableThemes.length === 1 ? (
          <Text
            variant="body"
            color={colors.textSecondary}
            style={{ marginHorizontal: Spacing.lg, marginTop: Spacing.md }}
          >
            Buy accent themes in the Shop to unlock more colors.
          </Text>
        ) : null}

        <TouchableOpacity
          style={styles.shopLink}
          onPress={() => router.push(hrefWithReturnTo('/(app)/profile/shop', navigationOrigin))}
        >
          <Text
            variant="body"
            color={colors.primary}
            style={{ fontWeight: '600', textAlign: 'center' }}
          >
            Browse more themes in the Shop →
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
