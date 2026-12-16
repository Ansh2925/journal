import * as WebBrowser from 'expo-web-browser';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  getOAuthRedirectUri,
  signInWithGoogleSupabase,
  SupabaseGoogleAuthResult,
} from '@/services/authService';

try {
  WebBrowser.maybeCompleteAuthSession();
} catch {
  // Ignore outside browser/native auth session contexts
}

export function isGoogleAuthConfigured(): boolean {
  return isSupabaseConfigured();
}

export function getGoogleOAuthRedirectUri(): string {
  return getOAuthRedirectUri();
}

export async function signInWithGoogleOAuth(): Promise<SupabaseGoogleAuthResult> {
  if (!isSupabaseConfigured()) {
    return {
      status: 'error',
      message: 'Google Sign-In requires Supabase Auth to be configured.',
    };
  }
  return signInWithGoogleSupabase();
}
