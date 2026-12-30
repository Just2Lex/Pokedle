import sharp from "sharp";
import {
  getSilhouetteContentBounds,
  getSilhouetteViewportCrop,
  getSafeSilhouetteRasterCrop,
  SILHOUETTE_OUTPUT_HEIGHT,
  SILHOUETTE_OUTPUT_WIDTH,
} from "./silhouette-geometry.ts";

function colorDistance(data: Buffer, first: number, second: number): number {
  return Math.max(
    Math.abs(data[first] - data[second]),
    Math.abs(data[first + 1] - data[second + 1]),
    Math.abs(data[first + 2] - data[second + 2]),
  );
}

/**
 * Some sprite mirrors flatten PNG transparency onto a plain background.
 * When all four corners agree, remove only border-connected matching pixels.
 */
function removeFlatBorderBackground(data: Buffer, width: number, height: number): void {
  const pixelCount = width * height;
  let hasTransparency = false;
  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    if (data[pixel * 4 + 3] < 250) {
      hasTransparency = true;
      break;
    }
  }
  if (hasTransparency) return;

  const corners = [0, (width - 1) * 4, ((height - 1) * width) * 4, (pixelCount - 1) * 4];
  const reference = corners[0];
  if (corners.some((corner) => colorDistance(data, reference, corner) > 28)) return;

  const visited = new Uint8Array(pixelCount);
  const stack = new Int32Array(pixelCount);
  let stackSize = 0;
  const pushIfBackground = (pixel: number) => {
    if (pixel < 0 || pixel >= pixelCount || visited[pixel]) return;
    const offset = pixel * 4;
    if (colorDistance(data, offset, reference) > 42) return;
    visited[pixel] = 1;
    stack[stackSize] = pixel;
    stackSize += 1;
  };

  for (let x = 0; x < width; x += 1) {
    pushIfBackground(x);
    pushIfBackground((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    pushIfBackground(y * width);
    pushIfBackground(y * width + width - 1);
  }

  while (stackSize > 0) {
    const pixel = stack[--stackSize];
    data[pixel * 4 + 3] = 0;
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    if (x > 0) pushIfBackground(pixel - 1);
    if (x + 1 < width) pushIfBackground(pixel + 1);
    if (y > 0) pushIfBackground(pixel - width);
    if (y + 1 < height) pushIfBackground(pixel + width);
  }
}

/**
 * Renders the backdrop in the original Pokémon coordinate space. Its visual
 * origin is always the centre of the complete silhouette, never the currently
 * selected close-up fragment. The same camera crop is applied to this backdrop
 * and to the black silhouette, so rays keep pointing toward the true centre as
 * the camera zooms out.
 */
function createCenteredSilhouetteBackground(
  cropLeft: number,
  cropTop: number,
  cropWidth: number,
  cropHeight: number,
  bounds: { left: number; top: number; width: number; height: number },
): Buffer {
  const centerX = bounds.left + bounds.width / 2;
  const centerY = bounds.top + bounds.height / 2;
  const radius = Math.max(bounds.width, bounds.height) * 1.35;
  const centerSquare = Math.max(12, Math.min(bounds.width, bounds.height) * 0.18);
  const halfSquare = centerSquare / 2;
  const rays = Array.from({ length: 36 }, (_, index) => {
    const angle = (Math.PI * 2 * index) / 36;
    const innerRadius = centerSquare * 0.62;
    const x1 = centerX + Math.cos(angle) * innerRadius;
    const y1 = centerY + Math.sin(angle) * innerRadius;
    const x2 = centerX + Math.cos(angle) * radius;
    const y2 = centerY + Math.sin(angle) * radius;
    const major = index % 3 === 0;
    return `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="#ffffff" stroke-opacity="${major ? '.28' : '.14'}" stroke-width="${major ? 8 : 4}"/>`;
  }).join('');

  // The viewBox stays in source-image coordinates. This is what makes the
  // centre square remain anchored to the same point while the camera zooms.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cropWidth}" height="${cropHeight}" viewBox="${cropLeft} ${cropTop} ${cropWidth} ${cropHeight}" preserveAspectRatio="none">
    <defs>
      <radialGradient id="centreGlow" gradientUnits="userSpaceOnUse" cx="${centerX}" cy="${centerY}" r="${radius}">
        <stop offset="0%" stop-color="#f7ffff"/>
        <stop offset="17%" stop-color="#d9f8ff"/>
        <stop offset="52%" stop-color="#76cde3"/>
        <stop offset="100%" stop-color="#285c78"/>
      </radialGradient>
      <radialGradient id="centreSquare" gradientUnits="userSpaceOnUse" cx="${centerX}" cy="${centerY}" r="${centerSquare * 0.9}">
        <stop offset="0%" stop-color="#ffffff" stop-opacity=".42"/>
        <stop offset="100%" stop-color="#e8fbff" stop-opacity=".12"/>
      </radialGradient>
    </defs>
    <rect x="${cropLeft}" y="${cropTop}" width="${cropWidth}" height="${cropHeight}" fill="url(#centreGlow)"/>
    ${rays}
    <rect x="${centerX - halfSquare}" y="${centerY - halfSquare}" width="${centerSquare}" height="${centerSquare}" rx="${centerSquare * 0.06}" fill="url(#centreSquare)" stroke="#ffffff" stroke-opacity=".72" stroke-width="${Math.max(1.5, centerSquare * 0.025)}"/>
    <path d="M ${centerX - halfSquare * 1.2} ${centerY} H ${centerX + halfSquare * 1.2} M ${centerX} ${centerY - halfSquare * 1.2} V ${centerY + halfSquare * 1.2}" stroke="#ffffff" stroke-opacity=".34" stroke-width="${Math.max(1, centerSquare * 0.012)}"/>
  </svg>`;
  return Buffer.from(svg);
}

/**
 * Creates a server-rendered zoomed silhouette preview. The first response is a
 * close-up that fills the game window; each miss zooms out until the full sprite
 * is visible. The original source image is never sent to the browser.
 */
export async function createSilhouettePreview(
  sourceBytes: Uint8Array,
  incorrectAttempts: number,
  solved = false,
  seed = "pokedle-silhouette",
  renderArtwork = false,
): Promise<Buffer> {
  const decoded = await sharp(Buffer.from(sourceBytes), { failOn: "error" })
    .rotate()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = decoded.info;
  if (channels !== 4) throw new Error("Silhouette source must be decodable as RGBA.");

  const source = Buffer.from(decoded.data);
  removeFlatBorderBackground(source, width, height);
  const alpha = new Uint8Array(width * height);
  const silhouette = Buffer.alloc(width * height * 4);
  for (let pixel = 0; pixel < alpha.length; pixel += 1) {
    const sourceOffset = pixel * 4;
    const alphaValue = source[sourceOffset + 3];
    alpha[pixel] = alphaValue;
    if (alphaValue <= 12) continue;
    silhouette[sourceOffset] = 0;
    silhouette[sourceOffset + 1] = 0;
    silhouette[sourceOffset + 2] = 0;
    silhouette[sourceOffset + 3] = alphaValue;
  }

  const bounds = getSilhouetteContentBounds(alpha, width, height);
  const crop = getSilhouetteViewportCrop(
    alpha,
    width,
    height,
    bounds,
    incorrectAttempts,
    solved,
    undefined,
    seed,
  );
  const rasterCrop = getSafeSilhouetteRasterCrop(crop, width, height);
  const outputCanvas = sharp({
    create: {
      width: rasterCrop.canvasWidth,
      height: rasterCrop.canvasHeight,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  });

  // Clip against the source before extracting. Sharp's extend()+extract()
  // pipeline can reject valid negative-origin crops as "bad extract area"
  // (notably at the final zoom-out step). Compositing a bounded source region
  // onto a transparent viewport avoids out-of-range extract coordinates.
  if (rasterCrop.sourceWidth > 0 && rasterCrop.sourceHeight > 0) {
    // The colour reveal uses the exact same source pixels, alpha cleanup and
    // camera crop as the silhouette. This guarantees the full-colour Pokémon
    // lines up with the black silhouette instead of merely sharing its box.
    const renderPixels = renderArtwork ? source : silhouette;
    const clippedSource = await sharp(renderPixels, { raw: { width, height, channels: 4 } })
      .extract({
        left: rasterCrop.sourceLeft,
        top: rasterCrop.sourceTop,
        width: rasterCrop.sourceWidth,
        height: rasterCrop.sourceHeight,
      })
      .png()
      .toBuffer();

    outputCanvas.composite([{
      input: clippedSource,
      left: rasterCrop.destinationLeft,
      top: rasterCrop.destinationTop,
    }]);
  }

  // Render the crop at its natural camera dimensions first. Sharp applies
  // resize before composite in the same pipeline, so resizing outputCanvas
  // after queuing composite would enlarge only the transparent base canvas
  // and leave the sprite patch at its original size in the top-left corner.
  const composedCrop = await outputCanvas.png().toBuffer();
  const resizedSubject = await sharp(composedCrop)
    .resize(SILHOUETTE_OUTPUT_WIDTH, SILHOUETTE_OUTPUT_HEIGHT, {
      fit: "fill",
      kernel: "lanczos3",
    })
    .png()
    .toBuffer();

  // Restore the approved fixed-centre backdrop. It is rendered in the same
  // original Pokémon coordinate space and receives the exact same camera crop
  // as the silhouette / colour artwork, so the centre square and rays remain
  // anchored to the real centre while the camera progressively zooms out.
  const backgroundSvg = createCenteredSilhouetteBackground(
    Math.floor(crop.left),
    Math.floor(crop.top),
    rasterCrop.canvasWidth,
    rasterCrop.canvasHeight,
    bounds,
  );
  const resizedBackground = await sharp(backgroundSvg)
    .resize(SILHOUETTE_OUTPUT_WIDTH, SILHOUETTE_OUTPUT_HEIGHT, {
      fit: "fill",
      kernel: "lanczos3",
    })
    .png()
    .toBuffer();

  return sharp(resizedBackground)
    .composite([{ input: resizedSubject, left: 0, top: 0 }])
    .webp({ quality: 92, effort: 4, alphaQuality: 100 })
    .toBuffer();
}
