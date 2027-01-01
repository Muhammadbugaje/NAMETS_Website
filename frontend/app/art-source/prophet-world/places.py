"""The places of the prophet world. Each function builds one scene.

Notes and references are shown to visitors, so keep them exact:
Q = Qur'an, H = hadith, T = tradition. Never add a person, prophet or angel.
"""
import math

from kit import *  # noqa: F403

PLACES = []


def place(slug, key, title, note, ref, chapter, sky='day', weather='', eye=(0, -17, 6), look=(0, 0, 2), sound='wind'):
    def add(fn):
        PLACES.append(dict(id=f'{slug}-{key}', slug=slug, title=title, note=note, ref=ref, chapter=chapter,
                           sky=sky, weather=weather, eye=eye, look=look, sound=sound, build=fn))
        return fn
    return add


# ------------------------------------------------------------------- land shapes
def land(amp=1.2, flat=7, far=9, f=.06, o=0.0, bump=.1, sharp=False):
    def h(x, y):
        r = math.hypot(x, y)
        front = smooth(-6, 4, y)
        v = n2(x, y, f, o) * amp * smooth(flat, flat + 12, r) * (.35 + .65 * front) + n2(x, y, .35, o) * bump
        hill = n2(x, y, .035, o + 9)
        hill = (1 - abs(hill) * 2) ** 2 if sharp else .55 + hill
        return v + far * smooth(24, 70, r) * max(.1, hill) * (.25 + .75 * front)
    return h


def dunes(amp=1.6, o=0.0, far=6):
    def h(x, y):
        r = math.hypot(x, y)
        w = x * .16 + y * .07 + n2(x, y, .05, o) * 3
        crest = abs((w % 1) * 2 - 1)
        return crest * amp * smooth(6, 20, r) * (.3 + .7 * smooth(-8, 4, y)) + n2(x, y, .3, o) * .08 + far * smooth(30, 80, r) * (.4 + n2(x, y, .04, o + 4))
    return h


def soil(a, b, scale=.12, steep=ROCK, high=None, line=8):
    def c(x, y, z, up):
        k = mix(a, b, .5 + n2(x, y, scale) * 1.3)
        if steep:
            k = mix(steep, k, smooth(.55, .85, up))
        if high:
            k = mix(k, high, smooth(line, line + 5, z))
        return k
    return c


sand = soil(SAND, SAND2, steep=SAND2)
green = soil(GRASS, GRASS2)
dry = soil(rgb(0xc7a873), rgb(0xa5834f))


def greenery(S, trees=14, tufts=40, flowers=0, r1=30, ok=None, kinds=None):
    kinds = kinds or [S.tree, S.olive, S.cypress]
    S.scatter(trees, lambda x, y: S.rand.choice(kinds)(x, y, S.rand.uniform(.8, 1.4)), 9, r1, ok)
    S.scatter(tufts, lambda x, y: S.tuft(x, y, S.rand.uniform(.8, 1.5)), 2, 18, ok, False)
    cols = [rgb(0xe05d6f), rgb(0xf0c14b), rgb(0xf4efe4), rgb(0x8d6fc9)]
    S.scatter(flowers, lambda x, y: S.flower(x, y, S.rand.choice(cols)), 1.5, 13, ok, False)


def stones(S, n=16, c=ROCK, c2=ROCK2, r0=6, r1=32, big=1.4, ok=None):
    S.scatter(n, lambda x, y: S.rock(x, y, S.rand.uniform(.25, big), c, c2), r0, r1, ok)


def flock(S, name, at, n, r, c=WHITE, s=1.0):
    S.part(name, at)
    for k in range(n):
        a = TAU * k / n + S.rand.uniform(-.2, .2)
        q = r * S.rand.uniform(.75, 1.15)
        S.bird(at[0] + math.cos(a) * q, at[1] + math.sin(a) * q, at[2] + S.rand.uniform(-.7, .7), a + math.pi / 2, s, c, S.rand.uniform(.1, .6))
    S.group = 'land'


def stream(S, h, width=2.2, bend=2.5, level=-.25, o=0):
    """Cut a stream through a height function, from the far side to the near side."""
    mid = lambda y: bend * math.sin(y * .16 + o) + 1.5 * math.sin(y * .07 + o)
    return (lambda x, y: h(x, y) - 1.3 * (1 - smooth(width * .5, width * 1.5, abs(x - mid(y)))) * (1 - .0 * y)), mid


# ------------------------------------------------------------------- the tree
def polyline(pts):
    """Distance from a point to a winding line."""
    def d(x, y):
        best = 1e9
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            dx, dy = bx - ax, by - ay
            t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
            best = min(best, math.hypot(x - ax - t * dx, y - ay - t * dy))
        return best
    return d


def curve(pts, n=7):
    """A smooth line through points."""
    P = [pts[0]] + pts + [pts[-1]]
    out = []
    for i in range(1, len(P) - 2):
        for k in range(n):
            t = k / n
            out.append(tuple(.5 * (2 * P[i][j] + (P[i + 1][j] - P[i - 1][j]) * t + (2 * P[i - 1][j] - 5 * P[i][j] + 4 * P[i + 1][j] - P[i + 2][j]) * t * t
                                   + (3 * P[i][j] - P[i - 1][j] - 3 * P[i + 1][j] + P[i + 2][j]) * t ** 3) for j in (0, 1)))
    return out + [pts[-1]]


def pyramid(S, x, y, w, h, c=SAND):
    """Stepped courses, a worn cap, and a dark doorway."""
    with S.on(x, y, .5, dz=-.6):
        n = max(7, int(h / 1.1))
        for k in range(n):
            a, b = 1 - k / n, 1 - (k + .82) / n
            S.box(w * a, w * a, h / n, mix(c, SAND2, S.rand.random() * .5), z=h * k / n, taper=b / a, top=mix(c, WHITE, .2))
        S.box(w * .07, .4, h * .09, DARK, 0, -w * .475, .3)


def boat(S, L=3.2, c=WOOD, sail=LIME, s=1.0):
    """A small river boat with one leaning sail."""
    ts = [-1 + i / 5 for i in range(11)]
    rib = lambda t, k: (.62 * s * (1 - abs(t) ** 2.2 * .96) * (.35 + .65 * k), (.6 * k + abs(t) ** 3 * .75) * s)
    for a, b in zip(ts, ts[1:]):
        for sd in (1, -1):
            (w0, z0), (w1, z1), (w2, z2), (w3, z3) = rib(a, 0), rib(b, 0), rib(b, 1), rib(a, 1)
            q = [(a * L, -w0 * sd, z0), (b * L, -w1 * sd, z1), (b * L, -w2 * sd, z2), (a * L, -w3 * sd, z3)]
            S.face(q[::sd], c); S.face(q[::-sd], WOOD2)
        (w0, z0), (w1, z1) = rib(a, .55), rib(b, .55)
        S.face([(a * L, -w0, z0), (b * L, -w1, z1), (b * L, w1, z1), (a * L, w0, z0)], SAND2)
    S.path([(.4 * s, 0, .3), (.5 * s, 0, 3.6 * s)], .06 * s, WOOD, 5); S.path([(-1.7 * s, 0, 1.2 * s), (1.5 * s, 0, 4.6 * s)], .045 * s, WOOD, 4)
    for f in (1, -1):
        for k in range(3):
            p = lambda t, e: ((-1.7 + 3.2 * t) * s + e * 1.1 * s * (1 - t), .28 * s * e * math.sin(t * math.pi), (1.2 + 3.4 * t) * s - e * .9 * s * (1 - t))
            t0, t1 = k / 3, (k + 1) / 3
            S.face([p(t0, 0), p(t1, 0), p(t1, 1), p(t0, 1)][::f], sail if k % 2 == 0 else mix(sail, CLOTH, .25))


def palace(S, x, y, s=1.0, rot=0.0):
    """Sulayman's palace: terraces, white towers, teal and gold domes, falling water."""
    with S.on(x, y, rot, s):
        for k, (w, d, z) in enumerate(((26, 20, 0), (20, 14, 1.8), (14, 9, 3.6))):
            S.box(w, d, 1.9, mix(LIME, SAND, .25 + k * .05), 0, k * 2, z, .985, LIME)
            for i in range(int(w / 1.3)):
                S.box(.5, .5, .5, LIME, -w / 2 + .7 + i * 1.3, k * 2 - d / 2 + .3, z + 1.9)
        S.box(9, 6, 6, LIME, 0, 4.6, 5.4); S.arch(3, 4.6, .6, GOLD, 0, 1.5, 5.4, .4); S.box(2.9, .2, 4.2, INDIGO, 0, 1.62, 5.4)
        S.tube(18, 3.1, 3.1, .9, GOLD, 0, 4.6, 11.4); S.dome(3, TEAL, 0, 4.6, 12.3, 18, 7, 1.25); S.tube(8, .2, 0, 2, GOLD, 0, 4.6, 15.9)
        for q in (-1, 1):
            for px, py, r, h in ((6.2, 2.2, 1.25, 11), (8.4, 6.6, 1.5, 14), (11.6, -7.6, 1.5, 7), (11.4, 7.6, 1.2, 9), (4.4, 8.4, 1.1, 15.5)):
                S.tube(12, r, r * .86, h, LIME, q * px, py, 0); S.tube(12, r * 1.15, r * 1.15, .35, GOLD, q * px, py, h)
                S.dome(r * 1.02, TEAL if px != 8.4 else GOLD, q * px, py, h + .3, 12, 5, 1.5); S.tube(6, .09, 0, 1, GOLD, q * px, py, h + 1.7 * r)
                for j in range(int(h / 2.4)):
                    S.glowbox(.34, .1, .7, q * px, py - r * .96, 1.5 + j * 2.3)
            for j in range(4):
                S.glowbox(.5, .1, 1.1, q * (2.2 + (j % 2) * 1.3), 1.56, 6.4 + (j // 2) * 2.2)
            S.push(q * 7.6, -3.2, 3.7); S.cypress(0, 0, .8) if False else S.tube(7, .5, 0, 2.6, LEAF2); S.__exit__()
            for j in range(4):
                S.push(q * (3.2 + j * 2.3), -8.4, 1.9); S.blob(.7, LEAF, z=.3, sz=.7, shade=LEAF2); S.__exit__()
        S.steps(4, 8, WHITE, 0, -13.2, 0, .24, .45)


def banner(S, x, y, h=5, c=CLOTH, w=1.8):
    with S.on(x, y):
        S.path([(0, 0, 0), (0, 0, h)], .07, WOOD, 4); S.blob(.13, GOLD, z=h + .08, rough=0, sub=0); S.sway = .9
        for f in (1, -1):
            S.face([(0, 0, h - .1), (w, 0, h - .5), (0, 0, h - 1.5)][::f], c)
        S.sway = 0


def ant(S, x, y, a, s=.55, z=None, at=None):
    with (S.on(x, y, a, s) if at is None else S.push(x, y, at, a, s)):
        c = rgb(0x3a211a)
        S.blob(.2, c, -.34, 0, .22, 1, 0, sx=1.4); S.blob(.12, c, 0, 0, .2, 0, 0, sx=1.3); S.blob(.15, c, .27, 0, .24, 1, 0)
        for k in (-.14, 0, .14):
            for q in (1, -1):
                S.path([(k, 0, .2), (k * 1.6, q * .22, .3), (k * 2.2, q * .4, 0)], .018, c, 3)
        for q in (1, -1):
            S.path([(.36, .05 * q, .3), (.55, .14 * q, .46)], .012, c, 3)


@place('', 'tree', 'The tree of the prophets', '', '', '', 'dusk', 'fireflies', (0, -31, 9.6), (0, 0, 7.9), 'garden')
def tree_of_prophets(S):
    """The original olive tree, in the middle of all the lands the stories happened in."""
    import gzip
    import json
    from pathlib import Path
    old = json.load(gzip.open(Path(__file__).with_name('olive.json.gz')))
    river = curve([(-14, 82), (-20, 54), (-31, 34), (-34, 12), (-33, -8), (-22, -21), (-4, -20), (12, -18.5), (25, -9), (31, 5), (40, 18)])
    far_river = polyline(river)
    sea = lambda x, y: 1 - math.hypot((x - 64) / 34, (y - 34) / 30) + n2(x, y, .09, 4) * .18
    ring = 25.0

    def h(x, y):
        r = math.hypot(x, y)
        a = math.degrees(math.atan2(y, x)) % 360
        v = n2(x, y, .09, 3) * 1.5 * smooth(8, 22, r) + n2(x, y, .4) * .1
        back = smooth(48, 66, a) * (1 - smooth(112, 136, a))
        ridge = (1 - abs(n2(x, y, .034, 11)) * 2) ** 2
        v += 30 * smooth(54, 84, r) * back * (.25 + ridge)
        dune = abs((((x * .1 + y * .05 + n2(x, y, .05, 2) * 2) % 1) * 2) - 1)
        v += dune * 2.6 * smooth(27, 40, r) * smooth(150, 185, a) * (1 - smooth(300, 330, a)) + 5 * smooth(62, 90, r) * (1 - back) * (.5 + n2(x, y, .05, 8))
        v += 5.4 * math.exp(-((x - 23) ** 2 + (y - 52) ** 2) / 90) + 7 * math.exp(-((x - 2) ** 2 + (y - 46) ** 2) / 14)
        # Flat places for the caravan road and for everything that is built.
        v = v * smooth(0, 3.4, abs(r - ring)) + .25 * (1 - smooth(0, 3.4, abs(r - ring)))
        for bx, by, br in FLATS:
            k = 1 - smooth(br, br + 5, math.hypot(x - bx, y - by)); v += (.3 - v) * k
        v += 1.7 * math.exp(-(r * r) / 34)
        k = 1 - smooth(1.3, 3.8, far_river(x, y)); v += (-1.7 - v) * k
        k = smooth(-.03, .2, sea(x, y)); v += (-5 - v) * k
        return v

    def paint(x, y, z, up):
        r = math.hypot(x, y); a = math.degrees(math.atan2(y, x)) % 360
        desert = smooth(150, 195, a) * (1 - smooth(290, 325, a)) * smooth(24, 34, r) + smooth(-46, -58, x) if False else max(smooth(150, 190, a) * (1 - smooth(285, 320, a)) * smooth(26, 34, r), smooth(118, 136, a) * (1 - smooth(200, 230, a)) * smooth(30, 40, r))
        c = mix(green(x, y, z, up), sand(x, y, z, 1), max(desert, .25 * smooth(20, 50, r)))
        c = mix(c, mix(LEAF, GRASS, .6), .6 * (1 - smooth(3, 7, far_river(x, y))))
        c = mix(c, rgb(0xd9bd8c), 1 - smooth(.9, 1.7, abs(r - ring)))
        c = mix(c, SAND, smooth(-.16, -.05, sea(x, y)))
        if z > 7:
            c = mix(mix(ROCK2, ROCK, up), WHITE, smooth(15, 21, z))
        return mix(ROCK, c, smooth(.45, .8, up)) if z > 2 else c

    FLATS = [(-50, 48, 15), (-68, 32, 9), (-14, 34, 6), (10, 37, 7), (40, 70, 15), (-43, 22, 6), (-60, -12, 6)]
    S.ground(h, paint, seg=108, rings=46, reach=96)
    S.water(-.55, rgb(0x55b3b4), SEA2, seg=96, rings=34, reach=96, keep=lambda x, y: far_river(x, y) < 5 or sea(x, y) > -.15)
    dry_land = lambda x, y: far_river(x, y) > 4.4 and sea(x, y) < -.1 and abs(math.hypot(x, y) - ring) > 2.2

    # ---- the olive tree itself, straightened a little so it stands over its root
    # The old model starts 1.45 above its own zero and off to one side: bring its
    # foot to the middle of the mound and sink it into the earth.
    lean = lambda z: 1.6 + .4 * smooth(1.4, 5.5, z)
    foot = lambda z: 2.0 * (1 - smooth(1.4, 8, z))
    base = h(0, 0) - 1.45 - .7
    fix = lambda p: (p[0] - lean(p[2]), p[1] + foot(p[2]), p[2] + base)
    S.part('grow-wood')
    bark, bark2 = rgb(0x9a8468), rgb(0x5d4b3b)
    for w in old['wood']:
        v = [fix(p) for p in w['v']]
        root = 'oot' in w['n']
        for f in w['f']:
            z = sum(v[i][2] for i in f) / 3
            S.face([v[i] for i in f], mix(bark2, bark, .35 + n2(v[f[0]][0] * 2, v[f[0]][2] * 2, 1.3) * .9 + (0 if root else .15)), .07)
    for i in range(11):
        a = TAU * i / 11 + n2(i, 3) * .5; far = 2.6 + 1.9 * abs(n2(i, 7, 1)) * 2; bend = n2(i, 5) * 1.4
        pts = [(math.cos(a + bend * t) * (.35 + far * t), math.sin(a + bend * t) * (.35 + far * t)) for t in (0, .22, .45, .7, 1)]
        S.path([(x, y, h(x, y) + z) for (x, y), z in zip(pts, (1.5, .62, .24, .1, -.3))], .42, mix(bark2, bark, .5 + n2(i, 1) * .6), 7, .07)
    S.part('grow-leaves')
    tones = [rgb(0x8fb35a), rgb(0xa9c873), rgb(0x769a4c), rgb(0xc4d79a), rgb(0x9cc062)]
    for i, (a, b, w, c, olive) in enumerate(old['leaves']):
        if not olive and i % 9 > 4:
            continue
        a, b, w = Vector(fix(a)), Vector(fix(b)), Vector(w)
        m, ax = (a + b) / 2, (b - a)
        if olive:
            S.blob(.13, rgb(0x4a3550), *m, 0, 0); continue
        grow = 1.62
        a, b = m - ax * .5 * grow, m + ax * .5 * grow
        w = w.normalized() * max(w.length * grow * 1.15, ax.length * .26)
        up = (b - a).cross(w)
        q = [a, m + w, b, m - w]
        if up.y < 0:
            q = q[::-1]
        out = math.hypot(m.x - .2, m.z - base - 10.5) / 8
        S.sway = .35
        S.face(q if up.y >= 0 and False else q, mix(mix(rgb(0x5d8244), S.rand.choice(tones), smooth(.1, .6, out)), rgb(0xd7d79a), .18 * smooth(.6, 1.1, out) * smooth(.4, 1, (m.z - base) / 18)), .12)
    S.sway = 0
    S.group = 'land'
    S.leaves = [(x - lean(z), y - .25, z + base) for _, x, y, z, _ in old['names']]

    # ---- twenty-five places around it, one for each prophet
    marks = {}
    def mark(n, x, y, dz=0):
        marks[n] = (x, y, h(x, y) + dz)
    mark(1, -9.6, -13.6)
    for k in range(5):
        a = TAU * k / 5 + .5; S.tree(-9.6 + math.cos(a) * 2.5, -13.4 + math.sin(a) * 1.8, .95, S.rand.choice([LEAF, GRASS]), LEAF2, 1.5, 1.2, S.rand.choice([rgb(0xe2572f), GOLD, rgb(0xb8324a)]))
    mark(2, 2, 46, .5)
    with S.on(2, 46, .2, 1.5):
        S.box(1.8, .9, .1, WOOD, z=.6); S.box(.12, .7, .6, WOOD2, -.75); S.box(.12, .7, .6, WOOD2, .75); S.box(.9, .55, .04, WHITE, z=.72)
    S.lantern(3.4, 46, h(3.4, 46) + 1.2, 1.7)
    mark(3, 23, 52, 1)
    with S.on(23, 52, -.35, 1.15, dz=.3):
        ark(S)
    mark(4, -42, -32)
    for k in range(9):
        S.column(-46 + (k % 3) * 3.6, -36 + (k // 3) * 3.8, h(-46 + (k % 3) * 3.6, -36 + (k // 3) * 3.8) - .2, 4.5 + S.rand.uniform(0, 5), .55, rgb(0xcf9b6c), GOLD)
    mark(5, -58, -12)
    with S.on(-62, -12, -math.pi / 2 - .1):
        S.blob(7, RED, 0, 3.6, 3.2, 2, .22, 1.3, .6, 1.25, RED2); S.box(6.4, 1.2, 7.4, mix(RED, SAND, .35), 0, -1.1, -.2, .97)
        for q in (-2.4, -.9, .9, 2.4):
            S.tube(8, .3, .26, 4.6, mix(RED, SAND, .55), q, -1.9, .2); S.box(.8, .5, .35, mix(RED, SAND, .6), q, -1.9, 4.7)
        S.box(6.8, .9, .7, mix(RED, SAND, .5), 0, -1.7, 5.1); S.box(1.3, .3, 3, DARK, 0, -1.72, .2)
    S.camel(-54, -8, .4, 1.5)
    mark(6, -14, 34, 1)
    S.tube(40, 7.2, 7.2, .14, WHITE, -14, 34, h(-14, 34)); S.kaaba(-14, 34, 1.05)
    mark(7, -28, -47)
    for k in range(7):
        x, y = -33 + (k % 4) * 3.4, -50 + (k // 4) * 4.2
        with S.on(x, y, S.rand.uniform(0, 6), 1, .4 if k % 2 else .1, tilt=S.rand.uniform(-.6, .6), lean=S.rand.uniform(-.6, .6)):
            S.box(3, 2.6, 2.2, mix(MUD2, ROCK2, .4)); S.box(.7, .1, 1.2, DARK, 0, -1.3, .1)
    mark(8, -4.6, 31)
    S.well(-4.6, 31.4, 1); S.tent(-1, 30.4, -.3, .8, LIME2); S.stream = None
    mark(9, 17, -31)
    S.tent(17, -30, .2, 1.2)
    for k in range(7):
        S.sheep(13 + k * 1.5, -34 - (k % 3), S.rand.uniform(0, 6))
    mark(10, 34, -18)
    S.house(34, -17, -.9, 3.4, 3, 2.4); S.house(38, -14, -1.1, 2.8, 2.6, 2); S.well(31, -20, .9); S.tree(37, -20, 1.2)
    mark(11, -43, 21)
    for k in range(6):
        x, y = -46 + (k % 3) * 3.2, 19 + (k // 3) * 3.4
        z = h(x, y); S.tube(12, 1.3, 1.15, 2.4, MUD, x, y, z - .1); S.dome(1.16, LIME, x, y, z + 2.3, 12, 4, 1.15); S.box(.5, .1, .7, DARK, x, y - 1.3, z + .8)
    S.well(-39, 18, .9)
    mark(12, -11.6, 13)
    for k in range(5):
        a = TAU * k / 5; S.rock(-11.6 + math.cos(a) * 1.9, 13 + math.sin(a) * 1.6, .8, LIME2, ROCK)
    S.pool(-11.6, 13, h(-11.6, 13) + .32, 1.7, rgb(0x6fd0cb)); S.palm(-13.8, 14.6, .85)
    mark(13, 11.4, 13.4)
    S.scales(11.4, 13.4, 1.05)
    for k, c in enumerate((CLOTH, TEAL, GOLD)):
        with S.on(8.8 + k * 2.6, 16.2, .1):
            for q in (-.9, .9):
                S.path([(q, -.6, 0), (q, -.6, 1.7)], .05, WOOD, 4); S.path([(q, .7, 0), (q, .7, 2.1)], .05, WOOD, 4)
            for f in (1, -1):
                S.face([(-1.1, -.8, 1.66), (1.1, -.8, 1.66), (1.1, .9, 2.16), (-1.1, .9, 2.16)][::f], c)
            S.box(1.7, .8, .6, WOOD); S.basket(.9, .6, .9)
    mark(14, -36, 30)
    for px, py, w, hh in ((-50, 48, 28, 20), (-70, 32, 17, 12), (-38, 64, 15, 10.5)):
        pyramid(S, px, py, w, hh)
    for k in range(26):
        t = S.rand.choice(river[16:34]); S.reed(t[0] + S.rand.choice([-1, 1]) * S.rand.uniform(2.1, 3), t[1] + S.rand.uniform(-1, 1), .8)
    mark(15, 12, 47)
    for k in range(6):
        S.tent(9 + (k % 3) * 4, 44 + (k // 3) * 4.4, S.rand.uniform(-.3, .3), .75, S.rand.choice([LIME2, rgb(0x6d4a38), WHITE]), S.rand.choice([CLOTH, TEAL, GOLD]))
    mark(16, 17, 3.4)
    with S.on(17, 3.4, -1.3):
        S.arch(1.9, 3.2, .7, LIME, thick=.45); S.box(1.8, .15, 2.9, WOOD, 0, .1); S.box(2.9, 1.6, .25, LIME2, 0, -.4)
    S.lantern(15.9, 3, h(15.9, 3) + 2.5, 1.2)
    mark(17, -17.4, 2.6)
    with S.on(-17.4, 2.6, .8):
        S.tube(8, .5, .42, .7, WOOD); S.box(1.1, .42, .3, IRON, 0, 0, .7); S.path([(.45, 0, .85), (1, 0, .9)], .13, IRON, 6, .03)
        for k in range(4):
            S.tube(10, .42, .42, .1, IRON, -1.7, .2, .5 + k * .24)
        S.path([(-1.7, .2, 0), (-1.7, .2, 1.7)], .06, WOOD, 4)
    S.fire(-18.6, 4.6, .8)
    mark(18, 40, 62, 3)
    palace(S, 40, 71, .95, .18)
    with S.on(8.8, -9.6):
        S.tube(12, .9, .25, .62, rgb(0xb9824f)); S.tube(7, .17, .17, .02, DARK, z=.63)
    mark(19, 30, -39)
    with S.on(30, -40, .4):
        S.box(4, 4, .6, LIME2); S.box(2.8, 2.8, .6, LIME2, z=.6)
        for x, y in ((-2.6, -2.6), (2.6, -2.6), (2.6, 2.6)):
            S.column(x, y, 0, 4.2, .36, LIME2, GOLD)
    mark(20, -28, -32)
    for k in range(12):
        x, y = -34 + (k % 4) * 3.3, -35 + (k // 4) * 3.6
        if dry_land(x, y):
            S.palm(x, y, .9)
    marks[21] = (56, 30, 1.5)
    mark(22, 15.6, -7.4)
    with S.on(15.6, -7.4, -1.0):
        S.box(3.4, .9, 3.6, LIME2, 0, .2); S.arch(1.7, 2.9, .5, GOLD, 0, -.35, 0, .28); S.box(1.6, .1, 2.7, INDIGO, 0, -.3); S.tube(8, .3, .3, .3, WOOD, 1.3, -1); S.blob(.24, rgb(0xc93a3f), 1.3, -1, .42, 1, .2)
    S.lantern(14.7, -7.9, h(14.7, -7.9) + 1.7, .7)
    mark(23, -1.6, -16.4)
    S.rock(-1.6, -16.2, 1.05, LIME2, ROCK); S.book(-1.6, -16.6, h(-1.6, -16.6) + .95, .1, .9, TEAL)
    for k in range(5):
        with S.push(-.6 + (k % 2) * .5, -17.8 - k * 1.05, -.62, k):
            S.blob(.55, LIME2, sz=.5)
    mark(24, 8.4, -14)
    S.palm(8.4, -13.8, .95, 4); S.on(9.8, -14.4, .3); S.box(1.3, .8, .05, INDIGO); S.__exit__()
    mark(25, 10, 37, 1)
    for a, b in (((4, 33), (4, 42)), ((4, 42), (16, 42)), ((16, 42), (16, 33)), ((4, 33), (8, 33)), ((12, 33), (16, 33))):
        S.wall(*a, *b, 1.9, MUD, .5, False)
    for k in range(10):
        S.path([(5.5 + (k % 5) * 2.2, 38 + (k // 5) * 2.4, 0), (5.5 + (k % 5) * 2.2, 38 + (k // 5) * 2.4, 2.9)], .2, WOOD, 6)
    for k in range(22):
        with S.push(4.7 + k * .5, 39.3, 3.2 + (k % 2) * .05):
            S.box(.42, 4.6, .06, mix(LEAF2, SAND2, S.rand.uniform(.2, .8)))
    for x, y in ((3, 31.6), (17.4, 34), (17.6, 39), (2.4, 40), (8, 44), (13, 31)):
        S.palm(x, y, .95)
    S.marks = [marks[i] for i in range(1, 26)]

    # ---- bridges where the road meets the river
    low, was = [], 9
    for k in range(720):
        a = TAU * k / 720; d = far_river(math.cos(a) * ring, math.sin(a) * ring)
        if d < 1 and (not low or k - low[-1][0] > 30):
            low.append((k, a))
    for k, a in low:
        with S.push(math.cos(a + .03) * ring, math.sin(a + .03) * ring, 0, a + math.pi / 2):
            S.box(12, 2.6, .34, LIME2, z=.02)
            for q in (-1.3, 1.3):
                S.box(12, .28, .7, LIME, 0, q, .3)
            for x in (-3.6, 0, 3.6):
                S.box(.8, 2.4, 2.2, ROCK, x, 0, -2)

    # ---- a rock arch, groves, and life between them
    with S.on(-64, 8, 1.2):
        S.path([(-5, 0, -1), (-4.4, 0, 3.4), (-1.8, 0, 6.2), (1.8, 0, 6.4), (4.4, 0, 3.6), (5.2, 0, -1)], 1.5, RED, 7, 1.9)
    S.scatter(54, lambda x, y: S.palm(x, y, S.rand.uniform(.7, 1.1)), 15, 46, lambda x, y: dry_land(x, y) and far_river(x, y) < 9 and all(math.hypot(x - m[0], y - m[1]) > 4 for m in S.marks), False)
    S.scatter(46, lambda x, y: S.rand.choice([S.olive, S.tree, S.cypress])(x, y, S.rand.uniform(.8, 1.3)), 27, 62, lambda x, y: dry_land(x, y) and x > -18 and all(math.hypot(x - m[0], y - m[1]) > 6 for m in S.marks) and h(x, y) < 8, False)
    S.scatter(130, lambda x, y: S.tuft(x, y, S.rand.uniform(.9, 1.7)), 4, 23, dry_land, False)
    S.scatter(120, lambda x, y: S.flower(x, y, S.rand.choice([rgb(0xe05d6f), GOLD, WHITE, rgb(0x8d6fc9)])), 3.4, 22, dry_land, False)
    S.scatter(44, lambda x, y: S.rock(x, y, S.rand.uniform(.3, 1.5)), 27, 74, dry_land, False)
    for x, y, r in ((-52, -28, 1), (-46, -6, 2), (-70, 2, 4)):
        S.camel(x, y, r, 1.3, kneel=True)
    for x, y in ((44, 12), (36, 46)):
        S.house(x, y, 2.2); S.house(x + 3.4, y + 1, 2.0)

    # ---- things that move by themselves
    S.part('walk-caravan')
    S.height = lambda x, y: .25
    for k in range(7):
        a = -1.9 - k * .13; S.camel(math.cos(a) * ring, math.sin(a) * ring, a - math.pi / 2, .88)
        with S.push(math.cos(a) * ring, math.sin(a) * ring, .25, a - math.pi / 2, .88):
            S.box(1.2, 1.1, .7, [CLOTH, TEAL, GOLD, INDIGO][k % 4], -.05, 0, 2.2, .75)
    S.part('spin-ants', (8.8, -9.6, h(8.8, -9.6)))
    for k in range(13):
        a = TAU * k / 13; x, y = 8.8 + math.cos(a) * 1.35, -9.6 + math.sin(a) * 1.35
        ant(S, x, y, a + math.pi / 2, .55, at=h(x, y) + .04)
    S.height = h
    S.part('sail-ships', (62, 34, -.5))
    for k in range(4):
        a = TAU * k / 4 + .4
        with S.push(62 + math.cos(a) * 13, 34 + math.sin(a) * 11, -.7, a + math.pi / 2, 1.5 if k else 2.1):
            boat(S, 3, WOOD, [LIME, CLOTH, WHITE, TEAL][k])
    S.part('whale', (55, 28, -.8))
    with S.push(55, 28, -.9, 2.5, 1.1):
        S.blob(2.5, rgb(0x33505f), 0, 0, 0, 2, .04, 1.9, .9, .72, rgb(0x223844)); S.path([(-4.2, 0, .2), (-6, 0, .9), (-7, 0, 1.6)], 1.0, rgb(0x33505f), 7, .25)
        for q in (1, -1):
            for f in (1, -1):
                S.face([(-6.8, 0, 1.5), (-7.4, 1.6 * q, 2.3), (-8.3, 1.2 * q, 2.3), (-7.5, 0, 1.7)][::f], rgb(0x33505f))
    for k, (x, y, r) in enumerate(((-33.4, -2, 1.6), (-27, 41, 1.9), (18, -14.6, .6))):
        S.part(f'bob-boat{k}', (x, y, -.6))
        with S.push(x, y, -.75, r, .8):
            boat(S, 2.6, WOOD, [LIME, WHITE, GOLD][k])
    S.part('bob-basket', (-33.8, 17, -.5))
    with S.push(-33.8, 17, -.55, .6, 1.2):
        S.basket()
    S.part('drift-cloud', (30, -40, 12))
    S.cloud(30, -40, 12, 1.5, rgb(0x8b96a6), rgb(0x5a6472))
    flock(S, 'orbit-gulls', (56, 30, 9), 9, 7, WHITE, 1.3)
    flock(S, 'orbit-palacebirds', (40, 66, 19), 8, 8, WHITE, 1.2)
    S.group = 'land'


# ------------------------------------------------------------------- Adam
@place('adam', 'garden', 'A garden, with rivers running through', 'The Garden itself no eye has seen. This is only a garden of the earth, to think of it by: shade, water, and fruit within reach.', "Qur'an 2:35, 20:118-119", 'Life in Paradise', 'dawn', 'petals', (0, -16, 5), (0, 2, 2.2), 'garden')
def adam_garden(S):
    h, mid = stream(S, land(1.6, 8, 8, .06, 1), 2.6, 2.4)
    S.ground(h, green)
    S.water(-.45, rgb(0x4fb3b0), SEA, keep=lambda x, y: abs(x - mid(y)) < 5)
    away = lambda x, y: abs(x - mid(y)) > 2.8
    S.scatter(16, lambda x, y: S.tree(x, y, S.rand.uniform(1, 1.6), S.rand.choice([LEAF, GRASS, rgb(0x6fa84f)]), LEAF2, fruit=S.rand.choice([rgb(0xe2572f), GOLD, rgb(0xb8324a)])), 6, 24, away)
    S.scatter(10, lambda x, y: S.palm(x, y, S.rand.uniform(.9, 1.3)), 9, 26, away)
    greenery(S, 4, 80, 110, 28, away)
    stones(S, 12, r0=3, r1=14, big=.6, ok=lambda x, y: 2 < abs(x - mid(y)) < 3.4)
    flock(S, 'orbit-birds', (0, 8, 8), 7, 4)


@place('adam', 'field', 'The first grave', 'Two brothers had each made an offering. Afterwards a raven scratched at the ground, to show the one how to cover what he had done to the other.', "Qur'an 5:27-31", 'Habil and Qabil (Cain and Abel)', 'dusk', 'dust', (0, -13, 4), (0, 1, 1.2), 'wind')
def adam_field(S):
    S.ground(land(1.4, 8, 8, .06, 5), soil(rgb(0xb18c5c), rgb(0x8c683f)))
    for r in range(7):
        for k in range(16):
            x, y = -9 + k * .55, 2.5 + r * .9
            with S.on(x, y, S.rand.uniform(0, 6)):
                S.sway = .7
                S.path([(0, 0, 0), (.06, 0, .8)], .025, GOLD, 3)
                S.tube(4, .07, .02, .32, GOLD, .06, 0, .75)
                S.sway = 0
    for x in (4.2, 7.6):
        with S.on(x, 4):
            for a, b in ((-1, -.7), (1, -.7), (1, .7), (-1, .7), (0, 0)):
                S.blob(.62, ROCK, a * .7, b * .8, .2, 1, .25, sz=.6, shade=ROCK2)
            S.box(2.4, 1.9, .3, ROCK, z=.5)
    S.fire(4.2, 4, .8, False)
    S.at['flame'] = (0, 0, 0)
    with S.on(7.6, 4, dz=.8):
        S.basket(1, .7, .3)
    with S.on(.2, -1.6, .5):
        S.blob(1.1, EARTH, sz=.32, sx=1.6, rough=.2)
    S.blob(.55, EARTH, 2.2, -2.2, .0, 1, .3, sz=.6)
    S.part('peck-raven', (2.4, -2.7, S.height(2.4, -2.7) + .3))
    S.blob(.24, DARK, 2.4, -2.7, S.height(2.4, -2.7) + .42, 1, .05, sx=1.6)
    S.blob(.13, DARK, 2.0, -2.7, S.height(2.4, -2.7) + .58, 1, .05)
    S.path([(1.9, -2.7, S.height(2.4, -2.7) + .56), (1.66, -2.7, S.height(2.4, -2.7) + .46)], .045, IRON, 4, .01)
    S.group = 'land'
    S.sheep(9.6, 6.6, 2); S.sheep(11, 5, 1, .8)
    stones(S, 16); S.scatter(8, S.olive, 13, 28)


# ------------------------------------------------------------------- Idris
@place('idris', 'height', 'A high place', 'A man of truth, and a prophet, and Allah raised him to a high station. The lamp and the pen are from the old historians, who said that he was the first to write.', "Qur'an 19:56-57; the pen is tradition", 'A High Place', 'night', 'fireflies', (-2.4, -8.4, 3.6), (.6, 1, 3.2), 'night')
def idris(S):
    h0 = land(1.2, 6, 14, .06, 8, sharp=True)
    S.ground(lambda x, y: h0(x, y) + 1.6 * math.exp(-(x * x + (y - 1) ** 2) / 40), soil(rgb(0x6d7a62), rgb(0x55604f), high=WHITE, line=11))
    S.olive(3.4, 2.2, 1.7)
    with S.on(-.4, .2):
        S.box(2.2, 1.0, .12, WOOD, z=.62); S.box(.14, .8, .62, WOOD2, -.9); S.box(.14, .8, .62, WOOD2, .9)
        S.box(1.1, .62, .03, WHITE, -.1, -.05, .75)
        for k in (-.68, .48):
            S.path([(k, -.36, .8), (k, .28, .8)], .07, LIME2, 6)
        S.path([(.75, .1, .74), (.95, .22, 1.25)], .02, WOOD2, 4)
        S.tube(7, .1, .08, .14, TEAL, .72, .06, .74)
    x, y = 1.2, .1
    S.lantern(x, y, S.height(x, y) + 1.05, .9)
    S.rock(-3, 2.5, 1.2); S.rock(-4, 1, .6)
    greenery(S, 8, 40, 0, 26)


# ------------------------------------------------------------------- Nuh
def ark(S, building=False):
    L, W, H = 6.4, 2.3, 2.6
    def rib(t, k):
        w = W * (1 - abs(t) ** 2.6 * .92) * (.35 + .65 * k ** .6)
        return w, -.2 + H * k + abs(t) ** 3 * 1.5
    ts = [-1 + i / 8 for i in range(17)]
    ks = [0, .3, .6, 1] if not building else [0, .3, .6]
    for nth, (a, b) in enumerate(zip(ts, ts[1:])):
        for lo, hi in zip(ks, ks[1:]):
            if building and nth % 2 == 0:
                S.act('drop', 3 + nth * .55 + ks.index(lo) * 11, 1.1, 3.4)
            for sd in (1, -1):
                (w0, z0), (w1, z1), (w2, z2), (w3, z3) = rib(a, lo), rib(b, lo), rib(b, hi), rib(a, hi)
                q = [(a * L, -w0 * sd, z0), (b * L, -w1 * sd, z1), (b * L, -w2 * sd, z2), (a * L, -w3 * sd, z3)]
                col = WOOD if (ks.index(lo) + int((a + 1) * 8)) % 2 else mix(WOOD, SAND2, .35)
                S.face(q[::sd], col); S.face([(p[0], p[1] * .96, p[2]) for p in q][::-sd], WOOD2)
        if not building:
            (w0, z0), (w1, z1) = rib(a, .92), rib(b, .92)
            S.face([(a * L, -w0, z0), (b * L, -w1, z1), (b * L, w1, z1), (a * L, w0, z0)], SAND2)
    if building:
        S.group = 'land'
    for t in ts[::2]:
        for sd in (1, -1):
            pts = [(t * L, -(rib(t, k)[0] + .06) * sd, rib(t, k)[1]) for k in (0, .3, .6, 1, 1.12)]
            S.path(pts, .09, WOOD2, 4)
    if not building:
        S.box(6.4, 2.6, 1.5, SAND2, 0, 0, 2.3)
        for sd in (1, -1):
            S.face([(-3.6, -1.75 * sd, 3.7), (3.6, -1.75 * sd, 3.7), (3.6, 0, 4.7), (-3.6, 0, 4.7)][::sd], WOOD2)
        for sx in (-1, 1):
            S.face([(sx * 3.2, -1.3, 3.8), (sx * 3.2, 1.3, 3.8), (sx * 3.2, 0, 4.65)][::sx], SAND2)
        for k in range(5):
            S.glowbox(.5, .06, .5, -2.4 + k * 1.2, -1.32, 2.85)


@place('nuh', 'yard', 'A ship on dry land', 'There was no sea there. Whenever the chiefs of his people went past they laughed at him, and he went on with the planks and the nails.', "Qur'an 11:37-38, 54:13", 'The Command to Build', 'day', 'dust', (-5, -17, 6), (0, 1, 2), 'wind')
def nuh_yard(S):
    S.ground(land(1.2, 10, 9, .06, 2), dry)
    with S.on(0, 2, .12, dz=1.0):
        ark(S, True)
        for x in (-4, -1.4, 1.4, 4):
            S.box(.4, 3.4, .5, WOOD2, x, 0, -1.0)
    for x in (-5.5, -2.8, 0, 2.8, 5.5):
        for y in (-1.6, 5.6):
            S.on(x, y); S.path([(0, 0, 0), (0, 0, 4.4)], .08, WOOD, 4); S.__exit__()
    for y in (-1.6, 5.6):
        for z in (1.7, 3.2):
            S.path([(-6, y, z), (6, y, z)], .07, WOOD, 4)
        S.box(11, .8, .08, SAND2, 0, y, 1.75)
    S.path([(-4.5, -3.2, .1), (-3.6, -1.6, 1.8)], .06, WOOD, 4); S.path([(-4, -3.3, .1), (-3.1, -1.7, 1.8)], .06, WOOD, 4)
    for k in range(9):
        S.push(5.5 + (k % 3) * .32 - k // 3 * .1, -4, .15 + (k // 3) * .28, .3); S.box(.26, 4, .2, SAND2); S.__exit__()
    S.push(-6.5, -4, 0, .4); S.box(1.8, .5, .7, WOOD2); S.box(.5, .12, .1, IRON, .2, 0, .72); S.path([(-.5, 0, .75), (-.1, .1, .8)], .04, WOOD, 4); S.__exit__()
    S.house(-15, 10, .6); S.house(-18, 14, .3); S.house(15, 12, -.5); S.house(12, 16, -.2)
    greenery(S, 10, 20, 0, 30, lambda x, y: math.hypot(x, y) > 11); stones(S, 14, r0=9)


@place('nuh', 'flood', 'Waves like mountains', 'It sailed with them through waves like mountains, in the name of Allah, until the earth was told to swallow its water and the ship came to rest on Judi.', "Qur'an 11:41-44", 'The Great Flood', 'storm', 'rain', (-9, -18, 4), (0, 0, 2.6), 'rain')
def nuh_flood(S):
    def h(x, y):
        return -6 + sum(k * math.exp(-((x - a) ** 2 + (y - b) ** 2) / s) for a, b, k, s in ((19, 26, 11, 60), (-26, 34, 14, 110), (3, 48, 13, 140))) + n2(x, y, .2) * .9
    S.ground(h, soil(rgb(0x4d5a55), rgb(0x3b4645), steep=ROCK2))
    S.water(0, rgb(0x3f6f78), rgb(0x17323f), foam=True, seg=84, rings=46)
    S.part('float-ark', (0, 0, 0))
    S.push(0, 0, -.9, .35); ark(S); S.__exit__()
    S.group = 'land'
    for a, b in ((19, 26), (-26, 34)):
        S.on(a, b); S.cypress(0, 0, 1); S.__exit__()
    for p in ((-22, 40, 17), (0, 50, 20), (24, 38, 18), (10, 30, 21), (-10, 28, 20)):
        S.cloud(*p, 2, rgb(0x6f7a82), rgb(0x434c55))


# ------------------------------------------------------------------- Hud, Salih, Lut, Shuayb
@place('hud', 'iram', 'A tower on every height', 'Do you build on every high place, for show? he asked them. The wind was let loose on them for seven nights and eight days.', "Qur'an 26:128, 69:6-7, 89:6-8", 'Seven Nights and Eight Days', 'dusk', 'sand', (-4, -18, 4.5), (0, 3, 4), 'desert')
def hud(S):
    S.ground(dunes(2.2, 2), sand)
    for i, (x, y, k) in enumerate(((-6, 3, 1), (-2.4, 5, 1.15), (2, 5.4, 1.2), (6, 3.6, 1))):
        with S.on(x, y, .1 * i, k, dz=-.5, tilt=.05 * (i - 1.5)):
            S.act('topple', 11 + i * 2.6, 2.1, 84, (200, 170, 30, 20)[i])
            S.column(0, 0, 0, 7.5, .62, RED, SAND2)
    S.act('topple', 11.2, 2, 80, 200, at=(-4.2, 4, -.4)); S.push(-4.2, 4, 7.2, .53); S.box(5.6, 1.2, .8, RED); S.__exit__(); S.group = 'land'
    with S.on(4.4, -1.2, .7, 1.1, dz=.35, tilt=math.pi / 2):
        S.tube(9, .62, .52, 4.4, RED)
    S.on(1.4, -2.2, .3, .9); S.box(1.8, 1.8, .7, RED, z=-.2); S.box(1.3, 1.3, .3, SAND2, z=.5); S.__exit__()
    for x, y, s in ((-14, 14, 1.5), (15, 16, 1.8), (0, 24, 2.3), (-26, 26, 2), (28, 30, 2.4)):
        with S.on(x, y, .3, s, dz=-.6):
            S.box(3, 3, 6, RED, taper=.8)
            S.act('topple', 15 + abs(x) * .22, 2.4, 110, 60 if x > 0 else 120, at=(0, 0, 5)); S.box(2.8, 2.8, .5, RED2, z=6); S.box(1.8, 1.8, 2, RED, z=6.5, taper=.85); S.group = 'land'
            S.arch(1.1, 2.2, .2, RED2, 0, -1.52, .6)
    stones(S, 14, RED, RED2, 5, 26)


@place('salih', 'hijr', 'Houses cut from the mountain', 'A she-camel was sent to them as a sign; the commentators say that she came out of solid rock. One day the water was hers, and one day it was theirs.', "Qur'an 7:73-74, 26:155", 'A Day for Her and a Day for You', 'day', 'dust', (0, -17, 5), (0, 4, 3.4), 'desert')
def salih(S):
    base = land(.8, 9, 6, .06, 4)
    def h(x, y):
        c = smooth(8.4, 9.4, y + n2(x, 0, .12) * 2 + abs(x) * -.12) if y > 4 else 0
        return base(x, y) * (1 - c) + c * (11 + n2(x, y, .15) * 4)
    def col(x, y, z, up):
        band = .5 + .5 * math.sin(z * 2.1 + n2(x, y, .1) * 2)
        return mix(mix(RED, RED2, band * .6), SAND, .75 if up > .8 and z < 3 else .12)
    S.ground(h, col, rings=36, seg=90)
    for x, s in ((-7.4, .8), (0, 1.15), (7.6, .85)):
        S.push(x, 7.4, -.2, 0, s)
        S.box(5.4, 4, 8.6, RED, 0, 2, 0, .97)
        for q in (-2.2, -.95, .95, 2.2):
            S.box(.42, .4, 5.0, mix(RED, SAND, .35), q, -.05, .5); S.box(.62, .5, .35, mix(RED, SAND, .5), q, -.05, 5.4)
        S.box(5.3, .6, .5, mix(RED, SAND, .3), 0, -.05, 5.8)
        S.face([(-2.6, -.3, 6.3), (2.6, -.3, 6.3), (0, -.3, 7.9)], mix(RED, SAND, .4))
        S.box(1.3, .2, 2.9, DARK, 0, -.06, .5); S.box(1.7, .3, .25, mix(RED, SAND, .5), 0, -.1, 3.45)
        for k in range(5):
            S.box(.3, .3, .3 + k * .3, RED, -2.3 + k * .34, -.02, 8.5); S.box(.3, .3, .3 + k * .3, RED, 2.3 - k * .34, -.02, 8.5)
        S.steps(2.2, 2, RED2, 0, -.7); S.__exit__()
    S.well(-3.2, -.6, 1.15, False, RED)
    for q in (-1, 1):
        S.act('slide', 4, 3, q * 1.9); S.push(1.5 + q * .9, 5.4, .9); S.blob(1.75, RED, sub=2, rough=.3, sz=1.25, sx=.8, shade=RED2); S.__exit__()
    S.walker('camel', .6, -.8, 1.35, rgb(0xd9bd92), 6.5, 9, .9, 6.2)
    S.on(5.2, -.6, .1); S.box(3.2, 1, .6, ROCK); S.box(2.7, .6, .05, SEA, 0, 0, .58); S.__exit__()
    S.scatter(8, S.palm, 11, 24, lambda x, y: y < 5); stones(S, 16, RED, RED2, 6, 24, 1.1, lambda x, y: y < 6)


@place('lut', 'town', 'One house of believers', 'Travel in the last part of the night, and let none of you look back. One house left. At sunrise the town was turned upside down, and stones of baked clay rained on it.', "Qur'an 11:81-82, 15:65-74, 51:35-36", 'Walking and Not Looking', 'night', '', (-3, -16, 6.5), (1, 3, 2), 'night')
def lut(S):
    h = lambda x, y: land(1.5, 9, 9, .06, 7)(x, y) + 3.5 * smooth(2, 16, x * -.55 - y * .5)
    S.ground(h, soil(rgb(0x8f7d63), rgb(0x6d5f4e)))
    for k in range(17):
        x, y = 1 + (k % 5) * 3.6 + S.rand.uniform(-.4, .4), 1.5 + (k // 5) * 4 + S.rand.uniform(-.4, .4)
        S.act('topple', 25 + S.rand.uniform(0, 7), 2.2, 150, S.rand.uniform(0, 360), at=(x, y, h(x, y)))
        S.house(x, y, S.rand.uniform(-.15, .15), S.rand.uniform(2.4, 3.1), 2.5, S.rand.uniform(1.8, 3), mix(MUD, ROCK, .4), False); S.group = 'land'
    S.house(-3.6, .6, .5, 3, 2.6, 2.2, MUD, True)
    for k in range(9):
        x, y = -4.8 - k * .8, -.9 - k * .42 + math.sin(k) * .3
        S.on(x, y); S.blob(.24, LIME2, sz=.25); S.__exit__()
    S.lantern(-5.2, -.6, S.height(-5.2, -.6) + 1.3, .8); S.on(-5.2, -.6); S.path([(-.3, 0, 0), (-.3, 0, 1.9), (0, 0, 1.85)], .05, WOOD, 4); S.__exit__()
    greenery(S, 9, 20, 0, 30, lambda x, y: x < -7 or y > 18); stones(S, 14, ok=lambda x, y: x < -5)


@place('shuayb', 'market', 'The market of Madyan', 'Give full measure, he told them, and weigh with a true balance. Nobody there would have called himself a thief.', "Qur'an 11:84-85, 26:181-183", 'How a Thumb Can Lie', 'day', 'dust', (0, -13, 4.6), (0, 1.5, 1.7), 'courtyard')
def shuayb(S):
    S.ground(land(1, 11, 9, .06, 11), sand)
    for i, (x, y, r, c) in enumerate(((-5.4, 2.8, .25, CLOTH), (0, 4.4, 0, TEAL), (5.4, 2.8, -.25, GOLD))):
        with S.on(x, y, r):
            for px in (-1.9, 1.9):
                S.path([(px, -1.2, 0), (px, -1.2, 2.5)], .06, WOOD, 4); S.path([(px, 1.2, 0), (px, 1.2, 3)], .06, WOOD, 4)
            for k in range(8):
                a, b = -2.1 + k * .525, -2.1 + (k + 1) * .525
                S.face([(a, -1.7, 2.3), (b, -1.7, 2.3), (b, 1.3, 3.05), (a, 1.3, 3.05)], c if k % 2 else WHITE)
                S.face([(a, -1.7, 2.28), (b, -1.7, 2.28), (b, 1.3, 3.0), (a, 1.3, 3.0)][::-1], mix(c, DARK, .3))
            S.box(3.8, 1.2, .9, WOOD, 0, -.5, 0, top=SAND2)
            for k in range(4):
                S.push(-1.4 + k * .75, -.55, .9); S.basket(.62, .62, .26)
                S.blob(.25, [rgb(0xd9a441), rgb(0x8f3b2c), rgb(0x7d8f3c), rgb(0xe7d3a0)][(k + i) % 4], z=.2, sz=.6, rough=.05); S.__exit__()
    S.on(0, -.6); S.box(1.8, 1.0, .85, LIME2); S.box(2.0, 1.2, .12, LIME, z=.85); S.__exit__()
    S.scales(0, -.6, .95, S.height(0, -.6) + .97, .16, True)
    for k, r in enumerate((.17, .13, .1)):
        S.tube(7, r, r * .8, r * 1.4, IRON, -.7 + k * .02, -.95 + k * .28, S.height(0, -.6) + .97)
    for x, y in ((-3, -1.4), (-3.7, -.9), (3.4, -1.2), (3.9, -.4), (3.1, -.5)):
        S.jar(x, y, S.rand.uniform(.8, 1.2))
    for x, y, r in ((-9, 8, .4), (-4, 10, .1), (2, 10.5, 0), (8, 9, -.3), (13, 6, -.8), (-13, 5, .8)):
        S.house(x, y, r, 3.6, 3, S.rand.uniform(2.4, 3.8))
    S.camel(9, -.5, 2.4, 1, kneel=True); S.scatter(9, S.palm, 12, 26); stones(S, 8)


# ------------------------------------------------------------------- Ibrahim and his sons
@place('ibrahim', 'stars', 'I do not love what sets', 'A star, then the moon, then the sun. Each of them went down, and he turned his face to the One who had made them.', "Qur'an 6:75-79", "Ibrahim's Search for Truth: From Stars to the One God", 'night', 'fireflies', (0, -14, 3), (0, 3, 5), 'night')
def ibrahim_stars(S):
    S.ground(lambda x, y: land(1.5, 6, 12, .06, 13)(x, y) + 1.5 * math.exp(-(x * x + y * y) / 30), soil(rgb(0x8a7a5a), rgb(0x65614a)))
    S.olive(-3.4, 1.4, 1.6); S.fire(1.3, -.2, .7)
    with S.on(3, .4, -.4):
        S.box(2.2, 1.3, .07, CLOTH); S.box(1.9, 1, .09, INDIGO)
    S.on(-1.0, .6); S.path([(0, 0, 0), (.25, 0, 1.7), (.05, 0, 1.95), (-.15, 0, 1.75)], .045, WOOD, 5); S.__exit__()
    for x, y in ((5, 4), (6.2, 3), (4.2, 5.4), (7, 5)):
        S.sheep(x, y, S.rand.uniform(0, 6), .9)
    for k in range(13):
        S.house(-24 + k * 3.8, 30 + n2(k, 0) * 6, 0, 3.4, 3, S.rand.uniform(2.4, 5))
    with S.on(0, 40, 0, 1.4):
        for k in range(4):
            S.box(14 - k * 3, 14 - k * 3, 2.4, MUD2, z=k * 2.4, taper=.94)
    greenery(S, 6, 30, 0, 24); stones(S, 12)


@place('ibrahim', 'fire', 'Be coolness and peace', 'They built the greatest fire they could, and threw him into it. O fire, it was told, be coolness and safety for Ibrahim.', "Qur'an 21:68-69", 'Breaking the Idols and the Trial of Fire', 'dusk', 'embers', (0, -17, 6), (0, 1, 2), 'fire')
def ibrahim_fire(S):
    S.ground(land(1, 11, 8, .06, 17), lambda x, y, z, up: mix(GRASS, mix(EARTH, DARK, .4), smooth(2.4, 3.6, math.hypot(x, y - 1))) if math.hypot(x, y - 1) < 8 else dry(x, y, z, up))
    for k in range(16):
        a = TAU * k / 16
        S.fire(math.cos(a) * 5.2, 1 + math.sin(a) * 4.6, S.rand.uniform(1.2, 2.1), False)
        for j in range(2):
            b = a + S.rand.uniform(-.2, .2)
            S.on(math.cos(b) * 5.4, 1 + math.sin(b) * 4.8, S.rand.uniform(0, 3)); S.path([(-1.2, 0, .1), (1.2, 0, .4)], .14, DARK, 5); S.__exit__()
    S.act('grow', 16, 6, at=(0, 1.6, S.height(0, 1.6) - .1)); S.tree(0, 1.6, .95, GRASS, LEAF)
    for k in range(5):
        S.act('grow', 14.5 + k * 1.3, 3, at=(0, 1, S.height(0, 1) - .2))
        S.scatter(12, lambda x, y: S.flower(x, y + 1, S.rand.choice([WHITE, GOLD, rgb(0xe05d6f)])), .3 + k * .4, 1.2 + k * .5, front=False)
        S.scatter(8, lambda x, y: S.tuft(x, y + 1), .3 + k * .4, 1.2 + k * .5, front=False)
    S.group = 'land'
    with S.on(-9.5, 4, .5):
        S.path([(-1, 0, 0), (0, 0, 3.4), (1, 0, 0)], .14, WOOD, 5); S.path([(-1, 2, 0), (0, 2, 3.4), (1, 2, 0)], .14, WOOD, 5)
        S.path([(0, 0, 3.3), (0, 2, 3.3)], .12, WOOD, 5); S.path([(-1.5, 1, 1.4), (2.6, 1, 5.6)], .13, WOOD, 5); S.box(1, 1, .8, ROCK2, -1.6, 1, .7)
    for x, y, r in ((-13, 13, .4), (-6, 15, .1), (6, 15, -.1), (13, 12, -.4)):
        S.house(x, y, r, 4, 3, 3)
    S.wall(-20, 19, 20, 19, 4, MUD2); stones(S, 10, r0=10)


@place('ibrahim', 'house', 'Raising the walls of the House', 'Father and son lifted the stones together, and as they worked they said: our Lord, accept this from us.', "Qur'an 2:127, 14:37", "Building the Kaaba and Ibrahim's Eternal Legacy", 'dawn', 'dust', (-4, -15, 5.5), (0, 1, 1.8), 'dawn')
def ibrahim_house(S):
    def h(x, y):
        return land(.6, 9, 4, .06, 19)(x, y) + 13 * smooth(17, 34, math.hypot(x, y)) * (.55 + n2(x, y, .09, 3)) * smooth(-14, 2, y + abs(x) * .4)
    S.ground(h, soil(rgb(0xc4a67c), rgb(0x9b7c5a), steep=rgb(0x6d5a4b)))
    with S.on(0, 1.5, .5, .95):
        S.box(5, 4.5, .2, LIME2)
        for k in range(6):
            for i in range(6):
                if i % 2 == 0:
                    S.act('drop', 2 + k * 3.4 + i * .5, 1.3, 3.2)
                for (x, y, r) in ((-1.55 + i * .62, -1.5, 0), (-1.55 + i * .62, 1.5, 0)) + (((-1.7, -1.2 + i * .5, 1), (1.7, -1.2 + i * .5, 1)) if i < 6 else ()):
                    if k == 5 and S.rand.random() < .55 or (abs(x - .7) < .5 and y < -1 and k < 4):
                        continue
                    S.box(.6 if not r else .5, .5, .47, mix(ROCK, LIME2, S.rand.random()), x, y, .2 + k * .48)
        S.group = 'land'
    S.on(-1.5, -2.2, .3); S.box(1, .9, .45, ROCK, taper=.9, top=mix(ROCK, LIME, .4)); S.__exit__()
    S.scatter(18, lambda x, y: (S.on(x, y, S.rand.uniform(0, 3)), S.box(.6, .5, .45, mix(ROCK, LIME2, S.rand.random())), S.__exit__()), 4.2, 8, front=False)
    with S.on(3.6, -1.4, -.5):
        for a in (-.35, .35):
            S.path([(a, 0, 0), (a, .9, 3)], .05, WOOD, 4)
        for k in range(6):
            S.path([(-.35, .15 * k + .1, .5 * k + .3), (.35, .15 * k + .1, .5 * k + .3)], .035, WOOD, 4)
    S.jar(-3.6, -1.6, 1); S.jar(-4.1, -1.1, .8)
    S.tent(-9, 5, .8, .9); S.well(7.5, 2.6, .8); S.scatter(5, S.palm, 9, 14, lambda x, y: x > 5)
    stones(S, 20, r0=8, r1=20)


@place('lut', 'plain', 'The road out of the plain', 'A sign was left there for those who fear. The caravans of Makkah used to pass it, by morning and by night.', "Qur'an 37:137-138, 51:37", 'Two Tents and One Well Too Few', 'dawn', 'dust', (-3, -15, 5), (0, 4, 1.5), 'desert')
def lut_plain(S):
    h0 = land(1, 7, 11, .06, 23, sharp=True)
    S.ground(lambda x, y: h0(x, y) - 2.2 * smooth(6, 12, y) * (1 - smooth(34, 46, y)) * (1 - smooth(24, 34, abs(x))), soil(rgb(0xd8c6a4), rgb(0xb79c78)))
    S.water(-1.2, rgb(0x7fb3b5), rgb(0x3b7f8c))
    S.scatter(26, lambda x, y: S.rock(x, y, S.rand.uniform(.3, 1), WHITE, rgb(0xc9bfae)), 7, 22, lambda x, y: y > 4)
    for k in range(4):
        S.camel(-6 + k * 3.1, -.4 + math.sin(k) * .5, .08, .95)
        S.on(-6 + k * 3.1, -.4 + math.sin(k) * .5); S.box(1, .9, .5, [CLOTH, TEAL, GOLD, INDIGO][k], z=2.1, taper=.7); S.__exit__()
    stones(S, 12, r0=5, r1=20)


@place('ismail', 'zamzam', 'Water in the valley', 'Seven times she had run between the two hills. Then she heard a sound, and there was water at the feet of her child.', "Qur'an 14:37, 2:158; hadith in Bukhari", 'The Archer of the Valley', 'day', 'dust', (0, -16, 6.5), (0, 2, 1.2), 'water')
def ismail(S):
    def h(x, y):
        v = land(.7, 8, 4, .06, 29)(x, y) + 12 * smooth(18, 34, math.hypot(x, y)) * (.55 + n2(x, y, .09, 6)) * smooth(-14, 2, y + abs(x) * .4)
        v += 3.4 * math.exp(-((x + 11) ** 2 + (y - 5) ** 2) / 14) + 3.0 * math.exp(-((x - 11) ** 2 + (y - 6) ** 2) / 14)
        return v - .7 * math.exp(-(x * x + (y + .5) ** 2) / 1.8)
    S.ground(h, soil(rgb(0xcaa87a), rgb(0x9f8059), steep=rgb(0x75604e)), rings=36)
    S.act('grow', 7, 7, 0, 1, at=(0, -.5, S.height(0, -.5) + .42), skin='water'); S.disc(0, -.5, S.height(0, -.5) + .42, 1.35, rgb(0x59bdb8)); S.group = 'land'
    for k in range(18):
        a = TAU * k / 18
        S.rock(math.cos(a) * 1.6, -.5 + math.sin(a) * 1.5, S.rand.uniform(.2, .36))
    S.act('grow', 13, 6, at=(0, -.5, 0)); S.scatter(34, lambda x, y: S.tuft(x, y - .5, 1.3), 1.7, 3.4, front=False); S.group = 'land'
    S.tree(3.2, 1.8, .95, OLIVE, LEAF2)
    S.on(3, .4, .3); S.basket(1.0, .6, .3); S.box(.7, .4, .12, WHITE, z=.16); S.__exit__()
    S.on(4.2, .2); S.blob(.34, WOOD, z=.24, sx=1.5, sz=.7); S.__exit__()
    for k in range(22):
        t = k / 21; x = -9.5 + 19 * t
        S.on(x, 4.6 + math.sin(t * 9) * .4); S.box(.26, .15, .02, SAND2, z=.02); S.__exit__()
    flock(S, 'orbit-birds', (0, 1, 9), 8, 3.4, rgb(0x54483f), 1.1)
    stones(S, 22, r0=7, r1=24)


@place('ishaq', 'tent', 'Guests at noon', 'He brought them a roasted calf, and their hands did not reach for it. They had come with news of a son, and after him a grandson.', "Qur'an 11:69-73", 'The Laughter of Sarah', 'day', 'petals', (-2, -13, 4), (0, 1.4, 1.4), 'garden')
def ishaq(S):
    S.ground(land(1.2, 9, 8, .06, 31), soil(rgb(0xb9ad68), rgb(0x8e9253)))
    S.tent(0, 2.4, 0, 1.25)
    S.on(-.2, -1.6); S.tube(12, 1.1, 1.1, .1, WOOD, z=.35); S.tube(8, .4, .4, .35, WOOD2)
    S.blob(.42, rgb(0x9b4f2b), z=.62, sx=1.5, sz=.65); S.tube(9, .28, .34, .08, LIME, -.7, .3, .45); S.tube(9, .28, .34, .08, LIME, .7, -.2, .45); S.__exit__()
    S.fire(4.6, -.6, .75)
    S.tree(-6, 2.6, 2.0, OLIVE, LEAF2); S.tree(7.4, 4.6, 1.5, OLIVE, LEAF2)
    S.jar(2.6, -.4); S.jar(3.1, .1, .8)
    for k in range(9):
        S.walker('sheep', 8 + (k % 3) * 1.7 - 2, 3 + k * .9, 1, WHITE if k % 4 else rgb(0x5a463a), k * .5, 15, 9 + k % 3, -6)
    S.group = 'land'
    greenery(S, 9, 60, 40, 30); stones(S, 8)


@place('yaqub', 'shirt', 'The scent of Yusuf', 'The caravan had only just left Egypt when he lifted his head. They laid the shirt over his face, and he could see again.', "Qur'an 12:94-96", 'The Scent on the Wind', 'dawn', 'petals', (-1, -13, 4), (.5, 1.5, 1.8), 'wind')
def yaqub(S):
    S.ground(land(1.6, 8, 9, .06, 37), soil(rgb(0xa9ad6c), rgb(0x7f8a50)))
    S.house(-4, 3, .35, 4, 3.2, 2.6)
    for x in (.6, 4.2):
        S.on(x, 1); S.path([(0, 0, 0), (0, 0, 2.6)], .07, WOOD, 5); S.__exit__()
    z = S.height(2, 1) + 2.5
    S.path([(.6, 1, z), (2.4, 1, z - .2), (4.2, 1, z)], .02, LIME2, 3)
    S.act('sail', 1, 11, 26, -12, at=(2.4, 1, z - .2), skin='cloth')
    c = rgb(0xf3ead2)
    for f in (1, -1):
        S.face([(1.85, 1 - .02 * f, z - .2), (2.95, 1 - .02 * f, z - .2), (3.05, 1 - .1 * f, z - 1.75), (1.75, 1 - .1 * f, z - 1.75)][::f], c)
        S.face([(1.85, 1, z - .2), (1.8, 1, z - .7), (1.05, 1, z - .75), (1.05, 1, z - .32)][::f], c)
        S.face([(2.95, 1, z - .2), (3.0, 1, z - .7), (3.75, 1, z - .75), (3.75, 1, z - .32)][::-f], c)
    S.group = 'land'
    S.on(-1.4, -.6, .2); S.box(1.7, .55, .1, WOOD, z=.45); S.box(.12, .5, .45, WOOD2, -.7); S.box(.12, .5, .45, WOOD2, .7); S.path([(1.1, -.2, 0), (.95, .2, 1.25)], .035, WOOD, 4); S.__exit__()
    for k in range(5):
        S.walker('camel', 9 + k * 2.6, 13 + k * 1.2, .9, None, 0, 30, 14, 5, load=[CLOTH, TEAL, GOLD, INDIGO, LIME][k])
    S.group = 'land'
    S.sheep(5.6, -.6, 2.4); S.sheep(6.8, .4, 1.2, .8); S.well(7.5, 4.6, .85)
    greenery(S, 14, 50, 40, 28); stones(S, 8)


# ------------------------------------------------------------------- Yusuf
@place('yusuf', 'well', 'The bucket and the boy', 'A caravan stopped, and sent someone to draw water. He let down his bucket, and cried out: good news!', "Qur'an 12:10-19", 'The Bucket and the Boy', 'dusk', 'dust', (-2, -13, 4.2), (0, 1, 1.5), 'desert')
def yusuf_well(S):
    S.ground(dunes(1.4, 7), sand)
    S.well(0, .4, 1.5, alive=True)
    S.camel(4.6, 2.2, 2.9, 1.1); S.camel(7.4, 3.4, 2.7, 1.1, kneel=True); S.camel(-5.6, 3.8, .4, 1.1)
    S.on(4.6, 2.2); S.box(1.2, 1, .6, CLOTH, z=2.4, taper=.7); S.__exit__()
    for x, y, c in ((3, -.6, SAND2), (3.6, -.1, LIME2), (-2.8, -.4, WOOD)):
        S.on(x, y); S.blob(.42, c, z=.3, sz=.9, rough=.12); S.__exit__()
    S.jar(-2, -1); S.scatter(7, S.palm, 7, 17, lambda x, y: y > 4); stones(S, 14, r0=5)


@place('yusuf', 'prison', 'The prison', 'Companions of the prison, he called them. He stayed there for some years, and when the king sent for him he asked for the truth to be told first.', "Qur'an 12:36-42, 12:50", 'Two Dreams in a Locked Room', 'cave', 'motes', (0, -9.5, 3), (0, 1.4, 2.2), 'cave')
def yusuf_prison(S):
    S.ground(lambda x, y: n2(x, y, .5) * .08, soil(rgb(0x8d7455), rgb(0x6d583f)), reach=40, rings=16, seg=40)
    stone = lambda: mix(rgb(0x9a7d5c), rgb(0x7c6349), S.rand.random())
    for z in range(8):
        for k in range(10):
            x = -4.75 + k * 1.05 + (z % 2) * .5
            if 5 <= z <= 6 and 0 < x < 2.1:
                continue
            S.box(1.02, .8, .66, stone(), x, 4.2, z * .68)
        for k in range(9):
            for sx in (-5.3, 5.3):
                S.box(.8, 1.02, .66, stone(), sx, 3.6 - k * 1.05 + (z % 2) * .5, z * .68)
    for k in range(5):
        S.path([(.15 + k * .42, 4.0, 3.3), (.15 + k * .42, 4.0, 4.9)], .045, IRON, 4)
    S.glowbox(2.2, .05, 1.5, 1.05, 4.62, 3.35, rgb(0xffe2a8))
    S.part('beam', (0, 0, 0))
    for a, b in ((0, 2.1),):
        q = [(a, 4, 4.8), (b, 4, 4.8), (b, 4, 3.4), (a, 4, 3.4)]
        e = [(a - 2.6, -1.6, .8), (b - 2.4, -1.6, .8), (b - 2.4, -.2, .06), (a - 2.6, -.2, .06)]
        for i in range(4):
            j = (i + 1) % 4
            S.face([q[i], q[j], e[j], e[i]], WARM)
    S.group = 'land'
    S.box(3.2, 1.1, .5, rgb(0x7c6349), 3.4, 3); S.box(2.8, .95, .1, INDIGO, 3.4, 3, .5)
    S.jar(-3.6, 2.8, 1.1); S.tube(9, .3, .36, .1, WOOD, -2.7, 2.5, .05); S.blob(.24, rgb(0xb98044), -2.7, 2.5, .2, 1, .1, sz=.5)
    for k in range(3):
        S.push(-1.3 + k * 1.1, 1.2 + k % 2 * .5, .08, .3 * k); S.blob(.7, rgb(0xcaa75c), sz=.13, rough=.2); S.__exit__()
    S.path([(-4.8, 1.5, 2.4), (-4.7, 1.4, 1.6), (-4.6, 1.3, .9)], .05, IRON, 5)


@place('yusuf', 'granary', 'The storehouses of Egypt', 'Set me over the storehouses of the land, he said; I am a knowing guardian. Seven years of plenty went in at the top, for the seven that would follow.', "Qur'an 12:47-49, 12:55", 'Let Me Ask the Women First', 'day', 'dust', (-3, -17, 6.5), (0, 2, 2.4), 'courtyard')
def yusuf_granary(S):
    S.ground(land(.7, 13, 5, .06, 41), sand)
    for r in range(2):
        for k in range(4):
            x, y = -6.9 + k * 4.6, 2.4 + r * 5
            with S.on(x, y, 0, 1, dz=-.1):
                S.tube(12, 1.75, 1.7, 2.6, LIME); S.dome(1.7, LIME, z=2.6, tall=1.25, n=12)
                S.box(.7, .15, .8, WOOD, 0, -1.72, .2); S.tube(8, .35, .35, .12, WOOD, z=4.65)
                S.path([(1.3, -1.35, 0), (.55, -.6, 4.4)], .05, WOOD, 4); S.path([(1.7, -1.05, 0), (.95, -.3, 4.4)], .05, WOOD, 4)
                for j in range(6):
                    t = j / 6 + .08; S.path([(1.3 - .75 * t, -1.35 + .75 * t, 4.4 * t), (1.7 - .75 * t, -1.05 + .75 * t, 4.4 * t)], .035, WOOD, 3)
    for x, y in ((-3.2, -1.8), (2.6, -1.4), (6, -2)):
        S.on(x, y); S.act('grow', 2 + abs(x), 14); S.blob(1.15, GOLD, sz=.62, rough=.08, cut=0); S.group = 'land'; S.__exit__()
    for k in range(12):
        S.on(-1.2 + (k % 4) * .75, -2.2 + (k // 4) * .7); S.blob(.36, SAND2, z=.3, rough=.1, sz=1.05); S.tube(6, .12, .16, .14, LIME2, z=.62); S.__exit__()
    S.scales(4.4, -2.6, .8); S.wall(-14, 11.5, 14, 11.5, 3.2, LIME)
    for x in (-6, 6):
        S.on(x, 14); S.box(3.6, 3, 8, LIME, taper=.8); S.box(3.2, 2.7, .5, TEAL, z=8); S.__exit__()
    for x, y, s in ((-22, 48, 10), (2, 60, 14), (28, 52, 9)):
        S.on(x, y, .4, s, dz=-1); S.tube(4, 1.4, 0, 1.6, SAND); S.__exit__()
    S.scatter(16, S.palm, 14, 30); stones(S, 6)


# ------------------------------------------------------------------- Ayyub, Dhul-Kifl, Idris' kin
@place('ayyub', 'spring', 'Strike with your foot', 'Here is a cool bath, he was told, and a drink. The water came up where he struck the ground, and what had been taken was given back.', "Qur'an 38:41-43; golden locusts in Bukhari", 'Gold Falling Like Locusts', 'dawn', 'gold', (0, -13, 4), (0, 1.5, 1.4), 'water')
def ayyub(S):
    def h(x, y):
        return land(1.3, 7, 9, .06, 43)(x, y) - .8 * math.exp(-(x * x + (y - .5) ** 2) / 5) + 1.8 * smooth(3, 5.5, y - abs(x) * .3) * math.exp(-x * x / 60)
    S.ground(h, lambda x, y, z, up: mix(green(x, y, z, up), dry(x, y, z, up), smooth(5, 14, math.hypot(x, y))), rings=36)
    z = S.height(0, .5) + .45
    S.act('grow', 5, 9, at=(0, .5, z), skin='water'); S.disc(0, .5, z, 2.7, rgb(0x5cc0bb), 18)
    for k in range(3):
        S.act('grow', 4 + k * .7, 1.6, 0, int(k == 0), at=(0, 3.2 - k * .5, z + 1.1 - k * .4), skin='water'); S.disc(0, 3.2 - k * .5, z + 1.1 - k * .4, .55 + k * .1, rgb(0x9fe0da), 8)
    S.group = 'land'
    for k in range(22):
        a = TAU * k / 22
        S.rock(math.cos(a) * 2.75, .5 + math.sin(a) * 2.6, S.rand.uniform(.25, .5))
    S.rock(-1.5, 3.8, 1.2); S.rock(1.5, 3.9, 1.3)
    S.act('grow', 10, 8, at=(0, .5, 0)); S.scatter(34, lambda x, y: S.tuft(x, y, 1.2), 3, 6, front=False); S.scatter(30, lambda x, y: S.flower(x, y, S.rand.choice([GOLD, WHITE])), 3, 7, front=False); S.group = 'land'
    S.house(-7, 5, .5, 3.6, 3, 2.3); S.tree(5.6, 3.4, 1.5); S.palm(-4.2, 2.6); S.palm(6.4, 6)
    S.on(3.6, -1.2); S.box(1.5, 1, .05, WHITE, z=.04); S.path([(.9, 0, 0), (1.1, .1, 1.5)], .04, WOOD, 4); S.__exit__()
    greenery(S, 8, 20, 0, 28); stones(S, 10)


@place('dhul-kifl', 'lamp', 'The door at noon', 'He is named among the patient and among the best. The story of the knocking at his door comes from the early Muslims, and is told only as tradition.', "Qur'an 21:85, 38:48; the story is tradition", 'The Man Who Was Woken Up', 'dusk', 'motes', (0, -11, 3), (0, 1.5, 1.9), 'courtyard')
def dhul_kifl(S):
    S.ground(land(.8, 9, 8, .06, 47), sand)
    with S.on(0, 3.4):
        S.box(9, 4, 4.4, MUD, taper=.98); S.box(9.1, .3, .4, LIME2, 0, -2, 4.3)
        S.arch(2.1, 3.2, .5, LIME2, 0, -2.15, 0, .4); S.box(2.0, .1, 3.0, DARK, 0, -1.94, 0); S.glowbox(1.7, .06, 2.7, 0, -2.0, .05, rgb(0xffcf86))
        for q in (-1, 1):
            S.act('turn', 7, 3.5, q * 105, at=(q * 1.0, -2.06, 0)); S.box(1.0, .1, 3.0, WOOD, q * .5, -2.06, 0); S.box(.08, .14, 3.0, WOOD2, q * .95, -2.07); S.box(.08, .14, 3.0, WOOD2, q * .06, -2.07); S.tube(8, .1, .1, .06, GOLD, q * .25, -2.14, 1.4)
        S.group = 'land'
        for x in (-3, 3):
            S.arch(.9, 1.4, .3, LIME2, x, -2.05, 1.6, .18); S.glowbox(.85, .05, 1.25, x, -1.98, 1.6)
        S.box(3, .9, .35, LIME, 0, -2.6, 0)
    S.lantern(1.9, .9, 3.3, 1.1, GOLD, .7); S.lantern(-1.9, .9, 3.3, 1.1, GOLD, .7)
    S.on(-3.4, -.6); S.box(2.2, .8, .5, WOOD); S.box(2.1, .7, .12, INDIGO, z=.5); S.__exit__()
    S.book(-3.2, -2, S.height(-3.2, -2), 0, 1.1); S.jar(3.4, .2, 1.2); S.jar(4, -.3, .9); S.palm(6.4, 1.6); S.palm(-7, 3)
    for x, y, r in ((-12, 9, .3), (12, 9, -.3), (0, 13, 0)):
        S.house(x, y, r, 4, 3, 3)
    stones(S, 6)


# ------------------------------------------------------------------- Musa
@place('musa', 'nile', 'A basket on the river', 'Cast him into the chest, his mother was told, and cast it into the river. The current carried it toward the last house on earth she would have chosen.', "Qur'an 20:39, 28:7-9", "A Mother's Trust on the Nile", 'dawn', 'mist', (-3, -14, 3.4), (0, 2, 1.4), 'water')
def musa_nile(S):
    def h(x, y):
        bank = smooth(3, 7.5, y - x * .28 - 4) * 1.6 + smooth(5, 9, -y - 3 + abs(x) * .2) * .9
        return -1.3 + bank + n2(x, y, .3) * .15 + land(1, 20, 6, .05, 51)(x, y) * smooth(10, 20, abs(y))
    S.ground(h, lambda x, y, z, up: mix(EARTH, green(x, y, z, up), smooth(-.4, .5, z)) if y < 24 else sand(x, y, z, up), rings=36)
    S.water(0, rgb(0x3f9490), rgb(0x1f5f6e))
    S.act('sail', 0, 34, -16, 5.5, at=(3.4, 3.2, .02))
    S.push(3.4, 3.2, -.12, .4); S.basket(1.7, 1.05, .6); S.box(.9, .5, .16, WHITE, z=.2)
    S.path([(-.8, 0, .5), (-.5, 0, 1.0), (0, 0, 1.15)], .04, WOOD, 4)
    for k in (1, -1):
        S.face([(-.82, -.5, .55), (-.82, .5, .55), (-.1, .42, 1.12), (-.1, -.42, 1.12)][::k], rgb(0xb98d4f))
    S.__exit__(); S.group = 'land'
    S.scatter(34, lambda x, y: S.reed(x, y, S.rand.uniform(.8, 1.3)), 3, 17, lambda x, y: -1.0 < S.height(x, y) < .1 and abs(x) > 2.4 and y > -5, False)
    for k in range(14):
        a = S.rand.uniform(0, TAU); q = S.rand.uniform(2.4, 6)
        S.push(math.cos(a) * q, math.sin(a) * q * .6, .03, a); S.tube(8, .34, .34, .02, LEAF); S.__exit__()
    with S.push(7, 15, .3, -.18):
        S.box(20, 7, .8, LIME); S.steps(5, 5, LIME, 0, -5.6, -.8, .3, .5)
        for k in range(6):
            S.column(-8 + k * 3.2, -2.6, .8, 5.4, .5, LIME, [TEAL, CLOTH][k % 2])
        S.box(19, 6, 1, LIME, 0, 0, 6.2); S.box(19.2, 6.2, .35, TEAL, 0, 0, 7.2); S.box(18, 1, 5.4, LIME2, 0, 2.4, .8)
        for k in range(5):
            S.glowbox(1.2, .1, 2.4, -6.4 + k * 3.2, 1.85, 1.0)
        for x in (-11.5, 11.5):
            S.box(4, 4.6, 9.5, LIME, x, 0, 0, .8); S.box(3.6, 4.1, .4, CLOTH, x, 0, 9.5)
    S.scatter(16, S.palm, 9, 26, lambda x, y: S.height(x, y) > .1 and not (-6 < x < 20 and 9 < y < 21))
    flock(S, 'orbit-ibis', (4, 8, 8), 6, 5)


@place('musa', 'madyan', 'The well at Madyan', 'He watered their flock for them, went back to the shade, and said: my Lord, I am in need of whatever good You send me.', "Qur'an 28:22-24", 'The Well at Madyan', 'day', 'dust', (-2, -15, 5), (0, 1.5, 1.6), 'water')
def musa_madyan(S):
    S.ground(land(1.6, 8, 10, .06, 53, sharp=True), soil(rgb(0xcfa873), rgb(0xa47b50), steep=RED2))
    S.well(0, .4, 1.45, False)
    S.on(-2.6, -.1, .5, dz=.5, tilt=.25); S.act('come', 2, 5, 2.7, -.5); S.tube(12, 1.45, 1.45, .4, ROCK, top=mix(ROCK, LIME, .3)); S.group = 'land'; S.__exit__()
    S.on(3.2, -.6, .2); S.box(2.8, .8, .5, ROCK); S.box(2.4, .5, .04, SEA, z=.48); S.__exit__()
    S.tree(-6.2, 3, 2.1, OLIVE, LEAF2, 2.2, 1.7)
    S.on(-5, 1.6); S.path([(0, 0, 0), (.6, .2, 1.8)], .05, WOOD, 5); S.box(1.5, .9, .05, CLOTH, -1, .2, .02); S.__exit__()
    for k in range(11):
        x, y = 4.6 + (k % 4) * 1.2 + S.rand.uniform(-.3, .3), .3 + (k // 4) * 1.3
        S.walker('sheep', x, y, .85, WHITE if k % 3 else rgb(0x5a463a), 5 + k * .7, 7, 10, -4)
    S.group = 'land'
    S.scatter(9, S.palm, 10, 24); stones(S, 20, rgb(0xb07a55), RED2, 7, 26, 1.8)


@place('musa', 'tur', 'A fire on the mountain', 'Stay here, he told his family; I have seen a fire. And when he came to it he was called: O Musa, I am your Lord. Take off your sandals.', "Qur'an 20:10-14, 28:29-30", 'Fire in the Valley of Tuwa', 'night', 'embers', (-3, -13, 3.6), (1.5, 2.4, 3), 'fire')
def musa_tur(S):
    def h(x, y):
        return land(1, 6, 8, .06, 57)(x, y) + 13 * smooth(8, 26, y + abs(x + 2) * -.25 + n2(x, y, .12) * 7) * (.7 + n2(x, y, .08, 2))
    S.ground(h, soil(rgb(0x8d6f58), rgb(0x6d5446), steep=rgb(0x54434a)), rings=36)
    S.on(2.4, 2.6); S.blob(1.15, LEAF, z=1.35, sub=2, rough=.35, sz=.9, shade=LEAF2); S.path([(0, 0, 0), (0, 0, .9)], .2, WOOD, 6)
    for k in range(7):
        a = TAU * k / 7; S.path([(0, 0, .3), (math.cos(a) * .9, math.sin(a) * .9, 1.7)], .06, WOOD, 4, .02)
    S.__exit__()
    x, y = 2.4, 2.6
    was, S.group = S.group, 'glow'; S.at['glow'] = (0, 0, 0)
    for k in range(26):
        a, e = S.rand.uniform(0, TAU), S.rand.uniform(-.2, 1.4)
        S.push(x + math.cos(a) * math.cos(e) * 1.3, y + math.sin(a) * math.cos(e) * 1.3, S.height(x, y) + 1.4 + math.sin(e) * 1.2)
        S.tube(4, .1, 0, .45, S.rand.choice([FLAME, WARM, rgb(0xfff0c0)])); S.__exit__()
    S.group = was
    for k in (0, 1):
        S.on(-.6 + k * .42, .2, .3); S.box(.24, .62, .06, WOOD); S.path([(-.1, .05, .06), (0, .18, .2), (.1, .05, .06)], .025, WOOD2, 3); S.__exit__()
    S.tent(-9, -1, .5, .8); S.sheep(-6.4, 1.4, 1, .8); S.sheep(-7.6, 2.4, 2, .8)
    stones(S, 26, rgb(0x7d6555), ROCK2, 5, 22, 1.6); S.scatter(16, S.bush, 6, 20)


@place('musa', 'court', 'The staff and the ropes', 'They threw down their ropes and their staffs, and by their magic these seemed to move. Then he threw down his, and it swallowed all that they had faked. The ones who knew the craft best were the first to fall in prostration.', "Qur'an 7:115-120, 20:66-70, 26:44-46", 'The Court of the Magicians', 'day', 'motes', (-1.5, -12.5, 5.6), (0, 3.4, 1.7), 'courtyard')
def musa_court(S):
    S.ground(lambda x, y: land(.5, 24, 5, .06, 59)(x, y), lambda x, y, z, up: mix(LIME2, SAND, .5) if (int(math.floor(x / 1.6)) + int(math.floor(y / 1.6))) % 2 and abs(x) < 13 and -12 < y < 13 else mix(LIME, SAND, .3), reach=80, rings=36, seg=80)
    for k in range(5):
        for sx in (-1, 1):
            S.column(sx * 7, -4 + k * 4, 0, 7.4, .75, LIME, TEAL if k % 2 else CLOTH)
            S.path([(sx * 5.6, -4 + k * 4, 0), (sx * 5.6, -4 + k * 4, 1.6)], .08, GOLD, 5)
        if k < 4:
            for sx in (-1, 1):
                S.box(1.6, 5.6, .7, LIME, sx * 7, -2 + k * 4, 7.3)
    S.steps(7, 5, LIME, 0, 11.5, 0, .35, .6); S.box(7, 4, 1.75, LIME, 0, 15)
    S.box(1.8, 1.6, .5, GOLD, 0, 14.6, 1.75); S.box(1.8, .3, 2.6, GOLD, 0, 15.3, 1.9); S.box(1.5, 1.3, .16, CLOTH, 0, 14.5, 2.25)
    S.box(20, 1, 9, LIME2, 0, 18); S.box(9, .1, 5, INDIGO, 0, 17.4, 2.6); S.tube(16, 1.2, 1.2, .1, GOLD, 0, 17.3, 5) if False else None
    for x in (-9.5, 9.5):
        S.box(5, 5, 12, LIME, x, 19, 0, .8); S.box(4.4, 4.4, .5, TEAL, x, 19, 12)
    # The ropes, the staffs and the serpent are alive: see acts.ts.
    for x in (-3.6, 3.6):
        S.push(x, 10.4, 0); S.tube(8, .5, .3, 1.1, GOLD); S.tube(8, .3, .6, .4, GOLD, z=1.1); S.__exit__()
        was, S.group = S.group, 'flame'; S.at['flame'] = (0, 0, 0)
        S.tube(6, .36, 0, 1.1, FLAME2, x, 10.4, 1.45); S.tube(6, .2, 0, .8, FLAME, x, 10.4, 1.45); S.group = was


@place('musa', 'sea', 'The sea parted', 'Strike the sea with your staff, he was told. It split, and each side stood up like a great mountain, with a dry road between.', "Qur'an 26:63, 20:77", 'The Night of the Sea', 'storm', 'spray', (.6, -25, 6.4), (0, 8, 4.6), 'sea')
def musa_sea(S):
    road = lambda y: 1.2 * math.sin(y * .09)
    # The sea itself is alive: see acts.ts. Here is only its floor, four below the waves.
    S.ground(lambda x, y: -4 + 4.9 * (1 - smooth(-10.5, -2.5, y + n2(x, y, .12) * 2)) + n2(x, y, .3) * .25 + smooth(3.5, 9, abs(x - road(y))) * .7 * smooth(-3, 2, y), soil(rgb(0xc6ab7c), rgb(0x99825e), steep=None), rings=40)
    S.on(-4.2, -11.6, .2); S.path([(0, 0, 0), (.1, 0, 2.3), (.3, 0, 2.5)], .07, WOOD, 5); S.__exit__(); S.rock(-4.5, -11.5, .5); S.rock(-3.9, -11.3, .35)
    S.scatter(60, lambda x, y: S.on(x, y, S.rand.uniform(0, 3)).box(.16, .3, .02, rgb(0x8c7450), z=.01) or S.__exit__(), 3, 26, lambda x, y: abs(x - road(y)) < 2.2, False)
    S.scatter(18, lambda x, y: S.rock(x, y, S.rand.uniform(.12, .4), rgb(0x7f8f86), rgb(0x4d5a58)), 4, 30, lambda x, y: 2 < abs(x - road(y)) < 3, False)


@place('musa', 'springs', 'Twelve springs from a rock', 'He struck the stone, and twelve springs burst out of it, and every tribe knew its own place to drink.', "Qur'an 2:60, 7:160", 'Bread from the Sky', 'day', 'dust', (0, -17, 7), (0, 2, 2), 'water')
def musa_springs(S):
    S.ground(land(1.3, 11, 13, .06, 61, sharp=True), soil(rgb(0xd1ab78), rgb(0xa87f55), steep=RED2))
    S.on(0, 2, 0, dz=.6); S.blob(2.7, rgb(0xb38a66), sub=2, rough=.22, sz=1.25, shade=rgb(0x7c5a48)); S.__exit__()
    for k in range(12):
        a = TAU * k / 12 + .13
        p = lambda r: (math.cos(a) * r, 2 + math.sin(a) * r)
        t = 3 + k * .55
        for i, (r0, r1, z0, z1) in enumerate(((2.35, 3.1, 1.6, .2), (3.1, 6.2, .14, .08))):
            (x0, y0), (x1, y1) = p(r0), p(r1); w = .22 if i == 0 else .3
            nx, ny = -math.sin(a) * w, math.cos(a) * w
            S.act('grow', t + i * .7, .9 + i, 0, 1 - i, at=(x0, y0, z0), skin='water')
            S.face([(x0 - nx, y0 - ny, z0), (x1 - nx, y1 - ny, z1), (x1 + nx, y1 + ny, z1), (x0 + nx, y0 + ny, z0)], rgb(0x7fd0cd) if i else rgb(0xc5f0ea)); S.group = 'land'
        x, y = p(6.9); S.act('grow', t + 2.2, 2.4, at=(x, y, .1), skin='water'); S.disc(x, y, .1, .85, rgb(0x58b9b8), 10); S.group = 'land'
        for j in range(7):
            b = TAU * j / 7; S.rock(x + math.cos(b) * .95, y + math.sin(b) * .95, .2)
        if k % 2:
            S.tuft(x + 1.1, y + .4, 1.2); S.tuft(x - 1, y - .5, 1.2)
        else:
            S.jar(x + 1.2, y + .3, .8)
    for k in range(12):
        a = math.radians(8 + k * 14.9); S.tent(math.cos(a) * 19, 3 + math.sin(a) * 15, a - math.pi / 2, .7, S.rand.choice([rgb(0x4b3a35), rgb(0x6d4a38), LIME2]), [CLOTH, TEAL, GOLD, INDIGO][k % 4])
    stones(S, 14, rgb(0xb38a66), RED2, 10, 28, 1.6)


@place('harun', 'camp', 'Forty nights below the mountain', 'Take my place among my people, Musa had said to him, and do right. Up above, the mountain had gone into the cloud.', "Qur'an 7:142, 20:90", 'Forty Nights in Charge', 'dusk', '', (-2, -21, 4.5), (0, 8, 8.4), 'wind')
def harun(S):
    def h(x, y):
        m = 24 * math.exp(-((x - 2) ** 2 + (y - 34) ** 2) / 190)
        return land(.9, 10, 7, .06, 67)(x, y) + m * (1 + n2(x, y, .14) * .5)
    S.ground(h, soil(rgb(0xb18a63), rgb(0x85664e), steep=rgb(0x5f4a4a)), rings=40, seg=84)
    S.part('drift-cloud', (2, 32, 22))
    for x, y, z in ((-3, 30, 20), (6, 31, 21.5), (2, 28, 23)):
        S.cloud(x, y, z, 1.7, rgb(0xe8d7cf), rgb(0x8f8796))
    S.group = 'land'
    for k in range(15):
        x, y = -13 + (k % 5) * 6.4 + S.rand.uniform(-.8, .8), 1.5 + (k // 5) * 5.4
        S.tent(x, y, S.rand.uniform(-.3, .3), .8, S.rand.choice([rgb(0x4b3a35), rgb(0x6d4a38), LIME2]), S.rand.choice([CLOTH, TEAL, GOLD, INDIGO]))
    S.fire(0, -2.4, .9); S.fire(-7, -1.4, .6); S.fire(7.4, -1.2, .6)
    S.jar(2.2, -2.2); S.sheep(4, -1.8, 1); S.sheep(-4, -2.4, 2, .8); stones(S, 14, r0=8)


# ------------------------------------------------------------------- Dawud, Sulayman
@place('dawud', 'forge', 'Iron made soft', 'We made iron soft for him: make coats of mail, and measure the links well. When he praised Allah the mountains and the birds praised with him.', "Qur'an 34:10-11, 38:18-19", 'The Price of a Coat of Mail', 'dawn', 'embers', (-1, -13, 4), (0, 2, 2.2), 'fire')
def dawud(S):
    S.ground(land(1.2, 8, 17, .06, 71, sharp=True), soil(rgb(0x9aa06a), rgb(0x77805a), high=WHITE, line=13))
    with S.on(-3.4, 2.4, .2):
        S.box(2.8, 2.2, 1.1, ROCK); S.box(2.2, 1.6, .1, DARK, z=1.1); S.box(1.8, 1.8, 1.4, ROCK2, 0, .3, 2.6, .5); S.box(.8, .8, 2.2, ROCK2, 0, .3, 4, .85)
        for x in (-1.2, 1.2):
            S.box(.3, .3, 1.6, ROCK, x, .8, 1.1)
        for k in range(12):
            S.glowblob(.17, S.rand.uniform(-.8, .8), S.rand.uniform(-.6, .4), 1.22, S.rand.choice([FLAME2, FLAME]), 0)
    S.on(-.2, -.2); S.tube(9, .5, .45, .8, WOOD); S.box(1.2, .5, .22, IRON, z=1.05); S.box(.6, .4, .28, IRON, z=.8); S.tube(6, .16, 0, .5, IRON, .58, 0, 1.12) if False else None
    S.glowbox(.9, .1, .07, .1, 0, 1.28, FLAME2); S.path([(-.4, -.15, 1.32), (-.9, -.4, 1.45)], .04, WOOD, 4); S.box(.3, .2, .2, IRON, -.35, -.12, 1.28); S.__exit__()
    with S.on(3, 1.2, -.3):
        S.path([(0, 0, 0), (0, 0, 2.6)], .07, WOOD, 5); S.path([(-1.1, 0, 2.15), (1.1, 0, 2.15)], .07, WOOD, 5)
        for r in range(12):
            w = 7 if r > 3 else 9
            S.act('show', 3 + r * 1.5, .8, at=(0, 0, 2.05 - r * .14))
            for k in range(w):
                for f in (1, -1):
                    S.push((k - (w - 1) / 2) * .2 + (r % 2) * .1, -.13 * f, 2.05 - r * .14)
                    S.face([(-.09, 0, 0), (0, 0, -.09), (.09, 0, 0), (0, 0, .09)][::f], mix(IRON, WHITE, S.rand.uniform(.1, .55))); S.__exit__()
        S.group = 'land'
    S.on(5, -.4); S.tube(10, .5, .55, .7, WOOD); S.tube(10, .48, .48, .02, SEA2, z=.62); S.__exit__()
    flock(S, 'orbit-birds', (1, 9, 9), 12, 5.5, rgb(0xf0e9da), 1.1)
    S.house(8, 6, -.4, 4, 3, 2.6, ROCK); greenery(S, 12, 40, 20, 26); stones(S, 14)


@place('sulayman', 'ants', 'The valley of the ants', 'O ants, one of them said, go into your homes, so that Sulayman and his soldiers do not crush you without noticing. And he smiled at her words.', "Qur'an 27:18-19", 'The Song of the Hoopoe', 'day', 'petals', (0, -9, 1.8), (0, 2, 1.3), 'garden')
def ants(S):
    S.ground(land(1.4, 9, 8, .07, 73), soil(rgb(0xbfa56a), rgb(0x94874e)))
    for x, y, r in ((-1.8, 1.6, 1.3), (2.3, 2.6, 1.6), (-4.6, 4, 1.5)):
        S.on(x, y); S.tube(12, r, r * .28, r * .8, rgb(0xb9824f)); S.tube(8, r * .18, r * .18, .02, DARK, z=r * .8 + .005); S.__exit__()
    def ant(x, y, a, s=.55, z=None):
        S.on(x, y, a, s, dz=(z or 0))
        c = rgb(0x3a211a)
        S.blob(.2, c, -.34, 0, .22, 1, 0, sx=1.4); S.blob(.12, c, 0, 0, .2, 0, 0, sx=1.3); S.blob(.15, c, .27, 0, .24, 1, 0)
        for k in (-.14, 0, .14):
            for q in (1, -1):
                S.path([(k, 0, .2), (k * 1.6, q * .22, .3), (k * 2.2, q * .4, 0)], .018, c, 3)
        S.path([(.36, .05, .3), (.55, .14, .46)], .012, c, 3); S.path([(.36, -.05, .3), (.55, -.14, .46)], .012, c, 3); S.__exit__()
    S.part('actor-ant'); was, S.height = S.height, (lambda x, y: 0); ant(0, 0, 0); S.height = was; S.group = 'land'
    ant(-1.8, 1.6, -1.2, .6, 1.04)
    S.scatter(40, lambda x, y: S.tuft(x, y, S.rand.uniform(1.5, 2.6)), 3, 12, front=False); S.scatter(24, lambda x, y: S.flower(x, y, S.rand.choice([GOLD, WHITE, rgb(0xe05d6f)])), 3, 10, front=False)
    for k in range(13):
        x, y = -26 + k * 4.4, 32 + n2(k, 2) * 5
        S.on(x, y, 0, 1.4); S.path([(0, 0, 0), (0, 0, 5)], .08, WOOD, 4); S.sway = .9
        for f in (1, -1):
            S.face([(0, 0, 5), (1.8, 0, 4.6), (0, 0, 3.6)][::f], [CLOTH, TEAL, GOLD][k % 3])
        S.sway = 0; S.__exit__()
    for k in range(9):
        S.tent(-22 + k * 5.4, 25 + n2(k, 5) * 4, S.rand.uniform(-.3, .3), .9, S.rand.choice([LIME, rgb(0x6d4a38), WHITE]), S.rand.choice([CLOTH, TEAL, GOLD]))
    S.act('come', 0, 46, 0, -26)
    for r in range(3):
        for k in range(12):
            banner(S, -24 + k * 4.2 + r * 1.3, 29 + r * 3.2, 5.5, [CLOTH, TEAL, GOLD, INDIGO][(k + r) % 4], 2.1)
    S.group = 'land'
    flock(S, 'orbit-army', (0, 26, 13), 18, 11, WHITE, 1.2)
    S.part('hover-hoopoe', (2.2, .6, 3.2)); S.push(2.2, .6, 3.2, 2.6, .9)
    S.path([(-.5, 0, 0), (0, 0, .03), (.35, 0, .1)], .13, rgb(0xd98a4f), 6, .1); S.blob(.13, rgb(0xd98a4f), .45, 0, .18, 1, 0); S.path([(.52, 0, .18), (.95, 0, .08)], .02, DARK, 4, .006)
    for k in range(4):
        S.path([(.42, 0, .28), (.3 + k * .07, 0, .55)], .025, rgb(0xd98a4f) if k % 2 else DARK, 3)
    for q in (1, -1):
        for j in range(4):
            for f in (1, -1):
                a, b = .12 + j * .22, .34 + j * .22
                S.face([(-.2, a * q, .06 + j * .08), (.2, a * q, .06 + j * .08), (.14, b * q, .14 + j * .08), (-.22, b * q, .14 + j * .08)][::f * q], WHITE if j % 2 else DARK)
    for f in (1, -1):
        S.face([(-.45, -.06, 0), (-.45, .06, 0), (-.95, .13, -.03), (-.95, -.13, -.03)][::f], DARK)
    S.__exit__(); S.group = 'land'; stones(S, 14, r0=4, big=.8); S.scatter(7, S.olive, 14, 28)


def gem(S, x, y, z, r, c):
    S.tube(6, 0, r, r * 1.1, c, x, y, z - r * 1.1, False); S.tube(6, r, r * .5, r * .5, mix(c, WHITE, .35), x, y, z)


@place('sulayman', 'throne', 'The throne of Saba', "Before your glance returns to you, he was told, and there it stood before him. This is from the favour of my Lord, he said. The Qur'an calls it only a great throne; the gold and the jewels are how the old histories pictured it.", "Qur'an 27:23, 27:38-42; its materials are tradition", 'The Throne Before Her Eyes', 'dusk', 'gold', (-4, -16, 5.6), (0, 2, 3.6), 'courtyard')
def sulayman_throne(S):
    S.ground(lambda x, y: land(.6, 17, 7, .06, 78)(x, y) * smooth(24, 30, math.hypot(x, y)), lambda x, y, z, up: (WHITE if (int(math.floor(x / 1.5)) + int(math.floor(y / 1.5))) % 2 else rgb(0xbcd6d2)) if math.hypot(x, y) < 23 else green(x, y, z, up), rings=44, seg=96)
    for k in range(5):
        S.tube(24, 5.4 - k * .75, 5.4 - k * .75, .3, mix(LIME, GOLD, k * .16), 0, 3, k * .3)
    S.act('show', 6, 1.4, at=(0, 3.2, 1.5))
    with S.push(0, 3.2, 1.5):
        S.box(3.3, 2.5, .5, GOLD); S.box(2.8, 2.0, .3, CLOTH, 0, -.05, .5); S.box(3.3, .5, 3.4, GOLD, 0, 1.2, .5, .96)
        S.arch(2.5, 3.5, .3, mix(GOLD, WHITE, .3), 0, .86, .5, .35); S.box(2.1, .1, 2.4, INDIGO, 0, .92, .7)
        for q in (-1, 1):
            S.box(.42, 2.2, .9, GOLD, q * 1.5, 0, .5); S.blob(.34, rgb(0xd7f4ff), q * 1.5, -1.05, 1.6, 1, 0)
            S.tube(8, .22, .16, 5.2, mix(GOLD, WHITE, .25), q * 2.3, 1.3); S.blob(.42, rgb(0x9fe7ff), q * 2.3, 1.3, 5.5, 1, 0); S.tube(8, .22, .16, 5.2, mix(GOLD, WHITE, .25), q * 2.3, -1.4); S.blob(.42, rgb(0xff8fb1), q * 2.3, -1.4, 5.5, 1, 0)
        S.dome(2.1, mix(GOLD, WHITE, .2), 0, .1, 5.6, 16, 5, .8); S.tube(8, .16, 0, 1.3, GOLD, 0, .1, 7.2); S.blob(.34, rgb(0xd7f4ff), 0, .1, 7.3, 1, 0)
        S.box(5, 3.2, .3, GOLD, 0, 0, 5.35)
        for k in range(15):
            a = math.pi * k / 14; gem(S, math.cos(a) * 1.35, .72, 2.0 + math.sin(a) * 1.7, .13, [rgb(0x35c9b2), rgb(0xe14b6a), rgb(0x8ed8ff), rgb(0x7c63e0)][k % 4])
        for k in range(12):
            gem(S, -1.4 + k * .255, -1.27, .3, .1, [rgb(0xe14b6a), rgb(0x8ed8ff), rgb(0x35c9b2)][k % 3])
    S.part('cloth-hangings')
    for q in (-1, 1):
        for k in range(8):
            a, b = k / 8, (k + 1) / 8
            p = lambda t, e: (q * (2.35 + .25 * math.sin(t * 9)) , 3.2 - 1.3 + 2.5 * e, 6.8 - 4.3 * t)
            S.face([p(a, 0), p(b, 0), p(b, .32), p(a, .32)], CLOTH if k % 2 else rgb(0xb84b63))
    S.group = 'land'
    for k in range(16):
        a = math.pi * (k + .5) / 16 * 1.5 - math.pi * .25
        x, y = math.cos(a) * 21, 1 + math.sin(a) * 21
        S.column(x, y, 0, 7, .5, WHITE, GOLD); S.lantern(x * .9, y * .9, 4.6, 1.2, GOLD, 1)
        if k % 2:
            S.push(x * 1.3, y * 1.3, 0); S.tree(0, 0, 1.3, LEAF, LEAF2, fruit=GOLD) if False else None; S.__exit__()
    for q in (-1, 1):
        S.box(1.9, 12, .3, LIME, q * 6.6, -4.4); S.box(1.3, 11.4, .32, rgb(0x2b7280), q * 6.6, -4.4)
        for k in range(8):
            S.pool(q * 6.6, -9.4 + k * 1.45, .36, .62, rgb(0x6fd0cb), 6)
    S.box(3, 9, .05, CLOTH, 0, -5.5, .01); S.box(2.4, 8.6, .07, mix(CLOTH, GOLD, .45), 0, -5.5, .01)
    palace(S, 0, 36, 1.15)
    for x in (-26, 26):
        palace(S, x, 30, .6, -x * .012)
    S.scatter(26, S.palm, 25, 36, front=False); S.scatter(26, S.cypress, 26, 44, front=False); S.scatter(90, lambda x, y: S.flower(x, y, S.rand.choice([GOLD, WHITE, rgb(0xe05d6f)])), 23.5, 31, front=False)
    flock(S, 'orbit-birds', (0, 3, 11), 14, 7, WHITE, 1.1); flock(S, 'orbit-hoopoes', (0, 3, 8.6), 5, 5, rgb(0xd98a4f), .8)


@place('sulayman', 'wind', 'The wind and the spring of copper', 'The wind carried him, its morning a month and its evening a month, and a spring of copper flowed for him. They made for him what he wished: high halls, basins like reservoirs, and cauldrons fixed in their places.', "Qur'an 34:12-13, 38:36-38", 'The Wind, the Jinn and the Copper', 'dawn', 'sand', (-6, -18, 7.5), (0, 3, 3.4), 'wind')
def sulayman_wind(S):
    coast = lambda x, y: smooth(13, 21, y + n2(x, y, .1) * 5) * (1 - smooth(60, 70, y))
    S.ground(lambda x, y: land(1, 12, 7, .06, 75)(x, y) * (1 - coast(x, y)) - 4 * coast(x, y), soil(rgb(0xd2b083), rgb(0xa9835a), steep=rgb(0x8d6a4d)))
    S.water(-.5, rgb(0x4fb0b4), SEA2)
    with S.on(-6.5, 4.5):
        S.blob(2.8, rgb(0x8a5b43), 0, 0, .9, 2, .3, sz=.9, shade=rgb(0x4b3330))
    S.group = 'glow'; S.at.setdefault('glow', (0, 0, 0))
    line = curve([(-5.6, 2.6), (-4.4, .6), (-2.2, -.4), (.2, .4), (2.4, -.2)], 5)
    for (ax, ay), (bx, by) in zip(line, line[1:]):
        d = Vector((bx - ax, by - ay, 0)).normalized(); px, py = -d.y * .42, d.x * .42
        q = [(ax - px, ay - py), (bx - px, by - py), (bx + px, by + py), (ax + px, ay + py)]
        S.face([(u, v, S.height(u, v) + .12) for u, v in q], S.rand.choice([FLAME, FLAME2, GOLD]))
    S.group = 'land'
    for k, (x, y, s) in enumerate(((3.9, -.4, 1.2), (7.4, 1.4, 1.5), (4.6, 4.2, 1.35))):
        with S.on(x, y, 0, s):
            for r0, r1, hh, z in ((.5, 1.15, .7, .25), (1.15, 1.3, .8, .95), (1.3, 1.12, .18, 1.75)):
                S.tube(14, r0, r1, hh, rgb(0xb0693a), z=z, cap=False)
            S.tube(14, 1.14, 1.14, .02, rgb(0x5b3420), z=1.72); S.tube(14, 1.45, 1.35, .3, ROCK2)
            for q in (1, -1):
                S.path([(q * 1.2, 0, 1.4), (q * 1.6, 0, 1.5), (q * 1.5, 0, 1.0)], .08, rgb(0x7d4526), 5)
    for k in range(3):
        x, y = -13 + k * .6, -4 + k * 6.2; z = S.height(x, y)
        S.tube(20, 2.5, 2.6, .9, LIME, x, y, z - .2); S.pool(x, y, z + .74, 2.25, rgb(0x6fd0cb), 18)
    for k in range(4):
        with S.on(11 + k * 3.3, 7.5, 0):
            S.box(.9, 1.2, 6, LIME); S.arch(2.4, 6 - k * .5, 1, LIME, 1.65, 0, 0, .4) if k < 3 else None; S.box(1.3, 1.5, .4, GOLD, 0, 0, 6)
    for k in range(5):
        S.path([(10 + k * 2.8, 5.9, -.2), (10 + k * 2.8, 5.9, 7.6)], .08, WOOD, 4)
    for z in (2.4, 4.8, 7.2):
        with S.push(15.6, 5.9, z):
            S.box(12.4, .9, .1, SAND2)
    for k in range(6):
        banner(S, -4 + k * 2.4, 9.4, 5, [CLOTH, TEAL, GOLD][k % 3], 2.4)
    palace(S, -22, 9, .7, .5)
    for k in range(3):
        S.part(f'bob-ship{k}', (-8 + k * 11, 28 + k * 3, -.3))
        with S.push(-8 + k * 11, 28 + k * 3, -.7, .3 - k * .3, 2.1):
            boat(S, 3, WOOD, [LIME, CLOTH, TEAL][k])
    flock(S, 'orbit-birds', (1, 8, 11), 16, 9, WHITE, 1.2)
    S.group = 'land'; stones(S, 20); S.scatter(12, S.palm, 13, 26, lambda x, y: y < 12, False)


@place('sulayman', 'palace', 'A floor like water', 'She thought it was a pool, and gathered up her skirts. It was a palace paved with glass, and there she said: I submit, with Sulayman, to Allah.', "Qur'an 27:44", 'A Floor Like Water', 'dusk', 'motes', (-5, -20, 8.5), (0, 5, 5), 'courtyard')
def sulayman(S):
    S.ground(lambda x, y: -1.2 if abs(x) < 6.4 and -11 < y < 10.6 else land(.3, 16, 6, .06, 79)(x, y), lambda x, y, z, up: rgb(0x2b7280) if abs(x) < 6.6 and -11 < y < 10.6 else mix(LIME, SAND, .35), reach=80, rings=40, seg=96)
    S.scatter(18, lambda x, y: (S.push(x, y, S.rand.uniform(-.85, -.45), S.rand.uniform(0, 6)), S.face([(-.4, 0, 0), (.1, .16, .02), (.45, 0, 0), (.1, -.16, .02)][::-1], S.rand.choice([rgb(0xf08a4b), WHITE, GOLD])), S.face([(-.36, 0, 0), (-.62, -.17, 0), (-.62, .17, 0)], rgb(0xf08a4b)), S.__exit__()), .5, 9, lambda x, y: abs(x) < 5.4, False)
    S.part('glass', (0, 0, 0))
    for i in range(8):
        for j in range(13):
            S.box(1.52, 1.52, .04, rgb(0x9fd8dc), -5.6 + i * 1.6, -9.6 + j * 1.6, -.04)
    S.group = 'land'
    for k in range(6):
        for sx in (-1, 1):
            S.column(sx * 7.4, -8 + k * 3.6, 0, 5.4, .42, LIME, GOLD)
            if k < 5:
                S.push(sx * 7.4, -6.2 + k * 3.6, 0, math.pi / 2); S.arch(2.7, 6.8, .5, LIME, z=0, thick=.4) if False else S.box(3.6, .8, .5, LIME, z=5.3); S.__exit__()
    S.steps(7, 5, WHITE, 0, 10.6, 0, .3, .5)
    palace(S, 0, 26, 1.25)
    for x, y, k in ((-24, 20, .62), (24, 20, .62), (-32, 36, .9), (32, 36, .9), (0, 52, 1.3)):
        palace(S, x, y, k, -x * .01)
    # The wall around the city, with a gate behind you.
    for a, b in zip(range(0, 24), range(1, 25)):
        t0, t1 = TAU * a / 24 - math.pi / 2, TAU * b / 24 - math.pi / 2
        if a in (0, 23) or 7 < a < 16:
            continue
        x0, y0, x1, y1 = math.cos(t0) * 30, 4 + math.sin(t0) * 30, math.cos(t1) * 30, 4 + math.sin(t1) * 30
        S.wall(x0, y0, x1, y1, 4.6, mix(LIME, SAND, .3), 1)
        with S.on(x0, y0):
            S.tube(10, 1.3, 1.15, 6.4, LIME); S.dome(1.3, GOLD, z=6.4, n=10, m=4, tall=1.2)
    for q in (-1, 1):
        S.box(1.5, 20, .35, LIME, q * 11.4, 0); S.box(1, 19.4, .37, rgb(0x2b7280), q * 11.4, 0)
        for k in range(13):
            S.pool(q * 11.4, -8.8 + k * 1.45, .4, .5, rgb(0x6fd0cb), 6)
        for k in range(6):
            S.lantern(q * 6.7, -7.4 + k * 3.3, 3.7, 1.1, GOLD, .9); S.tree(q * 14.5, -8 + k * 3.8, 1, LEAF, LEAF2, fruit=S.rand.choice([GOLD, rgb(0xe2572f)]))
    S.scatter(90, lambda x, y: S.flower(x, y, S.rand.choice([GOLD, WHITE, rgb(0xe05d6f)])), 12.6, 26, lambda x, y: y < 12, False)
    S.scatter(10, S.palm, 17, 27, lambda x, y: y < 10, False)
    flock(S, 'orbit-birds', (0, 20, 20), 18, 11, WHITE, 1.3); flock(S, 'orbit-hoopoes', (0, 4, 8), 4, 4, rgb(0xd98a4f), .8)


# ------------------------------------------------------------------- Ilyas, Alyasa, Yunus
@place('ilyas', 'rain', 'Rain over a dry land', 'Do you call upon Baal, he asked them, and leave the best of creators? The drought, and the cloud that ended it, are from the old histories.', "Qur'an 37:123-126; the drought is tradition", 'When the Rain Forgot the Road', 'storm', 'rain', (-3, -16, 5), (0, 4, 3), 'rain')
def ilyas(S):
    S.ground(land(1.4, 8, 10, .06, 83), lambda x, y, z, up: mix(rgb(0xb89468), rgb(0x8a6a49), .5 + n2(x, y, .8) * 2))
    with S.on(-5, 5, .3):
        S.box(4, 4, .6, LIME2); S.box(3, 3, .6, LIME2, z=.6); S.box(1.8, 1.8, 1.7, LIME2, z=1.2)
        for x, y in ((-3, -3), (3, -3), (3, 3)):
            S.column(x, y, 0, 4.4, .4, LIME2, GOLD)
    S.on(-3, 1.4, 1, tilt=1.5, dz=.4); S.tube(9, .4, .36, 3, LIME2); S.__exit__()
    for r in range(6):
        for k in range(12):
            S.on(2.4 + k * .75, -.8 + r * 1.2); S.box(.6, .22, .1, EARTH); S.act('tall', 15 + r * 1.4 + k % 4 * .5, 6); S.sway = .5; S.path([(0, 0, 0), (S.rand.uniform(-.1, .1), 0, .75)], .035, S.rand.choice([GRASS, LEAF]), 3); S.sway = 0; S.group = 'land'; S.__exit__()
    S.act('tall', 14, 9); S.scatter(130, lambda x, y: S.tuft(x, y, S.rand.uniform(1, 1.8)), 3, 18, lambda x, y: x < 2 or y > 7, False); S.group = 'land'
    S.house(9, 9, -.4); S.house(13, 7, -.7)
    for x, y in ((-9, 2), (6, 7.4), (-12, 9)):
        S.on(x, y, 0, 1.3); S.path([(0, 0, 0), (.2, 0, 1.5), (-.1, .1, 2.4)], .2, WOOD, 5, .1)
        for k in range(5):
            a = TAU * k / 5; S.path([(.1, 0, 1.4 + k * .16), (math.cos(a) * 1.1, math.sin(a) * 1.1, 2.5 + k * .15)], .07, WOOD, 4, .02)
        S.__exit__()
    S.act('come', 5, 12, -46, -6, at=(0, 20, 14))
    for k in range(7):
        S.cloud(-20 + k * 7, 20 + n2(k, 3) * 10, 14 + n2(k, 8) * 3, 1.8, rgb(0x7d8894), rgb(0x4a525e))
    S.group = 'land'; stones(S, 18)


@place('alyasa', 'palms', 'Planting for someone else', 'Allah favoured him above the worlds, and tells us nothing of what he did. Somebody kept the ground open in the bad years.', "Qur'an 6:86, 38:48", 'Work Without Applause', 'dawn', 'mist', (0, -14, 4.4), (0, 2, 2), 'garden')
def alyasa(S):
    h, mid = stream(S, land(1.2, 9, 8, .06, 89), 2.4, 2.8, o=1.4)
    S.ground(h, green); S.water(-.45, rgb(0x55b1ab), SEA, keep=lambda x, y: abs(x - mid(y)) < 5)
    away = lambda x, y: abs(x - mid(y)) > 2.6
    for r in range(4):
        for k in range(6):
            x, y = 4 + k * 2.6, -1.4 + r * 3.2
            if away(x, y):
                S.act('grow', 2 + k * 1.1 + r * 2.6, 6, at=(x, y, S.height(x, y))); S.palm(x, y, .75 + r * .14)
    S.group = 'land'
    for k in range(6):
        x, y = -8 + k * 1.1, -.8 - (k % 2) * .6
        if away(x, y):
            S.on(x, y); S.blob(.32, EARTH, sz=.35); S.sway = 1
            for j in range(4):
                a = TAU * j / 4; S.path([(0, 0, .05), (math.cos(a) * .3, math.sin(a) * .3, .75)], .03, LEAF, 3, .005)
            S.sway = 0; S.__exit__()
    S.on(-4.2, .8, .4); S.path([(0, 0, 0), (0, .1, 1.7)], .04, WOOD, 4); S.box(.34, .06, .4, IRON, 0, 0, -.12); S.__exit__(); S.jar(-5.4, .9, 1.1)
    S.house(-9, 5.6, .5); greenery(S, 12, 70, 50, 28, away); stones(S, 8, ok=away)


@place('yunus', 'ship', 'The lot falls on him', 'He had gone off in anger, to a laden ship. They drew lots, and he was among those who lost.', "Qur'an 37:139-142", 'The Lot Falls Three Times', 'storm', 'rain', (-6, -15, 3.4), (0, 1, 2.6), 'sea')
def yunus_ship(S):
    S.ground(lambda x, y: -9.0, lambda *a: rgb(0x10303e), rings=8, seg=24)
    S.water(0, rgb(0x2f6673), rgb(0x12303f), foam=False, seg=84, rings=46)
    S.part('float-ship', (0, 2, 0))
    S.push(0, 2, -.5, .3)
    L = 4.6
    def rib(t, k):
        return 1.35 * (1 - abs(t) ** 2.4 * .95) * (.4 + .6 * k), 1.7 * k + abs(t) ** 3 * 1.7
    ts = [-1 + i / 6 for i in range(13)]
    for a, b in zip(ts, ts[1:]):
        for lo, hi in ((0, .5), (.5, 1)):
            for sd in (1, -1):
                (w0, z0), (w1, z1), (w2, z2), (w3, z3) = rib(a, lo), rib(b, lo), rib(b, hi), rib(a, hi)
                q = [(a * L, -w0 * sd, z0), (b * L, -w1 * sd, z1), (b * L, -w2 * sd, z2), (a * L, -w3 * sd, z3)]
                S.face(q[::sd], WOOD if lo else mix(WOOD, CLOTH, .3)); S.face(q[::-sd], WOOD2)
        (w0, z0), (w1, z1) = rib(a, .7), rib(b, .7); S.face([(a * L, -w0, z0), (b * L, -w1, z1), (b * L, w1, z1), (a * L, w0, z0)], SAND2)
    S.path([(0, 0, 1), (.15, 0, 6.6)], .13, WOOD, 6, .07); S.path([(-.1, -2.4, 5.6), (-.1, 2.4, 5.9)], .08, WOOD, 5)
    for k in range(6):
        a, b = -2.2 + k * .74, -2.2 + (k + 1) * .74; q = lambda t: .9 * math.sin((t + 2.2) / 4.44 * math.pi)
        for f in (1, -1):
            S.face([(0, a, 5.6), (0, b, 5.6), (q(b) + .2, b * .95, 3.7), (q(a) + .2, a * .95, 3.7)][::f], LIME if k % 2 else CLOTH)
            S.face([(q(a) + .2, a * .95, 3.7), (q(b) + .2, b * .95, 3.7), (.2, b * .9, 2.2), (.2, a * .9, 2.2)][::f], LIME if k % 2 else CLOTH)
    for x in (-3.8, 3.9):
        S.path([(.15, 0, 6.5), (x, 0, 2.3)], .02, LIME2, 3)
    for x, y in ((-1.4, .3), (-2, -.3), (1.5, .2), (2.1, -.2)):
        S.push(x, y, 1.25); S.blob(.3, S.rand.choice([SAND2, LIME2, TEAL]), z=.2, rough=.1); S.__exit__()
    S.lantern(-3.7, 0, 2.7, .9); S.__exit__()
    S.part('actor-whale'); S.push(0, 0, 0)
    S.blob(2.5, rgb(0x33505f), 0, 0, 0, 2, .04, 1.9, .9, .72, rgb(0x223844)); S.path([(-4.2, 0, .2), (-6, 0, .9), (-7, 0, 1.6)], 1.0, rgb(0x33505f), 7, .25)
    for q in (1, -1):
        for f in (1, -1):
            S.face([(-6.8, 0, 1.5), (-7.4, 1.6 * q, 2.3), (-8.3, 1.2 * q, 2.3), (-7.5, 0, 1.7)][::f], rgb(0x33505f))
    S.__exit__(); S.group = 'land'
    for k in range(8):
        S.cloud(-32 + k * 9, 40 + n2(k, 5) * 12, 19 + n2(k, 7) * 5, 2.4, rgb(0x66717d), rgb(0x3b444f))


@place('yunus', 'depths', 'Three darknesses', 'Night, and the sea, and the belly of the fish. He called out in them: there is no god but You; glory be to You; I have been one of the wrongdoers.', "Qur'an 21:87-88", 'What the Darkness Heard', 'deep', 'bubbles', (-2, -15, 4), (0, 2, 4.4), 'deepsea')
def yunus_deep(S):
    S.ground(lambda x, y: land(2, 6, 9, .07, 97, sharp=True)(x, y) - .4, soil(rgb(0x3f6f73), rgb(0x2b5059), steep=rgb(0x24404b)))
    S.part('cruise-whale', (0, 3, 5.4)); S.push(0, 3, 5.4, 0, 1.15)
    b, d = rgb(0x4d7b8a), rgb(0x284653)
    S.blob(2.5, b, 0, 0, 0, 2, .03, 1.75, .95, .85, d); S.blob(1.9, rgb(0xbfd4d2), .5, 0, -.62, 2, .02, 1.7, .9, .72, rgb(0x8fb0b2))
    S.path([(-3.6, 0, .1), (-5.4, 0, .35), (-7, 0, .9)], 1.15, b, 8, .25)
    for q in (1, -1):
        S.blob(.11, DARK, 3.0, 1.62 * q, .12, 1, 0)
        for f in (1, -1):
            S.face([(-6.7, 0, .8), (-7.4, 1.9 * q, 1.2), (-8.5, 1.5 * q, 1.15), (-7.5, 0, 1)][::f], b); S.face([(1.6, 1.9 * q, -.6), (.4, 1.9 * q, -.7), (-.9, 4 * q, -1.8), (.3, 3.9 * q, -1.7)][::f], b)
    S.__exit__(); S.group = 'land'
    for k in range(40):
        a, r = S.rand.uniform(0, TAU), S.rand.uniform(3, 15); x, y = math.cos(a) * r, math.sin(a) * r
        if y < -4 and abs(x) < 6:
            continue
        S.on(x, y, a); S.sway = 1
        c = S.rand.choice([rgb(0x4f9c7a), rgb(0x3d7f74), rgb(0xb0566d), rgb(0xd08a55)])
        for j in range(3):
            t = S.rand.uniform(1.2, 3.4); S.path([(j * .2, 0, -.2), (j * .2 + .2, 0, t * .5), (j * .2 - .1, .1, t)], .08, c, 4, .02)
        S.sway = 0; S.__exit__()
    S.part('orbit-fish', (-3, 5, 6))
    for k in range(26):
        a = TAU * k / 26; r = 6 + S.rand.uniform(-1, 1); S.push(-3 + math.cos(a) * r, 5 + math.sin(a) * r, 5 + S.rand.uniform(-1.5, 2), a + math.pi / 2, .8)
        for f in (1, -1):
            S.face([(.3, 0, 0), (0, 0, .13), (-.25, 0, 0), (0, 0, -.13)][::f], rgb(0xa9dcd6)); S.face([(-.22, 0, 0), (-.42, 0, .12), (-.42, 0, -.12)][::f], rgb(0xa9dcd6))
        S.__exit__()
    S.group = 'land'; stones(S, 20, rgb(0x46727a), rgb(0x27454e), 4, 24, 1.8)


@place('yunus', 'gourd', 'A leaf for a roof', 'He was cast out on an open shore, and he was ill. And a gourd vine was made to grow over him.', "Qur'an 37:145-148", 'A Leaf for a Roof', 'dawn', 'mist', (-2, -12, 3.4), (0, 1.4, 1.3), 'sea')
def yunus_gourd(S):
    S.ground(lambda x, y: n2(x, y, .3) * .14 - 2.6 * smooth(4, 13, y + x * .2) + smooth(5, 14, -y) * .8 + smooth(26, 70, math.hypot(x, y)) * 8 * smooth(0, 14, -y - x * .2 + 4), soil(SAND, rgb(0xcda06c), steep=None))
    S.water(-.42, rgb(0x5cb9b6), rgb(0x1f6d7e))
    S.on(-.4, .2, 0, 1.15)
    for x, y in ((-1.7, .8), (1.7, .8), (-1.6, -.7), (1.6, -.7)):
        S.act('tall', 2, 7); S.path([(x, y, 0), (x * .95, y, 1.0 + S.rand.uniform(0, .3)), (x * .4, y * .6, 1.75), (0, 0, 1.9)], .055, LEAF2, 4)
    S.act('grow', 6, 6); S.path([(-1.7, .8, .05), (-2.7, .2, .06), (-3.4, -.6, .06)], .05, LEAF2, 4); S.path([(1.7, -.7, .05), (2.7, -1, .06), (3.5, -.5, .06)], .05, LEAF2, 4)
    S.sway = .35
    for k in range(44):
        a, r = S.rand.uniform(0, TAU), math.sqrt(S.rand.random()) * 2.1; z = 2.0 - r * r * .2 + S.rand.uniform(-.08, .12)
        x, y = math.cos(a) * r, math.sin(a) * r * .75; w = S.rand.uniform(.34, .52); c = mix(LEAF, GRASS, S.rand.random())
        q = [(x + math.cos(TAU * j / 6) * w * (1 if j % 2 else .8), y + math.sin(TAU * j / 6) * w * (1 if j % 2 else .8), z - .1 * (j % 2)) for j in range(6)]
        S.act('grow', 5 + k * .28, 2.2, at=(x, y, z)); S.face(q, c); S.face(q[::-1], LEAF2)
    S.sway = 0
    for x, y, z in ((-.8, -.5, 1.35), (.9, -.4, 1.3), (-2.9, -.2, .2), (3.0, -.8, .2)):
        S.act('grow', 18 + x, 4, at=(x, y, z + .25)); S.blob(.24, rgb(0xd9a63e), x, y, z, 1, .05, sz=1.15)
    S.group = 'land'; S.box(1.8, .8, .05, LIME2, 0, .1, .02); S.__exit__()
    for k in range(8):
        S.on(-5 + k * 1.5, 1.6 + S.rand.uniform(-.4, .4), S.rand.uniform(0, 3)); S.blob(.12, WHITE, z=.05, sz=.5); S.__exit__()
    S.on(4.6, 1.2, .5); S.path([(-1.2, 0, .15), (1.3, 0, .2)], .13, WOOD, 5, .06); S.__exit__(); S.palm(-6, -.4); S.palm(-7.6, .6, .9)
    stones(S, 12, r0=5, r1=16, big=.9); S.scatter(24, S.tuft, 4, 13, lambda x, y: S.height(x, y) > 0, False); flock(S, 'orbit-gulls', (3, 9, 6), 6, 4)


# ------------------------------------------------------------------- Zakariyya, Yahya, Isa
@place('zakariyya', 'mihrab', 'Fruit out of season', 'Whenever he came in to her in the prayer room he found that she had provision there. From where is this, Maryam? It is from Allah.', "Qur'an 3:37-39, 19:2-7", 'A Voice Kept Low', 'cave', 'motes', (0, -10.5, 3.2), (0, 2, 2.6), 'cave')
def zakariyya(S):
    S.ground(lambda x, y: 0, lambda x, y, z, up: mix(LIME2, SAND2, .3 if (int(math.floor(x)) + int(math.floor(y))) % 2 else 0), reach=44, rings=18, seg=48)
    S.box(14, 1, 7.4, LIME2, 0, 5.6); S.arch(2.9, 5.2, .5, LIME, 0, 4.9, 0, .45); S.box(2.8, .2, 5, INDIGO, 0, 5.05)
    for k in range(22):
        S.blob(.05, GOLD, S.rand.uniform(-1.2, 1.2), 4.93, S.rand.uniform(1, 4.2), 0, 0)
    for sx in (-1, 1):
        for y in (4, 0, -4):
            S.column(sx * 4.6, y, 0, 5.6, .42, LIME, TEAL)
        S.push(sx * 4.6, 2, 0, math.pi / 2); S.box(4, .8, .6, LIME2, z=5.5); S.__exit__(); S.push(sx * 4.6, -2, 0, math.pi / 2); S.box(4, .8, .6, LIME2, z=5.5); S.__exit__()
        S.box(1, 10, 7, LIME2, sx * 7.4, 1)
    S.lantern(0, 3.4, 4.2, 1.5, GOLD, 2); S.lantern(-2.6, .6, 4.2, 1, GOLD, 2); S.lantern(2.6, .6, 4.2, 1, GOLD, 2)
    S.box(2.2, 3.2, .05, CLOTH, 0, 2.4, 0); S.box(1.8, 2.8, .07, mix(CLOTH, GOLD, .5), 0, 2.4, 0); S.box(1.4, 2.4, .09, INDIGO, 0, 2.4, 0)
    S.push(-1.9, 1.2, 0); S.tube(10, .5, .5, .5, WOOD); S.push(0, 0, .5); S.basket(1.1, .9, .3)
    for k in range(15):
        a = S.rand.uniform(0, TAU); r = S.rand.uniform(0, .34); S.act('show', 4 + k * .9, .7, at=(math.cos(a) * r, math.sin(a) * r, .28 + (.34 - r) * .7)); S.blob(.14, S.rand.choice([rgb(0xc93a3f), GOLD, rgb(0x7a4a9a), GRASS]), math.cos(a) * r, math.sin(a) * r, .28 + (.34 - r) * .7, 1, 0)
    S.group = 'land'; S.__exit__(); S.__exit__(); S.book(1.9, 1.0, 0, -.2, 1.2)
    S.glowbox(1.0, .06, 1.6, -7.0 + .15, 1, 3.4, rgb(0xcfe2ff)) if False else None


@place('yahya', 'river', 'Peace upon him', 'O Yahya, hold to the Book with strength. We gave him wisdom while he was a child, and tenderness from Us, and purity.', "Qur'an 19:12-15", 'The Boy Who Would Not Come Out to Play', 'dawn', 'petals', (0, -13, 3.8), (0, 2, 1.8), 'garden')
def yahya(S):
    h, mid = stream(S, land(1.8, 7, 12, .06, 101, sharp=True), 3, 2.2, o=.6)
    S.ground(h, soil(rgb(0x9fb864), rgb(0x6f954f), high=WHITE, line=12)); S.water(-.45, rgb(0x63bdb9), SEA, keep=lambda x, y: abs(x - mid(y)) < 6)
    away = lambda x, y: abs(x - mid(y)) > 3
    S.rock(-3.6, .6, 1.5, LIME2, ROCK); S.book(-3.6, .1, S.height(-3.6, .6) + 1.05, .1, .9, TEAL)
    S.tree(-6.2, 3, 1.9, LEAF, LEAF2); S.on(-5, -.6); S.box(1.4, .8, .04, WHITE, z=.03); S.blob(.24, WOOD, 1.1, .1, .2, 1, .1); S.__exit__()
    for k in range(5):
        S.rock(mid(1.5) - 2 + k * 1.0, 1.5 + (k % 2) * .4, .42, LIME2)
    greenery(S, 16, 90, 130, 30, away); S.scatter(10, lambda x, y: S.reed(x, y, .7), 4, 14, lambda x, y: 2 < abs(x - mid(y)) < 2.8, False)
    flock(S, 'orbit-doves', (2, 7, 6), 7, 3.4); stones(S, 12, ok=away)


@place('isa', 'palm', 'The trunk of the palm', 'Do not grieve, she heard. Your Lord has put a stream beneath you. Shake the trunk of the palm toward you, and it will drop ripe dates.', "Qur'an 19:23-26", 'The Birth Under the Palm Tree and the Infant Speaks from the Cradle', 'dawn', 'petals', (-1, -14, 3.6), (0, 1.4, 2.9), 'water')
def isa_palm(S):
    h, mid = stream(S, land(1.4, 7, 9, .06, 103), 1.7, 1.6, o=2.4)
    S.ground(h, lambda x, y, z, up: mix(green(x, y, z, up), dry(x, y, z, up), smooth(3, 10, math.hypot(x, y)))); S.water(-.5, rgb(0x66c2bd), SEA, keep=lambda x, y: abs(x - mid(y)) < 4)
    away = lambda x, y: abs(x - mid(y)) > 2
    x = mid(1) - 2.9; S.palm(x, 1.2, 1.3, 4.1)
    for k in range(26):
        S.act('drop', 5 + k * .8, .75, 4.7)
        a, r = S.rand.uniform(0, TAU), S.rand.uniform(.4, 1.6); S.on(x + math.cos(a) * r, .9 + math.sin(a) * r); S.blob(.08, rgb(0x8a3f1f), z=.06, sz=1.3, rough=0, sub=0); S.__exit__()
    S.group = 'land'
    S.on(x + 1, .0, .3); S.box(1.7, 1, .05, INDIGO); S.box(.8, .5, .16, WHITE, .1, 0, .05); S.__exit__(); S.on(x - 1.4, .2); S.tube(9, .3, .4, .16, WOOD); S.blob(.24, rgb(0x8a3f1f), z=.16, sz=.5, rough=.1); S.__exit__()
    S.rock(x - 2.4, 1.6, .9, LIME2, ROCK); S.scatter(50, lambda x, y: S.tuft(x, y, 1.1), 1, 8, away, False); S.scatter(40, lambda x, y: S.flower(x, y, S.rand.choice([WHITE, rgb(0xe8c4d0), GOLD])), 1, 8, away, False)
    S.scatter(8, S.olive, 11, 26, away); stones(S, 16, ok=away)
    for k in range(6):
        S.house(-14 + k * 4.5, 27 + n2(k, 6) * 4, 0, 3.4, 3, S.rand.uniform(2, 3.4), LIME2)


@place('isa', 'table', 'A table from heaven', 'Our Lord, send down to us a table from heaven, to be a feast for the first of us and the last. He made birds of clay too, and they flew, by the leave of Allah.', "Qur'an 5:110-115", 'The Table on the Shore', 'dusk', 'petals', (0, -13, 4.4), (0, 1.5, 1.5), 'sea')
def isa_table(S):
    S.ground(lambda x, y: land(1, 9, 8, .06, 107)(x, y) - 3 * smooth(7, 13, y) * (1 - smooth(40, 52, y)), lambda x, y, z, up: mix(rgb(0xd9bf90), green(x, y, z, up), smooth(.05, .6, z + .3 * smooth(4, -2, y))))
    S.water(-.6, rgb(0x58aeb2), rgb(0x1f6679))
    S.act('lower', 2, 13, 22); S.on(0, .4); S.box(6, 1.9, .06, CLOTH, z=.02); S.box(5.6, 1.6, .5, WOOD, z=.02, taper=1); S.box(5.8, 1.8, .05, WHITE, z=.52)
    for k in range(7):
        x = -2.4 + k * .8
        S.tube(10, .26, .3, .06, LIME, x, -.45, .57); S.blob(.18, rgb(0xc58a48), x, -.45, .66, 1, .06, sz=.6); S.tube(8, .09, .11, .2, TEAL, x + .3, -.1, .57)
    for x in (-1.6, 0, 1.6):
        S.box(.9, .4, .05, LIME, x, .35, .57); S.blob(.2, rgb(0x9fb0b5), x, .35, .68, 1, 0, 1.7, .6, .5); S.face([(x - .32, .35, .68), (x - .5, .5, .68), (x - .5, .2, .68)], rgb(0x9fb0b5))
    S.__exit__(); S.group = 'land'
    for x in (-3.8, 3.8):
        S.on(x, .4); S.path([(0, 0, 0), (0, 0, 2)], .06, WOOD, 4); S.__exit__(); S.lantern(x, .4, S.height(x, .4) + 2.2, 1)
    S.on(-5.2, -1.8, .3); S.box(1.4, .8, .4, WOOD); S.__exit__()
    S.act('hide', 19, 1, at=(-5.2, -1.8, S.height(-5.2, -1.8) + .4))
    for k in range(4):
        S.bird(-5.6 + k * .3, -1.8 + (k % 2) * .2, S.height(-5.2, -1.8) + .5, .4, .5, rgb(0xb5714a), .08)
    S.part('orbit-claybirds@19', (-3.4, 0, 4))
    for k in range(5):
        S.bird(-3.4 + math.cos(k * 1.3) * 1.8, math.sin(k * 1.3) * 1.8, 3.4 + k * .4, k * 1.3 + 1.6, .8, mix(rgb(0xb5714a), WHITE, k / 5), .5)
    S.group = 'land'
    S.push(6, 9.4, -.55, .5); S.blob(1.5, WOOD, 0, 0, .2, 1, .02, 1.7, .6, .45, WOOD2); S.path([(0, 0, .4), (0, 0, 3.4)], .06, WOOD, 4); S.__exit__()
    greenery(S, 10, 40, 40, 24, lambda x, y: S.height(x, y) > -.2); S.palm(7, 2); S.palm(-8, 3); stones(S, 10, ok=lambda x, y: y < 8)


# ------------------------------------------------------------------- Muhammad, peace be upon him
def makkah(S, seed, floor=7):
    def h(x, y):
        return land(.4, 12, 3, .06, seed)(x, y) + 15 * smooth(20, 40, math.hypot(x, y)) * (.55 + n2(x, y, .08, seed)) * smooth(-18, 4, y + abs(x) * .45)
    S.ground(h, soil(rgb(0xc7a67b), rgb(0x9c7d5b), steep=rgb(0x5f4f48)), rings=36)


@place('muhammad', 'makkah', 'The valley of the House', 'He was born in this valley, in the Year of the Elephant, and grew up an orphan. His people called him al-Amin, the one who keeps faith.', "Qur'an 93:6, 106:1-4", "The Orphan's House", 'dawn', 'dust', (-3, -19, 9), (0, 2, 2), 'dawn')
def muhammad_makkah(S):
    makkah(S, 109); S.kaaba(0, 1.5, 1.05)
    for k in range(40):
        a, r = S.rand.uniform(-.25, math.pi + .25), S.rand.uniform(9.5, 19); x, y = math.cos(a) * r, 1.5 + math.sin(a) * r
        S.house(x, y, a - math.pi / 2 + S.rand.uniform(-.2, .2), S.rand.uniform(2.2, 3.2), 2.4, S.rand.uniform(1.7, 3.4), mix(MUD, ROCK, S.rand.random() * .5), k % 3 == 0)
    S.well(5.6, -.4, .9); S.camel(-8.6, -.4, .5, .95, kneel=True)
    for k in range(5):
        S.walker('camel', -6.6 + k * .2, -1.6 - k * 2.3, .95, None, k * 1.3, 24, -14, 9, load=[CLOTH, TEAL, GOLD, INDIGO, LIME][k])
    S.group = 'land'
    S.scatter(6, S.palm, 9, 15, lambda x, y: x > 5); stones(S, 14, r0=8, r1=22)


@place('muhammad', 'hira', 'The cave of Hira', 'He used to go up alone, for nights at a time. In one of them, in Ramadan, the first word came down: Read, in the name of your Lord.', "Qur'an 96:1-5, 97:1", 'The Cave and the First Word', 'night', 'motes', (-3, -11, 3.6), (.6, 2, 2.6), 'cave')
def hira(S):
    def h(x, y):
        return n2(x, y, .4) * .3 - 16 * smooth(5, 20, math.hypot(x * .8, y + 1)) + 3.5 * smooth(28, 60, math.hypot(x, y)) * (1 + n2(x, y, .06, 3) * 2)
    S.ground(h, soil(rgb(0x8f7864), rgb(0x6d5a4d), steep=rgb(0x4f4342)), rings=40, seg=80)
    c, d = rgb(0x9a826c), rgb(0x5b4b45)
    for x, y, z, r, sx, sz in ((-2.2, 2.4, 1, 1.9, .8, 1.5), (3.4, 2.4, 1, 1.9, .8, 1.5), (.6, 2.7, 4.0, 2.4, 1.5, .55), (-3.8, 3.6, 1.2, 2, 1, 1.3), (5.2, 3.6, 1, 2.1, 1, 1.2), (.6, 5, 2.4, 2.8, 1.4, 1.1), (-1.2, 4.2, 5, 1.6, 1.4, .7), (2.8, 4, 5, 1.7, 1.2, .7)):
        S.push(x, y, z, S.rand.uniform(-.4, .4)); S.blob(r, c, sub=2, rough=.3, sx=sx, sz=sz, shade=d); S.__exit__()
    S.glowbox(.05, .05, .05, .6, 2.6, 1.9)
    S.part('beam')
    for r in (.5, .8, 1.1, 1.4):
        S.blob(r, rgb(0xffdf9e), .6, 2.7, 1.3, 2, 0, sz=1.25)
    S.group = 'land'
    S.on(.6, 1.3, .1); S.box(1.4, 1, .05, CLOTH); S.__exit__(); S.on(1.7, .9); S.blob(.26, WOOD, z=.2, sx=1.3); S.__exit__(); S.on(-.5, .7); S.tube(8, .22, .28, .12, LIME); S.blob(.16, rgb(0xb98044), z=.12, sz=.5); S.__exit__()
    S.scatter(24, lambda x, y: S.rock(x, y, S.rand.uniform(.2, .8), c, d), 2.5, 9, None)
    for k in range(60):
        a, r = S.rand.uniform(.5, 2.6), S.rand.uniform(0, 7); x, y = 4 + math.cos(k) * r * 1.5, 34 + math.sin(k) * r
        S.on(x, y, S.rand.uniform(0, 3)); S.box(1.2, 1, .9, rgb(0x6d5f57)); S.glowbox(.25, .1, .25, 0, -.52, .3) if k % 3 == 0 else None; S.__exit__()
    S.on(2, 30); S.box(1.6, 1.4, 1.8, DARK); S.box(1.64, 1.44, .15, GOLD, z=1.3); S.__exit__()


@place('muhammad', 'aqsa', 'The farthest mosque', 'In a single night he was taken from the Sacred Mosque to the farthest mosque, whose surroundings Allah has blessed. There he led the prophets in prayer.', "Qur'an 17:1; hadith in Muslim", 'The Luminous Night', 'night', 'fireflies', (-5, -17, 9.5), (0, 4, 1.6), 'night')
def aqsa(S):
    h0 = land(1.4, 15, 9, .06, 113)
    S.ground(lambda x, y: h0(x, y) if math.hypot(x, y - 3) > 13 else 0, lambda x, y, z, up: mix(LIME2, LIME, .5 + n2(x, y, 1.2)) if math.hypot(x, y - 3) < 12.5 else green(x, y, z, up), rings=38)
    for a, b in (((-11, -5), (-11, 12)), ((-11, 12), (11, 12)), ((11, 12), (11, -5)), ((-11, -5), (-3, -5)), ((3, -5), (11, -5))):
        S.wall(*a, *b, 2.6, LIME2, .8)
    S.arch(3.2, 4.4, 1, LIME, 0, -5, 0, .6)
    S.push(0, 3.4, 0); S.blob(2.6, ROCK, sz=.42, rough=.25, sub=2, cut=0, shade=ROCK2); S.__exit__()
    for k in range(7):
        S.column(-7.5 + k * 2.5, 9.4, 0, 3.8, .3, LIME, LIME2)
    S.box(17, .8, .5, LIME2, 0, 9.4, 3.9)
    for r in range(3):
        for k in range(7):
            S.push(-4.5 + k * 1.5, -2.6 + r * 1.25, .03); S.box(.8, 1.1, .03, [CLOTH, TEAL, INDIGO][r]); S.__exit__()
    S.lantern(-3, 3.2, 2.6, 1.2) if False else None
    for x, y in ((-7, 0), (7, 0), (-7, 6), (7, 6)):
        S.push(x, y, 0); S.path([(0, 0, 0), (0, 0, 2.2)], .07, IRON, 5); S.__exit__(); S.lantern(x, y, 2.6, 1.2)
    for x, y in ((-9, 8), (9, 8), (-9, -2.6), (9, -2.6)):
        S.olive(x, y, 1.3)
    for k in range(26):
        a = S.rand.uniform(.1, 3.0); r = S.rand.uniform(18, 30); S.house(math.cos(a) * r, 4 + math.sin(a) * r, S.rand.uniform(-.4, .4), 3, 2.6, S.rand.uniform(2, 4), LIME2, k % 2 == 0)
    S.scatter(24, S.cypress, 15, 32)


@place('muhammad', 'thawr', 'Two in the cave', 'Do not grieve, he told his companion; Allah is with us. The searchers stood so near that they could have looked down and seen them.', "Qur'an 9:40; hadith in Bukhari; the web and the doves are from weaker reports in the books of sirah", 'The Grotto of Thawr', 'dusk', 'dust', (-3, -14, 4.4), (0, 2, 2.4), 'cave')
def thawr(S):
    def h(x, y):
        return land(1.2, 5, 5, .07, 127)(x, y) + 9 * smooth(3.5, 13, y - abs(x) * .22 + n2(x, y, .2) * 3) * (.8 + n2(x, y, .1, 4))
    S.ground(h, soil(rgb(0xc39465), rgb(0x9a6e4c), steep=rgb(0x6b4d42)), rings=38)
    c, d = rgb(0xb98d66), rgb(0x6b4d42)
    for x, y, z, r, sx, sz in ((-1.9, 3, .8, 1.5, .9, 1.2), (2.3, 3, .8, 1.6, .9, 1.2), (.2, 3.4, 2.9, 2.0, 1.5, .55), (.2, 5.2, 1.5, 2.3, 1.3, 1)):
        S.push(x, y, z); S.blob(r, c, sub=2, rough=.28, sx=sx, sz=sz, shade=d); S.__exit__()
    S.push(.2, 3.1, .7); S.blob(1.05, DARK, sub=2, sz=.95, rough=.02); S.__exit__()
    for k in range(26):
        t = k / 25; x, y = -7 + t * 6.2, -3.4 + t * 5 + math.sin(t * 8) * .3; S.on(x, y, .7); S.box(.26, .14, .02, rgb(0x8d6844), z=.01); S.__exit__()
    S.camel(6.4, .6, 2.6, .9, kneel=True); S.camel(8.8, 1.6, 2.4, .9, kneel=True)
    S.scatter(10, S.bush, 5, 15); stones(S, 34, c, d, 4, 22, 1.5)
    # The web and the two doves are told in the books of sirah.
    for r in range(1, 7):
        S.act('show', 4 + r * 1.3, 1, at=(.2, 1.95, 1.15))
        S.path([(.2 + math.cos(TAU * i / 12) * r * .2, 1.95 - .03 * (i % 2), 1.15 + math.sin(TAU * i / 12) * r * .2) for i in range(13)], .009, WHITE, 3)
    S.act('grow', 3, 3, at=(.2, 1.95, 1.15))
    for i in range(12):
        S.path([(.2, 1.95, 1.15), (.2 + math.cos(TAU * i / 12) * 1.45, 2.0, 1.15 + math.sin(TAU * i / 12) * 1.3)], .009, WHITE, 3)
    for k, x in enumerate((-1.25, -.85)):
        S.act('sail', 13 + k * 2, 5, -11, -7, at=(x, .9, .5)); S.bird(x, .9, S.height(x, .9) + .5, .3 + k * 2.4, .6, WHITE, .12)
    S.group = 'land'


@place('muhammad', 'madinah', 'A mosque of palm trunks', 'Its walls were mud brick, its pillars palm trunks, its roof palm branches. When a new pulpit was made, the trunk he used to lean on wept.', "Qur'an 9:108; hadith in Bukhari", 'The Tree That Missed Him', 'day', 'petals', (-2, -15, 6.5), (0, 2.4, 1.8), 'garden')
def madinah(S):
    S.ground(land(1, 12, 9, .06, 131), lambda x, y, z, up: mix(SAND, SAND2, .3 + n2(x, y, .3)) if abs(x) < 8 and -6 < y < 9.6 else green(x, y, z, up))
    for a, b in (((-8, -4), (-8, 9)), ((-8, 9), (8, 9)), ((8, 9), (8, -4)), ((-8, -4), (-2, -4)), ((2, -4), (8, -4))):
        S.wall(*a, *b, 2.1 if a[1] != b[1] or a[1] > 0 else 1.0, MUD, .5, False)
    for r in range(3):
        for k in range(6):
            S.act('rise', 2 + k * .7 + r * 1.5, 2, 3.1)
            S.path([(-6 + k * 2.4, 3.4 + r * 2.2, 0), (-6 + k * 2.4, 3.4 + r * 2.2, 2.9)], .22, WOOD, 7, .18)
        S.act('drop', 10 + r, 1.4, 3); S.path([(-7, 3.4 + r * 2.2, 2.95), (7, 3.4 + r * 2.2, 2.95)], .12, WOOD, 5)
    for k in range(30):
        S.act('drop', 13 + k * .3, 1.2, 3); x = -7.2 + k * .5; S.push(x, 5.7, 3.05 + (k % 2) * .06); S.box(.42, 5.6, .06, mix(LEAF2, SAND2, S.rand.uniform(.2, .8))); S.__exit__()
    S.group = 'land'
    S.path([(-2.6, 1.8, 0), (-2.6, 1.8, 2.0)], .24, WOOD, 8, .22)
    S.push(-.6, 2.4, 0, 0); S.steps(1.0, 3, WOOD, 0, 0, 0, .36, .42); S.path([(-.5, .3, 1.1), (-.5, .3, 2)], .05, WOOD2, 4); S.path([(.5, .3, 1.1), (.5, .3, 2)], .05, WOOD2, 4); S.__exit__()
    for r in range(2):
        for k in range(4):
            S.box(1.4, .9, .03, rgb(0xb99a5b), -4.4 + k * 2.6, -.8 - r * 1.3, .02)
    for k in range(4):
        S.house(10.2, -2 + k * 3, -math.pi / 2, 2.6, 2.2, 1.9)
    S.well(-5.6, -1.6, .8); S.jar(-6.6, .6); S.jar(-6.9, 0, .8)
    S.scatter(34, S.palm, 11, 28, lambda x, y: abs(x) > 12 or y > 11); greenery(S, 4, 30, 20, 26, lambda x, y: abs(x) > 12 or y > 11)


@place('muhammad', 'badr', 'The wells of Badr', 'They were a little over three hundred, and few of them had a mount. He stood all night in prayer beneath a shelter, until his cloak fell from his shoulders.', "Qur'an 3:123, 8:9-11; hadith in Muslim", 'The Dawn of Badr', 'dawn', 'mist', (-3, -16, 5.4), (0, 2, 1.6), 'desert')
def badr(S):
    S.ground(dunes(1.7, 13, 8), sand)
    for x, y in ((0, .4), (3.4, 2.4), (-3.2, 3.2)):
        S.well(x, y, 1, False)
    S.on(-6.2, 1.4, .4)
    for x, y in ((-1.2, -1), (1.2, -1), (-1.2, 1), (1.2, 1)):
        S.path([(x, y, 0), (x, y, 2.2)], .08, WOOD, 5)
    for k in range(9):
        S.push(-1.4 + k * .35, 0, 2.2 + (k % 2) * .05); S.box(.32, 2.8, .05, mix(LEAF2, SAND2, S.rand.random())); S.__exit__()
    S.box(1.3, 1.8, .04, CLOTH, 0, -.1, .02); S.__exit__()
    for x, y, c in ((5, -.8, WHITE), (6.4, .2, LEAF2), (4.4, .6, DARK)):
        S.on(x, y); S.path([(0, 0, 0), (0, 0, 3.6)], .05, WOOD, 4); S.sway = .9
        for f in (1, -1):
            S.face([(0, 0, 3.6), (1.5, 0, 3.4), (1.4, 0, 2.6), (0, 0, 2.6)][::f], c)
        S.sway = 0; S.__exit__()
    for k in range(4):
        S.on(2 + k * .6, -1.6); S.tube(10, .42, .06, .14, IRON, z=.05); S.__exit__()
    for k in range(5):
        S.camel(9 + (k % 3) * 2.4, 4 + (k // 3) * 2.6, S.rand.uniform(2, 4), .9, kneel=k % 2 == 0)
    S.scatter(8, S.palm, 7, 18, lambda x, y: y > 4); stones(S, 14)


@place('muhammad', 'arafat', 'The plain of Arafat', 'Your blood and your property are as sacred as this day of yours, he told them. And there it came down: today I have perfected your religion for you.', "Qur'an 5:3; hadith in Muslim", 'The Farewell Pilgrimage and the Last Dawn', 'dusk', 'dust', (-3, -19, 7), (0, 6, 3), 'desert')
def arafat(S):
    def h(x, y):
        return land(.7, 14, 9, .06, 137, sharp=True)(x, y) + 7.5 * math.exp(-(x * x + (y - 15) ** 2) / 34) * (1 + n2(x, y, .3) * .5)
    S.ground(h, soil(rgb(0xcdab7d), rgb(0xa5835c), steep=rgb(0x7d6653)), rings=38)
    S.scatter(60, lambda x, y: S.rock(x * .5, 15 + y * .5, S.rand.uniform(.4, 1.2), rgb(0xa98c6d), rgb(0x6d594b)), .5, 11, front=False)
    for k in range(44):
        a, r = S.rand.uniform(-.2, math.pi + .2), S.rand.uniform(8, 26); x, y = math.cos(a) * r * 1.2, -1 + math.sin(a) * r * .8
        if abs(x) < 6 and y > 7:
            continue
        S.tent(x, y, S.rand.uniform(-.4, .4), .62, S.rand.choice([LIME, WHITE, LIME2, rgb(0x6d4a38)]), S.rand.choice([CLOTH, TEAL, GOLD, INDIGO]))
    S.camel(0, 5, .5, 1.1); S.on(0, 5, .5, 1.1); S.box(1, .9, .4, CLOTH, 0, 0, 2.5, .7); S.__exit__()
    S.fire(-3, -2, .6); S.fire(4.6, -1.4, .6); S.scatter(5, S.palm, 12, 22)


# ------------------------------------------------------------------- all around
def around(S, p):
    """Fill the sides and the back of a place, so it is whole from every direction."""
    sky, key = p['sky'], p['id']
    if sky in ('cave', 'deep') or key in ('-tree', 'sulayman-palace', 'sulayman-throne', 'musa-sea'):
        return
    dry = lambda x, y: not S.parts.get('water') or S.height(x, y) > .1
    low = lambda x, y: dry(x, y) and S.height(x, y) < 6
    behind = lambda x, y: low(x, y) and y < 2
    flat = lambda x, y: dry(x, y) and max(abs(S.height(x + a, y + b) - S.height(x, y)) for a, b in ((4, 0), (-4, 0), (0, 4), (0, -4))) < .9
    wet = S.height(0, -24) < -2
    if wet:
        return
    hot = p['weather'] in ('dust', 'sand', 'embers', 'spray', '') or p['sound'] in ('desert', 'fire')
    S.scatter(16, lambda x, y: S.rock(x, y, S.rand.uniform(.4, 2)), 20, 52, low, False)
    if hot:
        S.scatter(12, lambda x, y: S.palm(x, y, S.rand.uniform(.8, 1.2)), 21, 44, behind, False)
        S.scatter(5, lambda x, y: S.tent(x, y, S.rand.uniform(0, 6), .9, S.rand.choice([LIME2, rgb(0x6d4a38), WHITE]), S.rand.choice([CLOTH, TEAL, GOLD])), 23, 42, behind, False)
        S.scatter(3, lambda x, y: S.camel(x, y, S.rand.uniform(0, 6), 1, kneel=True), 21, 40, behind, False)
        S.scatter(4, lambda x, y: S.walker('camel', x, y, 1, None, S.rand.uniform(0, 6), 1, S.rand.uniform(2.5, 5), 0, 'stroll'), 15, 34, flat, False)
        S.scatter(60, lambda x, y: S.tuft(x, y, S.rand.uniform(.7, 1.3), rgb(0xa9a25c)), 5, 30, low, False)
        S.scatter(1, lambda x, y: S.well(x, y, 1), 22, 30, behind, False)
    else:
        S.scatter(34, lambda x, y: S.rand.choice([S.tree, S.olive, S.cypress])(x, y, S.rand.uniform(.8, 1.5)), 20, 50, behind, False)
        S.scatter(90, lambda x, y: S.tuft(x, y, S.rand.uniform(.8, 1.6)), 5, 32, low, False)
        S.scatter(70, lambda x, y: S.flower(x, y, S.rand.choice([rgb(0xe05d6f), GOLD, WHITE, rgb(0x8d6fc9)])), 4, 24, low, False)
        S.scatter(5, lambda x, y: S.house(x, y, S.rand.uniform(0, 6), lit=sky in ('night', 'dusk')), 25, 42, behind, False)
        S.scatter(8, lambda x, y: S.walker('sheep', x, y, 1, WHITE if S.rand.random() < .8 else rgb(0x5a463a), S.rand.uniform(0, 6), 1, S.rand.uniform(1.5, 3.5), 0, 'stroll'), 12, 32, flat, False)


# A prophet is only ever a ray of light, standing where the story stood.
RAYS = {
    'adam-garden': (1, 3), 'idris-height': (-.6, 1.6), 'nuh-yard': (4, -3.4), 'nuh-flood': (0, 0, 3), 'hud-iram': (0, -2), 'salih-hijr': (-3, -1),
    'lut-town': (0, -1), 'shuayb-market': (0, 1.6), 'ibrahim-stars': (0, 1), 'ibrahim-fire': (0, 2), 'ibrahim-house': (-3.4, -1.6), 'ismail-zamzam': (-2.6, 1),
    'ishaq-tent': (3.4, -1), 'yaqub-shirt': (-2.4, -.6), 'yusuf-well': (0, 1), 'yusuf-prison': (0, 1.6), 'yusuf-granary': (0, -1.4), 'ayyub-spring': (-1.8, .6),
    'dhul-kifl-lamp': (0, 1), 'musa-nile': (-9, -7), 'musa-madyan': (-2.4, -.4), 'musa-tur': (-2, -1.4), 'musa-court': (-3, -2), 'musa-sea': (-3, -11.4), 'musa-springs': (-3, -1.6),
    'harun-camp': (0, 0), 'dawud-forge': (-2, 0), 'sulayman-ants': (-7, 12), 'sulayman-throne': (-4.6, -2), 'sulayman-wind': (-1, 6), 'sulayman-palace': (0, 11.4), 'ilyas-rain': (-1, 0),
    'alyasa-palms': (-3.4, 0), 'yunus-ship': (0, 2, 1), 'yunus-depths': (0, 3, 4.6), 'yunus-gourd': (-.4, .2), 'zakariyya-mihrab': (0, 2.4), 'yahya-river': (-2.4, -.4), 'isa-palm': (.6, .2),
    'isa-table': (0, 2.6), 'muhammad-makkah': (3.6, -1.4), 'muhammad-hira': (.6, 2.2), 'muhammad-aqsa': (0, 6.6), 'muhammad-thawr': (.2, 2.4), 'muhammad-madinah': (-.6, 3.2), 'muhammad-badr': (-6.2, 1.4), 'muhammad-arafat': (0, 6),
}
