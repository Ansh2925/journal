import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { getDatabase } from '@/storage/db';
import { Database } from '@/types/database';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';

/**
 * Returns true when both `EXPO_PUBLIC_SUPABASE_URL` and
 * `EXPO_PUBLIC_SUPABASE_ANON_KEY` are configured in the environment.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    supabaseUrl &&
      supabaseAnonKey &&
      /^https?:\/\/.+/.test(supabaseUrl)
  );
}

/**
 * Expo-compatible persistent AuthStorage backed by `window.localStorage` on web
 * and `expo-sqlite`'s `supabase_kv` table on iOS/Android.
 */
const expoSqliteAuthStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    }
    try {
      const db = await getDatabase();
      const row = await db.getFirstAsync<{ value: string }>(
        'SELECT value FROM supabase_kv WHERE key = ?',
        key
      );
      return row?.value ?? null;
    } catch {
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // Ignore storage quota errors on web
      }
      return;
    }
    try {
      const db = await getDatabase();
      await db.runAsync(
        `INSERT INTO supabase_kv (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        key,
        value
      );
    } catch {
      // Ignore transient DB lock failures during shutdown
    }
  },

  async removeItem(key: string): Promise<void> {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore
      }
      return;
    }
    try {
      const db = await getDatabase();
      await db.runAsync('DELETE FROM supabase_kv WHERE key = ?', key);
    } catch {
      // Ignore
    }
  },
};

let cachedClient: SupabaseClient<Database> | null = null;
let autoRefreshListenerAttached = false;

export function getSupabaseClient(): SupabaseClient<Database> | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient<Database>(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: expoSqliteAuthStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: Platform.OS === 'web',
        flowType: 'pkce',
      },
    });

    if (Platform.OS !== 'web' && !autoRefreshListenerAttached) {
      autoRefreshListenerAttached = true;
      AppState.addEventListener('change', (state) => {
        if (!cachedClient) return;
        if (state === 'active') {
          void cachedClient.auth.startAutoRefresh();
        } else {
          void cachedClient.auth.stopAutoRefresh();
        }
      });
    }
  }
  return cachedClient;
}

export function requireSupabase(): SupabaseClient<Database> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env.local.'
    );
  }
  return client;
}

export const supabase = getSupabaseClient();
