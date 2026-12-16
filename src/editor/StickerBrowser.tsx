import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { getStickerThumbnailSource } from '@/stickers/stickerModules';
import {
  filterCollections,
  getCollectionById,
  getStickersByCollection,
  searchStickers,
  STICKER_CATEGORIES,
} from '@/document/stickers';
import {
  StickerCategory,
  StickerCollection,
  StickerDefinition,
} from '@/document/types';
import { DIARY_THEME } from '@/theme/diaryTheme';

interface StickerBrowserProps {
  onSelectSticker: (sticker: StickerDefinition) => void;
  onClose?: () => void;
  showHeader?: boolean;
}

const CollectionCollageCard = React.memo(function CollectionCollageCard({
  collection,
  onPress,
}: {
  collection: StickerCollection;
  onPress: () => void;
}) {
  const [heroId, s1, s2, s3] = collection.previewStickerIds;
  const heroSrc = heroId ? getStickerThumbnailSource(heroId) : undefined;
  const src1 = s1 ? getStickerThumbnailSource(s1) : undefined;
  const src2 = s2 ? getStickerThumbnailSource(s2) : undefined;
  const src3 = s3 ? getStickerThumbnailSource(s3) : undefined;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.colCardWrap, pressed && styles.pressed]}
    >
      <View
        style={[
          styles.colPreviewBox,
          { backgroundColor: collection.cardColor },
        ]}
      >
        <View style={styles.centerHalo} />

        {src1 ? (
          <Image
            source={src1}
            style={[styles.cornerMini, styles.miniTL]}
            contentFit="contain"
            cachePolicy="memory-disk"
            decodeFormat="argb"
            recyclingKey={`${collection.id}:mini1:${s1}`}
          />
        ) : null}
        {src2 ? (
          <Image
            source={src2}
            style={[styles.cornerMini, styles.miniTR]}
            contentFit="contain"
            cachePolicy="memory-disk"
            decodeFormat="argb"
            recyclingKey={`${collection.id}:mini2:${s2}`}
          />
        ) : null}
        {src3 ? (
          <Image
            source={src3}
            style={[styles.cornerMini, styles.miniBR]}
            contentFit="contain"
            cachePolicy="memory-disk"
            decodeFormat="argb"
            recyclingKey={`${collection.id}:mini3:${s3}`}
          />
        ) : null}

        {heroSrc ? (
          <Image
            source={heroSrc}
            style={styles.heroImg}
            contentFit="contain"
            cachePolicy="memory-disk"
            decodeFormat="argb"
            recyclingKey={`${collection.id}:hero:${heroId}`}
          />
        ) : null}
      </View>

      <Text numberOfLines={1} style={styles.colName}>
        {collection.name}
      </Text>
    </Pressable>
  );
});

const StickerTile = React.memo(function StickerTile({
  sticker,
  onPress,
}: {
  sticker: StickerDefinition;
  onPress: () => void;
}) {
  const src = getStickerThumbnailSource(sticker.id);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.stickerTile, pressed && styles.pressed]}
    >
      <View style={styles.stickerImgBox}>
        {src ? (
          <Image
            source={src}
            style={styles.stickerImg}
            contentFit="contain"
            cachePolicy="memory-disk"
            decodeFormat="argb"
            recyclingKey={`sticker-thumb:${sticker.id}`}
          />
        ) : (
          <Ionicons name="sparkles-outline" size={28} color={DIARY_THEME.inkMuted} />
        )}
      </View>
      <Text numberOfLines={1} style={styles.stickerLabel}>
        {sticker.name}
      </Text>
    </Pressable>
  );
});

export function StickerBrowser({
  onSelectSticker,
  onClose,
  showHeader = true,
}: StickerBrowserProps) {
  const [category, setCategory] = useState<StickerCategory | 'all'>('all');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(
    null
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  const activeCollection = selectedCollectionId
    ? getCollectionById(selectedCollectionId)
    : undefined;

  const visibleCollections = useMemo(
    () => filterCollections(category, query),
    [category, query]
  );

  const collectionStickers = useMemo(
    () =>
      selectedCollectionId ? getStickersByCollection(selectedCollectionId) : [],
    [selectedCollectionId]
  );

  const matchingStickers = useMemo(() => {
    if (!query.trim()) return [];
    return searchStickers(category, query);
  }, [category, query]);

  const isSearching = query.trim().length > 0;

  return (
    <View style={styles.container}>
      {showHeader ? (
        <View style={styles.header}>
          {activeCollection ? (
            <Pressable
              hitSlop={10}
              onPress={() => setSelectedCollectionId(null)}
              style={styles.headerBtn}
              accessibilityLabel="Back to sticker collections"
            >
              <Ionicons
                name="chevron-back"
                size={22}
                color={DIARY_THEME.inkPrimary}
              />
            </Pressable>
          ) : onClose ? (
            <Pressable
              hitSlop={10}
              onPress={onClose}
              style={styles.headerBtn}
              accessibilityLabel="Close stickers"
            >
              <Ionicons name="close" size={23} color={DIARY_THEME.inkPrimary} />
            </Pressable>
          ) : (
            <View style={styles.headerBtnSpacer} />
          )}

          <Text numberOfLines={1} style={styles.headerTitle}>
            {activeCollection ? activeCollection.name : 'Stickers'}
          </Text>

          <Pressable
            hitSlop={10}
            onPress={() => {
              setSearchOpen((prev) => {
                if (prev) setQuery('');
                return !prev;
              });
            }}
            style={styles.headerBtn}
            accessibilityLabel="Search stickers"
          >
            <Ionicons
              name={searchOpen ? 'close-circle-outline' : 'search-outline'}
              size={22}
              color={DIARY_THEME.inkPrimary}
            />
          </Pressable>
        </View>
      ) : null}

      {searchOpen || !showHeader ? (
        <View style={styles.searchBarWrap}>
          <Ionicons name="search" size={16} color={DIARY_THEME.inkMuted} />
          <TextInput
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              if (text.trim().length > 0 && selectedCollectionId) {
                setSelectedCollectionId(null);
              }
            }}
            placeholder="Search flowers, cats, coffee, party..."
            placeholderTextColor={DIARY_THEME.inkMuted}
            style={styles.searchInput}
          />
          {query.length > 0 ? (
            <Pressable hitSlop={8} onPress={() => setQuery('')}>
              <Ionicons
                name="close-circle"
                size={16}
                color={DIARY_THEME.inkMuted}
              />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* Horizontally scrollable pastel category pills */}
      {!activeCollection ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.catScroll}
          contentContainerStyle={styles.catScrollContent}
        >
          {STICKER_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setCategory(cat.id)}
                style={[styles.catPill, active && styles.catPillActive]}
              >
                <Text
                  style={[styles.catPillText, active && styles.catPillTextActive]}
                >
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {/* Collection detail grid */}
      {activeCollection ? (
        <FlatList
          key="collection-stickers"
          data={collectionStickers}
          keyExtractor={(item) => item.id}
          numColumns={3}
          initialNumToRender={12}
          windowSize={5}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.stickerGridContent}
          columnWrapperStyle={styles.stickerGridRow}
          renderItem={({ item }) => (
            <StickerTile
              sticker={item}
              onPress={() => onSelectSticker(item)}
            />
          )}
        />
      ) : isSearching ? (
        matchingStickers.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Ionicons
              name="search-outline"
              size={36}
              color={DIARY_THEME.inkMuted}
            />
            <Text style={styles.emptyText}>
              No stickers matched &ldquo;{query.trim()}&rdquo;
            </Text>
          </View>
        ) : (
          <FlatList
            key="search-stickers"
            data={matchingStickers}
            keyExtractor={(item) => item.id}
            numColumns={3}
            initialNumToRender={12}
            windowSize={5}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.stickerGridContent}
            columnWrapperStyle={styles.stickerGridRow}
            renderItem={({ item }) => (
              <StickerTile
                sticker={item}
                onPress={() => onSelectSticker(item)}
              />
            )}
          />
        )
      ) : (
        <FlatList
          key="collections-grid"
          data={visibleCollections}
          keyExtractor={(item) => item.id}
          numColumns={2}
          initialNumToRender={8}
          maxToRenderPerBatch={6}
          windowSize={5}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.collectionsGridContent}
          columnWrapperStyle={styles.collectionsGridRow}
          renderItem={({ item }) => (
            <CollectionCollageCard
              collection={item}
              onPress={() => setSelectedCollectionId(item.id)}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF7F2',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerBtnSpacer: {
    width: 36,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2B221E',
  },
  searchBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: '#E8DDD0',
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: DIARY_THEME.inkPrimary,
    paddingVertical: 2,
  },
  catScroll: {
    maxHeight: 46,
    marginBottom: 6,
  },
  catScrollContent: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  catPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#EFECE7',
  },
  catPillActive: {
    backgroundColor: '#FCD5DE',
  },
  catPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#7D746D',
  },
  catPillTextActive: {
    color: '#2B221E',
  },
  collectionsGridContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 28,
  },
  collectionsGridRow: {
    gap: 14,
    marginBottom: 18,
  },
  colCardWrap: {
    flex: 1,
    maxWidth: '50%',
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.98 }],
  },
  colPreviewBox: {
    width: '100%',
    height: 122,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  centerHalo: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.48)',
  },
  heroImg: {
    width: 68,
    height: 68,
    zIndex: 2,
  },
  cornerMini: {
    position: 'absolute',
    width: 34,
    height: 34,
    opacity: 0.92,
  },
  miniTL: {
    top: 8,
    left: 10,
    transform: [{ rotate: '-10deg' }],
  },
  miniTR: {
    top: 8,
    right: 10,
    transform: [{ rotate: '12deg' }],
  },
  miniBR: {
    bottom: 8,
    right: 12,
    transform: [{ rotate: '-6deg' }],
  },
  colName: {
    marginTop: 7,
    fontSize: 14,
    fontWeight: '600',
    color: '#2B221E',
  },
  stickerGridContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 28,
  },
  stickerGridRow: {
    gap: 12,
    marginBottom: 12,
  },
  stickerTile: {
    flex: 1,
    maxWidth: '33%',
    backgroundColor: '#FFFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECE3D6',
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  stickerImgBox: {
    width: 68,
    height: 68,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stickerImg: {
    width: 66,
    height: 66,
  },
  stickerLabel: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    gap: 10,
  },
  emptyText: {
    fontSize: 14,
    color: DIARY_THEME.inkSecondary,
    textAlign: 'center',
  },
});
