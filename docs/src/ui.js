// Page wiring: pick a document, load a photo, drag three guide lines, make and check.
import { SPECS, makePhoto, checkOnly } from './app.js';
import { computeCrop } from './core.js';
import { GUIDES } from './specs.js';

const $ = (id) => document.getElementById(id);
const specSel = $('spec'), fileIn = $('file'), makeBtn = $('make');
const preview = $('preview'), guides = $('guides');
const state = { file: null, bitmap: null, marks: null, urls: [] };

const TEXT = {
  'not-enough-margin': 'Not enough space around the head in this photo. Retake it from a little further away.',
  'low-resolution': 'The photo is small, so it had to be enlarged. A sharper, larger photo is safer.',
  'background-dark': 'The background looks dark. Most authorities ask for a plain light background.',
  'background-uneven-left-right': 'The background is brighter on one side than the other.',
  'background-texture-or-shadow': 'The background may have a shadow or a pattern.',
  'pixels-too-small': 'The photo has too few pixels for this application.',
  'pixels-too-large': 'The photo has more pixels than this application accepts.',
  'wrong-aspect': 'The photo does not have the required width-to-height ratio.',
  'file-too-small': 'The file is smaller than the minimum file size.',
  'file-too-large': 'The file is larger than the maximum file size.',
  'compressed-too-much': 'The file is compressed more than the official limit. This can happen with a very smooth or blurry picture. A sharper photo is safer.',
};

for (const [id, s] of Object.entries(SPECS)) specSel.add(new Option(s.label, id));
const spec = () => SPECS[specSel.value];

function showSpec() {
  const s = spec();
  $('specNote').innerHTML = (s.mode === 'check'
    ? 'This application asks you not to crop or change the photo, so this tool only checks your file. '
    : 'Your photo will be cropped and resized to the official size. Nothing else is changed. ')
    + `<a href="${s.source}" rel="noopener" target="_blank">Official requirements</a>`
    + (GUIDES[specSel.value] ? ` &middot; <a href="${GUIDES[specSel.value][0]}">${GUIDES[specSel.value][1]}</a>` : '');
  // Offices differ on where the head ends: with the hair (United States) or without it (the German sample sheet).
  $('crownNote').textContent = s.crown === 'skull' ? '(the head itself, not the top of the hair)' : '(hair included)';
  $('cropUi').hidden = !(state.bitmap && s.mode === 'crop');
  $('result').hidden = true;
  makeBtn.disabled = !state.file;
  if (!$('cropUi').hidden) draw();
}

async function loadFile(file) {
  state.file = file;
  $('fileName').textContent = file.name;
  state.bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const { width: w, height: h } = state.bitmap;
  state.marks = { crownY: h * 0.2, chinY: h * 0.55, centerX: w * 0.5 };
  const scale = Math.min(1, 840 / w);
  preview.width = guides.width = Math.round(w * scale);
  preview.height = guides.height = Math.round(h * scale);
  preview.getContext('2d').drawImage(state.bitmap, 0, 0, preview.width, preview.height);
  document.body.dataset.ready = '1';
  showSpec();
}

function draw() {
  const g = guides.getContext('2d'), k = guides.width / state.bitmap.width, m = state.marks;
  g.clearRect(0, 0, guides.width, guides.height);
  const lw = Math.max(2, guides.width / 210);
  const line = (x1, y1, x2, y2, color) => { g.strokeStyle = color; g.lineWidth = lw; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  try {
    const c = computeCrop(spec(), m, { w: state.bitmap.width, h: state.bitmap.height });
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fillRect(0, 0, guides.width, guides.height);
    g.clearRect(c.sx * k, c.sy * k, c.sw * k, c.sh * k);
    g.strokeStyle = '#fff'; g.lineWidth = lw; g.strokeRect(c.sx * k, c.sy * k, c.sw * k, c.sh * k);
  } catch { /* chin above crown: just show the lines */ }
  line(0, m.crownY * k, guides.width, m.crownY * k, '#ffd400');
  line(0, m.chinY * k, guides.width, m.chinY * k, '#00d0ff');
  line(m.centerX * k, 0, m.centerX * k, guides.height, 'rgba(255,255,255,.9)');
}

let dragging = null;
const toSrc = (e) => {
  const r = guides.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * state.bitmap.width, y: ((e.clientY - r.top) / r.height) * state.bitmap.height };
};
guides.addEventListener('pointerdown', (e) => {
  const p = toSrc(e), m = state.marks, h = state.bitmap.height, w = state.bitmap.width;
  const d = { crownY: Math.abs(p.y - m.crownY) / h, chinY: Math.abs(p.y - m.chinY) / h, centerX: Math.abs(p.x - m.centerX) / w };
  dragging = Object.keys(d).sort((a, b) => d[a] - d[b])[0];
  try { guides.setPointerCapture(e.pointerId); } catch { /* synthetic pointer in tests */ }
  move(e);
});
function move(e) {
  if (!dragging) return;
  const p = toSrc(e), m = state.marks, h = state.bitmap.height, w = state.bitmap.width, gap = h * 0.03;
  if (dragging === 'crownY') m.crownY = Math.max(0, Math.min(p.y, m.chinY - gap));
  if (dragging === 'chinY') m.chinY = Math.min(h, Math.max(p.y, m.crownY + gap));
  if (dragging === 'centerX') m.centerX = Math.max(0, Math.min(p.x, w));
  draw();
}
guides.addEventListener('pointermove', move);
guides.addEventListener('pointerup', () => { dragging = null; });
guides.addEventListener('pointercancel', () => { dragging = null; });

const li = (cls, text) => { const e = document.createElement('li'); e.className = cls; e.textContent = text; return e; };
const kb = (n) => `${(n / 1000).toFixed(n < 100000 ? 1 : 0)} kB`;
function link(blob, name, text) {
  const url = URL.createObjectURL(blob); state.urls.push(url);
  const a = document.createElement('a'); a.className = 'dl'; a.href = url; a.download = name; a.textContent = text;
  return a;
}

async function run() {
  makeBtn.disabled = true;
  state.urls.forEach(URL.revokeObjectURL); state.urls = [];
  const s = spec(), checks = $('checks'), dl = $('downloads');
  checks.replaceChildren(); dl.replaceChildren();
  try {
    if (s.mode === 'check') {
      const r = await checkOnly(specSel.value, state.file);
      $('outImg').hidden = true; $('printNote').hidden = true;
      checks.append(li(r.file.ok ? 'ok' : 'bad', `File: ${r.size.w} x ${r.size.h} px, ${kb(r.size.bytes)}`));
      r.file.fails.forEach((f) => checks.append(li('bad', TEXT[f])));
      r.background.reasons.forEach((f) => checks.append(li('warn', TEXT[f])));
      checks.append(li('ok', r.file.ok ? 'Your file was not changed. Upload the original file.' : 'Your file was not changed.'));
    } else {
      const r = await makePhoto(specSel.value, state.bitmap, state.marks);
      const img = $('outImg'); img.hidden = false;
      const u = URL.createObjectURL(r.blob); state.urls.push(u); img.src = u;
      checks.append(li(r.pixelsOk ? 'ok' : 'bad', `Size: ${r.size.w} x ${r.size.h} px`));
      checks.append(li(r.bytesOk ? 'ok' : 'bad', `File: ${kb(r.size.bytes)}${s.out.maxBytes ? ` (limit ${kb(s.out.maxBytes)})` : ''}`));
      checks.append(li(r.head.ok ? 'ok' : 'bad', `Head height: ${(r.head.ratio * 100).toFixed(0)}% of the photo (allowed ${Math.ceil(r.head.min * 100 - 1e-9)}-${Math.floor(r.head.max * 100 + 1e-9)}%)`));
      if (r.compression) {
        checks.append(li(r.compression.ok ? 'ok' : 'warn', `Compression: ${r.compression.ratio.toFixed(0)}:1 (official limit ${r.compression.max}:1)`));
        if (!r.compression.ok) checks.append(li('warn', TEXT['compressed-too-much']));
      }
      r.warnings.forEach((f) => checks.append(li('warn', TEXT[f])));
      r.background.reasons.forEach((f) => checks.append(li('warn', TEXT[f])));
      dl.append(link(r.blob, `${specSel.value}.jpg`, 'Download photo (JPG)'));
      if (r.sheet) dl.append(link(r.sheet.blob, `${specSel.value}-4x6-sheet.jpg`, 'Download 4 x 6 print sheet'));
      $('printNote').hidden = !r.sheet;
    }
    $('result').hidden = false;
    document.body.dataset.done = String(Date.now());
  } catch (e) {
    checks.append(li('bad', 'Something went wrong with this photo. Please try another one.'));
    $('result').hidden = false;
    document.body.dataset.error = String(e);
  }
  makeBtn.disabled = false;
}

specSel.addEventListener('change', showSpec);
fileIn.addEventListener('change', () => fileIn.files[0] && loadFile(fileIn.files[0]).catch((e) => { document.body.dataset.error = String(e); }));
makeBtn.addEventListener('click', run);
showSpec();
