import React, { createContext, useContext, useEffect } from 'react';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { AuthUser } from '@/storage/authRepo';
import { useAuthStore } from '@/store/useAuthStore';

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

    const client = getSupabaseClient();
    if (!client) return;

    const { data: listener } = client.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        useAuthStore.setState({ user: null, sessionToken: null });
      } else if (
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED' ||
        event === 'USER_UPDATED'
      ) {
        void hydrateSession();
      }
    });

    return () => {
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
