// Browser-only part: draws the crop, encodes JPEG, builds the 4x6 sheet. Photos never leave the device.
import { bgStats, sheetLayout } from './core.js';

export function renderCrop(source, crop) {
  const c = document.createElement('canvas');
  c.width = crop.out.w; c.height = crop.out.h;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, c.width, c.height);
  return c;
}

const toBlob = (canvas, q) => new Promise((res) => canvas.toBlob(res, 'image/jpeg', q));

// Highest JPEG quality that fits under maxBytes (binary search). Returns { blob, quality }.
// `start` is the first quality tried; if the file is over maxBytes the highest quality that fits is searched for.
export async function encodeJpeg(canvas, { maxBytes = Infinity, start = 0.95 } = {}) {
  let blob = await toBlob(canvas, start);
  if (blob.size <= maxBytes) return { blob, quality: start };
  let lo = 0.3, hi = start, best = null;
  for (let i = 0; i < 8; i++) {
    const q = (lo + hi) / 2;
    const b = await toBlob(canvas, q);
    if (b.size <= maxBytes) { best = { blob: b, quality: q }; lo = q; } else hi = q;
  }
  if (!best) {
    blob = await toBlob(canvas, 0.3);
    if (blob.size > maxBytes) throw new Error('cannot fit under the file size limit');
    best = { blob, quality: 0.3 };
  }
  return best;
}

export function renderSheet(photoCanvas, spec) {
  const L = sheetLayout(spec);
  const c = document.createElement('canvas');
  c.width = L.W; c.height = L.H;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, L.W, L.H);
  const t = Math.max(1, Math.round(L.dpi / 150)), m = Math.round(L.dpi * 0.06);
  g.fillStyle = '#999';
  for (const p of L.photos) {
    g.drawImage(photoCanvas, p.x, p.y, p.w, p.h);
    // cut marks outside the corners only - the photo itself is never drawn on
    for (const [cx, cy] of [[p.x, p.y], [p.x + p.w, p.y], [p.x, p.y + p.h], [p.x + p.w, p.y + p.h]]) {
      const right = cx !== p.x, bottom = cy !== p.y, gap = 2 * t;
      g.fillRect(right ? cx + gap : cx - gap - m, Math.round(cy - t / 2), m, t); // horizontal mark, beside the photo
      g.fillRect(Math.round(cx - t / 2), bottom ? cy + gap : cy - gap - m, t, m); // vertical mark, above/below the photo
    }
  }
  g.fillStyle = '#000';
  g.fillRect(L.ref.x, L.ref.y, L.ref.len, t);
  g.fillRect(L.ref.x, L.ref.y - 4 * t, t, 9 * t);
  g.fillRect(L.ref.x + L.ref.len - t, L.ref.y - 4 * t, t, 9 * t);
  g.font = `${Math.round(L.dpi * 0.09)}px sans-serif`;
  g.fillText(L.ref.label, L.ref.x + L.ref.len + 4 * t, L.ref.y + 3 * t);
  return { canvas: c, layout: L };
}

export function background(canvas) {
  const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  return bgStats(d.data, canvas.width, canvas.height);
}

export async function jpegSize(blob) {
  const bmp = await createImageBitmap(blob);
  const r = { w: bmp.width, h: bmp.height, bytes: blob.size };
  bmp.close();
  return r;
}
