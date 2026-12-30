// Static checks on the published files: links resolve, no banned claims, nothing can send data out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs');
const pages = ['index.html', 'us-passport-photo-4x6/index.html', 'passport-photo-editing-rules/index.html', 'us-visa-dv-photo-size/index.html', 'schengen-visa-photo-size/index.html', 'baby-passport-photo/index.html', 'us-passport-renewal-photo-upload/index.html', 'passport-photo-size-in-pixels/index.html', 'guides/index.html', 'about/index.html', 'contact/index.html', 'privacy/index.html', 'terms/index.html'];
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
    /^https:\/\/www\.canada\.ca\//, /^https:\/\/www\.passport\.go\.kr\//, /^https:\/\/polen\.diplo\.de\//, /^https:\/\/mzv\.gov\.cz\//, /^https:\/\/www\.govinfo\.gov\//, /^https:\/\/schema\.org$/, /^https:\/\/docs\.github\.com\//, /^https:\/\/noeditphoto\.com\//];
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

test('every page carries the same header and footer', () => {
  // tools/site_chrome.py stamps them; this catches a page that was added or edited by hand and drifted.
  const norm = (block, rel) => block.split(`="${rel}`).join('="~/').replace(/ aria-current="(page|true)"/g, '');
  const rels = { 'index.html': './', '404.html': '/' };
  let want;
  for (const p of [...pages, '404.html']) {
    const h = read(p), rel = rels[p] || '../';
    const head = h.match(/<header class="site">[\s\S]*?<\/header>/), foot = h.match(/<footer class="site">[\s\S]*?<\/footer>/);
    assert.ok(head && foot, `${p} has header and footer`);
    assert.equal((h.match(/<header\b/g) || []).length, 1, `${p} one header`);
    assert.equal((h.match(/<footer\b/g) || []).length, 1, `${p} one footer`);
    assert.ok(h.indexOf('<header class="site">') < h.indexOf('<main>') && h.indexOf('</main>') < h.indexOf('<footer class="site">'), `${p} order`);
    const got = norm(head[0], rel) + norm(foot[0], rel);
    want ??= got;
    assert.equal(got, want, `${p} header/footer differs from the home page`);
    assert.ok((head[0].match(/aria-current=/g) || []).length <= 1, `${p} marks at most one current item`);
    for (const t of ['about/', 'contact/', 'privacy/', 'terms/']) assert.ok(foot[0].includes(`href="${rel}${t}"`), `${p} footer -> ${t}`);
    assert.match(head[0], /<img src="[^"]*favicon\.svg" width="30" height="30" alt="">/, `${p} brand mark`);
  }
  assert.match(read('index.html'), /<section id="guide-pages">/);
  // Bing Webmaster Tools ownership tag: must stay on the home page or the site loses verification
  assert.match(read('index.html'), /<meta name="msvalidate\.01" content="[0-9A-F]{32}">/); // target of the "Guides" header link
  const block = (t) => t.match(/\/\* chrome:start \*\/[\s\S]*?\/\* chrome:end \*\//)[0];
  assert.equal(block(read('index.html')), block(read('assets/page.css')), 'header/footer CSS differs between the home page and page.css');
});

test('trust pages say who runs the site, how to reach it and what is not promised', () => {
  const text = (p) => read(p).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(text('about/index.html'), /run by Tallowbird/);
  assert.match(text('about/index.html'), /not affiliated with any government/);
  assert.match(text('about/index.html'), /at least once every three months/);
  for (const p of ['contact/index.html', 'privacy/index.html', 'terms/index.html']) assert.ok(read(p).includes('href="mailto:contact@noeditphoto.com"'), `${p} email`);
  assert.match(text('contact/index.html'), /do not send/i);
  assert.match(text('terms/index.html'), /does not guarantee that a photo will be accepted/);
  assert.match(text('terms/index.html'), /not affiliated with, endorsed by or acting for any government/);
  assert.match(text('terms/index.html'), /Last updated: December 16, 2026/);
  // the home page lists every guide, so "Guides" in the header leads somewhere useful
  const home = read('index.html');
  const hub = read('guides/index.html');
  for (const p of pages) if (!/^(index|about|contact|privacy|terms|guides)/.test(p)) {
    assert.ok(home.includes(`href="./${p.replace('index.html', '')}"`), `home lists ${p}`);
    assert.ok(hub.includes(`href="../${p.replace('index.html', '')}"`), `guides page lists ${p}`);
    assert.match(read(p), /[Cc]hecked (it |both pages )?on [A-Z][a-z]+ \d+, 20\d\d/, `${p} shows when its source was checked`);
  }
});

test('structured data, related guides, figures and tool guide links are consistent', async () => {
  const ld = (p) => { const m = read(p).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/); return m ? JSON.parse(m[1]) : null; };
  const types = (p) => ld(p)['@graph'].map((x) => x['@type']);
  assert.deepEqual(types('index.html'), ['WebSite', 'WebApplication']);
  assert.equal(ld('index.html')['@graph'][1].offers.price, '0');
  const guides = pages.filter((p) => !/^(index|about|contact|privacy|terms|guides)/.test(p));
  for (const p of guides) {
    const [crumb, article] = ld(p)['@graph'];
    assert.equal(crumb['@type'], 'BreadcrumbList'); assert.equal(article['@type'], 'Article');
    assert.equal(crumb.itemListElement.length, 3);
    assert.equal(article.mainEntityOfPage, `https://noeditphoto.com/${p.replace('index.html', '')}`);
    assert.match(article.datePublished, /^20\d\d-\d\d-\d\d$/); assert.ok(article.dateModified >= article.datePublished);
    assert.equal(article.headline, read(p).match(/<h1>([^<]+)<\/h1>/)[1].replace(/&[a-z]+;/g, ' '));
    // each guide links to every other guide
    const block = read(p).match(/<!-- related:start -->[\s\S]*?<!-- related:end -->/)[0];
    for (const q of guides) assert.equal(block.includes(`href="../${q.replace('index.html', '')}"`), q !== p, `${p} related -> ${q}`);
  }
  assert.deepEqual(types('guides/index.html'), ['BreadcrumbList', 'CollectionPage']);
  for (const p of ['about/index.html', 'contact/index.html', 'privacy/index.html', 'terms/index.html', '404.html']) assert.equal(ld(p), null, p);
  // figures: local image, text alternative, fixed size so the page does not jump
  for (const p of pages) for (const m of read(p).matchAll(/<img\b[^>]*>/g)) {
    if (m[0].includes('favicon.svg') || m[0].includes('id="outImg"')) continue; // brand mark and the tool's own result preview
    assert.match(m[0], /src="\.\.\/assets\/[a-z0-9-]+\.svg" width="\d+" height="\d+" alt="[^"]{40,}"/, `${p}: ${m[0]}`);
  }
  // the tool links each document to a guide page that exists
  const { GUIDES, SPECS } = await import('../docs/src/specs.js');
  assert.deepEqual(Object.keys(GUIDES).sort(), Object.keys(SPECS).sort());
  for (const [href] of Object.values(GUIDES)) assert.ok(pages.includes(href.replace('./', '') + 'index.html'), href);
});

test('the line-up hint says whether the hair counts for that office', async () => {
  const { SPECS } = await import('../docs/src/specs.js');
  // United States: "top of the head, including the hair". German sample sheet: "the top of the head, not the top of the hair".
  assert.equal(SPECS['schengen-visa-print'].crown, 'skull');
  for (const id of ['us-passport-print', 'us-visa-dv-digital']) assert.equal(SPECS[id].crown, undefined, id);
  assert.match(read('index.html'), /to the top of the head <span id="crownNote">\(hair included\)<\/span>/);
  const ui = read('src/ui.js');
  assert.match(ui, /s\.crown === 'skull' \? '\(the head itself, not the top of the hair\)' : '\(hair included\)'/);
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
