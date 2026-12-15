import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { requireSupabase } from '@/lib/supabase';
import { withRetry } from './retry';

export type JournalStorageBucket =
  | 'journal-covers'
  | 'journal-images'
  | 'user-avatars';

const BUCKET_LIMITS: Record<JournalStorageBucket, number> = {
  'journal-covers': 10 * 1024 * 1024,
  'journal-images': 10 * 1024 * 1024,
  'user-avatars': 5 * 1024 * 1024,
};

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export function inferImageMimeType(uri: string, explicit?: string): string {
  if (explicit && ALLOWED_IMAGE_MIME_TYPES.has(explicit.toLowerCase())) {
    return explicit.toLowerCase() === 'image/jpg'
      ? 'image/jpeg'
      : explicit.toLowerCase();
  }
  const clean = uri.split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

export function validateUploadFile(params: {
  bucket: JournalStorageBucket;
  byteSize: number;
  mimeType: string;
}): string | null {
  const normalizedMime = params.mimeType.toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.has(normalizedMime)) {
    return 'Only JPEG, PNG, and WebP images are supported.';
  }
  const limit = BUCKET_LIMITS[params.bucket];
  if (params.byteSize <= 0) {
    return 'Selected file is empty or unreadable.';
  }
  if (params.byteSize > limit) {
    const mb = Math.round(limit / (1024 * 1024));
    return `File exceeds the ${mb} MB size limit for ${params.bucket}.`;
  }
  return null;
}

async function readLocalUriBytes(localUri: string): Promise<Uint8Array> {
  if (Platform.OS === 'web') {
    const res = await fetch(localUri);
    const buffer = await res.arrayBuffer();
    return new Uint8Array(buffer);
  }
  const file = new File(localUri);
  return file.bytes();
}

const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();

export async function uploadImageToBucket(params: {
  bucket: JournalStorageBucket;
  ownerFolderId: string;
  localUri: string;
  mimeType?: string;
  fileName?: string;
}): Promise<{ storagePath: string; signedUrl: string | null }> {
  const client = requireSupabase();
  const mimeType = inferImageMimeType(params.localUri, params.mimeType);
  const bytes = await readLocalUriBytes(params.localUri);

  const validationError = validateUploadFile({
    bucket: params.bucket,
    byteSize: bytes.byteLength,
    mimeType,
  });
  if (validationError) {
    throw new Error(validationError);
  }

  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const fileName =
    params.fileName ?? `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const storagePath = `${params.ownerFolderId}/${fileName}`;

  await withRetry(async () => {
    const { error } = await client.storage
      .from(params.bucket)
      .upload(storagePath, bytes, {
        contentType: mimeType,
        upsert: true,
      });
    if (error) throw new Error(error.message);
  });

  const signedUrl = await getSignedStorageUrl(params.bucket, storagePath);
  return { storagePath, signedUrl };
}

export async function getSignedStorageUrl(
  bucket: JournalStorageBucket,
  storagePath: string,
  expiresInSeconds: number = 3600
): Promise<string | null> {
  if (!storagePath) return null;
  const cacheKey = `${bucket}:${storagePath}`;
  const cached = signedUrlCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() + 60_000) {
    return cached.url;
  }

  const client = requireSupabase();
  const { data, error } = await client.storage
    .from(bucket)
    .createSignedUrl(storagePath, expiresInSeconds);
  if (error || !data?.signedUrl) {
    return null;
  }

  signedUrlCache.set(cacheKey, {
    url: data.signedUrl,
    expiresAt: Date.now() + expiresInSeconds * 1000,
  });
  return data.signedUrl;
}

export async function deleteStorageObject(
  bucket: JournalStorageBucket,
  storagePath: string
): Promise<void> {
  if (!storagePath) return;
  const client = requireSupabase();
  const { error } = await client.storage.from(bucket).remove([storagePath]);
  if (error) {
    throw new Error(error.message);
  }
  signedUrlCache.delete(`${bucket}:${storagePath}`);
}
