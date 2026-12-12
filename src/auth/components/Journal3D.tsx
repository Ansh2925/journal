import React, { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { BlankIntro } from './BlankIntro';
import { JournalCover } from './JournalCover';
import { JournalPages } from './JournalPages';
import { JournalShadow } from './JournalShadow';
import { JournalSpine } from './JournalSpine';

interface Journal3DProps {
  onOpened?: () => void;
  children: React.ReactNode;
}

/**
 * Orchestrates the 4-stage physical diary opening sequence:
 * 1) Blank warm cream screen (~550ms)
 * 2) Closed journal rises from below with shadow & gentle scale (~1050ms)
 * 3) Front cover hinges open in 3D perspective around the spine (~1350ms)
 * 4) Inner page authentication form fades and drifts upward (~480ms)
 */
export function Journal3D({ onOpened, children }: Journal3DProps) {
  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions();
  const reduceMotion = useReducedMotion();

  const isWideSpread = viewportWidth >= 780;
  const bookWidth = isWideSpread
    ? Math.min(410, viewportWidth * 0.44)
    : Math.min(372, viewportWidth - 32);
  const bookHeight = Math.min(
    isWideSpread ? 560 : 548,
    Math.max(300, viewportHeight - 40)
  );

  const introOpacity = useSharedValue(1);
  const enterProgress = useSharedValue(reduceMotion ? 1 : 0);
  const openProgress = useSharedValue(reduceMotion ? 1 : 0);
  const formRevealProgress = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      enterProgress.set(1);
      openProgress.set(1);
      formRevealProgress.set(1);
      if (onOpened) onOpened();
      return;
    }

    // Stage 1 delay (580ms) -> Stage 2 rise (1050ms)
    enterProgress.set(
      withDelay(
        580,
        withTiming(1, {
          duration: 1050,
          easing: Easing.out(Easing.back(0.6)),
        })
      )
    );

    // Stage 3 3D cover opening around spine (starts after settle at 1650ms, runs 1350ms)
    openProgress.set(
      withDelay(
        1650,
        withTiming(1, {
          duration: 1350,
          easing: Easing.bezier(0.22, 0.85, 0.32, 1),
        })
      )
    );

    // Stage 4 Form reveal as cover swings clear (starts at 2750ms, runs 500ms)
    formRevealProgress.set(
      withDelay(
        2750,
        withTiming(
          1,
          {
            duration: 500,
            easing: Easing.out(Easing.cubic),
          },
          (finished) => {
            if (finished && onOpened) {
              runOnJS(onOpened)();
            }
          }
        )
      )
    );
  }, [enterProgress, formRevealProgress, onOpened, openProgress, reduceMotion]);

  const assemblyAnimatedStyle = useAnimatedStyle(() => {
    const enter = enterProgress.get();
    const open = openProgress.get();

    const riseDistance = Math.min(440, viewportHeight * 0.56);
    const translateY = interpolate(
      enter,
      [0, 1],
      [riseDistance, 0],
      Extrapolation.CLAMP
    );
    const scale = interpolate(enter, [0, 1], [0.88, 1], Extrapolation.CLAMP);

    // On wider layouts, gently glide the opened spread right so the left inside cover
    // and right form page sit symmetrically balanced in the center.
    const spreadTranslateX = isWideSpread
      ? interpolate(open, [0, 1], [0, bookWidth * 0.44], Extrapolation.CLAMP)
      : 0;

    return {
      opacity: interpolate(enter, [0, 0.35, 1], [0, 0.9, 1], Extrapolation.CLAMP),
      transform: [{ translateY }, { translateX: spreadTranslateX }, { scale }],
    };
  });

  return (
    <View style={styles.stageRoot}>
      <BlankIntro introOpacity={introOpacity} />

      <Animated.View
        style={[
          styles.bookAssembly,
          { width: bookWidth, height: bookHeight },
          assemblyAnimatedStyle,
        ]}
      >
        <JournalShadow
          width={bookWidth}
          height={bookHeight}
          enterProgress={enterProgress}
          openProgress={openProgress}
        />

        <JournalPages
          width={bookWidth}
          height={bookHeight}
          formRevealProgress={formRevealProgress}
        >
          {children}
        </JournalPages>

        <JournalCover
          width={bookWidth}
          height={bookHeight}
          openProgress={openProgress}
          isWideSpread={isWideSpread}
        />

        <JournalSpine height={bookHeight} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stageRoot: {
    flex: 1,
    backgroundColor: '#FFF9F2',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    paddingHorizontal: 16,
  },
  bookAssembly: {
    position: 'relative',
  },
});
