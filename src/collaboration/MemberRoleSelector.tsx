import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DIARY_THEME } from '@/theme/diaryTheme';

interface MemberRoleSelectorProps {
  value: 'editor' | 'viewer';
  disabled?: boolean;
  onChange: (role: 'editor' | 'viewer') => void;
}

export function MemberRoleSelector({
  value,
  disabled = false,
  onChange,
}: MemberRoleSelectorProps) {
  return (
    <View style={[styles.wrap, disabled && styles.disabled]}>
      {(['editor', 'viewer'] as const).map((role) => {
        const active = value === role;
        return (
          <Pressable
            key={role}
            disabled={disabled || active}
            onPress={() => onChange(role)}
            style={[styles.pill, active && styles.pillActive]}
          >
            <Text style={[styles.text, active && styles.textActive]}>
              {role === 'editor' ? 'Editor' : 'Viewer'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    backgroundColor: '#F3ECE4',
    borderRadius: 10,
    padding: 2,
    borderWidth: 1,
    borderColor: '#E5DACD',
  },
  disabled: {
    opacity: 0.6,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  pillActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#3A281A',
    shadowOpacity: 0.08,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  text: {
    fontSize: 11.5,
    fontWeight: '600',
    color: DIARY_THEME.inkMuted,
  },
  textActive: {
    color: DIARY_THEME.inkPrimary,
    fontWeight: '700',
  },
});
