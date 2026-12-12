import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FriendCategoryTab } from '@/library/journalFilters';
import { DIARY_THEME } from '@/theme/diaryTheme';

interface CategoryTabsProps {
  tabs: FriendCategoryTab[];
  activeTabId: string;
  onSelectTab: (tabId: string) => void;
}

export function CategoryTabs({
  tabs,
  activeTabId,
  onSelectTab,
}: CategoryTabsProps) {
  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <Pressable
              key={tab.id}
              onPress={() => onSelectTab(tab.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`Filter by ${tab.label}`}
              style={({ pressed }) => [
                styles.tabPill,
                isActive ? styles.tabPillActive : styles.tabPillInactive,
                pressed && styles.tabPressed,
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.tabText,
                  isActive ? styles.tabTextActive : styles.tabTextInactive,
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 4,
  },
  scrollContent: {
    paddingHorizontal: 18,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabPill: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  tabPillActive: {
    backgroundColor: '#FADCE7',
    borderColor: '#F3BFD3',
  },
  tabPillInactive: {
    backgroundColor: '#EFEFEF',
    borderColor: '#E8E6E3',
  },
  tabPressed: {
    opacity: 0.8,
  },
  tabText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  tabTextActive: {
    color: DIARY_THEME.inkPrimary,
    fontWeight: '700',
  },
  tabTextInactive: {
    color: '#78716C',
  },
});
