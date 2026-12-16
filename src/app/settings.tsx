import { Href, Redirect, router } from 'expo-router';
import React from 'react';
import { SettingsView } from '@/settings/SettingsView';
import { useAuthStore } from '@/store/useAuthStore';

export default function SettingsScreen() {
  const user = useAuthStore((state) => state.user);
  const isHydrated = useAuthStore((state) => state.isHydrated);

  if (!isHydrated) {
    return null;
  }

  if (!user) {
    return <Redirect href={'/auth' as Href} />;
  }

  return (
    <SettingsView
      onBack={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/');
        }
      }}
      onNavigateToJournals={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/');
        }
      }}
    />
  );
}
