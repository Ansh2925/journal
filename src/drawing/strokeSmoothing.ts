import { DrawingPoint, DrawingToolType } from '@/document/types';
import { computeEffectiveStrokeWidth, getDrawingToolConfig } from './tools';

export function smoothPointerPoints(
  points: DrawingPoint[],
  smoothingFactor: number
): DrawingPoint[] {
  if (points.length <= 2 || smoothingFactor <= 0) return points;

  const alpha = Math.max(0.15, Math.min(0.85, 1 - smoothingFactor * 0.6));
  const result: DrawingPoint[] = [points[0]];

  for (let i = 1; i < points.length - 1; i++) {
    const prev = result[result.length - 1];
    const curr = points[i];
    const pPrev = prev.pressure ?? 0.5;
    const pCurr = curr.pressure ?? 0.5;
    result.push({
      x: prev.x + alpha * (curr.x - prev.x),
      y: prev.y + alpha * (curr.y - prev.y),
      pressure: pPrev + 0.5 * (pCurr - pPrev),
    });
  }

  result.push(points[points.length - 1]);
  return result;
}

export function pointsToSmoothSvgPath(
  points: DrawingPoint[],
  scaleX: number = 1,
  scaleY: number = 1
): string {
  if (points.length === 0) return '';
  const p0 = points[0];
  let d = `M ${(p0.x * scaleX).toFixed(2)} ${(p0.y * scaleY).toFixed(2)}`;

  if (points.length === 1) {
    d += ` L ${(p0.x * scaleX + 0.5).toFixed(2)} ${(p0.y * scaleY + 0.5).toFixed(2)}`;
    return d;
  }

  for (let i = 1; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = (((curr.x + next.x) / 2) * scaleX).toFixed(2);
    const midY = (((curr.y + next.y) / 2) * scaleY).toFixed(2);
    d += ` Q ${(curr.x * scaleX).toFixed(2)} ${(curr.y * scaleY).toFixed(2)} ${midX} ${midY}`;
  }

  const last = points[points.length - 1];
  d += ` L ${(last.x * scaleX).toFixed(2)} ${(last.y * scaleY).toFixed(2)}`;
  return d;
}

export interface PressureStrokeSegment {
  d: string;
  strokeWidth: number;
}

/**
 * Splits a stroke into smooth pressure-modulated segments for tools with high pressure sensitivity
 * (fountain pen, brush pen). Non-pressure tools render as a single optimized path.
 */
export function buildPressureSegmentedPaths(
  points: DrawingPoint[],
  tool: DrawingToolType,
  baseStrokeWidth: number,
  scaleX: number = 1,
  scaleY: number = 1
): PressureStrokeSegment[] {
  if (points.length === 0) return [];
  const cfg = getDrawingToolConfig(tool);
  const avgScale = (scaleX + scaleY) / 2;

  if (cfg.pressureSensitivity < 0.5 || points.length < 4) {
    return [
      {
        d: pointsToSmoothSvgPath(points, scaleX, scaleY),
        strokeWidth: Math.max(
          1.2,
          computeEffectiveStrokeWidth(tool, baseStrokeWidth, 0.5) * avgScale
        ),
      },
    ];
  }

  const segments: PressureStrokeSegment[] = [];
  const chunkSize = 4;
  for (let i = 0; i < points.length - 1; i += chunkSize) {
    const slice = points.slice(i, Math.min(points.length, i + chunkSize + 1));
    if (slice.length < 2) continue;
    const avgPressure =
      slice.reduce((sum, pt) => sum + (pt.pressure ?? 0.5), 0) / slice.length;
    segments.push({
      d: pointsToSmoothSvgPath(slice, scaleX, scaleY),
      strokeWidth: Math.max(
        1.2,
        computeEffectiveStrokeWidth(tool, baseStrokeWidth, avgPressure) * avgScale
      ),
    });
  }
  return segments;
}
