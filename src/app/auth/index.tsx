import { Redirect, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { AuthenticationExperience } from '@/auth/components/AuthenticationExperience';
import { useAuthStore } from '@/store/useAuthStore';

export default function AuthRouteScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const user = useAuthStore((state) => state.user);
  const isHydrated = useAuthStore((state) => state.isHydrated);

  if (isHydrated && user) {
    return <Redirect href="/" />;
  }

  // RootNavigator + Redirect above handle navigation once the Supabase session is stored.
  return (
    <AuthenticationExperience
      initialMode={mode === 'signup' ? 'signup' : 'login'}
      onAuthenticated={() => {}}
    />
  );
}
