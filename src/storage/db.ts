import * as SQLite from 'expo-sqlite';

const DB_NAME = 'journal_app.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function initializeSchema(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS journals (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT,
      cover_style TEXT NOT NULL,
      cover_color TEXT NOT NULL,
      accent_color TEXT NOT NULL,
      cover_id TEXT,
      cover_type TEXT NOT NULL DEFAULT 'palette',
      default_background_json TEXT NOT NULL,
      page_ids_json TEXT NOT NULL,
      metadata_json TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_profile (
      id TEXT PRIMARY KEY NOT NULL,
      display_name TEXT NOT NULL,
      avatar_color TEXT NOT NULL,
      avatar_uri TEXT,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_preferences (
      user_id TEXT PRIMARY KEY NOT NULL,
      preferences_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_users (
      id TEXT PRIMARY KEY NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      provider TEXT NOT NULL DEFAULT 'email',
      provider_subject TEXT,
      avatar_color TEXT NOT NULL,
      avatar_uri TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_auth_users_email
      ON auth_users (email);

    CREATE TABLE IF NOT EXISTS auth_sessions (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      token TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES auth_users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS supabase_kv (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pages (
      id TEXT PRIMARY KEY NOT NULL,
      journal_id TEXT NOT NULL,
      order_index INTEGER NOT NULL,
      page_type TEXT NOT NULL,
      title TEXT NOT NULL,
      entry_date TEXT NOT NULL,
      document_json TEXT NOT NULL,
      draft_json TEXT,
      draft_updated_at INTEGER,
      thumbnail_asset_id TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (journal_id) REFERENCES journals(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_pages_journal_order
      ON pages (journal_id, order_index);

    CREATE TABLE IF NOT EXISTS local_assets (
      id TEXT PRIMARY KEY NOT NULL,
      journal_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      relative_path TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      width INTEGER NOT NULL,
      height INTEGER NOT NULL,
      byte_size INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_local_assets_journal
      ON local_assets (journal_id);
  `);

  const journalColumns = await db.getAllAsync<{ name: string }>(
    'PRAGMA table_info(journals)'
  );
  const hasMetadata = journalColumns.some((col) => col.name === 'metadata_json');
  if (!hasMetadata) {
    await db.execAsync('ALTER TABLE journals ADD COLUMN metadata_json TEXT;');
  }
  if (!journalColumns.some((col) => col.name === 'cover_id')) {
    await db.execAsync('ALTER TABLE journals ADD COLUMN cover_id TEXT;');
  }
  if (!journalColumns.some((col) => col.name === 'cover_type')) {
    await db.execAsync(
      "ALTER TABLE journals ADD COLUMN cover_type TEXT NOT NULL DEFAULT 'palette';"
    );
  }

  const profileCols = await db.getAllAsync<{ name: string }>(
    'PRAGMA table_info(user_profile)'
  );
  if (!profileCols.some((c) => c.name === 'avatar_uri')) {
    await db.execAsync('ALTER TABLE user_profile ADD COLUMN avatar_uri TEXT;');
  }

  const authUserCols = await db.getAllAsync<{ name: string }>(
    'PRAGMA table_info(auth_users)'
  );
  if (!authUserCols.some((c) => c.name === 'avatar_uri')) {
    await db.execAsync('ALTER TABLE auth_users ADD COLUMN avatar_uri TEXT;');
  }
}

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await initializeSchema(db);
      return db;
    })();
  }
  return dbPromise;
}
