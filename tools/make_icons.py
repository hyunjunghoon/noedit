"""Draws the NoEdit site icon set into docs/. Run: python3 tools/make_icons.py
Mark: an ivory photo print with a head-and-shoulders outline on passport navy, with gold cut marks.
Small sizes (48 px and below, and favicon.svg) drop the cut marks and enlarge the print."""
import math, os
import cairocffi as cairo
from PIL import Image
PI = math.pi
NAVY1, NAVY2, PAPER1, PAPER2, INK, GOLD = '#24407f', '#0a1540', '#fdf9ef', '#efe6d3', '#14224f', '#dcb96f'
def rgb(h): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) / 255 for i in (0, 2, 4))
def rrect(c, x, y, w, h, r):
    c.new_sub_path(); c.arc(x+w-r, y+r, r, -PI/2, 0); c.arc(x+w-r, y+h-r, r, 0, PI/2); c.arc(x+r, y+h-r, r, PI/2, PI); c.arc(x+r, y+r, r, PI, 1.5*PI); c.close_path()
def ellipse(c, cx, cy, rx, ry):
    c.save(); c.translate(cx, cy); c.scale(rx, ry); c.new_sub_path(); c.arc(0, 0, 1, 0, 2*PI); c.restore()
def mark(c, small=False, full=False, k=1.0):
    g = cairo.LinearGradient(0, 0, 0, 64); g.add_color_stop_rgb(0, *rgb(NAVY1)); g.add_color_stop_rgb(1, *rgb(NAVY2))
    if full: c.rectangle(0, 0, 64, 64)
    else: rrect(c, 0, 0, 64, 64, 14.4)
    c.set_source(g); c.fill()
    c.translate(32, 32); c.scale(k, k); c.translate(-32, -32)
    w, h = (31.0, 39.9) if small else (25.0, 32.2)
    x, y = 32 - w/2, 32 - h/2
    if not small:
        for i in range(5):
            c.set_source_rgba(0, 0, 0, 0.07); rrect(c, x-0.3*i, y+0.9+0.35*i, w+0.6*i, h+0.3*i, 2.2+0.3*i); c.fill()
    rrect(c, x, y, w, h, 3.2 if small else 2.2)
    g = cairo.LinearGradient(0, y, 0, y+h); g.add_color_stop_rgb(0, *rgb(PAPER1)); g.add_color_stop_rgb(1, *rgb(PAPER2)); c.set_source(g); c.fill_preserve()
    c.save(); c.clip(); c.set_source_rgb(*rgb(INK))
    ellipse(c, 32, y+h*0.40, w*0.205, w*0.245); c.fill()
    ellipse(c, 32, y+h*1.03, w*0.43, h*0.31); c.fill(); c.restore()
    if not small:
        c.set_source_rgba(*rgb(GOLD), 0.9); c.set_line_width(1.25); c.set_line_cap(cairo.LINE_CAP_BUTT)
        for cx, cy, dx, dy in [(x, y, -1, -1), (x+w, y, 1, -1), (x, y+h, -1, 1), (x+w, y+h, 1, 1)]:
            c.move_to(cx+dx*2.4, cy); c.line_to(cx+dx*6.6, cy); c.move_to(cx, cy+dy*2.4); c.line_to(cx, cy+dy*6.6)
        c.stroke()
def png(path, S, small=False, full=False, k=1.0, opaque=False):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S); c = cairo.Context(s); c.scale(S/64, S/64); mark(c, small, full, k); s.write_to_png(path)
    if opaque: Image.open(path).convert('RGB').save(path)
SVG = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{NAVY1}"/><stop offset="1" stop-color="{NAVY2}"/></linearGradient><linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{PAPER1}"/><stop offset="1" stop-color="{PAPER2}"/></linearGradient><clipPath id="c"><rect x="16.5" y="12.05" width="31" height="39.9" rx="3.2"/></clipPath></defs><rect width="64" height="64" rx="14.4" fill="url(#b)"/><rect x="16.5" y="12.05" width="31" height="39.9" rx="3.2" fill="url(#p)"/><g clip-path="url(#c)" fill="{INK}"><ellipse cx="32" cy="28.01" rx="6.36" ry="7.6"/><ellipse cx="32" cy="53.15" rx="13.33" ry="12.37"/></g></svg>
'''
def og(path):
    W, H = 1200, 630
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H); c = cairo.Context(s)
    c.set_source_rgb(*rgb('#faf7f0')); c.paint()
    c.save(); c.translate(96, 175); c.scale(280/64, 280/64); mark(c); c.restore()
    c.set_source_rgb(*rgb(INK)); c.select_font_face('sans-serif', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
    c.set_font_size(112); c.move_to(440, 286); c.show_text('NoEdit')
    c.set_source_rgb(*rgb(GOLD)); c.rectangle(444, 318, 96, 5); c.fill()
    c.set_source_rgb(*rgb(INK)); c.select_font_face('sans-serif', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)
    c.set_font_size(44); c.move_to(442, 388); c.show_text('Passport & visa photo size tool')
    c.set_source_rgb(*rgb('#5b6475')); c.set_font_size(34); c.move_to(442, 446); c.show_text('Crop and resize only. Nothing is uploaded.')
    s.write_to_png(path); Image.open(path).convert('RGB').save(path)
if __name__ == '__main__':
    docs = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs')
    os.makedirs(os.path.join(docs, 'icons'), exist_ok=True)
    tmp = {S: f'/tmp/noedit_{S}.png' for S in (16, 32, 48)}
    for S, p in tmp.items(): png(p, S, small=True)
    Image.open(tmp[48]).save(os.path.join(docs, 'favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48)], append_images=[Image.open(tmp[16]), Image.open(tmp[32])])
    open(os.path.join(docs, 'favicon.svg'), 'w').write(SVG)
    png(os.path.join(docs, 'apple-touch-icon.png'), 180, full=True, opaque=True)
    png(os.path.join(docs, 'icons', 'icon-192.png'), 192)
    png(os.path.join(docs, 'icons', 'icon-512.png'), 512)
    png(os.path.join(docs, 'icons', 'icon-maskable-512.png'), 512, full=True, k=0.8, opaque=True)
    og(os.path.join(docs, 'og-image.png'))
