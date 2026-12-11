import {
  DrawingObject,
  DrawingPoint,
  DrawingToolType,
} from '@/document/types';

export type DrawingCollabEvent =
  | {
      type: 'drawing_started';
      pageId: string;
      strokeId: string;
      userId: string;
      tool: DrawingToolType;
      color: string;
      strokeWidth: number;
      opacity: number;
      point: DrawingPoint;
      timestamp: number;
    }
  | {
      type: 'drawing_updated';
      pageId: string;
      strokeId: string;
      userId: string;
      points: DrawingPoint[];
      timestamp: number;
    }
  | {
      type: 'drawing_completed';
      pageId: string;
      strokeId: string;
      userId: string;
      element: DrawingObject;
      timestamp: number;
    }
  | {
      type: 'drawing_deleted';
      pageId: string;
      elementId: string;
      userId: string;
      timestamp: number;
    }
  | {
      type: 'drawing_undone';
      pageId: string;
      userId: string;
      timestamp: number;
    };

export type DrawingCollabListener = (event: DrawingCollabEvent) => void;

const listeners = new Set<DrawingCollabListener>();

export function subscribeDrawingCollabEvents(
  listener: DrawingCollabListener
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitDrawingCollabEvent(event: DrawingCollabEvent): void {
  for (const listener of listeners) {
    listener(event);
  }
}

export function canModifyDrawingElement(
  element: DrawingObject,
  currentUserId: string,
  allowEditOthers: boolean
): boolean {
  if (allowEditOthers) return true;
  const owner = element.content.userId;
  if (!owner) return true;
  return owner === currentUserId;
}
