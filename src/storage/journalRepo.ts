import { PAPER_BACKGROUNDS } from '@/document/constants';
import { CoverStyle, Journal, PaperBackground } from '@/document/types';
import { deleteAssetsForJournal } from './assetManager';
import { getDatabase } from './db';

interface JournalRow {
  id: string;
  title: string;
  subtitle: string | null;
  cover_style: string;
  cover_color: string;
  accent_color: string;
  default_background_json: string;
  page_ids_json: string;
  created_at: number;
  updated_at: number;
}

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function rowToJournal(row: JournalRow): Journal {
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle ?? undefined,
    coverStyle: row.cover_style as CoverStyle,
    coverColor: row.cover_color,
    accentColor: row.accent_color,
    defaultBackground: safeParseJson<PaperBackground>(
      row.default_background_json,
      PAPER_BACKGROUNDS[0]
    ),
    pageIds: safeParseJson<string[]>(row.page_ids_json, []),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listJournals(): Promise<Journal[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<JournalRow>(
    'SELECT * FROM journals ORDER BY updated_at DESC'
  );
  return rows.map(rowToJournal);
}

export async function getJournalById(journalId: string): Promise<Journal | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<JournalRow>(
    'SELECT * FROM journals WHERE id = ?',
    journalId
  );
  return row ? rowToJournal(row) : null;
}

export async function saveJournal(journal: Journal): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO journals (
      id, title, subtitle, cover_style, cover_color, accent_color,
      default_background_json, page_ids_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      subtitle = excluded.subtitle,
      cover_style = excluded.cover_style,
      cover_color = excluded.cover_color,
      accent_color = excluded.accent_color,
      default_background_json = excluded.default_background_json,
      page_ids_json = excluded.page_ids_json,
      updated_at = excluded.updated_at`,
    journal.id,
    journal.title,
    journal.subtitle ?? null,
    journal.coverStyle,
    journal.coverColor,
    journal.accentColor,
    JSON.stringify(journal.defaultBackground),
    JSON.stringify(journal.pageIds),
    journal.createdAt,
    journal.updatedAt
  );
}

export async function deleteJournal(journalId: string): Promise<void> {
  await deleteAssetsForJournal(journalId);
  const db = await getDatabase();
  await db.runAsync('DELETE FROM journals WHERE id = ?', journalId);
}
