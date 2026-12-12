import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  SharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { AUTH_PALETTE } from './BlankIntro';

interface JournalCoverProps {
  width: number;
  height: number;
  openProgress: SharedValue<number>; // 0 (closed) -> 1 (fully opened -165deg)
  isWideSpread: boolean;
}

/**
 * Physical 3D rotating front cover hinged around the book's left spine.
 * Shows the decorated pastel pink exterior when angle <= 90 deg and transitions
 * seamlessly to the cream/pastel inner endpaper when rotated past 90 deg.
 */
export function JournalCover({
  width,
  height,
  openProgress,
  isWideSpread,
}: JournalCoverProps) {
  const halfW = width / 2;

  const hingeTransformStyle = useAnimatedStyle(() => {
    const p = openProgress.get();
    const angleDeg = interpolate(p, [0, 1], [0, -166], Extrapolation.CLAMP);
    // On compact phones, subtly tuck the swung cover past 115deg so it frames
    // the opened page without crowding narrow screens.
    const compactFade = isWideSpread
      ? 1
      : interpolate(p, [0.55, 0.92, 1], [1, 0.28, 0.14], Extrapolation.CLAMP);

    return {
      opacity: compactFade,
      transform: [
        { perspective: 1350 },
        { translateX: -halfW },
        { rotateY: `${angleDeg}deg` },
        { translateX: halfW },
      ],
    };
  });

  const outerFaceStyle = useAnimatedStyle(() => {
    const p = openProgress.get();
    return {
      opacity: p <= 0.54 ? 1 : 0,
    };
  });

  const innerEndpaperStyle = useAnimatedStyle(() => {
    const p = openProgress.get();
    return {
      opacity: p > 0.54 ? 1 : 0,
    };
  });

  const coverHighlightStyle = useAnimatedStyle(() => {
    const p = openProgress.get();
    const sheenOpacity = interpolate(
      p,
      [0, 0.4, 0.6],
      [0.24, 0.42, 0.05],
      Extrapolation.CLAMP
    );
    return { opacity: sheenOpacity };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.coverShell,
        { width, height },
        hingeTransformStyle,
      ]}
    >
      {/* Front Hardcover Surface (0..90 deg) */}
      <Animated.View style={[styles.frontFace, outerFaceStyle]}>
        {/* Specular vertical lighting along spine curve */}
        <Animated.View style={[styles.specularStrip, coverHighlightStyle]} />

        {/* Stitched hardcover border */}
        <View style={styles.stitchedFrame}>
          <View style={styles.cornerEmbellishmentTop}>
            <Ionicons name="sparkles" size={14} color={AUTH_PALETTE.softBeige} />
          </View>

          {/* Raised Cream Bookplate */}
          <View style={styles.nameplate}>
            <View style={styles.nameplateInnerBorder}>
              <Image
                source={require('../../../assets/images/everpage-logo.png')}
                style={styles.coverLogoBadge}
                resizeMode="cover"
              />
              <Text style={styles.plateEyebrow}>PRIVATE EDITION</Text>
              <Text style={styles.plateTitle}>Everpage</Text>
              <View style={styles.plateDivider} />
              <Ionicons
                name="heart-outline"
                size={14}
                color={AUTH_PALETTE.pastelPink}
              />
            </View>
          </View>

          <Text style={styles.coverFooterNote}>HANDCRAFTED PAGES</Text>
        </View>

        {/* Tactile magnetic clasp flap on right edge */}
        <View style={styles.magneticClasp}>
          <View style={styles.claspSnap} />
        </View>
      </Animated.View>

      {/* Inside Front Cover Endpaper (90..166 deg, mirrored so text reads forward) */}
      <Animated.View style={[styles.innerFace, innerEndpaperStyle]}>
        <View style={styles.innerEndpaperFrame}>
          <View style={styles.exLibrisCard}>
            <Ionicons name="book-outline" size={20} color={AUTH_PALETTE.mutedBrown} />
            <Text style={styles.exLibrisHeading}>Ex Libris</Text>
            <Text style={styles.exLibrisCaption}>
              Every page holds a quiet moment worth keeping.
            </Text>
          </View>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  coverShell: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 20,
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
    shadowColor: AUTH_PALETTE.darkBrown,
    shadowOpacity: 0.24,
    shadowRadius: 16,
    shadowOffset: { width: 4, height: 10 },
    elevation: 9,
  },
  frontFace: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: AUTH_PALETTE.pastelPink,
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
    borderWidth: 1.5,
    borderColor: '#EAA4BF',
    padding: 16,
    paddingLeft: 26,
    overflow: 'hidden',
    backfaceVisibility: 'hidden',
  },
  specularStrip: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 16,
    width: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.32)',
  },
  stitchedFrame: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 249, 242, 0.72)',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 22,
    paddingHorizontal: 14,
  },
  cornerEmbellishmentTop: {
    alignSelf: 'flex-end',
    opacity: 0.9,
  },
  nameplate: {
    width: '86%',
    backgroundColor: AUTH_PALETTE.cream,
    borderRadius: 14,
    padding: 5,
    borderWidth: 1,
    borderColor: AUTH_PALETTE.softBeige,
    shadowColor: AUTH_PALETTE.darkBrown,
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  nameplateInnerBorder: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: AUTH_PALETTE.lightPink,
    paddingVertical: 18,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 6,
  },
  plateEyebrow: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: AUTH_PALETTE.mutedBrown,
  },
  plateTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: AUTH_PALETTE.darkBrown,
    letterSpacing: -0.2,
  },
  plateDivider: {
    width: 34,
    height: 1.5,
    backgroundColor: AUTH_PALETTE.pastelPink,
    borderRadius: 1,
    marginVertical: 2,
  },
  coverLogoBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    marginBottom: 4,
  },
  coverFooterNote: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: 'rgba(68, 53, 47, 0.56)',
  },
  magneticClasp: {
    position: 'absolute',
    right: -1,
    top: '44%',
    width: 34,
    height: 28,
    backgroundColor: '#ECA3BF',
    borderTopLeftRadius: 14,
    borderBottomLeftRadius: 14,
    borderWidth: 1,
    borderColor: '#DF92AF',
    justifyContent: 'center',
    paddingLeft: 9,
    shadowColor: AUTH_PALETTE.darkBrown,
    shadowOpacity: 0.14,
    shadowRadius: 4,
    shadowOffset: { width: -2, height: 2 },
  },
  claspSnap: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: AUTH_PALETTE.cream,
    borderWidth: 1,
    borderColor: '#D98CA8',
  },
  innerFace: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: AUTH_PALETTE.lightPink,
    borderTopLeftRadius: 20,
    borderBottomLeftRadius: 20,
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
    borderWidth: 1.5,
    borderColor: '#EFC2D3',
    padding: 18,
    transform: [{ rotateY: '180deg' }],
    backfaceVisibility: 'hidden',
  },
  innerEndpaperFrame: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AUTH_PALETTE.softBeige,
    backgroundColor: 'rgba(255, 249, 242, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  exLibrisCard: {
    backgroundColor: AUTH_PALETTE.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AUTH_PALETTE.softBeige,
    padding: 16,
    alignItems: 'center',
    gap: 6,
  },
  exLibrisHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: AUTH_PALETTE.darkBrown,
  },
  exLibrisCaption: {
    fontSize: 12,
    color: AUTH_PALETTE.mutedBrown,
    textAlign: 'center',
    lineHeight: 17,
  },
});
