import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { sha256Base64Url } from './passwordHash';

try {
  WebBrowser.maybeCompleteAuthSession();
} catch {
  // Ignore when invoked outside a browser session context (e.g., SSR/tests)
}

export interface GoogleUserProfile {
  sub: string;
  email: string;
  name: string;
}

export type GoogleOAuthResult =
  | { status: 'success'; profile: GoogleUserProfile }
  | { status: 'cancelled' }
  | { status: 'not_configured'; message: string }
  | { status: 'error'; message: string };

export function getGoogleClientId(): string | null {
  const env = process.env;
  if (Platform.OS === 'ios') {
    return (
      env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ??
      env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ??
      null
    );
  }
  if (Platform.OS === 'android') {
    return (
      env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ??
      env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ??
      null
    );
  }
  return (
    env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ??
    env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ??
    null
  );
}

export function isGoogleAuthConfigured(): boolean {
  const id = getGoogleClientId();
  return Boolean(id && id.trim().length > 0);
}

/**
 * Converts a Google OAuth Client ID (`<id>.apps.googleusercontent.com`) into
 * Google's required mobile custom URI scheme (`com.googleusercontent.apps.<id>`).
 */
export function getReversedGoogleScheme(clientId: string): string | null {
  const clean = clientId.trim();
  const suffix = '.apps.googleusercontent.com';
  if (!clean.endsWith(suffix)) return null;
  const prefix = clean.slice(0, -suffix.length);
  if (!prefix) return null;
  return `com.googleusercontent.apps.${prefix}`;
}

export function buildGoogleRedirectUri(clientId: string): string {
  if (Platform.OS === 'android' || Platform.OS === 'ios') {
    const reversed = getReversedGoogleScheme(clientId);
    if (reversed) {
      return `${reversed}:/oauth2redirect/google`;
    }
  }
  return Linking.createURL('auth');
}

const PKCE_CHARSET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';

export function generateCodeVerifier(length: number = 64): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    const idx = Math.floor(Math.random() * PKCE_CHARSET.length);
    out += PKCE_CHARSET[idx];
  }
  return out;
}

function extractUrlParam(url: string, key: string): string | null {
  const fragmentIndex = url.indexOf('#');
  const queryIndex = url.indexOf('?');
  const segments: string[] = [];
  if (fragmentIndex !== -1) segments.push(url.slice(fragmentIndex + 1));
  if (queryIndex !== -1) {
    const end =
      fragmentIndex !== -1 && fragmentIndex > queryIndex
        ? fragmentIndex
        : url.length;
    segments.push(url.slice(queryIndex + 1, end));
  }

  for (const seg of segments) {
    const params = new URLSearchParams(seg);
    const value = params.get(key);
    if (value) return value;
  }
  return null;
}

async function exchangeAuthCodeForToken(params: {
  code: string;
  clientId: string;
  codeVerifier: string;
  redirectUri: string;
}): Promise<{ accessToken?: string; error?: string }> {
  const body = new URLSearchParams({
    client_id: params.clientId,
    code: params.code,
    code_verifier: params.codeVerifier,
    grant_type: 'authorization_code',
    redirect_uri: params.redirectUri,
  });

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const json = (await tokenRes.json()) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!tokenRes.ok || !json.access_token) {
    return {
      error:
        json.error_description ||
        json.error ||
        'Unable to exchange Google authorization code for token.',
    };
  }

  return { accessToken: json.access_token };
}

/**
 * Executes Google OAuth 2.0 via `expo-web-browser`:
 * - Android & iOS: Authorization Code + PKCE (S256) with reversed Client ID custom URI scheme.
 * - Web: Standard browser redirect flow with `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`.
 */
export async function signInWithGoogleOAuth(): Promise<GoogleOAuthResult> {
  const clientId = getGoogleClientId()?.trim();
  if (!clientId) {
    return {
      status: 'not_configured',
      message:
        'Google Sign-In requires an OAuth client ID (set EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID / EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in .env.local).',
    };
  }

  try {
    const redirectUri = buildGoogleRedirectUri(clientId);
    const state = Math.random().toString(36).slice(2, 14);
    const isNativeMobile = Platform.OS === 'android' || Platform.OS === 'ios';

    let codeVerifier = '';
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'openid profile email',
      state,
      prompt: 'select_account',
      response_type: isNativeMobile ? 'code' : 'token',
    });

    if (isNativeMobile) {
      codeVerifier = generateCodeVerifier(64);
      const codeChallenge = sha256Base64Url(codeVerifier);
      params.set('code_challenge', codeChallenge);
      params.set('code_challenge_method', 'S256');
    }

    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);

    if (result.type === 'cancel' || result.type === 'dismiss') {
      return { status: 'cancelled' };
    }

    if (result.type !== 'success' || !result.url) {
      return {
        status: 'error',
        message: 'Google sign-in did not return an authorization response.',
      };
    }

    const oauthError = extractUrlParam(result.url, 'error');
    if (oauthError) {
      return {
        status: 'error',
        message: `Google OAuth returned an error: ${oauthError}`,
      };
    }

    const returnedState = extractUrlParam(result.url, 'state');
    if (returnedState && returnedState !== state) {
      return {
        status: 'error',
        message: 'Google sign-in state verification failed.',
      };
    }

    let accessToken = extractUrlParam(result.url, 'access_token');

    if (isNativeMobile) {
      const authCode = extractUrlParam(result.url, 'code');
      if (!authCode) {
        return {
          status: 'error',
          message: 'No authorization code was received from Google.',
        };
      }
      const exchanged = await exchangeAuthCodeForToken({
        code: authCode,
        clientId,
        codeVerifier,
        redirectUri,
      });
      if (!exchanged.accessToken) {
        return {
          status: 'error',
          message:
            exchanged.error ?? 'Failed to complete Google token exchange.',
        };
      }
      accessToken = exchanged.accessToken;
    }

    if (!accessToken) {
      return {
        status: 'error',
        message: 'No access token was received from Google.',
      };
    }

    const userRes = await fetch(
      'https://www.googleapis.com/oauth2/v3/userinfo',
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!userRes.ok) {
      return {
        status: 'error',
        message: 'Unable to fetch your Google profile details.',
      };
    }

    const userJson = (await userRes.json()) as {
      sub?: string;
      email?: string;
      name?: string;
    };

    if (!userJson.sub || !userJson.email) {
      return {
        status: 'error',
        message: 'Google profile did not include an email address.',
      };
    }

    return {
      status: 'success',
      profile: {
        sub: userJson.sub,
        email: userJson.email.toLowerCase(),
        name: userJson.name?.trim() || userJson.email.split('@')[0],
      },
    };
  } catch (err) {
    return {
      status: 'error',
      message:
        err instanceof Error ? err.message : 'Google authentication failed.',
    };
  }
}
