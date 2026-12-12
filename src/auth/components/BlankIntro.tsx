import React from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  SharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';

export const AUTH_PALETTE = {
  cream: '#FFF9F2',
  pastelPink: '#F5B6CE',
  lightPink: '#FCE4EC',
  softBeige: '#E8D9C5',
  darkBrown: '#44352F',
  mutedBrown: '#7B675E',
  white: '#FFFFFF',
  paperWhite: '#FFFDF9',
} as const;

interface BlankIntroProps {
  introOpacity: SharedValue<number>;
}

/**
 * Warm cream intro backdrop that starts completely uncluttered for Stage 1
 * before softly blending behind the 3D journal entrance.
 */
export function BlankIntro({ introOpacity }: BlankIntroProps) {
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: introOpacity.get(),
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.backdrop, animatedStyle]}
    />
  );
}

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: AUTH_PALETTE.cream,
  },
});
