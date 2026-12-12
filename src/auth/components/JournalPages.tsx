import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  SharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { AUTH_PALETTE } from './BlankIntro';

interface JournalPagesProps {
  width: number;
  height: number;
  formRevealProgress: SharedValue<number>;
  children: React.ReactNode;
}

/**
 * Physical stacked inner paper block with visible cream/beige page edges,
 * delicate ruled lines, spine gutter shadow, and ribbon bookmark.
 */
export function JournalPages({
  width,
  height,
  formRevealProgress,
  children,
}: JournalPagesProps) {
  const formFadeStyle = useAnimatedStyle(() => {
    const p = formRevealProgress.get();
    return {
      opacity: p,
      transform: [{ translateY: (1 - p) * 14 }],
    };
  });

  return (
    <View style={[styles.backboard, { width, height }]}>
      {/* Stacked bottom/right page edge layers showing physical thickness */}
      <View style={styles.edgeLayerOuter} />
      <View style={styles.edgeLayerMid} />

      {/* Main cream opened sheet */}
      <View style={styles.mainPage}>
        {/* Faint decorative diary ruled lines */}
        <View pointerEvents="none" style={styles.ruledLinesLayer}>
          {Array.from({ length: 14 }).map((_, idx) => (
            <View key={idx} style={styles.ruledLine} />
          ))}
        </View>

        {/* Soft spine gutter shading on left edge */}
        <View pointerEvents="none" style={styles.gutterShadow} />

        {/* Pastel pink ribbon bookmark peeking out the bottom */}
        <View pointerEvents="none" style={styles.bookmarkRibbon}>
          <View style={styles.bookmarkNotch} />
        </View>

        <Animated.View style={[styles.formContainer, formFadeStyle]}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backboard: {
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
    backgroundColor: '#E5D3BE',
    paddingRight: 7,
    paddingBottom: 6,
    borderWidth: 1,
    borderColor: AUTH_PALETTE.softBeige,
  },
  edgeLayerOuter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 3,
    bottom: 3,
    backgroundColor: '#EFE2D1',
    borderTopRightRadius: 18,
    borderBottomRightRadius: 18,
    borderBottomLeftRadius: 8,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#DECAB3',
  },
  edgeLayerMid: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 5,
    bottom: 5,
    backgroundColor: '#F6EDE0',
    borderTopRightRadius: 17,
    borderBottomRightRadius: 17,
    borderBottomLeftRadius: 8,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#E6D6C3',
  },
  mainPage: {
    flex: 1,
    backgroundColor: AUTH_PALETTE.paperWhite,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
    borderWidth: 1,
    borderColor: AUTH_PALETTE.softBeige,
    overflow: 'hidden',
  },
  ruledLinesLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    paddingTop: 52,
    paddingHorizontal: 22,
    justifyContent: 'space-evenly',
    opacity: 0.42,
  },
  ruledLine: {
    height: 1,
    backgroundColor: '#EFE3D5',
  },
  gutterShadow: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 14,
    backgroundColor: 'rgba(68, 53, 47, 0.055)',
  },
  bookmarkRibbon: {
    position: 'absolute',
    bottom: -10,
    right: 34,
    width: 16,
    height: 28,
    backgroundColor: AUTH_PALETTE.pastelPink,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    zIndex: 5,
  },
  bookmarkNotch: {
    position: 'absolute',
    bottom: 0,
    left: 2,
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: AUTH_PALETTE.paperWhite,
  },
  formContainer: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingLeft: 26,
    paddingRight: 20,
    paddingVertical: 20,
    justifyContent: 'center',
  },
});
