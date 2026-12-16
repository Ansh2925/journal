import * as Linking from 'expo-linking';
import {
  Href,
  router,
  useLocalSearchParams,
  useRootNavigationState,
} from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { completeOAuthCallbackUrl } from '@/services/authService';
import { saveUserProfile } from '@/storage/journalRepo';
import { useAuthStore } from '@/store/useAuthStore';
import { useLibraryStore } from '@/store/useLibraryStore';
import { DIARY_THEME } from '@/theme/diaryTheme';

try {
  WebBrowser.maybeCompleteAuthSession();
} catch {
  // Ignore outside browser/native auth session contexts
}

export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<{
    code?: string;
    error?: string;
    error_description?: string;
  }>();
  const incomingUrl = Linking.useURL();
  const rootNavigationState = useRootNavigationState();
  const user = useAuthStore((state) => state.user);
  const handledRef = useRef(false);

  useEffect(() => {
    if (!rootNavigationState?.key || handledRef.current) return;

    if (user) {
      handledRef.current = true;
      router.replace('/');
      return;
    }

    const fallbackQuery = new URLSearchParams();
    if (typeof params.code === 'string' && params.code) {
      fallbackQuery.set('code', params.code);
    }
    if (typeof params.error === 'string' && params.error) {
      fallbackQuery.set('error', params.error);
    }
    if (
      typeof params.error_description === 'string' &&
      params.error_description
    ) {
      fallbackQuery.set('error_description', params.error_description);
    }

    const queryString = fallbackQuery.toString();
    const resolvedUrl =
      incomingUrl &&
      (incomingUrl.includes('code=') ||
        incomingUrl.includes('error=') ||
        incomingUrl.includes('access_token='))
        ? incomingUrl
        : queryString
          ? Linking.createURL(`auth/callback?${queryString}`)
          : null;

    if (!resolvedUrl) {
      handledRef.current = true;
      router.replace('/auth' as Href);
      return;
    }

    handledRef.current = true;
    void (async () => {
      const result = await completeOAuthCallbackUrl(resolvedUrl);
      if (result.status === 'success') {
        const nextProfile = {
          id: result.user.id,
          displayName: result.user.fullName,
          avatarColor: result.user.avatarColor,
          avatarUri: result.user.avatarUri,
        };
        await saveUserProfile(nextProfile);
        useLibraryStore.setState({ userProfile: nextProfile });
        useAuthStore.setState({
          user: result.user,
          sessionToken: result.token,
          isHydrated: true,
          isSubmitting: false,
          error: null,
        });
        router.replace('/');
        return;
      }

      if (result.status === 'error') {
        useAuthStore.setState({
          isSubmitting: false,
          error: result.message,
        });
      }
      router.replace('/auth' as Href);
    })();
  }, [
    incomingUrl,
    params.code,
    params.error,
    params.error_description,
    rootNavigationState?.key,
    user,
  ]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={DIARY_THEME.accentTerracotta} />
      <Text style={styles.label}>Completing sign-in...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF9F2',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  label: {
    fontSize: 14,
    color: '#6E5A52',
    fontWeight: '600',
  },
});
