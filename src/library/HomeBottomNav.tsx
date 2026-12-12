import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DIARY_THEME } from '@/theme/diaryTheme';

export type HomeNavTab = 'journals' | 'shared' | 'settings';

interface HomeBottomNavProps {
  activeTab: HomeNavTab;
  sharedBadgeCount: number;
  onSelectTab: (tab: HomeNavTab) => void;
  onPressCreate: () => void;
}

export function HomeBottomNav({
  activeTab,
  sharedBadgeCount,
  onSelectTab,
  onPressCreate,
}: HomeBottomNavProps) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(8, insets.bottom);

  const items: {
    key: HomeNavTab | 'create';
    label: string;
    icon: React.ComponentProps<typeof Ionicons>['name'];
    badge?: number;
  }[] = [
    { key: 'journals', label: 'Journals', icon: 'book-outline' },
    { key: 'create', label: 'Create', icon: 'create-outline' },
    {
      key: 'shared',
      label: 'Shared',
      icon: 'people-outline',
      badge: sharedBadgeCount > 0 ? sharedBadgeCount : undefined,
    },
    { key: 'settings', label: 'Settings', icon: 'settings-outline' },
  ];

  return (
    <View style={[styles.bar, { paddingBottom: bottomPad }]}>
      {items.map((item) => {
        const isActive = item.key !== 'create' && activeTab === item.key;
        return (
          <Pressable
            key={item.key}
            onPress={() => {
              if (item.key === 'create') {
                onPressCreate();
              } else {
                onSelectTab(item.key);
              }
            }}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: isActive }}
            style={styles.navItem}
          >
            <View style={[styles.iconHalo, isActive && styles.iconHaloActive]}>
              <Ionicons
                name={item.icon}
                size={21}
                color={isActive ? DIARY_THEME.inkPrimary : '#8A8179'}
              />
              {item.badge ? (
                <View style={styles.badgeDot}>
                  <Text style={styles.badgeText}>{item.badge}</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.label, isActive && styles.labelActive]}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#ECE7E1',
    paddingTop: 8,
    paddingHorizontal: 12,
    shadowColor: '#3A281A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: -2 },
    elevation: 8,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  iconHalo: {
    width: 42,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconHaloActive: {
    backgroundColor: '#FADCE7',
  },
  badgeDot: {
    position: 'absolute',
    top: 2,
    right: 4,
    minWidth: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: '#C26D53',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  label: {
    fontSize: 11,
    fontWeight: '500',
    color: '#8A8179',
  },
  labelActive: {
    color: DIARY_THEME.inkPrimary,
    fontWeight: '700',
  },
});
