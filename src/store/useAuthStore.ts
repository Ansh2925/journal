import { create } from 'zustand';
import { signInWithGoogleOAuth } from '@/auth/googleAuth';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  restoreSupabaseSession,
  sendSupabasePasswordReset,
  signInWithGoogleSupabase,
  signInWithSupabase,
  signOutSupabase,
  signUpWithSupabase,
  updateSupabasePassword,
  updateSupabaseProfile,
} from '@/services/authService';
import { uploadImageToBucket } from '@/services/storageService';
import {
  authenticateGoogleProfile,
  authenticateLocalUser,
  AuthUser,
  clearActiveSession,
  getActiveSession,
  registerLocalUser,
  resetLocalUserPassword,
  updateAuthUserProfile,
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
    newPassword?: string;
  }) => Promise<boolean>;
  updateProfile: (params: {
    fullName: string;
    avatarUri?: string | null;
  }) => Promise<boolean>;
  signOut: () => Promise<boolean>;
  clearError: () => void;
}

function syncProfileToLibrary(user: AuthUser) {
  useLibraryStore.setState({
    userProfile: {
      id: user.id,
      displayName: user.fullName,
      avatarColor: user.avatarColor,
      avatarUri: user.avatarUri,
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
      const session = isSupabaseConfigured()
        ? await restoreSupabaseSession()
        : await getActiveSession();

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
      if (isSupabaseConfigured()) {
        const res = await signUpWithSupabase(params);
        if (res.needsEmailConfirmation || !res.user || !res.token) {
          set({
            isSubmitting: false,
            error:
              'Confirmation email sent. Please verify your inbox, then log in.',
          });
          return false;
        }
        syncProfileToLibrary(res.user);
        await useLibraryStore.getState().loadLibrary();
        set({
          user: res.user,
          sessionToken: res.token,
          isSubmitting: false,
          error: null,
        });
        return true;
      }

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
      const result = isSupabaseConfigured()
        ? await signInWithSupabase(params)
        : await authenticateLocalUser(params);

      syncProfileToLibrary(result.user);
      await useLibraryStore.getState().loadLibrary();
      set({
        user: result.user,
        sessionToken: result.token,
        isSubmitting: false,
        error: null,
      });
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

    if (isSupabaseConfigured()) {
      const res = await signInWithGoogleSupabase();
      if (res.status === 'cancelled') {
        set({ isSubmitting: false });
        return false;
      }
      if (res.status !== 'success') {
        set({ isSubmitting: false, error: res.message });
        return false;
      }
      syncProfileToLibrary(res.user);
      await useLibraryStore.getState().loadLibrary();
      set({
        user: res.user,
        sessionToken: res.token,
        isSubmitting: false,
        error: null,
      });
      return true;
    }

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
      if (isSupabaseConfigured()) {
        const activeUser = useAuthStore.getState().user;
        if (activeUser && params.newPassword) {
          await updateSupabasePassword(params.newPassword);
        } else {
          await sendSupabasePasswordReset(params.email);
        }
        set({ isSubmitting: false, error: null });
        return true;
      }

      if (!params.newPassword) {
        throw new Error('New password is required.');
      }
      await resetLocalUserPassword({
        email: params.email,
        newPassword: params.newPassword,
      });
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

  updateProfile: async ({ fullName, avatarUri }) => {
    const current = useAuthStore.getState().user;
    if (!current) return false;
    set({ isSubmitting: true, error: null });
    try {
      if (isSupabaseConfigured()) {
        let avatarStoragePath: string | null | undefined;
        if (avatarUri === null) {
          avatarStoragePath = null;
        } else if (
          avatarUri &&
          avatarUri !== current.avatarUri &&
          !avatarUri.startsWith('http')
        ) {
          const uploaded = await uploadImageToBucket({
            bucket: 'user-avatars',
            ownerFolderId: current.id,
            localUri: avatarUri,
            fileName: `avatar_${Date.now()}.jpg`,
          });
          avatarStoragePath = uploaded.storagePath;
        }

        const updated = await updateSupabaseProfile({
          userId: current.id,
          fullName,
          avatarStoragePath,
        });
        syncProfileToLibrary(updated);
        await useLibraryStore.getState().loadLibrary();
        set({ user: updated, isSubmitting: false, error: null });
        return true;
      }

      const updated = await updateAuthUserProfile({
        userId: current.id,
        fullName,
        avatarUri: avatarUri === undefined ? current.avatarUri : avatarUri,
      });
      if (!updated) {
        set({ isSubmitting: false, error: 'Account record not found.' });
        return false;
      }
      syncProfileToLibrary(updated);
      await useLibraryStore.getState().loadLibrary();
      set({ user: updated, isSubmitting: false, error: null });
      return true;
    } catch (err) {
      set({
        isSubmitting: false,
        error: err instanceof Error ? err.message : 'Unable to save profile.',
      });
      return false;
    }
  },

  signOut: async () => {
    set({ isSubmitting: true, error: null });
    try {
      if (isSupabaseConfigured()) {
        await signOutSupabase();
      } else {
        await clearActiveSession();
      }
      useLibraryStore.getState().clearSessionState();
      set({
        user: null,
        sessionToken: null,
        isSubmitting: false,
        error: null,
      });
      return true;
    } catch (err) {
      set({
        isSubmitting: false,
        error: err instanceof Error ? err.message : 'Unable to log out right now.',
      });
      return false;
    }
  },

  clearError: () => set({ error: null }),
}));
