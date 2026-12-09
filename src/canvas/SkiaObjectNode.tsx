import {
  Circle,
  Group,
  Image as SkiaImageView,
  Line,
  Paragraph,
  Path,
  RoundedRect,
  Shadow,
  Skia,
  SkImage,
  Transforms3d,
} from '@shopify/react-native-skia';
import React, { useMemo } from 'react';
import { DerivedValue } from 'react-native-reanimated';
import { getStickerById } from '@/document/stickers';
import {
  fitTextToBox,
  TEXT_BOX_PAD_X,
  TEXT_BOX_PAD_Y,
} from '@/document/textLayout';
import { PageObject } from '@/document/types';
import {
  buildEmojiParagraph,
  buildSkiaParagraph,
  buildSmoothStrokePath,
} from './skiaHelpers';

interface SkiaObjectNodeProps {
  object: PageObject;
  scale: number;
  skImage?: SkImage;
  liveTransform?: DerivedValue<Transforms3d>;
  isEditingText?: boolean;
}

function renderTextContent(
  object: Extract<PageObject, { objectType: 'text' }>,
  w: number,
  h: number,
  scale: number,
  isEditingText: boolean
) {
  const padX = TEXT_BOX_PAD_X * scale;
  const padY = TEXT_BOX_PAD_Y * scale;

  const fit = fitTextToBox(
    object.content,
    object.dimensions.width,
    object.dimensions.height,
    (text, fontSize, maxWidth, lineHeightMultiplier) => {
      const measured = buildSkiaParagraph({
        text,
        fontId: object.content.fontId,
        fontSize,
        color: object.content.color,
        align: object.content.align,
        width: maxWidth,
        bold: object.content.bold,
        italic: object.content.italic,
        underline: object.content.underline,
        strikethrough: object.content.strikethrough,
        lineHeightMultiplier,
      });
      return measured.getHeight();
    }
  );

  const paragraph = isEditingText
    ? null
    : buildSkiaParagraph({
        text: fit.displayText,
        fontId: object.content.fontId,
        fontSize: fit.effectiveFontSize * scale,
        color: object.content.color,
        align: object.content.align,
        width: Math.max(20, w - padX * 2),
        bold: object.content.bold,
        italic: object.content.italic,
        underline: object.content.underline,
        strikethrough: object.content.strikethrough,
        lineHeightMultiplier: fit.lineHeightMultiplier,
      });

  const clipRect = Skia.XYWHRect(-w / 2, -h / 2, w, h);

  return (
    <Group clip={clipRect}>
      {object.content.highlightColor ? (
        <RoundedRect
          x={-w / 2}
          y={-h / 2}
          width={w}
          height={h}
          r={8 * scale}
          color={object.content.highlightColor}
        />
      ) : null}
      {paragraph ? (
        <Paragraph
          paragraph={paragraph}
          x={-w / 2 + padX}
          y={-h / 2 + padY}
          width={Math.max(20, w - padX * 2)}
        />
      ) : null}
    </Group>
  );
}

function renderStickyNoteContent(
  object: Extract<PageObject, { objectType: 'sticky_note' }>,
  w: number,
  h: number,
  scale: number
) {
  const pad = 22 * scale;
  const paragraph = buildSkiaParagraph({
    text: object.content.text,
    fontId: object.content.fontId,
    fontSize: 30 * scale,
    color: object.content.textColor,
    align: 'left',
    width: Math.max(20, w - pad * 2),
  });

  const foldSize = 24 * scale;
  const foldBuilder = Skia.PathBuilder.Make();
  foldBuilder.moveTo(w / 2 - foldSize, h / 2);
  foldBuilder.lineTo(w / 2, h / 2 - foldSize);
  foldBuilder.lineTo(w / 2 - foldSize, h / 2 - foldSize);
  foldBuilder.close();
  const foldPath = foldBuilder.build();

  return (
    <Group>
      <RoundedRect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        r={8 * scale}
        color={object.content.noteColor}
      >
        <Shadow
          dx={0}
          dy={6 * scale}
          blur={12 * scale}
          color="rgba(58, 40, 26, 0.16)"
        />
      </RoundedRect>

      {/* Subtle folded corner */}
      <Path path={foldPath} color="rgba(58, 40, 26, 0.12)" />

      {/* Top washi tape strip */}
      {object.content.style === 'taped' ? (
        <RoundedRect
          x={-w * 0.22}
          y={-h / 2 - 10 * scale}
          width={w * 0.44}
          height={22 * scale}
          r={3 * scale}
          color="rgba(232, 198, 178, 0.85)"
        />
      ) : null}

      <Paragraph
        paragraph={paragraph}
        x={-w / 2 + pad}
        y={-h / 2 + pad}
        width={Math.max(20, w - pad * 2)}
      />
    </Group>
  );
}

function renderStickerContent(
  object: Extract<PageObject, { objectType: 'sticker' }>,
  w: number,
  h: number,
  scale: number
) {
  const sticker = getStickerById(object.content.stickerId);
  const emoji = sticker?.emoji ?? '✨';
  const badgeColor = sticker?.badgeColor ?? '#FFF9EE';
  const cornerRadius = Math.min(w, h) * 0.28;
  const emojiSize = Math.min(w, h) * 0.56;
  const paragraph = buildEmojiParagraph(emoji, emojiSize, w);
  const pHeight = paragraph.getHeight();

  return (
    <Group transform={object.content.flipX ? [{ scaleX: -1 }] : undefined}>
      <RoundedRect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        r={cornerRadius}
        color="#FFFFFF"
      >
        <Shadow
          dx={0}
          dy={5 * scale}
          blur={10 * scale}
          color="rgba(58, 40, 26, 0.16)"
        />
      </RoundedRect>
      <RoundedRect
        x={-w / 2 + 5 * scale}
        y={-h / 2 + 5 * scale}
        width={Math.max(8, w - 10 * scale)}
        height={Math.max(8, h - 10 * scale)}
        r={Math.max(4, cornerRadius - 4 * scale)}
        color={badgeColor}
      />
      <Paragraph
        paragraph={paragraph}
        x={-w / 2}
        y={-pHeight / 2}
        width={w}
      />
    </Group>
  );
}

function renderPhotoContent(
  object: Extract<PageObject, { objectType: 'photo' }>,
  w: number,
  h: number,
  scale: number,
  skImage?: SkImage
) {
  const frameStyle = object.content.frameStyle;
  const isPolaroid = frameStyle === 'polaroid';
  const pad = isPolaroid ? 14 * scale : 0;
  const bottomPad = isPolaroid ? 42 * scale : 0;
  const imgX = -w / 2 + pad;
  const imgY = -h / 2 + pad;
  const imgW = Math.max(12, w - pad * 2);
  const imgH = Math.max(12, h - pad - bottomPad);
  const frameRadius =
    frameStyle === 'rounded'
      ? 24 * scale
      : isPolaroid
        ? 8 * scale
        : 4 * scale;

  const clipRRect = Skia.RRectXY(
    Skia.XYWHRect(imgX, imgY, imgW, imgH),
    frameStyle === 'rounded' ? 24 * scale : 4 * scale,
    frameStyle === 'rounded' ? 24 * scale : 4 * scale
  );

  const captionParagraph =
    isPolaroid && object.content.caption
      ? buildSkiaParagraph({
          text: object.content.caption,
          fontId: 'handwriting',
          fontSize: 20 * scale,
          color: '#5A4D45',
          align: 'center',
          width: imgW,
        })
      : null;

  return (
    <Group>
      <RoundedRect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        r={frameRadius}
        color={isPolaroid ? '#FFFDF9' : '#EDE4D6'}
      >
        <Shadow
          dx={0}
          dy={7 * scale}
          blur={14 * scale}
          color="rgba(58, 40, 26, 0.2)"
        />
      </RoundedRect>

      {skImage ? (
        <Group clip={clipRRect}>
          <SkiaImageView
            image={skImage}
            x={imgX}
            y={imgY}
            width={imgW}
            height={imgH}
            fit="cover"
          />
        </Group>
      ) : (
        <RoundedRect
          x={imgX}
          y={imgY}
          width={imgW}
          height={imgH}
          r={4 * scale}
          color="#E8DEC9"
        />
      )}

      {frameStyle === 'taped' ? (
        <RoundedRect
          x={-w * 0.2}
          y={-h / 2 - 10 * scale}
          width={w * 0.4}
          height={22 * scale}
          r={3 * scale}
          color="rgba(232, 198, 178, 0.86)"
        />
      ) : null}

      {captionParagraph ? (
        <Paragraph
          paragraph={captionParagraph}
          x={imgX}
          y={imgY + imgH + 8 * scale}
          width={imgW}
        />
      ) : null}
    </Group>
  );
}

function renderDrawingContent(
  object: Extract<PageObject, { objectType: 'drawing' }>,
  w: number,
  h: number
) {
  const sx = w / Math.max(1, object.content.baseWidth);
  const sy = h / Math.max(1, object.content.baseHeight);
  const avgScale = (sx + sy) / 2;

  return (
    <Group transform={[{ translateX: -w / 2 }, { translateY: -h / 2 }]}>
      {object.content.strokes.map((stroke, idx) => {
        const path = buildSmoothStrokePath(stroke.points, sx, sy);
        return (
          <Path
            key={`${object.id}-s-${idx}`}
            path={path}
            color={stroke.color}
            style="stroke"
            strokeWidth={Math.max(1.5, stroke.strokeWidth * avgScale)}
            strokeCap="round"
            strokeJoin="round"
          />
        );
      })}
    </Group>
  );
}

function renderDecorativeContent(
  object: Extract<PageObject, { objectType: 'decorative' }>,
  w: number,
  h: number,
  scale: number
) {
  const { variant, primaryColor, secondaryColor, label } = object.content;

  if (variant === 'washi_tape') {
    const stripeCount = 6;
    const stripeWidth = w / (stripeCount * 2);
    return (
      <Group>
        <RoundedRect
          x={-w / 2}
          y={-h / 2}
          width={w}
          height={h}
          r={4 * scale}
          color={primaryColor}
          opacity={0.86}
        >
          <Shadow
            dx={0}
            dy={2 * scale}
            blur={4 * scale}
            color="rgba(58, 40, 26, 0.12)"
          />
        </RoundedRect>
        {secondaryColor
          ? Array.from({ length: stripeCount }).map((_, i) => (
              <RoundedRect
                key={i}
                x={-w / 2 + i * stripeWidth * 2 + stripeWidth * 0.3}
                y={-h / 2}
                width={stripeWidth * 0.8}
                height={h}
                r={1}
                color={secondaryColor}
                opacity={0.55}
              />
            ))
          : null}
      </Group>
    );
  }

  if (variant === 'ribbon_banner') {
    const bannerLabel = buildSkiaParagraph({
      text: label || 'Memory',
      fontId: 'serif',
      fontSize: 28 * scale,
      color: '#4A3B2C',
      align: 'center',
      width: w - 24 * scale,
    });
    const textH = bannerLabel.getHeight();
    return (
      <Group>
        <RoundedRect
          x={-w / 2}
          y={-h / 2}
          width={w}
          height={h}
          r={10 * scale}
          color={primaryColor}
        >
          <Shadow
            dx={0}
            dy={4 * scale}
            blur={8 * scale}
            color="rgba(58, 40, 26, 0.14)"
          />
        </RoundedRect>
        <RoundedRect
          x={-w / 2 + 6 * scale}
          y={-h / 2 + 6 * scale}
          width={Math.max(8, w - 12 * scale)}
          height={Math.max(8, h - 12 * scale)}
          r={7 * scale}
          color={secondaryColor ?? '#C8A97E'}
          style="stroke"
          strokeWidth={1.8 * scale}
        />
        <Paragraph
          paragraph={bannerLabel}
          x={-w / 2 + 12 * scale}
          y={-textH / 2}
          width={w - 24 * scale}
        />
      </Group>
    );
  }

  if (variant === 'wax_seal') {
    const r = Math.min(w, h) / 2;
    return (
      <Group>
        <Circle cx={0} cy={0} r={r} color={primaryColor}>
          <Shadow
            dx={0}
            dy={5 * scale}
            blur={10 * scale}
            color="rgba(58, 40, 26, 0.24)"
          />
        </Circle>
        <Circle
          cx={0}
          cy={0}
          r={r * 0.72}
          color={secondaryColor ?? '#E8A893'}
          style="stroke"
          strokeWidth={2.5 * scale}
        />
        <Circle cx={0} cy={0} r={r * 0.2} color={secondaryColor ?? '#E8A893'} />
      </Group>
    );
  }

  if (variant === 'paper_clip') {
    const clipBuilder = Skia.PathBuilder.Make();
    const rx = w * 0.34;
    const ry = h * 0.44;
    clipBuilder.moveTo(-rx * 0.4, -ry * 0.55);
    clipBuilder.lineTo(-rx * 0.4, ry * 0.65);
    clipBuilder.arcToOval(
      Skia.XYWHRect(-rx * 0.4, ry * 0.35, rx * 1.1, ry * 0.6),
      180,
      -180,
      false
    );
    clipBuilder.lineTo(rx * 0.7, -ry * 0.65);
    clipBuilder.arcToOval(
      Skia.XYWHRect(-rx * 0.7, -ry * 0.95, rx * 1.4, ry * 0.65),
      0,
      -180,
      false
    );
    clipBuilder.lineTo(-rx * 0.7, ry * 0.45);
    const clipPath = clipBuilder.build();
    return (
      <Path
        path={clipPath}
        color={primaryColor}
        style="stroke"
        strokeWidth={Math.max(2, 5 * scale)}
        strokeCap="round"
        strokeJoin="round"
      />
    );
  }

  // 'divider_line'
  return (
    <Group>
      <Line
        p1={{ x: -w / 2, y: 0 }}
        p2={{ x: -18 * scale, y: 0 }}
        color={primaryColor}
        strokeWidth={2.4 * scale}
        strokeCap="round"
      />
      <Circle cx={0} cy={0} r={6 * scale} color={secondaryColor ?? primaryColor} />
      <Line
        p1={{ x: 18 * scale, y: 0 }}
        p2={{ x: w / 2, y: 0 }}
        color={primaryColor}
        strokeWidth={2.4 * scale}
        strokeCap="round"
      />
    </Group>
  );
}

export const SkiaObjectNode = React.memo(function SkiaObjectNode({
  object,
  scale,
  skImage,
  liveTransform,
  isEditingText = false,
}: SkiaObjectNodeProps) {
  const w = Math.max(16, object.dimensions.width * scale);
  const h = Math.max(16, object.dimensions.height * scale);

  const staticTransform = useMemo<Transforms3d>(
    () => [
      { translateX: object.position.x * scale },
      { translateY: object.position.y * scale },
      { rotate: object.rotation },
    ],
    [object.position.x, object.position.y, object.rotation, scale]
  );

  const renderedInner = useMemo(() => {
    switch (object.objectType) {
      case 'text':
        return renderTextContent(object, w, h, scale, isEditingText);
      case 'sticky_note':
        return renderStickyNoteContent(object, w, h, scale);
      case 'sticker':
        return renderStickerContent(object, w, h, scale);
      case 'photo':
        return renderPhotoContent(object, w, h, scale, skImage);
      case 'drawing':
        return renderDrawingContent(object, w, h);
      case 'decorative':
        return renderDecorativeContent(object, w, h, scale);
    }
  }, [object, w, h, scale, skImage, isEditingText]);

  return (
    <Group
      transform={liveTransform ?? staticTransform}
      opacity={object.opacity}
    >
      {renderedInner}
    </Group>
  );
});
