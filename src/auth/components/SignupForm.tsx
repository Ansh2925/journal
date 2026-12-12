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
import {
  validateEmail,
  validateFullName,
  validatePassword,
} from '@/auth/passwordHash';
import { AUTH_PALETTE } from './BlankIntro';
import { GoogleAuthButton } from './GoogleAuthButton';

interface SignupFormProps {
  isSubmitting: boolean;
  serverError: string | null;
  googleConfigured: boolean;
  onSubmit: (params: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<void>;
  onGooglePress: () => Promise<void>;
  onSwitchToLogin: () => void;
  onClearServerError: () => void;
}

export function SignupForm({
  isSubmitting,
  serverError,
  googleConfigured,
  onSubmit,
  onGooglePress,
  onSwitchToLogin,
  onClearServerError,
}: SignupFormProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const emailRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const passRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const confirmRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const errorMessage = localError ?? serverError;

  const handlePressSubmit = async () => {
    setLocalError(null);
    onClearServerError();

    const nameErr = validateFullName(fullName);
    if (nameErr) {
      setLocalError(nameErr);
      return;
    }

    const emailErr = validateEmail(email);
    if (emailErr) {
      setLocalError(emailErr);
      return;
    }

    const passErr = validatePassword(password);
    if (passErr) {
      setLocalError(passErr);
      return;
    }

    if (password !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }

    await onSubmit({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      password,
    });
  };

  return (
    <View style={styles.formRoot}>
      <Text style={styles.welcomeTag}>Welcome to your diary</Text>
      <Text style={styles.heading}>Start Your Story</Text>
      <Text style={styles.subtitle}>
        Every beautiful story begins with a blank page.
      </Text>

      {errorMessage ? (
        <View style={styles.errorBox} accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle-outline" size={16} color="#B84A4A" />
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      <View style={styles.fieldsStack}>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Name</Text>
          <TextInput
            value={fullName}
            onChangeText={(v) => {
              setFullName(v);
              setLocalError(null);
            }}
            onFocus={() => setFocusedField('name')}
            onBlur={() => setFocusedField(null)}
            placeholder="Enter your name"
            placeholderTextColor="#B0A299"
            autoCapitalize="words"
            returnKeyType="next"
            onSubmitEditing={() => emailRef.current?.focus()}
            editable={!isSubmitting}
            accessibilityLabel="Full Name"
            style={[
              styles.input,
              focusedField === 'name' && styles.inputFocused,
            ]}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Email Address</Text>
          <TextInput
            ref={emailRef}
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
              placeholder="At least 6 characters"
              placeholderTextColor="#B0A299"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              returnKeyType="next"
              onSubmitEditing={() => confirmRef.current?.focus()}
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

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Confirm Password</Text>
          <View
            style={[
              styles.passwordRow,
              focusedField === 'confirm' && styles.inputFocused,
            ]}
          >
            <TextInput
              ref={confirmRef}
              value={confirmPassword}
              onChangeText={(v) => {
                setConfirmPassword(v);
                setLocalError(null);
              }}
              onFocus={() => setFocusedField('confirm')}
              onBlur={() => setFocusedField(null)}
              placeholder="Re-enter password"
              placeholderTextColor="#B0A299"
              secureTextEntry={!showConfirm}
              autoCapitalize="none"
              returnKeyType="done"
              onSubmitEditing={() => void handlePressSubmit()}
              editable={!isSubmitting}
              accessibilityLabel="Confirm Password"
              style={styles.passwordInput}
            />
            <Pressable
              hitSlop={8}
              onPress={() => setShowConfirm((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel={
                showConfirm ? 'Hide confirm password' : 'Show confirm password'
              }
            >
              <Ionicons
                name={showConfirm ? 'eye-off-outline' : 'eye-outline'}
                size={18}
                color={AUTH_PALETTE.mutedBrown}
              />
            </Pressable>
          </View>
        </View>
      </View>

      <Pressable
        onPress={() => void handlePressSubmit()}
        disabled={isSubmitting}
        accessibilityRole="button"
        accessibilityLabel="Create My Journal"
        style={({ pressed }) => [
          styles.primaryBtn,
          isSubmitting && styles.btnDisabled,
          pressed && styles.btnPressed,
        ]}
      >
        {isSubmitting ? (
          <ActivityIndicator size="small" color={AUTH_PALETTE.white} />
        ) : (
          <Text style={styles.primaryBtnText}>Create My Journal</Text>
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
        onPress={onSwitchToLogin}
        disabled={isSubmitting}
        style={styles.footerLink}
        accessibilityRole="button"
      >
        <Text style={styles.footerText}>
          Already have an account?{' '}
          <Text style={styles.footerEmphasis}>Log in</Text>
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  formRoot: {
    gap: 8,
  },
  welcomeTag: {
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
    marginBottom: 4,
    lineHeight: 17,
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
    gap: 8,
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
  passwordRow: {
    height: 40,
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
