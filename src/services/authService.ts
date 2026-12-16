import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { getSupabaseClient, requireSupabase } from '@/lib/supabase';
import { AuthUser } from '@/storage/authRepo';
import { ProfileRow } from '@/types/database';
import { getSignedStorageUrl } from './storageService';

try {
  WebBrowser.maybeCompleteAuthSession();
} catch {
  // Ignore outside browser/native auth session contexts
}

const DEFAULT_AVATAR_COLOR = '#F0A3BF';

export function getOAuthRedirectUri(): string {
  return Linking.createURL('auth/callback');
}

function sanitizeUrlForLog(rawUrl: string): string {
  try {
    const queryIdx = rawUrl.indexOf('?');
    const hashIdx = rawUrl.indexOf('#');
    const baseEnd =
      queryIdx !== -1 && hashIdx !== -1
        ? Math.min(queryIdx, hashIdx)
        : queryIdx !== -1
          ? queryIdx
          : hashIdx !== -1
            ? hashIdx
            : rawUrl.length;
    const base = rawUrl.slice(0, baseEnd);
    const sensitiveKeys = new Set([
      'code',
      'access_token',
      'refresh_token',
      'id_token',
      'provider_token',
      'provider_refresh_token',
      'client_secret',
    ]);
    const parts: string[] = [];
    if (queryIdx !== -1) {
      const qEnd = hashIdx > queryIdx ? hashIdx : rawUrl.length;
      const qp = new URLSearchParams(rawUrl.slice(queryIdx + 1, qEnd));
      for (const k of Array.from(qp.keys())) {
        if (sensitiveKeys.has(k)) qp.set(k, '[REDACTED]');
      }
      parts.push(`?${qp.toString()}`);
    }
    if (hashIdx !== -1) {
      const hp = new URLSearchParams(rawUrl.slice(hashIdx + 1));
      for (const k of Array.from(hp.keys())) {
        if (sensitiveKeys.has(k)) hp.set(k, '[REDACTED]');
      }
      parts.push(`#${hp.toString()}`);
    }
    return `${base}${parts.join('')}`;
  } catch {
    return rawUrl.split('?')[0].split('#')[0];
  }
}

const inFlightCodeExchanges = new Map<string, Promise<SupabaseGoogleAuthResult>>();
const completedCodeExchanges = new Map<string, SupabaseGoogleAuthResult>();

function formatGoogleOAuthErrorMessage(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('redirect_uri_mismatch')) {
    return 'Google OAuth redirect URI mismatch. Verify your Google Cloud Authorized Redirect URI matches your Supabase /auth/v1/callback URL and your Supabase Redirect URLs include your app callback URL.';
  }
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return 'Google Sign-In is disabled in Supabase Authentication settings.';
  }
  if (lower.includes('access_denied')) {
    return 'Google sign-in access was denied.';
  }
  if (lower.includes('code verifier') || lower.includes('pkce')) {
    return 'PKCE verification failed while completing Google sign-in. Please try again.';
  }
  if (lower.includes('network') || lower.includes('fetch')) {
    return 'Network connection failed during Google authentication. Check your internet connection and retry.';
  }
  return rawMessage;
}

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

export async function completeOAuthCallbackUrl(
  callbackUrl: string
): Promise<SupabaseGoogleAuthResult> {
  const client = requireSupabase();
  if (__DEV__) {
    console.info('[Auth][Google] Callback URL received:', sanitizeUrlForLog(callbackUrl));
  }

  try {
    const oauthErr =
      extractAuthParam(callbackUrl, 'error_description') ||
      extractAuthParam(callbackUrl, 'error');
    if (oauthErr) {
      if (__DEV__) {
        console.warn('[Auth][Google] Provider returned error:', oauthErr);
      }
      return {
        status: 'error',
        message: formatGoogleOAuthErrorMessage(oauthErr),
      };
    }

    const code = extractAuthParam(callbackUrl, 'code');
    if (__DEV__) {
      console.info('[Auth][Google] Authorization code present:', Boolean(code));
    }

    if (code) {
      const cached = completedCodeExchanges.get(code);
      if (cached) {
        if (__DEV__) {
          console.info('[Auth][Google] Returning cached PKCE result (deduplicated)');
        }
        return cached;
      }

      const inFlight = inFlightCodeExchanges.get(code);
      if (inFlight) {
        if (__DEV__) {
          console.info('[Auth][Google] Awaiting in-flight PKCE exchange (deduplicated)');
        }
        return await inFlight;
      }
    }

    const runExchange = async (): Promise<SupabaseGoogleAuthResult> => {
      let sessionData;

      if (code) {
        if (__DEV__) {
          console.info('[Auth][Google] Calling supabase.auth.exchangeCodeForSession()');
        }
        const exchanged = await client.auth.exchangeCodeForSession(code);
        if (exchanged.error || !exchanged.data.session || !exchanged.data.user) {
          const msg =
            exchanged.error?.message ||
            'Unable to exchange Google authorization code for a Supabase session.';
          if (__DEV__) {
            console.warn('[Auth][Google] PKCE exchange failed:', msg);
          }
          return {
            status: 'error',
            message: formatGoogleOAuthErrorMessage(msg),
          };
        }
        if (__DEV__) {
          console.info('[Auth][Google] PKCE exchange succeeded');
        }
        sessionData = exchanged.data;
      } else {
        const accessToken = extractAuthParam(callbackUrl, 'access_token');
        const refreshToken = extractAuthParam(callbackUrl, 'refresh_token');
        if (!accessToken || !refreshToken) {
          if (__DEV__) {
            console.warn('[Auth][Google] Missing authorization code in callback URL');
          }
          return {
            status: 'error',
            message:
              'Missing authorization code in Google authentication callback. Confirm Supabase Auth uses PKCE and the deep link matches your Supabase Redirect URLs.',
          };
        }
        const settled = await client.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (settled.error || !settled.data.session || !settled.data.user) {
          const msg = settled.error?.message || 'Unable to verify Google session.';
          if (__DEV__) {
            console.warn('[Auth][Google] setSession fallback failed:', msg);
          }
          return {
            status: 'error',
            message: formatGoogleOAuthErrorMessage(msg),
          };
        }
        sessionData = settled.data;
      }

      const hasSession = Boolean(sessionData.session && sessionData.user);
      if (__DEV__) {
        console.info('[Auth][Google] Supabase session established:', hasSession);
      }
      if (!sessionData.user || !sessionData.session) {
        return {
          status: 'error',
          message:
            'Google authentication completed without establishing a Supabase session.',
        };
      }

      const supaUser = sessionData.user;
      if (!supaUser.email || supaUser.email.trim().length === 0) {
        await client.auth.signOut();
        return {
          status: 'error',
          message: 'Google account did not provide an email address.',
        };
      }

      const accessSessionToken = sessionData.session.access_token;
      const profileRow = await ensureProfileRecord({
        id: supaUser.id,
        fullName:
          (supaUser.user_metadata?.full_name as string | undefined) ||
          (supaUser.user_metadata?.name as string | undefined) ||
          supaUser.email.split('@')[0],
        email: supaUser.email,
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
    };

    if (!code) {
      return await runExchange();
    }

    const promise = runExchange().then((result) => {
      inFlightCodeExchanges.delete(code);
      if (result.status === 'success') {
        completedCodeExchanges.set(code, result);
      }
      return result;
    });
    inFlightCodeExchanges.set(code, promise);
    return await promise;
  } catch (err) {
    const raw =
      err instanceof Error ? err.message : 'Google authentication failed.';
    if (__DEV__) {
      console.warn('[Auth][Google] Callback handling error:', raw);
    }
    return {
      status: 'error',
      message: formatGoogleOAuthErrorMessage(raw),
    };
  }
}

export async function signInWithGoogleSupabase(): Promise<SupabaseGoogleAuthResult> {
  const client = requireSupabase();
  let capturedRedirectUrl: string | null = null;
  let linkSub: { remove: () => void } | null = null;

  try {
    const redirectTo = getOAuthRedirectUri();
    if (__DEV__) {
      console.info('[Auth][Google] Generated redirect URI:', redirectTo);
    }

    const { data, error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });

    if (error || !data?.url) {
      const msg = error?.message || 'Unable to start Google OAuth session.';
      if (__DEV__) {
        console.warn('[Auth][Google] signInWithOAuth failed:', msg);
      }
      return {
        status: 'error',
        message: formatGoogleOAuthErrorMessage(msg),
      };
    }

    if (__DEV__) {
      const redirectToParam = extractAuthParam(data.url, 'redirect_to');
      console.info('[Auth][Google] OAuth URL redirect_to parameter:', redirectToParam);
    }

    // Secondary Android deep-link capture in case expo-web-browser's AppState listener
    // resolves "dismiss" milliseconds before Linking delivers the redirect event.
    linkSub = Linking.addEventListener('url', (event) => {
      if (event.url && event.url.startsWith(redirectTo)) {
        capturedRedirectUrl = event.url;
      }
    });

    const browserResult = await WebBrowser.openAuthSessionAsync(
      data.url,
      redirectTo
    );

    if (__DEV__) {
      console.info('[Auth][Google] Browser result type:', browserResult.type);
    }

    if (browserResult.type === 'success' && browserResult.url) {
      return await completeOAuthCallbackUrl(browserResult.url);
    }

    // Wait briefly in case Android brought MainActivity to foreground before the URL event fired.
    if (!capturedRedirectUrl) {
      await new Promise((resolve) => setTimeout(resolve, 650));
    }

    if (capturedRedirectUrl) {
      return await completeOAuthCallbackUrl(capturedRedirectUrl);
    }

    // If callback route already established the Supabase session during resume, return it cleanly.
    const existing = await restoreSupabaseSession();
    if (existing) {
      if (__DEV__) {
        console.info('[Auth][Google] Supabase session found after browser resume');
      }
      return {
        status: 'success',
        user: existing.user,
        token: existing.token,
      };
    }

    if (
      browserResult.type === 'cancel' ||
      browserResult.type === 'dismiss'
    ) {
      if (__DEV__) {
        console.info('[Auth][Google] User cancelled Google sign-in');
      }
      return { status: 'cancelled' };
    }

    return {
      status: 'error',
      message:
        'Google sign-in did not return to the Everpage app. Check that the Android deep link scheme matches Supabase Redirect URLs.',
    };
  } catch (err) {
    const raw =
      err instanceof Error ? err.message : 'Google authentication failed.';
    if (__DEV__) {
      console.warn('[Auth][Google] OAuth flow threw error:', raw);
    }
    return {
      status: 'error',
      message: formatGoogleOAuthErrorMessage(raw),
    };
  } finally {
    linkSub?.remove();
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
