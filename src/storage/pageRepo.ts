import { JournalPage } from '@/document/types';
import { getDatabase } from './db';

interface PageRow {
  id: string;
  journal_id: string;
  order_index: number;
  page_type: string;
  title: string;
  entry_date: string;
  document_json: string;
  draft_json: string | null;
  draft_updated_at: number | null;
  thumbnail_asset_id: string | null;
  created_at: number;
  updated_at: number;
}

export interface LoadedPageResult {
  page: JournalPage;
  hasRecoverableDraft: boolean;
  draftPage?: JournalPage;
}

function parsePageJson(raw: string): JournalPage {
  const parsed = JSON.parse(raw) as JournalPage;
  return {
    ...parsed,
    objects: [...(parsed.objects ?? [])].sort((a, b) => a.layerOrder - b.layerOrder),
  };
}

export async function listPagesByJournal(journalId: string): Promise<JournalPage[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<PageRow>(
    'SELECT * FROM pages WHERE journal_id = ? ORDER BY order_index ASC, created_at ASC',
    journalId
  );
  return rows.map((row) => parsePageJson(row.document_json));
}

export async function getPageById(pageId: string): Promise<LoadedPageResult | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<PageRow>(
    'SELECT * FROM pages WHERE id = ?',
    pageId
  );
  if (!row) {
    return null;
  }

  const page = parsePageJson(row.document_json);
  const hasRecoverableDraft = Boolean(
    row.draft_json && row.draft_updated_at && row.draft_updated_at > row.updated_at
  );

  return {
    page,
    hasRecoverableDraft,
    draftPage: hasRecoverableDraft && row.draft_json ? parsePageJson(row.draft_json) : undefined,
  };
}

async function syncJournalPageIds(journalId: string, updatedAt: number): Promise<void> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ id: string }>(
    'SELECT id FROM pages WHERE journal_id = ? ORDER BY order_index ASC, created_at ASC',
    journalId
  );
  const pageIds = rows.map((r) => r.id);
  await db.runAsync(
    'UPDATE journals SET page_ids_json = ?, updated_at = ? WHERE id = ?',
    JSON.stringify(pageIds),
    updatedAt,
    journalId
  );
}

export async function savePage(page: JournalPage): Promise<void> {
  const db = await getDatabase();
  const normalized: JournalPage = {
    ...page,
    objects: [...page.objects].sort((a, b) => a.layerOrder - b.layerOrder),
  };

  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync(
      `INSERT INTO pages (
        id, journal_id, order_index, page_type, title, entry_date,
        document_json, draft_json, draft_updated_at, thumbnail_asset_id,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        order_index = excluded.order_index,
        page_type = excluded.page_type,
        title = excluded.title,
        entry_date = excluded.entry_date,
        document_json = excluded.document_json,
        draft_json = NULL,
        draft_updated_at = NULL,
        thumbnail_asset_id = excluded.thumbnail_asset_id,
        updated_at = excluded.updated_at`,
      normalized.id,
      normalized.journalId,
      normalized.orderIndex,
      normalized.pageType,
      normalized.title,
      normalized.entryDate,
      JSON.stringify(normalized),
      normalized.thumbnailAssetId ?? null,
      normalized.createdAt,
      normalized.updatedAt
    );

    const rows = await txn.getAllAsync<{ id: string }>(
      'SELECT id FROM pages WHERE journal_id = ? ORDER BY order_index ASC, created_at ASC',
      normalized.journalId
    );
    await txn.runAsync(
      'UPDATE journals SET page_ids_json = ?, updated_at = ? WHERE id = ?',
      JSON.stringify(rows.map((r) => r.id)),
      normalized.updatedAt,
      normalized.journalId
    );
  });
}

export async function savePageDraft(page: JournalPage): Promise<void> {
  const db = await getDatabase();
  const now = Date.now();
  await db.runAsync(
    'UPDATE pages SET draft_json = ?, draft_updated_at = ? WHERE id = ?',
    JSON.stringify(page),
    now,
    page.id
  );
}

export async function discardPageDraft(pageId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE pages SET draft_json = NULL, draft_updated_at = NULL WHERE id = ?',
    pageId
  );
}

export async function deletePage(pageId: string, journalId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM pages WHERE id = ?', pageId);
  await syncJournalPageIds(journalId, Date.now());
}
