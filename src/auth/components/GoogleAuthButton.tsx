import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AUTH_PALETTE } from './BlankIntro';

interface GoogleAuthButtonProps {
  loading: boolean;
  disabled: boolean;
  configured: boolean;
  onPress: () => void;
}

export function GoogleAuthButton({
  loading,
  disabled,
  configured,
  onPress,
}: GoogleAuthButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel="Continue with Google"
      accessibilityHint={
        configured
          ? 'Sign in with your Google account'
          : 'Requires Google OAuth client ID configuration'
      }
      style={({ pressed }) => [
        styles.button,
        (disabled || loading) && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={AUTH_PALETTE.darkBrown} />
      ) : (
        <View style={styles.innerRow}>
          <View style={styles.googleBadge}>
            <Ionicons name="logo-google" size={14} color="#DB4437" />
          </View>
          <Text style={styles.label}>Continue with Google</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 44,
    borderRadius: 12,
    backgroundColor: AUTH_PALETTE.white,
    borderWidth: 1,
    borderColor: AUTH_PALETTE.softBeige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  googleBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: AUTH_PALETTE.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 13.5,
    fontWeight: '600',
    color: AUTH_PALETTE.darkBrown,
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.82,
    backgroundColor: '#FFF7F0',
  },
});
