import React, { useMemo } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import {
  fitTextToBox,
  TEXT_BOX_PAD_X,
  TEXT_BOX_PAD_Y,
} from '@/document/textLayout';
import { TextFontId, TextObject } from '@/document/types';

interface InlineTextEditorProps {
  object: TextObject;
  scale: number;
  onChangeText: (nextText: string) => void;
  onBlur: () => void;
}

function resolveNativeFontFamily(fontId: TextFontId): string | undefined {
  switch (fontId) {
    case 'script':
      return Platform.select({
        ios: 'Snell Roundhand',
        android: 'serif',
        default: 'serif',
      });
    case 'handwriting':
      return Platform.select({
        ios: 'Bradley Hand',
        android: 'sans-serif',
        default: 'sans-serif',
      });
    case 'serif':
      return Platform.select({
        ios: 'Georgia',
        android: 'serif',
        default: 'serif',
      });
    case 'clean':
    default:
      return undefined;
  }
}

export function InlineTextEditor({
  object,
  scale,
  onChangeText,
  onBlur,
}: InlineTextEditorProps) {
  const { content, position, dimensions, rotation } = object;

  const fit = useMemo(
    () => fitTextToBox(content, dimensions.width, dimensions.height),
    [content, dimensions.width, dimensions.height]
  );

  const w = dimensions.width * scale;
  const h = dimensions.height * scale;
  const left = position.x * scale - w / 2;
  const top = position.y * scale - h / 2;

  const textDecorationLine =
    content.underline && content.strikethrough
      ? 'underline line-through'
      : content.underline
        ? 'underline'
        : content.strikethrough
          ? 'line-through'
          : 'none';

  const fontSizePx = Math.max(8, fit.effectiveFontSize * scale);
  const lineHeightPx = Math.round(fontSizePx * fit.lineHeightMultiplier);

  return (
    <View
      style={[
        styles.container,
        {
          left,
          top,
          width: w,
          height: h,
          transform: [{ rotate: `${rotation}rad` }],
        },
      ]}
    >
      <TextInput
        value={content.text}
        onChangeText={onChangeText}
        onBlur={onBlur}
        autoFocus
        multiline
        scrollEnabled
        textAlignVertical="top"
        placeholder="Type here..."
        placeholderTextColor="rgba(111, 94, 80, 0.55)"
        selectionColor="#1E88E5"
        style={[
          styles.input,
          {
            paddingHorizontal: TEXT_BOX_PAD_X * scale,
            paddingVertical: TEXT_BOX_PAD_Y * scale,
            fontFamily: resolveNativeFontFamily(content.fontId),
            fontSize: fontSizePx,
            lineHeight: lineHeightPx,
            color: content.color,
            textAlign: content.align,
            fontWeight: content.bold
              ? '700'
              : content.fontId === 'serif' || content.fontId === 'script'
                ? '600'
                : '400',
            fontStyle:
              content.italic || content.fontId === 'script'
                ? 'italic'
                : 'normal',
            textDecorationLine,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    zIndex: 40,
  },
  input: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: 'transparent',
  },
});
