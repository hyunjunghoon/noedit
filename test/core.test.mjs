import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECS, TOP_SHARE } from '../docs/src/specs.js';
import { mmToPx, outSize, computeCrop, checkHead, checkFile, sheetLayout, bgStats, compression } from '../docs/src/core.js';

const cropIds = Object.keys(SPECS).filter((k) => SPECS[k].mode === 'crop');
const src = { w: 3000, h: 4000 };
const marks = { crownY: 1000, chinY: 2200, centerX: 1500 };

test('output pixel sizes match the official sizes', () => {
  assert.deepEqual(outSize(SPECS['us-passport-print']), { w: 600, h: 600 });       // 2 in at 300 dpi
  assert.deepEqual(outSize(SPECS['us-visa-dv-digital']), { w: 600, h: 600 });      // 600 x 600 px
  assert.deepEqual(outSize(SPECS['schengen-visa-print']), { w: 827, h: 1063 });    // 35 x 45 mm at 600 dpi
  assert.equal(mmToPx(25.4, 300), 300);
});

test('every spec target and range is consistent', () => {
  for (const id of cropIds) {
    const h = SPECS[id].head;
    assert.ok(h.min < h.target && h.target < h.max, id);
    assert.ok(SPECS[id].source.startsWith('https://'), id);
  }
  assert.equal(SPECS['us-passport-print'].head.min, 0.5);
  assert.equal(SPECS['us-passport-print'].head.max, 0.6875);
  assert.ok(Math.abs(SPECS['schengen-visa-print'].head.min - 32 / 45) < 1e-12);
  assert.ok(Math.abs(SPECS['schengen-visa-print'].head.max - 36 / 45) < 1e-12);
});

test('crop gives the target head ratio, the right aspect and the top margin', () => {
  for (const id of cropIds) {
    const spec = SPECS[id];
    const c = computeCrop(spec, marks, src);
    const out = outSize(spec);
    assert.ok(Math.abs(c.headRatio - spec.head.target) < 1e-9, id);
    assert.ok(Math.abs(c.sw / c.sh - out.w / out.h) < 1e-9, id);
    assert.ok(Math.abs((marks.crownY - c.sy) - TOP_SHARE * (c.sh - 1200)) < 1e-6, id);
    assert.ok(Math.abs((c.sx + c.sw / 2) - marks.centerX) < 1e-6, id);
    assert.ok(checkHead(spec, c.headRatio).ok, id);
    assert.deepEqual(c.warnings, [], id);
  }
});

test('crop flags missing margin and low resolution', () => {
  const spec = SPECS['us-passport-print'];
  assert.ok(computeCrop(spec, { crownY: 10, chinY: 3900, centerX: 1500 }, src).warnings.includes('not-enough-margin'));
  assert.ok(computeCrop(spec, { crownY: 100, chinY: 250, centerX: 200 }, { w: 400, h: 400 }).warnings.includes('low-resolution'));
  assert.throws(() => computeCrop(spec, { crownY: 500, chinY: 400, centerX: 10 }, src));
});

test('head check boundaries', () => {
  const us = SPECS['us-visa-dv-digital'];
  assert.ok(checkHead(us, 0.5).ok && checkHead(us, 0.69).ok);
  assert.ok(!checkHead(us, 0.49).ok && !checkHead(us, 0.70).ok);
});

test('JPEG compression ratio limit (US visa / DV: 20:1 or less)', () => {
  const us = SPECS['us-visa-dv-digital'];
  // 600 x 600 px x 3 bytes = 1,080,000 bytes uncompressed, so 20:1 is a 54,000 byte file
  assert.deepEqual(compression(us, { w: 600, h: 600, bytes: 54000 }), { ratio: 20, max: 20, ok: true });
  assert.equal(compression(us, { w: 600, h: 600, bytes: 53999 }).ok, false);
  assert.equal(compression(us, { w: 600, h: 600, bytes: 240000 }).ratio, 4.5);
  // specs whose official page states no limit are not checked
  assert.equal(compression(SPECS['us-passport-print'], { w: 600, h: 600, bytes: 20000 }), null);
  assert.equal(compression(SPECS['schengen-visa-print'], { w: 827, h: 1063, bytes: 20000 }), null);
});

test('check-only spec (UK online): pixels and file size', () => {
  const uk = SPECS['uk-passport-online'];
  assert.ok(checkFile(uk, { w: 600, h: 750, bytes: 51200 }).ok);
  assert.deepEqual(checkFile(uk, { w: 599, h: 750, bytes: 51200 }).fails, ['pixels-too-small']);
  assert.deepEqual(checkFile(uk, { w: 600, h: 750, bytes: 51199 }).fails, ['file-too-small']);
  assert.deepEqual(checkFile(uk, { w: 4000, h: 5000, bytes: 10000001 }).fails, ['file-too-large']);
});

test('check-only spec (NZ online): pixels, 3:4 aspect and file size', () => {
  const nz = SPECS['nz-passport-online'];
  assert.ok(checkFile(nz, { w: 900, h: 1200, bytes: 256000 }).ok);
  assert.ok(checkFile(nz, { w: 4500, h: 6000, bytes: 5000000 }).ok);
  assert.deepEqual(checkFile(nz, { w: 1200, h: 1500, bytes: 300000 }).fails, ['wrong-aspect']);
  assert.deepEqual(checkFile(nz, { w: 4800, h: 6400, bytes: 300000 }).fails, ['pixels-too-large']);
  assert.deepEqual(checkFile(nz, { w: 900, h: 1200, bytes: 255999 }).fails, ['file-too-small']);
  assert.deepEqual(checkFile(nz, { w: 900, h: 1200, bytes: 5000001 }).fails, ['file-too-large']);
});

test('4x6 sheet: photos keep exact size, fit inside, do not overlap', () => {
  for (const id of cropIds.filter((k) => SPECS[k].sheet)) {
    const spec = SPECS[id];
    const L = sheetLayout(spec);
    const p = outSize(spec);
    assert.equal(L.W, 6 * spec.out.dpi); assert.equal(L.H, 4 * spec.out.dpi);
    assert.equal(L.photos.length, spec.sheet.count);
    assert.equal(L.ref.len, spec.out.dpi); // 1 inch reference line
    L.photos.forEach((a, i) => {
      assert.equal(a.w, p.w); assert.equal(a.h, p.h);
      assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= L.W && a.y + a.h < L.ref.y, id);
      L.photos.slice(i + 1).forEach((b) => {
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        assert.ok(apart, id);
      });
    });
  }
});

test('background warning: even light background passes, dark or uneven warns', () => {
  const w = 100, h = 100;
  const fill = (fn) => { const a = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = fn(x, y); a.set([v, v, v, 255], (y * w + x) * 4); } return a; };
  assert.equal(bgStats(fill(() => 240), w, h).warn, false);
  assert.ok(bgStats(fill(() => 120), w, h).reasons.includes('background-dark'));
  assert.ok(bgStats(fill((x) => (x < 50 ? 245 : 200)), w, h).reasons.includes('background-uneven-left-right'));
  assert.ok(bgStats(fill((x, y) => ((x + y) % 2 ? 250 : 200)), w, h).reasons.includes('background-texture-or-shadow'));
});
