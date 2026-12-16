import { File } from 'expo-file-system';
import { LocalAsset } from '@/document/types';
import { isSupabaseConfigured } from '@/lib/supabase';
import { isUuid } from '@/services/retry';
import { getSignedStorageUrl } from '@/services/storageService';
import {
  buildLocalAssetRelativePath,
  buildPhotoStoragePath,
  ensureJournalAssetDirectory,
  getAssetById,
  getPhotoFileName,
  hasLocalAssetFile,
  inferMimeTypeFromFileName,
  upsertLocalAsset,
} from '@/storage/assetManager';
import { useLibraryStore } from '@/store/useLibraryStore';

export interface HydratePhotoParams {
  journalId: string;
  assetId: string;
  storagePath?: string;
  width?: number;
  height?: number;
}

const PHOTO_BUCKET = 'journal-images' as const;

/**
 * Deduplicates concurrent hydration downloads so fast page switches or
 * parallel Skia previews never fetch the same remote photo twice.
 */
const inFlightDownloads = new Map<string, Promise<LocalAsset | null>>();

function getDownloadKey(journalId: string, assetId: string): string {
  return `${journalId}:${assetId}`;
}

/**
 * Checks whether a cached LocalAsset exists both in metadata and on disk,
 * updating the store if found via SQLite lookup.
 */
async function findExistingLocalAssetOnDisk(
  assetId: string,
  cachedAsset?: LocalAsset
): Promise<LocalAsset | null> {
  if (cachedAsset && hasLocalAssetFile(cachedAsset)) {
    return cachedAsset;
  }

  const dbAsset = await getAssetById(assetId);
  if (dbAsset && hasLocalAssetFile(dbAsset)) {
    useLibraryStore.getState().registerHydratedAsset(dbAsset);
    return dbAsset;
  }

  return null;
}

async function downloadAndPersistRemotePhoto(
  params: HydratePhotoParams
): Promise<LocalAsset | null> {
  const { journalId, assetId } = params;
  if (!isSupabaseConfigured() || !isUuid(journalId)) {
    return null;
  }

  const dbAsset = await getAssetById(assetId);
  if (dbAsset && hasLocalAssetFile(dbAsset)) {
    useLibraryStore.getState().registerHydratedAsset(dbAsset);
    return dbAsset;
  }

  const resolvedStoragePath =
    params.storagePath ||
    buildPhotoStoragePath(journalId, assetId, dbAsset?.relativePath);

  const signedUrl = await getSignedStorageUrl(PHOTO_BUCKET, resolvedStoragePath);
  if (!signedUrl) {
    return null;
  }

  const fileName = getPhotoFileName(assetId, resolvedStoragePath);
  const destDir = ensureJournalAssetDirectory(journalId);
  const destFile = new File(destDir, fileName);

  const downloadedFile = await File.downloadFileAsync(signedUrl, destFile, {
    idempotent: true,
  });

  if (!downloadedFile.exists) {
    return null;
  }

  const info = downloadedFile.info();
  const byteSize = typeof info.size === 'number' ? info.size : 0;
  if (byteSize <= 0) {
    try {
      downloadedFile.delete();
    } catch {
      // Ignore cleanup errors for empty downloads
    }
    return null;
  }

  const hydratedAsset: LocalAsset = {
    id: assetId,
    journalId,
    kind: 'photo',
    relativePath: buildLocalAssetRelativePath(journalId, fileName),
    mimeType: inferMimeTypeFromFileName(fileName),
    width: params.width && params.width > 0 ? params.width : (dbAsset?.width ?? 1000),
    height: params.height && params.height > 0 ? params.height : (dbAsset?.height ?? 1000),
    byteSize,
    createdAt: dbAsset?.createdAt ?? Date.now(),
  };

  await upsertLocalAsset(hydratedAsset);
  useLibraryStore.getState().registerHydratedAsset(hydratedAsset);
  return hydratedAsset;
}

/**
 * Downloads a missing photo from Supabase Storage (`journal-images`) into
 * `Paths.document/journal-assets/<journalId>/<assetId>.<ext>`, persists its
 * metadata in SQLite `local_assets`, and syncs `useLibraryStore.assets`.
 */
export function hydrateRemotePhotoAsset(
  params: HydratePhotoParams
): Promise<LocalAsset | null> {
  const key = getDownloadKey(params.journalId, params.assetId);
  const existingPromise = inFlightDownloads.get(key);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = downloadAndPersistRemotePhoto(params)
    .catch(() => null)
    .finally(() => {
      inFlightDownloads.delete(key);
    });

  inFlightDownloads.set(key, promise);
  return promise;
}

/**
 * Local-first cache-aside resolver for page photos:
 * 1. Returns immediately with zero network I/O when the file exists on disk.
 * 2. Otherwise hydrates once from Supabase Storage and caches locally.
 */
export async function resolveOrHydratePhotoAsset(
  params: HydratePhotoParams,
  cachedAsset?: LocalAsset
): Promise<LocalAsset | null> {
  const localAsset = await findExistingLocalAssetOnDisk(params.assetId, cachedAsset);
  if (localAsset) {
    return localAsset;
  }
  return hydrateRemotePhotoAsset(params);
}
