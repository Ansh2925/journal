import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  JOURNAL_COVER_ASPECT_RATIO,
  JOURNAL_COVERS,
  JournalCoverAsset,
} from '@/document/covers';
import { DIARY_THEME } from '@/theme/diaryTheme';

interface CoverGalleryProps {
  covers?: readonly JournalCoverAsset[];
  selectedCoverId?: string | null;
  onSelectCover: (cover: JournalCoverAsset) => void;
  title?: string;
  rightAction?: React.ReactNode;
}

interface CoverColumn {
  key: string;
  items: JournalCoverAsset[];
}

const CARD_GAP = 12;

function getGridColumnCount(width: number): 2 | 3 | 4 {
  if (width >= 1024) return 4;
  if (width >= 680) return 3;
  return 2;
}

const CoverCardItem = React.memo(function CoverCardItem({
  cover,
  width,
  selected,
  onSelect,
}: {
  cover: JournalCoverAsset;
  width: number;
  selected: boolean;
  onSelect: (cover: JournalCoverAsset) => void;
}) {
  return (
    <Pressable
      onPress={() => onSelect(cover)}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`Select ${cover.name} cover`}
      style={({ pressed }) => [
        styles.cardItem,
        { width },
        pressed && styles.cardPressed,
      ]}
    >
      <View
        style={[
          styles.cardShadowWrap,
          selected && styles.cardShadowSelected,
        ]}
      >
        <View
          style={[
            styles.cardSurface,
            { backgroundColor: cover.fallbackColor },
            selected && styles.cardSurfaceSelected,
          ]}
        >
          <Image
            source={cover.asset}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="memory-disk"
            decodeFormat="rgb"
            recyclingKey={`gallery:${cover.id}`}
            transition={120}
          />

          {/* Subtle book-spine crease for a physical journal look */}
          <View pointerEvents="none" style={styles.bookCrease} />

          {selected ? (
            <View style={styles.selectedBadge} pointerEvents="none">
              <Ionicons name="checkmark" size={13} color="#FFFDF8" />
            </View>
          ) : null}
        </View>
      </View>

      <Text
        numberOfLines={1}
        style={[styles.cardLabel, selected && styles.cardLabelSelected]}
      >
        {cover.name}
      </Text>
    </Pressable>
  );
});

export function CoverGallery({
  covers = JOURNAL_COVERS,
  selectedCoverId,
  onSelectCover,
  title = 'Choose Your Cover',
  rightAction,
}: CoverGalleryProps) {
  const { width: windowWidth } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState<number>(0);

  const availableWidth = measuredWidth > 0 ? measuredWidth : Math.max(280, windowWidth - 40);
  const visibleColumns = getGridColumnCount(windowWidth);

  const cardWidth = useMemo(() => {
    const raw =
      (availableWidth - CARD_GAP * visibleColumns) / (visibleColumns + 0.18);
    return Math.max(108, Math.min(182, Math.floor(raw)));
  }, [availableWidth, visibleColumns]);

  const columns = useMemo<CoverColumn[]>(() => {
    const result: CoverColumn[] = [];
    for (let i = 0; i < covers.length; i += 2) {
      const pair = covers.slice(i, i + 2);
      result.push({
        key: pair.map((c) => c.id).join('__'),
        items: pair,
      });
    }
    return result;
  }, [covers]);

  const selectedCover = useMemo(
    () => covers.find((c) => c.id === selectedCoverId),
    [covers, selectedCoverId]
  );

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    if (nextWidth > 0) {
      setMeasuredWidth((prev) => (Math.abs(prev - nextWidth) > 2 ? nextWidth : prev));
    }
  }, []);

  const renderColumn = useCallback(
    ({ item }: { item: CoverColumn }) => (
      <View style={[styles.columnStack, { width: cardWidth }]}>
        {item.items.map((cover) => (
          <CoverCardItem
            key={cover.id}
            cover={cover}
            width={cardWidth}
            selected={cover.id === selectedCoverId}
            onSelect={onSelectCover}
          />
        ))}
      </View>
    ),
    [cardWidth, onSelectCover, selectedCoverId]
  );

  return (
    <View style={styles.container} onLayout={handleLayout}>
      <View style={styles.headerRow}>
        <View style={styles.titleBlock}>
          <Text style={styles.sectionTitle}>{title}</Text>
          <Text style={styles.metaText} numberOfLines={1}>
            {selectedCover
              ? `${selectedCover.name} • ${covers.length} covers • Swipe`
              : `${covers.length} covers • Swipe horizontally`}
          </Text>
        </View>
        {rightAction}
      </View>

      <FlatList
        data={columns}
        keyExtractor={(item) => item.key}
        renderItem={renderColumn}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.columnSpacer} />}
        initialNumToRender={visibleColumns + 2}
        maxToRenderPerBatch={4}
        windowSize={5}
        removeClippedSubviews
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 22,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  titleBlock: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: DIARY_THEME.inkSecondary,
  },
  metaText: {
    fontSize: 11,
    color: DIARY_THEME.inkMuted,
    marginTop: 2,
  },
  listContent: {
    paddingVertical: 4,
    paddingRight: 4,
  },
  columnStack: {
    gap: CARD_GAP,
  },
  columnSpacer: {
    width: CARD_GAP,
  },
  cardItem: {
    gap: 6,
  },
  cardPressed: {
    transform: [{ scale: 0.97 }],
    opacity: 0.92,
  },
  cardShadowWrap: {
    width: '100%',
    aspectRatio: JOURNAL_COVER_ASPECT_RATIO,
    borderRadius: 14,
    shadowColor: DIARY_THEME.shadowColor,
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  cardShadowSelected: {
    shadowOpacity: 0.22,
    shadowRadius: 11,
    elevation: 6,
  },
  cardSurface: {
    flex: 1,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    borderTopRightRadius: 14,
    borderBottomRightRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(58, 40, 26, 0.1)',
  },
  cardSurfaceSelected: {
    borderWidth: 2.5,
    borderColor: DIARY_THEME.accentTerracotta,
  },
  bookCrease: {
    position: 'absolute',
    left: 6,
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(58, 40, 26, 0.12)',
  },
  selectedBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: DIARY_THEME.accentTerracotta,
    borderWidth: 2,
    borderColor: '#FFFDF8',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: DIARY_THEME.inkSecondary,
    textAlign: 'center',
  },
  cardLabelSelected: {
    color: DIARY_THEME.accentTerracotta,
    fontWeight: '700',
  },
});
