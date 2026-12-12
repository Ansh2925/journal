import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AUTH_PALETTE } from './BlankIntro';

interface JournalSpineProps {
  height: number;
}

/**
 * Physical left spine ridge linking the rotating front cover and page block.
 */
export function JournalSpine({ height }: JournalSpineProps) {
  return (
    <View pointerEvents="none" style={[styles.spine, { height }]}>
      <View style={styles.highlightRidge} />
      <View style={styles.topCrease} />
      <View style={styles.bottomCrease} />
      <View style={styles.innerShadowEdge} />
    </View>
  );
}

const styles = StyleSheet.create({
  spine: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 18,
    zIndex: 25,
    backgroundColor: '#E59CB8',
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    borderRightWidth: 1,
    borderRightColor: 'rgba(68, 53, 47, 0.14)',
    overflow: 'hidden',
  },
  highlightRidge: {
    position: 'absolute',
    left: 3,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.34)',
  },
  topCrease: {
    position: 'absolute',
    top: 28,
    left: 0,
    right: 0,
    height: 1.5,
    backgroundColor: 'rgba(68, 53, 47, 0.18)',
  },
  bottomCrease: {
    position: 'absolute',
    bottom: 28,
    left: 0,
    right: 0,
    height: 1.5,
    backgroundColor: 'rgba(68, 53, 47, 0.18)',
  },
  innerShadowEdge: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: AUTH_PALETTE.darkBrown,
    opacity: 0.12,
  },
});
