import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardEvent, Platform, useWindowDimensions } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
  /** Full keyboard height from the bottom edge of the root container, restoring Android `barInsets.bottom`. */
  totalKeyboardHeight: number;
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
 * On Android (RN 0.88 `ReactRootView.java`):
 * - `endCoordinates.height` is computed as `imeInsets.bottom - barInsets.bottom`,
 *   which excludes the system navigation bar inset under edge-to-edge (`targetSdk 36`).
 * - `endCoordinates.screenY` is `mVisibleViewArea.bottom` unless `adjustNothing` is set.
 * - Depending on OS version/edge-to-edge mode, `adjustResize` may shrink the root view
 *   completely, partially, or not at all.
 *
 * By capturing `baseRootBottomY` and `closedBottomInset` while the keyboard is hidden,
 * we compute:
 *   totalImeHeight = reportedHeight + closedBottomInset   (Android)
 *   alreadyResized = max(0, baseRootBottomY - currentRootBottomY)
 *   overlap        = clamp(totalImeHeight - alreadyResized, 0, totalImeHeight)
 *
 * This handles:
 * - Android 15/16 edge-to-edge (`alreadyResized = 0` -> full `imeInsets.bottom`, toolbar sits flush above Gboard)
 * - Android classic `adjustResize` (`alreadyResized = totalImeHeight` -> `0`, no double offset)
 * - Android partial resize (`alreadyResized = barInsets.bottom` -> `reportedHeight`)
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
  const insets = useSafeAreaInsets();

  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [totalKeyboardHeight, setTotalKeyboardHeight] = useState(0);
  const [keyboardTopY, setKeyboardTopY] = useState(windowHeight);
  const [keyboardOverlap, setKeyboardOverlap] = useState(0);
  const keyboardOffsetSV = useSharedValue(0);

  const onKeyboardHideRef = useRef(options?.onKeyboardHide);
  const insetsRef = useRef(insets);
  const baseRootBottomYRef = useRef<number>(windowHeight);
  const closedBottomInsetRef = useRef<number>(insets.bottom);
  const activeKeyboardRef = useRef<{
    open: boolean;
    reportedHeight: number;
    totalHeight: number;
    reportedScreenY: number;
    duration: number;
  }>({
    open: false,
    reportedHeight: 0,
    totalHeight: 0,
    reportedScreenY: windowHeight,
    duration: 220,
  });

  useEffect(() => {
    onKeyboardHideRef.current = options?.onKeyboardHide;
  }, [options?.onKeyboardHide]);

  // Keep latest insets in a ref and capture closed-state bottom system bar inset
  // (Android can zero `insets.bottom` while the IME is visible).
  useEffect(() => {
    insetsRef.current = insets;
    if (!activeKeyboardRef.current.open) {
      closedBottomInsetRef.current = Math.max(0, insets.bottom);
    }
  }, [insets]);

  const applyOverlap = useCallback(
    (nextOverlap: number, animate: boolean, duration: number) => {
      setKeyboardOverlap(nextOverlap);
      keyboardOffsetSV.set(
        animate ? withTiming(nextOverlap, { duration: duration || 220 }) : nextOverlap
      );
    },
    [keyboardOffsetSV]
  );

  const measureClosedBaseline = useCallback(() => {
    const node = rootRef.current;
    if (!node || typeof node.measureInWindow !== 'function') {
      baseRootBottomYRef.current = windowHeight;
      return;
    }
    node.measureInWindow((_x: number, y: number, _w: number, h: number) => {
      if (activeKeyboardRef.current.open || h <= 0) return;
      baseRootBottomYRef.current = y + h;
    });
  }, [rootRef, windowHeight]);

  useEffect(() => {
    if (!activeKeyboardRef.current.open) {
      measureClosedBaseline();
    }
  }, [measureClosedBaseline]);

  const measureAndApplyOverlap = useCallback(
    (animate: boolean) => {
      const info = activeKeyboardRef.current;
      if (!info.open || info.reportedHeight <= 0) {
        applyOverlap(0, animate, info.duration || 180);
        setKeyboardTopY(windowHeight);
        return;
      }

      const node = rootRef.current;
      if (!node || typeof node.measureInWindow !== 'function') {
        const fallback = Math.max(0, info.totalHeight);
        applyOverlap(fallback, animate, info.duration || 220);
        setKeyboardTopY(Math.max(0, baseRootBottomYRef.current - info.totalHeight));
        return;
      }

      node.measureInWindow(
        (_x: number, y: number, _w: number, h: number) => {
          if (!activeKeyboardRef.current.open) return;

          const currentRootBottomY = y + h;
          const baseBottom = Math.max(baseRootBottomYRef.current, currentRootBottomY);
          if (baseRootBottomYRef.current < currentRootBottomY) {
            baseRootBottomYRef.current = currentRootBottomY;
          }

          const totalHeight = info.totalHeight;
          const alreadyResized = Math.max(0, baseBottom - currentRootBottomY);
          const overlapFromResize = Math.max(
            0,
            Math.min(totalHeight, totalHeight - alreadyResized)
          );

          let finalOverlap = overlapFromResize;

          if (Platform.OS === 'android') {
            // Only consult `screenY` when the OS did NOT resize the root window.
            // Do NOT clamp `overlapFromScreenY` to `reportedHeight` (RN 0.88 subtracts
            // `barInsets.bottom` from `endCoordinates.height`, which is ~24-48dp too short
            // under edge-to-edge) — only bound it to the container height `h`.
            const overlapFromScreenY =
              info.reportedScreenY > 0
                ? Math.max(0, Math.min(h, currentRootBottomY - info.reportedScreenY))
                : 0;
            if (alreadyResized < totalHeight * 0.5) {
              finalOverlap = Math.max(overlapFromResize, overlapFromScreenY);
            }
          }

          const effectiveTopY = Math.max(0, currentRootBottomY - finalOverlap);
          setKeyboardTopY(effectiveTopY);
          applyOverlap(finalOverlap, animate, info.duration || 220);

          if (__DEV__) {
            console.log('[useKeyboardInset]', {
              platform: Platform.OS,
              reportedHeight: info.reportedHeight,
              reportedScreenY: info.reportedScreenY,
              closedBottomInset: closedBottomInsetRef.current,
              insetsTop: insetsRef.current.top,
              insetsBottom: insetsRef.current.bottom,
              measureY: y,
              measureH: h,
              baseBottom,
              currentRootBottomY,
              alreadyResized,
              totalHeight,
              overlapFromResize,
              finalOverlap,
            });
          }
        }
      );
    },
    [applyOverlap, rootRef, windowHeight]
  );

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    let rafId: number | null = null;

    const handleShow = (e: KeyboardEvent) => {
      const reportedHeight = Math.max(0, e.endCoordinates.height);
      const reportedScreenY =
        typeof e.endCoordinates.screenY === 'number'
          ? e.endCoordinates.screenY
          : 0;
      const duration =
        typeof e.duration === 'number' && e.duration > 0
          ? e.duration
          : Platform.OS === 'ios'
            ? 250
            : 180;

      // On Android, ReactRootView.java reports `height = imeInsets.bottom - barInsets.bottom`.
      // Restore `barInsets.bottom` captured while the keyboard was closed so edge-to-edge overlaps
      // aren't short by the navigation bar height.
      const totalHeight =
        Platform.OS === 'android'
          ? reportedHeight + closedBottomInsetRef.current
          : reportedHeight;

      activeKeyboardRef.current = {
        open: reportedHeight > 0,
        reportedHeight,
        totalHeight,
        reportedScreenY,
        duration,
      };
      setKeyboardHeight(reportedHeight);
      setTotalKeyboardHeight(totalHeight);
      measureAndApplyOverlap(Platform.OS === 'ios');

      // On Android, `adjustResize` layout pass can complete slightly after `keyboardDidShow`.
      if (Platform.OS === 'android') {
        rafId = requestAnimationFrame(() => measureAndApplyOverlap(false));
        timers.push(setTimeout(() => measureAndApplyOverlap(false), 120));
      }
    };

    const handleHide = (e: KeyboardEvent) => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      while (timers.length > 0) {
        const t = timers.pop();
        if (t) clearTimeout(t);
      }

      const duration =
        typeof e?.duration === 'number' && e.duration > 0
          ? e.duration
          : Platform.OS === 'ios'
            ? 250
            : 160;

      activeKeyboardRef.current = {
        open: false,
        reportedHeight: 0,
        totalHeight: 0,
        reportedScreenY: windowHeight,
        duration,
      };
      setKeyboardHeight(0);
      setTotalKeyboardHeight(0);
      setKeyboardTopY(windowHeight);
      applyOverlap(0, Platform.OS === 'ios', duration);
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
      if (rafId !== null) cancelAnimationFrame(rafId);
      while (timers.length > 0) {
        const t = timers.pop();
        if (t) clearTimeout(t);
      }
      showSub.remove();
      hideSub.remove();
      frameSub?.remove();
    };
  }, [applyOverlap, measureAndApplyOverlap, windowHeight]);

  const reconcileLayout = useCallback(() => {
    if (activeKeyboardRef.current.open) {
      measureAndApplyOverlap(false);
    } else {
      measureClosedBaseline();
      setKeyboardTopY(windowHeight);
    }
  }, [measureAndApplyOverlap, measureClosedBaseline, windowHeight]);

  return {
    isKeyboardOpen: keyboardHeight > 0,
    keyboardHeight,
    totalKeyboardHeight,
    keyboardTopY,
    keyboardOverlap,
    keyboardOffsetSV,
    reconcileLayout,
  };
}
