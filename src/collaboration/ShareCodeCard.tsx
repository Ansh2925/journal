import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { DIARY_THEME } from '@/theme/diaryTheme';

interface ShareCodeCardProps {
  code: string;
  journalTitle: string;
  isBusy?: boolean;
  onRegenerate?: () => void | Promise<void>;
  compact?: boolean;
}

export function ShareCodeCard({
  code,
  journalTitle,
  isBusy = false,
  onRegenerate,
  compact = false,
}: ShareCodeCardProps) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const chars = code.toUpperCase().split('');

  const handleCopyOrShare = async () => {
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(code);
        setFeedback('Code copied');
        setTimeout(() => setFeedback(null), 2000);
        return;
      }
      await Share.share({
        message: `Join my Everpage journal "${journalTitle}" with invitation code: ${code}`,
      });
      setFeedback('Share sheet opened');
      setTimeout(() => setFeedback(null), 2000);
    } catch {
      setFeedback('Select code above to copy');
      setTimeout(() => setFeedback(null), 2200);
    }
  };

  const confirmRegenerate = () => {
    if (!onRegenerate || isBusy) return;
    Alert.alert(
      'Regenerate Sharing Code?',
      'The current code will stop working immediately. Existing members will keep their access.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Regenerate',
          style: 'destructive',
          onPress: () => void onRegenerate(),
        },
      ]
    );
  };

  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <Text style={styles.label}>Sharing Code</Text>
      <Text selectable style={styles.codeA11y}>
        {code}
      </Text>
      <View style={styles.boxRow}>
        {chars.map((char, idx) => (
          <View key={`${idx}-${char}`} style={styles.charBox}>
            <Text selectable style={styles.charText}>
              {char}
            </Text>
          </View>
        ))}
      </View>

      <Text style={styles.hint}>
        Anyone with this code can request to join. You approve every member before they get access.
      </Text>

      <View style={styles.actionsRow}>
        <Pressable
          onPress={() => void handleCopyOrShare()}
          style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
        >
          <Ionicons
            name={Platform.OS === 'web' ? 'copy-outline' : 'share-outline'}
            size={16}
            color="#FFFFFF"
          />
          <Text style={styles.primaryBtnText}>
            {feedback ?? (Platform.OS === 'web' ? 'Copy Code' : 'Copy / Share Code')}
          </Text>
        </Pressable>

        {onRegenerate ? (
          <Pressable
            disabled={isBusy}
            onPress={confirmRegenerate}
            style={({ pressed }) => [
              styles.secondaryBtn,
              (pressed || isBusy) && styles.pressed,
            ]}
          >
            {isBusy ? (
              <ActivityIndicator size="small" color="#C26D53" />
            ) : (
              <>
                <Ionicons name="refresh-outline" size={16} color="#C26D53" />
                <Text style={styles.secondaryBtnText}>Regenerate</Text>
              </>
            )}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFDF9',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#EADFD2',
    gap: 12,
  },
  cardCompact: {
    padding: 14,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: DIARY_THEME.inkMuted,
  },
  codeA11y: {
    position: 'absolute',
    opacity: 0,
    height: 1,
    width: 1,
  },
  boxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  charBox: {
    flex: 1,
    height: 50,
    borderRadius: 12,
    backgroundColor: '#FAF2E9',
    borderWidth: 1.5,
    borderColor: '#E3CBB8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  charText: {
    fontSize: 22,
    fontWeight: '800',
    color: DIARY_THEME.inkPrimary,
    letterSpacing: 0.5,
  },
  hint: {
    fontSize: 12,
    lineHeight: 17,
    color: DIARY_THEME.inkMuted,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#C26D53',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  primaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  secondaryBtn: {
    height: 42,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#FCEEE6',
    borderWidth: 1,
    borderColor: '#E7C8B5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#C26D53',
  },
  pressed: {
    opacity: 0.8,
  },
});
