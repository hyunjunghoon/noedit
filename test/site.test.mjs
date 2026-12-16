// Static checks on the published files: links resolve, no banned claims, nothing can send data out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs');
const pages = ['index.html', 'us-passport-photo-4x6/index.html', 'passport-photo-editing-rules/index.html', 'privacy/index.html'];
const read = (p) => readFileSync(path.join(root, p), 'utf8');

test('every page has a title, description, one h1 and a viewport', () => {
  for (const p of pages) {
    const h = read(p);
    assert.match(h, /<title>[^<]{20,70}<\/title>/, p);
    assert.match(h, /<meta name="description" content="[^"]{60,170}">/, p);
    assert.equal((h.match(/<h1[ >]/g) || []).length, 1, p);
    assert.match(h, /name="viewport"/, p);
    assert.match(h, /<html lang="en">/, p);
  }
});

test('internal links and files resolve', () => {
  for (const p of pages) {
    const h = read(p), dir = path.dirname(path.join(root, p));
    for (const m of h.matchAll(/(?:href|src)="([^"#]+)"/g)) {
      const u = m[1];
      if (/^(https?:|data:|mailto:)/.test(u)) continue;
      let target = path.resolve(dir, u);
      if (existsSync(target) && statSync(target).isDirectory()) target = path.join(target, 'index.html');
      assert.ok(existsSync(target), `${p} -> ${u}`);
      assert.ok(target.startsWith(root), `${p} -> ${u} leaves the site`);
    }
  }
});

test('no acceptance promises and no government look-alike wording', () => {
  for (const p of pages) {
    const text = read(p).replace(/<[^>]+>/g, ' ');
    assert.doesNotMatch(text, /100%\s*(accept|approv|complian|pass|guarant)/i, p);
    assert.doesNotMatch(text, /guaranteed|we guarantee|approval guaranteed|official (passport|visa) (photo )?(tool|service|site)/i, p);
    for (const m of text.matchAll(/guarantee/gi)) {
      const around = text.slice(Math.max(0, m.index - 30), m.index + 30);
      assert.match(around, /does not guarantee/i, `${p}: "${around.trim()}"`);
    }
    assert.match(text, /NoEdit/, p);
  }
});

test('external links go only to government sites or the host privacy statement', () => {
  const allowed = [/^https:\/\/travel\.state\.gov\//, /^https:\/\/www\.gov\.uk\//, /^https:\/\/www\.passports\.govt\.nz\//,
    /^https:\/\/www\.canada\.ca\//, /^https:\/\/polen\.diplo\.de\//, /^https:\/\/docs\.github\.com\//, /^https:\/\/noeditphoto\.com\//];
  const sources = [...pages.map(read), read('src/specs.js')].join('\n');
  for (const m of sources.matchAll(/https?:\/\/[^\s"'<>)]+/g)) assert.ok(allowed.some((r) => r.test(m[0])), m[0]);
});

test('publishing files: domain, canonical addresses, sitemap, robots, 404', () => {
  assert.equal(read('CNAME').trim(), 'noeditphoto.com');
  assert.ok(existsSync(path.join(root, '.nojekyll')));
  const map = read('sitemap.xml');
  for (const p of pages) {
    const url = 'https://noeditphoto.com/' + p.replace(/index\.html$/, '');
    assert.ok(read(p).includes(`<link rel="canonical" href="${url}">`), `${p} canonical`);
    assert.ok(map.includes(`<loc>${url}</loc>`), `${p} in sitemap`);
  }
  assert.equal((map.match(/<loc>/g) || []).length, pages.length);
  assert.match(read('robots.txt'), /Sitemap: https:\/\/noeditphoto\.com\/sitemap\.xml/);
  assert.match(read('404.html'), /name="robots" content="noindex"/);
  assert.doesNotMatch(readFileSync(path.join(root, '..', 'docs', 'sitemap.xml'), 'utf8'), /404|test\//);
});

test('site icon, manifest and link preview image are in place', () => {
  for (const f of ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'og-image.png', 'site.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png']) {
    assert.ok(statSync(path.join(root, f)).size > 200, f);
  }
  const manifest = JSON.parse(read('site.webmanifest'));
  for (const icon of manifest.icons) assert.ok(existsSync(path.join(root, icon.src)), icon.src);
  for (const p of [...pages, '404.html']) {
    const h = read(p);
    assert.doesNotMatch(h, /rel="icon" href="data:/, p);
    assert.match(h, /<link rel="icon" href="[^"]*favicon\.ico" sizes="any">/, p);
    assert.match(h, /<link rel="apple-touch-icon" href="[^"]*apple-touch-icon\.png">/, p);
  }
  for (const p of pages) assert.match(read(p), /<meta property="og:image" content="https:\/\/noeditphoto\.com\/og-image\.png">/, p);
  // every module the tool imports is preloaded, so the browser fetches them together
  const home = read('index.html');
  for (const f of readdirSync(path.join(root, 'src'))) assert.ok(home.includes(`<link rel="modulepreload" href="./src/${f}">`), f);
});

test('pages are English only and do not show browser-language controls', () => {
  for (const p of pages) assert.doesNotMatch(read(p), /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]/, `${p} contains Korean text`);
  for (const f of readdirSync(path.join(root, 'src'))) assert.doesNotMatch(readFileSync(path.join(root, 'src', f), 'utf8'), /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]/, f);
  const home = read('index.html');
  assert.match(home, /<input id="file" class="vh" type="file"/); // built-in control hidden
  assert.match(home, /<label for="file" class="btn">Choose photo<\/label>/);
  assert.match(home, /<span id="fileName">No photo chosen<\/span>/);
});

test('nothing in the tool can send a photo anywhere', () => {
  const srcDir = path.join(root, 'src');
  for (const f of readdirSync(srcDir)) {
    const code = readFileSync(path.join(srcDir, f), 'utf8');
    assert.doesNotMatch(code, /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\.submit\s*\(/, f);
  }
  for (const p of pages) {
    const h = read(p);
    assert.doesNotMatch(h, /<script[^>]+src="https?:/i, p);
    assert.doesNotMatch(h, /<form\b|<iframe\b|<img[^>]+src="https?:/i, p);
  }
});
