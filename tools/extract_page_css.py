#!/usr/bin/env python3
"""Move <style> blocks out of templates into grouped, page-scoped CSS files with theme-aware colours.
  extract_page_css.py [--dry]            move <style> blocks (run from the project root, on the original templates)
  extract_page_css.py --convert FILE...  only make colours in plain CSS files theme-aware (in place)"""
import re, glob, os, sys, colorsys, collections, json, heapq
DRY = '--dry' in sys.argv
SKIP = ('staticfiles/', 'static/', 'templates/emails/', 'communications/templates/emails/', 'templates/print_base.html', 'templates/accounts/password_reset_email.html')
BASES = {'templates/base.html', 'templates/app_base.html', 'templates/public_base.html'}
NAMED = {'white': (255, 255, 255), 'black': (0, 0, 0)}
COL_RE = r'#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\bwhite\b|\bblack\b'

def parse_color(tok):
    t = tok.strip().lower()
    if t in NAMED: return NAMED[t] + (1.0,)
    m = re.fullmatch(r'#([0-9a-f]{3,8})', t)
    if m:
        h = m.group(1)
        if len(h) in (3, 4): h = ''.join(c * 2 for c in h)
        if len(h) == 6: return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 1.0)
        if len(h) == 8: return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), int(h[6:8], 16) / 255)
        return None
    m = re.fullmatch(r'rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)', t)
    if m:
        a = m.group(4); a = 1.0 if a is None else (float(a[:-1]) / 100 if a.endswith('%') else float(a))
        return (int(m.group(1)), int(m.group(2)), int(m.group(3)), a)
    return None
def lum(c): return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255
def sat(c): return colorsys.rgb_to_hsv(c[0] / 255, c[1] / 255, c[2] / 255)[1]
def neutral(c): return sat(c) < 0.18

def conv_value(prop, val, ctx):
    v = val.strip(); imp = ''
    if v.endswith('!important'): v = v[:-10].strip(); imp = ' !important'
    c = parse_color(v)
    if not c: return val
    if prop in ('background', 'background-color'):
        if neutral(c) and lum(c) >= .93 and .08 <= c[3] < .95: return 'color-mix(in srgb, var(--n-surface) %d%%, transparent)%s' % (round(c[3] * 100), imp)
        if neutral(c) and c[3] >= .95:
            if lum(c) >= .985: return 'var(--n-surface)' + imp
            if lum(c) >= .88: return 'var(--n-surface2)' + imp
        return val
    if prop in ('border-color', 'border-top-color', 'border-bottom-color', 'border-left-color', 'border-right-color', 'outline-color'):
        return 'var(--n-line)' + imp if neutral(c) and c[3] >= .5 and .8 <= lum(c) <= .96 else val
    if prop == 'color':
        if ctx.get('chromatic_bg'): return val
        if c[3] >= .5 and lum(c) < .3 and (neutral(c) or sat(c) > .18):
            if c[3] >= .95: return 'var(--n-ink)' + imp
            return 'color-mix(in srgb, var(--n-ink) %d%%, transparent)%s' % (round(c[3] * 100), imp)
        if neutral(c) and c[3] > .5 and .3 <= lum(c) < .62: return 'var(--n-mut)' + imp
    return val

def conv_border_shorthand(val):
    m = re.fullmatch(r'\s*(?P<w>\S+)\s+(?P<st>solid|dashed|dotted)\s+(?P<c>' + COL_RE + r')\s*(?P<imp>!important)?\s*', val)
    if not m: return val
    c = parse_color(m.group('c'))
    if c and neutral(c) and c[3] >= .5 and .8 <= lum(c) <= .96: return '%s %s var(--n-line)%s' % (m.group('w'), m.group('st'), ' !important' if m.group('imp') else '')
    return val

def conv_decls(decl_text):
    parsed = []
    for d in [d for d in re.split(r';(?![^(]*\))', decl_text) if d.strip()]:
        if ':' not in d: parsed.append((None, d)); continue
        p, v = d.split(':', 1); parsed.append((p.strip().lower(), v))
    ctx = {'chromatic_bg': False}
    for p, v in parsed:
        if p in ('background', 'background-color'):
            c = parse_color(v.replace('!important', ''))
            if c is None or not (neutral(c) and c[3] >= .95 and lum(c) >= .88): ctx['chromatic_bg'] = True
    out = []
    for p, v in parsed:
        if p is None: out.append(v.strip()); continue
        nv = conv_border_shorthand(v) if p in ('border', 'border-top', 'border-bottom', 'border-left', 'border-right') else conv_value(p, v, ctx)
        out.append('%s: %s' % (p, nv.strip()))
    return ';\n  '.join(out)

def parse_blocks(css):
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    i, n, out = 0, len(css), []
    while i < n:
        j = i
        while j < n and css[j] not in '{;': j += 1
        if j >= n: break
        if css[j] == ';': out.append((css[i:j].strip(), None)); i = j + 1; continue
        pre = css[i:j].strip(); depth, k = 1, j + 1
        while k < n and depth:
            if css[k] == '{': depth += 1
            elif css[k] == '}': depth -= 1
            k += 1
        out.append((pre, css[j + 1:k - 1])); i = k
    return out

def split_sel(pre):
    parts, depth, cur = [], 0, ''
    for ch in pre:
        if ch in '([': depth += 1
        if ch in ')]': depth -= 1
        if ch == ',' and depth == 0: parts.append(cur.strip()); cur = ''
        else: cur += ch
    if cur.strip(): parts.append(cur.strip())
    return parts

def scope_sel(sel, cls):
    s = sel.strip()
    if re.match(r'^(html|:root)\b', s):
        rest = re.sub(r'^(html|:root)\s*', '', s)
        if rest.startswith('body'): return 'html ' + rest.replace('body', 'body.' + cls, 1)
        return 'body.' + cls + (' ' + rest if rest else '')
    if re.match(r'^body\b', s): return re.sub(r'^body', 'body.' + cls, s, count=1)
    if s.startswith(('from', 'to')) or re.fullmatch(r'\d+%', s): return s
    return 'body.' + cls + ' ' + s

def flat_rules(css, wrap=()):
    for pre, body in parse_blocks(css):
        if body is None:
            if pre.startswith('@import'): yield (wrap, pre, '')
            continue
        if pre.startswith('@') and not re.match(r'@(-webkit-)?keyframes|@font-face', pre): yield from flat_rules(body, wrap + (pre,))
        else: yield (wrap, pre, body)

def emit_rule(pre, body, clss):
    if pre.startswith('@import'): return pre + ';'
    if pre.startswith('@'): return pre + '{' + body.strip() + '}'
    sels = ',\n'.join((x.strip() if c is None else scope_sel(x, c)) for x in split_sel(pre) for c in clss)
    return sels + '{\n  ' + conv_decls(body).strip() + '\n}'

def merge_order(seqs):
    """One order for all rules that keeps every template's own order (cycles are broken by first appearance)."""
    first = {}; succ = collections.defaultdict(set); indeg = collections.defaultdict(int)
    for seq in seqs:
        for i, k in enumerate(seq):
            first.setdefault(k, len(first))
            if i and seq[i - 1] != k and k not in succ[seq[i - 1]]: succ[seq[i - 1]].add(k); indeg[k] += 1
    heap = [(first[k], k) for k in first if indeg[k] == 0]; heapq.heapify(heap); done = set(); out = []
    while len(out) < len(first):
        if not heap:
            k = min((k for k in first if k not in done), key=lambda x: first[x]); heap = [(first[k], k)]
        _, k = heapq.heappop(heap)
        if k in done: continue
        done.add(k); out.append(k)
        for n in succ[k]:
            indeg[n] -= 1
            if indeg[n] <= 0 and n not in done: heapq.heappush(heap, (first[n], n))
    return out

def slug(path):
    p = re.sub(r'^templates/', '', path); p = re.sub(r'\.html$', '', p); p = re.sub(r'(^|/)templates/', r'\1', p)
    return re.sub(r'[^a-z0-9]+', '-', p.lower()).strip('-')
def group(path):
    parts = path.split('/')
    if parts[0] == 'templates': return 'site' if len(parts) == 2 else 'site-' + parts[1]
    return parts[0]

def main():
    files = sorted(f for f in glob.glob('**/*.html', recursive=True) if not f.startswith(SKIP) and f not in BASES)
    groups = collections.defaultdict(list); count = 0; skipped = []
    parents = set()
    for f in glob.glob('**/*.html', recursive=True):
        if f.startswith(('staticfiles', 'static/')): continue
        m = re.search(r'{%\s*extends\s+["\']([^"\']+)["\']', open(f, encoding='utf-8').read())
        if m: parents.add(m.group(1))
    def is_parent(path): return any(path == p or path.endswith('/templates/' + p) or path == 'templates/' + p for p in parents)
    for f in files:
        s = open(f, encoding='utf-8').read()
        blocks = list(re.finditer(r'<style[^>]*>(.*?)</style>', s, re.S))
        if not blocks: continue
        if any('{{' in b.group(1) or '{%' in b.group(1) for b in blocks): skipped.append((f, 'template tags in css')); continue
        extends = re.search(r'{%\s*extends\s+["\']([^"\']+)["\']', s); has_body = re.search(r'<body\b', s)
        if not extends and not has_body: skipped.append((f, 'fragment (no extends, no body)')); continue
        cls = 'pg-' + slug(f); css = '\n'.join(b.group(1) for b in blocks); parent = is_parent(f)
        if parent: cls = None
        groups[group(f)].append((f, cls, css))
        link = '<link rel="stylesheet" href="{% static \'css/pages/' + group(f) + '.css\' %}">'
        state = {'first': True}
        def rep(m):
            if state['first']: state['first'] = False; return link
            return ''
        new = re.sub(r'<style[^>]*>.*?</style>', rep, s, flags=re.S)
        if not re.search(r'{%\s*load\b[^%]*\bstatic\b', new):
            new = re.sub(r'({%\s*extends[^%]*%})', r'\1\n{% load static %}', new, count=1) if extends else '{% load static %}\n' + new
        if parent: pass
        elif extends:
            blk = 'bodyclass' if extends.group(1).startswith('admin/') else 'body_class'
            if 'block ' + blk not in new:
                new = re.sub(r'({%\s*extends[^%]*%})', lambda m: m.group(1) + '\n{% block ' + blk + ' %}' + ('{{ block.super }} ' if blk == 'bodyclass' else '') + cls + '{% endblock %}', new, count=1)
        else:
            new = re.sub(r'<body\b([^>]*)>', lambda m: '<body%s>' % (re.sub(r'class="([^"]*)"', lambda k: 'class="%s %s"' % (k.group(1), cls), m.group(1)) if 'class="' in m.group(1) else m.group(1) + ' class="' + cls + '"'), new, count=1)
        count += 1
        if not DRY: open(f, 'w', encoding='utf-8').write(new)
    os.makedirs('static/css/pages', exist_ok=True); sizes = {}
    for g, items in groups.items():
        seqs = []; info = {}
        for f, cls, css in items:
            seq = []
            for wrap, pre, body in flat_rules(css):
                key = (wrap, re.sub(r'\s+', ' ', pre), re.sub(r'\s+', ' ', body).strip())
                if key not in info: info[key] = (wrap, pre, body, [])
                if cls not in info[key][3]: info[key][3].append(cls)
                if key not in seq: seq.append(key)
            seqs.append(seq)
        txt = '/* Page styles for "%s": moved out of the templates. Every rule is scoped by a body class (body.pg-<template>) and neutral colours use theme variables, so light/dark and personal colours apply. */\n' % g
        for key in merge_order(seqs):
            wrap, pre, body, clss = info[key]
            rule = emit_rule(pre, body, clss)
            for w in reversed(wrap): rule = w + '{' + rule + '}'
            txt += rule + '\n'
        sizes[g] = len(txt)
        if not DRY: open('static/css/pages/%s.css' % g, 'w', encoding='utf-8').write(txt)
    print(json.dumps({'templates_changed': count, 'groups': sizes, 'skipped': skipped}, indent=1))

def convert_file(path):
    css = open(path, encoding='utf-8').read()
    if css.startswith('/* theme-aware */'): return 'already converted'
    def walk(txt):
        res = []
        for pre, body in parse_blocks(txt):
            if body is None: res.append(pre + ';'); continue
            if pre.startswith('@') and not re.match(r'@(-webkit-)?keyframes|@font-face', pre): res.append(pre + '{\n' + walk(body) + '\n}')
            elif pre.startswith('@'): res.append(pre + '{' + body.strip() + '}')
            else: res.append(pre + '{\n  ' + conv_decls(body).strip() + '\n}')
        return '\n'.join(res)
    new = '/* theme-aware */\n' + walk(css)
    if not DRY: open(path, 'w', encoding='utf-8').write(new)
    return len(css), len(new)

if '--convert' in sys.argv:
    for f in [a for a in sys.argv[1:] if not a.startswith('--')]: print(f, convert_file(f))
else: main()
