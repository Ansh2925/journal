import { hashPassword, sha256Hex, verifyPassword } from '@/auth/passwordHash';
import { generateId } from '@/document/factories';
import { getDatabase } from './db';
import { listJournals, saveJournal, saveUserProfile } from './journalRepo';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  provider: 'email' | 'google';
  avatarColor: string;
  avatarUri?: string;
  createdAt: number;
}

interface AuthUserRow {
  id: string;
  full_name: string;
  email: string;
  password_hash: string;
  password_salt: string;
  provider: string;
  provider_subject: string | null;
  avatar_color: string;
  avatar_uri: string | null;
  created_at: number;
  updated_at: number;
}

interface AuthSessionRow {
  id: string;
  user_id: string;
  token: string;
  expires_at: number;
  created_at: number;
}

const AVATAR_COLORS = ['#F0A3BF', '#B58E76', '#9BB8A6', '#A4BFE2'];
const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

function rowToAuthUser(row: AuthUserRow): AuthUser {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    provider: row.provider === 'google' ? 'google' : 'email',
    avatarColor: row.avatar_color,
    avatarUri: row.avatar_uri ?? undefined,
    createdAt: row.created_at,
  };
}

function createSessionToken(): string {
  return sha256Hex(
    `sess:${Date.now()}:${Math.random().toString(36).slice(2)}:${Math.random()
      .toString(36)
      .slice(2)}`
  );
}

async function createSessionForUser(user: AuthUser): Promise<string> {
  const db = await getDatabase();
  const now = Date.now();
  const sessionId = generateId('sess');
  const token = createSessionToken();

  await db.runAsync('DELETE FROM auth_sessions');
  await db.runAsync(
    `INSERT INTO auth_sessions (id, user_id, token, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    sessionId,
    user.id,
    token,
    now + SESSION_DURATION_MS,
    now
  );

  await saveUserProfile({
    id: user.id,
    displayName: user.fullName,
    avatarColor: user.avatarColor,
    avatarUri: user.avatarUri,
  });

  return token;
}

async function claimLegacyJournalsIfFirstAccount(user: AuthUser): Promise<void> {
  const db = await getDatabase();
  const countRow = await db.getFirstAsync<{ cnt: number }>(
    'SELECT COUNT(*) AS cnt FROM auth_users'
  );
  if ((countRow?.cnt ?? 0) !== 1) return;

  const existingJournals = await listJournals();
  for (const journal of existingJournals) {
    if (!journal.isSharedWithMe && (!journal.ownerId || journal.ownerId === 'local-user')) {
      await saveJournal({
        ...journal,
        ownerId: user.id,
        ownerName: user.fullName,
      });
    }
  }
}

export async function getActiveSession(): Promise<{
  user: AuthUser;
  token: string;
} | null> {
  const db = await getDatabase();
  const session = await db.getFirstAsync<AuthSessionRow>(
    'SELECT * FROM auth_sessions ORDER BY created_at DESC LIMIT 1'
  );
  if (!session) return null;

  if (session.expires_at < Date.now()) {
    await db.runAsync('DELETE FROM auth_sessions WHERE id = ?', session.id);
    return null;
  }

  const userRow = await db.getFirstAsync<AuthUserRow>(
    'SELECT * FROM auth_users WHERE id = ?',
    session.user_id
  );
  if (!userRow) {
    await db.runAsync('DELETE FROM auth_sessions WHERE id = ?', session.id);
    return null;
  }

  return { user: rowToAuthUser(userRow), token: session.token };
}

export async function registerLocalUser(params: {
  fullName: string;
  email: string;
  password: string;
}): Promise<{ user: AuthUser; token: string }> {
  const db = await getDatabase();
  const normalizedEmail = params.email.trim().toLowerCase();
  const cleanName = params.fullName.trim();

  const existing = await db.getFirstAsync<AuthUserRow>(
    'SELECT * FROM auth_users WHERE email = ?',
    normalizedEmail
  );
  if (existing) {
    throw new Error('An account with this email address already exists.');
  }

  const now = Date.now();
  const { hash, salt } = hashPassword(params.password);
  const avatarColor =
    AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  const userId = generateId('usr');

  await db.runAsync(
    `INSERT INTO auth_users (
      id, full_name, email, password_hash, password_salt,
      provider, provider_subject, avatar_color, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'email', NULL, ?, ?, ?)`,
    userId,
    cleanName,
    normalizedEmail,
    hash,
    salt,
    avatarColor,
    now,
    now
  );

  const user: AuthUser = {
    id: userId,
    fullName: cleanName,
    email: normalizedEmail,
    provider: 'email',
    avatarColor,
    createdAt: now,
  };

  await claimLegacyJournalsIfFirstAccount(user);
  const token = await createSessionForUser(user);
  return { user, token };
}

export async function authenticateLocalUser(params: {
  email: string;
  password: string;
}): Promise<{ user: AuthUser; token: string }> {
  const db = await getDatabase();
  const normalizedEmail = params.email.trim().toLowerCase();

  const row = await db.getFirstAsync<AuthUserRow>(
    'SELECT * FROM auth_users WHERE email = ?',
    normalizedEmail
  );
  if (!row) {
    throw new Error('Invalid email address or password.');
  }

  if (row.provider === 'google' && !row.password_hash) {
    throw new Error(
      'This journal account uses Google Sign-In. Please continue with Google.'
    );
  }

  const valid = verifyPassword(
    params.password,
    row.password_salt,
    row.password_hash
  );
  if (!valid) {
    throw new Error('Invalid email address or password.');
  }

  const user = rowToAuthUser(row);
  const token = await createSessionForUser(user);
  return { user, token };
}

export async function authenticateGoogleProfile(profile: {
  sub: string;
  email: string;
  name: string;
}): Promise<{ user: AuthUser; token: string }> {
  const db = await getDatabase();
  const normalizedEmail = profile.email.trim().toLowerCase();

  const existing = await db.getFirstAsync<AuthUserRow>(
    'SELECT * FROM auth_users WHERE email = ? OR provider_subject = ?',
    normalizedEmail,
    profile.sub
  );

  if (existing) {
    const user = rowToAuthUser(existing);
    const token = await createSessionForUser(user);
    return { user, token };
  }

  const now = Date.now();
  const avatarColor = AVATAR_COLORS[0];
  const userId = generateId('usr');
  const cleanName = profile.name.trim() || normalizedEmail.split('@')[0];

  await db.runAsync(
    `INSERT INTO auth_users (
      id, full_name, email, password_hash, password_salt,
      provider, provider_subject, avatar_color, created_at, updated_at
    ) VALUES (?, ?, ?, '', '', 'google', ?, ?, ?, ?)`,
    userId,
    cleanName,
    normalizedEmail,
    profile.sub,
    avatarColor,
    now,
    now
  );

  const user: AuthUser = {
    id: userId,
    fullName: cleanName,
    email: normalizedEmail,
    provider: 'google',
    avatarColor,
    createdAt: now,
  };

  await claimLegacyJournalsIfFirstAccount(user);
  const token = await createSessionForUser(user);
  return { user, token };
}

export async function resetLocalUserPassword(params: {
  email: string;
  newPassword: string;
}): Promise<void> {
  const db = await getDatabase();
  const normalizedEmail = params.email.trim().toLowerCase();

  const row = await db.getFirstAsync<AuthUserRow>(
    'SELECT * FROM auth_users WHERE email = ?',
    normalizedEmail
  );
  if (!row) {
    throw new Error('No local account matches that email address.');
  }

  const { hash, salt } = hashPassword(params.newPassword);
  await db.runAsync(
    `UPDATE auth_users
     SET password_hash = ?, password_salt = ?, provider = 'email', updated_at = ?
     WHERE id = ?`,
    hash,
    salt,
    Date.now(),
    row.id
  );
}

export async function updateAuthUserDisplayName(
  userId: string,
  displayName: string
): Promise<void> {
  const db = await getDatabase();
  const clean = displayName.trim();
  if (!clean) return;
  await db.runAsync(
    'UPDATE auth_users SET full_name = ?, updated_at = ? WHERE id = ?',
    clean,
    Date.now(),
    userId
  );
}

export async function updateAuthUserProfile(params: {
  userId: string;
  fullName: string;
  avatarUri?: string | null;
}): Promise<AuthUser | null> {
  const db = await getDatabase();
  const cleanName = params.fullName.trim();
  if (!cleanName) {
    throw new Error('Full name cannot be empty.');
  }
  const now = Date.now();
  await db.runAsync(
    `UPDATE auth_users
     SET full_name = ?, avatar_uri = ?, updated_at = ?
     WHERE id = ?`,
    cleanName,
    params.avatarUri === undefined ? null : params.avatarUri,
    now,
    params.userId
  );

  const row = await db.getFirstAsync<AuthUserRow>(
    'SELECT * FROM auth_users WHERE id = ?',
    params.userId
  );
  if (!row) return null;
  const user = rowToAuthUser(row);
  await saveUserProfile({
    id: user.id,
    displayName: user.fullName,
    avatarColor: user.avatarColor,
    avatarUri: user.avatarUri,
  });
  return user;
}

export async function clearActiveSession(): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM auth_sessions');
}
