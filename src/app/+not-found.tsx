import { Href, Redirect } from 'expo-router';
import React from 'react';
import { useAuthStore } from '@/store/useAuthStore';

export default function NotFoundFallbackScreen() {
  const user = useAuthStore((state) => state.user);
  const isHydrated = useAuthStore((state) => state.isHydrated);

  if (!isHydrated) {
    return null;
  }

  return <Redirect href={(user ? '/' : '/auth') as Href} />;
}
