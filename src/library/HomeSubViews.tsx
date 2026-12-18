import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Journal, UserProfile } from '@/document/types';
import { JournalCoverArtwork } from '@/library/JournalCoverArtwork';
import { DIARY_THEME } from '@/theme/diaryTheme';

interface SharedJournalsSectionProps {
  journals: Journal[];
  onOpenJournal: (journal: Journal) => void;
  onPressActions: (journal: Journal) => void;
}

export function SharedJournalsSection({
  journals,
  onOpenJournal,
  onPressActions,
}: SharedJournalsSectionProps) {
  const sharedWithMe = journals.filter((j) => j.isSharedWithMe);
  const sharedByMe = journals.filter(
    (j) => !j.isSharedWithMe && (j.collaborators?.length ?? 0) > 0
  );

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.sectionTitle}>Shared With You</Text>
      {sharedWithMe.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="people-outline" size={28} color="#B58E76" />
          <Text style={styles.emptyHeading}>No shared journals yet</Text>
          <Text style={styles.emptyCopy}>
            When friends share their notebooks or scrapbooks with you, they will appear
            here along with collaborator details.
          </Text>
        </View>
      ) : (
        sharedWithMe.map((journal) => (
          <Pressable
            key={journal.id}
            onPress={() => onOpenJournal(journal)}
            style={styles.rowCard}
          >
            <JournalCoverArtwork
              coverId={journal.coverId}
              coverType={journal.coverType}
              coverImageUri={journal.coverImageUri}
              coverColor={journal.coverColor}
              style={styles.miniCover}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{journal.title}</Text>
              <Text style={styles.rowMeta}>
                Shared by {journal.sharedBy?.name ?? journal.ownerName ?? 'Friend'} •{' '}
                {journal.pageIds.length} pages
              </Text>
            </View>
            <Pressable
              hitSlop={10}
              onPress={(e) => {
                e.stopPropagation();
                onPressActions(journal);
              }}
              style={styles.moreBtn}
            >
              <Ionicons
                name="ellipsis-horizontal"
                size={18}
                color={DIARY_THEME.inkPrimary}
              />
            </Pressable>
          </Pressable>
        ))
      )}

      <Text style={[styles.sectionTitle, { marginTop: 18 }]}>
        Collaborator Activity on Your Journals
      </Text>
      {sharedByMe.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyCopy}>
            All of your journals are currently private. Use a journal&apos;s three-dot
            menu and select &ldquo;Manage sharing&rdquo; to invite collaborators.
          </Text>
        </View>
      ) : (
        sharedByMe.map((journal) => (
          <Pressable
            key={journal.id}
            onPress={() => onOpenJournal(journal)}
            style={styles.rowCard}
          >
            <JournalCoverArtwork
              coverId={journal.coverId}
              coverType={journal.coverType}
              coverImageUri={journal.coverImageUri}
              coverColor={journal.coverColor}
              style={styles.miniCover}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{journal.title}</Text>
              <Text style={styles.rowMeta}>
                Collaborators:{' '}
                {(journal.collaborators ?? []).map((c) => c.name).join(', ')}
              </Text>
            </View>
            <Pressable
              hitSlop={10}
              onPress={(e) => {
                e.stopPropagation();
                onPressActions(journal);
              }}
              style={styles.moreBtn}
            >
              <Ionicons
                name="ellipsis-horizontal"
                size={18}
                color={DIARY_THEME.inkPrimary}
              />
            </Pressable>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

interface SettingsProfileSectionProps {
  profile: UserProfile;
  userEmail?: string;
  journalCount: number;
  assetCount: number;
  onSaveProfile: (profile: UserProfile) => Promise<void>;
  onOpenAssetLibrary: () => void;
  onCreateJournal: () => void;
  onSignOut: () => Promise<void>;
}

export function SettingsProfileSection({
  profile,
  userEmail,
  journalCount,
  assetCount,
  onSaveProfile,
  onOpenAssetLibrary,
  onCreateJournal,
  onSignOut,
}: SettingsProfileSectionProps) {
  const [nameInput, setNameInput] = useState(profile.displayName);
  const [savedFlag, setSavedFlag] = useState(false);

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.sectionTitle}>Diary Profile</Text>
      <View style={styles.card}>
        {userEmail ? (
          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Account Email</Text>
            <Text style={styles.statVal}>{userEmail}</Text>
          </View>
        ) : null}
        <View style={styles.profileRow}>
          <View style={[styles.avatar, { backgroundColor: profile.avatarColor }]}>
            <Text style={styles.avatarText}>
              {(nameInput || profile.displayName).slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.fieldLabel}>Owner Display Name</Text>
            <TextInput
              value={nameInput}
              onChangeText={(t) => {
                setNameInput(t);
                setSavedFlag(false);
              }}
              placeholder="Your name"
              placeholderTextColor={DIARY_THEME.inkMuted}
              style={styles.input}
            />
          </View>
        </View>

        <Pressable
          onPress={async () => {
            await onSaveProfile({ ...profile, displayName: nameInput });
            setSavedFlag(true);
          }}
          style={styles.saveProfileBtn}
        >
          <Text style={styles.saveProfileText}>
            {savedFlag ? 'Profile Saved' : 'Save Profile'}
          </Text>
        </Pressable>
      </View>

      <Text style={[styles.sectionTitle, { marginTop: 18 }]}>Local Library</Text>
      <View style={styles.card}>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Accessible Journals</Text>
          <Text style={styles.statVal}>{journalCount}</Text>
        </View>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Saved Photo & Media Assets</Text>
          <Text style={styles.statVal}>{assetCount}</Text>
        </View>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Storage Mode</Text>
          <Text style={styles.statVal}>Offline SQLite + Local Files</Text>
        </View>
      </View>

      <Pressable onPress={onOpenAssetLibrary} style={styles.linkCard}>
        <Ionicons name="images-outline" size={20} color="#B58E76" />
        <Text style={styles.linkText}>Open Sticker & Photo Assets</Text>
        <Ionicons name="chevron-forward" size={18} color={DIARY_THEME.inkMuted} />
      </Pressable>

      <Pressable onPress={onCreateJournal} style={styles.linkCard}>
        <Ionicons name="add-circle-outline" size={20} color="#B58E76" />
        <Text style={styles.linkText}>Create New Journal</Text>
        <Ionicons name="chevron-forward" size={18} color={DIARY_THEME.inkMuted} />
      </Pressable>

      <Pressable
        onPress={() => void onSignOut()}
        style={styles.logoutCard}
        accessibilityRole="button"
        accessibilityLabel="Log out"
      >
        <Ionicons name="log-out-outline" size={20} color={DIARY_THEME.accentDanger} />
        <Text style={styles.logoutText}>Log Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 110,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#ECE5DD',
    alignItems: 'center',
    gap: 6,
  },
  emptyHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  emptyCopy: {
    fontSize: 13,
    color: DIARY_THEME.inkMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#ECE5DD',
  },
  miniCover: {
    width: 40,
    height: 56,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  rowMeta: {
    fontSize: 12,
    color: DIARY_THEME.inkMuted,
    marginTop: 2,
  },
  moreBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F5F2EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#ECE5DD',
    gap: 12,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 19,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: DIARY_THEME.inkMuted,
    marginBottom: 4,
  },
  input: {
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5DDD4',
    backgroundColor: '#FAF7F4',
    paddingHorizontal: 10,
    fontSize: 14,
    color: DIARY_THEME.inkPrimary,
  },
  saveProfileBtn: {
    height: 40,
    borderRadius: 12,
    backgroundColor: '#B58E76',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveProfileText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  statLabel: {
    fontSize: 13,
    color: DIARY_THEME.inkSecondary,
  },
  statVal: {
    fontSize: 13,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  linkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#ECE5DD',
  },
  linkText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  logoutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFF5F5',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F3D2D2',
    marginTop: 6,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '700',
    color: DIARY_THEME.accentDanger,
  },
});
