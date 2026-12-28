// End-to-end checks in headless Chrome: real canvas, real JPEG encoder, real page.
import http from 'node:http';
import { readFile, mkdtemp } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
let gotResult;
const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'POST' && req.url === '/__result') {
      let body = '';
      for await (const chunk of req) body += chunk;
      res.writeHead(204); res.end();
      gotResult(JSON.parse(body));
      return;
    }
    const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!p.startsWith(root)) throw new Error('outside root');
    const body = await readFile(p);
    res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' });
    res.end(body);
  } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const chrome = process.env.CHROME || '/usr/bin/google-chrome';

// The page posts its result back; Chrome is started only for this test and stopped by its own handle.
async function runPage(page) {
  const result = new Promise((r) => { gotResult = r; });
  const child = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-background-networking',
    '--disable-component-update', '--no-first-run', '--window-size=480,1000', `--user-data-dir=${await mkdtemp(path.join(tmpdir(), 'pf-'))}`,
    `http://127.0.0.1:${server.address().port}/${page}`], { stdio: 'ignore' });
  let timer;
  const timeout = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(page + ' timed out')), 120000); });
  try { return await Promise.race([result, timeout]); } finally { clearTimeout(timer); child.kill('SIGKILL'); }
}

let out, ui;
try { out = await runPage('test/selftest.html'); ui = await runPage('test/uitest.html'); } finally { server.close(); }

// 1) pipeline
assert.equal(out.error, undefined, out.error);
assert.equal(out.done, true);
const expect = {
  'us-passport-print': { w: 600, h: 600, sheet: { w: 1800, h: 1200, n: 2 } },
  'us-visa-dv-digital': { w: 600, h: 600, maxBytes: 240000, sheet: null },
  'schengen-visa-print': { w: 827, h: 1063, sheet: { w: 3600, h: 2400, n: 3 } },
};
for (const [id, e] of Object.entries(expect)) {
  const r = out.crop[id];
  assert.ok(r, `${id} missing`);
  assert.equal(r.w, e.w, id); assert.equal(r.h, e.h, id);
  assert.ok(r.pixelsOk && r.bytesOk && r.headOk, id);
  if (e.maxBytes) assert.ok(r.bytes <= e.maxBytes, `${id} bytes ${r.bytes}`);
  assert.deepEqual(r.sheet, e.sheet, id);
  assert.equal(r.bgWarn, false, id);
  assert.deepEqual(r.warnings, [], id);
}
// US visa / DV: saved at the highest quality that fits 240 kB, and the compression ratio is reported
{
  const r = out.crop['us-visa-dv-digital'];
  assert.ok(r.quality === 1 || r.bytes > 0.8 * 240000, `quality ${r.quality}, ${r.bytes} bytes`);
  assert.ok(Math.abs(r.compression.ratio - (600 * 600 * 3) / r.bytes) < 1e-9 && r.compression.max === 20);
  assert.equal(r.compression.ok, r.compression.ratio <= 20);
  assert.equal(out.crop['us-passport-print'].compression, null);
  assert.equal(out.crop['us-passport-print'].quality, 0.95);
}
assert.ok(out.limit.unlimitedBytes > 240000, 'limit test image too small to prove anything');
assert.ok(out.limit.bytes <= 240000 && out.limit.quality < 0.95, JSON.stringify(out.limit));
assert.equal(out.unevenBgWarn.warn, true);
assert.ok(out.tightWarnings.includes('not-enough-margin'));
assert.equal(out.check.pass.file.ok, true);
assert.deepEqual(out.check.fail.file.fails.sort(), ['file-too-small', 'pixels-too-small']);
assert.equal(out.check.nzPass.file.ok, true, JSON.stringify(out.check.nzPass.size));
assert.ok(out.check.nzFail.file.fails.includes('wrong-aspect'));

// 2) the page itself
assert.equal(ui.error, undefined, ui.error);
assert.equal(ui.done, true);
assert.equal(ui.appError, null);
assert.equal(ui.options.length, 5);
assert.equal(ui.fileName, 'me.jpg');
const has = (id, cls, text) => ui.runs[id].checks.some(([c, t]) => c === cls && t.includes(text));
assert.ok(has('us-passport-print', 'ok', 'Size: 600 x 600 px'));
assert.deepEqual(ui.runs['us-passport-print'].img, [600, 600]);
assert.equal(ui.runs['us-passport-print'].links.length, 2);
// the hint under the picture names the right end of the head for each office
assert.equal(ui.runs['us-passport-print'].crownNote, '(hair included)');
assert.equal(ui.runs['us-visa-dv-digital'].crownNote, '(hair included)');
assert.equal(ui.runs['schengen-visa-print'].crownNote, '(the head itself, not the top of the hair)');
assert.equal(ui.runs['us-passport-print'].printNote, true);
assert.ok(has('us-visa-dv-digital', 'ok', 'Size: 600 x 600 px') && has('us-visa-dv-digital', 'ok', 'limit 240'));
assert.ok(ui.runs['us-visa-dv-digital'].checks.some(([c, t]) => /^Compression: \d+:1 \(official limit 20:1\)$/.test(t) && (c === 'ok' || c === 'warn')));
assert.ok(!ui.runs['us-passport-print'].checks.some(([, t]) => t.startsWith('Compression')));
assert.equal(ui.runs['us-visa-dv-digital'].links.length, 1);
assert.ok(ui.runs['us-visa-dv-digital'].sizes[0] <= 240000);
assert.ok(has('schengen-visa-print', 'ok', 'Size: 827 x 1063 px') && has('schengen-visa-print', 'ok', 'Head height: 76%'));
for (const id of ['us-passport-print', 'us-visa-dv-digital', 'schengen-visa-print']) assert.equal(ui.runs[id].cropUiShown, true, id);
for (const id of ['uk-passport-online', 'nz-passport-online']) {
  assert.equal(ui.runs[id].cropUiShown, false, id);
  assert.equal(ui.runs[id].links.length, 0, id);
  assert.equal(ui.runs[id].img, null, id);
  assert.ok(has(id, 'ok', 'Your file was not changed'), id);
}
assert.ok(has('uk-passport-online', 'ok', 'File: 1200 x 1500 px'));
assert.ok(has('nz-passport-online', 'bad', 'File: 1200 x 1500 px') && has('nz-passport-online', 'bad', 'width-to-height ratio'));
console.log(JSON.stringify({ ok: true, limit: out.limit, nzPass: out.check.nzPass.size,
  ui: Object.fromEntries(Object.entries(ui.runs).map(([k, v]) => [k, { checks: v.checks.map((c) => c.join(': ')), links: v.links, sizes: v.sizes }])) }, null, 1));
