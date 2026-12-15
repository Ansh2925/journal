import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthUser } from '@/storage/authRepo';

interface ProfileCardProps {
  user: AuthUser;
  onPressEdit: () => void;
}

export function ProfileCard({ user, onPressEdit }: ProfileCardProps) {
  const initial = user.fullName.trim().slice(0, 1).toUpperCase() || '?';

  return (
    <View style={styles.card}>
      <View style={styles.avatarContainer}>
        {user.avatarUri ? (
          <Image
            source={{ uri: user.avatarUri }}
            style={styles.avatarImage}
            resizeMode="cover"
          />
        ) : (
          <View style={[styles.avatarFallback, { backgroundColor: user.avatarColor }]}>
            <Text style={styles.avatarInitial}>{initial}</Text>
          </View>
        )}
      </View>

      <View style={styles.infoCol}>
        <Text numberOfLines={1} style={styles.fullName}>
          {user.fullName}
        </Text>
        <Text numberOfLines={1} style={styles.email}>
          {user.email}
        </Text>

        <Pressable
          onPress={onPressEdit}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Edit Profile"
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
            styles.editRow,
            Platform.OS === 'web' && hovered ? styles.editRowHovered : null,
            pressed ? styles.editRowPressed : null,
          ]}
        >
          <Feather name="edit-2" size={13} color="#2563EB" />
          <Text style={styles.editLabel}>Edit Profile</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  avatarContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: '#F3F4F6',
  },
  avatarImage: {
    width: 64,
    height: 64,
  },
  avatarFallback: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  infoCol: {
    flex: 1,
    gap: 2,
  },
  fullName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  email: {
    fontSize: 13.5,
    color: '#6B7280',
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    marginTop: 5,
    paddingVertical: 3,
    paddingRight: 6,
    borderRadius: 6,
  },
  editRowHovered: {
    opacity: 0.78,
  },
  editRowPressed: {
    opacity: 0.65,
  },
  editLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2563EB',
  },
});
