import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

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

function extractHashParam(url: string, key: string): string | null {
  const fragmentIndex = url.indexOf('#');
  const queryIndex = url.indexOf('?');
  const segments: string[] = [];
  if (fragmentIndex !== -1) segments.push(url.slice(fragmentIndex + 1));
  if (queryIndex !== -1) {
    const end = fragmentIndex !== -1 && fragmentIndex > queryIndex ? fragmentIndex : url.length;
    segments.push(url.slice(queryIndex + 1, end));
  }

  for (const seg of segments) {
    const params = new URLSearchParams(seg);
    const value = params.get(key);
    if (value) return value;
  }
  return null;
}

/**
 * Executes real Google OAuth 2.0 browser flow using `expo-web-browser` when
 * `EXPO_PUBLIC_GOOGLE_*_CLIENT_ID` is configured in the environment.
 */
export async function signInWithGoogleOAuth(): Promise<GoogleOAuthResult> {
  const clientId = getGoogleClientId()?.trim();
  if (!clientId) {
    return {
      status: 'not_configured',
      message:
        'Google Sign-In requires an OAuth client ID (set EXPO_PUBLIC_GOOGLE_CLIENT_ID or platform client ID in your Expo environment).',
    };
  }

  try {
    const redirectUri = Linking.createURL('auth');
    const state = Math.random().toString(36).slice(2, 14);
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'token',
      scope: 'openid profile email',
      state,
      prompt: 'select_account',
    });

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

    const oauthError = extractHashParam(result.url, 'error');
    if (oauthError) {
      return {
        status: 'error',
        message: `Google OAuth returned an error: ${oauthError}`,
      };
    }

    const returnedState = extractHashParam(result.url, 'state');
    if (returnedState && returnedState !== state) {
      return {
        status: 'error',
        message: 'Google sign-in state verification failed.',
      };
    }

    const accessToken = extractHashParam(result.url, 'access_token');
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
