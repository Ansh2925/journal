import { Ionicons } from '@expo/vector-icons';
import { Href, router } from 'expo-router';
import React, { ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { JoinCodeResult } from '@/document/types';
import { requestJoinJournalByCode } from '@/services/journalInvitationService';
import {
  isValidShareCode,
  normalizeShareCode,
  SHARE_CODE_LENGTH,
} from '@/services/journalSharingService';
import { useLibraryStore } from '@/store/useLibraryStore';
import { DIARY_THEME } from '@/theme/diaryTheme';

export default function JoinJournalScreen() {
  const [digits, setDigits] = useState<string[]>(
    Array(SHARE_CODE_LENGTH).fill('')
  );
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<JoinCodeResult | null>(null);
  const inputRefs = useRef<(ComponentRef<typeof TextInput> | null)[]>([]);
  const loadLibrary = useLibraryStore((s) => s.loadLibrary);

  const code = digits.join('');
  const canSubmit = isValidShareCode(code) && !isSubmitting;

  const handleDigitChange = (index: number, raw: string) => {
    setError(null);
    const cleaned = normalizeShareCode(raw);

    if (cleaned.length > 1) {
      // Handle pasting a multi-character code into any box
      const next = Array(SHARE_CODE_LENGTH).fill('');
      for (let i = 0; i < SHARE_CODE_LENGTH; i++) {
        next[i] = cleaned[i] ?? '';
      }
      setDigits(next);
      const focusIdx = Math.min(cleaned.length, SHARE_CODE_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });

    if (cleaned && index < SHARE_CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (index: number, key: string) => {
    if (key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
      setDigits((prev) => {
        const next = [...prev];
        next[index - 1] = '';
        return next;
      });
    }
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await requestJoinJournalByCode({
        code,
        message: message.trim() || undefined,
      });
      setResult(res);
      if (res.outcome === 'already_member' || res.outcome === 'already_owner') {
        await loadLibrary();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to validate this code.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setResult(null);
    setDigits(Array(SHARE_CODE_LENGTH).fill(''));
    setMessage('');
    setError(null);
    setTimeout(() => inputRefs.current[0]?.focus(), 100);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Ionicons name="close" size={20} color={DIARY_THEME.inkPrimary} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.heroIcon}>
            <Ionicons name="key-outline" size={28} color="#C26D53" />
          </View>

          <Text style={styles.title}>Join a Journal</Text>
          <Text style={styles.subtitle}>
            Enter the invitation code to join someone&apos;s journal.
          </Text>

          {result ? (
            <View style={styles.resultCard}>
              <Ionicons
                name={
                  result.outcome === 'request_sent' ||
                  result.outcome === 'already_pending'
                    ? 'time-outline'
                    : result.outcome === 'has_invitation'
                      ? 'mail-unread-outline'
                      : 'checkmark-circle-outline'
                }
                size={34}
                color="#C26D53"
              />
              <Text style={styles.resultTitle}>
                {result.outcome === 'request_sent'
                  ? 'Request Sent'
                  : result.outcome === 'already_pending'
                    ? 'Approval Pending'
                    : result.outcome === 'has_invitation'
                      ? 'Invitation Waiting'
                      : result.outcome === 'already_owner'
                        ? 'You Own This Journal'
                        : 'Already a Member'}
              </Text>
              <Text style={styles.resultBody}>
                {result.outcome === 'request_sent'
                  ? `Your request to join "${result.journalTitle}" was sent to the owner. You'll gain access once they approve it.`
                  : result.outcome === 'already_pending'
                    ? `You already have a pending request to join "${result.journalTitle}". Waiting for the owner's approval.`
                    : result.outcome === 'has_invitation'
                      ? `You already have an invitation waiting for "${result.journalTitle}" in your inbox.`
                      : result.outcome === 'already_owner'
                        ? `"${result.journalTitle}" is already in your library.`
                        : `You're already an active ${result.existingRole ?? 'member'} of "${result.journalTitle}".`}
              </Text>

              {result.outcome === 'already_owner' ||
              result.outcome === 'already_member' ? (
                <Pressable
                  style={styles.primaryBtn}
                  onPress={() =>
                    router.replace(`/journal/${result.journalId}` as const)
                  }
                >
                  <Text style={styles.primaryBtnText}>Open Journal</Text>
                </Pressable>
              ) : result.outcome === 'has_invitation' ? (
                <Pressable
                  style={styles.primaryBtn}
                  onPress={() => router.replace('/notifications' as Href)}
                >
                  <Text style={styles.primaryBtnText}>Open Invitations</Text>
                </Pressable>
              ) : (
                <Pressable
                  style={styles.primaryBtn}
                  onPress={() => router.back()}
                >
                  <Text style={styles.primaryBtnText}>Back to Home</Text>
                </Pressable>
              )}

              <Pressable onPress={resetForm} style={styles.secondaryLink}>
                <Text style={styles.secondaryLinkText}>Enter another code</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.formWrap}>
              <View style={styles.boxesRow}>
                {digits.map((digit, index) => (
                  <TextInput
                    key={index}
                    ref={(el) => {
                      inputRefs.current[index] = el;
                    }}
                    value={digit}
                    onChangeText={(txt) => handleDigitChange(index, txt)}
                    onKeyPress={({ nativeEvent }) =>
                      handleKeyPress(index, nativeEvent.key)
                    }
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={index === 0 ? SHARE_CODE_LENGTH : 2}
                    keyboardType="visible-password"
                    textContentType="oneTimeCode"
                    selectionColor="#C26D53"
                    style={[
                      styles.codeBox,
                      digit ? styles.codeBoxFilled : null,
                    ]}
                    accessibilityLabel={`Code character ${index + 1}`}
                  />
                ))}
              </View>

              <Text style={styles.codeHint}>
                6 characters • Uppercase letters (A–Z) and numbers (0–9)
              </Text>

              <View style={styles.noteWrap}>
                <Text style={styles.noteLabel}>Optional message to owner</Text>
                <TextInput
                  value={message}
                  onChangeText={setMessage}
                  placeholder="Hey, it's me! Can I join?"
                  placeholderTextColor={DIARY_THEME.inkMuted}
                  multiline
                  maxLength={240}
                  style={styles.noteInput}
                />
              </View>

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <Pressable
                disabled={!canSubmit}
                onPress={() => void handleSubmit()}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  !canSubmit && styles.primaryBtnDisabled,
                  pressed && canSubmit && { opacity: 0.85 },
                ]}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>Continue</Text>
                )}
              </Pressable>

              <Text style={styles.securityNote}>
                For privacy, knowing a sharing code does not unlock a journal. The owner must approve your request first.
              </Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFF9F2',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 18,
    paddingTop: 6,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECE2D6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 36,
    alignItems: 'center',
  },
  heroIcon: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#FCEEE6',
    borderWidth: 1,
    borderColor: '#EBD1BF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: DIARY_THEME.inkPrimary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14.5,
    color: DIARY_THEME.inkMuted,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 24,
  },
  formWrap: {
    width: '100%',
    gap: 14,
  },
  boxesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  codeBox: {
    flex: 1,
    height: 58,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2D4C5',
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '800',
    color: DIARY_THEME.inkPrimary,
  },
  codeBoxFilled: {
    borderColor: '#C26D53',
    backgroundColor: '#FFFDF9',
  },
  codeHint: {
    fontSize: 12,
    color: DIARY_THEME.inkMuted,
    textAlign: 'center',
  },
  noteWrap: {
    gap: 6,
    marginTop: 6,
  },
  noteLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: DIARY_THEME.inkSecondary,
  },
  noteInput: {
    minHeight: 74,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2D4C5',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: DIARY_THEME.inkPrimary,
    textAlignVertical: 'top',
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    color: DIARY_THEME.accentDanger,
    textAlign: 'center',
  },
  primaryBtn: {
    width: '100%',
    height: 48,
    borderRadius: 14,
    backgroundColor: '#C26D53',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnDisabled: {
    backgroundColor: '#D6BFB2',
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  securityNote: {
    fontSize: 12,
    lineHeight: 17,
    color: DIARY_THEME.inkMuted,
    textAlign: 'center',
    marginTop: 4,
  },
  resultCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: '#EADFD2',
    alignItems: 'center',
    gap: 10,
  },
  resultTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: DIARY_THEME.inkPrimary,
    textAlign: 'center',
  },
  resultBody: {
    fontSize: 13.5,
    lineHeight: 19,
    color: DIARY_THEME.inkSecondary,
    textAlign: 'center',
    marginBottom: 6,
  },
  secondaryLink: {
    paddingVertical: 6,
  },
  secondaryLinkText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#C26D53',
  },
});
