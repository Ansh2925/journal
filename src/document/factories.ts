import { COVER_PRESETS, LOGICAL_PAGE_DIMENSIONS, PAPER_BACKGROUNDS } from './constants';
import { getDecorativePresetById } from './decoratives';
import { getStickerById } from './stickers';
import { getTemplateById } from './templates';
import {
  CoverStyle,
  CoverType,
  DecorativeObject,
  DecorativeVariant,
  DrawingObject,
  DrawingPoint,
  DrawingStroke,
  DrawingToolType,
  Journal,
  JournalCollaborator,
  JournalPage,
  JournalPermissions,
  JournalTypeLabel,
  JournalUserRef,
  JournalVisibility,
  PageObject,
  PageType,
  PaperBackground,
  PhotoObject,
  StickerObject,
  StickyNoteObject,
  TextFontId,
  TextObject,
} from './types';

export function generateUuid(): string {
  const globalCrypto = (globalThis as { crypto?: { randomUUID?: () => string } })
    .crypto;
  if (typeof globalCrypto?.randomUUID === 'function') {
    return globalCrypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function generateId(_prefix: string): string {
  return generateUuid();
}

export function formatIsoDate(timestamp: number = Date.now()): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const DEFAULT_OWNER_PERMISSIONS: JournalPermissions = {
  canEdit: true,
  canRename: true,
  canChangeCover: true,
  canManageSharing: true,
  canDuplicate: true,
  canDelete: true,
};

export interface CreateJournalInput {
  title: string;
  subtitle?: string;
  journalType?: JournalTypeLabel;
  coverStyle?: CoverStyle;
  coverColor?: string;
  accentColor?: string;
  coverId?: string;
  coverType?: CoverType;
  coverImageUri?: string;
  defaultBackground?: PaperBackground;
  ownerId?: string;
  ownerName?: string;
  visibility?: JournalVisibility;
  shareCode?: string;
  isSharedWithMe?: boolean;
  sharedBy?: JournalUserRef;
  collaborators?: JournalCollaborator[];
  permissions?: JournalPermissions;
}

export function createJournal(input: CreateJournalInput): Journal {
  const now = Date.now();
  const defaultPreset = COVER_PRESETS[0];

  return {
    id: generateId('jrn'),
    title: input.title.trim() || 'My Diary',
    subtitle: input.subtitle?.trim() || undefined,
    journalType: input.journalType ?? 'Personal Diary',
    coverStyle: input.coverStyle ?? defaultPreset.coverStyle,
    coverColor: input.coverColor ?? defaultPreset.coverColor,
    accentColor: input.accentColor ?? defaultPreset.accentColor,
    coverId: input.coverId,
    coverType:
      input.coverType ??
      (input.coverId ? 'preset' : input.coverImageUri ? 'custom' : 'palette'),
    coverImageUri: input.coverImageUri,
    defaultBackground: input.defaultBackground ?? PAPER_BACKGROUNDS[0],
    pageIds: [],
    ownerId: input.ownerId ?? 'local-user',
    ownerName: input.ownerName ?? 'My Diary Profile',
    visibility: input.visibility ?? 'private',
    shareCode: input.shareCode,
    currentUserRole: input.isSharedWithMe ? undefined : 'owner',
    currentUserPermissions: input.isSharedWithMe
      ? undefined
      : { canEditOthers: true, canDeleteOthers: true },
    isSharedWithMe: input.isSharedWithMe ?? false,
    sharedBy: input.sharedBy,
    collaborators: input.collaborators ?? [],
    permissions: input.permissions ?? DEFAULT_OWNER_PERMISSIONS,
    createdAt: now,
    updatedAt: now,
  };
}

export interface CreatePageInput {
  journalId: string;
  orderIndex: number;
  title?: string;
  pageType?: PageType;
  background?: PaperBackground;
  templateId?: string;
  objects?: PageObject[];
}

export function createJournalPage(input: CreatePageInput): JournalPage {
  const now = Date.now();
  const template = input.templateId ? getTemplateById(input.templateId) : undefined;
  const objects = input.objects ?? (template ? template.createObjects() : []);

  return {
    schemaVersion: 1,
    id: generateId('page'),
    journalId: input.journalId,
    orderIndex: input.orderIndex,
    pageType: input.pageType ?? template?.pageType ?? 'freeform',
    title: input.title?.trim() || `Page ${input.orderIndex + 1}`,
    entryDate: formatIsoDate(now),
    background: input.background ?? template?.background ?? PAPER_BACKGROUNDS[0],
    dimensions: { ...LOGICAL_PAGE_DIMENSIONS },
    objects,
    createdAt: now,
    updatedAt: now,
  };
}

export function createTextObject(
  layerOrder: number,
  overrides?: Partial<TextObject['content']>
): TextObject {
  return {
    id: generateId('txt'),
    objectType: 'text',
    position: { x: 540, y: 420 },
    dimensions: { width: 680, height: 220 },
    rotation: 0,
    layerOrder,
    opacity: 1,
    content: {
      text: overrides?.text ?? 'Tap to write...',
      fontId: overrides?.fontId ?? 'handwriting',
      fontSize: overrides?.fontSize ?? 38,
      color: overrides?.color ?? '#3A2F28',
      align: overrides?.align ?? 'left',
      highlightColor: overrides?.highlightColor,
    },
  };
}

export function createStickyNoteObject(
  layerOrder: number,
  options?: {
    text?: string;
    noteColor?: string;
    textColor?: string;
    fontId?: TextFontId;
  }
): StickyNoteObject {
  return {
    id: generateId('note'),
    objectType: 'sticky_note',
    position: { x: 540, y: 740 },
    dimensions: { width: 360, height: 320 },
    rotation: -0.04,
    layerOrder,
    opacity: 1,
    content: {
      text: options?.text ?? 'A gentle note to remember...',
      noteColor: options?.noteColor ?? '#FCECA8',
      textColor: options?.textColor ?? '#4A3B2C',
      fontId: options?.fontId ?? 'handwriting',
      style: 'taped',
    },
  };
}

export function createStickerObject(
  stickerId: string,
  layerOrder: number,
  options?: {
    centerX?: number;
    centerY?: number;
    creatorId?: string;
  }
): StickerObject {
  const def = getStickerById(stickerId);
  const resolvedId = def?.id ?? stickerId;
  const width = def?.defaultWidth ?? 200;
  const height =
    def && def.sourceWidth > 0
      ? Math.round((width * def.sourceHeight) / def.sourceWidth)
      : def?.defaultHeight ?? 200;

  return {
    id: generateId('stk'),
    objectType: 'sticker',
    position: {
      x: options?.centerX ?? LOGICAL_PAGE_DIMENSIONS.width / 2,
      y: options?.centerY ?? LOGICAL_PAGE_DIMENSIONS.height / 2,
    },
    dimensions: {
      width,
      height,
    },
    rotation: 0,
    layerOrder,
    opacity: 1,
    content: {
      stickerId: resolvedId,
      assetPath: def?.assetPath,
      collectionId: def?.collectionId,
      creatorId: options?.creatorId ?? 'local_user',
      createdAt: Date.now(),
    },
  };
}

export function createPhotoObject(
  assetId: string,
  sourceWidth: number,
  sourceHeight: number,
  layerOrder: number,
  options?: { storagePath?: string }
): PhotoObject {
  const aspect = sourceHeight > 0 ? sourceWidth / sourceHeight : 1;
  const targetWidth = 460;
  const targetHeight = Math.max(240, Math.min(620, Math.round(targetWidth / aspect)));

  return {
    id: generateId('pic'),
    objectType: 'photo',
    position: { x: 540, y: 720 },
    dimensions: { width: targetWidth, height: targetHeight },
    rotation: -0.02,
    layerOrder,
    opacity: 1,
    content: {
      assetId,
      ...(options?.storagePath ? { storagePath: options.storagePath } : {}),
      sourceWidth,
      sourceHeight,
      crop: { x: 0, y: 0, width: 1, height: 1 },
      frameStyle: 'polaroid',
    },
  };
}

export function createDrawingObject(
  layerOrder: number,
  params: {
    centerX: number;
    centerY: number;
    width: number;
    height: number;
    strokes: DrawingStroke[];
    tool?: DrawingToolType;
    color?: string;
    strokeWidth?: number;
    opacity?: number;
    userId?: string;
  }
): DrawingObject {
  const safeWidth = Math.max(40, params.width);
  const safeHeight = Math.max(40, params.height);
  const primaryStroke = params.strokes[0];
  return {
    id: generateId('drw'),
    objectType: 'drawing',
    position: { x: params.centerX, y: params.centerY },
    dimensions: { width: safeWidth, height: safeHeight },
    rotation: 0,
    layerOrder,
    opacity: 1,
    content: {
      baseWidth: safeWidth,
      baseHeight: safeHeight,
      tool: params.tool ?? primaryStroke?.tool ?? 'ballpoint',
      color: params.color ?? primaryStroke?.color ?? '#1F1F1F',
      strokeWidth: params.strokeWidth ?? primaryStroke?.strokeWidth ?? 6,
      opacity: params.opacity ?? primaryStroke?.opacity ?? 1,
      userId: params.userId ?? 'local_user',
      createdAt: Date.now(),
      strokes: params.strokes,
    },
  };
}

export interface StrokeCreationMeta {
  strokeId?: string;
  tool?: DrawingToolType;
  opacity?: number;
  userId?: string;
}

export function createDrawingFromLogicalStroke(
  layerOrder: number,
  logicalPoints: DrawingPoint[],
  color: string,
  strokeWidth: number,
  meta?: StrokeCreationMeta
): DrawingObject {
  const pad = Math.max(16, strokeWidth * 2);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const pt of logicalPoints) {
    if (pt.x < minX) minX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y > maxY) maxY = pt.y;
  }

  minX -= pad;
  minY -= pad;
  maxX += pad;
  maxY += pad;

  const width = Math.max(40, maxX - minX);
  const height = Math.max(40, maxY - minY);
  const localPoints: DrawingPoint[] = logicalPoints.map((pt) => ({
    x: pt.x - minX,
    y: pt.y - minY,
    pressure: pt.pressure,
  }));

  return createDrawingObject(layerOrder, {
    centerX: minX + width / 2,
    centerY: minY + height / 2,
    width,
    height,
    tool: meta?.tool,
    color,
    strokeWidth,
    opacity: meta?.opacity,
    userId: meta?.userId,
    strokes: [
      {
        id: meta?.strokeId ?? generateId('str'),
        tool: meta?.tool,
        points: localPoints,
        color,
        strokeWidth,
        opacity: meta?.opacity,
      },
    ],
  });
}

export function appendLogicalStrokeToDrawing(
  existing: DrawingObject,
  logicalPoints: DrawingPoint[],
  color: string,
  strokeWidth: number,
  meta?: StrokeCreationMeta
): DrawingObject {
  const pad = Math.max(16, strokeWidth * 2);
  const oldLeft = existing.position.x - existing.dimensions.width / 2;
  const oldTop = existing.position.y - existing.dimensions.height / 2;
  const sx = existing.dimensions.width / Math.max(1, existing.content.baseWidth);
  const sy = existing.dimensions.height / Math.max(1, existing.content.baseHeight);

  // Convert existing strokes back into logical page space
  const existingLogicalStrokes: DrawingStroke[] = existing.content.strokes.map(
    (stroke) => ({
      ...stroke,
      points: stroke.points.map((pt) => ({
        x: oldLeft + pt.x * sx,
        y: oldTop + pt.y * sy,
        pressure: pt.pressure,
      })),
    })
  );

  const allStrokes: DrawingStroke[] = [
    ...existingLogicalStrokes,
    {
      id: meta?.strokeId ?? generateId('str'),
      tool: meta?.tool,
      points: logicalPoints,
      color,
      strokeWidth,
      opacity: meta?.opacity,
    },
  ];

  let minX = oldLeft;
  let minY = oldTop;
  let maxX = oldLeft + existing.dimensions.width;
  let maxY = oldTop + existing.dimensions.height;

  for (const pt of logicalPoints) {
    if (pt.x - pad < minX) minX = pt.x - pad;
    if (pt.y - pad < minY) minY = pt.y - pad;
    if (pt.x + pad > maxX) maxX = pt.x + pad;
    if (pt.y + pad > maxY) maxY = pt.y + pad;
  }

  const width = Math.max(40, maxX - minX);
  const height = Math.max(40, maxY - minY);

  return {
    ...existing,
    position: { x: minX + width / 2, y: minY + height / 2 },
    dimensions: { width, height },
    rotation: 0,
    content: {
      ...existing.content,
      baseWidth: width,
      baseHeight: height,
      strokes: allStrokes.map((stroke) => ({
        ...stroke,
        points: stroke.points.map((pt) => ({
          x: pt.x - minX,
          y: pt.y - minY,
          pressure: pt.pressure,
        })),
      })),
    },
  };
}

export function createDecorativeObject(
  layerOrder: number,
  presetIdOrVariant?: string | DecorativeVariant
): DecorativeObject {
  const preset = presetIdOrVariant ? getDecorativePresetById(presetIdOrVariant) : undefined;
  return {
    id: generateId('dec'),
    objectType: 'decorative',
    position: { x: 540, y: 520 },
    dimensions: {
      width: preset?.defaultWidth ?? 260,
      height: preset?.defaultHeight ?? 54,
    },
    rotation: preset?.variant === 'washi_tape' ? -0.06 : 0,
    layerOrder,
    opacity: 1,
    content: {
      variant: preset?.variant ?? 'washi_tape',
      primaryColor: preset?.primaryColor ?? '#EBB6BE',
      secondaryColor: preset?.secondaryColor ?? '#F7DDE1',
      label: preset?.label,
    },
  };
}

export function clonePageObject(source: PageObject, nextLayerOrder: number): PageObject {
  const cloned = JSON.parse(JSON.stringify(source)) as PageObject;
  return {
    ...cloned,
    id: generateId(source.objectType.slice(0, 3)),
    layerOrder: nextLayerOrder,
    position: {
      x: Math.min(LOGICAL_PAGE_DIMENSIONS.width - 80, source.position.x + 36),
      y: Math.min(LOGICAL_PAGE_DIMENSIONS.height - 80, source.position.y + 36),
    },
  };
}
