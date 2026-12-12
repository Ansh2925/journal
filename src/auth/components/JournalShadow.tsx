import React from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  SharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { AUTH_PALETTE } from './BlankIntro';

interface JournalShadowProps {
  width: number;
  height: number;
  enterProgress: SharedValue<number>;
  openProgress: SharedValue<number>;
}

/**
 * Ambient contact & desk drop shadow beneath the 3D journal that expands smoothly
 * as the diary slides in and opens.
 */
export function JournalShadow({
  width,
  height,
  enterProgress,
  openProgress,
}: JournalShadowProps) {
  const shadowStyle = useAnimatedStyle(() => {
    const enter = enterProgress.get();
    const open = openProgress.get();

    const opacity =
      interpolate(enter, [0, 0.6, 1], [0, 0.14, 0.2], Extrapolation.CLAMP) *
      interpolate(open, [0, 0.5, 1], [1, 1.15, 0.92], Extrapolation.CLAMP);

    const scaleX =
      interpolate(enter, [0, 1], [0.82, 1], Extrapolation.CLAMP) + open * 0.14;
    const translateX = -open * width * 0.08;

    return {
      opacity,
      transform: [{ translateX }, { scaleX }],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.shadowPill,
        {
          width: width * 0.96,
          height: height * 0.96,
          top: 16,
        },
        shadowStyle,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  shadowPill: {
    position: 'absolute',
    alignSelf: 'center',
    borderRadius: 24,
    backgroundColor: AUTH_PALETTE.darkBrown,
    shadowColor: AUTH_PALETTE.darkBrown,
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 10,
  },
});
