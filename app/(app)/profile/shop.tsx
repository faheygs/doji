import { useMemo, useState, useCallback, useRef } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Spacing, Radius, webScrollParentStyle, DEFAULT_ACCENT_THEME } from '@/constants/theme';
import { useTheme } from '@/contexts/ThemeContext';
import { TAB_SCREEN_SAFE_AREA_EDGES } from '@/lib/safeAreaLayout';
import { Text } from '@/components/ui/Text';
import { ShopSkeleton } from '@/components/ui/LoadingSkeletons';
import { SkeletonSwap } from '@/components/ui/SkeletonSwap';
import { IconChevronLeft } from '@/components/icons/Icons';
import { LiveSparksPill } from '@/components/economy/SparksPill';
import { PurchaseConfirmSheet } from '@/components/economy/PurchaseConfirmSheet';
import { ShopCatalogCard } from '@/components/economy/ShopCatalogCard';
import { SparkPriceTag } from '@/components/economy/SparkPriceTag';
import { useSparksBalance } from '@/hooks/useSparks';
import {
  useShopCatalog,
  useOwnedShopItems,
  usePurchaseShopItem,
  useEquipShopItem,
  isShopItemOwned,
} from '@/hooks/useShop';
import { useAuthStore } from '@/stores/useAuthStore';
import { actionFailureMessage } from '@/lib/actionFeedback';
import { TITLE_CATALOG } from '@/lib/cosmetics';
import { goBackWithOptionalReturn } from '@/lib/navigationReturn';
import type { ShopItem } from '@/types/database';
import { InlineFeedback } from '@/components/ui/InlineFeedback';
import { ReadFailureFeedback } from '@/components/ui/ReadFailureFeedback';
import { PausedReadFeedback } from '@/components/ui/PausedReadFeedback';
import { canKeepQueryDataOnError } from '@/lib/queryDisplayState';

export default function ShopScreen() {
  const router = useRouter();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const { colors, accentTheme: activeAccent } = useTheme();
  const sparks = useSparksBalance();
  const userId = useAuthStore((s) => s.session?.user?.id);
  const profile = useAuthStore((s) => s.profile);
  const catalogQuery = useShopCatalog();
  const ownedQuery = useOwnedShopItems(userId);
  const { data: catalog = [] } = catalogQuery;
  const { data: owned = [] } = ownedQuery;
  const readError = catalogQuery.error || ownedQuery.error;
  const blockingShopRead = catalogQuery.data === undefined || ownedQuery.data === undefined ||
    Boolean(catalogQuery.error && !canKeepQueryDataOnError(catalogQuery.data, catalogQuery.error)) ||
    Boolean(ownedQuery.error && !canKeepQueryDataOnError(ownedQuery.data, ownedQuery.error));
  const isLoading = (catalogQuery.isLoading || ownedQuery.isLoading) && !readError;
  const purchase = usePurchaseShopItem();
  const equip = useEquipShopItem();
  const [confirmItem, setConfirmItem] = useState<ShopItem | null>(null);
  const [shopError, setShopError] = useState('');
  const [purchaseError, setPurchaseError] = useState('');
  const purchaseLock = useRef(false);

  const themes = catalog.filter((i) => i.kind === 'theme' && i.key !== DEFAULT_ACCENT_THEME);
  const borders = catalog.filter((i) => i.kind === 'border');
  const titles = catalog.filter((i) => i.kind === 'title');

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: { flex: 1, backgroundColor: colors.background },
        header: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: Spacing.lg,
          paddingVertical: Spacing.sm,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.border,
        },
        intro: {
          margin: Spacing.md,
          padding: Spacing.lg,
          borderRadius: Radius.xl,
          backgroundColor: colors.surfaceElevated,
          borderWidth: 1,
          borderColor: colors.border,
          gap: Spacing.xs,
        },
        section: { paddingHorizontal: Spacing.md, marginTop: Spacing.lg, gap: Spacing.md },
        sectionHeading: { gap: 3 },
        catalogGrid: {
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          rowGap: Spacing.md,
        },
        titleList: { gap: Spacing.sm },
        titleRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: Spacing.md,
          padding: Spacing.md,
          backgroundColor: colors.surface,
          borderRadius: Radius.lg,
          borderWidth: 1,
          borderColor: colors.border,
        },
        titleRowEquipped: {
          borderColor: colors.primary,
        },
        titleBadge: {
          alignSelf: 'flex-start',
          paddingHorizontal: Spacing.sm,
          paddingVertical: 4,
          borderRadius: Radius.full,
          borderWidth: 1,
          borderColor: colors.primary,
          backgroundColor: colors.surfaceElevated,
        },
      }),
    [colors],
  );

  const handleBack = useCallback(() => {
    goBackWithOptionalReturn(router, returnTo, '/(app)/(tabs)/profile');
  }, [router, returnTo]);

  const handleItemPress = useCallback(
    (item: ShopItem) => {
      if (blockingShopRead) return;
      Haptics.selectionAsync();
      setShopError('');
      setPurchaseError('');
      const ownedItem = isShopItemOwned(owned, item.key);
      if (ownedItem) {
        void equip.mutateAsync(item.key).catch(() => {
          setShopError('Could not equip that item. Try again.');
        });
        return;
      }
      setConfirmItem(item);
    },
    [owned, equip, blockingShopRead],
  );

  const handlePurchase = async () => {
    if (!confirmItem || blockingShopRead || purchaseLock.current) return;
    purchaseLock.current = true;
    setPurchaseError('');
    try {
      await purchase.mutateAsync(confirmItem.key);
      setConfirmItem(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      setPurchaseError(actionFailureMessage('Purchase', error));
    } finally { purchaseLock.current = false; }
  };

  const titleTagline = (item: ShopItem) =>
    TITLE_CATALOG[item.key]?.tagline ?? (item.metadata?.tagline as string | undefined);

  return (
    <SafeAreaView
      edges={TAB_SCREEN_SAFE_AREA_EDGES}
      style={[styles.container, webScrollParentStyle]}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} hitSlop={12} accessibilityLabel="Back">
          <IconChevronLeft size={24} color={colors.text} />
        </TouchableOpacity>
        <Text variant="heading">Shop</Text>
        <LiveSparksPill />
      </View>

      <SkeletonSwap loading={isLoading} skeleton={<ShopSkeleton />}>
        <ScrollView
          contentContainerStyle={{ paddingBottom: Spacing.xxl }}
          showsVerticalScrollIndicator={false}
        >
          <PausedReadFeedback paused={catalogQuery.isPaused || ownedQuery.isPaused} subject="the shop and your owned items" />
          {readError ? <ReadFailureFeedback
            message={blockingShopRead ? 'Could not load the shop and your owned items. Please try again.' : 'Could not refresh the shop. Previously loaded items are shown.'}
            retrying={catalogQuery.isFetching || ownedQuery.isFetching}
            onRetry={() => {
              if (catalogQuery.error) void catalogQuery.refetch({ cancelRefetch: false });
              if (ownedQuery.error) void ownedQuery.refetch({ cancelRefetch: false });
            }} /> : null}
          {shopError ? (
            <InlineFeedback
              message={shopError}
              style={{ marginHorizontal: Spacing.md, marginTop: Spacing.md }}
            />
          ) : null}
          {!blockingShopRead ? <>
          <View style={styles.intro}>
            <Text variant="headingLarge">Make Doji yours</Text>
            <Text variant="body" color={colors.textSecondary} style={{ lineHeight: 21 }}>
              Spend Sparks once, then switch owned themes, frames, and titles whenever you want.
            </Text>
          </View>
          <View style={styles.section}>
            <View style={styles.sectionHeading}>
              <Text variant="heading">Accent themes</Text>
              <Text variant="micro" color={colors.textTertiary}>
                Changes buttons, highlights, and key moments.
              </Text>
            </View>
            <View style={styles.catalogGrid}>
              {themes.map((item) => {
                const ownedItem = isShopItemOwned(owned, item.key);
                const active = activeAccent === item.key;
                return (
                  <ShopCatalogCard
                    key={item.key}
                    item={item}
                    profile={profile}
                    owned={ownedItem}
                    equipped={active}
                    onPress={() => handleItemPress(item)}
                  />
                );
              })}
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeading}>
              <Text variant="heading">Avatar frames</Text>
              <Text variant="micro" color={colors.textTertiary}>
                Shown everywhere your avatar appears.
              </Text>
            </View>
            <View style={styles.catalogGrid}>
              {borders.map((item) => {
                const ownedItem = isShopItemOwned(owned, item.key);
                const equipped = profile?.equipped_border_key === item.key;
                return (
                  <ShopCatalogCard
                    key={item.key}
                    item={item}
                    profile={profile}
                    owned={ownedItem}
                    equipped={equipped}
                    onPress={() => handleItemPress(item)}
                  />
                );
              })}
            </View>
          </View>

          <View style={styles.section}>
            <Text variant="heading">Titles</Text>
            <View style={styles.titleList}>
              {titles.map((item) => {
                const ownedItem = isShopItemOwned(owned, item.key);
                const label = TITLE_CATALOG[item.key]?.label ?? item.name;
                const tagline = titleTagline(item);
                const equipped = profile?.equipped_title_key === item.key;
                return (
                  <TouchableOpacity
                    key={item.key}
                    style={[styles.titleRow, equipped ? styles.titleRowEquipped : null]}
                    onPress={() => handleItemPress(item)}
                    activeOpacity={0.85}
                  >
                    <View style={{ flex: 1, gap: Spacing.sm }}>
                      <View style={styles.titleBadge}>
                        <Text variant="micro" color={colors.primary} style={{ fontWeight: '700' }}>
                          {label}
                        </Text>
                      </View>
                      {tagline ? (
                        <Text variant="body" color={colors.textSecondary}>
                          {tagline}
                        </Text>
                      ) : null}
                    </View>
                    {ownedItem ? (
                      equipped ? (
                        <Text variant="micro" color={colors.primary}>
                          Equipped
                        </Text>
                      ) : (
                        <Text variant="micro" color={colors.success}>
                          Owned
                        </Text>
                      )
                    ) : (
                      <SparkPriceTag price={item.price} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
          </> : null}
        </ScrollView>
      </SkeletonSwap>

      <PurchaseConfirmSheet
        visible={!!confirmItem && !blockingShopRead}
        item={confirmItem}
        profile={profile}
        sparksBalance={sparks}
        onConfirm={handlePurchase}
        onClose={() => setConfirmItem(null)}
        loading={purchase.isPending}
        error={purchaseError}
      />
    </SafeAreaView>
  );
}
