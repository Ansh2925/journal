import { Skia, SkImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { Image } from 'react-native';
import { getStickerImageSource } from '@/stickers/stickerModules';
import { resolveStickerId } from '@/document/stickers';
import { JournalPage, LocalAsset } from '@/document/types';
import { resolveAssetUri } from '@/storage/assetManager';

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

  const photoAssetIds = page
    ? Array.from(
        new Set(
          page.objects
            .filter((obj) => obj.objectType === 'photo')
            .map((obj) => obj.content.assetId)
        )
      )
    : [];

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
    ...photoAssetIds.map((id) => `${id}:${assetsById[id]?.relativePath ?? ''}`),
    ...stickerIds.map((id) => `sticker:${id}`),
  ].join('|');

  useEffect(() => {
    let cancelled = false;

    async function loadMissingImages() {
      const entries: [string, SkImage][] = [];

      for (const assetId of photoAssetIds) {
        const cached = skiaImageCache.get(assetId);
        if (cached) {
          if (!imagesByKey[assetId]) entries.push([assetId, cached]);
          continue;
        }
        const asset = assetsById[assetId];
        if (!asset) continue;
        try {
          const uri = resolveAssetUri(asset);
          const data = await Skia.Data.fromURI(uri);
          const decoded = Skia.Image.MakeImageFromEncoded(data);
          if (decoded) {
            setCachedImage(assetId, decoded);
            entries.push([assetId, decoded]);
          }
        } catch {
          // Ignore unreadable local images cleanly
        }
      }

      for (const stickerId of stickerIds) {
        const key = getStickerCacheKey(stickerId);
        const cached = skiaImageCache.get(key);
        if (cached) {
          if (!imagesByKey[key]) entries.push([key, cached]);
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
            entries.push([key, decoded]);
          }
        } catch {
          // Gracefully degrade if bundled sticker fails to decode
        }
      }

      if (!cancelled && entries.length > 0) {
        setImagesByKey((prev) => {
          const next = { ...prev };
          for (const [id, img] of entries) {
            next[id] = img;
          }
          return next;
        });
      }
    }

    void loadMissingImages();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey]);

  return imagesByKey;
}
