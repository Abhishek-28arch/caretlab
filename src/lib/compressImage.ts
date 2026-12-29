const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.85;
const JPEG_PREFIX = "data:image/jpeg;base64,";

export interface CompressedImage {
  base64: string;
  dataUrl: string;
}

export async function compressImage(file: File): Promise<CompressedImage> {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });

  try {
    const longestEdge = Math.max(bitmap.width, bitmap.height);
    const scale = longestEdge > MAX_EDGE ? MAX_EDGE / longestEdge : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not initialize 2D canvas context.");
    }

    ctx.drawImage(bitmap, 0, 0, width, height);

    const outputCanvas = shouldAutoRotate(canvas)
      ? rotateClockwise90(canvas)
      : canvas;

    const dataUrl = outputCanvas.toDataURL("image/jpeg", JPEG_QUALITY);
    const base64 = dataUrl.startsWith(JPEG_PREFIX)
      ? dataUrl.slice(JPEG_PREFIX.length)
      : dataUrl.replace(/^data:[^;]+;base64,/, "");

    return { base64, dataUrl };
  } finally {
    bitmap.close();
  }
}

/**
 * Detects sideways photos (e.g. ruled notebook paper or text lines running
 * vertically due to missing EXIF orientation) by comparing row vs. column
 * luminance variance on a small sample grid.
 */
function shouldAutoRotate(source: HTMLCanvasElement): boolean {
  const sampleSize = 96;
  const probe = document.createElement("canvas");
  probe.width = sampleSize;
  probe.height = sampleSize;
  const pCtx = probe.getContext("2d");
  if (!pCtx) return false;

  pCtx.drawImage(source, 0, 0, sampleSize, sampleSize);
  const { data } = pCtx.getImageData(0, 0, sampleSize, sampleSize);

  const rowMeans = new Float64Array(sampleSize);
  const colMeans = new Float64Array(sampleSize);

  for (let y = 0; y < sampleSize; y++) {
    for (let x = 0; x < sampleSize; x++) {
      const i = (y * sampleSize + x) * 4;
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      rowMeans[y] += lum;
      colMeans[x] += lum;
    }
  }

  for (let i = 0; i < sampleSize; i++) {
    rowMeans[i] /= sampleSize;
    colMeans[i] /= sampleSize;
  }

  const rowVar = variance(rowMeans);
  const colVar = variance(colMeans);
  return colVar > rowVar * 1.35;
}

function variance(values: Float64Array): number {
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  const mean = sum / values.length;
  let sq = 0;
  for (let i = 0; i < values.length; i++) {
    const d = values[i] - mean;
    sq += d * d;
  }
  return sq / values.length;
}

function rotateClockwise90(source: HTMLCanvasElement): HTMLCanvasElement {
  const rotated = document.createElement("canvas");
  rotated.width = source.height;
  rotated.height = source.width;
  const rCtx = rotated.getContext("2d");
  if (!rCtx) return source;
  rCtx.translate(rotated.width / 2, rotated.height / 2);
  rCtx.rotate(Math.PI / 2);
  rCtx.drawImage(source, -source.width / 2, -source.height / 2);
  return rotated;
}
