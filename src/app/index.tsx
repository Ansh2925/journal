import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { Journal } from '@/document/types';
import { CategoryTabs } from '@/library/CategoryTabs';
import { HomeBottomNav, HomeNavTab } from '@/library/HomeBottomNav';
import {
  SettingsProfileSection,
  SharedJournalsSection,
} from '@/library/HomeSubViews';
import { JournalActionSheet } from '@/library/JournalActionSheet';
import { JournalCard } from '@/library/JournalCoverCard';
import { NewJournalCard } from '@/library/NewJournalCard';
import {
  buildFriendCategoryTabs,
  filterJournals,
  getAccessibleJournals,
} from '@/library/journalFilters';
import { useAuthStore } from '@/store/useAuthStore';
import { useLibraryStore } from '@/store/useLibraryStore';
import { DIARY_THEME } from '@/theme/diaryTheme';

type GridCellItem =
  | { kind: 'new_journal'; key: string }
  | { kind: 'journal'; key: string; journal: Journal }
  | { kind: 'spacer'; key: string };

export default function HomeLibraryScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const authUser = useAuthStore((state) => state.user);
  const isAuthHydrated = useAuthStore((state) => state.isHydrated);
  const signOut = useAuthStore((state) => state.signOut);

  const journals = useLibraryStore((state) => state.journals);
  const assets = useLibraryStore((state) => state.assets);
  const userProfile = useLibraryStore((state) => state.userProfile);
  const isLoading = useLibraryStore((state) => state.isLoading);
  const initialized = useLibraryStore((state) => state.initialized);
  const error = useLibraryStore((state) => state.error);

  const loadLibrary = useLibraryStore((state) => state.loadLibrary);
  const updateProfile = useLibraryStore((state) => state.updateProfile);
  const renameJournal = useLibraryStore((state) => state.renameJournal);
  const duplicateJournal = useLibraryStore((state) => state.duplicateJournal);
  const updateJournalCollaborators = useLibraryStore(
    (state) => state.updateJournalCollaborators
  );
  const leaveSharedJournal = useLibraryStore(
    (state) => state.leaveSharedJournal
  );
  const removeJournal = useLibraryStore((state) => state.removeJournal);

  const [activeNavTab, setActiveNavTab] = useState<HomeNavTab>('journals');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionJournal, setActionJournal] = useState<Journal | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (authUser) {
        void loadLibrary();
      }
    }, [authUser, loadLibrary])
  );

  // Responsive grid columns: 2 mobile, 3 tablet, 4 desktop
  const numColumns = windowWidth >= 1024 ? 4 : windowWidth >= 680 ? 3 : 2;
  const maxContentWidth = windowWidth >= 1200 ? 1140 : windowWidth;

  const accessibleJournals = useMemo(
    () => getAccessibleJournals(journals, userProfile.id),
    [journals, userProfile.id]
  );

  const categoryTabs = useMemo(
    () => buildFriendCategoryTabs(accessibleJournals),
    [accessibleJournals]
  );

  const effectiveTabId = useMemo(() => {
    const exists = categoryTabs.some((t) => t.id === selectedCategoryId);
    return exists ? selectedCategoryId : 'all';
  }, [categoryTabs, selectedCategoryId]);

  const filteredJournals = useMemo(
    () =>
      filterJournals({
        journals,
        currentUserId: userProfile.id,
        selectedTabId: effectiveTabId,
        searchQuery,
      }),
    [effectiveTabId, journals, searchQuery, userProfile.id]
  );

  const sharedWithMeCount = useMemo(
    () => accessibleJournals.filter((j) => j.isSharedWithMe).length,
    [accessibleJournals]
  );

  const handleOpenJournal = useCallback((journal: Journal) => {
    router.push(`/journal/${journal.id}`);
  }, []);

  const handleCreateNew = useCallback(() => {
    router.push('/journal/create');
  }, []);

  const gridItems: GridCellItem[] = useMemo(() => {
    if (filteredJournals.length === 0 && (effectiveTabId !== 'all' || searchQuery.trim())) {
      return [];
    }

    const cells: GridCellItem[] = [];
    if (effectiveTabId === 'all' && !searchQuery.trim()) {
      cells.push({ kind: 'new_journal', key: '__new_journal__' });
    }
    for (const journal of filteredJournals) {
      cells.push({ kind: 'journal', key: journal.id, journal });
    }

    const remainder = cells.length % numColumns;
    if (remainder > 0 && cells.length > 0) {
      const missing = numColumns - remainder;
      for (let i = 0; i < missing; i++) {
        cells.push({ kind: 'spacer', key: `__spacer_${i}__` });
      }
    }
    return cells;
  }, [effectiveTabId, filteredJournals, numColumns, searchQuery]);

  const bottomNavReserve = 66 + Math.max(8, insets.bottom);

  if (!isAuthHydrated) {
    return <View style={{ flex: 1, backgroundColor: '#FFF9F2' }} />;
  }

  if (!authUser) {
    return <Redirect href="/auth" />;
  }

  const renderJournalsDashboard = () => {
    if (!initialized && isLoading) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#B58E76" />
          <Text style={styles.loadingText}>Opening your journals...</Text>
        </View>
      );
    }

    if (error && accessibleJournals.length === 0) {
      return (
        <View style={styles.emptyStateBox}>
          <Ionicons name="alert-circle-outline" size={38} color="#B84A4A" />
          <Text style={styles.emptyTitle}>Could not load your journals</Text>
          <Text style={styles.emptySubtitle}>{error}</Text>
          <Pressable
            onPress={() => void loadLibrary()}
            style={styles.emptyPrimaryBtn}
          >
            <Text style={styles.emptyPrimaryBtnText}>Retry</Text>
          </Pressable>
        </View>
      );
    }

    // Whole library empty state
    if (accessibleJournals.length === 0) {
      return (
        <View style={styles.emptyStateBox}>
          <View style={styles.emptyPreviewWrap}>
            <NewJournalCard onPress={handleCreateNew} />
          </View>
          <Text style={styles.emptyTitle}>Your journal journey starts here.</Text>
          <Text style={styles.emptySubtitle}>
            Keep memories, scrapbooks, stickers, and handwritten notes together in one
            quiet place.
          </Text>
          <Pressable
            onPress={handleCreateNew}
            style={({ pressed }) => [
              styles.emptyPrimaryBtn,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="add" size={18} color="#FFFFFF" />
            <Text style={styles.emptyPrimaryBtnText}>New Journal</Text>
          </Pressable>
        </View>
      );
    }

    // Empty search or selected friend state
    if (filteredJournals.length === 0) {
      const isSearchEmpty = searchQuery.trim().length > 0;
      return (
        <View style={styles.emptyStateBox}>
          <Ionicons
            name={isSearchEmpty ? 'search-outline' : 'people-outline'}
            size={36}
            color="#B58E76"
          />
          <Text style={styles.emptyTitle}>
            {isSearchEmpty
              ? 'No journals found.'
              : 'No journals shared by this person yet.'}
          </Text>
          {isSearchEmpty ? (
            <Pressable
              onPress={() => setSearchQuery('')}
              style={styles.emptySecondaryBtn}
            >
              <Text style={styles.emptySecondaryBtnText}>Clear Search</Text>
            </Pressable>
          ) : null}
        </View>
      );
    }

    return (
      <FlatList
        key={`journal-grid-${numColumns}`}
        data={gridItems}
        keyExtractor={(item) => item.key}
        numColumns={numColumns}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.gridContent,
          { paddingBottom: 108 },
        ]}
        columnWrapperStyle={styles.gridRow}
        renderItem={({ item }) => {
          if (item.kind === 'spacer') {
            return <View style={styles.gridCell} />;
          }
          if (item.kind === 'new_journal') {
            return (
              <View style={styles.gridCell}>
                <NewJournalCard onPress={handleCreateNew} />
              </View>
            );
          }
          return (
            <View style={styles.gridCell}>
              <JournalCard
                journal={item.journal}
                onPress={() => handleOpenJournal(item.journal)}
                onPressActions={() => setActionJournal(item.journal)}
              />
            </View>
          );
        }}
      />
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={[styles.responsiveShell, { maxWidth: maxContentWidth }]}>
        {/* Minimal Home Header */}
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.logoMark}>
              <Image
                source={require('../../assets/images/everpage-logo.png')}
                style={styles.logoImage}
                resizeMode="cover"
              />
            </View>
            <View>
              <Text style={styles.headerTitle}>
                {activeNavTab === 'shared'
                  ? 'Shared Journals'
                  : activeNavTab === 'settings'
                    ? 'Settings'
                    : 'My Journals'}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            {activeNavTab === 'journals' ? (
              <Pressable
                onPress={() => {
                  if (searchOpen) {
                    setSearchQuery('');
                    setSearchOpen(false);
                  } else {
                    setSearchOpen(true);
                  }
                }}
                accessibilityRole="button"
                accessibilityLabel="Search journals"
                style={({ pressed }) => [
                  styles.headerIconBtn,
                  searchOpen && styles.headerIconBtnActive,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name={searchOpen ? 'close' : 'search-outline'}
                  size={20}
                  color={DIARY_THEME.inkPrimary}
                />
              </Pressable>
            ) : null}

            <Pressable
              onPress={() =>
                setActiveNavTab((tab) =>
                  tab === 'settings' ? 'journals' : 'settings'
                )
              }
              accessibilityRole="button"
              accessibilityLabel="Profile and settings"
              style={({ pressed }) => [
                styles.profileChip,
                { backgroundColor: userProfile.avatarColor },
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.profileInitial}>
                {userProfile.displayName.slice(0, 1).toUpperCase()}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Expandable Journal Search Bar */}
        {activeNavTab === 'journals' && searchOpen ? (
          <View style={styles.searchBarWrap}>
            <Ionicons name="search-outline" size={17} color="#8A7E74" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus
              placeholder="Search by title, owner, or collaborator..."
              placeholderTextColor="#A59A90"
              style={styles.searchInput}
              returnKeyType="search"
            />
            {searchQuery.length > 0 ? (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color="#9E9187" />
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* Dynamic All + Friend Category Tabs */}
        {activeNavTab === 'journals' ? (
          <CategoryTabs
            tabs={categoryTabs}
            activeTabId={effectiveTabId}
            onSelectTab={setSelectedCategoryId}
          />
        ) : null}

        {/* Active Section Content */}
        <View style={styles.contentArea}>
          {activeNavTab === 'journals' ? (
            renderJournalsDashboard()
          ) : activeNavTab === 'shared' ? (
            <SharedJournalsSection
              journals={accessibleJournals}
              onOpenJournal={handleOpenJournal}
              onPressActions={setActionJournal}
            />
          ) : (
            <SettingsProfileSection
              key={`${authUser.id}-${userProfile.displayName}`}
              profile={{
                ...userProfile,
                displayName:
                  userProfile.id === authUser.id
                    ? userProfile.displayName
                    : authUser.fullName,
              }}
              userEmail={authUser.email}
              journalCount={accessibleJournals.length}
              assetCount={assets.length}
              onSaveProfile={async (nextProfile) => {
                await updateProfile({ ...nextProfile, id: authUser.id });
                useAuthStore.setState((state) =>
                  state.user
                    ? {
                        user: {
                          ...state.user,
                          fullName:
                            nextProfile.displayName.trim() ||
                            state.user.fullName,
                        },
                      }
                    : state
                );
              }}
              onOpenAssetLibrary={() => router.push('/assets')}
              onCreateJournal={handleCreateNew}
              onSignOut={async () => {
                setActiveNavTab('journals');
                await signOut();
              }}
            />
          )}
        </View>
      </View>

      {/* Floating Circular New Journal Button */}
      {activeNavTab === 'journals' ? (
        <Pressable
          onPress={handleCreateNew}
          accessibilityRole="button"
          accessibilityLabel="Create new journal"
          style={({ pressed }) => [
            styles.floatingPlusBtn,
            { bottom: bottomNavReserve + 16 },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="add" size={28} color="#FFFFFF" />
        </Pressable>
      ) : null}

      {/* Fixed Bottom Navigation */}
      <HomeBottomNav
        activeTab={activeNavTab}
        sharedBadgeCount={sharedWithMeCount}
        onSelectTab={setActiveNavTab}
        onPressCreate={handleCreateNew}
      />

      {/* Role-Aware Journal Card Actions Sheet */}
      <JournalActionSheet
        journal={actionJournal}
        currentUserId={userProfile.id}
        onClose={() => setActionJournal(null)}
        onOpen={handleOpenJournal}
        onRename={renameJournal}
        onChangeCover={(journal) =>
          router.push({
            pathname: '/journal/create',
            params: { journalId: journal.id },
          })
        }
        onSaveCollaborators={updateJournalCollaborators}
        onDuplicate={async (journalId) => {
          await duplicateJournal(journalId);
        }}
        onDelete={removeJournal}
        onLeave={leaveSharedJournal}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FBF8F5',
  },
  responsiveShell: {
    flex: 1,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoMark: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#F5B2C5',
    borderWidth: 1,
    borderColor: '#E7A2B6',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: 38,
    height: 38,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
    letterSpacing: -0.3,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F2EFEA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconBtnActive: {
    backgroundColor: '#FADCE7',
  },
  profileChip: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    shadowColor: '#3A281A',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  profileInitial: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  searchBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 18,
    marginBottom: 8,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9DFD6',
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: DIARY_THEME.inkPrimary,
  },
  contentArea: {
    flex: 1,
    paddingTop: 6,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    color: DIARY_THEME.inkMuted,
  },
  gridContent: {
    paddingHorizontal: 18,
    paddingTop: 8,
    gap: 14,
  },
  gridRow: {
    gap: 14,
  },
  gridCell: {
    flex: 1,
  },
  emptyStateBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
    paddingBottom: 60,
  },
  emptyPreviewWrap: {
    width: 148,
    height: 205,
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13.5,
    color: DIARY_THEME.inkMuted,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 320,
  },
  emptyPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#B58E76',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
    marginTop: 4,
    shadowColor: '#3A281A',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  emptyPrimaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptySecondaryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: '#EFEFEF',
  },
  emptySecondaryBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  floatingPlusBtn: {
    position: 'absolute',
    right: 20,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#F0A3BF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3A281A',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
    zIndex: 40,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
