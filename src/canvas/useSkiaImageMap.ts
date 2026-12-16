import { Skia, SkImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { Image } from 'react-native';
import { getStickerImageSource } from '@/stickers/stickerModules';
import { resolveStickerId } from '@/document/stickers';
import { JournalPage, LocalAsset } from '@/document/types';
import { resolveOrHydratePhotoAsset } from '@/services/assetHydrationService';
import { hasLocalAssetFile, resolveAssetUri } from '@/storage/assetManager';

const MAX_CACHE_ENTRIES = 120;
const skiaImageCache = new Map<string, SkImage>();

function setCachedImage(key: string, image: SkImage): void {
  if (skiaImageCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = skiaImageCache.keys().next().value;
    if (oldestKey) skiaImageCache.delete(oldestKey);
  }
  skiaImageCache.set(key, image);
}

export function getStickerCacheKey(stickerId: string): string {
  return `sticker:${resolveStickerId(stickerId)}`;
}

interface PhotoHydrationMeta {
  assetId: string;
  storagePath?: string;
  width: number;
  height: number;
}

async function decodeLocalAssetToSkImage(asset: LocalAsset): Promise<SkImage | null> {
  const uri = resolveAssetUri(asset);
  const data = await Skia.Data.fromURI(uri);
  return Skia.Image.MakeImageFromEncoded(data);
}

export function useSkiaImageMap(
  page: JournalPage | null,
  assetsById: Record<string, LocalAsset>
): Record<string, SkImage> {
  const [imagesByKey, setImagesByKey] = useState<Record<string, SkImage>>(() => {
    const initial: Record<string, SkImage> = {};
    if (!page) return initial;
    for (const obj of page.objects) {
      if (obj.objectType === 'photo') {
        const cached = skiaImageCache.get(obj.content.assetId);
        if (cached) initial[obj.content.assetId] = cached;
      } else if (obj.objectType === 'sticker') {
        const key = getStickerCacheKey(obj.content.stickerId);
        const cached = skiaImageCache.get(key);
        if (cached) initial[key] = cached;
      }
    }
    return initial;
  });

  const photoMetaById = new Map<string, PhotoHydrationMeta>();
  if (page) {
    for (const obj of page.objects) {
      if (obj.objectType === 'photo' && !photoMetaById.has(obj.content.assetId)) {
        photoMetaById.set(obj.content.assetId, {
          assetId: obj.content.assetId,
          storagePath: obj.content.storagePath,
          width: obj.content.sourceWidth,
          height: obj.content.sourceHeight,
        });
      }
    }
  }
  const photoAssetIds = Array.from(photoMetaById.keys());

  const stickerIds = page
    ? Array.from(
        new Set(
          page.objects
            .filter((obj) => obj.objectType === 'sticker')
            .map((obj) => resolveStickerId(obj.content.stickerId))
        )
      )
    : [];

  const cacheKey = [
    page?.journalId ?? '',
    ...photoAssetIds.map((id) => {
      const meta = photoMetaById.get(id);
      return `${id}:${assetsById[id]?.relativePath ?? ''}:${meta?.storagePath ?? ''}`;
    }),
    ...stickerIds.map((id) => `sticker:${id}`),
  ].join('|');

  useEffect(() => {
    let cancelled = false;
    const journalId = page?.journalId ?? '';

    function commitLoadedEntries(entries: [string, SkImage][]): void {
      if (cancelled || entries.length === 0) return;
      setImagesByKey((prev) => {
        const next = { ...prev };
        for (const [id, img] of entries) {
          next[id] = img;
        }
        return next;
      });
    }

    async function loadMissingImages() {
      const immediateEntries: [string, SkImage][] = [];
      const remoteAssetIds: string[] = [];

      for (const assetId of photoAssetIds) {
        const cached = skiaImageCache.get(assetId);
        if (cached) {
          if (!imagesByKey[assetId]) immediateEntries.push([assetId, cached]);
          continue;
        }
        const localAsset = assetsById[assetId];
        if (localAsset && hasLocalAssetFile(localAsset)) {
          try {
            const decoded = await decodeLocalAssetToSkImage(localAsset);
            if (decoded) {
              setCachedImage(assetId, decoded);
              immediateEntries.push([assetId, decoded]);
              continue;
            }
          } catch {
            // Fall through to remote hydration if local decode fails
          }
        }
        remoteAssetIds.push(assetId);
      }

      for (const stickerId of stickerIds) {
        const key = getStickerCacheKey(stickerId);
        const cached = skiaImageCache.get(key);
        if (cached) {
          if (!imagesByKey[key]) immediateEntries.push([key, cached]);
          continue;
        }
        const source = getStickerImageSource(stickerId);
        if (!source) continue;
        try {
          const resolved = Image.resolveAssetSource(source);
          if (!resolved?.uri) continue;
          const data = await Skia.Data.fromURI(resolved.uri);
          const decoded = Skia.Image.MakeImageFromEncoded(data);
          if (decoded) {
            setCachedImage(key, decoded);
            immediateEntries.push([key, decoded]);
          }
        } catch {
          // Gracefully degrade if bundled sticker fails to decode
        }
      }

      commitLoadedEntries(immediateEntries);

      if (!journalId || remoteAssetIds.length === 0) return;

      await Promise.all(
        remoteAssetIds.map(async (assetId) => {
          const meta = photoMetaById.get(assetId);
          const hydrated = await resolveOrHydratePhotoAsset(
            {
              journalId,
              assetId,
              storagePath: meta?.storagePath,
              width: meta?.width,
              height: meta?.height,
            },
            assetsById[assetId]
          );
          if (!hydrated || cancelled) return;
          try {
            const decoded = await decodeLocalAssetToSkImage(hydrated);
            if (decoded) {
              setCachedImage(assetId, decoded);
              commitLoadedEntries([[assetId, decoded]]);
            }
          } catch {
            // Ignore unreadable hydrated images cleanly
          }
        })
      );
    }

    void loadMissingImages();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey]);

  return imagesByKey;
}
