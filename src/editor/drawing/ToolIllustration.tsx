import React from 'react';
import { StyleSheet, View } from 'react-native';
import { DrawingToolType } from '@/document/types';

interface ToolIllustrationProps {
  tool: DrawingToolType | 'eraser';
  color: string;
  active: boolean;
}

/**
 * Illustrated vertical pen/pencil/eraser silhouettes matching the tactile
 * bottom-tray drawing instruments. Active instruments slide slightly upward.
 */
export function ToolIllustration({ tool, color, active }: ToolIllustrationProps) {
  const accentColor = color === '#FFFFFF' ? '#D4C8BE' : color;
  const liftStyle = active ? styles.activeLift : styles.resting;

  if (tool === 'eraser') {
    return (
      <View style={[styles.container, liftStyle]}>
        {/* Pink rubber tip */}
        <View style={styles.eraserPinkCap} />
        <View style={styles.eraserSleeveSeam} />
        {/* Yellow barrel */}
        <View style={styles.eraserYellowBody}>
          <View style={styles.eraserHighlightStrip} />
        </View>
      </View>
    );
  }

  if (tool === 'pencil') {
    return (
      <View style={[styles.container, liftStyle]}>
        {/* Graphite tip */}
        <View style={styles.graphiteTip} />
        {/* Wooden bevel cone */}
        <View style={styles.woodCone} />
        {/* Faceted grey pencil barrel */}
        <View style={styles.pencilBody}>
          <View style={styles.pencilFacetLeft} />
          <View style={styles.pencilFacetRight} />
        </View>
      </View>
    );
  }

  if (tool === 'fountain') {
    return (
      <View style={[styles.container, liftStyle]}>
        {/* Metallic nib */}
        <View style={styles.fountainNibOuter}>
          <View style={styles.fountainNibSlit} />
          <View style={styles.fountainNibHole} />
        </View>
        {/* Collar + stepped barrel */}
        <View style={styles.fountainNeck} />
        <View style={styles.barrelWhite}>
          <View style={styles.barrelBandDark} />
          <View style={[styles.barrelColorDot, { backgroundColor: accentColor }]} />
          <View style={styles.barrelBandThin} />
        </View>
      </View>
    );
  }

  if (tool === 'brush') {
    return (
      <View style={[styles.container, liftStyle]}>
        {/* Flexible tapered brush tip */}
        <View style={[styles.brushBristleTip, { borderBottomColor: accentColor }]} />
        <View style={[styles.brushCollar, { backgroundColor: accentColor }]} />
        <View style={styles.barrelWhite}>
          <View style={[styles.barrelStripe, { backgroundColor: accentColor }]} />
        </View>
      </View>
    );
  }

  if (tool === 'highlighter') {
    return (
      <View style={[styles.container, liftStyle]}>
        {/* Chisel angled tip */}
        <View style={[styles.highlighterChisel, { backgroundColor: accentColor }]} />
        <View style={styles.highlighterShoulder} />
        <View style={styles.barrelHighlighter}>
          <View style={[styles.barrelBandWide, { backgroundColor: accentColor }]} />
        </View>
      </View>
    );
  }

  if (tool === 'marker') {
    return (
      <View style={[styles.container, liftStyle]}>
        {/* Broad felt nib */}
        <View style={[styles.markerFeltNib, { backgroundColor: accentColor }]} />
        <View style={styles.markerNeck} />
        <View style={styles.barrelWhite}>
          <View style={styles.barrelBandDark} />
        </View>
      </View>
    );
  }

  // Default: Ballpoint pen
  return (
    <View style={[styles.container, liftStyle]}>
      <View style={styles.ballpointNibDark} />
      <View style={styles.ballpointCone} />
      <View style={styles.barrelWhite}>
        <View style={[styles.barrelStripe, { backgroundColor: accentColor }]} />
        <View style={styles.barrelBandDark} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 34,
    height: 64,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  activeLift: {
    transform: [{ translateY: -8 }, { scale: 1.06 }],
  },
  resting: {
    transform: [{ translateY: 2 }],
    opacity: 0.9,
  },

  // Common white barrel
  barrelWhite: {
    width: 18,
    height: 36,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    borderWidth: 1,
    borderColor: '#E2E4E8',
    borderBottomWidth: 0,
    alignItems: 'center',
    paddingTop: 5,
    gap: 5,
  },
  barrelBandDark: {
    width: '100%',
    height: 2.5,
    backgroundColor: '#1E293B',
  },
  barrelBandThin: {
    width: '100%',
    height: 1.5,
    backgroundColor: '#334155',
  },
  barrelStripe: {
    width: '100%',
    height: 3,
  },
  barrelColorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  barrelBandWide: {
    width: '100%',
    height: 5,
    opacity: 0.85,
  },

  // Ballpoint
  ballpointNibDark: {
    width: 0,
    height: 0,
    borderLeftWidth: 3.5,
    borderRightWidth: 3.5,
    borderBottomWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#111827',
  },
  ballpointCone: {
    width: 18,
    height: 14,
    backgroundColor: '#F3F4F6',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderBottomWidth: 0,
  },

  // Pencil
  graphiteTip: {
    width: 0,
    height: 0,
    borderLeftWidth: 3,
    borderRightWidth: 3,
    borderBottomWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#1F2937',
  },
  woodCone: {
    width: 16,
    height: 12,
    backgroundColor: '#E5E7EB',
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderBottomWidth: 0,
  },
  pencilBody: {
    width: 17,
    height: 36,
    backgroundColor: '#E5E7EB',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderBottomWidth: 0,
    flexDirection: 'row',
  },
  pencilFacetLeft: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  pencilFacetRight: {
    flex: 1,
    backgroundColor: '#D1D5DB',
  },

  // Fountain pen
  fountainNibOuter: {
    width: 12,
    height: 16,
    backgroundColor: '#1E293B',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 2,
  },
  fountainNibSlit: {
    width: 1.5,
    height: 7,
    backgroundColor: '#FFFFFF',
  },
  fountainNibHole: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#FFFFFF',
  },
  fountainNeck: {
    width: 14,
    height: 6,
    backgroundColor: '#E5E7EB',
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },

  // Brush pen
  brushBristleTip: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderBottomWidth: 16,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  brushCollar: {
    width: 16,
    height: 4,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },

  // Highlighter
  highlighterChisel: {
    width: 12,
    height: 10,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 6,
    transform: [{ skewY: '-14deg' }],
  },
  highlighterShoulder: {
    width: 20,
    height: 6,
    backgroundColor: '#F1F5F9',
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  barrelHighlighter: {
    width: 22,
    height: 38,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderBottomWidth: 0,
    paddingTop: 6,
  },

  // Marker
  markerFeltNib: {
    width: 7,
    height: 7,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  markerNeck: {
    width: 16,
    height: 6,
    backgroundColor: '#F1F5F9',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },

  // Eraser (matching reference: rounded pink cap + yellow body)
  eraserPinkCap: {
    width: 18,
    height: 11,
    backgroundColor: '#FF85BA',
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    borderWidth: 1,
    borderColor: '#F472B6',
    borderBottomWidth: 0,
  },
  eraserSleeveSeam: {
    width: 18,
    height: 3,
    backgroundColor: '#FDE047',
    borderBottomWidth: 1,
    borderBottomColor: '#EAB308',
  },
  eraserYellowBody: {
    width: 18,
    height: 42,
    backgroundColor: '#FACC15',
    borderWidth: 1,
    borderColor: '#EAB308',
    borderBottomWidth: 0,
    paddingLeft: 3,
  },
  eraserHighlightStrip: {
    width: 4,
    height: '100%',
    backgroundColor: '#FEF08A',
    opacity: 0.75,
  },
});
