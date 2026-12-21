// Pure functions: no DOM. Crop and resize only - nothing here changes pixels of the face or background.
import { TOP_SHARE } from './specs.js';

export const mmToPx = (mm, dpi) => Math.round((mm / 25.4) * dpi);

export function outSize(spec) {
  const o = spec.out;
  return o.kind === 'print'
    ? { w: mmToPx(o.wMm, o.dpi), h: mmToPx(o.hMm, o.dpi) }
    : { w: o.wPx, h: o.hPx };
}

// marks: { crownY, chinY, centerX } in source pixels (confirmed by the user). src: { w, h }.
export function computeCrop(spec, marks, src) {
  const out = outSize(spec);
  const headPx = marks.chinY - marks.crownY;
  if (!(headPx > 0)) throw new Error('chin must be below crown');
  const sh = headPx / spec.head.target;
  const sw = sh * (out.w / out.h);
  const sy = marks.crownY - TOP_SHARE * (sh - headPx);
  const sx = marks.centerX - sw / 2;
  const warnings = [];
  if (sx < 0 || sy < 0 || sx + sw > src.w || sy + sh > src.h) warnings.push('not-enough-margin');
  const scale = out.h / sh;
  if (scale > 1) warnings.push('low-resolution');
  return { sx, sy, sw, sh, scale, headRatio: headPx / sh, out, warnings };
}

export function checkHead(spec, ratio) {
  const eps = 1e-9;
  return { ok: ratio >= spec.head.min - eps && ratio <= spec.head.max + eps, min: spec.head.min, max: spec.head.max, ratio };
}

// For 'check' mode specs (no crop): pixel size and file size of the file as the user will upload it.
// JPEG compression ratio = uncompressed size (3 bytes per pixel) / file size. Only specs that state a limit get a result.
export function compression(spec, size) {
  const max = spec.out && spec.out.maxCompression;
  if (!max) return null;
  const ratio = (size.w * size.h * 3) / size.bytes;
  return { ratio, max, ok: ratio <= max };
}

export function checkFile(spec, f) {
  const r = spec.file;
  const fails = [];
  if (f.w < r.minW || f.h < r.minH) fails.push('pixels-too-small');
  if ((r.maxW && f.w > r.maxW) || (r.maxH && f.h > r.maxH)) fails.push('pixels-too-large');
  if (r.aspect && Math.abs(f.w / f.h - r.aspect) > 0.01) fails.push('wrong-aspect');
  if (f.bytes < r.minBytes) fails.push('file-too-small');
  if (f.bytes > r.maxBytes) fails.push('file-too-large');
  return { ok: fails.length === 0, fails };
}

// 4 x 6 in sheet (landscape). Photos are centred with white margins; a reference line lets the
// user measure the print with a ruler (kiosks sometimes enlarge borderless prints).
export function sheetLayout(spec, count = spec.sheet.count, sheet = { wIn: 6, hIn: 4 }) {
  const dpi = spec.out.dpi;
  const W = Math.round(sheet.wIn * dpi), H = Math.round(sheet.hIn * dpi);
  const p = outSize(spec);
  const gap = Math.round(0.2 * dpi);
  const cols = Math.min(count, Math.floor((W - gap) / (p.w + gap)));
  const rows = Math.ceil(count / cols);
  const refH = Math.round(0.35 * dpi); // strip at the bottom for the reference line
  const totalW = cols * p.w + (cols - 1) * gap, totalH = rows * p.h + (rows - 1) * gap;
  if (totalW > W || totalH > H - refH) throw new Error('photos do not fit on the sheet');
  const x0 = Math.round((W - totalW) / 2), y0 = Math.round((H - refH - totalH) / 2);
  const photos = [];
  for (let i = 0; i < count; i++) {
    const c = i % cols, r = Math.floor(i / cols);
    photos.push({ x: x0 + c * (p.w + gap), y: y0 + r * (p.h + gap), w: p.w, h: p.h });
  }
  const refLenPx = dpi; // exactly 1 inch (25.4 mm)
  const ref = { x: Math.round((W - refLenPx) / 2), y: H - Math.round(refH / 2), len: refLenPx, label: '1 in = 25.4 mm' };
  return { W, H, dpi, photos, ref };
}

// Background evenness warning from the two top corners of the finished photo (RGBA bytes).
// A warning only - it never changes the photo.
export function bgStats(rgba, w, h) {
  const pw = Math.max(1, Math.round(w * 0.12)), ph = Math.max(1, Math.round(h * 0.1));
  const patch = (x0) => {
    let s = 0, s2 = 0, n = 0;
    for (let y = 0; y < ph; y++) for (let x = x0; x < x0 + pw; x++) {
      const i = (y * w + x) * 4;
      const l = 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
      s += l; s2 += l * l; n++;
    }
    const mean = s / n;
    return { mean, std: Math.sqrt(Math.max(0, s2 / n - mean * mean)) };
  };
  const L = patch(0), R = patch(w - pw);
  const reasons = [];
  if (Math.min(L.mean, R.mean) < 170) reasons.push('background-dark');
  if (Math.abs(L.mean - R.mean) > 18) reasons.push('background-uneven-left-right');
  if (Math.max(L.std, R.std) > 12) reasons.push('background-texture-or-shadow');
  return { left: L, right: R, warn: reasons.length > 0, reasons };
}
