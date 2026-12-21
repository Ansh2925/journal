import React, {
  ComponentRef,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import { Platform, StyleSheet, TextInput } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import {
  fitTextToBox,
  TEXT_BOX_PAD_X,
  TEXT_BOX_PAD_Y,
} from '@/document/textLayout';
import { TextFontId, TextObject } from '@/document/types';

export interface InlineTextEditorHandle {
  focus: () => void;
  blur: () => void;
  isFocused: () => boolean;
}

interface InlineTextEditorProps {
  object: TextObject;
  scale: number;
  liveX: SharedValue<number>;
  liveY: SharedValue<number>;
  liveW: SharedValue<number>;
  liveH: SharedValue<number>;
  liveRotation: SharedValue<number>;
  onChangeText: (nextText: string) => void;
  onSubmitDone?: () => void;
  onBlur?: () => void;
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

export const InlineTextEditor = forwardRef<
  InlineTextEditorHandle,
  InlineTextEditorProps
>(function InlineTextEditor(
  {
    object,
    scale,
    liveX,
    liveY,
    liveW,
    liveH,
    liveRotation,
    onChangeText,
    onSubmitDone,
    onBlur,
  },
  ref
) {
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const { content, dimensions } = object;

  useImperativeHandle(ref, () => ({
    focus: () => {
      inputRef.current?.focus();
    },
    blur: () => {
      inputRef.current?.blur();
    },
    isFocused: () => Boolean(inputRef.current?.isFocused()),
  }));

  useEffect(() => {
    const handle = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(handle);
  }, [object.id]);

  const fit = useMemo(
    () => fitTextToBox(content, dimensions.width, dimensions.height),
    [content, dimensions.width, dimensions.height]
  );

  const animatedContainerStyle = useAnimatedStyle(() => {
    const w = liveW.get() * scale;
    const h = liveH.get() * scale;
    return {
      width: w,
      height: h,
      transform: [
        { translateX: liveX.get() * scale - w / 2 },
        { translateY: liveY.get() * scale - h / 2 },
        { rotate: `${liveRotation.get()}rad` },
      ],
    };
  }, [scale]);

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
    <Animated.View
      pointerEvents="auto"
      style={[styles.container, animatedContainerStyle]}
    >
      <TextInput
        ref={inputRef}
        value={content.text}
        onChangeText={onChangeText}
        onBlur={onBlur}
        onSubmitEditing={onSubmitDone}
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
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    top: 0,
    zIndex: 40,
    elevation: 6,
  },
  input: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: 'transparent',
  },
});
