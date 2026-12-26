import { getTextFontDefinition } from '@/fonts/fontRegistry';
import { TextFontId, TextObjectContent } from './types';

export const MIN_FITTED_FONT_SIZE = 10;
export const TEXT_BOX_PAD_X = 14;
export const TEXT_BOX_PAD_Y = 10;

export type TextHeightMeasurer = (
  text: string,
  fontSize: number,
  maxWidth: number,
  lineHeightMultiplier: number
) => number;

export interface TextFitResult {
  displayText: string;
  effectiveFontSize: number;
  lineHeightMultiplier: number;
  paragraphSpacing: number;
  measuredHeight: number;
  wasScaledDown: boolean;
}

export function formatDisplayText(
  text: string,
  listMode?: 'none' | 'bullet'
): string {
  const safeText = text ?? '';
  if (listMode !== 'bullet') {
    return safeText;
  }
  return safeText
    .split('\n')
    .map((line) => {
      const trimmed = line.trimStart();
      if (trimmed.length === 0) return '• ';
      if (trimmed.startsWith('• ')) return line;
      return `• ${trimmed}`;
    })
    .join('\n');
}

function getCharWidthFactor(fontId: TextFontId, bold?: boolean): number {
  const def = getTextFontDefinition(fontId);
  let factor = def.charWidthFactor;
  if (bold && def.supportsBold) factor += 0.04;
  return factor;
}

export function estimateWrappedLineCount(
  text: string,
  fontSize: number,
  maxWidth: number,
  fontId: TextFontId,
  bold?: boolean
): { lines: number; maxWordWidth: number } {
  const avgCharWidth = Math.max(4, fontSize * getCharWidthFactor(fontId, bold));
  const safeMaxWidth = Math.max(avgCharWidth, maxWidth);
  const paragraphs = (text || ' ').split('\n');
  let totalLines = 0;
  let maxWordWidth = 0;

  for (const para of paragraphs) {
    if (para.length === 0) {
      totalLines += 1;
      continue;
    }

    const words = para.split(/(\s+)/).filter((part) => part.length > 0);
    let currentLineWidth = 0;
    let linesInPara = 1;

    for (const token of words) {
      const tokenWidth = token.length * avgCharWidth;
      const isWhitespace = /^\s+$/.test(token);

      if (!isWhitespace && tokenWidth > maxWordWidth) {
        maxWordWidth = tokenWidth;
      }

      if (currentLineWidth === 0) {
        if (isWhitespace) continue;
        if (tokenWidth > safeMaxWidth) {
          const wrappedChunks = Math.ceil(tokenWidth / safeMaxWidth);
          linesInPara += wrappedChunks - 1;
          currentLineWidth = tokenWidth % safeMaxWidth || safeMaxWidth;
        } else {
          currentLineWidth = tokenWidth;
        }
      } else if (currentLineWidth + tokenWidth <= safeMaxWidth) {
        currentLineWidth += tokenWidth;
      } else {
        linesInPara += 1;
        if (isWhitespace) {
          currentLineWidth = 0;
        } else if (tokenWidth > safeMaxWidth) {
          const wrappedChunks = Math.ceil(tokenWidth / safeMaxWidth);
          linesInPara += wrappedChunks - 1;
          currentLineWidth = tokenWidth % safeMaxWidth || safeMaxWidth;
        } else {
          currentLineWidth = tokenWidth;
        }
      }
    }

    totalLines += linesInPara;
  }

  return { lines: Math.max(1, totalLines), maxWordWidth };
}

export function estimateTextHeight(
  text: string,
  fontSize: number,
  maxWidth: number,
  lineHeightMultiplier: number,
  fontId: TextFontId,
  bold?: boolean,
  paragraphSpacing: number = 0
): number {
  const { lines } = estimateWrappedLineCount(
    text,
    fontSize,
    maxWidth,
    fontId,
    bold
  );
  const paraBreaks = Math.max(0, (text || '').split('\n').length - 1);
  return lines * fontSize * lineHeightMultiplier + paraBreaks * paragraphSpacing;
}

export function fitTextToBox(
  content: TextObjectContent,
  boxWidth: number,
  boxHeight: number,
  measureHeight?: TextHeightMeasurer
): TextFitResult {
  const displayText = formatDisplayText(content.text, content.listMode);
  const lineHeightMultiplier = content.lineHeightMultiplier ?? 1.28;
  const paragraphSpacing = content.paragraphSpacing ?? 0;
  const targetFontSize = Math.max(MIN_FITTED_FONT_SIZE, content.fontSize);

  const availableWidth = Math.max(20, boxWidth - TEXT_BOX_PAD_X * 2);
  const availableHeight = Math.max(16, boxHeight - TEXT_BOX_PAD_Y * 2);

  const measure = (fontSize: number): number => {
    if (measureHeight) {
      const h = measureHeight(
        displayText,
        fontSize,
        availableWidth,
        lineHeightMultiplier
      );
      const paraBreaks = Math.max(0, displayText.split('\n').length - 1);
      return h + paraBreaks * paragraphSpacing;
    }
    return estimateTextHeight(
      displayText,
      fontSize,
      availableWidth,
      lineHeightMultiplier,
      content.fontId,
      content.bold,
      paragraphSpacing
    );
  };

  // Also ensure single long words don't overflow horizontally if possible
  const checkFits = (fontSize: number): boolean => {
    const heightFits = measure(fontSize) <= availableHeight;
    if (!heightFits) return false;
    const { maxWordWidth } = estimateWrappedLineCount(
      displayText,
      fontSize,
      availableWidth,
      content.fontId,
      content.bold
    );
    return maxWordWidth <= availableWidth * 1.05 || fontSize <= MIN_FITTED_FONT_SIZE;
  };

  if (checkFits(targetFontSize)) {
    return {
      displayText,
      effectiveFontSize: targetFontSize,
      lineHeightMultiplier,
      paragraphSpacing,
      measuredHeight: measure(targetFontSize),
      wasScaledDown: false,
    };
  }

  let low = MIN_FITTED_FONT_SIZE;
  let high = targetFontSize;
  let best = MIN_FITTED_FONT_SIZE;

  for (let i = 0; i < 14; i++) {
    const mid = (low + high) / 2;
    if (checkFits(mid)) {
      best = mid;
      low = mid;
    } else {
      high = mid;
    }
    if (high - low < 0.4) break;
  }

  const fittedSize = Math.max(MIN_FITTED_FONT_SIZE, Math.floor(best * 2) / 2);

  return {
    displayText,
    effectiveFontSize: fittedSize,
    lineHeightMultiplier,
    paragraphSpacing,
    measuredHeight: measure(fittedSize),
    wasScaledDown: fittedSize < targetFontSize,
  };
}
