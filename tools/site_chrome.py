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
    'baby-passport-photo/index.html': ('../', 'guides'),
    'us-passport-renewal-photo-upload/index.html': ('../', 'guides'),
    'passport-photo-size-in-pixels/index.html': ('../', 'guides'),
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
SITE = 'https://noeditphoto.com/'
# Guides in the order they are listed: (folder, title, one-line summary, first published, last changed)
GUIDES = [
    ('us-passport-photo-4x6', 'US passport photo on a 4 x 6 print', 'The official 2 x 2 inch size, and how to print two photos on one 4 x 6 print without the size changing.', '2026-12-16', '2026-12-21'),
    ('baby-passport-photo', 'Baby passport photo: US rules and how to take one at home', 'What the State Department says about photos of babies and children, and a way to take one at home on a white sheet.', '2026-12-21', '2026-12-21'),
    ('us-passport-renewal-photo-upload', 'US passport renewal online: photo upload rules', 'The photo file for renewing a US passport online: file types, 54 KB to 10 MB, and why you upload the original instead of cropping it first.', '2026-12-28', '2026-12-28'),
    ('passport-photo-size-in-pixels', 'Passport photo size in pixels', 'The pixel sizes official pages state for online applications, and what a 2 x 2 inch or 35 x 45 mm print is in pixels.', '2026-12-30', '2026-12-30'),
    ('us-visa-dv-photo-size', 'US visa and DV lottery photo: size and file rules', 'The digital photo for form DS-160 and the Diversity Visa entry: square JPEG, 600 x 600 pixels, 240 kB or less.', '2026-12-21', '2026-12-21'),
    ('schengen-visa-photo-size', 'Schengen visa photo: 35 x 45 mm', 'What German and Czech official pages ask for, and how to print three 35 x 45 mm photos on one 4 x 6 print.', '2026-12-21', '2026-12-21'),
    ('passport-photo-editing-rules', 'Passport photo editing rules by country', 'What the United States, the United Kingdom, New Zealand and Canada say about filters, retouching and cropping.', '2026-12-16', '2026-12-21'),
]
PUBLISHER = {'@type': 'Organization', 'name': 'Tallowbird', 'url': SITE + 'about/'}
def related(folder):
    items = ''.join(f'    <li><a href="../{g[0]}/">{g[1]}</a><span>{g[2]}</span></li>\n' for g in GUIDES if g[0] != folder)
    return f'<!-- related:start -->\n  <h2>Related guides</h2>\n  <ul class="guides">\n{items}  </ul>\n  <!-- related:end -->'
def crumbs(*names_urls):
    return {'@type': 'BreadcrumbList', 'itemListElement': [dict({'@type': 'ListItem', 'position': i + 1, 'name': n}, **({'item': u} if u else {})) for i, (n, u) in enumerate(names_urls)]}
def structured(page, html):
    import json
    title = re.search(r'<title>([^<]+)</title>', html).group(1)
    desc = re.search(r'<meta name="description" content="([^"]+)">', html).group(1)
    h1 = re.sub(r'&[a-z]+;', ' ', re.search(r'<h1>([^<]+)</h1>', html).group(1))
    folder = page.split('/')[0]
    g = next((x for x in GUIDES if x[0] == folder), None)
    if page == 'index.html':
        graph = [
            {'@type': 'WebSite', '@id': SITE + '#website', 'url': SITE, 'name': 'NoEdit', 'description': 'Passport and visa photo size tool', 'inLanguage': 'en', 'publisher': PUBLISHER},
            {'@type': 'WebApplication', '@id': SITE + '#tool', 'url': SITE, 'name': 'NoEdit passport and visa photo size tool', 'description': desc,
             'applicationCategory': 'MultimediaApplication', 'operatingSystem': 'Any', 'browserRequirements': 'Requires JavaScript', 'isAccessibleForFree': True,
             'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'USD'},
             'featureList': ['Crop and resize a photo to an official passport or visa photo size', 'Check pixel size, file size and head height before you submit', '4 x 6 inch print sheet with a 1 inch line to check the print', 'The photo is processed in the browser and is not uploaded'],
             'publisher': PUBLISHER},
        ]
    elif g:
        graph = [
            crumbs(('Photo tool', SITE), ('Guides', SITE + 'guides/'), (g[1], None)),
            {'@type': 'Article', 'headline': h1, 'description': desc, 'datePublished': g[3], 'dateModified': g[4], 'inLanguage': 'en',
             'mainEntityOfPage': SITE + folder + '/', 'image': SITE + 'og-image.png', 'author': PUBLISHER,
             'publisher': {'@type': 'Organization', 'name': 'NoEdit', 'logo': {'@type': 'ImageObject', 'url': SITE + 'icons/icon-512.png'}}},
        ]
    elif page == 'guides/index.html':
        graph = [crumbs(('Photo tool', SITE), ('Guides', None)),
                 {'@type': 'CollectionPage', 'name': title, 'description': desc, 'url': SITE + 'guides/', 'inLanguage': 'en'}]
    else:
        return None
    return '<script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False, separators=(',', ':')) + '</script>'

def stamp():
    for page, (rel, cur) in PAGES.items():
        p = os.path.join(DOCS, page); s = open(p, encoding='utf-8').read()
        if '<header class="site">' in s: s = re.sub(r'<header class="site">.*?</header>', lambda m: header(rel, cur, page), s, count=1, flags=re.S)
        else: s = s.replace('<body>\n', '<body>\n' + header(rel, cur, page) + '\n', 1)
        if '<footer class="site">' in s: s = re.sub(r'<footer class="site">.*?</footer>', lambda m: footer(rel), s, count=1, flags=re.S)
        else: s = s.replace('</main>\n', '</main>\n' + footer(rel) + '\n', 1)
        assert s.count('<header class="site">') == 1 and s.count('<footer class="site">') == 1, page
        if '<!-- related:start -->' in s:
            s = re.sub(r'<!-- related:start -->.*?<!-- related:end -->', lambda m: related(page.split('/')[0]), s, count=1, flags=re.S)
        ld = structured(page, s) if page != '404.html' else None
        s = re.sub(r'<script type="application/ld\+json">.*?</script>\n', '', s, flags=re.S)
        if ld: s = s.replace('</head>', ld + '\n</head>', 1)
        open(p, 'w', encoding='utf-8').write(s)
    for f in ('assets/page.css', 'index.html'):
        p = os.path.join(DOCS, f); s = open(p, encoding='utf-8').read()
        assert '/* chrome:start */' in s, f
        s = re.sub(r'/\* chrome:start \*/.*?/\* chrome:end \*/', lambda m: CSS, s, count=1, flags=re.S)
        open(p, 'w', encoding='utf-8').write(s)
if __name__ == '__main__':
    stamp()
