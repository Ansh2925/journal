import { Image } from 'expo-image';
import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { resolveJournalCoverSource } from '@/document/covers';
import { CoverType } from '@/document/types';

interface JournalCoverArtworkProps {
  coverId?: string | null;
  coverType?: CoverType | string | null;
  coverImageUri?: string | null;
  coverColor: string;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * Shared cover surface rendering either a bundled predefined cover, a custom
 * cover URI, or a solid palette background without duplicating asset resolution.
 */
export function JournalCoverArtwork({
  coverId,
  coverType,
  coverImageUri,
  coverColor,
  style,
  children,
}: JournalCoverArtworkProps) {
  const resolved = resolveJournalCoverSource({
    coverId,
    coverType,
    coverImageUri,
  });

  const backgroundColor =
    resolved.presetCover?.fallbackColor ?? coverColor;

  return (
    <View style={[{ backgroundColor }, style]}>
      {resolved.source ? (
        <Image
          source={resolved.source}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="memory-disk"
          decodeFormat="rgb"
          recyclingKey={
            resolved.presetCover?.id ?? coverImageUri ?? 'cover-art'
          }
          transition={120}
        />
      ) : null}
      {children}
    </View>
  );
}
