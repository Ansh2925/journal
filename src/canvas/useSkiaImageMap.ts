import { FilterMode, MipmapMode, Skia, SkImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { Image } from 'react-native';
import { resolveStickerId } from '@/document/stickers';
import { JournalPage, LocalAsset } from '@/document/types';
import { resolveOrHydratePhotoAsset } from '@/services/assetHydrationService';
import { getStickerImageSource } from '@/stickers/stickerModules';
import { hasLocalAssetFile, resolveAssetUri } from '@/storage/assetManager';

const MAX_CACHE_ENTRIES = 120;
export const MAX_CONCURRENT_DECODES = 5;
export const MAX_DISPLAY_IMAGE_EDGE = 1600;
const BACKGROUND_PRELOAD_CONCURRENCY = 3;

const skiaImageCache = new Map<string, SkImage>();
const inFlightDecodes = new Map<string, Promise<SkImage | null>>();

function getCachedImage(key: string): SkImage | undefined {
  const existing = skiaImageCache.get(key);
  if (!existing) return undefined;
  // Promote to most-recently-used without destroying backing GPU/CPU texture
  skiaImageCache.delete(key);
  skiaImageCache.set(key, existing);
  return existing;
}

function setCachedImage(key: string, image: SkImage): void {
  if (skiaImageCache.has(key)) {
    skiaImageCache.delete(key);
  } else if (skiaImageCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = skiaImageCache.keys().next().value;
    if (oldestKey) skiaImageCache.delete(oldestKey);
  }
  skiaImageCache.set(key, image);
}

export function getStickerCacheKey(stickerId: string): string {
  return `sticker:${resolveStickerId(stickerId)}`;
}

export function computeDownsampledDimensions(
  width: number,
  height: number,
  maxEdge: number = MAX_DISPLAY_IMAGE_EDGE
): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width, height };
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width, height };
  const ratio = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

/**
 * Shrinks huge camera textures (e.g. 4K+) down to at most `maxEdge` pixels on
 * the longest side before caching in memory so GPU texture usage stays bounded.
 */
function downsampleForDisplay(
  image: SkImage,
  maxEdge: number = MAX_DISPLAY_IMAGE_EDGE
): SkImage {
  const srcW = image.width();
  const srcH = image.height();
  const { width: dstW, height: dstH } = computeDownsampledDimensions(
    srcW,
    srcH,
    maxEdge
  );
  if (dstW >= srcW && dstH >= srcH) {
    return image;
  }

  const surface = Skia.Surface.MakeOffscreen(dstW, dstH);
  if (!surface) {
    return image;
  }

  try {
    const canvas = surface.getCanvas();
    const srcRect = Skia.XYWHRect(0, 0, srcW, srcH);
    const dstRect = Skia.XYWHRect(0, 0, dstW, dstH);
    canvas.drawImageRectOptions(
      image,
      srcRect,
      dstRect,
      FilterMode.Linear,
      MipmapMode.Linear,
      null
    );
    surface.flush();
    const downsampled = surface.makeImageSnapshot();
    if (downsampled) {
      image.dispose();
      return downsampled;
    }
    return image;
  } catch {
    return image;
  } finally {
    surface.dispose();
  }
}

export async function runWithConcurrency<T>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T) => Promise<void>,
  shouldStop?: () => boolean
): Promise<void> {
  if (items.length === 0) return;
  const limit = Math.max(1, Math.min(concurrency, items.length));
  let cursor = 0;

  async function runWorker(): Promise<void> {
    while (cursor < items.length) {
      if (shouldStop?.()) return;
      const index = cursor;
      cursor += 1;
      await worker(items[index]);
    }
  }

  await Promise.all(Array.from({ length: limit }, () => runWorker()));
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
  const decoded = Skia.Image.MakeImageFromEncoded(data);
  if (!decoded) return null;
  return downsampleForDisplay(decoded, MAX_DISPLAY_IMAGE_EDGE);
}

function deduplicateDecode(
  key: string,
  loader: () => Promise<SkImage | null>
): Promise<SkImage | null> {
  const cached = getCachedImage(key);
  if (cached) {
    return Promise.resolve(cached);
  }

  const pending = inFlightDecodes.get(key);
  if (pending) {
    return pending;
  }

  const promise = loader()
    .then((decoded) => {
      if (decoded) {
        setCachedImage(key, decoded);
      }
      return decoded;
    })
    .catch(() => null)
    .finally(() => {
      inFlightDecodes.delete(key);
    });

  inFlightDecodes.set(key, promise);
  return promise;
}

function resolveStickerSkImage(stickerId: string): Promise<SkImage | null> {
  const normalizedId = resolveStickerId(stickerId);
  const key = getStickerCacheKey(normalizedId);

  return deduplicateDecode(key, async () => {
    const source = getStickerImageSource(normalizedId);
    if (!source) return null;
    const resolved = Image.resolveAssetSource(source);
    if (!resolved?.uri) return null;
    const data = await Skia.Data.fromURI(resolved.uri);
    const decoded = Skia.Image.MakeImageFromEncoded(data);
    return decoded ? downsampleForDisplay(decoded, MAX_DISPLAY_IMAGE_EDGE) : null;
  });
}

function resolvePhotoSkImage(
  params: {
    journalId: string;
    assetId: string;
    storagePath?: string;
    width: number;
    height: number;
  },
  localAsset?: LocalAsset
): Promise<SkImage | null> {
  return deduplicateDecode(params.assetId, async () => {
    if (localAsset && hasLocalAssetFile(localAsset)) {
      try {
        const decoded = await decodeLocalAssetToSkImage(localAsset);
        if (decoded) return decoded;
      } catch {
        // Fall through to remote hydration if local decode fails
      }
    }

    if (!params.journalId) return null;
    const hydrated = await resolveOrHydratePhotoAsset(
      {
        journalId: params.journalId,
        assetId: params.assetId,
        storagePath: params.storagePath,
        width: params.width,
        height: params.height,
      },
      localAsset
    );
    if (!hydrated) return null;
    return decodeLocalAssetToSkImage(hydrated);
  });
}

interface DecodeTask {
  key: string;
  run: () => Promise<SkImage | null>;
}

function collectPageMeta(page: JournalPage | null): {
  photoMetaById: Map<string, PhotoHydrationMeta>;
  stickerIds: string[];
} {
  const photoMetaById = new Map<string, PhotoHydrationMeta>();
  const stickerSet = new Set<string>();

  if (page) {
    for (const obj of page.objects) {
      if (obj.objectType === 'photo' && !photoMetaById.has(obj.content.assetId)) {
        photoMetaById.set(obj.content.assetId, {
          assetId: obj.content.assetId,
          storagePath: obj.content.storagePath,
          width: obj.content.sourceWidth,
          height: obj.content.sourceHeight,
        });
      } else if (obj.objectType === 'sticker') {
        stickerSet.add(resolveStickerId(obj.content.stickerId));
      }
    }
  }

  return {
    photoMetaById,
    stickerIds: Array.from(stickerSet),
  };
}

function scheduleNextFrame(callback: () => void): () => void {
  if (typeof requestAnimationFrame === 'function') {
    const id = requestAnimationFrame(callback);
    return () => cancelAnimationFrame(id);
  }
  const timer = setTimeout(callback, 0);
  return () => clearTimeout(timer);
}

/**
 * Warms `skiaImageCache` (and hydrates missing remote photos) in the background
 * for adjacent and frequently referenced pages when a journal is opened.
 * Returns a cancellation callback.
 */
export function preloadJournalAssets(
  pages: readonly JournalPage[],
  assetsById: Record<string, LocalAsset>,
  options?: {
    priorityPageIndex?: number;
    maxPages?: number;
  }
): () => void {
  if (pages.length === 0) return () => undefined;

  const priorityIndex = Math.max(
    0,
    Math.min(pages.length - 1, options?.priorityPageIndex ?? 0)
  );
  const maxPages = Math.max(1, options?.maxPages ?? 5);

  const orderedPages = pages
    .map((page, idx) => ({ page, dist: Math.abs(idx - priorityIndex), idx }))
    .sort((a, b) => a.dist - b.dist || a.idx - b.idx)
    .slice(0, maxPages)
    .map((entry) => entry.page);

  const frequencyByKey = new Map<string, number>();
  for (const page of pages) {
    const seenOnPage = new Set<string>();
    for (const obj of page.objects) {
      const key =
        obj.objectType === 'photo'
          ? obj.content.assetId
          : obj.objectType === 'sticker'
            ? getStickerCacheKey(obj.content.stickerId)
            : null;
      if (key && !seenOnPage.has(key)) {
        seenOnPage.add(key);
        frequencyByKey.set(key, (frequencyByKey.get(key) ?? 0) + 1);
      }
    }
  }

  const seenKeys = new Set<string>();
  const stickerTasks: { key: string; freq: number; run: () => Promise<SkImage | null> }[] = [];
  const localPhotoTasks: { key: string; freq: number; run: () => Promise<SkImage | null> }[] = [];
  const remotePhotoTasks: { key: string; freq: number; run: () => Promise<SkImage | null> }[] = [];

  for (const page of orderedPages) {
    const { photoMetaById, stickerIds } = collectPageMeta(page);

    for (const stickerId of stickerIds) {
      const key = getStickerCacheKey(stickerId);
      if (seenKeys.has(key) || getCachedImage(key)) continue;
      seenKeys.add(key);
      stickerTasks.push({
        key,
        freq: frequencyByKey.get(key) ?? 1,
        run: () => resolveStickerSkImage(stickerId),
      });
    }

    for (const [assetId, meta] of photoMetaById.entries()) {
      if (seenKeys.has(assetId) || getCachedImage(assetId)) continue;
      seenKeys.add(assetId);
      const localAsset = assetsById[assetId];
      const task = {
        key: assetId,
        freq: frequencyByKey.get(assetId) ?? 1,
        run: () =>
          resolvePhotoSkImage(
            {
              journalId: page.journalId,
              assetId,
              storagePath: meta.storagePath,
              width: meta.width,
              height: meta.height,
            },
            localAsset
          ),
      };
      if (localAsset && hasLocalAssetFile(localAsset)) {
        localPhotoTasks.push(task);
      } else {
        remotePhotoTasks.push(task);
      }
    }
  }

  // Frequently reused stickers & local assets preload first, remote photos next
  stickerTasks.sort((a, b) => b.freq - a.freq);
  localPhotoTasks.sort((a, b) => b.freq - a.freq);
  remotePhotoTasks.sort((a, b) => b.freq - a.freq);

  const tasks = [...stickerTasks, ...localPhotoTasks, ...remotePhotoTasks];
  let cancelled = false;

  void runWithConcurrency(
    tasks,
    BACKGROUND_PRELOAD_CONCURRENCY,
    async (task) => {
      await task.run();
    },
    () => cancelled
  );

  return () => {
    cancelled = true;
  };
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
        const cached = getCachedImage(obj.content.assetId);
        if (cached) initial[obj.content.assetId] = cached;
      } else if (obj.objectType === 'sticker') {
        const key = getStickerCacheKey(obj.content.stickerId);
        const cached = getCachedImage(key);
        if (cached) initial[key] = cached;
      }
    }
    return initial;
  });

  const { photoMetaById, stickerIds } = collectPageMeta(page);
  const photoAssetIds = Array.from(photoMetaById.keys());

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
    if (!page) return;
    const journalId = page.journalId;

    const { photoMetaById: activePhotoMeta, stickerIds: activeStickerIds } =
      collectPageMeta(page);

    const pendingBatch = new Map<string, SkImage>();
    let cancelScheduledFlush: (() => void) | null = null;

    function flushBatch(): void {
      cancelScheduledFlush = null;
      if (cancelled || pendingBatch.size === 0) {
        pendingBatch.clear();
        return;
      }
      const entries = Array.from(pendingBatch.entries());
      pendingBatch.clear();

      setImagesByKey((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [key, img] of entries) {
          if (next[key] !== img) {
            next[key] = img;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }

    function queueCommit(key: string, img: SkImage): void {
      if (cancelled) return;
      pendingBatch.set(key, img);
      if (!cancelScheduledFlush) {
        cancelScheduledFlush = scheduleNextFrame(flushBatch);
      }
    }

    const cachedEntries: [string, SkImage][] = [];
    const stickerTasks: DecodeTask[] = [];
    const localPhotoTasks: DecodeTask[] = [];
    const remotePhotoTasks: DecodeTask[] = [];

    for (const stickerId of activeStickerIds) {
      const key = getStickerCacheKey(stickerId);
      const cached = getCachedImage(key);
      if (cached) {
        cachedEntries.push([key, cached]);
      } else {
        stickerTasks.push({
          key,
          run: () => resolveStickerSkImage(stickerId),
        });
      }
    }

    for (const [assetId, meta] of activePhotoMeta.entries()) {
      const cached = getCachedImage(assetId);
      if (cached) {
        cachedEntries.push([assetId, cached]);
        continue;
      }
      const localAsset = assetsById[assetId];
      const task: DecodeTask = {
        key: assetId,
        run: () =>
          resolvePhotoSkImage(
            {
              journalId,
              assetId,
              storagePath: meta.storagePath,
              width: meta.width,
              height: meta.height,
            },
            localAsset
          ),
      };
      if (localAsset && hasLocalAssetFile(localAsset)) {
        localPhotoTasks.push(task);
      } else {
        remotePhotoTasks.push(task);
      }
    }

    if (cachedEntries.length > 0) {
      for (const [key, img] of cachedEntries) {
        pendingBatch.set(key, img);
      }
      flushBatch();
    }

    // Stickers and on-disk photos decode first; remote downloads follow in the same bounded pool.
    const decodeQueue = [...stickerTasks, ...localPhotoTasks, ...remotePhotoTasks];

    void runWithConcurrency(
      decodeQueue,
      MAX_CONCURRENT_DECODES,
      async (task) => {
        const decoded = await task.run();
        if (decoded && !cancelled) {
          queueCommit(task.key, decoded);
        }
      },
      () => cancelled
    );

    return () => {
      cancelled = true;
      cancelScheduledFlush?.();
      cancelScheduledFlush = null;
      pendingBatch.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey]);

  return imagesByKey;
}
