import { Skia, SkImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { JournalPage, LocalAsset } from '@/document/types';
import { resolveAssetUri } from '@/storage/assetManager';

export function useSkiaImageMap(
  page: JournalPage | null,
  assetsById: Record<string, LocalAsset>
): Record<string, SkImage> {
  const [imagesByAssetId, setImagesByAssetId] = useState<Record<string, SkImage>>({});

  const photoAssetIds = page
    ? Array.from(
        new Set(
          page.objects
            .filter((obj) => obj.objectType === 'photo')
            .map((obj) => obj.content.assetId)
        )
      )
    : [];

  const cacheKey = photoAssetIds
    .map((id) => `${id}:${assetsById[id]?.relativePath ?? ''}`)
    .join('|');

  useEffect(() => {
    let cancelled = false;

    async function loadMissingImages() {
      const entries: [string, SkImage][] = [];

      for (const assetId of photoAssetIds) {
        if (imagesByAssetId[assetId]) continue;
        const asset = assetsById[assetId];
        if (!asset) continue;
        try {
          const uri = resolveAssetUri(asset);
          const data = await Skia.Data.fromURI(uri);
          const decoded = Skia.Image.MakeImageFromEncoded(data);
          if (decoded) {
            entries.push([assetId, decoded]);
          }
        } catch {
          // Ignore unreadable local images cleanly
        }
      }

      if (!cancelled && entries.length > 0) {
        setImagesByAssetId((prev) => {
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

  return imagesByAssetId;
}
