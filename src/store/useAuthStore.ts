import { create } from 'zustand';
import { signInWithGoogleOAuth } from '@/auth/googleAuth';
import {
  authenticateGoogleProfile,
  authenticateLocalUser,
  AuthUser,
  clearActiveSession,
  getActiveSession,
  registerLocalUser,
  resetLocalUserPassword,
} from '@/storage/authRepo';
import { useLibraryStore } from '@/store/useLibraryStore';

interface AuthState {
  user: AuthUser | null;
  sessionToken: string | null;
  isHydrated: boolean;
  isSubmitting: boolean;
  error: string | null;

  hydrateSession: () => Promise<void>;
  signUp: (params: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<boolean>;
  signIn: (params: { email: string; password: string }) => Promise<boolean>;
  signInWithGoogle: () => Promise<boolean>;
  resetPassword: (params: {
    email: string;
    newPassword: string;
  }) => Promise<boolean>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

function syncProfileToLibrary(user: AuthUser) {
  useLibraryStore.setState({
    userProfile: {
      id: user.id,
      displayName: user.fullName,
      avatarColor: user.avatarColor,
    },
  });
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  sessionToken: null,
  isHydrated: false,
  isSubmitting: false,
  error: null,

  hydrateSession: async () => {
    try {
      const session = await getActiveSession();
      if (session) {
        syncProfileToLibrary(session.user);
        set({
          user: session.user,
          sessionToken: session.token,
          isHydrated: true,
          error: null,
        });
      } else {
        set({ user: null, sessionToken: null, isHydrated: true });
      }
    } catch {
      set({ user: null, sessionToken: null, isHydrated: true });
    }
  },

  signUp: async (params) => {
    set({ isSubmitting: true, error: null });
    try {
      const { user, token } = await registerLocalUser(params);
      syncProfileToLibrary(user);
      await useLibraryStore.getState().loadLibrary();
      set({ user, sessionToken: token, isSubmitting: false, error: null });
      return true;
    } catch (err) {
      set({
        isSubmitting: false,
        error: err instanceof Error ? err.message : 'Unable to create account.',
      });
      return false;
    }
  },

  signIn: async (params) => {
    set({ isSubmitting: true, error: null });
    try {
      const { user, token } = await authenticateLocalUser(params);
      syncProfileToLibrary(user);
      await useLibraryStore.getState().loadLibrary();
      set({ user, sessionToken: token, isSubmitting: false, error: null });
      return true;
    } catch (err) {
      set({
        isSubmitting: false,
        error: err instanceof Error ? err.message : 'Unable to log in.',
      });
      return false;
    }
  },

  signInWithGoogle: async () => {
    set({ isSubmitting: true, error: null });
    const oauthResult = await signInWithGoogleOAuth();

    if (oauthResult.status === 'cancelled') {
      set({ isSubmitting: false });
      return false;
    }

    if (oauthResult.status !== 'success') {
      set({ isSubmitting: false, error: oauthResult.message });
      return false;
    }

    try {
      const { user, token } = await authenticateGoogleProfile(oauthResult.profile);
      syncProfileToLibrary(user);
      await useLibraryStore.getState().loadLibrary();
      set({ user, sessionToken: token, isSubmitting: false, error: null });
      return true;
    } catch (err) {
      set({
        isSubmitting: false,
        error:
          err instanceof Error ? err.message : 'Google authentication failed.',
      });
      return false;
    }
  },

  resetPassword: async (params) => {
    set({ isSubmitting: true, error: null });
    try {
      await resetLocalUserPassword(params);
      set({ isSubmitting: false, error: null });
      return true;
    } catch (err) {
      set({
        isSubmitting: false,
        error:
          err instanceof Error ? err.message : 'Unable to update password.',
      });
      return false;
    }
  },

  signOut: async () => {
    await clearActiveSession();
    set({ user: null, sessionToken: null, error: null });
  },

  clearError: () => set({ error: null }),
}));
