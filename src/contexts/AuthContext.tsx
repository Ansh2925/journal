import * as Linking from 'expo-linking';
import React, { createContext, useContext, useEffect } from 'react';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  completeOAuthCallbackUrl,
  getOAuthRedirectUri,
} from '@/services/authService';
import { AuthUser } from '@/storage/authRepo';
import { saveUserProfile } from '@/storage/journalRepo';
import { useAuthStore } from '@/store/useAuthStore';
import { useLibraryStore } from '@/store/useLibraryStore';

export interface AuthContextValue {
  user: AuthUser | null;
  sessionToken: string | null;
  isHydrated: boolean;
  isSubmitting: boolean;
  error: string | null;
  isRemoteBackend: boolean;
  signUp: (params: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<boolean>;
  signIn: (params: { email: string; password: string }) => Promise<boolean>;
  signInWithGoogle: () => Promise<boolean>;
  resetPassword: (params: {
    email: string;
    newPassword?: string;
  }) => Promise<boolean>;
  updateProfile: (params: {
    fullName: string;
    avatarUri?: string | null;
  }) => Promise<boolean>;
  signOut: () => Promise<boolean>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function handleIncomingOAuthUrl(url: string | null) {
  if (!url) return;
  const redirectPrefix = getOAuthRedirectUri();
  const isAuthCallback =
    url.startsWith(redirectPrefix) ||
    url.includes('/auth/callback') ||
    url.includes('auth/callback');
  if (!isAuthCallback) return;

  if (
    !url.includes('code=') &&
    !url.includes('error=') &&
    !url.includes('access_token=')
  ) {
    return;
  }

  const res = await completeOAuthCallbackUrl(url);
  if (res.status === 'success') {
    const profile = {
      id: res.user.id,
      displayName: res.user.fullName,
      avatarColor: res.user.avatarColor,
      avatarUri: res.user.avatarUri,
    };
    await saveUserProfile(profile);
    useLibraryStore.setState({ userProfile: profile });
    useAuthStore.setState({
      user: res.user,
      sessionToken: res.token,
      isHydrated: true,
      isSubmitting: false,
      error: null,
    });
  } else if (res.status === 'error') {
    useAuthStore.setState({
      isSubmitting: false,
      isHydrated: true,
      error: res.message,
    });
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const sessionToken = useAuthStore((s) => s.sessionToken);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const isSubmitting = useAuthStore((s) => s.isSubmitting);
  const error = useAuthStore((s) => s.error);
  const hydrateSession = useAuthStore((s) => s.hydrateSession);
  const signUp = useAuthStore((s) => s.signUp);
  const signIn = useAuthStore((s) => s.signIn);
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const resetPassword = useAuthStore((s) => s.resetPassword);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const signOut = useAuthStore((s) => s.signOut);
  const clearError = useAuthStore((s) => s.clearError);

  useEffect(() => {
    void hydrateSession();

    if (isSupabaseConfigured()) {
      void Linking.getInitialURL()
        .then((initialUrl) => handleIncomingOAuthUrl(initialUrl))
        .catch(() => {});
    }

    const linkSub = isSupabaseConfigured()
      ? Linking.addEventListener('url', (event) => {
          void handleIncomingOAuthUrl(event.url);
        })
      : null;

    const client = getSupabaseClient();
    if (!client) {
      return () => {
        linkSub?.remove();
      };
    }

    const { data: listener } = client.auth.onAuthStateChange((event, session) => {
      if (__DEV__) {
        console.info(
          `[Auth] onAuthStateChange: ${event} (hasSession=${Boolean(session)})`
        );
      }

      if (event === 'SIGNED_OUT') {
        useLibraryStore.getState().clearSessionState();
        useAuthStore.setState({
          user: null,
          sessionToken: null,
          isHydrated: true,
          isSubmitting: false,
        });
      } else if (event === 'INITIAL_SESSION') {
        if (session) {
          void hydrateSession();
        } else {
          useAuthStore.setState({
            user: null,
            sessionToken: null,
            isHydrated: true,
          });
        }
      } else if (
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED' ||
        event === 'USER_UPDATED'
      ) {
        if (session) {
          void hydrateSession();
        }
      }
    });

    return () => {
      linkSub?.remove();
      listener.subscription.unsubscribe();
    };
  }, [hydrateSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        sessionToken,
        isHydrated,
        isSubmitting,
        error,
        isRemoteBackend: isSupabaseConfigured(),
        signUp,
        signIn,
        signInWithGoogle,
        resetPassword,
        updateProfile,
        signOut,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext(): AuthContextValue | null {
  return useContext(AuthContext);
}
