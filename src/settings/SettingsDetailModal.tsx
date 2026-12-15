import { Feather } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { validatePassword } from '@/auth/passwordHash';
import { AppearancePreference, UserPreferences } from '@/document/types';
import { AuthUser, resetLocalUserPassword } from '@/storage/authRepo';

export type SettingsSubModalKind =
  | 'privacy'
  | 'notifications'
  | 'appearance'
  | 'backup'
  | 'help'
  | 'about'
  | null;

interface SettingsDetailModalProps {
  kind: SettingsSubModalKind;
  user: AuthUser;
  preferences: UserPreferences;
  journalCount: number;
  pageCount: number;
  assetCount: number;
  onUpdatePreferences: (partial: Partial<UserPreferences>) => Promise<void>;
  onClose: () => void;
}

const APPEARANCE_OPTIONS: {
  id: AppearancePreference;
  label: string;
  desc: string;
}[] = [
  { id: 'light', label: 'Light mode', desc: 'Warm bright paper surfaces' },
  { id: 'dark', label: 'Dark mode', desc: 'Saved preference (preview placeholder)' },
  { id: 'system', label: 'System default', desc: 'Follow OS display setting' },
];

export function SettingsDetailModal({
  kind,
  user,
  preferences,
  journalCount,
  pageCount,
  assetCount,
  onUpdatePreferences,
  onClose,
}: SettingsDetailModalProps) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passError, setPassError] = useState<string | null>(null);
  const [passSaved, setPassSaved] = useState(false);
  const [savingPass, setSavingPass] = useState(false);

  if (!kind) return null;

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  const getTitle = () => {
    switch (kind) {
      case 'privacy':
        return 'Privacy & Security';
      case 'notifications':
        return 'Notifications';
      case 'appearance':
        return 'Appearance';
      case 'backup':
        return 'Backup & Sync';
      case 'help':
        return 'Help & Support';
      case 'about':
        return 'About Journal';
    }
  };

  const resetForm = () => {
    setNewPassword('');
    setConfirmPassword('');
    setPassError(null);
    setPassSaved(false);
  };

  const handleChangePassword = async () => {
    setPassError(null);
    setPassSaved(false);

    const err = validatePassword(newPassword);
    if (err) {
      setPassError(err);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassError('Passwords do not match.');
      return;
    }

    setSavingPass(true);
    try {
      await resetLocalUserPassword({
        email: user.email,
        newPassword,
      });
      setPassSaved(true);
      setNewPassword('');
      setConfirmPassword('');
    } catch (e) {
      setPassError(e instanceof Error ? e.message : 'Unable to update password.');
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <Modal
      visible={Boolean(kind)}
      transparent
      animationType="fade"
      onShow={resetForm}
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <Text style={styles.title}>{getTitle()}</Text>
            <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
              <Feather name="x" size={18} color="#374151" />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {kind === 'privacy' ? (
              <View style={styles.section}>
                <View style={styles.infoBox}>
                  <Text style={styles.infoTitle}>Account Security</Text>
                  <Text style={styles.infoSub}>
                    Signed in via{' '}
                    {user.provider === 'google' ? 'Google OAuth' : 'Email & Password'}{' '}
                    ({user.email}). Session stored locally in SQLite.
                  </Text>
                </View>

                {user.provider === 'google' ? (
                  <Text style={styles.noteText}>
                    Password management is handled by your Google account.
                  </Text>
                ) : (
                  <View style={styles.formStack}>
                    <Text style={styles.subHeading}>Update Password</Text>
                    {passError ? (
                      <Text style={styles.errText}>{passError}</Text>
                    ) : null}
                    {passSaved ? (
                      <Text style={styles.okText}>Password updated cleanly.</Text>
                    ) : null}
                    <TextInput
                      value={newPassword}
                      onChangeText={setNewPassword}
                      placeholder="New password (6+ chars)"
                      placeholderTextColor="#9CA3AF"
                      secureTextEntry
                      style={styles.input}
                    />
                    <TextInput
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      placeholder="Confirm new password"
                      placeholderTextColor="#9CA3AF"
                      secureTextEntry
                      style={styles.input}
                    />
                    <Pressable
                      onPress={() => void handleChangePassword()}
                      disabled={savingPass}
                      style={styles.primaryBtn}
                    >
                      {savingPass ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.primaryBtnText}>Update Password</Text>
                      )}
                    </Pressable>
                  </View>
                )}
              </View>
            ) : null}

            {kind === 'notifications' ? (
              <View style={styles.section}>
                <View style={styles.switchRow}>
                  <View style={styles.switchText}>
                    <Text style={styles.itemLabel}>Daily Writing Reminder</Text>
                    <Text style={styles.itemDesc}>
                      Save preferred evening reminder preference locally
                    </Text>
                  </View>
                  <Switch
                    value={preferences.dailyReminderEnabled}
                    onValueChange={(val) =>
                      void onUpdatePreferences({ dailyReminderEnabled: val })
                    }
                  />
                </View>
                <View style={styles.divider} />
                <View style={styles.switchRow}>
                  <View style={styles.switchText}>
                    <Text style={styles.itemLabel}>Weekly Digest</Text>
                    <Text style={styles.itemDesc}>
                      Save weekly reflection recap preference locally
                    </Text>
                  </View>
                  <Switch
                    value={preferences.weeklyDigestEnabled}
                    onValueChange={(val) =>
                      void onUpdatePreferences({ weeklyDigestEnabled: val })
                    }
                  />
                </View>
                <Text style={styles.placeholderNotice}>
                  Preferences are stored offline in SQLite. Remote push notifications are
                  not enabled in Phase 1.
                </Text>
              </View>
            ) : null}

            {kind === 'appearance' ? (
              <View style={styles.section}>
                {APPEARANCE_OPTIONS.map((opt) => {
                  const selected = preferences.appearance === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() =>
                        void onUpdatePreferences({ appearance: opt.id })
                      }
                      style={[
                        styles.optionCard,
                        selected && styles.optionCardSelected,
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemLabel}>{opt.label}</Text>
                        <Text style={styles.itemDesc}>{opt.desc}</Text>
                      </View>
                      {selected ? (
                        <Feather name="check" size={18} color="#2563EB" />
                      ) : null}
                    </Pressable>
                  );
                })}
                <Text style={styles.placeholderNotice}>
                  Your appearance preference is saved cleanly. Physical diary paper
                  themes stay bright warm off-white for faithful scrapbook colors.
                </Text>
              </View>
            ) : null}

            {kind === 'backup' ? (
              <View style={styles.section}>
                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>Local Storage</Text>
                  <Text style={styles.statVal}>SQLite + FileSystem</Text>
                </View>
                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>Accessible Journals</Text>
                  <Text style={styles.statVal}>{journalCount}</Text>
                </View>
                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>Cached Pages</Text>
                  <Text style={styles.statVal}>{pageCount}</Text>
                </View>
                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>Imported Media Assets</Text>
                  <Text style={styles.statVal}>{assetCount}</Text>
                </View>

                <View style={styles.divider} />

                <View style={styles.switchRow}>
                  <View style={styles.switchText}>
                    <Text style={styles.itemLabel}>Automatic Local Draft Backup</Text>
                    <Text style={styles.itemDesc}>
                      Keep crash recovery drafts active while editing pages
                    </Text>
                  </View>
                  <Switch
                    value={preferences.autoLocalBackup}
                    onValueChange={(val) =>
                      void onUpdatePreferences({ autoLocalBackup: val })
                    }
                  />
                </View>

                <Text style={styles.placeholderNotice}>
                  Cloud backup & multi-device sync are out of scope in Phase 1. All your
                  journals, drawings, and imported photos remain safely stored offline on
                  this device.
                </Text>
              </View>
            ) : null}

            {kind === 'help' ? (
              <View style={styles.section}>
                <View style={styles.infoBox}>
                  <Text style={styles.infoTitle}>Quick Journaling Tips</Text>
                  <Text style={styles.infoSub}>
                    • Pinch with two fingers to resize or rotate photos, stickers, and drawings.{'\n'}
                    • Use the three-dot menu on any journal card to rename, change covers, duplicate, or manage collaborators.{'\n'}
                    • Every stroke and text edit autosaves to local SQLite storage.
                  </Text>
                </View>
                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>Platform</Text>
                  <Text style={styles.statVal}>{Platform.OS}</Text>
                </View>
                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>App Build</Text>
                  <Text style={styles.statVal}>Everpage v{appVersion}</Text>
                </View>
              </View>
            ) : null}

            {kind === 'about' ? (
              <View style={styles.section}>
                <View style={styles.infoBox}>
                  <Text style={styles.infoTitle}>Journal — Everpage</Text>
                  <Text style={styles.infoSub}>
                    Version {appVersion} • Offline-First Physical Diary & Scrapbook Studio
                  </Text>
                </View>
                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>Canvas Engine</Text>
                  <Text style={styles.statVal}>React Native Skia</Text>
                </View>
                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>Persistence</Text>
                  <Text style={styles.statVal}>Expo SQLite & FileSystem</Text>
                </View>

                <Pressable
                  onPress={() => {
                    onClose();
                    router.push('/assets');
                  }}
                  style={styles.secondaryBtn}
                >
                  <Feather name="image" size={16} color="#111827" />
                  <Text style={styles.secondaryBtnText}>
                    Open Sticker & Photo Assets Library
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.42)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '82%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingBottom: 6,
  },
  section: {
    gap: 12,
  },
  infoBox: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  infoSub: {
    fontSize: 13,
    color: '#4B5563',
    lineHeight: 19,
  },
  noteText: {
    fontSize: 13,
    color: '#6B7280',
  },
  formStack: {
    gap: 8,
  },
  subHeading: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#111827',
  },
  input: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#111827',
  },
  errText: {
    fontSize: 12.5,
    color: '#DC2626',
    fontWeight: '600',
  },
  okText: {
    fontSize: 12.5,
    color: '#15803D',
    fontWeight: '600',
  },
  primaryBtn: {
    height: 42,
    borderRadius: 10,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchText: {
    flex: 1,
    gap: 2,
  },
  itemLabel: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#111827',
  },
  itemDesc: {
    fontSize: 12.5,
    color: '#6B7280',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E5E7EB',
  },
  placeholderNotice: {
    fontSize: 12,
    color: '#6B7280',
    backgroundColor: '#F3F4F6',
    padding: 10,
    borderRadius: 10,
    lineHeight: 17,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  optionCardSelected: {
    borderColor: '#2563EB',
    backgroundColor: '#EFF6FF',
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  statLabel: {
    fontSize: 13.5,
    color: '#4B5563',
  },
  statVal: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#111827',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#111827',
  },
});
