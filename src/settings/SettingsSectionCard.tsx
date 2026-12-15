import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

export type FeatherIconName = React.ComponentProps<typeof Feather>['name'];

interface SettingsSectionCardProps {
  title?: string;
  children: React.ReactNode;
}

export function SettingsSectionCard({ title, children }: SettingsSectionCardProps) {
  return (
    <View style={styles.sectionWrap}>
      {title ? <Text style={styles.sectionTitle}>{title}</Text> : null}
      <View style={styles.card}>{children}</View>
    </View>
  );
}

interface SettingsMenuItemProps {
  icon: FeatherIconName;
  title: string;
  description?: string;
  valueText?: string;
  showDivider?: boolean;
  onPress: () => void;
}

export function SettingsMenuItem({
  icon,
  title,
  description,
  valueText,
  showDivider = false,
  onPress,
}: SettingsMenuItemProps) {
  return (
    <View>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={title}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
          styles.row,
          Platform.OS === 'web' && hovered ? styles.rowHovered : null,
          pressed ? styles.rowPressed : null,
        ]}
      >
        <View style={styles.iconWrap}>
          <Feather name={icon} size={19} color="#374151" />
        </View>

        <View style={styles.textCol}>
          <Text style={styles.rowTitle}>{title}</Text>
          {description ? (
            <Text numberOfLines={1} style={styles.rowDescription}>
              {description}
            </Text>
          ) : null}
        </View>

        {valueText ? <Text style={styles.valueText}>{valueText}</Text> : null}
        <Feather name="chevron-right" size={18} color="#9CA3AF" />
      </Pressable>

      {showDivider ? <View style={styles.divider} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionWrap: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#4B5563',
    paddingHorizontal: 4,
  },
  card: {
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
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 13,
    backgroundColor: '#FFFFFF',
  },
  rowHovered: {
    backgroundColor: '#F9FAFB',
  },
  rowPressed: {
    backgroundColor: '#F3F4F6',
  },
  iconWrap: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '500',
    color: '#111827',
  },
  rowDescription: {
    fontSize: 12,
    color: '#6B7280',
  },
  valueText: {
    fontSize: 12.5,
    color: '#6B7280',
    fontWeight: '500',
    marginRight: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E5E7EB',
    marginLeft: 56,
  },
});
