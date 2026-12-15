// End-to-end check in headless Chrome: real canvas, real JPEG encoder. Verifies output pixels and file size per spec.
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
const result = new Promise((r) => { gotResult = r; });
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
const url = `http://127.0.0.1:${server.address().port}/test/selftest.html`;
const chrome = process.env.CHROME || '/usr/bin/google-chrome';
// The page posts its result back; Chrome is started only for this test and stopped by its own handle.
const child = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-background-networking',
  '--disable-component-update', '--no-first-run', `--user-data-dir=${await mkdtemp(path.join(tmpdir(), 'pf-'))}`, url], { stdio: 'ignore' });
const timer = new Promise((_, rej) => setTimeout(() => rej(new Error('self-test timed out')), 120000));
let out;
try { out = await Promise.race([result, timer]); } finally { child.kill('SIGKILL'); server.close(); }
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
assert.ok(out.limit.unlimitedBytes > 240000, 'limit test image too small to prove anything');
assert.ok(out.limit.bytes <= 240000 && out.limit.quality < 0.95, JSON.stringify(out.limit));
assert.equal(out.unevenBgWarn.warn, true);
assert.ok(out.tightWarnings.includes('not-enough-margin'));
assert.equal(out.check.pass.file.ok, true);
assert.deepEqual(out.check.fail.file.fails.sort(), ['file-too-small', 'pixels-too-small']);
console.log(JSON.stringify({ ok: true, limit: out.limit, crop: out.crop, ukPass: out.check.pass.size, ukFail: out.check.fail.size }, null, 1));
