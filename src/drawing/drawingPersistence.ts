import {
  DrawingPoint,
  DrawingToolType,
  EraserMode,
  PageObject,
} from '@/document/types';
import {
  appendLogicalStrokeToDrawing,
  createDrawingFromLogicalStroke,
} from '@/document/factories';
import { useEditorStore } from '@/store/useEditorStore';
import { emitDrawingCollabEvent } from './collaboration';
import { eraseDrawingsAtPoint } from './eraserEngine';
import { smoothPointerPoints } from './strokeSmoothing';
import { getDrawingToolConfig } from './tools';

export interface FinalizeStrokeParams {
  pageId: string;
  strokeId: string;
  rawPoints: DrawingPoint[];
  tool: DrawingToolType;
  color: string;
  strokeWidth: number;
  userId: string;
  activeDrawingGroupId: string | null;
}

/**
 * Commits a finalized freehand stroke to Zustand (single undoable step, triggering debounced SQLite autosave)
 * and emits a `drawing_completed` collaboration event.
 */
export function commitCompletedStroke(
  params: FinalizeStrokeParams
): string | null {
  const store = useEditorStore.getState();
  const page = store.activePage;
  if (!page || params.rawPoints.length < 2) return null;

  const cfg = getDrawingToolConfig(params.tool);
  const smoothed = smoothPointerPoints(params.rawPoints, cfg.smoothingFactor);

  const existing = params.activeDrawingGroupId
    ? page.objects.find(
        (o) =>
          o.id === params.activeDrawingGroupId && o.objectType === 'drawing'
      )
    : undefined;

  if (existing && existing.objectType === 'drawing') {
    const updated = appendLogicalStrokeToDrawing(
      existing,
      smoothed,
      params.color,
      params.strokeWidth,
      {
        strokeId: params.strokeId,
        tool: params.tool,
        opacity: cfg.opacity,
        userId: params.userId,
      }
    );
    store.updateObject(existing.id, () => updated);
    emitDrawingCollabEvent({
      type: 'drawing_completed',
      pageId: params.pageId,
      strokeId: params.strokeId,
      userId: params.userId,
      element: updated,
      timestamp: Date.now(),
    });
    return existing.id;
  }

  const created = createDrawingFromLogicalStroke(
    page.objects.length + 1,
    smoothed,
    params.color,
    params.strokeWidth,
    {
      strokeId: params.strokeId,
      tool: params.tool,
      opacity: cfg.opacity,
      userId: params.userId,
    }
  );
  store.addObject(created);
  store.selectObject(null);

  emitDrawingCollabEvent({
    type: 'drawing_completed',
    pageId: params.pageId,
    strokeId: params.strokeId,
    userId: params.userId,
    element: created,
    timestamp: Date.now(),
  });
  return created.id;
}

export function applyEraserStep(params: {
  pageId: string;
  logicalX: number;
  logicalY: number;
  radius: number;
  mode: EraserMode;
  userId: string;
  allowEditOthers: boolean;
  lockedByOtherIds?: ReadonlySet<string>;
  onCheckpointBeforeErase?: () => void;
}): boolean {
  const store = useEditorStore.getState();
  const page = store.activePage;
  if (!page) return false;

  const result = eraseDrawingsAtPoint({
    objects: page.objects,
    logicalX: params.logicalX,
    logicalY: params.logicalY,
    radius: params.radius,
    mode: params.mode,
    currentUserId: params.userId,
    allowEditOthers: params.allowEditOthers,
    lockedByOtherIds: params.lockedByOtherIds,
  });

  if (!result.changed) return false;
  params.onCheckpointBeforeErase?.();
  store.replaceObjectsSilent(result.objects);

  for (const deletedId of result.deletedDrawingIds) {
    emitDrawingCollabEvent({
      type: 'drawing_deleted',
      pageId: params.pageId,
      elementId: deletedId,
      userId: params.userId,
      timestamp: Date.now(),
    });
  }
  return true;
}

export function clearAllUserDrawings(params: {
  pageId: string;
  userId: string;
  allowEditOthers: boolean;
  lockedByOtherIds?: ReadonlySet<string>;
}): void {
  const store = useEditorStore.getState();
  const page = store.activePage;
  if (!page) return;

  const remaining: PageObject[] = [];
  const removedIds: string[] = [];

  for (const obj of page.objects) {
    if (
      obj.objectType === 'drawing' &&
      !obj.locked &&
      !params.lockedByOtherIds?.has(obj.id)
    ) {
      const owner = obj.content.userId;
      if (params.allowEditOthers || !owner || owner === params.userId) {
        removedIds.push(obj.id);
        continue;
      }
    }
    remaining.push(obj);
  }

  if (removedIds.length === 0) return;
  store.replaceObjectsWithHistory(remaining);
  for (const id of removedIds) {
    emitDrawingCollabEvent({
      type: 'drawing_deleted',
      pageId: params.pageId,
      elementId: id,
      userId: params.userId,
      timestamp: Date.now(),
    });
  }
}
