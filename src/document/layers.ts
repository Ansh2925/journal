import { getStickerById } from './stickers';
import { PageObject } from './types';

export function assignSequentialLayerOrder(
  orderedBottomToTop: PageObject[]
): PageObject[] {
  return orderedBottomToTop.map((obj, index) => ({
    ...obj,
    layerOrder: index + 1,
  }));
}

export function normalizeLayerOrder(objects: PageObject[]): PageObject[] {
  return assignSequentialLayerOrder(
    [...objects].sort((a, b) => a.layerOrder - b.layerOrder)
  );
}

export function getObjectsTopToBottom(objects: PageObject[]): PageObject[] {
  return [...objects].sort((a, b) => b.layerOrder - a.layerOrder);
}

export function moveObjectForward(
  objects: PageObject[],
  objectId: string
): PageObject[] {
  const sorted = normalizeLayerOrder(objects);
  const index = sorted.findIndex((o) => o.id === objectId);
  if (index === -1 || index === sorted.length - 1) return sorted;

  const next = [...sorted];
  const temp = next[index];
  next[index] = next[index + 1];
  next[index + 1] = temp;
  return assignSequentialLayerOrder(next);
}

export function moveObjectBackward(
  objects: PageObject[],
  objectId: string
): PageObject[] {
  const sorted = normalizeLayerOrder(objects);
  const index = sorted.findIndex((o) => o.id === objectId);
  if (index <= 0) return sorted;

  const next = [...sorted];
  const temp = next[index];
  next[index] = next[index - 1];
  next[index - 1] = temp;
  return assignSequentialLayerOrder(next);
}

export function moveObjectToFront(
  objects: PageObject[],
  objectId: string
): PageObject[] {
  const sorted = normalizeLayerOrder(objects);
  const target = sorted.find((o) => o.id === objectId);
  if (!target) return sorted;
  const rest = sorted.filter((o) => o.id !== objectId);
  return assignSequentialLayerOrder([...rest, target]);
}

export function moveObjectToBack(
  objects: PageObject[],
  objectId: string
): PageObject[] {
  const sorted = normalizeLayerOrder(objects);
  const target = sorted.find((o) => o.id === objectId);
  if (!target) return sorted;
  const rest = sorted.filter((o) => o.id !== objectId);
  return assignSequentialLayerOrder([target, ...rest]);
}

export function reorderObjectsByTopToBottomIds(
  objects: PageObject[],
  orderedIdsTopToBottom: string[]
): PageObject[] {
  const byId = new Map(objects.map((obj) => [obj.id, obj]));
  const total = orderedIdsTopToBottom.length;
  const reordered: PageObject[] = [];

  orderedIdsTopToBottom.forEach((id, idx) => {
    const obj = byId.get(id);
    if (obj) {
      reordered.push({ ...obj, layerOrder: total - idx });
      byId.delete(id);
    }
  });

  // Preserve any unexpected extras safely at the bottom
  for (const leftover of byId.values()) {
    reordered.push({ ...leftover, layerOrder: 0 });
  }

  return normalizeLayerOrder(reordered);
}

export function isObjectHit(
  obj: PageObject,
  logicalX: number,
  logicalY: number,
  hitPaddingLogical: number = 18
): boolean {
  if (
    obj.opacity <= 0.01 ||
    obj.dimensions.width <= 0 ||
    obj.dimensions.height <= 0
  ) {
    return false;
  }

  const dx = logicalX - obj.position.x;
  const dy = logicalY - obj.position.y;
  const cos = Math.cos(-obj.rotation);
  const sin = Math.sin(-obj.rotation);
  const localX = dx * cos - dy * sin;
  const localY = dx * sin + dy * cos;

  const halfW = obj.dimensions.width / 2 + hitPaddingLogical;
  const halfH = obj.dimensions.height / 2 + hitPaddingLogical;

  return Math.abs(localX) <= halfW && Math.abs(localY) <= halfH;
}

export function hitTestAllObjects(
  objects: PageObject[],
  logicalX: number,
  logicalY: number,
  hitPaddingLogical: number = 18
): PageObject[] {
  const sortedDesc = getObjectsTopToBottom(objects);
  return sortedDesc.filter((obj) =>
    isObjectHit(obj, logicalX, logicalY, hitPaddingLogical)
  );
}

function getBoundingRadius(obj: PageObject): { halfW: number; halfH: number } {
  const cos = Math.abs(Math.cos(obj.rotation));
  const sin = Math.abs(Math.sin(obj.rotation));
  const halfW = (obj.dimensions.width * cos + obj.dimensions.height * sin) / 2;
  const halfH = (obj.dimensions.width * sin + obj.dimensions.height * cos) / 2;
  return { halfW, halfH };
}

export function findOverlappingObjects(
  objects: PageObject[],
  targetId: string
): PageObject[] {
  const target = objects.find((o) => o.id === targetId);
  if (!target) return [];

  const a = getBoundingRadius(target);
  const aLeft = target.position.x - a.halfW;
  const aRight = target.position.x + a.halfW;
  const aTop = target.position.y - a.halfH;
  const aBottom = target.position.y + a.halfH;

  return getObjectsTopToBottom(objects).filter((other) => {
    if (other.opacity <= 0.01) return false;
    const b = getBoundingRadius(other);
    const bLeft = other.position.x - b.halfW;
    const bRight = other.position.x + b.halfW;
    const bTop = other.position.y - b.halfH;
    const bBottom = other.position.y + b.halfH;

    return aLeft <= bRight && aRight >= bLeft && aTop <= bBottom && aBottom >= bTop;
  });
}

export function getObjectDisplayLabel(obj: PageObject): string {
  if (obj.name && obj.name.trim().length > 0) {
    return obj.name.trim();
  }

  switch (obj.objectType) {
    case 'text': {
      const preview = obj.content.text.replace(/\s+/g, ' ').trim();
      return preview.length > 0 ? preview.slice(0, 26) : 'Text Note';
    }
    case 'photo':
      return obj.content.caption?.trim() || 'Photo';
    case 'sticker':
      return getStickerById(obj.content.stickerId)?.name ?? 'Sticker';
    case 'sticky_note': {
      const preview = obj.content.text.replace(/\s+/g, ' ').trim();
      return preview.length > 0 ? preview.slice(0, 24) : 'Sticky Note';
    }
    case 'drawing': {
      const count = obj.content.strokes.length;
      return `Drawing (${count} ${count === 1 ? 'stroke' : 'strokes'})`;
    }
    case 'decorative':
      return obj.content.label?.trim() || obj.content.variant.replace('_', ' ');
  }
}
