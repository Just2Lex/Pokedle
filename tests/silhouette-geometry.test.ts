import test from "node:test";
import assert from "node:assert/strict";
import {
  getSilhouetteGridCell,
  getSilhouetteContentBounds,
  getSilhouetteZoom,
  getSilhouetteViewportCrop,
  getSafeSilhouetteRasterCrop,
  SILHOUETTE_OUTPUT_ASPECT,
} from "../src/lib/silhouette-geometry.ts";

function makeAsymmetricMask(width: number, height: number): Uint8Array {
  const alpha = new Uint8Array(width * height);
  // Broad central mass, a long upper protrusion, and an offset side feature.
  for (let y = 22; y < 88; y += 1) {
    for (let x = 34; x < 104; x += 1) alpha[y * width + x] = 255;
  }
  for (let y = 4; y < 42; y += 1) {
    for (let x = 78; x < 92; x += 1) alpha[y * width + x] = 255;
  }
  for (let y = 48; y < 62; y += 1) {
    for (let x = 8; x < 45; x += 1) alpha[y * width + x] = 255;
  }
  for (let y = 40; y < 58; y += 1) {
    for (let x = 55; x < 70; x += 1) alpha[y * width + x] = 0;
  }
  return alpha;
}

const width = 128;
const height = 100;
const alpha = makeAsymmetricMask(width, height);
const bounds = getSilhouetteContentBounds(alpha, width, height);

function cellIndex(cell: { row: number; column: number }) {
  return cell.row * 3 + cell.column;
}

test("initial silhouette preview zooms into one outer 3x3 cell, excluding the centre", () => {
  const crop = getSilhouetteViewportCrop(alpha, width, height, bounds, 0, false, undefined, "daily-seed");
  const full = getSilhouetteViewportCrop(alpha, width, height, bounds, 12, false, undefined, "daily-seed");
  const cell = getSilhouetteGridCell(alpha, width, height, bounds, "daily-seed");

  assert.equal(crop.zoom, 3);
  assert.notEqual(cellIndex(cell), 4);
  assert.ok(Math.abs(crop.width - full.width / 3) < 1e-6);
  assert.ok(Math.abs(crop.height - full.height / 3) < 1e-6);
  assert.ok(crop.focus.x >= bounds.left - crop.width && crop.focus.x <= bounds.left + bounds.width + crop.width);
  assert.ok(crop.focus.y >= bounds.top - crop.height && crop.focus.y <= bounds.top + bounds.height + crop.height);
  assert.ok(Math.abs(crop.width / crop.height - SILHOUETTE_OUTPUT_ASPECT) < 0.0001);
});

test("the daily seed selects only non-centre cells and can distribute across all eight", () => {
  const fullMask = new Uint8Array(width * height).fill(255);
  const fullBounds = getSilhouetteContentBounds(fullMask, width, height);
  const selected = new Set<number>();
  for (let index = 0; index < 256; index += 1) {
    const cell = getSilhouetteGridCell(fullMask, width, height, fullBounds, `seed-${index}`);
    assert.notEqual(cellIndex(cell), 4);
    selected.add(cellIndex(cell));
    const focusX = Math.floor(cell.focus.x);
    const focusY = Math.floor(cell.focus.y);
    assert.ok(fullMask[focusY * width + focusX] > 12, "the chosen focus must land on visible silhouette pixels");
    const hasTransparentNeighbour = [
      [focusX - 1, focusY], [focusX + 1, focusY], [focusX, focusY - 1], [focusX, focusY + 1],
    ].some(([x, y]) => x < 0 || x >= width || y < 0 || y >= height || fullMask[y * width + x] <= 12);
    assert.ok(hasTransparentNeighbour, "the zoom focus should preserve a visible silhouette contour");
  }
  assert.equal(selected.size, 8);
  assert.deepEqual(getSilhouetteGridCell(fullMask, width, height, fullBounds, "stable-seed"),
    getSilhouetteGridCell(fullMask, width, height, fullBounds, "stable-seed"));
});

test("the first incorrect guess remains a close-up and cannot reveal the full silhouette", () => {
  const initial = getSilhouetteViewportCrop(alpha, width, height, bounds, 0, false, undefined, "daily-seed");
  const afterOneMiss = getSilhouetteViewportCrop(alpha, width, height, bounds, 1, false, undefined, "daily-seed");
  const full = getSilhouetteViewportCrop(alpha, width, height, bounds, 12, false, undefined, "daily-seed");

  assert.equal(initial.zoom, 3);
  assert.ok(afterOneMiss.zoom > 2.8 && afterOneMiss.zoom < 3);
  assert.ok(afterOneMiss.width < full.width / 2);
  assert.ok(afterOneMiss.height < full.height / 2);
});

test("each miss smoothly zooms out while preserving the game-window aspect ratio", () => {
  const crops = Array.from({ length: 13 }, (_, attempts) =>
    getSilhouetteViewportCrop(alpha, width, height, bounds, attempts, false, undefined, "bottom-middle-seed"),
  );
  for (let index = 1; index < crops.length; index += 1) {
    assert.ok(crops[index].width > crops[index - 1].width);
    assert.ok(crops[index].height > crops[index - 1].height);
    assert.ok(crops[index].zoom < crops[index - 1].zoom);
    assert.ok(Math.abs(crops[index].width / crops[index].height - SILHOUETTE_OUTPUT_ASPECT) < 0.0001);
  }
  assert.equal(crops[0].zoom, 3);
  assert.equal(crops[6].zoom, 2);
  assert.equal(crops[12].zoom, 1);
});

test("full reveal fits the complete Pokémon inside the viewport", () => {
  const crop = getSilhouetteViewportCrop(alpha, width, height, bounds, 12);
  assert.ok(crop.left <= bounds.left + 1e-6);
  assert.ok(crop.top <= bounds.top + 1e-6);
  assert.ok(crop.left + crop.width >= bounds.left + bounds.width - 1e-6);
  assert.ok(crop.top + crop.height >= bounds.top + bounds.height - 1e-6);
});

test("a solved silhouette is immediately shown at normal scale", () => {
  assert.equal(getSilhouetteZoom(0, true), 1);
  const crop = getSilhouetteViewportCrop(alpha, width, height, bounds, 0, true);
  assert.equal(crop.zoom, 1);
});

test("content bounds ignore transparent padding", () => {
  const padded = new Uint8Array(8 * 8);
  padded[2 * 8 + 3] = 255;
  padded[5 * 8 + 6] = 255;
  assert.deepEqual(getSilhouetteContentBounds(padded, 8, 8), {
    left: 3,
    top: 2,
    width: 4,
    height: 4,
  });
});

test("bounded integer raster crops never produce an extract area outside the source", () => {
  const cases = [
    { left: -31.4, top: -18.2, width: 90.1, height: 65.5 },
    { left: 70.7, top: 45.8, width: 90.6, height: 70.4 },
    { left: -20.1, top: 30.3, width: 88.8, height: 70.2 },
    { left: 12.4, top: -22.7, width: 101.2, height: 75.4 },
    { left: 4.2, top: 5.7, width: 80.1, height: 55.8 },
  ];

  for (const crop of cases) {
    const safe = getSafeSilhouetteRasterCrop(crop, 128, 100);
    assert.ok(safe.canvasWidth > 0 && safe.canvasHeight > 0);
    assert.ok(safe.sourceLeft >= 0 && safe.sourceLeft <= 128);
    assert.ok(safe.sourceTop >= 0 && safe.sourceTop <= 100);
    assert.ok(safe.sourceWidth >= 0 && safe.sourceLeft + safe.sourceWidth <= 128);
    assert.ok(safe.sourceHeight >= 0 && safe.sourceTop + safe.sourceHeight <= 100);
    assert.ok(safe.destinationLeft >= 0 && safe.destinationLeft + safe.sourceWidth <= safe.canvasWidth);
    assert.ok(safe.destinationTop >= 0 && safe.destinationTop + safe.sourceHeight <= safe.canvasHeight);
  }
});

test("the full silhouette is reached after twelve misses and stays valid beyond that", () => {
  for (const attempts of [10, 11, 12, 13, 30]) {
    const crop = getSilhouetteViewportCrop(alpha, width, height, bounds, attempts);
    const safe = getSafeSilhouetteRasterCrop(crop, width, height);
    assert.equal(crop.zoom, attempts < 12 ? getSilhouetteZoom(attempts) : 1);
    assert.ok(safe.canvasWidth > 0 && safe.canvasHeight > 0);
    assert.ok(safe.sourceWidth > 0 && safe.sourceHeight > 0);
  }
});
