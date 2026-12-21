import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardEvent, Platform, useWindowDimensions } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';

export interface MeasurableContainer {
  measureInWindow: (
    callback: (x: number, y: number, width: number, height: number) => void
  ) => void;
}

export interface KeyboardInsetState {
  /** Whether the native soft keyboard is currently visible. */
  isKeyboardOpen: boolean;
  /** Raw keyboard height reported by the OS (dp). */
  keyboardHeight: number;
  /** Screen-space Y coordinate of the top edge of the keyboard (dp). */
  keyboardTopY: number;
  /** Exact vertical overlap between the root container bottom and the keyboard top (dp). */
  keyboardOverlap: number;
  /** Animated shared value synced to `keyboardOverlap` for smooth UI-thread positioning. */
  keyboardOffsetSV: ReturnType<typeof useSharedValue<number>>;
  /** Attach to the screen's root container so `measureInWindow` reconciles `adjustResize` vs edge-to-edge. */
  reconcileLayout: () => void;
}

/**
 * Tracks the native keyboard and calculates the exact overlap with a root container.
 *
 * Works consistently across:
 * - Android classic `adjustResize` (overlap resolves to 0 -> no double offset)
 * - Android 15+ edge-to-edge where the window may not resize (overlap = exact IME height)
 * - Android gesture navigation & 3-button navigation bars
 * - iOS `keyboardWillShow` / `keyboardWillHide` with matched animation duration
 */
export function useKeyboardInset(
  rootRef: React.RefObject<MeasurableContainer | null>,
  options?: {
    onKeyboardHide?: () => void;
  }
): KeyboardInsetState {
  const { height: windowHeight } = useWindowDimensions();
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [keyboardTopY, setKeyboardTopY] = useState(windowHeight);
  const [keyboardOverlap, setKeyboardOverlap] = useState(0);
  const keyboardOffsetSV = useSharedValue(0);

  const onKeyboardHideRef = useRef(options?.onKeyboardHide);
  const activeKeyboardRef = useRef<{
    open: boolean;
    height: number;
    topY: number;
    duration: number;
  }>({
    open: false,
    height: 0,
    topY: windowHeight,
    duration: 220,
  });

  useEffect(() => {
    onKeyboardHideRef.current = options?.onKeyboardHide;
  }, [options?.onKeyboardHide]);

  const measureAndApplyOverlap = useCallback(
    (animate: boolean) => {
      const info = activeKeyboardRef.current;
      if (!info.open || info.height <= 0) {
        setKeyboardOverlap(0);
        keyboardOffsetSV.set(
          animate ? withTiming(0, { duration: info.duration || 180 }) : 0
        );
        return;
      }

      const node = rootRef.current;
      if (!node || typeof node.measureInWindow !== 'function') {
        const fallback = Math.max(0, info.height);
        setKeyboardOverlap(fallback);
        keyboardOffsetSV.set(
          animate ? withTiming(fallback, { duration: info.duration || 220 }) : fallback
        );
        return;
      }

      node.measureInWindow(
        (_x: number, y: number, _w: number, h: number) => {
          if (!activeKeyboardRef.current.open) return;
          const rootBottomY = y + h;
          const rawOverlap = rootBottomY - activeKeyboardRef.current.topY;
          const clampedOverlap = Math.max(
            0,
            Math.min(activeKeyboardRef.current.height, rawOverlap)
          );
          setKeyboardOverlap(clampedOverlap);
          keyboardOffsetSV.set(
            animate
              ? withTiming(clampedOverlap, {
                  duration: activeKeyboardRef.current.duration || 220,
                })
              : clampedOverlap
          );
        }
      );
    },
    [keyboardOffsetSV, rootRef]
  );

  useEffect(() => {
    const handleShow = (e: KeyboardEvent) => {
      const reportedHeight = Math.max(0, e.endCoordinates.height);
      const reportedTopY =
        typeof e.endCoordinates.screenY === 'number' &&
        e.endCoordinates.screenY > 0
          ? e.endCoordinates.screenY
          : Math.max(0, windowHeight - reportedHeight);
      const duration =
        typeof e.duration === 'number' && e.duration > 0
          ? e.duration
          : Platform.OS === 'ios'
            ? 250
            : 180;

      activeKeyboardRef.current = {
        open: reportedHeight > 0,
        height: reportedHeight,
        topY: reportedTopY,
        duration,
      };
      setKeyboardHeight(reportedHeight);
      setKeyboardTopY(reportedTopY);
      measureAndApplyOverlap(Platform.OS === 'ios');

      // On Android, `adjustResize` layout pass can complete a frame after `keyboardDidShow`.
      if (Platform.OS === 'android') {
        requestAnimationFrame(() => measureAndApplyOverlap(false));
      }
    };

    const handleHide = (e: KeyboardEvent) => {
      const duration =
        typeof e?.duration === 'number' && e.duration > 0
          ? e.duration
          : Platform.OS === 'ios'
            ? 250
            : 160;

      activeKeyboardRef.current = {
        open: false,
        height: 0,
        topY: windowHeight,
        duration,
      };
      setKeyboardHeight(0);
      setKeyboardTopY(windowHeight);
      setKeyboardOverlap(0);
      keyboardOffsetSV.set(
        Platform.OS === 'ios' ? withTiming(0, { duration }) : 0
      );
      onKeyboardHideRef.current?.();
    };

    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const changeFrameEvent =
      Platform.OS === 'ios' ? 'keyboardWillChangeFrame' : undefined;

    const showSub = Keyboard.addListener(showEvent, handleShow);
    const hideSub = Keyboard.addListener(hideEvent, handleHide);
    const frameSub = changeFrameEvent
      ? Keyboard.addListener(changeFrameEvent, (e) => {
          if (e.endCoordinates.height > 0) {
            handleShow(e);
          }
        })
      : null;

    return () => {
      showSub.remove();
      hideSub.remove();
      frameSub?.remove();
    };
  }, [keyboardOffsetSV, measureAndApplyOverlap, windowHeight]);

  const reconcileLayout = useCallback(() => {
    if (activeKeyboardRef.current.open) {
      measureAndApplyOverlap(false);
    } else {
      setKeyboardTopY(windowHeight);
    }
  }, [measureAndApplyOverlap, windowHeight]);

  return {
    isKeyboardOpen: keyboardHeight > 0,
    keyboardHeight,
    keyboardTopY,
    keyboardOverlap,
    keyboardOffsetSV,
    reconcileLayout,
  };
}
