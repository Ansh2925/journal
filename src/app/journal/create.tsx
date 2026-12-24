import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShareCodeCard } from '@/collaboration/ShareCodeCard';
import { COVER_PRESETS, PAPER_BACKGROUNDS } from '@/document/constants';
import {
  DEFAULT_COVER,
  DEFAULT_COVER_ID,
  JOURNAL_COVER_ASPECT_RATIO,
  JournalCoverAsset,
  resolveCoverAsset,
} from '@/document/covers';
import { PAGE_TEMPLATES } from '@/document/templates';
import {
  CoverStyle,
  CoverType,
  Journal,
  JournalTypeLabel,
  JournalVisibility,
  PaperBackground,
} from '@/document/types';
import { CoverGallery } from '@/library/CoverGallery';
import { JournalCoverArtwork } from '@/library/JournalCoverArtwork';
import {
  PageTemplateThumbnail,
  PAPER_PREVIEW_TERRACOTTA,
  PaperPatternThumbnail,
} from '@/library/JournalPaperPreviews';
import { useLibraryStore } from '@/store/useLibraryStore';
import { DIARY_THEME, getTextColorForBackground } from '@/theme/diaryTheme';

const COVER_STYLES: { id: CoverStyle; label: string }[] = [
  { id: 'linen', label: 'Linen' },
  { id: 'pastel', label: 'Pastel' },
  { id: 'leather', label: 'Leather' },
  { id: 'kraft', label: 'Kraft' },
];

const JOURNAL_TYPES: JournalTypeLabel[] = [
  'Personal Diary',
  'Planner',
  'Travel Memories',
  'Scrapbook',
  'Project Journal',
];

export default function JournalCoverSettingsScreen() {
  const { journalId, visibility } = useLocalSearchParams<{
    journalId?: string;
    visibility?: string;
  }>();
  const journals = useLibraryStore((state) => state.journals);
  const existingJournal = journalId
    ? journals.find((item) => item.id === journalId)
    : undefined;

  return (
    <JournalCoverSettingsForm
      key={existingJournal?.id ?? (visibility === 'shared' ? 'new-shared' : 'new')}
      existingJournal={existingJournal}
      initialVisibility={visibility === 'shared' ? 'shared' : 'private'}
    />
  );
}

function JournalCoverSettingsForm({
  existingJournal,
  initialVisibility = 'private',
}: {
  existingJournal?: Journal;
  initialVisibility?: JournalVisibility;
}) {
  const createNewJournal = useLibraryStore((state) => state.createNewJournal);
  const updateJournalSettings = useLibraryStore(
    (state) => state.updateJournalSettings
  );
  const removeJournal = useLibraryStore((state) => state.removeJournal);

  const isEditing = Boolean(existingJournal);

  const [title, setTitle] = useState(existingJournal?.title ?? '');
  const [subtitle, setSubtitle] = useState(existingJournal?.subtitle ?? '');
  const [journalType, setJournalType] = useState<JournalTypeLabel>(
    existingJournal?.journalType ?? 'Personal Diary'
  );
  const [coverStyle, setCoverStyle] = useState<CoverStyle>(
    existingJournal?.coverStyle ?? DEFAULT_COVER.defaultCoverStyle
  );
  const [coverColor, setCoverColor] = useState(
    existingJournal?.coverColor ?? DEFAULT_COVER.fallbackColor
  );
  const [accentColor, setAccentColor] = useState(
    existingJournal?.accentColor ?? DEFAULT_COVER.recommendedAccent
  );
  const initialCoverType: CoverType = existingJournal
    ? existingJournal.coverType ??
    (existingJournal.coverId
      ? 'preset'
      : existingJournal.coverImageUri
        ? 'custom'
        : 'palette')
    : 'preset';
  const [coverType, setCoverType] = useState<CoverType>(initialCoverType);
  const [selectedCoverId, setSelectedCoverId] = useState<string | null>(
    existingJournal
      ? initialCoverType === 'preset'
        ? resolveCoverAsset(existingJournal.coverId).id
        : existingJournal.coverId ?? null
      : DEFAULT_COVER_ID
  );
  const [defaultBackground, setDefaultBackground] = useState<PaperBackground>(
    existingJournal?.defaultBackground ?? PAPER_BACKGROUNDS[0]
  );
  const [initialTemplateId, setInitialTemplateId] = useState<string>(
    PAGE_TEMPLATES[1].id
  );
  const [visibility, setVisibility] = useState<JournalVisibility>(
    existingJournal?.visibility ?? initialVisibility
  );
  const [createdSharedJournal, setCreatedSharedJournal] =
    useState<Journal | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const hasCoverArtwork =
    (coverType === 'preset' && Boolean(selectedCoverId)) ||
    (coverType === 'custom' && Boolean(existingJournal?.coverImageUri));
  const previewTextColor = hasCoverArtwork
    ? DIARY_THEME.inkPrimary
    : getTextColorForBackground(coverColor);

  function handleSelectCover(cover: JournalCoverAsset) {
    setSelectedCoverId(cover.id);
    setCoverType('preset');
    setCoverColor(cover.fallbackColor);
    setAccentColor(cover.recommendedAccent);
  }

  async function handleSave() {
    if (isSaving) return;
    setIsSaving(true);
    const resolvedCoverId =
      coverType === 'preset'
        ? resolveCoverAsset(selectedCoverId).id
        : undefined;
    try {
      if (existingJournal) {
        await updateJournalSettings({
          ...existingJournal,
          title: title.trim() || 'Untitled Journal',
          subtitle: subtitle.trim() || undefined,
          journalType,
          coverStyle,
          coverColor,
          accentColor,
          coverId: resolvedCoverId,
          coverType,
          defaultBackground,
        });
        router.back();
      } else {
        const { journal } = await createNewJournal({
          title: title.trim() || 'My Quiet Diary',
          subtitle: subtitle.trim() || undefined,
          journalType,
          coverStyle,
          coverColor,
          accentColor,
          coverId: resolvedCoverId,
          coverType,
          defaultBackground,
          visibility,
          initialTemplateId,
        });
        if (visibility === 'shared' && journal.shareCode) {
          setCreatedSharedJournal(journal);
        } else {
          router.replace(`/journal/${journal.id}`);
        }
      }
    } finally {
      setIsSaving(false);
    }
  }

  function handleDelete() {
    if (!existingJournal) return;
    Alert.alert(
      'Delete Journal?',
      `Remove "${existingJournal.title}" and all of its pages from this device?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await removeJournal(existingJournal.id);
            router.replace('/');
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.headerBtn}>
          <Ionicons name="close" size={22} color={DIARY_THEME.inkPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>
          {isEditing ? 'Cover & Settings' : 'New Journal'}
        </Text>
        <Pressable
          disabled={isSaving}
          onPress={() => void handleSave()}
          style={styles.saveBtn}
        >
          <Text style={styles.saveBtnText}>
            {isSaving ? 'Saving...' : isEditing ? 'Save' : 'Create'}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Live cover preview */}
        <View style={styles.previewWrapper}>
          <View style={styles.previewShadow}>
            <JournalCoverArtwork
              coverId={selectedCoverId}
              coverType={coverType}
              coverImageUri={existingJournal?.coverImageUri}
              coverColor={coverColor}
              style={styles.previewBook}
            >
              {coverStyle === 'linen' ? (
                <View style={styles.previewSpiralColumn} pointerEvents="none">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((ring) => (
                    <View
                      key={ring}
                      style={[styles.previewSpiralRing, { borderColor: accentColor }]}
                    />
                  ))}
                </View>
              ) : (
                <View
                  pointerEvents="none"
                  style={[styles.previewSpine, { backgroundColor: accentColor }]}
                />
              )}
              <View
                pointerEvents="none"
                style={[styles.previewRibbon, { backgroundColor: accentColor }]}
              />

              <View style={styles.previewTopRow} pointerEvents="none">
                <View
                  style={
                    hasCoverArtwork ? styles.previewTagPill : undefined
                  }
                >
                  <Text style={[styles.previewStyleTag, { color: previewTextColor }]}>
                    {coverStyle.toUpperCase()}
                  </Text>
                </View>
              </View>

              <View
                style={hasCoverArtwork ? styles.previewTitlePlate : undefined}
                pointerEvents="none"
              >
                <Text
                  numberOfLines={2}
                  style={[styles.previewTitle, { color: previewTextColor }]}
                >
                  {title.trim() || 'My Quiet Diary'}
                </Text>
                {subtitle.trim() ? (
                  <Text
                    numberOfLines={1}
                    style={[styles.previewSubtitle, { color: previewTextColor }]}
                  >
                    {subtitle.trim()}
                  </Text>
                ) : null}
              </View>
            </JournalCoverArtwork>
          </View>
        </View>

        {/* Predefined cover gallery */}
        <CoverGallery
          selectedCoverId={coverType === 'preset' ? selectedCoverId : null}
          onSelectCover={handleSelectCover}
        />

        {/* Title & subtitle */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Journal Title</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Autumn Reflections, Daily Notes"
            placeholderTextColor={DIARY_THEME.inkMuted}
            style={styles.input}
          />

          <Text style={[styles.sectionLabel, { marginTop: 14 }]}>
            Subtitle (Optional)
          </Text>
          <TextInput
            value={subtitle}
            onChangeText={setSubtitle}
            placeholder="e.g. 2026 • Personal Pages"
            placeholderTextColor={DIARY_THEME.inkMuted}
            style={styles.input}
          />
        </View>

        {/* Cover color presets */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionLabel, { marginBottom: 0 }]}>Cover Palette</Text>
            {coverType !== 'palette' ? (
              <Pressable
                onPress={() => {
                  setCoverType('palette');
                  setSelectedCoverId(null);
                }}
                style={styles.paletteToggleBtn}
              >
                <Text style={styles.paletteToggleText}>Use Solid Color</Text>
              </Pressable>
            ) : (
              <Text style={styles.paletteActiveBadge}>Solid Color Active</Text>
            )}
          </View>
          <View style={styles.swatchRow}>
            {COVER_PRESETS.map((preset) => {
              const selected =
                coverColor === preset.coverColor && accentColor === preset.accentColor;
              return (
                <Pressable
                  key={preset.id}
                  onPress={() => {
                    setCoverColor(preset.coverColor);
                    setAccentColor(preset.accentColor);
                    setCoverStyle(preset.coverStyle);
                  }}
                  style={[
                    styles.swatchItem,
                    selected && styles.swatchItemSelected,
                  ]}
                >
                  <View
                    style={[
                      styles.swatchCircle,
                      { backgroundColor: preset.coverColor },
                    ]}
                  >
                    <View
                      style={[
                        styles.swatchAccent,
                        { backgroundColor: preset.accentColor },
                      ]}
                    />
                  </View>
                  <Text style={styles.swatchName} numberOfLines={1}>
                    {preset.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Journal type */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Journal Type</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.pillRow}>
              {JOURNAL_TYPES.map((typeLabel) => {
                const active = journalType === typeLabel;
                return (
                  <Pressable
                    key={typeLabel}
                    onPress={() => setJournalType(typeLabel)}
                    style={[styles.choicePill, active && styles.choicePillActive]}
                  >
                    <Text
                      style={[
                        styles.choicePillText,
                        active && styles.choicePillTextActive,
                      ]}
                    >
                      {typeLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* Default paper background */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Default Paper Style</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.paperScrollContent}
          >
            <View style={styles.paperRow}>
              {PAPER_BACKGROUNDS.map((paper) => {
                const active =
                  defaultBackground.backgroundId === paper.backgroundId;
                return (
                  <Pressable
                    key={paper.backgroundId}
                    onPress={() => setDefaultBackground(paper)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`Select ${paper.label} paper style`}
                    style={({ pressed }) => [
                      styles.paperCard,
                      active && styles.paperCardActive,
                      pressed && styles.cardPressed,
                    ]}
                  >
                    <View style={styles.paperThumbWrap}>
                      <PaperPatternThumbnail
                        paper={paper}
                        width={90}
                        height={120}
                        borderRadius={11}
                      />
                      {active ? (
                        <View style={styles.paperCheckBadge} pointerEvents="none">
                          <Ionicons name="checkmark" size={12} color="#FFFDF8" />
                        </View>
                      ) : null}
                    </View>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.paperLabel,
                        active && styles.paperLabelActive,
                      ]}
                    >
                      {paper.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* First page template (create mode only) */}
        {!isEditing ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Privacy & Sharing</Text>
            <View style={styles.visibilityRow}>
              {(['private', 'shared'] as const).map((v) => {
                const active = visibility === v;
                return (
                  <Pressable
                    key={v}
                    onPress={() => setVisibility(v)}
                    style={[
                      styles.visibilityCard,
                      active && styles.visibilityCardActive,
                    ]}
                  >
                    <Ionicons
                      name={v === 'private' ? 'lock-closed-outline' : 'people-outline'}
                      size={18}
                      color={active ? '#C26D53' : DIARY_THEME.inkSecondary}
                    />
                    <Text
                      style={[
                        styles.visibilityTitle,
                        active && styles.visibilityTitleActive,
                      ]}
                    >
                      {v === 'private' ? 'Personal' : 'Shared'}
                    </Text>
                    <Text style={styles.visibilitySub}>
                      {v === 'private' ? 'Just for you' : '6-char invite code'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {!isEditing ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>First Page Template</Text>
            <View style={styles.templateList}>
              {PAGE_TEMPLATES.map((tpl) => {
                const active = initialTemplateId === tpl.id;
                return (
                  <Pressable
                    key={tpl.id}
                    onPress={() => setInitialTemplateId(tpl.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`Select ${tpl.name} template`}
                    style={({ pressed }) => [
                      styles.templateCard,
                      active && styles.templateCardActive,
                      pressed && styles.cardPressed,
                    ]}
                  >
                    <PageTemplateThumbnail
                      template={tpl}
                      width={64}
                      height={88}
                    />
                    <View style={styles.templateCopy}>
                      <Text style={styles.templateTitle}>{tpl.name}</Text>
                      <Text numberOfLines={2} style={styles.templateDesc}>
                        {tpl.description}
                      </Text>
                    </View>
                    <Ionicons
                      name={active ? 'checkmark-circle' : 'ellipse-outline'}
                      size={22}
                      color={
                        active
                          ? PAPER_PREVIEW_TERRACOTTA
                          : DIARY_THEME.borderStrong
                      }
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : (
          <Pressable onPress={handleDelete} style={styles.deleteBtn}>
            <Ionicons
              name="trash-outline"
              size={18}
              color={DIARY_THEME.accentDanger}
            />
            <Text style={styles.deleteBtnText}>Delete This Journal</Text>
          </Pressable>
        )}
      </ScrollView>

      {/* Shared Journal Creation Confirmation Modal */}
      <Modal
        visible={Boolean(createdSharedJournal)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (createdSharedJournal) {
            router.replace(`/journal/${createdSharedJournal.id}`);
          }
        }}
      >
        <View style={styles.shareModalBackdrop}>
          <View style={styles.shareModalCard}>
            <Ionicons name="checkmark-circle" size={38} color="#C26D53" />
            <Text style={styles.shareModalTitle}>Shared Journal Ready</Text>
            <Text style={styles.shareModalSub}>
              &ldquo;{createdSharedJournal?.title}&rdquo; was created with a unique sharing code.
            </Text>
            {createdSharedJournal?.shareCode ? (
              <ShareCodeCard
                compact
                code={createdSharedJournal.shareCode}
                journalTitle={createdSharedJournal.title}
              />
            ) : null}
            <Pressable
              style={styles.shareModalPrimary}
              onPress={() => {
                if (createdSharedJournal) {
                  router.replace(
                    `/journal/share?journalId=${createdSharedJournal.id}`
                  );
                }
              }}
            >
              <Text style={styles.shareModalPrimaryText}>
                Invite Friends & Manage Sharing
              </Text>
            </Pressable>
            <Pressable
              style={styles.shareModalSecondary}
              onPress={() => {
                if (createdSharedJournal) {
                  router.replace(`/journal/${createdSharedJournal.id}`);
                }
              }}
            >
              <Text style={styles.shareModalSecondaryText}>Open Journal</Text>
            </Pressable>
          </View>
        </View>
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
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: DIARY_THEME.borderWarm,
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: DIARY_THEME.bgCard,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  saveBtn: {
    backgroundColor: DIARY_THEME.accentTerracotta,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
  },
  saveBtnText: {
    color: '#FFFDF8',
    fontSize: 14,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  previewWrapper: {
    alignItems: 'center',
    marginBottom: 24,
  },
  previewShadow: {
    width: 176,
    aspectRatio: JOURNAL_COVER_ASPECT_RATIO,
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
    shadowColor: DIARY_THEME.shadowColor,
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  previewBook: {
    flex: 1,
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
    paddingLeft: 24,
    paddingRight: 16,
    paddingVertical: 18,
    justifyContent: 'space-between',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(58, 40, 26, 0.1)',
  },
  previewSpine: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 14,
    zIndex: 4,
  },
  previewSpiralColumn: {
    position: 'absolute',
    left: 4,
    top: 18,
    bottom: 18,
    justifyContent: 'space-between',
    zIndex: 4,
  },
  previewSpiralRing: {
    width: 13,
    height: 7,
    borderRadius: 3.5,
    borderWidth: 1.5,
    backgroundColor: '#FFFDF8',
  },
  previewRibbon: {
    position: 'absolute',
    right: 24,
    top: 0,
    width: 10,
    height: 30,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    zIndex: 5,
  },
  previewTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 10,
  },
  previewTagPill: {
    backgroundColor: 'rgba(255, 253, 248, 0.88)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(58, 40, 26, 0.08)',
  },
  previewStyleTag: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    opacity: 0.85,
  },
  previewTitlePlate: {
    backgroundColor: 'rgba(255, 253, 248, 0.92)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(58, 40, 26, 0.1)',
    shadowColor: '#3A281A',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
    zIndex: 10,
  },
  previewTitle: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 24,
  },
  previewSubtitle: {
    fontSize: 12,
    marginTop: 4,
    opacity: 0.85,
  },
  section: {
    marginBottom: 22,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  paletteToggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
  },
  paletteToggleText: {
    fontSize: 11,
    fontWeight: '600',
    color: DIARY_THEME.inkSecondary,
  },
  paletteActiveBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: DIARY_THEME.accentTerracotta,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: DIARY_THEME.inkSecondary,
    marginBottom: 8,
  },
  input: {
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: DIARY_THEME.inkPrimary,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  swatchItem: {
    width: 78,
    alignItems: 'center',
    padding: 8,
    borderRadius: 12,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
  },
  swatchItemSelected: {
    borderColor: DIARY_THEME.accentTerracotta,
    borderWidth: 2,
  },
  swatchCircle: {
    width: 38,
    height: 38,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    marginBottom: 6,
  },
  swatchAccent: {
    width: 9,
    height: '100%',
  },
  swatchName: {
    fontSize: 11,
    color: DIARY_THEME.inkPrimary,
    fontWeight: '600',
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
  },
  choicePill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    alignItems: 'center',
  },
  choicePillActive: {
    backgroundColor: DIARY_THEME.accentTerracotta,
    borderColor: DIARY_THEME.accentTerracotta,
  },
  choicePillText: {
    fontSize: 13,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  choicePillTextActive: {
    color: '#FFFDF8',
  },
  cardPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.94,
  },
  paperScrollContent: {
    paddingVertical: 4,
    paddingRight: 4,
  },
  paperRow: {
    flexDirection: 'row',
    gap: 12,
  },
  paperCard: {
    width: 102,
    padding: 5,
    paddingBottom: 8,
    borderRadius: 15,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    alignItems: 'center',
    shadowColor: DIARY_THEME.shadowColor,
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  paperCardActive: {
    borderColor: PAPER_PREVIEW_TERRACOTTA,
    borderWidth: 2,
    shadowOpacity: 0.16,
    shadowRadius: 9,
    elevation: 4,
  },
  paperThumbWrap: {
    position: 'relative',
  },
  paperCheckBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: PAPER_PREVIEW_TERRACOTTA,
    borderWidth: 1.5,
    borderColor: '#FFFDF8',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },
  paperLabel: {
    marginTop: 7,
    fontSize: 11.5,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
    textAlign: 'center',
  },
  paperLabelActive: {
    color: PAPER_PREVIEW_TERRACOTTA,
    fontWeight: '700',
  },
  templateList: {
    gap: 12,
  },
  templateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    borderRadius: 16,
    padding: 12,
    shadowColor: DIARY_THEME.shadowColor,
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  templateCardActive: {
    borderColor: PAPER_PREVIEW_TERRACOTTA,
    borderWidth: 2,
    shadowOpacity: 0.14,
    shadowRadius: 9,
    elevation: 4,
  },
  templateCopy: {
    flex: 1,
    justifyContent: 'center',
  },
  templateTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  templateDesc: {
    fontSize: 12.5,
    lineHeight: 17,
    color: DIARY_THEME.inkSecondary,
    marginTop: 3,
  },
  deleteBtn: {
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#FBEBEB',
    borderWidth: 1,
    borderColor: '#EBC7C7',
  },
  deleteBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: DIARY_THEME.accentDanger,
  },
  visibilityRow: {
    flexDirection: 'row',
    gap: 10,
  },
  visibilityCard: {
    flex: 1,
    padding: 12,
    borderRadius: 14,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    alignItems: 'center',
    gap: 3,
  },
  visibilityCardActive: {
    borderColor: '#C26D53',
    borderWidth: 2,
    backgroundColor: '#FFF6F1',
  },
  visibilityTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  visibilityTitleActive: {
    color: '#A9583E',
  },
  visibilitySub: {
    fontSize: 11.5,
    color: DIARY_THEME.inkMuted,
  },
  shareModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(38, 28, 20, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  shareModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    gap: 12,
    alignItems: 'stretch',
  },
  shareModalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: DIARY_THEME.inkPrimary,
    textAlign: 'center',
  },
  shareModalSub: {
    fontSize: 13.5,
    color: DIARY_THEME.inkSecondary,
    textAlign: 'center',
  },
  shareModalPrimary: {
    height: 46,
    borderRadius: 13,
    backgroundColor: '#C26D53',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareModalPrimaryText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  shareModalSecondary: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareModalSecondaryText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#C26D53',
  },
});
