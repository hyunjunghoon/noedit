"""Stamps the shared header, footer and their CSS into every page in docs/.
Run after adding a page: python3 tools/site_chrome.py   (test/site.test.mjs checks the result)
PAGES maps each page to (path back to the site root, which header item to mark as current)."""
import os, re
DOCS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs')
PAGES = {
    'index.html': ('./', 'tool'),
    'us-passport-photo-4x6/index.html': ('../', 'guides'),
    'passport-photo-editing-rules/index.html': ('../', 'guides'),
    'us-visa-dv-photo-size/index.html': ('../', 'guides'),
    'schengen-visa-photo-size/index.html': ('../', 'guides'),
    'guides/index.html': ('../', 'guides'),
    'about/index.html': ('../', 'about'),
    'contact/index.html': ('../', 'contact'),
    'privacy/index.html': ('../', None),
    'terms/index.html': ('../', None),
    '404.html': ('/', None),
}
CSS = """/* chrome:start */
header.site { background: linear-gradient(180deg, #1c3573, #0d1a49); border-bottom: 2px solid #dcb96f; }
header.site .bar { max-width: 720px; margin: 0 auto; padding: 7px 16px; display: flex; align-items: center; flex-wrap: wrap; gap: 0 14px; }
header.site a { color: #fdf9ef; text-decoration: none; }
header.site .brand { display: inline-flex; align-items: center; gap: 9px; font-weight: 700; font-size: 1.12rem; letter-spacing: .01em; padding: 4px 0; }
header.site .brand img { display: block; width: 30px; height: 30px; border-radius: 7px; box-shadow: 0 0 0 1px rgba(255, 255, 255, .22); }
header.site nav { margin: 0 0 0 auto; display: flex; flex-wrap: wrap; gap: 0 2px; font-size: .93rem; }
header.site nav a { padding: 9px 8px 7px; border-bottom: 2px solid transparent; }
header.site nav a:hover, header.site nav a:focus-visible, header.site nav a[aria-current] { border-bottom-color: #dcb96f; }
header.site nav a[aria-current] { font-weight: 600; }
@media (max-width: 480px) { header.site nav { margin-left: -8px; width: 100%; } }
footer.site { margin-top: 28px; border-top: 1px solid var(--line); background: #fff; }
footer.site .in { max-width: 720px; margin: 0 auto; padding: 16px 16px 26px; color: var(--mute); font-size: .86rem; line-height: 1.5; }
footer.site p { margin: 0 0 8px; }
footer.site .links a { display: inline-block; padding: 6px 14px 6px 0; color: var(--accent); }
.note { color: var(--mute); font-size: .88rem; }
/* chrome:end */"""
def header(rel, cur, page=''):
    c = lambda k: (' aria-current="page"' if (k != 'guides' or page == 'guides/index.html') else ' aria-current="true"') if k == cur else ''
    return (f'<header class="site"><div class="bar">\n'
            f'  <a class="brand" href="{rel}"><img src="{rel}favicon.svg" width="30" height="30" alt=""><span>NoEdit</span></a>\n'
            f'  <nav aria-label="Main"><a href="{rel}"{c("tool")}>Photo tool</a><a href="{rel}guides/"{c("guides")}>Guides</a>'
            f'<a href="{rel}about/"{c("about")}>About</a><a href="{rel}contact/"{c("contact")}>Contact</a></nav>\n'
            f'</div></header>')
def footer(rel):
    return (f'<footer class="site"><div class="in">\n'
            f'  <p>NoEdit is an independent tool. It is not affiliated with any government, and it does not guarantee that a photo will be accepted. The authority that receives your application makes the final decision.</p>\n'
            f'  <p class="links"><a href="{rel}about/">About</a><a href="{rel}contact/">Contact</a><a href="{rel}privacy/">Privacy</a><a href="{rel}terms/">Terms</a></p>\n'
            f'  <p>&copy; 2026 NoEdit by Tallowbird</p>\n'
            f'</div></footer>')
def stamp():
    for page, (rel, cur) in PAGES.items():
        p = os.path.join(DOCS, page); s = open(p, encoding='utf-8').read()
        if '<header class="site">' in s: s = re.sub(r'<header class="site">.*?</header>', lambda m: header(rel, cur, page), s, count=1, flags=re.S)
        else: s = s.replace('<body>\n', '<body>\n' + header(rel, cur, page) + '\n', 1)
        if '<footer class="site">' in s: s = re.sub(r'<footer class="site">.*?</footer>', lambda m: footer(rel), s, count=1, flags=re.S)
        else: s = s.replace('</main>\n', '</main>\n' + footer(rel) + '\n', 1)
        assert s.count('<header class="site">') == 1 and s.count('<footer class="site">') == 1, page
        open(p, 'w', encoding='utf-8').write(s)
    for f in ('assets/page.css', 'index.html'):
        p = os.path.join(DOCS, f); s = open(p, encoding='utf-8').read()
        assert '/* chrome:start */' in s, f
        s = re.sub(r'/\* chrome:start \*/.*?/\* chrome:end \*/', lambda m: CSS, s, count=1, flags=re.S)
        open(p, 'w', encoding='utf-8').write(s)
if __name__ == '__main__':
    stamp()
