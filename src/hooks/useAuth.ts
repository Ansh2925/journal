import { isSupabaseConfigured } from '@/lib/supabase';
import { AuthContextValue, useAuthContext } from '@/contexts/AuthContext';
import { useAuthStore } from '@/store/useAuthStore';

export function useAuth(): AuthContextValue {
  const ctx = useAuthContext();
  const store = useAuthStore();
  if (ctx) return ctx;

  return {
    user: store.user,
    sessionToken: store.sessionToken,
    isHydrated: store.isHydrated,
    isSubmitting: store.isSubmitting,
    error: store.error,
    isRemoteBackend: isSupabaseConfigured(),
    signUp: store.signUp,
    signIn: store.signIn,
    signInWithGoogle: store.signInWithGoogle,
    resetPassword: store.resetPassword,
    updateProfile: store.updateProfile,
    signOut: store.signOut,
    clearError: store.clearError,
  };
}
