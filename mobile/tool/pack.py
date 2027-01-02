#!/usr/bin/env python3
"""Fills mobile/assets with everything the app carries: the Qur'an, hadith, lessons,
stories, sounds, pictures, and the built website itself.

    python3 tool/pack.py                 # everything, from the live site
    python3 tool/pack.py text images     # only some parts

Parts: text quran hadith tajweed images words surahs site
Only public pages are read, so nothing about a member can end up in the app.
Sound needs a Mac (it uses afconvert). `--api` points at another server.
"""
import argparse, concurrent.futures as cf, hashlib, json, pathlib, re, shutil, subprocess, sys, tempfile, time, urllib.parse, urllib.request, wave

HERE = pathlib.Path(__file__).resolve().parent.parent
REPO = HERE.parent
WEB = REPO / 'frontend/app'
OUT = HERE / 'assets/pack'
LIVE = 'https://namets-website.onrender.com'
UA = {'User-Agent': 'Mozilla/5.0 (app content packer)'}


def fetch(url, tries=4):
    for n in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(urllib.parse.quote(url, safe=':/?&=%,+~@'), headers=UA), timeout=60) as r:
                return r.read()
        except Exception as e:
            if n == tries - 1 or getattr(e, 'code', 0) in (403, 404):
                raise
            time.sleep(1.5 * (n + 1))


def api(path, base=None):
    return json.loads(fetch((base or args.api) + '/api/v1' + path))


def save(name, data):
    f = OUT / f'{name}.json'
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
    return f.stat().st_size


def many(fn, xs, n=6):
    with cf.ThreadPoolExecutor(n) as ex:
        return list(ex.map(fn, xs))


def name_of(path):
    """The app looks a page up by the same rule, in lib/core/api.dart."""
    return 'api/' + re.sub(r'[^a-z0-9]+', '_', path.lower()).strip('_')


# ------------------------------------------------------------------ parts
def text():
    """Public pages as the site answers them, so every screen opens without a connection."""
    plain = ['/home', '/courses', '/cbt', '/library', '/executives', '/patrons', '/developers', '/contributors', '/about', '/gallery', '/mosque', '/business', '/donations', '/resources', '/questions', '/articles', '/magazines',
             '/competition-results', '/lostfound', '/exams', '/apply', '/contact', '/timetables', '/certificates/published', '/business/bookings', '/business/forms', '/business/free-claims', '/announcements', '/events', '/prayer-times',
             '/islamiyya', '/islam/votd', '/islam/modules', '/islam/learn/paths', '/islam/learn/hub', '/islam/stats', '/islam/quran/surahs', '/islam/quran/reciters', '/islam/quran/editions', '/islam/hadith/collections', '/islam/hadith/daily',
             '/islam/duas/categories', '/islam/tajweed', '/islam/tajweed/letters', '/islam/videos']
    got = {}

    def one(p):
        try:
            got[p] = api(p)
            return save(name_of(p), got[p])
        except Exception as e:
            print('  missing', p, e)
            return 0
    n = sum(many(one, plain))
    # /exams/<id> is left out on purpose: it lists students by name with their marks.
    deeper = [f"/events/{e['slug']}" for e in got['/events']['results']] + [f"/announcements/{a['slug']}" for a in got['/announcements']['results']] + [f"/courses/{c['slug']}" for c in got['/courses']['results']] + \
             [f"/islam/modules/{m['slug']}" for m in got['/islam/modules']['results']] + [f"/islam/learn/paths/{p['slug']}" for p in got['/islam/learn/paths']['results']]
    n += sum(many(one, deeper))
    units = [(m['slug'], u['slug']) for m in got['/islam/modules']['results'] for u in got.get(f"/islam/modules/{m['slug']}", {}).get('units', [])]
    n += sum(many(lambda u: one(f'/islam/units/{u[0]}/{u[1]}'), units))
    duas = []
    while True:
        page = api(f'/islam/duas?limit=50&offset={len(duas)}')
        duas += page['results']
        if not page['results'] or len(duas) >= page['count']:
            break
    n += save('duas', duas)
    # A search list of every lesson, so finding one does not open hundreds of files.
    print('text', len(plain) + len(deeper) + len(units), 'pages', len(duas), 'duas', n // 1024, 'KB')


def quran():
    translit = {a['number']: a['text'] for s in json.loads(fetch('https://api.alquran.cloud/v1/quran/en.transliteration'))['data']['surahs'] for a in s['ayahs']}
    words = []

    def one(n):
        d = api(f'/islam/quran/surahs/{n}?translations=en.saheeh,en.rwwad&tafsir=ar.muyassar')
        for a in d['ayahs']:
            a['tr'] = {t['edition']: t['text'] for t in a.pop('translations')}
            a['tf'] = ((a.pop('tafsirs', None) or [{}])[0]).get('text', '')
            a['ro'] = translit.get(a['global'], '')
        save(f'quran/{n}', d)
        return [[a['surah'], a['number'], a['text_uthmani'], a['tr'].get('en.saheeh', '')] for a in d['ayahs']]
    for rows in many(one, range(1, 115), 4):
        words += rows
    assert len(words) == 6236, len(words)
    save('quran/search', words)
    print('quran', len(words), 'ayahs, tafsir on', sum(1 for n in range(1, 115) for a in json.loads((OUT / f'quran/{n}.json').read_text())['ayahs'] if a['tf']))


def hadith():
    base = args.hadith_api or args.api
    live = api('/islam/hadith/collections')['results']
    index = []
    for c in live:
        if not c['count']:
            continue
        slug, at = c['slug'], base
        q = urllib.parse.quote(slug)
        try:
            first = api(f'/islam/hadith/collections/{q}?page=1&per_page=50', base)
            assert first['count'] == c['count']
        except Exception:
            at = args.api
            first = api(f'/islam/hadith/collections/{q}?page=1&per_page=50', at)
        rest = many(lambda p: api(f'/islam/hadith/collections/{q}?page={p}&per_page=50', at)['results'], range(2, first['pages'] + 1), 4)
        rows = first['results'] + [r for p in rest for r in p]
        chapters = api(f'/islam/hadith/collections/{q}/chapters', at)['results']
        small = [{'n': r['number'], 'c': r.get('chapter_number', 0), 'a': r['arabic'], 'e': r['translation'], 'g': r['grade'], 'b': r.get('narrator', ''), **({} if r.get('is_publishable', True) else {'x': 1}),
                  'p': [r.get(k, '') for k in ('isnad_ar', 'matn_ar', 'post_ar', 'isnad_en', 'matn_en', 'post_en')]} for r in rows]  # x: shown on the site with a caution
        key = re.sub(r'[^a-z0-9]+', '_', slug.lower())
        for i in range(0, len(small), 200):
            save(f'hadith/{key}_{i // 200}', small[i:i + 200])
        index.append({**c, 'key': key, 'count': len(small), 'chapters': [[h['number'], h['title_en'], h['title_ar']] for h in chapters], 'starts': {str(x): next(i for i, r in enumerate(small) if r['c'] == x) for x in {r['c'] for r in small}}})
        print('  hadith', slug, len(small), flush=True)
    save('hadith/index', index)
    print('hadith', sum(c['count'] for c in index))


def tajweed():
    outline = api('/islam/tajweed')
    keys = [l['key'] for s in outline['sections'] for u in s['units'] for l in u['lessons']]
    for seed in range(3):
        rows = many(lambda k: api(f'/islam/tajweed/lesson?key={k}&seed={seed}'), keys, 4)
        save(f'tajweed/{seed}', dict(zip(keys, rows)))
    print('tajweed', len(keys), 'lessons, 3 forms of each')


def images():
    """Pictures the public pages point at, made phone sized."""
    from PIL import Image
    import io
    folder = OUT / 'img'
    folder.mkdir(parents=True, exist_ok=True)
    found = set()
    for f in (OUT / 'api').glob('*.json'):
        found |= {u for u in re.findall(r'https://res\.cloudinary\.com/[^"\\ ]+?\.(?:jpg|jpeg|png|webp)', f.read_text())}
        found |= {u for u in re.findall(r'"(/(?:static/images/hero|api/v1/mosque/photos)/[^"\\]+)"', f.read_text())}
    # Pictures named in the pages themselves, such as the ones from NASA.
    found |= {u for f in (WEB / 'src').rglob('*.ts*') for u in re.findall(r'''https://(?:images-assets\.nasa\.gov|upload\.wikimedia\.org)/[^\s'"`$]+''', f.read_text())}
    table = {}

    def one(u):
        try:
            im = Image.open(io.BytesIO(fetch(u if u.startswith('http') else args.api + u))).convert('RGB')
        except Exception as e:
            print('  no picture', u[-60:], e)
            return
        im.thumbnail((1000, 1400))
        n = hashlib.sha1(u.encode()).hexdigest()[:12] + '.webp'
        im.save(folder / n, quality=76, method=5)
        table[u] = n
    many(one, sorted(found), 4)
    save('images', table)
    print('images', len(table), sum(f.stat().st_size for f in folder.iterdir()) // 1024, 'KB')


def to_m4a(src, dst, rate=32000, hz=22050):
    subprocess.run(['afconvert', str(src), '-f', 'm4af', '-d', f'aac@{hz}', '-c', '1', '-b', str(rate), str(dst)], check=True, capture_output=True)


def files():
    """Documents the public pages link to: study guides, the constitution, the magazine."""
    want, to, got = set(), OUT / 'files', {}

    def walk(v):
        for x in v.values() if isinstance(v, dict) else v if isinstance(v, list) else ():
            if isinstance(x, str) and re.match(r'https://res\.cloudinary\.com/.*\.(pdf|docx?|pptx?)$', x):
                want.add(x)
            walk(x)
    for f in (OUT / 'api').glob('*.json'):
        walk(json.loads(f.read_text()))
    to.mkdir(parents=True, exist_ok=True)

    def one(url):
        name = hashlib.sha1(url.encode()).hexdigest()[:12] + pathlib.Path(url).suffix
        try:
            if not (to / name).exists():
                (to / name).write_bytes(fetch(url))
            got[url] = name
        except Exception as e:
            print('  no file', url[-60:], e)
    many(one, sorted(want), 4)
    save('files', got)
    print('files', len(got), sum(f.stat().st_size for f in to.iterdir()) // 1024, 'KB')


def words():
    """Every word the tajweed course plays, cut out of Shaykh al-Husary's teaching recitation."""
    clips = set()

    def walk(v):
        if isinstance(v, dict):
            if isinstance(v.get('c'), list) and len(v['c']) == 4:
                clips.add(tuple(v['c']))
            for x in v.values():
                walk(x)
        elif isinstance(v, list):
            for x in v:
                walk(x)
    for f in [OUT / 'api/islam_tajweed_letters.json', *(OUT / 'tajweed').glob('*.json')]:
        walk(json.loads(f.read_text()))
    folder = HERE / 'assets/audio/words'
    folder.mkdir(parents=True, exist_ok=True)
    want = {c: folder / ('-'.join(map(str, c)) + '.m4a') for c in clips}
    for f in folder.iterdir():
        if f not in want.values():
            f.unlink()
    todo = {}
    for c, f in want.items():
        if not f.exists():
            todo.setdefault(c[:2], []).append(c)

    def one(a):
        with tempfile.TemporaryDirectory() as t:
            t = pathlib.Path(t)
            (t / 'a.mp3').write_bytes(fetch(f'https://everyayah.com/data/Husary_Muallim_128kbps/{a[0]:03}{a[1]:03}.mp3'))
            subprocess.run(['afconvert', str(t / 'a.mp3'), '-f', 'WAVE', '-d', 'LEI16@22050', '-c', '1', str(t / 'a.wav')], check=True, capture_output=True)
            with wave.open(str(t / 'a.wav')) as w:
                hz, n = w.getframerate(), w.getnframes()
                for c in todo[a]:
                    lo, hi = max(0, int((c[2] - 40) * hz / 1000)), min(n, int((c[3] + 70) * hz / 1000))
                    w.setpos(lo)
                    with wave.open(str(t / 'c.wav'), 'wb') as o:
                        o.setnchannels(1); o.setsampwidth(2); o.setframerate(hz); o.writeframes(w.readframes(hi - lo))
                    to_m4a(t / 'c.wav', t / 'c.m4a', 28000)
                    shutil.move(t / 'c.m4a', want[c])
    print('words', len(clips), 'to cut from', len(todo), 'ayahs', flush=True)
    many(one, todo, 4)
    print('words', len(list(folder.iterdir())), sum(f.stat().st_size for f in folder.iterdir()) // 1024, 'KB')


SURAHS = [1, 18, 36, 55, 56, 67] + list(range(78, 115))


def surahs():
    """The surahs people recite most, by Mishary al-Afasy, one small file an ayah."""
    folder = HERE / 'assets/audio/quran'
    folder.mkdir(parents=True, exist_ok=True)
    todo = [a['global'] for n in SURAHS for a in json.loads((OUT / f'quran/{n}.json').read_text())['ayahs'] if not (folder / f"{a['global']}.m4a").exists()]

    def one(g):
        with tempfile.TemporaryDirectory() as t:
            t = pathlib.Path(t)
            (t / 'a.mp3').write_bytes(fetch(f'https://cdn.islamic.network/quran/audio/64/ar.alafasy/{g}.mp3'))
            to_m4a(t / 'a.mp3', t / 'a.m4a')
            shutil.move(t / 'a.m4a', folder / f'{g}.m4a')
    print('surahs', len(todo), 'ayahs to fetch', flush=True)
    many(one, todo, 4)
    print('surahs', len(list(folder.iterdir())), sum(f.stat().st_size for f in folder.iterdir()) // 1024, 'KB')


def site():
    """The built website and its page, with the fonts, icons and styles it takes from elsewhere."""
    to, page_dir = HERE / 'assets/site', HERE / 'assets/site/spa/page'
    shutil.rmtree(to, ignore_errors=True)
    spa = REPO / 'static/spa'
    keep = ['js', 'css', 'json', 'glb', 'webp', 'svg', 'woff2', 'wasm', 'html']
    for f in spa.rglob('*'):
        if f.is_file() and f.suffix[1:] in keep and f.name not in ('precache.json', 'sw.js', 'index.html'):
            d = to / 'spa' / f.relative_to(spa)
            d.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy(f, d)
    page_dir.mkdir(parents=True, exist_ok=True)
    page = fetch(args.page + '/app/').decode()
    table = {}

    def once(url):
        """Fonts and icons never change at the same address, so they are fetched one time."""
        f = HERE / '.dart_tool/pack' / hashlib.sha1(url.encode()).hexdigest()
        if not f.exists():
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_bytes(fetch(url))
        return f.read_bytes()

    def css(text, base):
        """Brings the fonts a style sheet names into the app. The newest form is enough."""
        def one(m):
            u = m[1].strip('\'"')
            if u.startswith(('data:', '#')):
                return m[0]
            full = urllib.parse.urljoin(base, u)
            if not re.search(r'\.woff2', full) and 'fonts.gstatic' not in full:
                return m[0]
            name = hashlib.sha1(full.encode()).hexdigest()[:12] + '.woff2'
            if not (page_dir / name).exists():
                (page_dir / name).write_bytes(once(full))
            return f'url(/static/spa/page/{name})'
        return re.sub(r'url\(([^)]+)\)', one, text)

    # Google answers an older browser with fonts nobody needs, so ask as a new one.
    UA['User-Agent'] = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36'
    for src in sorted(set(re.findall(r'(?:href|src)="((?:https://(?:fonts\.googleapis\.com/css|cdnjs\.cloudflare\.com/ajax)[^"]+|/static/(?!spa/)[^"]+\.(?:css|svg|webp|js)(?:\?[^"]*)?))"', page))):
        url = src.replace('&amp;', '&') if src.startswith('http') else args.api + src
        name = 'fonts.css' if 'googleapis' in src else re.sub(r'[^\w.]+', '-', src.split('?')[0].split('//')[-1]).strip('-').replace('static-', '', 1)
        body = once(url) if src.startswith('http') else fetch(url)
        if name.endswith('.css'):
            body = css(body.decode(), url).encode()
        (page_dir / name).write_bytes(body)
        table[src] = name
    # The live page may name an older or newer build than the one packed here.
    def built(m):
        name = m[1]
        if (to / 'spa' / name).exists():
            return m[0]
        same = list((to / 'spa').glob(re.sub(r'-[\w-]{8}(\.\w+)$', r'-????????\1', name)))
        if len(same) != 1:
            raise SystemExit(f'The page needs {name}, and the build has {len(same)} files like it')
        return '/static/spa/' + same[0].relative_to(to / 'spa').as_posix()
    page = re.sub(r'/static/spa/(?!page/)([\w./-]+)', built, page)
    (to / 'index.html').write_text(page)
    (to / 'page.json').write_text(json.dumps(table, ensure_ascii=False))
    print('site', sum(f.stat().st_size for f in to.rglob('*') if f.is_file()) // 1024 // 1024, 'MB', len(list(page_dir.iterdir())), 'fonts and styles')


ALL = [text, quran, hadith, tajweed, images, files, words, surahs, site]
if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('parts', nargs='*')
    p.add_argument('--api', default=LIVE)
    p.add_argument('--page', default='https://namets-web.muhammad-iliyasu2348.workers.dev', help='where the page itself is read')
    p.add_argument('--hadith-api', help='a faster copy of the same hadith, such as a local server')
    p.add_argument('--modules', help='node_modules of the website, when it is not in frontend/app')
    args = p.parse_args()
    for part in ALL:
        if not args.parts or part.__name__ in args.parts:
            t = time.time()
            part()
            print(f'  {part.__name__} took {time.time() - t:.0f}s', flush=True)
