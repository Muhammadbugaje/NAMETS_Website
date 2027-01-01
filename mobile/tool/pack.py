#!/usr/bin/env python3
"""Fills mobile/assets with everything the app carries: the Qur'an, hadith, lessons,
stories, sounds, pictures and a copy of the built website for the 3D world.

    python3 tool/pack.py                 # everything, from the live site
    python3 tool/pack.py text images     # only some parts

Parts: content text quran hadith tajweed images words surahs site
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
def content():
    """Words that live in the website's own code: signs, history, sirah, places, legal pages."""
    want = {
        'pages/islam/Miracles.tsx': ['CATEGORIES', 'MIRACLES', 'PILLARS'], 'pages/islam/QuranScience.tsx': ['TOPICS'],
        'pages/islam/QuranHistory.tsx': ['TIMELINE', 'STRUCTURE', 'SPOTLIGHTS', 'LESSONS'], 'pages/islam/Sources.tsx': ['CONTENT', 'CODE', 'REFERENCE'],
        'pages/islam/sirahData.ts': ['SIRAH_EVENTS', 'CALIPHS', 'EMPIRES', 'GOLDEN_AGE', 'WEST_AFRICA'], 'pages/islam/prophetsData.ts': ['PROPHETS'],
        'pages/islam/studyHubContent.ts': ['LEVEL_META', 'LEVEL_CHAPTERS', 'LEVEL_OUTCOMES', 'VERSE_CAROUSEL', 'KNOWLEDGE_HADITH', 'LEVEL_IMAGE'],
        'pages/islam/world/places.ts': ['PLACES', 'TREE'], 'data/level12Courses.ts': ['LEVEL_12_COURSES'], 'pages/LegalPages.tsx': ['Terms', 'Privacy'],
    }
    modules = pathlib.Path(args.modules or WEB / 'node_modules')
    js = ''.join(f'import * as m{i} from {json.dumps(str(WEB / "src" / f))};' for i, f in enumerate(want)) + "import{renderToStaticMarkup as r}from'react-dom/server';import React from'react';import{MemoryRouter as M}from'react-router-dom';const out={};" + \
        ''.join(f'for(const k of {json.dumps(ks)})out[k]=m{i}[k];' for i, ks in enumerate(want.values())) + \
        "for(const k of ['Terms','Privacy'])out[k]=r(React.createElement(M,null,React.createElement(out[k])));const s=JSON.stringify(out);require('fs').writeFileSync(process.argv[2],s);"
    with tempfile.TemporaryDirectory() as t:
        t = pathlib.Path(t)
        build = t / 'b.cjs'
        build.write_text(f'''const e=require({json.dumps(str(modules / "esbuild"))}),fs=require('fs');const want={json.dumps({str(WEB / "src" / f): v for f, v in want.items()})};
e.build({{stdin:{{contents:{json.dumps(js)},resolveDir:{json.dumps(str(modules.parent))}}},bundle:true,platform:'node',format:'cjs',outfile:{json.dumps(str(t / "o.cjs"))},nodePaths:[{json.dumps(str(modules))}],jsx:'automatic',loader:{{'.css':'empty','.webp':'empty','.svg':'empty'}},define:{{'import.meta.env':'{{"BASE_URL":"/","DEV":false}}'}},logLevel:'error',
plugins:[{{name:'x',setup(b){{b.onLoad({{filter:/\\.tsx?$/}},a=>{{const w=want[a.path];if(!w)return;let s=fs.readFileSync(a.path,'utf8');const miss=w.filter(k=>!new RegExp('export (const|function) '+k+'\\\\b').test(s));if(miss.length)s+='\\nexport {{'+miss.join(',')+'}}';return{{contents:s,loader:a.path.endsWith('x')?'tsx':'ts'}}}})}}}}]}}).catch(()=>process.exit(1))''')
        subprocess.run(['node', build], check=True)
        (t / 'run.cjs').write_text(f"globalThis.window={{location:{{origin:'',pathname:'/',hash:''}},addEventListener(){{}},matchMedia:()=>({{matches:false,addEventListener(){{}}}})}};globalThis.localStorage=globalThis.sessionStorage={{getItem:()=>null,setItem(){{}}}};globalThis.document={{cookie:'',documentElement:{{getAttribute:()=>null,classList:{{contains:()=>false}}}},addEventListener(){{}},querySelector:()=>null}};require({json.dumps(str(t / 'o.cjs'))})")
        subprocess.run(['node', t / 'run.cjs', t / 'o.json'], check=True, stderr=subprocess.DEVNULL)
        d = json.loads((t / 'o.json').read_text())
    for k in ('Terms', 'Privacy'):
        d[k] = legal(d[k])
    for k, v in d.items():
        save(f'content/{k.lower()}', v)
    print('content', {k: len(v) for k, v in d.items()})
    for f in (WEB / 'public/content/prophets').glob('*.json'):
        p = json.loads(f.read_text())
        save(f'prophets/{f.stem}', p)


def legal(html):
    """Headings and paragraphs of a legal page, without its menus."""
    import html as h
    text = lambda x: re.sub(r'\s+', ' ', h.unescape(re.sub(r'<[^>]+>', '', x))).strip()
    rows, seen = [], False
    for tag, body in re.findall(r'<(h1|h2|h3|p|li)\b[^>]*>(.*?)</\1>', html, re.S):
        t = text(body)
        if tag == 'h2':
            seen = True
            t = re.sub(r'^\d+[.)]?\s*', '', t)
        if t and seen:
            rows.append({'k': tag, 't': t})
    return rows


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
    n += save('lessons', [{'m': m, 'u': u['slug'], 't': u['title'], 's': u.get('summary', ''), 'n': u.get('est_minutes', 0)} for m in [x['slug'] for x in got['/islam/modules']['results']] for u in got.get(f'/islam/modules/{m}', {}).get('units', [])])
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
        small = [{'n': r['number'], 'c': r.get('chapter_number', 0), 'a': r['arabic'], 'e': r['translation'], 'g': r['grade'], 'b': r.get('narrator', ''), **({} if r.get('is_publishable', True) else {'x': 1})} for r in rows]  # x: shown on the site with a caution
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
    found |= {t['img'] for t in json.loads((OUT / 'content/topics.json').read_text()) if t.get('img')}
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
    save('recited', SURAHS)
    print('surahs', len(list(folder.iterdir())), sum(f.stat().st_size for f in folder.iterdir()) // 1024, 'KB')


def site():
    """The built website, for the 3D world. Its page is the live one, without the sign-in settings."""
    to = HERE / 'assets/site'
    shutil.rmtree(to, ignore_errors=True)
    spa = REPO / 'static/spa'
    keep = ['js', 'css', 'json', 'glb', 'webp', 'svg', 'woff2', 'wasm', 'html']
    n = 0
    for f in spa.rglob('*'):
        if f.is_file() and f.suffix[1:] in keep and f.name not in ('precache.json', 'sw.js') and 'content/prophets' not in str(f):
            d = to / 'spa' / f.relative_to(spa)
            d.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy(f, d)
            n += f.stat().st_size
    page = fetch(args.api + '/app/').decode()
    for pattern in (r'<link[^>]+fonts\.g[^>]+>', r'<noscript>.*?</noscript>', r'<link[^>]+cdnjs[^>]+>', r"guide: \{.*?\}"):
        page = re.sub(pattern, 'guide: {}' if pattern.startswith('guide') else '', page, flags=re.S)
    page = re.sub(r'(supabaseUrl|supabaseAnonKey): "[^"]*"', r'\1: ""', page)
    page = re.sub(r'(loader: \{[^}]*"enabled": )true', r'\1false', page, count=1)
    # The live page may name an older or newer build than the one packed here.
    def built(m):
        name = m[1]
        if (to / 'spa' / name).exists():
            return m[0]
        same = list((to / 'spa').glob(re.sub(r'-[\w-]{8}(\.\w+)$', r'-????????\1', name)))
        if len(same) != 1:
            raise SystemExit(f'The page needs {name}, and the build has {len(same)} files like it')
        return '/static/spa/' + same[0].name
    page = re.sub(r'/static/spa/([\w./-]+)', built, page)
    # Its other styles and marks, so that it needs no connection.
    for src in sorted(set(re.findall(r'(?:href|src)="(/static/(?!spa/)[^"?]+\.(?:css|svg|webp|js))', page))):
        name = 'spa/page/' + src[8:].replace('/', '-')
        (to / name).parent.mkdir(exist_ok=True)
        (to / name).write_bytes(fetch(args.api + src))
        page = page.replace(src, '/static/' + name)
    # The stage has its own help; the website's hint about cards would lie over it.
    page = page.replace('<head>', '<head><script>try{localStorage.setItem("namets:tuck-hint","1")}catch(e){}</script>', 1)
    (to / 'index.html').write_text(page)
    print('site', n // 1024 // 1024, 'MB')


ALL = [content, text, quran, hadith, tajweed, images, files, words, surahs, site]
if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('parts', nargs='*')
    p.add_argument('--api', default=LIVE)
    p.add_argument('--hadith-api', help='a faster copy of the same hadith, such as a local server')
    p.add_argument('--modules', help='node_modules of the website, when it is not in frontend/app')
    args = p.parse_args()
    for part in ALL:
        if not args.parts or part.__name__ in args.parts:
            t = time.time()
            part()
            print(f'  {part.__name__} took {time.time() - t:.0f}s', flush=True)
