import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createPhotoObject, createStickerObject } from '@/document/factories';
import { STICKER_CATALOG } from '@/document/stickers';
import { LocalAsset } from '@/document/types';
import { StickerBrowser } from '@/editor/StickerBrowser';
import { buildPhotoStoragePath, resolveAssetUri } from '@/storage/assetManager';
import { useEditorStore } from '@/store/useEditorStore';
import { useLibraryStore } from '@/store/useLibraryStore';
import { DIARY_THEME } from '@/theme/diaryTheme';

type LibraryTab = 'stickers' | 'photos';

export default function StickerAndAssetLibraryScreen() {
  const { journalId } = useLocalSearchParams<{ journalId?: string }>();
  const [activeTab, setActiveTab] = useState<LibraryTab>('stickers');

  const journals = useLibraryStore((state) => state.journals);
  const assets = useLibraryStore((state) => state.assets);
  const loadAssets = useLibraryStore((state) => state.loadAssets);
  const importPhotoAsset = useLibraryStore((state) => state.importPhotoAsset);
  const removeAsset = useLibraryStore((state) => state.removeAsset);

  const activePage = useEditorStore((state) => state.activePage);
  const addObject = useEditorStore((state) => state.addObject);

  useFocusEffect(
    useCallback(() => {
      void loadAssets();
    }, [loadAssets])
  );

  const targetJournalId =
    journalId ?? activePage?.journalId ?? journals[0]?.id ?? null;

  const filteredAssets = useMemo(() => {
    if (!journalId) return assets;
    return assets.filter((item) => item.journalId === journalId);
  }, [assets, journalId]);

  function handleSelectSticker(stickerId: string) {
    if (activePage) {
      addObject(createStickerObject(stickerId, activePage.objects.length + 1));
      router.back();
      return;
    }
    Alert.alert(
      'Sticker Ready',
      'Open any journal page in the editor to place this sticker.'
    );
  }

  async function handleImportPhoto() {
    if (!targetJournalId) {
      Alert.alert(
        'Create a Journal First',
        'Create a journal before importing local photos.'
      );
      return;
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Permission Needed',
        'Please allow photo library access to import photos into your journal.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.9,
    });

    if (result.canceled || result.assets.length === 0) return;
    const picked = result.assets[0];
    const saved = await importPhotoAsset({
      journalId: targetJournalId,
      sourceUri: picked.uri,
      width: picked.width || 1000,
      height: picked.height || 1000,
      mimeType: picked.mimeType ?? 'image/jpeg',
    });

    if (activePage) {
      addObject(
        createPhotoObject(
          saved.id,
          saved.width,
          saved.height,
          activePage.objects.length + 1,
          {
            storagePath: buildPhotoStoragePath(
              targetJournalId,
              saved.id,
              saved.relativePath
            ),
          }
        )
      );
      router.back();
    }
  }

  function handleSelectAsset(asset: LocalAsset) {
    if (activePage) {
      addObject(
        createPhotoObject(
          asset.id,
          asset.width,
          asset.height,
          activePage.objects.length + 1,
          {
            storagePath: buildPhotoStoragePath(
              asset.journalId,
              asset.id,
              asset.relativePath
            ),
          }
        )
      );
      router.back();
      return;
    }

    Alert.alert(
      'Local Asset',
      `${asset.width}×${asset.height} • ${Math.round(asset.byteSize / 1024)} KB stored locally.`,
      [
        { text: 'Close', style: 'cancel' },
        {
          text: 'Delete Asset',
          style: 'destructive',
          onPress: () => void removeAsset(asset.id),
        },
      ]
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.closeBtn}>
          <Ionicons name="close" size={22} color={DIARY_THEME.inkPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>Sticker & Asset Library</Text>
        <Pressable onPress={() => void handleImportPhoto()} style={styles.importBtn}>
          <Ionicons name="add" size={18} color="#FFFDF8" />
          <Text style={styles.importBtnText}>Photo</Text>
        </Pressable>
      </View>

      {/* Segmented switch */}
      <View style={styles.segmentWrap}>
        <Pressable
          onPress={() => setActiveTab('stickers')}
          style={[
            styles.segmentBtn,
            activeTab === 'stickers' && styles.segmentBtnActive,
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              activeTab === 'stickers' && styles.segmentTextActive,
            ]}
          >
            Stickers ({STICKER_CATALOG.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab('photos')}
          style={[
            styles.segmentBtn,
            activeTab === 'photos' && styles.segmentBtnActive,
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              activeTab === 'photos' && styles.segmentTextActive,
            ]}
          >
            Local Photos ({filteredAssets.length})
          </Text>
        </Pressable>
      </View>

      {activeTab === 'stickers' ? (
        <StickerBrowser
          showHeader={false}
          onSelectSticker={(sticker) => handleSelectSticker(sticker.id)}
        />
      ) : filteredAssets.length === 0 ? (
        <View style={styles.emptyAssets}>
          <Ionicons
            name="images-outline"
            size={42}
            color={DIARY_THEME.accentTerracotta}
          />
          <Text style={styles.emptyTitle}>No imported photos yet</Text>
          <Text style={styles.emptyBody}>
            Photos you pick are copied safely into local device storage—never stored
            as blobs in SQLite.
          </Text>
          <Pressable
            onPress={() => void handleImportPhoto()}
            style={styles.emptyImportCta}
          >
            <Text style={styles.emptyImportCtaText}>Import Photo</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filteredAssets}
          keyExtractor={(item) => item.id}
          numColumns={2}
          contentContainerStyle={styles.assetGrid}
          columnWrapperStyle={styles.assetRow}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => handleSelectAsset(item)}
              style={styles.assetCard}
            >
              <Image
                source={{ uri: resolveAssetUri(item) }}
                style={styles.assetThumb}
                resizeMode="cover"
              />
              <View style={styles.assetMeta}>
                <Text style={styles.assetSizeText}>
                  {item.width}×{item.height}
                </Text>
                <Text style={styles.assetSizeText}>
                  {Math.max(1, Math.round(item.byteSize / 1024))} KB
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAF7F2',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  closeBtn: {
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
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: DIARY_THEME.accentTerracotta,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  importBtnText: {
    color: '#FFFDF8',
    fontSize: 13,
    fontWeight: '700',
  },
  segmentWrap: {
    flexDirection: 'row',
    marginHorizontal: 18,
    marginBottom: 10,
    backgroundColor: DIARY_THEME.bgSoft,
    padding: 4,
    borderRadius: 14,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: DIARY_THEME.bgCard,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: DIARY_THEME.inkSecondary,
  },
  segmentTextActive: {
    color: DIARY_THEME.inkPrimary,
    fontWeight: '700',
  },
  emptyAssets: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    marginTop: 14,
    fontSize: 19,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  emptyBody: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
    color: DIARY_THEME.inkSecondary,
    textAlign: 'center',
  },
  emptyImportCta: {
    marginTop: 18,
    backgroundColor: DIARY_THEME.accentTerracotta,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
  },
  emptyImportCtaText: {
    color: '#FFFDF8',
    fontSize: 14,
    fontWeight: '700',
  },
  assetGrid: {
    padding: 18,
  },
  assetRow: {
    gap: 12,
    marginBottom: 12,
  },
  assetCard: {
    flex: 1,
    maxWidth: '50%',
    backgroundColor: DIARY_THEME.bgCard,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
  },
  assetThumb: {
    width: '100%',
    height: 140,
    backgroundColor: DIARY_THEME.bgSoft,
  },
  assetMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  assetSizeText: {
    fontSize: 11,
    fontWeight: '600',
    color: DIARY_THEME.inkSecondary,
  },
});
