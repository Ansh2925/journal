import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { isGoogleAuthConfigured } from '@/auth/googleAuth';
import { useAuthStore } from '@/store/useAuthStore';
import { ForgotPassword } from './ForgotPassword';
import { LoginForm } from './LoginForm';
import { SignupForm } from './SignupForm';

export type AuthScreenMode = 'signup' | 'login' | 'forgot';

interface AuthenticationPageProps {
  mode: AuthScreenMode;
  onChangeMode: (next: AuthScreenMode) => void;
  onAuthenticated: () => void;
}

/**
 * Renders the active journal authentication form printed inside the opened diary page,
 * animating smoothly like turning a page when switching between Sign Up, Login, and Recovery.
 */
export function AuthenticationPage({
  mode,
  onChangeMode,
  onAuthenticated,
}: AuthenticationPageProps) {
  const isSubmitting = useAuthStore((s) => s.isSubmitting);
  const error = useAuthStore((s) => s.error);
  const signUp = useAuthStore((s) => s.signUp);
  const signIn = useAuthStore((s) => s.signIn);
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const resetPassword = useAuthStore((s) => s.resetPassword);
  const clearError = useAuthStore((s) => s.clearError);

  const reduceMotion = useReducedMotion();
  const pageTurnOpacity = useSharedValue(1);
  const pageTurnOffset = useSharedValue(0);
  const googleConfigured = isGoogleAuthConfigured();

  useEffect(() => {
    if (reduceMotion) return;
    pageTurnOpacity.set(0);
    pageTurnOffset.set(10);
    pageTurnOpacity.set(withTiming(1, { duration: 240 }));
    pageTurnOffset.set(withTiming(0, { duration: 240 }));
  }, [mode, pageTurnOffset, pageTurnOpacity, reduceMotion]);

  const switchMode = (next: AuthScreenMode) => {
    clearError();
    onChangeMode(next);
  };

  const pageAnimStyle = useAnimatedStyle(() => ({
    opacity: pageTurnOpacity.get(),
    transform: [{ translateY: pageTurnOffset.get() }],
  }));

  return (
    <Animated.View style={[styles.pageWrap, pageAnimStyle]}>
      {mode === 'signup' ? (
        <SignupForm
          isSubmitting={isSubmitting}
          serverError={error}
          googleConfigured={googleConfigured}
          onSubmit={async (params) => {
            const ok = await signUp(params);
            if (ok) onAuthenticated();
          }}
          onGooglePress={async () => {
            const ok = await signInWithGoogle();
            if (ok) onAuthenticated();
          }}
          onSwitchToLogin={() => switchMode('login')}
          onClearServerError={clearError}
        />
      ) : mode === 'login' ? (
        <LoginForm
          isSubmitting={isSubmitting}
          serverError={error}
          googleConfigured={googleConfigured}
          onSubmit={async (params) => {
            const ok = await signIn(params);
            if (ok) onAuthenticated();
          }}
          onGooglePress={async () => {
            const ok = await signInWithGoogle();
            if (ok) onAuthenticated();
          }}
          onForgotPassword={() => switchMode('forgot')}
          onSwitchToSignup={() => switchMode('signup')}
          onClearServerError={clearError}
        />
      ) : (
        <ForgotPassword
          isSubmitting={isSubmitting}
          serverError={error}
          onSubmitReset={resetPassword}
          onBackToLogin={() => switchMode('login')}
          onClearServerError={clearError}
        />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pageWrap: {
    width: '100%',
  },
});
