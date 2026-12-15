import { Feather } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getAccessibleJournals } from '@/library/journalFilters';
import { useAuthStore } from '@/store/useAuthStore';
import { useLibraryStore } from '@/store/useLibraryStore';
import { ProfileCard } from './ProfileCard';
import { ProfileEditModal } from './ProfileEditModal';
import {
  SettingsDetailModal,
  SettingsSubModalKind,
} from './SettingsDetailModal';
import { SettingsMenuItem, SettingsSectionCard } from './SettingsSectionCard';

interface SettingsViewProps {
  onBack: () => void;
  onNavigateToJournals: () => void;
}

export function SettingsView({
  onBack,
  onNavigateToJournals,
}: SettingsViewProps) {
  const user = useAuthStore((state) => state.user);
  const isSubmitting = useAuthStore((state) => state.isSubmitting);
  const authError = useAuthStore((state) => state.error);
  const updateProfile = useAuthStore((state) => state.updateProfile);
  const signOut = useAuthStore((state) => state.signOut);
  const clearError = useAuthStore((state) => state.clearError);

  const journals = useLibraryStore((state) => state.journals);
  const assets = useLibraryStore((state) => state.assets);
  const preferences = useLibraryStore((state) => state.preferences);
  const updatePreferences = useLibraryStore((state) => state.updatePreferences);

  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [detailKind, setDetailKind] = useState<SettingsSubModalKind>(null);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const accessibleJournals = useMemo(
    () => (user ? getAccessibleJournals(journals, user.id) : []),
    [journals, user]
  );

  const ownedCount = useMemo(
    () => accessibleJournals.filter((j) => !j.isSharedWithMe).length,
    [accessibleJournals]
  );

  const totalPageCount = useMemo(
    () => accessibleJournals.reduce((sum, j) => sum + j.pageIds.length, 0),
    [accessibleJournals]
  );

  if (!user) {
    return null;
  }

  const executeLogout = async () => {
    setLogoutError(null);
    setLoggingOut(true);
    try {
      const ok = await signOut();
      if (!ok) {
        setLogoutError(
          useAuthStore.getState().error ?? 'Unable to log out. Please try again.'
        );
      }
      setLogoutModalOpen(false);
    } finally {
      setLoggingOut(false);
    }
  };

  const handlePressLogout = () => {
    setLogoutError(null);
    if (Platform.OS === 'web') {
      setLogoutModalOpen(true);
      return;
    }

    Alert.alert(
      'Log out?',
      'Are you sure you want to log out of your account?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: () => void executeLogout(),
        },
      ]
    );
  };

  const appearanceLabel =
    preferences.appearance === 'dark'
      ? 'Dark'
      : preferences.appearance === 'system'
        ? 'System'
        : 'Light';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Clean white header matching reference: left back button + centered Settings title */}
      <View style={styles.header}>
        <Pressable
          onPress={onBack}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
            styles.backBtn,
            Platform.OS === 'web' && hovered ? styles.backBtnHovered : null,
            pressed ? styles.pressed : null,
          ]}
        >
          <Feather name="arrow-left" size={20} color="#111827" />
        </Pressable>

        <Text style={styles.headerTitle}>Settings</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.centeredColumn}>
          {logoutError ? (
            <View style={styles.errorCard}>
              <Feather name="alert-circle" size={16} color="#DC2626" />
              <Text style={styles.errorCardText}>{logoutError}</Text>
            </View>
          ) : null}

          {/* User Profile Card */}
          <ProfileCard
            user={user}
            onPressEdit={() => {
              clearError();
              setEditProfileOpen(true);
            }}
          />

          {/* Account Details Section */}
          <SettingsSectionCard title="Account details">
            <SettingsMenuItem
              icon="user"
              title="Account"
              description="Personal info & profile picture"
              showDivider
              onPress={() => {
                clearError();
                setEditProfileOpen(true);
              }}
            />
            <SettingsMenuItem
              icon="book-open"
              title="My Journals"
              description="View and manage your journals"
              valueText={`${ownedCount}`}
              showDivider
              onPress={onNavigateToJournals}
            />
            <SettingsMenuItem
              icon="shield"
              title="Privacy & Security"
              description="Password & security details"
              showDivider
              onPress={() => setDetailKind('privacy')}
            />
            <SettingsMenuItem
              icon="bell"
              title="Notifications"
              description="Writing reminder preferences"
              onPress={() => setDetailKind('notifications')}
            />
          </SettingsSectionCard>

          {/* Preferences Section */}
          <SettingsSectionCard title="Preferences">
            <SettingsMenuItem
              icon="sun"
              title="Appearance"
              description="Light, Dark, or System default"
              valueText={appearanceLabel}
              showDivider
              onPress={() => setDetailKind('appearance')}
            />
            <SettingsMenuItem
              icon="cloud"
              title="Backup & Sync"
              description="Local SQLite backup & offline status"
              showDivider
              onPress={() => setDetailKind('backup')}
            />
            <SettingsMenuItem
              icon="help-circle"
              title="Help & Support"
              description="Tips & device diagnostics"
              showDivider
              onPress={() => setDetailKind('help')}
            />
            <SettingsMenuItem
              icon="info"
              title="About Journal"
              description="Version & app details"
              onPress={() => setDetailKind('about')}
            />
          </SettingsSectionCard>

          {/* Distinct Logout Card */}
          <View style={styles.logoutCard}>
            <Pressable
              onPress={handlePressLogout}
              disabled={loggingOut}
              accessibilityRole="button"
              accessibilityLabel="Log Out"
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.logoutBtn,
                Platform.OS === 'web' && hovered ? styles.logoutHovered : null,
                pressed ? styles.logoutPressed : null,
              ]}
            >
              {loggingOut ? (
                <ActivityIndicator size="small" color="#DC2626" />
              ) : (
                <>
                  <Feather name="log-out" size={19} color="#DC2626" />
                  <Text style={styles.logoutText}>Log Out</Text>
                </>
              )}
            </Pressable>
          </View>
        </View>
      </ScrollView>

      {/* Edit Profile Modal */}
      <ProfileEditModal
        visible={editProfileOpen}
        user={user}
        isSubmitting={isSubmitting}
        serverError={authError}
        onClose={() => setEditProfileOpen(false)}
        onSave={updateProfile}
      />

      {/* Account / Preferences Sub-Modal */}
      <SettingsDetailModal
        kind={detailKind}
        user={user}
        preferences={preferences}
        journalCount={accessibleJournals.length}
        pageCount={totalPageCount}
        assetCount={assets.length}
        onUpdatePreferences={updatePreferences}
        onClose={() => setDetailKind(null)}
      />

      {/* Cross-platform fallback Confirmation Dialog (for Web browsers) */}
      <Modal
        visible={logoutModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLogoutModalOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setLogoutModalOpen(false)}
        >
          <Pressable style={styles.confirmCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.confirmTitle}>Log out?</Text>
            <Text style={styles.confirmDesc}>
              Are you sure you want to log out of your account?
            </Text>
            <View style={styles.confirmActions}>
              <Pressable
                onPress={() => setLogoutModalOpen(false)}
                disabled={loggingOut}
                style={styles.confirmCancelBtn}
              >
                <Text style={styles.confirmCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void executeLogout()}
                disabled={loggingOut}
                style={styles.confirmLogoutBtn}
              >
                {loggingOut ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.confirmLogoutText}>Log Out</Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  header: {
    height: 54,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnHovered: {
    backgroundColor: '#F3F4F6',
  },
  pressed: {
    opacity: 0.72,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  headerSpacer: {
    width: 38,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 36,
  },
  centeredColumn: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: 18,
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
  },
  errorCardText: {
    flex: 1,
    fontSize: 13,
    color: '#B91C1C',
    fontWeight: '600',
  },
  logoutCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
    marginTop: 4,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 15,
    gap: 12,
    backgroundColor: '#FFFFFF',
  },
  logoutHovered: {
    backgroundColor: '#FEF2F2',
  },
  logoutPressed: {
    backgroundColor: '#FEE2E2',
  },
  logoutText: {
    fontSize: 15.5,
    fontWeight: '600',
    color: '#DC2626',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.42)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    gap: 10,
  },
  confirmTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  confirmDesc: {
    fontSize: 14,
    color: '#4B5563',
    lineHeight: 20,
  },
  confirmActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 8,
  },
  confirmCancelBtn: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
  },
  confirmCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  confirmLogoutBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#DC2626',
  },
  confirmLogoutText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
