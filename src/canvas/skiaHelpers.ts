import {
  FontSlant,
  FontWeight,
  Skia,
  SkParagraph,
  SkPath,
  TextAlign,
  TextDecoration,
} from '@shopify/react-native-skia';
import { Platform } from 'react-native';
import { hitTestAllObjects } from '@/document/layers';
import {
  DrawingPoint,
  PageObject,
  PaperPattern,
  TextFontId,
} from '@/document/types';

export function buildSmoothStrokePath(
  points: DrawingPoint[],
  scaleX: number = 1,
  scaleY: number = 1
): SkPath {
  const builder = Skia.PathBuilder.Make();
  if (points.length === 0) return builder.build();

  const first = points[0];
  builder.moveTo(first.x * scaleX, first.y * scaleY);

  if (points.length === 1) {
    builder.lineTo(first.x * scaleX + 0.5, first.y * scaleY + 0.5);
    return builder.build();
  }

  for (let i = 1; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = ((curr.x + next.x) / 2) * scaleX;
    const midY = ((curr.y + next.y) / 2) * scaleY;
    builder.quadTo(curr.x * scaleX, curr.y * scaleY, midX, midY);
  }

  const last = points[points.length - 1];
  builder.lineTo(last.x * scaleX, last.y * scaleY);
  return builder.build();
}

export function buildPaperPatternPath(
  pattern: PaperPattern,
  width: number,
  height: number
): SkPath | null {
  if (pattern === 'plain') return null;

  const builder = Skia.PathBuilder.Make();
  const step = Math.max(16, width / 18);

  if (pattern === 'lined') {
    for (let y = step * 1.5; y < height; y += step) {
      builder.moveTo(0, y);
      builder.lineTo(width, y);
    }
    return builder.build();
  }

  if (pattern === 'grid') {
    for (let y = step; y < height; y += step) {
      builder.moveTo(0, y);
      builder.lineTo(width, y);
    }
    for (let x = step; x < width; x += step) {
      builder.moveTo(x, 0);
      builder.lineTo(x, height);
    }
    return builder.build();
  }

  // 'dots'
  const dotRadius = Math.max(1, width / 540);
  for (let y = step; y < height; y += step) {
    for (let x = step; x < width; x += step) {
      builder.addCircle(x, y, dotRadius);
    }
  }
  return builder.build();
}

function resolveFontFamilies(fontId: TextFontId): string[] {
  switch (fontId) {
    case 'script':
      return Platform.select({
        ios: ['Snell Roundhand', 'Bradley Hand', 'Georgia'],
        android: ['cursive', 'serif'],
        default: ['cursive', 'serif'],
      });
    case 'handwriting':
      return Platform.select({
        ios: ['Bradley Hand', 'Chalkboard SE', 'Avenir Next'],
        android: ['casual', 'sans-serif'],
        default: ['sans-serif'],
      });
    case 'serif':
      return Platform.select({
        ios: ['Georgia', 'Times New Roman'],
        android: ['serif'],
        default: ['serif'],
      });
    case 'clean':
    default:
      return Platform.select({
        ios: ['Avenir Next', 'Helvetica Neue'],
        android: ['sans-serif'],
        default: ['sans-serif'],
      });
  }
}

export function buildSkiaParagraph(params: {
  text: string;
  fontId: TextFontId;
  fontSize: number;
  color: string;
  align: 'left' | 'center' | 'right';
  width: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  lineHeightMultiplier?: number;
}): SkParagraph {
  const textAlign =
    params.align === 'center'
      ? TextAlign.Center
      : params.align === 'right'
        ? TextAlign.Right
        : TextAlign.Left;

  const weight = params.bold
    ? FontWeight.Bold
    : params.fontId === 'serif' || params.fontId === 'script'
      ? FontWeight.SemiBold
      : FontWeight.Normal;
  const slant =
    params.italic || params.fontId === 'script'
      ? FontSlant.Italic
      : FontSlant.Upright;

  let decoration = TextDecoration.NoDecoration;
  if (params.underline) decoration |= TextDecoration.Underline;
  if (params.strikethrough) decoration |= TextDecoration.LineThrough;

  const builder = Skia.ParagraphBuilder.Make({
    textAlign,
    textStyle: {
      color: Skia.Color(params.color),
      fontFamilies: resolveFontFamilies(params.fontId),
      fontSize: Math.max(8, params.fontSize),
      heightMultiplier: params.lineHeightMultiplier ?? 1.28,
      decoration,
      decorationColor: Skia.Color(params.color),
      fontStyle: {
        weight,
        slant,
      },
    },
  });

  builder.addText(params.text || ' ');
  const paragraph = builder.build();
  paragraph.layout(Math.max(16, params.width));
  return paragraph;
}

export function buildEmojiParagraph(
  text: string,
  fontSize: number,
  width: number
): SkParagraph {
  const builder = Skia.ParagraphBuilder.Make({
    textAlign: TextAlign.Center,
    textStyle: {
      fontSize: Math.max(12, fontSize),
    },
  });
  builder.addText(text);
  const paragraph = builder.build();
  paragraph.layout(Math.max(16, width));
  return paragraph;
}

export function hitTestPageObjects(
  objects: PageObject[],
  logicalX: number,
  logicalY: number,
  hitPaddingLogical: number = 18
): PageObject | null {
  const hits = hitTestAllObjects(objects, logicalX, logicalY, hitPaddingLogical);
  return hits[0] ?? null;
}
