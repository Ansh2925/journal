import {
  Canvas,
  Line,
  Paragraph,
  Path,
  Rect,
  RoundedRect,
  SkImage,
  Transforms3d,
} from '@shopify/react-native-skia';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { DerivedValue, SharedValue } from 'react-native-reanimated';
import { DrawingToolType, JournalPage } from '@/document/types';
import { getDrawingToolConfig } from '@/drawing/tools';
import { useAppFonts } from '@/fonts/fontRegistry';
import { getTextColorForBackground } from '@/theme/diaryTheme';
import { SkiaObjectNode } from './SkiaObjectNode';
import { buildPaperPatternPath, buildSkiaParagraph } from './skiaHelpers';
import { getStickerCacheKey } from './useSkiaImageMap';

export interface LiveTextBoxOverride {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

export interface RemoteLiveStroke {
  strokeId: string;
  svgPath: string;
  color: string;
  strokeWidth: number;
  opacity: number;
  tool: DrawingToolType;
}

interface SkiaPageCanvasProps {
  page: JournalPage;
  width: number;
  height: number;
  imagesByAssetId: Record<string, SkImage>;
  selectedObjectId?: string | null;
  editingTextObjectId?: string | null;
  liveTextBoxOverride?: LiveTextBoxOverride | null;
  activeLiveTransform?: DerivedValue<Transforms3d>;
  liveStrokeSvgPath?: SharedValue<string>;
  liveStrokeColor?: string;
  liveStrokeWidth?: number;
  liveStrokeTool?: DrawingToolType;
  remoteLiveStrokes?: RemoteLiveStroke[];
}

export function SkiaPageCanvas({
  page,
  width,
  height,
  imagesByAssetId,
  selectedObjectId = null,
  editingTextObjectId = null,
  liveTextBoxOverride = null,
  activeLiveTransform,
  liveStrokeSvgPath,
  liveStrokeColor = '#3A2F28',
  liveStrokeWidth = 8,
  liveStrokeTool = 'ballpoint',
  remoteLiveStrokes = [],
}: SkiaPageCanvasProps) {
  const fontsReady = useAppFonts();
  const activeToolCfg = getDrawingToolConfig(liveStrokeTool);
  const scale = Math.min(
    width / page.dimensions.width,
    height / page.dimensions.height
  );

  const patternPath = useMemo(
    () => buildPaperPatternPath(page.background.pattern, width, height),
    [page.background.pattern, width, height]
  );

  const dateParagraph = useMemo(() => {
    if (!fontsReady) return null;
    const ink = getTextColorForBackground(page.background.color);
    return buildSkiaParagraph({
      text: page.entryDate,
      fontId: 'clean',
      fontSize: Math.max(9, 22 * scale),
      color: ink,
      align: 'left',
      width: width * 0.6,
    });
  }, [fontsReady, page.background.color, page.entryDate, scale, width]);

  const orderedObjects = useMemo(
    () => [...page.objects].sort((a, b) => a.layerOrder - b.layerOrder),
    [page.objects]
  );

  return (
    <View style={[styles.container, { width, height }]}>
      <Canvas style={{ width, height }}>
        {/* Base paper sheet */}
        <RoundedRect
          x={0}
          y={0}
          width={width}
          height={height}
          r={12}
          color={page.background.color}
        />

        {/* Subtle paper pattern (dots / grid / lined) */}
        {patternPath ? (
          <Path
            path={patternPath}
            color={page.background.patternColor}
            style={page.background.pattern === 'dots' ? 'fill' : 'stroke'}
            strokeWidth={1}
            opacity={0.7}
          />
        ) : null}

        {/* Subtle notebook margin line for lined paper */}
        {page.background.pattern === 'lined' ? (
          <Line
            p1={{ x: width * 0.11, y: 0 }}
            p2={{ x: width * 0.11, y: height }}
            color="#E3B5B5"
            strokeWidth={1}
            opacity={0.65}
          />
        ) : null}

        {/* Ordered page objects */}
        {orderedObjects.map((obj) => {
          const isResizingText =
            liveTextBoxOverride !== null &&
            liveTextBoxOverride.id === obj.id &&
            obj.objectType === 'text';

          const effectiveObject = isResizingText
            ? {
              ...obj,
              position: {
                x: liveTextBoxOverride.x,
                y: liveTextBoxOverride.y,
              },
              dimensions: {
                width: liveTextBoxOverride.width,
                height: liveTextBoxOverride.height,
              },
              rotation: liveTextBoxOverride.rotation,
            }
            : obj;

          return (
            <SkiaObjectNode
              key={obj.id}
              object={effectiveObject}
              scale={scale}
              skImage={
                obj.objectType === 'photo'
                  ? imagesByAssetId[obj.content.assetId]
                  : obj.objectType === 'sticker'
                    ? imagesByAssetId[getStickerCacheKey(obj.content.stickerId)]
                    : undefined
              }
              liveTransform={
                selectedObjectId === obj.id && !isResizingText
                  ? activeLiveTransform
                  : undefined
              }
              isEditingText={editingTextObjectId === obj.id}
            />
          );
        })}

        {/* Active in-progress remote collaboration strokes */}
        {remoteLiveStrokes.map((rs) => {
          const rCfg = getDrawingToolConfig(rs.tool);
          return (
            <Path
              key={rs.strokeId}
              path={rs.svgPath}
              color={rs.color}
              style="stroke"
              strokeWidth={Math.max(
                1.5,
                rs.strokeWidth * rCfg.widthMultiplier * scale
              )}
              strokeCap={rCfg.cap}
              strokeJoin="round"
              opacity={rs.opacity}
              blendMode={rCfg.blendMode}
            />
          );
        })}

        {/* Active in-progress drawing stroke */}
        {liveStrokeSvgPath ? (
          <Path
            path={liveStrokeSvgPath}
            color={liveStrokeColor}
            style="stroke"
            strokeWidth={Math.max(
              1.5,
              liveStrokeWidth * activeToolCfg.widthMultiplier * scale
            )}
            strokeCap={activeToolCfg.cap}
            strokeJoin="round"
            opacity={activeToolCfg.opacity}
            blendMode={activeToolCfg.blendMode}
          />
        ) : null}

        {/* Entry date header (always rendered above all page elements) */}
        {dateParagraph ? (
          <Paragraph
            paragraph={dateParagraph}
            x={width * 0.06}
            y={height * 0.025}
            width={width * 0.6}
            opacity={0.78}
          />
        ) : null}

        {/* Subtle inner paper border */}
        <Rect
          x={0.5}
          y={0.5}
          width={width - 1}
          height={height - 1}
          color="rgba(58, 40, 26, 0.08)"
          style="stroke"
          strokeWidth={1}
        />
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#FAF4E8',
    shadowColor: '#3A281A',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
});
