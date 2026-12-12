import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { AUTH_PALETTE } from './BlankIntro';
import { AuthenticationPage, AuthScreenMode } from './AuthenticationPage';
import { Journal3D } from './Journal3D';

interface AuthenticationExperienceProps {
  initialMode?: AuthScreenMode;
  onAuthenticated: () => void;
}

/**
 * Persistent top-level 3D authentication experience. Keeping Journal3D mounted above
 * AuthenticationPage guarantees switching between Sign Up and Login turns to another page
 * without replaying the diary-opening sequence.
 */
export function AuthenticationExperience({
  initialMode = 'login',
  onAuthenticated,
}: AuthenticationExperienceProps) {
  const [mode, setMode] = useState<AuthScreenMode>(initialMode);

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Journal3D>
        <AuthenticationPage
          mode={mode}
          onChangeMode={setMode}
          onAuthenticated={onAuthenticated}
        />
      </Journal3D>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: AUTH_PALETTE.cream,
  },
});
