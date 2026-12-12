import { router, Stack, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuthStore } from '@/store/useAuthStore';
import { useLibraryStore } from '@/store/useLibraryStore';
import { DIARY_THEME } from '@/theme/diaryTheme';

export default function RootLayout() {
  const user = useAuthStore((state) => state.user);
  const isHydrated = useAuthStore((state) => state.isHydrated);
  const hydrateSession = useAuthStore((state) => state.hydrateSession);
  const loadLibrary = useLibraryStore((state) => state.loadLibrary);
  const segments = useSegments();

  useEffect(() => {
    void hydrateSession();
  }, [hydrateSession]);

  useEffect(() => {
    if (!isHydrated || !user) return;
    void loadLibrary();
  }, [isHydrated, loadLibrary, user]);

  useEffect(() => {
    if (!isHydrated) return;
    const inAuthScreen = segments[0] === 'auth';
    if (!user && !inAuthScreen) {
      router.replace('/auth');
    } else if (user && inAuthScreen) {
      router.replace('/');
    }
  }, [isHydrated, segments, user]);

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
          <Stack.Screen name="journal/[journalId]" />
          <Stack.Screen name="editor/[pageId]" />
          <Stack.Screen
            name="assets"
            options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
          />
        </Stack>

        {!isHydrated ? <View style={styles.creamBootOverlay} /> : null}
      </SafeAreaProvider>
    </GestureHandlerRootView>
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
