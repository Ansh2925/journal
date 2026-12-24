import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

interface InvitationActionsProps {
  acceptLabel?: string;
  declineLabel?: string;
  isBusy?: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

export function InvitationActions({
  acceptLabel = 'Accept Invitation',
  declineLabel = 'Decline Invitation',
  isBusy = false,
  onAccept,
  onDecline,
}: InvitationActionsProps) {
  return (
    <View style={styles.row}>
      <Pressable
        disabled={isBusy}
        onPress={onAccept}
        accessibilityRole="button"
        accessibilityLabel={acceptLabel}
        style={({ pressed }) => [
          styles.acceptBtn,
          (pressed || isBusy) && styles.dimmed,
        ]}
      >
        {isBusy ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <Text style={styles.acceptText}>{acceptLabel}</Text>
        )}
      </Pressable>
      <Pressable
        disabled={isBusy}
        onPress={onDecline}
        accessibilityRole="button"
        accessibilityLabel={declineLabel}
        style={({ pressed }) => [
          styles.declineBtn,
          (pressed || isBusy) && styles.dimmed,
        ]}
      >
        <Text style={styles.declineText}>{declineLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  acceptBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: '#C26D53',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  acceptText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  declineBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: '#F5EFE8',
    borderWidth: 1,
    borderColor: '#E1D5C8',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  declineText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#6C5E53',
  },
  dimmed: {
    opacity: 0.65,
  },
});
