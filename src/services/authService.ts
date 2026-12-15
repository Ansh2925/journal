import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { getSupabaseClient, requireSupabase } from '@/lib/supabase';
import { AuthUser } from '@/storage/authRepo';
import { ProfileRow } from '@/types/database';
import { getSignedStorageUrl } from './storageService';

const DEFAULT_AVATAR_COLOR = '#F0A3BF';

function extractAuthParam(url: string, key: string): string | null {
  const hashIdx = url.indexOf('#');
  const queryIdx = url.indexOf('?');
  const segments: string[] = [];
  if (hashIdx !== -1) segments.push(url.slice(hashIdx + 1));
  if (queryIdx !== -1) {
    const end = hashIdx !== -1 && hashIdx > queryIdx ? hashIdx : url.length;
    segments.push(url.slice(queryIdx + 1, end));
  }
  for (const seg of segments) {
    const params = new URLSearchParams(seg);
    const val = params.get(key);
    if (val) return val;
  }
  return null;
}

async function resolveAvatarDisplayUrl(
  rawUrl: string | null | undefined
): Promise<string | undefined> {
  if (!rawUrl) return undefined;
  if (/^https?:\/\//i.test(rawUrl) || rawUrl.startsWith('file://')) {
    return rawUrl;
  }
  if (rawUrl.startsWith('user-avatars/')) {
    const path = rawUrl.slice('user-avatars/'.length);
    return (await getSignedStorageUrl('user-avatars', path)) ?? undefined;
  }
  return (await getSignedStorageUrl('user-avatars', rawUrl)) ?? undefined;
}

async function mapSupabaseUser(params: {
  id: string;
  email?: string;
  userMetadata?: Record<string, unknown>;
  appMetadata?: Record<string, unknown>;
  createdAt?: string;
  profileRow?: ProfileRow | null;
}): Promise<AuthUser> {
  const metaName =
    typeof params.userMetadata?.full_name === 'string'
      ? params.userMetadata.full_name
      : typeof params.userMetadata?.name === 'string'
        ? params.userMetadata.name
        : '';

  const metaAvatar =
    typeof params.userMetadata?.avatar_url === 'string'
      ? params.userMetadata.avatar_url
      : undefined;

  const email = params.profileRow?.email || params.email || '';
  const fullName =
    params.profileRow?.full_name?.trim() ||
    metaName.trim() ||
    email.split('@')[0] ||
    'Journal Owner';

  const rawAvatar = params.profileRow?.avatar_url ?? metaAvatar ?? undefined;
  const avatarUri = await resolveAvatarDisplayUrl(rawAvatar);
  const provider =
    params.appMetadata?.provider === 'google' ? 'google' : 'email';

  return {
    id: params.id,
    fullName,
    email,
    provider,
    avatarColor: DEFAULT_AVATAR_COLOR,
    avatarUri,
    createdAt: params.createdAt ? Date.parse(params.createdAt) || Date.now() : Date.now(),
  };
}

async function ensureProfileRecord(params: {
  id: string;
  fullName: string;
  email: string;
  avatarUrl?: string | null;
}): Promise<ProfileRow | null> {
  const client = requireSupabase();
  const { data: existing } = await client
    .from('profiles')
    .select('*')
    .eq('id', params.id)
    .maybeSingle();

  if (existing) {
    return existing;
  }

  const { data: inserted, error } = await client
    .from('profiles')
    .upsert({
      id: params.id,
      full_name: params.fullName,
      email: params.email,
      avatar_url: params.avatarUrl ?? null,
    })
    .select('*')
    .single();

  if (error) {
    return null;
  }
  return inserted;
}

export async function signUpWithSupabase(params: {
  fullName: string;
  email: string;
  password: string;
}): Promise<{
  user: AuthUser | null;
  token: string | null;
  needsEmailConfirmation: boolean;
}> {
  const client = requireSupabase();
  const email = params.email.trim().toLowerCase();
  const fullName = params.fullName.trim();

  const { data, error } = await client.auth.signUp({
    email,
    password: params.password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: Linking.createURL('auth'),
    },
  });

  if (error) {
    throw new Error(error.message);
  }
  if (!data.user) {
    throw new Error('Unable to create account.');
  }

  if (!data.session) {
    return { user: null, token: null, needsEmailConfirmation: true };
  }

  const profileRow = await ensureProfileRecord({
    id: data.user.id,
    fullName,
    email: data.user.email ?? email,
  });

  const mapped = await mapSupabaseUser({
    id: data.user.id,
    email: data.user.email,
    userMetadata: data.user.user_metadata,
    appMetadata: data.user.app_metadata,
    createdAt: data.user.created_at,
    profileRow,
  });

  return {
    user: mapped,
    token: data.session.access_token,
    needsEmailConfirmation: false,
  };
}

export async function signInWithSupabase(params: {
  email: string;
  password: string;
}): Promise<{ user: AuthUser; token: string }> {
  const client = requireSupabase();
  const email = params.email.trim().toLowerCase();

  const { data, error } = await client.auth.signInWithPassword({
    email,
    password: params.password,
  });
  if (error || !data.user || !data.session) {
    throw new Error(error?.message || 'Invalid email address or password.');
  }

  const profileRow = await ensureProfileRecord({
    id: data.user.id,
    fullName:
      (data.user.user_metadata?.full_name as string | undefined) ||
      email.split('@')[0],
    email: data.user.email ?? email,
    avatarUrl: (data.user.user_metadata?.avatar_url as string | undefined) ?? null,
  });

  const user = await mapSupabaseUser({
    id: data.user.id,
    email: data.user.email,
    userMetadata: data.user.user_metadata,
    appMetadata: data.user.app_metadata,
    createdAt: data.user.created_at,
    profileRow,
  });

  return { user, token: data.session.access_token };
}

export type SupabaseGoogleAuthResult =
  | { status: 'success'; user: AuthUser; token: string }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

export async function signInWithGoogleSupabase(): Promise<SupabaseGoogleAuthResult> {
  const client = requireSupabase();
  try {
    const redirectTo = Linking.createURL('auth');
    const { data, error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: Platform.OS !== 'web',
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });

    if (error || !data?.url) {
      return {
        status: 'error',
        message: error?.message || 'Unable to start Google OAuth session.',
      };
    }

    if (Platform.OS === 'web') {
      // Browser navigates away via OAuth redirect
      return { status: 'cancelled' };
    }

    const browserResult = await WebBrowser.openAuthSessionAsync(
      data.url,
      redirectTo
    );
    if (
      browserResult.type === 'cancel' ||
      browserResult.type === 'dismiss'
    ) {
      return { status: 'cancelled' };
    }

    if (browserResult.type !== 'success' || !browserResult.url) {
      return {
        status: 'error',
        message: 'Google authentication did not return a callback URL.',
      };
    }

    const oauthErr = extractAuthParam(browserResult.url, 'error_description')
      || extractAuthParam(browserResult.url, 'error');
    if (oauthErr) {
      return { status: 'error', message: oauthErr };
    }

    const code = extractAuthParam(browserResult.url, 'code');
    let sessionData;

    if (code) {
      const exchanged = await client.auth.exchangeCodeForSession(code);
      if (exchanged.error || !exchanged.data.session || !exchanged.data.user) {
        return {
          status: 'error',
          message:
            exchanged.error?.message ||
            'Unable to exchange Google authorization code.',
        };
      }
      sessionData = exchanged.data;
    } else {
      const accessToken = extractAuthParam(browserResult.url, 'access_token');
      const refreshToken = extractAuthParam(browserResult.url, 'refresh_token');
      if (!accessToken || !refreshToken) {
        return {
          status: 'error',
          message: 'No Supabase session tokens returned from Google OAuth.',
        };
      }
      const settled = await client.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (settled.error || !settled.data.session || !settled.data.user) {
        return {
          status: 'error',
          message: settled.error?.message || 'Unable to verify Google session.',
        };
      }
      sessionData = settled.data;
    }

    if (!sessionData.user || !sessionData.session) {
      return {
        status: 'error',
        message: 'Google authentication returned an incomplete session.',
      };
    }

    const supaUser = sessionData.user;
    const accessSessionToken = sessionData.session.access_token;
    const profileRow = await ensureProfileRecord({
      id: supaUser.id,
      fullName:
        (supaUser.user_metadata?.full_name as string | undefined) ||
        (supaUser.user_metadata?.name as string | undefined) ||
        (supaUser.email ?? 'user').split('@')[0],
      email: supaUser.email ?? '',
      avatarUrl: (supaUser.user_metadata?.avatar_url as string | undefined) ?? null,
    });

    const user = await mapSupabaseUser({
      id: supaUser.id,
      email: supaUser.email,
      userMetadata: supaUser.user_metadata,
      appMetadata: supaUser.app_metadata,
      createdAt: supaUser.created_at,
      profileRow,
    });

    return {
      status: 'success',
      user,
      token: accessSessionToken,
    };
  } catch (err) {
    return {
      status: 'error',
      message:
        err instanceof Error ? err.message : 'Google authentication failed.',
    };
  }
}

export async function restoreSupabaseSession(): Promise<{
  user: AuthUser;
  token: string;
} | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data, error } = await client.auth.getSession();
  if (error || !data.session?.user) return null;

  const supaUser = data.session.user;
  const { data: profileRow } = await client
    .from('profiles')
    .select('*')
    .eq('id', supaUser.id)
    .maybeSingle();

  const user = await mapSupabaseUser({
    id: supaUser.id,
    email: supaUser.email,
    userMetadata: supaUser.user_metadata,
    appMetadata: supaUser.app_metadata,
    createdAt: supaUser.created_at,
    profileRow,
  });

  return { user, token: data.session.access_token };
}

export async function updateSupabaseProfile(params: {
  userId: string;
  fullName: string;
  avatarStoragePath?: string | null;
}): Promise<AuthUser> {
  const client = requireSupabase();
  const cleanName = params.fullName.trim();
  if (!cleanName) {
    throw new Error('Full name cannot be empty.');
  }

  const updatePayload: { full_name: string; avatar_url?: string | null } = {
    full_name: cleanName,
  };
  if (params.avatarStoragePath !== undefined) {
    updatePayload.avatar_url = params.avatarStoragePath;
  }

  const { data: profileRow, error } = await client
    .from('profiles')
    .update(updatePayload)
    .eq('id', params.userId)
    .select('*')
    .single();

  if (error || !profileRow) {
    throw new Error(error?.message || 'Unable to update profile.');
  }

  await client.auth.updateUser({
    data: {
      full_name: cleanName,
      ...(params.avatarStoragePath !== undefined
        ? { avatar_url: params.avatarStoragePath }
        : {}),
    },
  });

  const { data: userRes } = await client.auth.getUser();
  return mapSupabaseUser({
    id: profileRow.id,
    email: profileRow.email,
    userMetadata: userRes.user?.user_metadata,
    appMetadata: userRes.user?.app_metadata,
    createdAt: profileRow.created_at,
    profileRow,
  });
}

export async function sendSupabasePasswordReset(email: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.auth.resetPasswordForEmail(
    email.trim().toLowerCase(),
    {
      redirectTo: Linking.createURL('auth'),
    }
  );
  if (error) {
    throw new Error(error.message);
  }
}

export async function updateSupabasePassword(newPassword: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) {
    throw new Error(error.message);
  }
}

export async function signOutSupabase(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) {
    throw new Error(error.message);
  }
}
