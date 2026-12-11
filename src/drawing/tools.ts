import { DrawingToolType } from '@/document/types';

export interface DrawingToolConfig {
  id: DrawingToolType;
  label: string;
  widthMultiplier: number;
  opacity: number;
  smoothingFactor: number; // 0..1 (higher = smoother)
  pressureSensitivity: number; // 0..1
  blendMode: 'srcOver' | 'multiply';
  cap: 'round' | 'square';
  minWidth: number;
  maxWidth: number;
}

export const DRAWING_TOOLS: DrawingToolConfig[] = [
  {
    id: 'ballpoint',
    label: 'Ballpoint',
    widthMultiplier: 0.85,
    opacity: 1,
    smoothingFactor: 0.45,
    pressureSensitivity: 0.2,
    blendMode: 'srcOver',
    cap: 'round',
    minWidth: 1.5,
    maxWidth: 28,
  },
  {
    id: 'pencil',
    label: 'Pencil',
    widthMultiplier: 0.9,
    opacity: 0.76,
    smoothingFactor: 0.3,
    pressureSensitivity: 0.45,
    blendMode: 'srcOver',
    cap: 'round',
    minWidth: 1.5,
    maxWidth: 26,
  },
  {
    id: 'fountain',
    label: 'Fountain',
    widthMultiplier: 1.05,
    opacity: 1,
    smoothingFactor: 0.55,
    pressureSensitivity: 0.85,
    blendMode: 'srcOver',
    cap: 'round',
    minWidth: 2,
    maxWidth: 36,
  },
  {
    id: 'brush',
    label: 'Brush',
    widthMultiplier: 1.4,
    opacity: 0.92,
    smoothingFactor: 0.6,
    pressureSensitivity: 0.9,
    blendMode: 'srcOver',
    cap: 'round',
    minWidth: 3,
    maxWidth: 48,
  },
  {
    id: 'highlighter',
    label: 'Highlighter',
    widthMultiplier: 2.6,
    opacity: 0.36,
    smoothingFactor: 0.5,
    pressureSensitivity: 0.1,
    blendMode: 'multiply',
    cap: 'square',
    minWidth: 10,
    maxWidth: 72,
  },
  {
    id: 'marker',
    label: 'Marker',
    widthMultiplier: 1.7,
    opacity: 0.88,
    smoothingFactor: 0.45,
    pressureSensitivity: 0.3,
    blendMode: 'srcOver',
    cap: 'round',
    minWidth: 5,
    maxWidth: 56,
  },
];

export const STROKE_THICKNESS_PRESETS: { id: string; label: string; width: number }[] = [
  { id: 'xs', label: 'Extra Thin', width: 3 },
  { id: 'sm', label: 'Thin', width: 6 },
  { id: 'md', label: 'Medium', width: 10 },
  { id: 'lg', label: 'Thick', width: 16 },
  { id: 'xl', label: 'Extra Thick', width: 24 },
];

export const DRAWING_COLOR_PRESETS: { name: string; hex: string }[] = [
  { name: 'Purple', hex: '#9333EA' },
  { name: 'Pink', hex: '#EC4899' },
  { name: 'Blue', hex: '#38BDF8' },
  { name: 'Yellow-Green', hex: '#B8CA1E' },
  { name: 'Black', hex: '#1F1F1F' },
  { name: 'Red', hex: '#EF4444' },
  { name: 'Orange', hex: '#F97316' },
  { name: 'Green', hex: '#22C55E' },
  { name: 'Brown', hex: '#8B5E3C' },
  { name: 'White', hex: '#FFFFFF' },
];

export function getDrawingToolConfig(tool: DrawingToolType): DrawingToolConfig {
  return DRAWING_TOOLS.find((t) => t.id === tool) ?? DRAWING_TOOLS[0];
}

export function computeEffectiveStrokeWidth(
  tool: DrawingToolType,
  baseWidth: number,
  pressure: number = 0.5
): number {
  const cfg = getDrawingToolConfig(tool);
  const clampedPressure = Math.max(0.05, Math.min(1, pressure));
  const pressureScale =
    1 + (clampedPressure - 0.5) * 1.1 * cfg.pressureSensitivity;
  const raw = baseWidth * cfg.widthMultiplier * pressureScale;
  return Math.max(cfg.minWidth, Math.min(cfg.maxWidth, raw));
}
