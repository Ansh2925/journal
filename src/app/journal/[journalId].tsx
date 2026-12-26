import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SkiaPagePreview } from '@/canvas/SkiaPagePreview';
import { preloadJournalAssets } from '@/canvas/useSkiaImageMap';
import { SharedJournalBadge } from '@/collaboration/SharedJournalBadge';
import { LOGICAL_PAGE_DIMENSIONS } from '@/document/constants';
import { PAGE_TEMPLATES } from '@/document/templates';
import { LocalAsset } from '@/document/types';
import { useAppFonts } from '@/fonts/fontRegistry';
import { JournalCoverArtwork } from '@/library/JournalCoverArtwork';
import { subscribeCollaborationRealtime } from '@/services/realtimeService';
import { useAuthStore } from '@/store/useAuthStore';
import { useLibraryStore } from '@/store/useLibraryStore';
import { DIARY_THEME } from '@/theme/diaryTheme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function JournalPageViewerScreen() {
  const { journalId } = useLocalSearchParams<{ journalId: string }>();
  const fontsReady = useAppFonts();

  const journals = useLibraryStore((state) => state.journals);
  const pagesByJournal = useLibraryStore((state) => state.pagesByJournal);
  const assets = useLibraryStore((state) => state.assets);
  const refreshJournal = useLibraryStore((state) => state.refreshJournal);
  const loadJournalPages = useLibraryStore((state) => state.loadJournalPages);
  const loadAssets = useLibraryStore((state) => state.loadAssets);
  const createPageInJournal = useLibraryStore(
    (state) => state.createPageInJournal
  );
  const removePage = useLibraryStore((state) => state.removePage);

  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);

  const authUser = useAuthStore((state) => state.user);
  const journal = journals.find((item) => item.id === journalId);
  const pages = useMemo(
    () => (journalId ? pagesByJournal[journalId] ?? [] : []),
    [journalId, pagesByJournal]
  );
  const isOwner = Boolean(
    journal && (!journal.isSharedWithMe || journal.ownerId === authUser?.id)
  );
  const canEdit = Boolean(
    isOwner ||
      (journal?.currentUserRole === 'editor' &&
        (journal?.permissions?.canEdit ?? true))
  );
  const isViewer = Boolean(journal && !canEdit);

  useEffect(() => {
    if (!journalId || !authUser?.id) return;
    return subscribeCollaborationRealtime({
      userId: authUser.id,
      journalId,
      onMembershipChange: () => {
        void refreshJournal(journalId);
      },
    });
  }, [authUser?.id, journalId, refreshJournal]);

  const assetsById = useMemo(() => {
    const map: Record<string, LocalAsset> = {};
    for (const asset of assets) {
      map[asset.id] = asset;
    }
    return map;
  }, [assets]);

  useFocusEffect(
    useCallback(() => {
      if (!journalId) return;
      let active = true;
      (async () => {
        setLoading(true);
        await Promise.all([
          refreshJournal(journalId),
          loadJournalPages(journalId),
          loadAssets(),
        ]);
        if (active) setLoading(false);
      })();
      return () => {
        active = false;
      };
    }, [journalId, loadAssets, loadJournalPages, refreshJournal])
  );

  const pageCardWidth = Math.min(SCREEN_WIDTH - 48, 360);
  const pageCardHeight = Math.round(
    pageCardWidth * (LOGICAL_PAGE_DIMENSIONS.height / LOGICAL_PAGE_DIMENSIONS.width)
  );

  const currentPage = pages[activeIndex] ?? pages[0];

  useEffect(() => {
    if (pages.length === 0) return;
    return preloadJournalAssets(pages, assetsById, {
      priorityPageIndex: activeIndex,
      maxPages: 5,
    });
  }, [activeIndex, assetsById, pages]);

  async function handleAddPage(templateId?: string) {
    if (!journalId) return;
    setShowTemplatePicker(false);
    const created = await createPageInJournal(journalId, templateId);
    router.push(`/editor/${created.id}`);
  }

  function handleDeleteCurrentPage() {
    if (!journalId || !currentPage) return;
    Alert.alert(
      'Delete Page?',
      `Remove "${currentPage.title}" from this journal?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await removePage(journalId, currentPage.id);
            setActiveIndex((prev) => Math.max(0, prev - 1));
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top navigation bar */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.circleBtn}>
          <Ionicons name="chevron-back" size={22} color={DIARY_THEME.inkPrimary} />
        </Pressable>

        <Pressable
          onPress={() =>
            router.push({
              pathname: '/journal/create',
              params: { journalId },
            })
          }
          style={styles.titleBlock}
        >
          {journal ? (
            <JournalCoverArtwork
              coverId={journal.coverId}
              coverType={journal.coverType}
              coverImageUri={journal.coverImageUri}
              coverColor={journal.coverColor}
              style={styles.headerMiniCover}
            >
              <View
                style={[
                  styles.headerMiniSpine,
                  { backgroundColor: journal.accentColor },
                ]}
              />
            </JournalCoverArtwork>
          ) : null}
          <View style={styles.titleTextWrap}>
            <Text numberOfLines={1} style={styles.journalTitle}>
              {journal?.title ?? 'Journal'}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <Text style={styles.pageCounter}>
                {pages.length === 0
                  ? 'No pages yet'
                  : `Page ${Math.min(activeIndex + 1, pages.length)} of ${pages.length}`}
              </Text>
              {journal?.visibility === 'shared' || journal?.isSharedWithMe ? (
                <SharedJournalBadge
                  compact
                  variant={
                    isViewer
                      ? 'viewer'
                      : isOwner
                        ? 'shared'
                        : 'editor'
                  }
                  label={
                    isViewer
                      ? 'View only'
                      : isOwner
                        ? 'Shared'
                        : 'Editor'
                  }
                />
              ) : null}
            </View>
          </View>
        </Pressable>

        <View style={styles.rightActions}>
          <Pressable
            onPress={() =>
              router.push(`/journal/share?journalId=${journalId}`)
            }
            accessibilityRole="button"
            accessibilityLabel="Sharing and members"
            style={styles.circleBtn}
          >
            <Ionicons
              name="people-outline"
              size={19}
              color={DIARY_THEME.inkPrimary}
            />
          </Pressable>
          {isOwner ? (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/journal/create',
                  params: { journalId },
                })
              }
              style={styles.circleBtn}
            >
              <Ionicons
                name="settings-outline"
                size={19}
                color={DIARY_THEME.inkPrimary}
              />
            </Pressable>
          ) : null}
        </View>
      </View>

      {(loading && pages.length === 0) || !fontsReady ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={DIARY_THEME.accentTerracotta} />
        </View>
      ) : pages.length === 0 ? (
        <View style={styles.emptyPages}>
          <Ionicons
            name="document-text-outline"
            size={42}
            color={DIARY_THEME.accentTerracotta}
          />
          <Text style={styles.emptyTitle}>This journal is empty</Text>
          <Text style={styles.emptyBody}>
            Add your first cream, grid, or starry page and start decorating.
          </Text>
          <Pressable
            onPress={() => setShowTemplatePicker(true)}
            style={styles.primaryBtn}
          >
            <Ionicons name="add" size={20} color="#FFFDF8" />
            <Text style={styles.primaryBtnText}>Add First Page</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.viewerBody}>
          <FlatList
            data={pages}
            keyExtractor={(item) => item.id}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            snapToAlignment="center"
            decelerationRate="fast"
            onMomentumScrollEnd={(event) => {
              const offset = event.nativeEvent.contentOffset.x;
              const idx = Math.round(offset / SCREEN_WIDTH);
              setActiveIndex(Math.max(0, Math.min(pages.length - 1, idx)));
            }}
            renderItem={({ item }) => (
              <View style={styles.pageSlide}>
                <Pressable
                  onPress={() => router.push(`/editor/${item.id}`)}
                  style={styles.pageCardWrap}
                >
                  <SkiaPagePreview
                    page={item}
                    width={pageCardWidth}
                    height={pageCardHeight}
                    assetsById={assetsById}
                  />
                </Pressable>
                <Text style={styles.pageCaption}>
                  {item.title} • {item.entryDate}
                </Text>
              </View>
            )}
          />

          {/* Page dot indicators */}
          <View style={styles.dotsRow}>
            {pages.map((p, idx) => (
              <View
                key={p.id}
                style={[styles.dot, idx === activeIndex && styles.dotActive]}
              />
            ))}
          </View>

          {/* Bottom viewer actions */}
          <View style={styles.bottomBar}>
            {canEdit ? (
              <Pressable
                onPress={handleDeleteCurrentPage}
                style={styles.secondaryBtn}
              >
                <Ionicons
                  name="trash-outline"
                  size={18}
                  color={DIARY_THEME.accentDanger}
                />
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => currentPage && router.push(`/editor/${currentPage.id}`)}
              style={styles.editPageBtn}
            >
              <Ionicons
                name={canEdit ? 'create-outline' : 'eye-outline'}
                size={18}
                color="#FFFDF8"
              />
              <Text style={styles.editPageText}>
                {canEdit ? 'Edit Page' : 'View Page'}
              </Text>
            </Pressable>

            {canEdit ? (
              <Pressable
                onPress={() => setShowTemplatePicker(true)}
                style={styles.addPageBtn}
              >
                <Ionicons name="add" size={20} color={DIARY_THEME.inkPrimary} />
                <Text style={styles.addPageText}>New Page</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      )}

      {/* Template chooser modal */}
      <Modal
        visible={showTemplatePicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowTemplatePicker(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setShowTemplatePicker(false)}
        >
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <Text style={styles.modalTitle}>Choose a Page Template</Text>
            <View style={styles.templateList}>
              {PAGE_TEMPLATES.map((tpl) => (
                <Pressable
                  key={tpl.id}
                  onPress={() => void handleAddPage(tpl.id)}
                  style={styles.templateRow}
                >
                  <View
                    style={[
                      styles.templateSwatch,
                      { backgroundColor: tpl.background.color },
                    ]}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.templateName}>{tpl.name}</Text>
                    <Text style={styles.templateDesc}>{tpl.description}</Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={DIARY_THEME.inkMuted}
                  />
                </Pressable>
              ))}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleBlock: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 10,
  },
  headerMiniCover: {
    width: 28,
    height: 39,
    borderTopLeftRadius: 3,
    borderBottomLeftRadius: 3,
    borderTopRightRadius: 6,
    borderBottomRightRadius: 6,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(58, 40, 26, 0.14)',
  },
  headerMiniSpine: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    opacity: 0.9,
  },
  titleTextWrap: {
    alignItems: 'center',
    flexShrink: 1,
  },
  journalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  pageCounter: {
    fontSize: 12,
    color: DIARY_THEME.inkSecondary,
    marginTop: 2,
  },
  rightActions: {
    flexDirection: 'row',
    gap: 8,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyPages: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
    marginTop: 14,
  },
  emptyBody: {
    fontSize: 14,
    color: DIARY_THEME.inkSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 21,
  },
  primaryBtn: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: DIARY_THEME.accentTerracotta,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
  },
  primaryBtnText: {
    color: '#FFFDF8',
    fontSize: 14,
    fontWeight: '700',
  },
  viewerBody: {
    flex: 1,
    justifyContent: 'space-between',
    paddingBottom: 12,
  },
  pageSlide: {
    width: SCREEN_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  pageCardWrap: {
    alignItems: 'center',
  },
  pageCaption: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: '600',
    color: DIARY_THEME.inkSecondary,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: DIARY_THEME.borderStrong,
  },
  dotActive: {
    width: 18,
    backgroundColor: DIARY_THEME.accentTerracotta,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 6,
    gap: 10,
  },
  secondaryBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  editPageBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: DIARY_THEME.accentTerracotta,
    paddingVertical: 13,
    borderRadius: 999,
  },
  editPageText: {
    color: '#FFFDF8',
    fontSize: 15,
    fontWeight: '700',
  },
  addPageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 999,
  },
  addPageText: {
    fontSize: 14,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(40, 28, 18, 0.35)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: DIARY_THEME.bgDesk,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 34,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
    marginBottom: 14,
  },
  templateList: {
    gap: 10,
  },
  templateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    borderRadius: 14,
    padding: 12,
  },
  templateSwatch: {
    width: 34,
    height: 44,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderStrong,
  },
  templateName: {
    fontSize: 15,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  templateDesc: {
    fontSize: 12,
    color: DIARY_THEME.inkSecondary,
    marginTop: 2,
  },
});
