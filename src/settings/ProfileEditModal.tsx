import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { validateFullName } from '@/auth/passwordHash';
import { AuthUser } from '@/storage/authRepo';
import { saveUserAvatarImage } from '@/storage/assetManager';

interface ProfileEditModalProps {
  visible: boolean;
  user: AuthUser;
  isSubmitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSave: (params: {
    fullName: string;
    avatarUri?: string | null;
  }) => Promise<boolean>;
}

export function ProfileEditModal({
  visible,
  user,
  isSubmitting,
  serverError,
  onClose,
  onSave,
}: ProfileEditModalProps) {
  const [fullName, setFullName] = useState(user.fullName);
  const [avatarUri, setAvatarUri] = useState<string | null>(
    user.avatarUri ?? null
  );
  const [pickingPhoto, setPickingPhoto] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const errorText = localError ?? serverError;
  const initial = (fullName || user.fullName).trim().slice(0, 1).toUpperCase() || '?';

  const resetFromUser = () => {
    setFullName(user.fullName);
    setAvatarUri(user.avatarUri ?? null);
    setLocalError(null);
  };

  const handlePickPhoto = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Permission Needed',
          'Allow photo library access to choose a profile photo.'
        );
        return;
      }

      setPickingPhoto(true);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (result.canceled || result.assets.length === 0) return;

      const persistedUri = await saveUserAvatarImage(
        user.id,
        result.assets[0].uri
      );
      setAvatarUri(persistedUri);
      setLocalError(null);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Could not load selected image.'
      );
    } finally {
      setPickingPhoto(false);
    }
  };

  const handleSave = async () => {
    setLocalError(null);
    const err = validateFullName(fullName);
    if (err) {
      setLocalError(err);
      return;
    }

    const ok = await onSave({
      fullName: fullName.trim(),
      avatarUri,
    });
    if (ok) {
      onClose();
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onShow={resetFromUser}
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <Text style={styles.title}>Edit Profile</Text>
            <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
              <Feather name="x" size={18} color="#374151" />
            </Pressable>
          </View>

          <View style={styles.avatarSection}>
            <View style={styles.avatarWrap}>
              {avatarUri ? (
                <Image
                  source={{ uri: avatarUri }}
                  style={styles.avatarImg}
                  resizeMode="cover"
                />
              ) : (
                <View
                  style={[
                    styles.avatarFallback,
                    { backgroundColor: user.avatarColor },
                  ]}
                >
                  <Text style={styles.avatarInitial}>{initial}</Text>
                </View>
              )}
            </View>

            <View style={styles.photoActions}>
              <Pressable
                onPress={() => void handlePickPhoto()}
                disabled={pickingPhoto || isSubmitting}
                style={styles.photoBtn}
              >
                {pickingPhoto ? (
                  <ActivityIndicator size="small" color="#2563EB" />
                ) : (
                  <>
                    <Feather name="camera" size={14} color="#2563EB" />
                    <Text style={styles.photoBtnText}>Change Photo</Text>
                  </>
                )}
              </Pressable>

              {avatarUri ? (
                <Pressable
                  onPress={() => setAvatarUri(null)}
                  disabled={isSubmitting}
                >
                  <Text style={styles.removePhotoText}>Remove Photo</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {errorText ? (
            <View style={styles.errorBanner}>
              <Feather name="alert-circle" size={15} color="#B91C1C" />
              <Text style={styles.errorText}>{errorText}</Text>
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Full Name</Text>
            <TextInput
              value={fullName}
              onChangeText={(text) => {
                setFullName(text);
                setLocalError(null);
              }}
              placeholder="Your full name"
              placeholderTextColor="#9CA3AF"
              editable={!isSubmitting}
              style={styles.input}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Email Address (Read-only)</Text>
            <View style={styles.readOnlyField}>
              <Text numberOfLines={1} style={styles.readOnlyText}>
                {user.email}
              </Text>
              <View style={styles.providerPill}>
                <Text style={styles.providerText}>
                  {user.provider === 'google' ? 'Google' : 'Email'}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.footer}>
            <Pressable
              onPress={onClose}
              disabled={isSubmitting}
              style={styles.cancelBtn}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>

            <Pressable
              onPress={() => void handleSave()}
              disabled={isSubmitting || pickingPhoto}
              style={[
                styles.saveBtn,
                (isSubmitting || pickingPhoto) && styles.disabled,
              ]}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.saveText}>Save</Text>
              )}
            </Pressable>
          </View>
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
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    gap: 14,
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
  avatarSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    overflow: 'hidden',
    backgroundColor: '#F3F4F6',
  },
  avatarImg: {
    width: 72,
    height: 72,
  },
  avatarFallback: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  photoActions: {
    gap: 6,
  },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  photoBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2563EB',
  },
  removePhotoText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#DC2626',
    paddingLeft: 4,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    color: '#B91C1C',
    fontWeight: '500',
  },
  fieldGroup: {
    gap: 5,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#374151',
  },
  input: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 12,
    fontSize: 14.5,
    color: '#111827',
  },
  readOnlyField: {
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  readOnlyText: {
    flex: 1,
    fontSize: 14,
    color: '#6B7280',
  },
  providerPill: {
    backgroundColor: '#E5E7EB',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  providerText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#374151',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4B5563',
  },
  saveBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#111827',
    minWidth: 84,
    alignItems: 'center',
  },
  saveText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  disabled: {
    opacity: 0.55,
  },
});
