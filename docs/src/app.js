// Glue used by index.html and by the self-test page.
import { SPECS } from './specs.js';
import { computeCrop, checkHead, checkFile, outSize, compression } from './core.js';
import { renderCrop, encodeJpeg, renderSheet, background, jpegSize } from './render.js';

// source: ImageBitmap | HTMLCanvasElement. marks: { crownY, chinY, centerX } in source pixels.
export async function makePhoto(specId, source, marks) {
  const spec = SPECS[specId];
  if (spec.mode !== 'crop') throw new Error('this spec is check-only');
  const crop = computeCrop(spec, marks, { w: source.width, h: source.height });
  const canvas = renderCrop(source, crop);
  // Where the authority limits JPEG compression, save at the highest quality that still fits the file size limit.
  const { blob, quality } = await encodeJpeg(canvas, { maxBytes: spec.out.maxBytes, start: spec.out.maxCompression ? 1 : 0.95 });
  const size = await jpegSize(blob);
  const want = outSize(spec);
  const result = {
    specId, blob, quality, size,
    pixelsOk: size.w === want.w && size.h === want.h,
    bytesOk: spec.out.maxBytes ? blob.size <= spec.out.maxBytes : true,
    head: checkHead(spec, crop.headRatio),
    compression: compression(spec, size),
    background: background(canvas),
    warnings: crop.warnings,
  };
  if (spec.sheet) {
    const sheet = renderSheet(canvas, spec);
    const sb = await encodeJpeg(sheet.canvas);
    result.sheet = { blob: sb.blob, size: await jpegSize(sb.blob), layout: sheet.layout };
  }
  return result;
}

// Check-only specs: nothing is cropped or re-saved; the user's own file is measured.
export async function checkOnly(specId, file) {
  const spec = SPECS[specId];
  const size = await jpegSize(file);
  const bmp = await createImageBitmap(file);
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  c.getContext('2d').drawImage(bmp, 0, 0);
  return { specId, size, file: checkFile(spec, size), background: background(c) };
}

export { SPECS };
