import { Directory, File, Paths } from 'expo-file-system';
import { generateId } from '@/document/factories';
import { LocalAsset, LocalAssetKind } from '@/document/types';
import { getDatabase } from './db';

interface AssetRow {
  id: string;
  journal_id: string;
  kind: string;
  relative_path: string;
  mime_type: string;
  width: number;
  height: number;
  byte_size: number;
  created_at: number;
}

const ROOT_ASSET_FOLDER = 'journal-assets';

function rowToAsset(row: AssetRow): LocalAsset {
  return {
    id: row.id,
    journalId: row.journal_id,
    kind: row.kind as LocalAssetKind,
    relativePath: row.relative_path,
    mimeType: row.mime_type,
    width: row.width,
    height: row.height,
    byteSize: row.byte_size,
    createdAt: row.created_at,
  };
}

function getExtensionFromUri(uri: string, mimeType?: string): string {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  const cleanUri = uri.split('?')[0];
  const ext = cleanUri.split('.').pop()?.toLowerCase();
  if (ext && ext.length <= 5 && /^[a-z0-9]+$/.test(ext)) {
    return ext;
  }
  return 'jpg';
}

function ensureJournalAssetDirectory(journalId: string): Directory {
  const dir = new Directory(Paths.document, ROOT_ASSET_FOLDER, journalId);
  dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export function resolveAssetUri(asset: Pick<LocalAsset, 'relativePath'>): string {
  const file = new File(Paths.document, asset.relativePath);
  return file.uri;
}

export async function importLocalImageAsset(params: {
  journalId: string;
  sourceUri: string;
  kind?: LocalAssetKind;
  width: number;
  height: number;
  mimeType?: string;
}): Promise<LocalAsset> {
  const kind: LocalAssetKind = params.kind ?? 'photo';
  const mimeType = params.mimeType ?? 'image/jpeg';
  const assetId = generateId('ast');
  const ext = getExtensionFromUri(params.sourceUri, mimeType);
  const fileName = `${assetId}.${ext}`;
  const relativePath = `${ROOT_ASSET_FOLDER}/${params.journalId}/${fileName}`;

  const destDir = ensureJournalAssetDirectory(params.journalId);
  const srcFile = new File(params.sourceUri);
  const destFile = new File(destDir, fileName);

  await srcFile.copy(destFile, { overwrite: true });

  const info = destFile.info();
  const byteSize = typeof info.size === 'number' ? info.size : 0;

  const asset: LocalAsset = {
    id: assetId,
    journalId: params.journalId,
    kind,
    relativePath,
    mimeType,
    width: params.width,
    height: params.height,
    byteSize,
    createdAt: Date.now(),
  };

  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO local_assets (
      id, journal_id, kind, relative_path, mime_type, width, height, byte_size, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    asset.id,
    asset.journalId,
    asset.kind,
    asset.relativePath,
    asset.mimeType,
    asset.width,
    asset.height,
    asset.byteSize,
    asset.createdAt
  );

  return asset;
}

export async function getAssetById(assetId: string): Promise<LocalAsset | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<AssetRow>(
    'SELECT * FROM local_assets WHERE id = ?',
    assetId
  );
  return row ? rowToAsset(row) : null;
}

export async function listLocalAssets(journalId?: string): Promise<LocalAsset[]> {
  const db = await getDatabase();
  const rows = journalId
    ? await db.getAllAsync<AssetRow>(
        'SELECT * FROM local_assets WHERE journal_id = ? ORDER BY created_at DESC',
        journalId
      )
    : await db.getAllAsync<AssetRow>(
        'SELECT * FROM local_assets ORDER BY created_at DESC'
      );
  return rows.map(rowToAsset);
}

export async function deleteLocalAsset(assetId: string): Promise<void> {
  const asset = await getAssetById(assetId);
  if (asset) {
    const file = new File(Paths.document, asset.relativePath);
    if (file.exists) {
      file.delete();
    }
  }
  const db = await getDatabase();
  await db.runAsync('DELETE FROM local_assets WHERE id = ?', assetId);
}

export async function deleteAssetsForJournal(journalId: string): Promise<void> {
  const dir = new Directory(Paths.document, ROOT_ASSET_FOLDER, journalId);
  if (dir.exists) {
    dir.delete();
  }
  const db = await getDatabase();
  await db.runAsync('DELETE FROM local_assets WHERE journal_id = ?', journalId);
}

/**
 * Copies a user-selected profile photo to local FileSystem storage and returns its persistent URI.
 */
export async function saveUserAvatarImage(
  userId: string,
  sourceUri: string
): Promise<string> {
  const dir = new Directory(Paths.document, ROOT_ASSET_FOLDER, 'avatars');
  dir.create({ intermediates: true, idempotent: true });
  const ext = getExtensionFromUri(sourceUri);
  const fileName = `${userId}_${Date.now()}.${ext}`;
  const srcFile = new File(sourceUri);
  const destFile = new File(dir, fileName);
  await srcFile.copy(destFile, { overwrite: true });
  return destFile.uri;
}
