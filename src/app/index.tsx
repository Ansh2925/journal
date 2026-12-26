import { Ionicons } from '@expo/vector-icons';
import { Href, Redirect, router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Image,
  Modal,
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
import { JoinJournalCard } from '@/collaboration/JoinJournalCard';
import { NotificationBell } from '@/collaboration/NotificationBell';
import { useJournalInvitations } from '@/hooks/useJournalInvitations';
import { useJournalNotifications } from '@/hooks/useJournalNotifications';
import { useJournals } from '@/hooks/useJournals';
import { Journal } from '@/document/types';
import { CategoryTabs } from '@/library/CategoryTabs';
import { HomeBottomNav, HomeNavTab } from '@/library/HomeBottomNav';
import { SharedJournalsSection } from '@/library/HomeSubViews';
import { JournalActionSheet } from '@/library/JournalActionSheet';
import { JournalCard } from '@/library/JournalCoverCard';
import { NewJournalCard } from '@/library/NewJournalCard';
import {
  buildFriendCategoryTabs,
  filterJournals,
  getAccessibleJournals,
  HomeJournalScope,
} from '@/library/journalFilters';
import { subscribeJournalLibraryRealtime } from '@/services/realtimeService';
import { useAuthStore } from '@/store/useAuthStore';
import { useLibraryStore } from '@/store/useLibraryStore';
import { DIARY_THEME } from '@/theme/diaryTheme';

type GridCellItem =
  | { kind: 'new_journal'; key: string }
  | { kind: 'journal'; key: string; journal: Journal }
  | { kind: 'spacer'; key: string };

const SCOPE_TABS: { id: HomeJournalScope; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'my', label: 'My Journals' },
  { id: 'shared', label: 'Shared With Me' },
];

export default function HomeLibraryScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const authUser = useAuthStore((state) => state.user);
  const isAuthHydrated = useAuthStore((state) => state.isHydrated);

  const {
    journals,
    isLoading,
    initialized,
    error,
    removeJournal,
  } = useJournals();
  const userProfile = useLibraryStore((state) => state.userProfile);

  const loadLibrary = useLibraryStore((state) => state.loadLibrary);
  const renameJournal = useLibraryStore((state) => state.renameJournal);
  const duplicateJournal = useLibraryStore((state) => state.duplicateJournal);
  const updateJournalCollaborators = useLibraryStore(
    (state) => state.updateJournalCollaborators
  );
  const shareJournalWithEmail = useLibraryStore(
    (state) => state.shareJournalWithEmail
  );
  const removeMemberFromJournal = useLibraryStore(
    (state) => state.removeMemberFromJournal
  );
  const leaveSharedJournal = useLibraryStore(
    (state) => state.leaveSharedJournal
  );

  const notifHook = useJournalNotifications(authUser?.id);
  const invHook = useJournalInvitations(authUser?.id, {
    onAccepted: () => {
      void loadLibrary();
    },
  });
  const refreshNotifs = notifHook.refresh;
  const refreshInvs = invHook.refresh;

  const [activeNavTab, setActiveNavTab] = useState<HomeNavTab>('journals');
  const [scope, setScope] = useState<HomeJournalScope>('all');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionJournal, setActionJournal] = useState<Journal | null>(null);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (authUser) {
        void loadLibrary();
        void refreshNotifs();
        void refreshInvs();
      }
    }, [authUser, loadLibrary, refreshInvs, refreshNotifs])
  );

  useEffect(() => {
    if (!authUser?.id) return;
    const unsub = subscribeJournalLibraryRealtime({
      userId: authUser.id,
      onSyncNeeded: () => {
        void loadLibrary();
      },
    });
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void loadLibrary();
      }
    });
    return () => {
      unsub();
      appStateSub.remove();
    };
  }, [authUser?.id, loadLibrary]);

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
        selectedTabId: scope === 'my' ? 'all' : effectiveTabId,
        searchQuery,
        scope,
      }),
    [effectiveTabId, journals, scope, searchQuery, userProfile.id]
  );

  const sharedWithMeCount = useMemo(
    () => accessibleJournals.filter((j) => j.isSharedWithMe).length,
    [accessibleJournals]
  );

  const badgeCount = Math.max(notifHook.unreadCount, invHook.pendingInboxCount);

  const handleOpenJournal = useCallback((journal: Journal) => {
    router.push(`/journal/${journal.id}`);
  }, []);

  const handleCreatePersonal = useCallback(() => {
    setCreateMenuOpen(false);
    router.push('/journal/create');
  }, []);

  const handleCreateShared = useCallback(() => {
    setCreateMenuOpen(false);
    router.push({
      pathname: '/journal/create',
      params: { visibility: 'shared' },
    });
  }, []);

  const gridItems: GridCellItem[] = useMemo(() => {
    if (
      filteredJournals.length === 0 &&
      (effectiveTabId !== 'all' || searchQuery.trim() || scope === 'shared')
    ) {
      return [];
    }

    const cells: GridCellItem[] = [];
    if (scope !== 'shared' && effectiveTabId === 'all' && !searchQuery.trim()) {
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
  }, [effectiveTabId, filteredJournals, numColumns, scope, searchQuery]);

  const bottomNavReserve = 66 + Math.max(8, insets.bottom);

  if (!isAuthHydrated) {
    return <View style={{ flex: 1, backgroundColor: '#FFF9F2' }} />;
  }

  if (!authUser) {
    return <Redirect href={'/auth' as Href} />;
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

    if (filteredJournals.length === 0) {
      const isSearchEmpty = searchQuery.trim().length > 0;
      if (isSearchEmpty) {
        return (
          <View style={styles.emptyStateBox}>
            <Ionicons name="search-outline" size={36} color="#B58E76" />
            <Text style={styles.emptyTitle}>No journals found.</Text>
            <Pressable
              onPress={() => setSearchQuery('')}
              style={styles.emptySecondaryBtn}
            >
              <Text style={styles.emptySecondaryBtnText}>Clear Search</Text>
            </Pressable>
          </View>
        );
      }

      if (scope === 'shared') {
        return (
          <View style={styles.emptyStateBox}>
            <Ionicons name="people-outline" size={38} color="#B58E76" />
            <Text style={styles.emptyTitle}>Shared With Me</Text>
            <Text style={styles.emptySubtitle}>
              Your shared memories start here. Join a journal using an invitation code.
            </Text>
            <Pressable
              onPress={() => router.push('/journal/join')}
              style={styles.emptyPrimaryBtn}
            >
              <Ionicons name="key-outline" size={16} color="#FFFFFF" />
              <Text style={styles.emptyPrimaryBtnText}>Join a Journal</Text>
            </Pressable>
          </View>
        );
      }

      if (scope === 'my' || accessibleJournals.length === 0) {
        return (
          <View style={styles.emptyStateBox}>
            <View style={styles.emptyPreviewWrap}>
              <NewJournalCard onPress={handleCreatePersonal} />
            </View>
            <Text style={styles.emptyTitle}>
              Your personal journals will appear here.
            </Text>
            <Text style={styles.emptySubtitle}>
              Keep memories, scrapbooks, stickers, and handwritten notes together in one quiet place.
            </Text>
            <Pressable
              onPress={() => setCreateMenuOpen(true)}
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
    }

    return (
      <FlatList
        key={`journal-grid-${numColumns}`}
        data={gridItems}
        keyExtractor={(item) => item.key}
        numColumns={numColumns}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.joinHeaderWrap}>
            <JoinJournalCard onPress={() => router.push('/journal/join')} />
          </View>
        }
        contentContainerStyle={[
          styles.gridContent,
          { paddingBottom: 112 },
        ]}
        columnWrapperStyle={styles.gridRow}
        renderItem={({ item }) => {
          if (item.kind === 'spacer') {
            return <View style={styles.gridCell} />;
          }
          if (item.kind === 'new_journal') {
            return (
              <View style={styles.gridCell}>
                <NewJournalCard onPress={() => setCreateMenuOpen(true)} />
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
        {/* Header: Everpage branding, Search, Notifications bell, Profile/Settings */}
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
                {activeNavTab === 'shared' ? 'Shared Journals' : 'Everpage'}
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

            <NotificationBell
              unreadCount={badgeCount}
              onPress={() => router.push('/notifications' as Href)}
            />

            <Pressable
              onPress={() => router.push('/settings')}
              accessibilityRole="button"
              accessibilityLabel="Profile and settings"
              style={({ pressed }) => [
                styles.profileChip,
                { backgroundColor: authUser.avatarColor },
                pressed && styles.pressed,
              ]}
            >
              {authUser.avatarUri ? (
                <Image
                  source={{ uri: authUser.avatarUri }}
                  style={styles.profileChipImage}
                  resizeMode="cover"
                />
              ) : (
                <Text style={styles.profileInitial}>
                  {(authUser.fullName || userProfile.displayName)
                    .slice(0, 1)
                    .toUpperCase()}
                </Text>
              )}
            </Pressable>
          </View>
        </View>

        {/* Expandable Search Bar */}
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

        {/* Main Scope Tabs: All / My Journals / Shared With Me */}
        {activeNavTab === 'journals' ? (
          <View style={styles.scopeBar}>
            {SCOPE_TABS.map((tab) => {
              const active = scope === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => {
                    setScope(tab.id);
                    if (tab.id === 'my') setSelectedCategoryId('all');
                  }}
                  style={[styles.scopeTab, active && styles.scopeTabActive]}
                >
                  <Text
                    style={[
                      styles.scopeTabText,
                      active && styles.scopeTabTextActive,
                    ]}
                  >
                    {tab.label}
                    {tab.id === 'shared' && sharedWithMeCount > 0
                      ? ` (${sharedWithMeCount})`
                      : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {/* Friend-based Filter Pills (preserved when shared friends exist) */}
        {activeNavTab === 'journals' &&
          scope !== 'my' &&
          categoryTabs.length > 1 ? (
          <CategoryTabs
            tabs={categoryTabs}
            activeTabId={effectiveTabId}
            onSelectTab={setSelectedCategoryId}
          />
        ) : null}

        {/* Active Section Content */}
        <View style={styles.contentArea}>
          {activeNavTab === 'shared' ? (
            <SharedJournalsSection
              journals={accessibleJournals}
              onOpenJournal={handleOpenJournal}
              onPressActions={setActionJournal}
            />
          ) : (
            renderJournalsDashboard()
          )}
        </View>
      </View>

      {/* Floating Circular New Journal Button */}
      {activeNavTab === 'journals' ? (
        <Pressable
          onPress={() => setCreateMenuOpen(true)}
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
        onSelectTab={(tab) => {
          if (tab === 'settings') {
            router.push('/settings');
          } else {
            setActiveNavTab(tab);
          }
        }}
        onPressCreate={() => setCreateMenuOpen(true)}
      />

      {/* Create Personal / Shared Choice Sheet */}
      <Modal
        visible={createMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCreateMenuOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setCreateMenuOpen(false)}
        >
          <Pressable
            style={styles.createSheet}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={styles.createSheetTitle}>Create a Journal</Text>
            <Pressable
              style={styles.createOption}
              onPress={handleCreatePersonal}
            >
              <View style={styles.createIconCircle}>
                <Ionicons name="book-outline" size={20} color="#C26D53" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.createOptionTitle}>Personal Journal</Text>
                <Text style={styles.createOptionSub}>
                  Private notebook just for you
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#B58E76" />
            </Pressable>

            <Pressable
              style={styles.createOption}
              onPress={handleCreateShared}
            >
              <View style={[styles.createIconCircle, { backgroundColor: '#FADCE7' }]}>
                <Ionicons name="people-outline" size={20} color="#A64B6B" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.createOptionTitle}>Shared Journal</Text>
                <Text style={styles.createOptionSub}>
                  Generates a 6-character code to collaborate
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#B58E76" />
            </Pressable>

            <Pressable
              style={styles.createOption}
              onPress={() => {
                setCreateMenuOpen(false);
                router.push('/journal/join');
              }}
            >
              <View style={[styles.createIconCircle, { backgroundColor: '#ECEEEB' }]}>
                <Ionicons name="key-outline" size={20} color="#5B6E59" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.createOptionTitle}>Join with Code</Text>
                <Text style={styles.createOptionSub}>
                  Enter a friend&apos;s 6-character invitation code
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#B58E76" />
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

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
        onOpenSharing={(journal) =>
          router.push(`/journal/share?journalId=${journal.id}`)
        }
        onSaveCollaborators={updateJournalCollaborators}
        onInviteByEmail={shareJournalWithEmail}
        onRemoveMember={removeMemberFromJournal}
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
    gap: 8,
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
    overflow: 'hidden',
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
  profileChipImage: {
    width: 34,
    height: 34,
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
  scopeBar: {
    flexDirection: 'row',
    paddingHorizontal: 18,
    gap: 8,
    paddingBottom: 6,
  },
  scopeTab: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#EFEBE5',
    borderWidth: 1,
    borderColor: '#E6DFD6',
  },
  scopeTabActive: {
    backgroundColor: '#C26D53',
    borderColor: '#C26D53',
  },
  scopeTabText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#736559',
  },
  scopeTabTextActive: {
    color: '#FFFFFF',
  },
  joinHeaderWrap: {
    marginHorizontal: -18,
    marginBottom: 12,
  },
  contentArea: {
    flex: 1,
    paddingTop: 4,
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
    backgroundColor: '#C26D53',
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(38, 28, 20, 0.42)',
    justifyContent: 'flex-end',
  },
  createSheet: {
    backgroundColor: '#FFFDF9',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 30,
    gap: 10,
  },
  createSheetTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: DIARY_THEME.inkPrimary,
    marginBottom: 4,
  },
  createOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE2D6',
  },
  createIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FCEEE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createOptionTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  createOptionSub: {
    fontSize: 12,
    color: DIARY_THEME.inkMuted,
    marginTop: 2,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
