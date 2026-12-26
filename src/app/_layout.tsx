import {
  Href,
  router,
  Stack,
  useRootNavigationState,
  useSegments,
} from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '@/contexts/AuthContext';
import { useAppFonts } from '@/fonts/fontRegistry';
import { useAuthStore } from '@/store/useAuthStore';
import { useLibraryStore } from '@/store/useLibraryStore';
import { DIARY_THEME } from '@/theme/diaryTheme';

function RootNavigator() {
  const fontsReady = useAppFonts();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;
  const isHydrated = useAuthStore((state) => state.isHydrated);
  const loadLibrary = useLibraryStore((state) => state.loadLibrary);
  const segments = useSegments();
  const rootNavigationState = useRootNavigationState();

  useEffect(() => {
    if (!isHydrated || !userId) return;
    void loadLibrary();
  }, [isHydrated, loadLibrary, userId]);

  useEffect(() => {
    if (!isHydrated || !rootNavigationState?.key) return;
    const inAuthScreen = segments[0] === 'auth';
    if (!userId && !inAuthScreen) {
      router.replace('/auth' as Href);
    } else if (userId && inAuthScreen) {
      router.replace('/');
    }
  }, [isHydrated, rootNavigationState?.key, segments, userId]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        {/* Stack must remain mounted on initial render so Expo Router registers "/" */}
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: DIARY_THEME.bgDesk },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen
            name="auth"
            options={{
              animation: 'fade',
              contentStyle: { backgroundColor: '#FFF9F2' },
            }}
          />
          <Stack.Screen
            name="journal/create"
            options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
          />
          <Stack.Screen
            name="journal/join"
            options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
          />
          <Stack.Screen
            name="journal/share"
            options={{ animation: 'slide_from_right' }}
          />
          <Stack.Screen
            name="notifications"
            options={{ animation: 'slide_from_right' }}
          />
          <Stack.Screen name="journal/[journalId]" />
          <Stack.Screen name="editor/[pageId]" />
          <Stack.Screen
            name="settings"
            options={{
              animation: 'slide_from_right',
              contentStyle: { backgroundColor: '#F3F4F6' },
            }}
          />
          <Stack.Screen
            name="assets"
            options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
          />
        </Stack>

        {!isHydrated || !fontsReady ? <View style={styles.creamBootOverlay} /> : null}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFF9F2',
  },
  creamBootOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#FFF9F2',
    zIndex: 100,
  },
});
