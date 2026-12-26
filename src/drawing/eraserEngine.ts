import {
  DrawingObject,
  DrawingPoint,
  DrawingStroke,
  EraserMode,
  PageObject,
} from '@/document/types';
import { canModifyDrawingElement } from './collaboration';

function distToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function toLogicalPoints(obj: DrawingObject, stroke: DrawingStroke): DrawingPoint[] {
  const left = obj.position.x - obj.dimensions.width / 2;
  const top = obj.position.y - obj.dimensions.height / 2;
  const sx = obj.dimensions.width / Math.max(1, obj.content.baseWidth);
  const sy = obj.dimensions.height / Math.max(1, obj.content.baseHeight);
  const cos = Math.cos(obj.rotation);
  const sin = Math.sin(obj.rotation);

  return stroke.points.map((pt) => {
    const lx = left + pt.x * sx - obj.position.x;
    const ly = top + pt.y * sy - obj.position.y;
    return {
      x: obj.position.x + lx * cos - ly * sin,
      y: obj.position.y + lx * sin + ly * cos,
      pressure: pt.pressure,
    };
  });
}

function strokeHitsEraser(
  logicalPts: DrawingPoint[],
  ex: number,
  ey: number,
  radius: number
): boolean {
  if (logicalPts.length === 0) return false;
  if (logicalPts.length === 1) {
    return Math.hypot(ex - logicalPts[0].x, ey - logicalPts[0].y) <= radius;
  }
  for (let i = 0; i < logicalPts.length - 1; i++) {
    const a = logicalPts[i];
    const b = logicalPts[i + 1];
    if (distToSegment(ex, ey, a.x, a.y, b.x, b.y) <= radius) {
      return true;
    }
  }
  return false;
}

function splitStrokeByEraser(
  stroke: DrawingStroke,
  logicalPts: DrawingPoint[],
  ex: number,
  ey: number,
  radius: number
): DrawingStroke[] {
  const chunks: DrawingPoint[][] = [];
  let current: DrawingPoint[] = [];

  for (let i = 0; i < logicalPts.length; i++) {
    const pt = logicalPts[i];
    const d = Math.hypot(ex - pt.x, ey - pt.y);
    if (d <= radius) {
      if (current.length >= 2) {
        chunks.push(current);
      }
      current = [];
    } else {
      current.push(pt);
    }
  }
  if (current.length >= 2) {
    chunks.push(current);
  }

  return chunks.map((pts, idx) => ({
    ...stroke,
    id: stroke.id ? `${stroke.id}_seg${idx}` : undefined,
    points: pts,
  }));
}

function rebuildDrawingFromLogicalStrokes(
  template: DrawingObject,
  logicalStrokes: DrawingStroke[]
): DrawingObject | null {
  if (logicalStrokes.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxStrokeWidth = 4;

  for (const s of logicalStrokes) {
    maxStrokeWidth = Math.max(maxStrokeWidth, s.strokeWidth);
    for (const pt of s.points) {
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    }
  }

  const pad = Math.max(16, maxStrokeWidth * 1.5);
  minX -= pad;
  minY -= pad;
  maxX += pad;
  maxY += pad;

  const width = Math.max(40, maxX - minX);
  const height = Math.max(40, maxY - minY);

  return {
    ...template,
    position: { x: minX + width / 2, y: minY + height / 2 },
    dimensions: { width, height },
    rotation: 0,
    content: {
      ...template.content,
      baseWidth: width,
      baseHeight: height,
      strokes: logicalStrokes.map((s) => ({
        ...s,
        points: s.points.map((pt) => ({
          x: pt.x - minX,
          y: pt.y - minY,
          pressure: pt.pressure,
        })),
      })),
    },
  };
}

export interface EraseResult {
  objects: PageObject[];
  changed: boolean;
  modifiedDrawingIds: string[];
  deletedDrawingIds: string[];
}

/**
 * Erases drawing strokes or segments strictly on DrawingObjects (never touching text, photos, or stickers).
 */
export function eraseDrawingsAtPoint(params: {
  objects: PageObject[];
  logicalX: number;
  logicalY: number;
  radius: number;
  mode: EraserMode;
  currentUserId: string;
  allowEditOthers: boolean;
  lockedByOtherIds?: ReadonlySet<string>;
}): EraseResult {
  const {
    objects,
    logicalX,
    logicalY,
    radius,
    mode,
    currentUserId,
    allowEditOthers,
    lockedByOtherIds,
  } = params;

  let changed = false;
  const modifiedDrawingIds: string[] = [];
  const deletedDrawingIds: string[] = [];
  const nextObjects: PageObject[] = [];

  for (const obj of objects) {
    if (obj.objectType !== 'drawing' || obj.locked || lockedByOtherIds?.has(obj.id)) {
      nextObjects.push(obj);
      continue;
    }

    if (!canModifyDrawingElement(obj, currentUserId, allowEditOthers)) {
      nextObjects.push(obj);
      continue;
    }

    const effectiveRadius = Math.max(14, radius);
    const remainingLogicalStrokes: DrawingStroke[] = [];
    let objModified = false;

    for (const stroke of obj.content.strokes) {
      const logicalPts = toLogicalPoints(obj, stroke);
      const hits = strokeHitsEraser(
        logicalPts,
        logicalX,
        logicalY,
        effectiveRadius + stroke.strokeWidth / 2
      );

      if (!hits) {
        remainingLogicalStrokes.push({ ...stroke, points: logicalPts });
        continue;
      }

      objModified = true;
      changed = true;

      if (mode === 'pixel') {
        const split = splitStrokeByEraser(
          stroke,
          logicalPts,
          logicalX,
          logicalY,
          effectiveRadius + stroke.strokeWidth * 0.35
        );
        remainingLogicalStrokes.push(...split);
      }
      // In 'stroke' mode, matching stroke is dropped completely
    }

    if (!objModified) {
      nextObjects.push(obj);
      continue;
    }

    const rebuilt = rebuildDrawingFromLogicalStrokes(obj, remainingLogicalStrokes);
    if (rebuilt) {
      modifiedDrawingIds.push(obj.id);
      nextObjects.push(rebuilt);
    } else {
      deletedDrawingIds.push(obj.id);
    }
  }

  return {
    objects: nextObjects,
    changed,
    modifiedDrawingIds,
    deletedDrawingIds,
  };
}
