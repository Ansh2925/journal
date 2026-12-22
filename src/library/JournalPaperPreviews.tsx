import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PageTemplate, PaperBackground } from '@/document/types';
import { DIARY_THEME, getTextColorForBackground } from '@/theme/diaryTheme';

const TERRACOTTA = '#C86D51';

interface PaperPatternThumbnailProps {
  paper: PaperBackground;
  width: number;
  height: number;
  compact?: boolean;
  borderRadius?: number;
}

const GRAIN_SPECKS: readonly { x: number; y: number; size: number; alpha: number }[] = [
  { x: 0.14, y: 0.12, size: 1.5, alpha: 0.55 },
  { x: 0.38, y: 0.08, size: 1, alpha: 0.45 },
  { x: 0.72, y: 0.16, size: 1.5, alpha: 0.5 },
  { x: 0.86, y: 0.28, size: 1, alpha: 0.4 },
  { x: 0.22, y: 0.34, size: 1.2, alpha: 0.45 },
  { x: 0.58, y: 0.39, size: 1.5, alpha: 0.5 },
  { x: 0.81, y: 0.47, size: 1.2, alpha: 0.45 },
  { x: 0.11, y: 0.56, size: 1.5, alpha: 0.5 },
  { x: 0.44, y: 0.61, size: 1, alpha: 0.45 },
  { x: 0.69, y: 0.68, size: 1.5, alpha: 0.55 },
  { x: 0.27, y: 0.79, size: 1.2, alpha: 0.45 },
  { x: 0.54, y: 0.86, size: 1.5, alpha: 0.5 },
  { x: 0.85, y: 0.84, size: 1, alpha: 0.4 },
];

function getHighContrastPatternColor(paper: PaperBackground): string {
  switch (paper.backgroundId) {
    case 'cream-warm':
      return '#D6C4A8';
    case 'cream-grid':
      return '#C9B8A0';
    case 'ivory-dots':
      return '#AFA18B';
    case 'classic-lined':
      return '#C4B7A6';
    case 'blush-grid':
      return '#DDB7BE';
    case 'mint-gingham':
      return '#A9CEB8';
    case 'butter-note':
      return '#DEC88A';
    case 'midnight-sky':
      return '#5F73B8';
    default:
      return paper.patternColor;
  }
}

/**
 * Renders an accurate, high-contrast miniature paper swatch (grain, grid, dot-grid, or lined)
 * without spinning up multiple offscreen GPU Skia canvases inside scroll views.
 */
export function PaperPatternThumbnail({
  paper,
  width,
  height,
  compact = false,
  borderRadius = 10,
}: PaperPatternThumbnailProps) {
  const isDark = getTextColorForBackground(paper.color) === '#FBF5EC';
  const strokeColor = getHighContrastPatternColor(paper);
  const step = compact ? 10 : 14;

  const horizontalPositions = useMemo(() => {
    const list: number[] = [];
    for (let y = step; y < height - 4; y += step) {
      list.push(y);
    }
    return list;
  }, [height, step]);

  const verticalPositions = useMemo(() => {
    const list: number[] = [];
    for (let x = step; x < width - 4; x += step) {
      list.push(x);
    }
    return list;
  }, [step, width]);

  return (
    <View
      style={[
        styles.paperFrame,
        {
          width,
          height,
          borderRadius,
          backgroundColor: paper.color,
          borderColor: isDark
            ? 'rgba(255, 255, 255, 0.16)'
            : 'rgba(58, 40, 26, 0.14)',
        },
      ]}
    >
      {/* Subtle warm top-left sheen and bottom-right paper depth */}
      <View
        pointerEvents="none"
        style={[
          styles.paperSheen,
          {
            backgroundColor: isDark
              ? 'rgba(255, 255, 255, 0.04)'
              : 'rgba(255, 255, 255, 0.35)',
          },
        ]}
      />

      {/* Paper grain texture */}
      {paper.pattern === 'plain' ? (
        <>
          <View
            pointerEvents="none"
            style={[
              styles.plainEdgeShade,
              { backgroundColor: strokeColor, opacity: 0.16 },
            ]}
          />
          {GRAIN_SPECKS.map((speck, idx) => (
            <View
              key={idx}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: Math.round(speck.x * width),
                top: Math.round(speck.y * height),
                width: speck.size,
                height: speck.size,
                borderRadius: speck.size,
                backgroundColor: strokeColor,
                opacity: speck.alpha,
              }}
            />
          ))}
        </>
      ) : null}

      {/* Grid lines */}
      {paper.pattern === 'grid' ? (
        <>
          {horizontalPositions.map((y) => (
            <View
              key={`h-${y}`}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: y,
                height: 1,
                backgroundColor: strokeColor,
                opacity: 0.72,
              }}
            />
          ))}
          {verticalPositions.map((x) => (
            <View
              key={`v-${x}`}
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: x,
                width: 1,
                backgroundColor: strokeColor,
                opacity: 0.72,
              }}
            />
          ))}
        </>
      ) : null}

      {/* Notebook ruled lines + left margin line */}
      {paper.pattern === 'lined' ? (
        <>
          {horizontalPositions.map((y) => (
            <View
              key={`l-${y}`}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: y,
                height: 1,
                backgroundColor: strokeColor,
                opacity: 0.75,
              }}
            />
          ))}
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: compact ? 10 : 14,
              width: 1,
              backgroundColor: '#E29E9E',
              opacity: 0.85,
            }}
          />
        </>
      ) : null}

      {/* Bullet dots */}
      {paper.pattern === 'dots' ? (
        <>
          {horizontalPositions.map((y) =>
            verticalPositions.map((x) => (
              <View
                key={`d-${x}-${y}`}
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: x - (compact ? 1 : 1.25),
                  top: y - (compact ? 1 : 1.25),
                  width: compact ? 2 : 2.5,
                  height: compact ? 2 : 2.5,
                  borderRadius: 2,
                  backgroundColor: strokeColor,
                  opacity: isDark ? 0.92 : 0.85,
                }}
              />
            ))
          )}
        </>
      ) : null}

      {/* Subtle left-edge page spine shadow for physical sheet depth */}
      <View
        pointerEvents="none"
        style={[
          styles.innerPageShadow,
          {
            backgroundColor: isDark
              ? 'rgba(0, 0, 0, 0.22)'
              : 'rgba(58, 40, 26, 0.05)',
          },
        ]}
      />
    </View>
  );
}

interface PageTemplateThumbnailProps {
  template: PageTemplate;
  width?: number;
  height?: number;
}

/**
 * High-fidelity miniature page preview for First Page Template cards (default 64x88 dp).
 */
export function PageTemplateThumbnail({
  template,
  width = 64,
  height = 88,
}: PageTemplateThumbnailProps) {
  return (
    <View style={[styles.templateThumbShadow, { width, height }]}>
      <PaperPatternThumbnail
        paper={template.background}
        width={width}
        height={height}
        compact
        borderRadius={9}
      />

      {/* Template-specific miniature artwork overlay */}
      <View pointerEvents="none" style={styles.templateOverlay}>
        {template.id === 'blank-warm' ? (
          <>
            <View style={styles.blankInnerFrame} />
            <View style={styles.blankCornerFold} />
          </>
        ) : null}

        {template.id === 'daily-reflection' ? (
          <>
            {/* Highlighted handwritten header ("Date / Title") */}
            <View style={styles.diaryHeaderBlock}>
              <View style={styles.diaryHeaderHighlight}>
                <Text numberOfLines={1} style={styles.diaryHeaderText}>
                  Date / Title
                </Text>
              </View>
            </View>

            {/* Prompt section ("Gratitude...") */}
            <View style={styles.diaryPromptBlock}>
              <Text numberOfLines={1} style={styles.diaryPromptText}>
                Gratitude...
              </Text>
              <View style={[styles.microInkLine, { width: '78%' }]} />
              <View style={[styles.microInkLine, { width: '62%' }]} />
            </View>

            {/* Bottom teacup accent & tilted taped sticky note */}
            <View style={styles.diaryBottomRow}>
              <View style={styles.miniMugBadge}>
                <Ionicons name="cafe-outline" size={10} color="#7A563C" />
              </View>
              <View style={styles.miniStickyNote}>
                <View style={styles.miniTapeStrip} />
                <View style={[styles.miniNoteLine, { width: '76%' }]} />
                <View style={[styles.miniNoteLine, { width: '58%' }]} />
              </View>
            </View>
          </>
        ) : null}

        {template.id === 'monthly-scrapbook' ? (
          <>
            {/* Top taped blush header card + botanical leaf */}
            <View style={styles.scrapbookTopRow}>
              <View style={styles.scrapbookHeaderCard}>
                <View style={styles.miniTapeStripPink} />
                <View style={styles.scrapbookHeaderBar} />
              </View>
              <View style={styles.miniLeafBadge}>
                <Ionicons name="leaf" size={10} color="#5D7D5B" />
              </View>
            </View>

            {/* Middle photo-frame / favorite-notes card */}
            <View style={styles.scrapbookMidRow}>
              <View style={styles.miniFlowerAccent}>
                <Ionicons name="sunny-outline" size={10} color="#C7963E" />
              </View>
              <View style={styles.miniPhotoNotesBox}>
                <View style={styles.miniPhotoFrame} />
                <View style={[styles.microInkLine, { width: '80%' }]} />
                <View style={[styles.microInkLine, { width: '60%' }]} />
              </View>
            </View>
          </>
        ) : null}

        {template.id === 'midnight-dream' ? (
          <>
            {/* Scattered micro-stars */}
            <View style={[styles.microStar, { top: 8, left: 10 }]} />
            <View style={[styles.microStarGold, { top: 14, right: 11 }]} />
            <View style={[styles.microStar, { top: 44, left: 8 }]} />
            <View style={[styles.microStarGold, { top: 56, right: 12 }]} />
            <View style={[styles.microStar, { bottom: 18, left: 14 }]} />

            {/* White chalk-style header & reflection lines */}
            <View style={styles.starryContent}>
              <View style={styles.chalkHeaderLine} />
              <View style={styles.chalkBodyLine} />
              <View style={[styles.chalkBodyLine, { width: '58%' }]} />
            </View>

            {/* Crescent moon icon */}
            <View style={styles.moonWrap}>
              <Ionicons name="moon" size={13} color="#F3D98B" />
            </View>
          </>
        ) : null}
      </View>
    </View>
  );
}

export { TERRACOTTA as PAPER_PREVIEW_TERRACOTTA };

const styles = StyleSheet.create({
  paperFrame: {
    overflow: 'hidden',
    borderWidth: 1,
  },
  paperSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
  },
  plainEdgeShade: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: '32%',
    height: '28%',
    borderTopLeftRadius: 40,
  },
  innerPageShadow: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
  },
  templateThumbShadow: {
    borderRadius: 9,
    shadowColor: DIARY_THEME.shadowColor,
    shadowOpacity: 0.14,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  templateOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    padding: 6,
    justifyContent: 'space-between',
  },
  blankInnerFrame: {
    flex: 1,
    borderRadius: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(140, 114, 84, 0.22)',
  },
  blankCornerFold: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    width: 9,
    height: 9,
    borderTopLeftRadius: 4,
    backgroundColor: 'rgba(214, 196, 168, 0.45)',
  },
  diaryHeaderBlock: {
    marginTop: 2,
    marginLeft: 6,
  },
  diaryHeaderHighlight: {
    alignSelf: 'flex-start',
    backgroundColor: '#F6E2B3',
    paddingHorizontal: 4,
    paddingVertical: 1.5,
    borderRadius: 3,
  },
  diaryHeaderText: {
    fontSize: 6.5,
    fontWeight: '700',
    fontStyle: 'italic',
    color: '#3A2F28',
  },
  diaryPromptBlock: {
    marginLeft: 6,
    gap: 3.5,
  },
  diaryPromptText: {
    fontSize: 5.5,
    fontStyle: 'italic',
    color: '#6F5E50',
  },
  microInkLine: {
    height: 1.5,
    borderRadius: 1,
    backgroundColor: 'rgba(90, 77, 69, 0.42)',
  },
  diaryBottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginLeft: 5,
  },
  miniMugBadge: {
    width: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: 'rgba(255, 253, 248, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(122, 86, 60, 0.25)',
  },
  miniStickyNote: {
    width: 23,
    height: 21,
    backgroundColor: '#FCECA8',
    borderRadius: 2.5,
    paddingTop: 6,
    paddingHorizontal: 3.5,
    gap: 2.5,
    transform: [{ rotate: '-5deg' }],
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(120, 96, 40, 0.25)',
    shadowColor: '#3A281A',
    shadowOpacity: 0.14,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  miniTapeStrip: {
    position: 'absolute',
    top: -2.5,
    alignSelf: 'center',
    width: 10,
    height: 4,
    borderRadius: 1,
    backgroundColor: 'rgba(229, 198, 150, 0.85)',
  },
  miniNoteLine: {
    height: 1.5,
    borderRadius: 1,
    backgroundColor: 'rgba(74, 59, 44, 0.45)',
  },
  scrapbookTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  scrapbookHeaderCard: {
    width: 28,
    height: 13,
    backgroundColor: '#FADCE0',
    borderRadius: 2.5,
    justifyContent: 'center',
    paddingHorizontal: 3.5,
    transform: [{ rotate: '-2deg' }],
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(130, 74, 84, 0.25)',
  },
  miniTapeStripPink: {
    position: 'absolute',
    top: -2,
    alignSelf: 'center',
    width: 9,
    height: 3.5,
    borderRadius: 1,
    backgroundColor: 'rgba(205, 165, 145, 0.85)',
  },
  scrapbookHeaderBar: {
    height: 2,
    width: '82%',
    borderRadius: 1,
    backgroundColor: '#6D3E45',
    opacity: 0.75,
  },
  miniLeafBadge: {
    width: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: 'rgba(232, 241, 231, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrapbookMidRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  miniFlowerAccent: {
    width: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: 'rgba(252, 241, 210, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniPhotoNotesBox: {
    width: 28,
    height: 34,
    backgroundColor: '#FFFDF8',
    borderRadius: 3,
    padding: 3,
    gap: 2.5,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(58, 40, 26, 0.22)',
  },
  miniPhotoFrame: {
    width: '100%',
    height: 14,
    borderRadius: 1.5,
    backgroundColor: '#E8DFD1',
  },
  microStar: {
    position: 'absolute',
    width: 2.5,
    height: 2.5,
    borderRadius: 1.5,
    backgroundColor: '#FBF6EE',
    opacity: 0.85,
  },
  microStarGold: {
    position: 'absolute',
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#F3D98B',
    opacity: 0.92,
  },
  starryContent: {
    marginTop: 14,
    alignItems: 'center',
    gap: 4.5,
  },
  chalkHeaderLine: {
    width: '72%',
    height: 2.5,
    borderRadius: 1.5,
    backgroundColor: '#FBF6EE',
  },
  chalkBodyLine: {
    width: '76%',
    height: 1.5,
    borderRadius: 1,
    backgroundColor: 'rgba(230, 233, 245, 0.72)',
  },
  moonWrap: {
    alignItems: 'center',
    marginBottom: 4,
  },
});
