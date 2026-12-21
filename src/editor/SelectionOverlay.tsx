import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { OBJECT_SIZE_LIMITS } from '@/document/constants';
import { PageObjectType } from '@/document/types';
import { TextInteractionState } from '@/store/useEditorStore';
import { DIARY_THEME } from '@/theme/diaryTheme';

interface SelectionOverlayProps {
  visible: boolean;
  locked: boolean;
  isEditingText?: boolean;
  textInteractionState?: TextInteractionState;
  scale: number;
  pageWidth?: number;
  pageHeight?: number;
  objectType: PageObjectType | null;
  liveX: SharedValue<number>;
  liveY: SharedValue<number>;
  liveW: SharedValue<number>;
  liveH: SharedValue<number>;
  liveRotation: SharedValue<number>;
  isInteracting: SharedValue<boolean>;
  onLiveTextResize?: (
    x: number,
    y: number,
    w: number,
    h: number,
    rotation: number
  ) => void;
  onCommitTransform: (
    x: number,
    y: number,
    w: number,
    h: number,
    rotation: number
  ) => void;
  onExitEditingText?: () => void;
  onDelete: () => void;
  onToggleLock: () => void;
}

const HANDLE_HIT_SIZE = 38;
const BUTTON_SIZE = 30;
const TEXT_BLUE = '#1E88E5';

type TextHandleKind = 'tl' | 'bl' | 'br' | 'ml' | 'mr' | 'tm' | 'bm';

export function SelectionOverlay({
  visible,
  locked,
  isEditingText = false,
  textInteractionState,
  scale,
  pageWidth = 1080,
  pageHeight = 1520,
  objectType,
  liveX,
  liveY,
  liveW,
  liveH,
  liveRotation,
  isInteracting,
  onLiveTextResize,
  onCommitTransform,
  onExitEditingText,
  onDelete,
  onToggleLock,
}: SelectionOverlayProps) {
  const effectiveEditingText =
    textInteractionState === 'editing' || isEditingText;
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const startW = useSharedValue(200);
  const startH = useSharedValue(200);
  const startRot = useSharedValue(0);
  const startHandleVecX = useSharedValue(100);
  const startHandleVecY = useSharedValue(100);
  const startDist = useSharedValue(140);
  const startAngle = useSharedValue(0);
  const minScale = useSharedValue(0.2);
  const maxScale = useSharedValue(4);

  const isText = objectType === 'text';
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

  // Combined resize + rotate handle at bottom-right corner for non-text elements
  const resizeRotateGesture = Gesture.Pan()
    .enabled(!locked && !isText)
    .hitSlop(10)
    .maxPointers(1)
    .onStart(() => {
      isInteracting.set(true);
      const sw = liveW.get();
      const sh = liveH.get();
      const sRot = liveRotation.get();

      startW.set(sw);
      startH.set(sh);
      startRot.set(sRot);

      const halfW = (sw * scale) / 2;
      const halfH = (sh * scale) / 2;
      const cos = Math.cos(sRot);
      const sin = Math.sin(sRot);
      const vx = halfW * cos - halfH * sin;
      const vy = halfW * sin + halfH * cos;

      startHandleVecX.set(vx);
      startHandleVecY.set(vy);
      startDist.set(Math.max(12, Math.hypot(vx, vy)));
      startAngle.set(Math.atan2(vy, vx));

      minScale.set(
        Math.max(
          limits.minWidth / Math.max(1, sw),
          limits.minHeight / Math.max(1, sh)
        )
      );
      maxScale.set(
        Math.min(
          limits.maxWidth / Math.max(1, sw),
          limits.maxHeight / Math.max(1, sh)
        )
      );
    })
    .onUpdate((e) => {
      const curX = startHandleVecX.get() + e.translationX;
      const curY = startHandleVecY.get() + e.translationY;

      const curDist = Math.max(12, Math.hypot(curX, curY));
      const rawRatio = curDist / Math.max(1, startDist.get());
      const clampedRatio = Math.max(
        minScale.get(),
        Math.min(maxScale.get(), rawRatio)
      );

      liveW.set(startW.get() * clampedRatio);
      liveH.set(startH.get() * clampedRatio);

      const curAngle = Math.atan2(curY, curX);
      let nextRot = startRot.get() + (curAngle - startAngle.get());
      while (nextRot > Math.PI) nextRot -= Math.PI * 2;
      while (nextRot < -Math.PI) nextRot += Math.PI * 2;

      const snapAngles = [0, Math.PI / 2, -Math.PI / 2, Math.PI, -Math.PI];
      const snapThreshold = 0.044;
      for (const target of snapAngles) {
        if (Math.abs(nextRot - target) < snapThreshold) {
          nextRot = target;
          break;
        }
      }
      liveRotation.set(nextRot);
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

  // Independent fixed-boundary corner/side resize gesture for text elements
  function makeTextHandleGesture(handle: TextHandleKind) {
    const dirX =
      handle === 'tl' || handle === 'bl' || handle === 'ml'
        ? -1
        : handle === 'br' || handle === 'mr'
          ? 1
          : 0;
    const dirY =
      handle === 'tl' || handle === 'tm'
        ? -1
        : handle === 'bl' || handle === 'br' || handle === 'bm'
          ? 1
          : 0;

    return Gesture.Pan()
      .enabled(!locked && isText && !effectiveEditingText)
      .hitSlop(10)
      .maxPointers(1)
      .onStart(() => {
        isInteracting.set(true);
        startX.set(liveX.get());
        startY.set(liveY.get());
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

        const nextW =
          dirX !== 0
            ? Math.max(
              limits.minWidth,
              Math.min(limits.maxWidth, sw + dirX * localDx)
            )
            : sw;
        const nextH =
          dirY !== 0
            ? Math.max(
              limits.minHeight,
              Math.min(limits.maxHeight, sh + dirY * localDy)
            )
            : sh;

        const appliedDW = nextW - sw;
        const appliedDH = nextH - sh;
        const localShiftX = (dirX * appliedDW) / 2;
        const localShiftY = (dirY * appliedDH) / 2;
        const wCos = Math.cos(rot);
        const wSin = Math.sin(rot);
        const nextX = startX.get() + (localShiftX * wCos - localShiftY * wSin);
        const nextY = startY.get() + (localShiftX * wSin + localShiftY * wCos);

        liveX.set(nextX);
        liveY.set(nextY);
        liveW.set(nextW);
        liveH.set(nextH);

        if (onLiveTextResize) {
          runOnJS(onLiveTextResize)(nextX, nextY, nextW, nextH, rot);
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

  // Drag handle gesture active while editing so users can move the text box without fighting TextInput cursor/selection
  const editingMoveGesture = Gesture.Pan()
    .enabled(!locked && isText && effectiveEditingText)
    .maxPointers(1)
    .minDistance(2)
    .onStart(() => {
      isInteracting.set(true);
      startX.set(liveX.get());
      startY.set(liveY.get());
    })
    .onUpdate((e) => {
      const margin = 24;
      const nextX = Math.max(
        margin,
        Math.min(pageWidth - margin, startX.get() + e.translationX / scale)
      );
      const nextY = Math.max(
        margin,
        Math.min(pageHeight - margin, startY.get() + e.translationY / scale)
      );
      liveX.set(nextX);
      liveY.set(nextY);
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

  // Dedicated top-right rotate handle for text boxes (matches reference image)
  const textRotateGesture = Gesture.Pan()
    .enabled(!locked && isText && !effectiveEditingText)
    .hitSlop(10)
    .maxPointers(1)
    .onStart(() => {
      isInteracting.set(true);
      const sw = liveW.get();
      const sh = liveH.get();
      const sRot = liveRotation.get();
      startRot.set(sRot);

      const halfW = (sw * scale) / 2;
      const halfH = -(sh * scale) / 2;
      const cos = Math.cos(sRot);
      const sin = Math.sin(sRot);
      const vx = halfW * cos - halfH * sin;
      const vy = halfW * sin + halfH * cos;

      startHandleVecX.set(vx);
      startHandleVecY.set(vy);
      startAngle.set(Math.atan2(vy, vx));
    })
    .onUpdate((e) => {
      const curX = startHandleVecX.get() + e.translationX;
      const curY = startHandleVecY.get() + e.translationY;
      const curAngle = Math.atan2(curY, curX);
      let nextRot = startRot.get() + (curAngle - startAngle.get());
      while (nextRot > Math.PI) nextRot -= Math.PI * 2;
      while (nextRot < -Math.PI) nextRot += Math.PI * 2;

      const snapAngles = [0, Math.PI / 2, -Math.PI / 2, Math.PI, -Math.PI];
      const snapThreshold = 0.044;
      for (const target of snapAngles) {
        if (Math.abs(nextRot - target) < snapThreshold) {
          nextRot = target;
          break;
        }
      }
      liveRotation.set(nextRot);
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

  // Fixed-boundary text selection overlay
  if (isText) {
    return (
      <View
        pointerEvents="box-none"
        style={[
          StyleSheet.absoluteFill,
          effectiveEditingText && styles.editingOverlayContainer,
        ]}
      >
        <Animated.View
          pointerEvents="box-none"
          style={[styles.selectionBox, boxAnimatedStyle]}
        >
          <View
            pointerEvents="none"
            style={[
              styles.textBoundaryFrame,
              locked && styles.lockedBoundaryFrame,
              effectiveEditingText && styles.editingBoundaryFrame,
            ]}
          />

          {locked ? (
            <>
              <Pressable
                hitSlop={8}
                onPress={onDelete}
                style={[styles.cornerBtnWrap, styles.topLeftPos]}
                accessibilityLabel="Delete text"
              >
                <View style={styles.deleteCircle}>
                  <Ionicons name="close" size={17} color="#FFFFFF" />
                </View>
              </Pressable>

              <Pressable
                hitSlop={8}
                onPress={onToggleLock}
                style={[styles.cornerBtnWrap, styles.topRightPos]}
                accessibilityLabel="Unlock text"
              >
                <View style={[styles.actionCircle, styles.lockedActionCircle]}>
                  <Ionicons name="lock-closed" size={15} color="#7A5414" />
                </View>
              </Pressable>
            </>
          ) : effectiveEditingText ? (
            <>
              {/* Top-center move handle so the text box stays moveable while editing */}
              <GestureDetector gesture={editingMoveGesture}>
                <Animated.View
                  style={[styles.moveHandleTouch, styles.moveHandleTopPos]}
                  accessibilityRole="adjustable"
                  accessibilityLabel="Move text box"
                >
                  <View style={styles.moveHandlePill}>
                    <Ionicons name="move" size={12} color="#FFFFFF" />
                  </View>
                </Animated.View>
              </GestureDetector>
            </>
          ) : (
            <>
              {/* Top-left & top-right corner action buttons (Delete & Lock, matching other elements) */}
              <Pressable
                hitSlop={6}
                onPress={onDelete}
                style={[styles.textActionWrap, styles.textDeleteCornerPos]}
                accessibilityLabel="Delete text"
              >
                <View style={styles.deleteCircle}>
                  <Ionicons name="close" size={17} color="#FFFFFF" />
                </View>
              </Pressable>

              <Pressable
                hitSlop={6}
                onPress={onToggleLock}
                style={[styles.textActionWrap, styles.textLockCornerPos]}
                accessibilityLabel="Lock text"
              >
                <View style={styles.actionCircle}>
                  <Ionicons
                    name="lock-open-outline"
                    size={15}
                    color={DIARY_THEME.inkPrimary}
                  />
                </View>
              </Pressable>

              {/* Top-left, bottom-left, bottom-right corner resize handles */}
              {/* <GestureDetector gesture={makeTextHandleGesture('tl')}>
                <Animated.View style={[styles.cornerBtnWrap, styles.topLeftPos]}>
                  <View style={styles.textCornerDot} />
                </Animated.View>
              </GestureDetector> */}

              <GestureDetector gesture={makeTextHandleGesture('bl')}>
                <Animated.View style={[styles.cornerBtnWrap, styles.bottomLeftPos]}>
                  <View style={styles.textCornerDot} />
                </Animated.View>
              </GestureDetector>

              <GestureDetector gesture={makeTextHandleGesture('br')}>
                <Animated.View style={[styles.cornerBtnWrap, styles.bottomRightPos]}>
                  <View style={styles.textCornerDot} />
                </Animated.View>
              </GestureDetector>

              {/* Top-right circular blue rotate handle */}
              {/* <GestureDetector gesture={textRotateGesture}>
                <Animated.View
                  style={[styles.cornerBtnWrap, styles.topRightPos]}
                  accessibilityLabel="Rotate text box"
                >
                  <View style={styles.textRotateCircle}>
                    <Ionicons name="refresh" size={15} color="#FFFFFF" />
                  </View>
                </Animated.View>
              </GestureDetector> */}

              {/* Left & right side width pill handles */}
              <GestureDetector gesture={makeTextHandleGesture('ml')}>
                <Animated.View style={[styles.sideVertTouch, styles.midLeftPos]}>
                  <View style={styles.textSideVertPill} />
                </Animated.View>
              </GestureDetector>

              <GestureDetector gesture={makeTextHandleGesture('mr')}>
                <Animated.View style={[styles.sideVertTouch, styles.midRightPos]}>
                  <View style={styles.textSideVertPill} />
                </Animated.View>
              </GestureDetector>

              {/* Top & bottom side height pill handles */}
              <GestureDetector gesture={makeTextHandleGesture('tm')}>
                <Animated.View style={[styles.sideHorizTouch, styles.topMidPos]}>
                  <View style={styles.textSideHorizPill} />
                </Animated.View>
              </GestureDetector>

              <GestureDetector gesture={makeTextHandleGesture('bm')}>
                <Animated.View style={[styles.sideHorizTouch, styles.bottomMidPos]}>
                  <View style={styles.textSideHorizPill} />
                </Animated.View>
              </GestureDetector>
            </>
          )}
        </Animated.View>
      </View>
    );
  }

  // Standard floating circular controls for photos, stickers, notes, drawings, decor
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Animated.View
        pointerEvents="box-none"
        style={[styles.selectionBox, boxAnimatedStyle]}
      >
        <View
          pointerEvents="none"
          style={[styles.boundaryFrame, locked && styles.lockedBoundaryFrame]}
        />

        {/* Top-left: Circular delete button */}
        <Pressable
          hitSlop={8}
          onPress={onDelete}
          style={[styles.cornerBtnWrap, styles.topLeftPos]}
          accessibilityLabel="Delete element"
        >
          <View style={styles.deleteCircle}>
            <Ionicons name="close" size={17} color="#FFFFFF" />
          </View>
        </Pressable>

        {/* Top-right: Circular lock/unlock button */}
        <Pressable
          hitSlop={8}
          onPress={onToggleLock}
          style={[styles.cornerBtnWrap, styles.topRightPos]}
          accessibilityLabel={locked ? 'Unlock element' : 'Lock element'}
        >
          <View
            style={[
              styles.actionCircle,
              locked && styles.lockedActionCircle,
            ]}
          >
            <Ionicons
              name={locked ? 'lock-closed' : 'lock-open-outline'}
              size={15}
              color={locked ? '#7A5414' : DIARY_THEME.inkPrimary}
            />
          </View>
        </Pressable>

        {/* Bottom-right: Resize & rotate handle (hidden when locked) */}
        {!locked ? (
          <GestureDetector gesture={resizeRotateGesture}>
            <Animated.View
              style={[styles.cornerBtnWrap, styles.bottomRightPos]}
              accessibilityLabel="Resize and rotate element"
            >
              <View style={styles.actionCircle}>
                <Ionicons
                  name="expand-outline"
                  size={15}
                  color={DIARY_THEME.inkPrimary}
                />
              </View>
            </Animated.View>
          </GestureDetector>
        ) : null}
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
  editingOverlayContainer: {
    zIndex: 50,
    elevation: 8,
  },
  exitEditCircle: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: TEXT_BLUE,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#3A281A',
    shadowOpacity: 0.24,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 5,
  },
  moveHandleTouch: {
    position: 'absolute',
    width: 48,
    height: 30,
    left: '50%',
    marginLeft: -24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  moveHandleTopPos: {
    top: -19,
  },
  moveHandlePill: {
    width: 34,
    height: 20,
    borderRadius: 10,
    backgroundColor: TEXT_BLUE,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#3A281A',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 5,
  },
  boundaryFrame: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1.5,
    borderColor: 'rgba(194, 109, 83, 0.78)',
    borderRadius: 6,
  },
  textBoundaryFrame: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1.6,
    borderColor: TEXT_BLUE,
    borderRadius: 4,
  },
  editingBoundaryFrame: {
    borderColor: 'rgba(30, 136, 229, 0.55)',
    borderStyle: 'dashed',
  },
  lockedBoundaryFrame: {
    borderColor: DIARY_THEME.accentGold,
    borderStyle: 'dashed',
  },
  cornerBtnWrap: {
    position: 'absolute',
    width: HANDLE_HIT_SIZE,
    height: HANDLE_HIT_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topLeftPos: {
    top: -HANDLE_HIT_SIZE / 2,
    left: -HANDLE_HIT_SIZE / 2,
  },
  topRightPos: {
    top: -HANDLE_HIT_SIZE / 2,
    right: -HANDLE_HIT_SIZE / 2,
  },
  bottomLeftPos: {
    bottom: -HANDLE_HIT_SIZE / 2,
    left: -HANDLE_HIT_SIZE / 2,
  },
  bottomRightPos: {
    bottom: -HANDLE_HIT_SIZE / 2,
    right: -HANDLE_HIT_SIZE / 2,
  },
  textActionWrap: {
    position: 'absolute',
    width: 34,
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textDeleteCornerPos: {
    top: -20,
    left: -20,
  },
  textLockCornerPos: {
    top: -20,
    right: -20,
  },
  sideVertTouch: {
    position: 'absolute',
    width: 34,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    top: '50%',
    marginTop: -22,
  },
  midLeftPos: {
    left: -17,
  },
  midRightPos: {
    right: -17,
  },
  sideHorizTouch: {
    position: 'absolute',
    width: 44,
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
    left: '50%',
    marginLeft: -22,
  },
  topMidPos: {
    top: -17,
  },
  bottomMidPos: {
    bottom: -17,
  },
  textCornerDot: {
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: TEXT_BLUE,
  },
  textSideVertPill: {
    width: 5,
    height: 20,
    borderRadius: 2.5,
    backgroundColor: TEXT_BLUE,
  },
  textSideHorizPill: {
    width: 20,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: TEXT_BLUE,
  },

  deleteCircle: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: '#E5484D',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#3A281A',
    shadowOpacity: 0.24,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  actionCircle: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(58, 40, 26, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#3A281A',
    shadowOpacity: 0.2,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  lockedActionCircle: {
    backgroundColor: '#F7E7B8',
    borderColor: DIARY_THEME.accentGold,
  },
});
