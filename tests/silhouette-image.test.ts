import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { createSilhouettePreview } from "../src/lib/silhouette-image.ts";

function makeSprite(width: number, height: number): Promise<Buffer> {
  const raw = Buffer.alloc(width * height * 4);
  const setPixel = (x: number, y: number) => {
    const offset = (y * width + x) * 4;
    raw[offset] = 255;
    raw[offset + 1] = 255;
    raw[offset + 2] = 255;
    raw[offset + 3] = 255;
  };
  // An uneven, connected creature-like shape with transparent canvas margins.
  for (let y = 18; y < 78; y += 1) {
    const half = y < 38 ? 12 : 23;
    for (let x = 64 - half; x <= 64 + half; x += 1) setPixel(x, y);
  }
  for (let y = 4; y < 30; y += 1) {
    for (let x = 74; x < 82; x += 1) setPixel(x, y);
  }
  for (let y = 54; y < 63; y += 1) {
    for (let x = 24; x < 55; x += 1) setPixel(x, y);
  }
  return sharp(raw, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

test("server preview renders valid WebP at zero, final, and over-final attempt counts", async () => {
  const source = await makeSprite(128, 96);
  for (const attempts of [0, 9, 10, 11, 12, 13, 30]) {
    const preview = await createSilhouettePreview(source, attempts);
    const result = await sharp(preview).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(result.info.width, 960);
    assert.equal(result.info.height, 960);
    assert.equal(result.info.channels, 4);
    assert.ok(result.data.some((value, index) => index % 4 === 3 && value > 0), `attempt ${attempts} should have visible alpha`);
  }
});

test("server preview supports seeded outer grid cells", async () => {
  const source = await makeSprite(128, 96);
  const seeds = Array.from({ length: 32 }, (_, index) => `grid-seed-${index}`);
  const previews = await Promise.all(seeds.map((seed) => createSilhouettePreview(source, 0, false, seed)));
  for (const preview of previews) {
    const metadata = await sharp(preview).metadata();
    assert.equal(metadata.width, 960);
    assert.equal(metadata.height, 960);
    assert.equal(metadata.format, "webp");

    const rendered = await sharp(preview).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    // The preview intentionally has an opaque coloured backdrop, so alpha
    // coverage measures the whole canvas rather than the Pokémon. Count the
    // near-black silhouette pixels instead.
    let silhouettePixels = 0;
    for (let offset = 0; offset < rendered.data.length; offset += rendered.info.channels) {
      if (
        rendered.data[offset] <= 24 &&
        rendered.data[offset + 1] <= 24 &&
        rendered.data[offset + 2] <= 24 &&
        rendered.data[offset + 3] > 16
      ) {
        silhouettePixels += 1;
      }
    }
    const visibleCoverage = silhouettePixels / (rendered.info.width * rendered.info.height);
    assert.ok(visibleCoverage > 0.02, "each selected outer cell should show a visible part of the silhouette");
    assert.ok(visibleCoverage < 0.98, "the initial zoom should retain the silhouette contour, not a featureless solid patch");
  }
  assert.ok(previews.some((preview, index) => !preview.equals(previews[0]) && index > 0), "different seeds should produce different close-up frames");
});
