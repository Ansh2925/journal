import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { OBJECT_SIZE_LIMITS } from '@/document/constants';
import { PageObjectType } from '@/document/types';
import { DIARY_THEME } from '@/theme/diaryTheme';

interface SelectionOverlayProps {
  visible: boolean;
  locked: boolean;
  scale: number;
  objectType: PageObjectType | null;
  liveX: SharedValue<number>;
  liveY: SharedValue<number>;
  liveW: SharedValue<number>;
  liveH: SharedValue<number>;
  liveRotation: SharedValue<number>;
  isInteracting: SharedValue<boolean>;
  onCommitTransform: (
    x: number,
    y: number,
    w: number,
    h: number,
    rotation: number
  ) => void;
}

type CornerId = 'tl' | 'tr' | 'bl' | 'br';

const HANDLE_HIT_SIZE = 38;

export function SelectionOverlay({
  visible,
  locked,
  scale,
  objectType,
  liveX,
  liveY,
  liveW,
  liveH,
  liveRotation,
  isInteracting,
  onCommitTransform,
}: SelectionOverlayProps) {
  const startW = useSharedValue(200);
  const startH = useSharedValue(200);
  const startRot = useSharedValue(0);

  const limits = OBJECT_SIZE_LIMITS[objectType ?? 'sticker'];

  const boxAnimatedStyle = useAnimatedStyle(() => {
    const w = liveW.get() * scale;
    const h = liveH.get() * scale;
    return {
      width: w,
      height: h,
      transform: [
        { translateX: liveX.get() * scale - w / 2 },
        { translateY: liveY.get() * scale - h / 2 },
        { rotate: `${liveRotation.get()}rad` },
      ],
    };
  });

  function makeCornerResizeGesture(corner: CornerId) {
    const signX = corner === 'tl' || corner === 'bl' ? -1 : 1;
    const signY = corner === 'tl' || corner === 'tr' ? -1 : 1;
    const lockAspect = objectType === 'photo' || objectType === 'sticker';

    return Gesture.Pan()
      .hitSlop(8)
      .maxPointers(1)
      .onStart(() => {
        isInteracting.set(true);
        startW.set(liveW.get());
        startH.set(liveH.get());
        startRot.set(liveRotation.get());
      })
      .onUpdate((e) => {
        const rot = startRot.get();
        const sw = startW.get();
        const sh = startH.get();
        const cos = Math.cos(-rot);
        const sin = Math.sin(-rot);
        const dxLogical = e.translationX / scale;
        const dyLogical = e.translationY / scale;
        const localDx = dxLogical * cos - dyLogical * sin;
        const localDy = dxLogical * sin + dyLogical * cos;

        if (lockAspect) {
          const aspect = sw / Math.max(1, sh);
          const deltaW = signX * localDx * 2;
          const deltaH = signY * localDy * 2;
          const rawW =
            sw + (Math.abs(deltaW) >= Math.abs(deltaH) ? deltaW : deltaH * aspect);
          const minWForAspect = Math.max(
            limits.minWidth,
            limits.minHeight * aspect
          );
          const maxWForAspect = Math.min(
            limits.maxWidth,
            limits.maxHeight * aspect
          );
          const nextW = Math.max(
            minWForAspect,
            Math.min(maxWForAspect, rawW)
          );
          const nextH = nextW / aspect;
          liveW.set(nextW);
          liveH.set(nextH);
        } else {
          liveW.set(
            Math.max(
              limits.minWidth,
              Math.min(limits.maxWidth, sw + signX * localDx * 2)
            )
          );
          liveH.set(
            Math.max(
              limits.minHeight,
              Math.min(limits.maxHeight, sh + signY * localDy * 2)
            )
          );
        }
      })
      .onEnd(() => {
        runOnJS(onCommitTransform)(
          liveX.get(),
          liveY.get(),
          liveW.get(),
          liveH.get(),
          liveRotation.get()
        );
      })
      .onFinalize(() => {
        isInteracting.set(false);
      });
  }

  const rotateGesture = Gesture.Pan()
    .hitSlop(10)
    .maxPointers(1)
    .onStart(() => {
      isInteracting.set(true);
      startRot.set(liveRotation.get());
    })
    .onUpdate((e) => {
      const centerX = liveX.get() * scale;
      const centerY = liveY.get() * scale;
      const sRot = startRot.get();
      const radius = (liveH.get() * scale) / 2 + 34;
      const startHandleX = centerX + Math.sin(sRot) * radius;
      const startHandleY = centerY - Math.cos(sRot) * radius;

      const curX = startHandleX + e.translationX;
      const curY = startHandleY + e.translationY;

      let angle = Math.atan2(curY - centerY, curX - centerX) + Math.PI / 2;
      while (angle > Math.PI) angle -= Math.PI * 2;
      while (angle < -Math.PI) angle += Math.PI * 2;

      const snapAngles = [0, Math.PI / 2, -Math.PI / 2, Math.PI, -Math.PI];
      const snapThreshold = 0.055;
      for (const target of snapAngles) {
        if (Math.abs(angle - target) < snapThreshold) {
          angle = target;
          break;
        }
      }
      liveRotation.set(angle);
    })
    .onEnd(() => {
      runOnJS(onCommitTransform)(
        liveX.get(),
        liveY.get(),
        liveW.get(),
        liveH.get(),
        liveRotation.get()
      );
    })
    .onFinalize(() => {
      isInteracting.set(false);
    });

  if (!visible) return null;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Animated.View
        pointerEvents="box-none"
        style={[styles.selectionBox, boxAnimatedStyle]}
      >
        {/* Dashed selection frame */}
        <View
          pointerEvents="none"
          style={[styles.dashedBorder, locked && styles.lockedBorder]}
        />

        {locked ? (
          <View pointerEvents="none" style={styles.lockBadge}>
            <Ionicons name="lock-closed" size={12} color="#FFFDF8" />
          </View>
        ) : (
          <>
            {/* Rotation stem & handle */}
            <View pointerEvents="none" style={styles.rotateStem} />
            <GestureDetector gesture={rotateGesture}>
              <Animated.View style={styles.rotateHandleTouch}>
                <View style={styles.rotateHandleKnob}>
                  <Ionicons name="refresh" size={14} color="#FFFDF8" />
                </View>
              </Animated.View>
            </GestureDetector>

            {/* Corner resize handles */}
            <GestureDetector gesture={makeCornerResizeGesture('tl')}>
              <Animated.View style={[styles.cornerTouch, styles.cornerTL]}>
                <View style={styles.cornerDot} />
              </Animated.View>
            </GestureDetector>

            <GestureDetector gesture={makeCornerResizeGesture('tr')}>
              <Animated.View style={[styles.cornerTouch, styles.cornerTR]}>
                <View style={styles.cornerDot} />
              </Animated.View>
            </GestureDetector>

            <GestureDetector gesture={makeCornerResizeGesture('bl')}>
              <Animated.View style={[styles.cornerTouch, styles.cornerBL]}>
                <View style={styles.cornerDot} />
              </Animated.View>
            </GestureDetector>

            <GestureDetector gesture={makeCornerResizeGesture('br')}>
              <Animated.View style={[styles.cornerTouch, styles.cornerBR]}>
                <View style={styles.cornerDot} />
              </Animated.View>
            </GestureDetector>
          </>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  selectionBox: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  dashedBorder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1.75,
    borderColor: DIARY_THEME.accentTerracotta,
    borderStyle: 'dashed',
    borderRadius: 6,
  },
  lockedBorder: {
    borderColor: DIARY_THEME.accentGold,
  },
  lockBadge: {
    position: 'absolute',
    top: -11,
    right: -11,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: DIARY_THEME.accentGold,
    borderWidth: 2,
    borderColor: '#FFFDF8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rotateStem: {
    position: 'absolute',
    top: -28,
    left: '50%',
    marginLeft: -1,
    width: 2,
    height: 28,
    backgroundColor: DIARY_THEME.accentTerracotta,
  },
  rotateHandleTouch: {
    position: 'absolute',
    top: -52,
    left: '50%',
    marginLeft: -HANDLE_HIT_SIZE / 2,
    width: HANDLE_HIT_SIZE,
    height: HANDLE_HIT_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rotateHandleKnob: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: DIARY_THEME.accentTerracotta,
    borderWidth: 2,
    borderColor: '#FFFDF8',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#3A281A',
    shadowOpacity: 0.22,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  cornerTouch: {
    position: 'absolute',
    width: HANDLE_HIT_SIZE,
    height: HANDLE_HIT_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cornerTL: {
    top: -HANDLE_HIT_SIZE / 2,
    left: -HANDLE_HIT_SIZE / 2,
  },
  cornerTR: {
    top: -HANDLE_HIT_SIZE / 2,
    right: -HANDLE_HIT_SIZE / 2,
  },
  cornerBL: {
    bottom: -HANDLE_HIT_SIZE / 2,
    left: -HANDLE_HIT_SIZE / 2,
  },
  cornerBR: {
    bottom: -HANDLE_HIT_SIZE / 2,
    right: -HANDLE_HIT_SIZE / 2,
  },
  cornerDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFFDF8',
    borderWidth: 2.5,
    borderColor: DIARY_THEME.accentTerracotta,
    shadowColor: '#3A281A',
    shadowOpacity: 0.2,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },
});
