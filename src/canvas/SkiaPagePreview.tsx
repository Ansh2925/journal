import React from 'react';
import { JournalPage, LocalAsset } from '@/document/types';
import { SkiaPageCanvas } from './SkiaPageCanvas';
import { useSkiaImageMap } from './useSkiaImageMap';

interface SkiaPagePreviewProps {
  page: JournalPage;
  width: number;
  height: number;
  assetsById: Record<string, LocalAsset>;
}

export function SkiaPagePreview({
  page,
  width,
  height,
  assetsById,
}: SkiaPagePreviewProps) {
  const imagesByAssetId = useSkiaImageMap(page, assetsById);
  return (
    <SkiaPageCanvas
      page={page}
      width={width}
      height={height}
      imagesByAssetId={imagesByAssetId}
    />
  );
}
