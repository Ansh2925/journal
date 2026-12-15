import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { validateEmail, validatePassword } from '@/auth/passwordHash';
import { isSupabaseConfigured } from '@/lib/supabase';
import { AUTH_PALETTE } from './BlankIntro';

interface ForgotPasswordProps {
  isSubmitting: boolean;
  serverError: string | null;
  onSubmitReset: (params: {
    email: string;
    newPassword?: string;
  }) => Promise<boolean>;
  onBackToLogin: () => void;
  onClearServerError: () => void;
}

export function ForgotPassword({
  isSubmitting,
  serverError,
  onSubmitReset,
  onBackToLogin,
  onClearServerError,
}: ForgotPasswordProps) {
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState(false);
  const isRemoteBackend = isSupabaseConfigured();

  const errorMessage = localError ?? serverError;

  const handleReset = async () => {
    setLocalError(null);
    setSuccessNotice(false);
    onClearServerError();

    const emailErr = validateEmail(email);
    if (emailErr) {
      setLocalError(emailErr);
      return;
    }

    if (!isRemoteBackend) {
      const passErr = validatePassword(newPassword);
      if (passErr) {
        setLocalError(passErr);
        return;
      }

      if (newPassword !== confirmPassword) {
        setLocalError('Passwords do not match.');
        return;
      }
    }

    const ok = await onSubmitReset({
      email: email.trim().toLowerCase(),
      newPassword: isRemoteBackend ? undefined : newPassword,
    });
    if (ok) {
      setSuccessNotice(true);
    }
  };

  return (
    <View style={styles.formRoot}>
      <Text style={styles.eyebrow}>Account recovery</Text>
      <Text style={styles.heading}>Reset Password</Text>
      <Text style={styles.subtitle}>
        {isRemoteBackend
          ? 'Enter your account email and we will send you a password reset link.'
          : 'Enter your account email and choose a new password for this device.'}
      </Text>

      {errorMessage ? (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle-outline" size={16} color="#B84A4A" />
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      {successNotice ? (
        <View style={styles.successBox}>
          <Ionicons name="checkmark-circle-outline" size={16} color="#3D6B4F" />
          <Text style={styles.successText}>
            {isRemoteBackend
              ? 'Password reset email sent. Check your inbox.'
              : 'Password updated. You can log in now.'}
          </Text>
        </View>
      ) : null}

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Email Address</Text>
        <TextInput
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            setLocalError(null);
          }}
          placeholder="you@example.com"
          placeholderTextColor="#B0A299"
          keyboardType="email-address"
          autoCapitalize="none"
          style={styles.input}
        />
      </View>

      {!isRemoteBackend ? (
        <>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>New Password</Text>
            <TextInput
              value={newPassword}
              onChangeText={(v) => {
                setNewPassword(v);
                setLocalError(null);
              }}
              placeholder="At least 6 characters"
              placeholderTextColor="#B0A299"
              secureTextEntry
              autoCapitalize="none"
              style={styles.input}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Confirm New Password</Text>
            <TextInput
              value={confirmPassword}
              onChangeText={(v) => {
                setConfirmPassword(v);
                setLocalError(null);
              }}
              placeholder="Re-enter password"
              placeholderTextColor="#B0A299"
              secureTextEntry
              autoCapitalize="none"
              style={styles.input}
            />
          </View>
        </>
      ) : null}

      <Pressable
        onPress={() => void handleReset()}
        disabled={isSubmitting}
        style={styles.primaryBtn}
      >
        {isSubmitting ? (
          <ActivityIndicator size="small" color={AUTH_PALETTE.white} />
        ) : (
          <Text style={styles.primaryBtnText}>
            {isRemoteBackend ? 'Send Reset Email' : 'Update Password'}
          </Text>
        )}
      </Pressable>

      <Pressable onPress={onBackToLogin} style={styles.footerLink}>
        <Text style={styles.footerEmphasis}>Back to Log in</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  formRoot: {
    gap: 10,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: '#C27E97',
  },
  heading: {
    fontSize: 21,
    fontWeight: '700',
    color: AUTH_PALETTE.darkBrown,
  },
  subtitle: {
    fontSize: 12.5,
    color: AUTH_PALETTE.mutedBrown,
    lineHeight: 17,
    marginBottom: 2,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FDECEC',
    borderWidth: 1,
    borderColor: '#F6C6C6',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: '#9F3737',
    fontWeight: '600',
  },
  successBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EAF6EE',
    borderWidth: 1,
    borderColor: '#C1DFCC',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  successText: {
    flex: 1,
    fontSize: 12,
    color: '#2F593F',
    fontWeight: '600',
  },
  fieldGroup: {
    gap: 3,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '600',
    color: AUTH_PALETTE.darkBrown,
  },
  input: {
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: AUTH_PALETTE.softBeige,
    backgroundColor: AUTH_PALETTE.cream,
    paddingHorizontal: 11,
    fontSize: 13.5,
    color: AUTH_PALETTE.darkBrown,
  },
  primaryBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: AUTH_PALETTE.darkBrown,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: AUTH_PALETTE.white,
  },
  footerLink: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  footerEmphasis: {
    fontSize: 13,
    fontWeight: '700',
    color: AUTH_PALETTE.darkBrown,
    textDecorationLine: 'underline',
  },
});
