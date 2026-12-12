import { Ionicons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { validateEmail } from '@/auth/passwordHash';
import { AUTH_PALETTE } from './BlankIntro';
import { GoogleAuthButton } from './GoogleAuthButton';

interface LoginFormProps {
  isSubmitting: boolean;
  serverError: string | null;
  googleConfigured: boolean;
  onSubmit: (params: { email: string; password: string }) => Promise<void>;
  onGooglePress: () => Promise<void>;
  onForgotPassword: () => void;
  onSwitchToSignup: () => void;
  onClearServerError: () => void;
}

export function LoginForm({
  isSubmitting,
  serverError,
  googleConfigured,
  onSubmit,
  onGooglePress,
  onForgotPassword,
  onSwitchToSignup,
  onClearServerError,
}: LoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const passRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const errorMessage = localError ?? serverError;

  const handlePressLogin = async () => {
    setLocalError(null);
    onClearServerError();

    const emailErr = validateEmail(email);
    if (emailErr) {
      setLocalError(emailErr);
      return;
    }

    if (!password) {
      setLocalError('Please enter your password.');
      return;
    }

    await onSubmit({
      email: email.trim().toLowerCase(),
      password,
    });
  };

  return (
    <View style={styles.formRoot}>
      <Text style={styles.welcomeTag}>Glad you are here</Text>
      <Text style={styles.heading}>Welcome Back</Text>
      <Text style={styles.subtitle}>Your story is waiting for you.</Text>

      {errorMessage ? (
        <View style={styles.errorBox} accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle-outline" size={16} color="#B84A4A" />
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      <View style={styles.fieldsStack}>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Email Address</Text>
          <TextInput
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              setLocalError(null);
            }}
            onFocus={() => setFocusedField('email')}
            onBlur={() => setFocusedField(null)}
            placeholder="you@example.com"
            placeholderTextColor="#B0A299"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
            onSubmitEditing={() => passRef.current?.focus()}
            editable={!isSubmitting}
            accessibilityLabel="Email Address"
            style={[
              styles.input,
              focusedField === 'email' && styles.inputFocused,
            ]}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Password</Text>
          <View
            style={[
              styles.passwordRow,
              focusedField === 'password' && styles.inputFocused,
            ]}
          >
            <TextInput
              ref={passRef}
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                setLocalError(null);
              }}
              onFocus={() => setFocusedField('password')}
              onBlur={() => setFocusedField(null)}
              placeholder="Enter your password"
              placeholderTextColor="#B0A299"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              returnKeyType="done"
              onSubmitEditing={() => void handlePressLogin()}
              editable={!isSubmitting}
              accessibilityLabel="Password"
              style={styles.passwordInput}
            />
            <Pressable
              hitSlop={8}
              onPress={() => setShowPassword((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            >
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={18}
                color={AUTH_PALETTE.mutedBrown}
              />
            </Pressable>
          </View>
        </View>
      </View>

      <Pressable
        onPress={onForgotPassword}
        disabled={isSubmitting}
        style={styles.forgotWrap}
        accessibilityRole="button"
      >
        <Text style={styles.forgotText}>Forgot Password?</Text>
      </Pressable>

      <Pressable
        onPress={() => void handlePressLogin()}
        disabled={isSubmitting}
        accessibilityRole="button"
        accessibilityLabel="Open My Journal"
        style={({ pressed }) => [
          styles.primaryBtn,
          isSubmitting && styles.btnDisabled,
          pressed && styles.btnPressed,
        ]}
      >
        {isSubmitting ? (
          <ActivityIndicator size="small" color={AUTH_PALETTE.white} />
        ) : (
          <Text style={styles.primaryBtnText}>Open My Journal</Text>
        )}
      </Pressable>

      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>or</Text>
        <View style={styles.dividerLine} />
      </View>

      <GoogleAuthButton
        loading={false}
        disabled={isSubmitting}
        configured={googleConfigured}
        onPress={() => void onGooglePress()}
      />

      <Pressable
        onPress={onSwitchToSignup}
        disabled={isSubmitting}
        style={styles.footerLink}
        accessibilityRole="button"
      >
        <Text style={styles.footerText}>
          Don&apos;t have an account?{' '}
          <Text style={styles.footerEmphasis}>Sign up</Text>
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  formRoot: {
    gap: 10,
  },
  welcomeTag: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: '#C27E97',
  },
  heading: {
    fontSize: 22,
    fontWeight: '700',
    color: AUTH_PALETTE.darkBrown,
  },
  subtitle: {
    fontSize: 13,
    color: AUTH_PALETTE.mutedBrown,
    marginBottom: 4,
    lineHeight: 18,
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
  fieldsStack: {
    gap: 10,
  },
  fieldGroup: {
    gap: 4,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '600',
    color: AUTH_PALETTE.darkBrown,
  },
  input: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: AUTH_PALETTE.softBeige,
    backgroundColor: AUTH_PALETTE.cream,
    paddingHorizontal: 11,
    fontSize: 13.5,
    color: AUTH_PALETTE.darkBrown,
  },
  passwordRow: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: AUTH_PALETTE.softBeige,
    backgroundColor: AUTH_PALETTE.cream,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  passwordInput: {
    flex: 1,
    fontSize: 13.5,
    color: AUTH_PALETTE.darkBrown,
  },
  inputFocused: {
    borderColor: AUTH_PALETTE.pastelPink,
    backgroundColor: AUTH_PALETTE.white,
  },
  forgotWrap: {
    alignSelf: 'flex-end',
    paddingVertical: 2,
  },
  forgotText: {
    fontSize: 12,
    fontWeight: '600',
    color: AUTH_PALETTE.mutedBrown,
  },
  primaryBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: AUTH_PALETTE.darkBrown,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: AUTH_PALETTE.white,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: AUTH_PALETTE.softBeige,
  },
  dividerText: {
    fontSize: 11,
    fontWeight: '600',
    color: AUTH_PALETTE.mutedBrown,
  },
  footerLink: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  footerText: {
    fontSize: 12.5,
    color: AUTH_PALETTE.mutedBrown,
  },
  footerEmphasis: {
    fontWeight: '700',
    color: AUTH_PALETTE.darkBrown,
    textDecorationLine: 'underline',
  },
});
