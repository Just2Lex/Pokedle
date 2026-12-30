export interface SilhouetteBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SilhouetteFocusPoint {
  x: number;
  y: number;
}

export interface SilhouetteGridCell {
  row: number;
  column: number;
  focus: SilhouetteFocusPoint;
}

export interface SilhouetteViewportCrop {
  left: number;
  top: number;
  width: number;
  height: number;
  zoom: number;
  focus: SilhouetteFocusPoint;
}

export interface SafeSilhouetteRasterCrop {
  canvasWidth: number;
  canvasHeight: number;
  sourceLeft: number;
  sourceTop: number;
  sourceWidth: number;
  sourceHeight: number;
  destinationLeft: number;
  destinationTop: number;
}

export const SILHOUETTE_OUTPUT_WIDTH = 960;
export const SILHOUETTE_OUTPUT_HEIGHT = 960;
export const SILHOUETTE_OUTPUT_ASPECT = 1;

const GRID_SIZE = 3;
const INITIAL_ZOOM = 3;
const FULL_REVEAL_MISSES = 12;
const ALPHA_THRESHOLD = 12;
const NON_CENTER_CELL_INDICES = [0, 1, 2, 3, 5, 6, 7, 8] as const;

function clampAttempts(attempts: number): number {
  return Number.isFinite(attempts)
    ? Math.min(FULL_REVEAL_MISSES, Math.max(0, Math.floor(attempts)))
    : 0;
}

function hashSeed(seed: string): number {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

function getFullViewportSize(bounds: SilhouetteBounds, aspectRatio: number) {
  const safeAspect = Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : SILHOUETTE_OUTPUT_ASPECT;
  const width = Math.max(bounds.width, bounds.height * safeAspect);
  return { width, height: width / safeAspect };
}

/**
 * Converts a floating-point camera crop into a bounded integer canvas and a
 * source rectangle that is guaranteed to remain inside the original image.
 * Pixels outside the source are represented by transparent canvas padding.
 */
export function getSafeSilhouetteRasterCrop(
  crop: Pick<SilhouetteViewportCrop, "left" | "top" | "width" | "height">,
  sourceWidth: number,
  sourceHeight: number,
): SafeSilhouetteRasterCrop {
  if (!Number.isInteger(sourceWidth) || !Number.isInteger(sourceHeight) || sourceWidth < 1 || sourceHeight < 1) {
    throw new Error("Silhouette source dimensions must be positive integers.");
  }
  if (![crop.left, crop.top, crop.width, crop.height].every(Number.isFinite) || crop.width <= 0 || crop.height <= 0) {
    throw new Error("Silhouette crop must contain finite coordinates and positive dimensions.");
  }

  const cropLeft = Math.floor(crop.left);
  const cropTop = Math.floor(crop.top);
  const cropRight = Math.ceil(crop.left + crop.width);
  const cropBottom = Math.ceil(crop.top + crop.height);
  const canvasWidth = Math.max(1, cropRight - cropLeft);
  const canvasHeight = Math.max(1, cropBottom - cropTop);

  const sourceLeft = Math.min(sourceWidth, Math.max(0, cropLeft));
  const sourceTop = Math.min(sourceHeight, Math.max(0, cropTop));
  const sourceRight = Math.min(sourceWidth, Math.max(0, cropRight));
  const sourceBottom = Math.min(sourceHeight, Math.max(0, cropBottom));
  const clippedWidth = Math.max(0, sourceRight - sourceLeft);
  const clippedHeight = Math.max(0, sourceBottom - sourceTop);

  return {
    canvasWidth,
    canvasHeight,
    sourceLeft,
    sourceTop,
    sourceWidth: clippedWidth,
    sourceHeight: clippedHeight,
    destinationLeft: Math.max(0, sourceLeft - cropLeft),
    destinationTop: Math.max(0, sourceTop - cropTop),
  };
}

/** Starts at a 3x close-up and reaches the full Pokémon after twelve misses. */
export function getSilhouetteZoom(incorrectAttempts: number, solved = false): number {
  if (solved) return 1;
  const progress = clampAttempts(incorrectAttempts) / FULL_REVEAL_MISSES;
  return INITIAL_ZOOM - (INITIAL_ZOOM - 1) * progress;
}

/** Finds visible artwork bounds from alpha, excluding transparent canvas padding. */
export function getSilhouetteContentBounds(
  alpha: Uint8Array,
  sourceWidth: number,
  sourceHeight: number,
): SilhouetteBounds {
  if (!Number.isInteger(sourceWidth) || !Number.isInteger(sourceHeight) || sourceWidth < 1 || sourceHeight < 1) {
    throw new Error("Silhouette dimensions must be positive integers.");
  }
  if (alpha.length !== sourceWidth * sourceHeight) {
    throw new Error("Silhouette alpha mask does not match image dimensions.");
  }

  let minX = sourceWidth;
  let minY = sourceHeight;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < sourceHeight; y += 1) {
    const row = y * sourceWidth;
    for (let x = 0; x < sourceWidth; x += 1) {
      if (alpha[row + x] <= ALPHA_THRESHOLD) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }

  // Empty or malformed alpha masks should show the full canvas instead of a black tile.
  if (maxX < minX || maxY < minY) {
    return { left: 0, top: 0, width: sourceWidth, height: sourceHeight };
  }

  return {
    left: minX,
    top: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}


/**
 * Picks one of the eight outer cells in a 3x3 grid. The seed keeps the selected
 * cell identical for everyone playing the same daily puzzle. The camera focus
 * is moved to the nearest silhouette contour pixel to that cell's centre, so a
 * mostly empty corner still reveals an actual part of the Pokémon and a tile
 * inside the body shows its outline rather than a featureless solid patch.
 */
export function getSilhouetteGridCell(
  alpha: Uint8Array,
  sourceWidth: number,
  sourceHeight: number,
  bounds: SilhouetteBounds,
  seed: string,
  aspectRatio = SILHOUETTE_OUTPUT_ASPECT,
): SilhouetteGridCell {
  if (alpha.length !== sourceWidth * sourceHeight) {
    throw new Error("Silhouette alpha mask does not match image dimensions.");
  }

  const full = getFullViewportSize(bounds, aspectRatio);
  const fullLeft = bounds.left + bounds.width / 2 - full.width / 2;
  const fullTop = bounds.top + bounds.height / 2 - full.height / 2;
  const selectedIndex = NON_CENTER_CELL_INDICES[hashSeed(seed) % NON_CENTER_CELL_INDICES.length];
  const row = Math.floor(selectedIndex / GRID_SIZE);
  const column = selectedIndex % GRID_SIZE;
  const tileWidth = full.width / GRID_SIZE;
  const tileHeight = full.height / GRID_SIZE;
  const tileCenterX = fullLeft + (column + 0.5) * tileWidth;
  const tileCenterY = fullTop + (row + 0.5) * tileHeight;

  let nearestBoundaryDistance = Number.POSITIVE_INFINITY;
  let nearestPixelDistance = Number.POSITIVE_INFINITY;
  let boundaryFocusX = tileCenterX;
  let boundaryFocusY = tileCenterY;
  let fallbackFocusX = tileCenterX;
  let fallbackFocusY = tileCenterY;
  const startX = Math.max(0, Math.floor(bounds.left));
  const endX = Math.min(sourceWidth - 1, Math.ceil(bounds.left + bounds.width) - 1);
  const startY = Math.max(0, Math.floor(bounds.top));
  const endY = Math.min(sourceHeight - 1, Math.ceil(bounds.top + bounds.height) - 1);
  const isOpaque = (x: number, y: number) =>
    x >= 0 && x < sourceWidth && y >= 0 && y < sourceHeight && alpha[y * sourceWidth + x] > ALPHA_THRESHOLD;

  for (let y = startY; y <= endY; y += 1) {
    for (let x = startX; x <= endX; x += 1) {
      if (!isOpaque(x, y)) continue;
      const pixelCenterX = x + 0.5;
      const pixelCenterY = y + 0.5;
      const dx = pixelCenterX - tileCenterX;
      const dy = pixelCenterY - tileCenterY;
      const distance = dx * dx + dy * dy;
      if (distance < nearestPixelDistance) {
        nearestPixelDistance = distance;
        fallbackFocusX = pixelCenterX;
        fallbackFocusY = pixelCenterY;
      }

      const isContour = !isOpaque(x - 1, y) || !isOpaque(x + 1, y) || !isOpaque(x, y - 1) || !isOpaque(x, y + 1);
      if (isContour && distance < nearestBoundaryDistance) {
        nearestBoundaryDistance = distance;
        boundaryFocusX = pixelCenterX;
        boundaryFocusY = pixelCenterY;
      }
    }
  }

  const hasContour = Number.isFinite(nearestBoundaryDistance);
  return {
    row,
    column,
    focus: hasContour
      ? { x: boundaryFocusX, y: boundaryFocusY }
      : { x: fallbackFocusX, y: fallbackFocusY },
  };
}

/**
 * Returns a fixed-aspect camera crop. At attempt zero it is exactly one outer
 * cell of the 3x3 grid. Each miss expands that crop and moves the camera towards
 * the centre until the complete silhouette is in view.
 */
export function getSilhouetteViewportCrop(
  alpha: Uint8Array,
  sourceWidth: number,
  sourceHeight: number,
  bounds: SilhouetteBounds,
  incorrectAttempts: number,
  solved = false,
  aspectRatio = SILHOUETTE_OUTPUT_ASPECT,
  seed = "pokedle-silhouette",
): SilhouetteViewportCrop {
  const full = getFullViewportSize(bounds, aspectRatio);
  const zoom = getSilhouetteZoom(incorrectAttempts, solved);
  const cell = getSilhouetteGridCell(alpha, sourceWidth, sourceHeight, bounds, seed, aspectRatio);
  const focus = cell.focus;

  const progress = 1 - (zoom - 1) / (INITIAL_ZOOM - 1);
  const boundsCenterX = bounds.left + bounds.width / 2;
  const boundsCenterY = bounds.top + bounds.height / 2;
  const centerX = focus.x + (boundsCenterX - focus.x) * progress;
  const centerY = focus.y + (boundsCenterY - focus.y) * progress;
  const width = full.width / zoom;
  const height = full.height / zoom;

  return {
    left: centerX - width / 2,
    top: centerY - height / 2,
    width,
    height,
    zoom,
    focus,
  };
}
