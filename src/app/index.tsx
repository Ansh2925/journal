import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { JournalCoverCard } from '@/library/JournalCoverCard';
import { useLibraryStore } from '@/store/useLibraryStore';
import { DIARY_THEME } from '@/theme/diaryTheme';

export default function HomeLibraryScreen() {
  const journals = useLibraryStore((state) => state.journals);
  const isLoading = useLibraryStore((state) => state.isLoading);
  const initialized = useLibraryStore((state) => state.initialized);
  const loadLibrary = useLibraryStore((state) => state.loadLibrary);

  useFocusEffect(
    useCallback(() => {
      void loadLibrary();
    }, [loadLibrary])
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>Personal Shelf</Text>
          <Text style={styles.screenTitle}>My Journals</Text>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push('/assets')}
            style={({ pressed }) => [styles.iconPill, pressed && styles.pressed]}
          >
            <Ionicons name="sparkles-outline" size={18} color={DIARY_THEME.inkPrimary} />
            <Text style={styles.iconPillText}>Assets</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/journal/create')}
            style={({ pressed }) => [styles.createPill, pressed && styles.pressed]}
          >
            <Ionicons name="add" size={18} color="#FFFDF8" />
            <Text style={styles.createPillText}>New</Text>
          </Pressable>
        </View>
      </View>

      {!initialized && isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={DIARY_THEME.accentTerracotta} />
          <Text style={styles.loadingText}>Opening your bookshelf...</Text>
        </View>
      ) : journals.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyBookMock}>
            <View style={styles.emptySpine} />
            <Ionicons name="book-outline" size={44} color={DIARY_THEME.accentTerracotta} />
            <Text style={styles.emptyCoverLabel}>Diary</Text>
          </View>

          <Text style={styles.emptyTitle}>Your shelf is waiting</Text>
          <Text style={styles.emptyBody}>
            Start your first physical-style diary or scrapbook. Pick a tactile cover, choose
            your favorite paper, and capture memories offline.
          </Text>

          <Pressable
            onPress={() => router.push('/journal/create')}
            style={({ pressed }) => [styles.emptyCta, pressed && styles.pressed]}
          >
            <Ionicons name="add-circle-outline" size={20} color="#FFFDF8" />
            <Text style={styles.emptyCtaText}>Create Your First Journal</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={journals}
          keyExtractor={(item) => item.id}
          numColumns={2}
          contentContainerStyle={styles.gridContent}
          columnWrapperStyle={styles.gridRow}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <View style={styles.gridItem}>
              <JournalCoverCard
                journal={item}
                onPress={() => router.push(`/journal/${item.id}`)}
                onPressSettings={() =>
                  router.push({
                    pathname: '/journal/create',
                    params: { journalId: item.id },
                  })
                }
              />
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: DIARY_THEME.bgDesk,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: DIARY_THEME.inkMuted,
  },
  screenTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
  },
  iconPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  createPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: DIARY_THEME.accentTerracotta,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  createPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFDF8',
  },
  pressed: {
    opacity: 0.85,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: DIARY_THEME.inkSecondary,
  },
  gridContent: {
    paddingHorizontal: 18,
    paddingBottom: 32,
  },
  gridRow: {
    gap: 16,
    marginBottom: 18,
  },
  gridItem: {
    flex: 1,
    maxWidth: '50%',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingBottom: 40,
  },
  emptyBookMock: {
    width: 136,
    height: 176,
    backgroundColor: '#EFE6D5',
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderStrong,
    shadowColor: DIARY_THEME.shadowColor,
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
    overflow: 'hidden',
  },
  emptySpine: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 12,
    backgroundColor: '#C8A97E',
  },
  emptyCoverLabel: {
    marginTop: 8,
    fontSize: 15,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
    textAlign: 'center',
  },
  emptyBody: {
    marginTop: 10,
    fontSize: 15,
    lineHeight: 22,
    color: DIARY_THEME.inkSecondary,
    textAlign: 'center',
  },
  emptyCta: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: DIARY_THEME.accentTerracotta,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 999,
  },
  emptyCtaText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFDF8',
  },
});
