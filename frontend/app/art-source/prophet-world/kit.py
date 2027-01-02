"""Kit of parts for the prophet world. Runs inside Blender (3.6 or later).

Round things are smooth and edges stay sharp, colours sit in the corners with
soft contact shade baked in, and every corner says what it is made of (sand,
stone, wood, leaf, metal, cloth, hide, plaster). The engine draws the grain of
each from that, so a whole place is one small mesh and needs no textures.
Only land, light and objects: no person, prophet or angel is ever modelled.
Blender axes: x right, y away from the viewer, z up.
"""
import json
import math
import random
import struct

import bmesh
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

TAU = math.tau
REACH = 100.0  # half-width of a scene; positions are stored as 16-bit fractions of it


def rgb(h):
    return ((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255


def mix(a, b, t):
    t = max(0, min(1, t))
    return tuple(p + (q - p) * t for p, q in zip(a, b))


def smooth(a, b, x):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def n2(x, y, s=1.0, o=0.0):
    return noise.noise(Vector((x * s + o, y * s - o, o * .37)))


SAND, SAND2 = rgb(0xdcb680), rgb(0xb98a55)
RED, RED2 = rgb(0xb9694a), rgb(0x7d4236)
ROCK, ROCK2 = rgb(0x8d8376), rgb(0x5a534d)
GRASS, GRASS2 = rgb(0x7fa653), rgb(0x4d7d42)
EARTH = rgb(0x7a5b3f)
MUD, MUD2 = rgb(0xc99f6e), rgb(0x94694a)
LIME, LIME2 = rgb(0xe9dcc0), rgb(0xc0aa86)
WOOD, WOOD2 = rgb(0x80573a), rgb(0x55382a)
LEAF, LEAF2, OLIVE = rgb(0x4f8a48), rgb(0x356640), rgb(0x7d8f5c)
DARK = rgb(0x1f1b1c)
GOLD = rgb(0xe0b04a)
IRON = rgb(0x6c7378)
CLOTH, TEAL, INDIGO = rgb(0xa23f35), rgb(0x2f7d78), rgb(0x39457c)
WHITE = rgb(0xf4efe4)
FLAME, FLAME2 = rgb(0xffb340), rgb(0xff6a28)
WARM = rgb(0xffd58a)
SEA, SEA2 = rgb(0x2f8f9a), rgb(0x155266)


# What a corner is made of. engine.ts (look.ts) draws the grain of each.
PLAIN, GROUND, STONE, WOODX, WOODY, WOODZ, LEAFY, METAL, WEAVE, HIDE, PLASTER = range(11)
FUR, LIT = 13, 14
CREASE = math.cos(math.radians(52))


def _near(c, *to):
    return any(abs(c[0] - t[0]) + abs(c[1] - t[1]) + abs(c[2] - t[2]) < .075 for t in to)


class Scene:
    def __init__(self, seed=1):
        self.rand = random.Random(seed)
        self.seed = seed
        self.parts = {}
        self.at = {}
        self.size = {}
        self.group = 'land'
        self.m = Matrix()
        self.stack = []
        self.sway = 0.0
        self.mat = None         # set it to say what the next faces are made of
        self.soft = False       # blend the colours of neighbouring faces
        self.grain = None       # the way the wood runs, in the piece's own axes
        self.acts = 0
        self.height = lambda x, y: 0.0

    # ------------------------------------------------------------ placing
    def push(self, x=0, y=0, z=0, rot=0, s=1, tilt=0, lean=0, sz=None):
        self.stack.append(self.m)
        self.m = (self.m @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, 'Z')
                  @ Matrix.Rotation(tilt, 4, 'X') @ Matrix.Rotation(lean, 4, 'Y')
                  @ Matrix.Diagonal((s, s, sz or s, 1)))
        return self

    def on(self, x, y, rot=0, s=1, dz=0, **k):
        """Stand something on the ground at x, y."""
        return self.push(x, y, self.height(x, y) + dz, rot, s, **k)

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.m = self.stack.pop()

    def part(self, name, at=(0, 0, 0)):
        """Start a separately moving piece. Its name tells the engine how it moves."""
        self.group = name
        self.at[name] = at

    def act(self, kind, start=0, dur=1, a=0, b=0, at=(0, 0, 0), skin=''):
        """Start a piece that plays a part in the story, from `start` for `dur` seconds.

        acts.ts reads the name: grow, tall, drop, lower, rise, topple, come, sail,
        slide, show, hide, turn, tilt, dip, stroll. `skin` is water, cloth, camel or sheep.
        """
        self.acts += 1
        p = self.m @ Vector(at)
        self.part(f'@{kind}:{start:g}:{dur:g}:{a:g}:{b:g}#{skin}{self.acts}', (p.x, p.y, p.z))

    def walker(self, kind, x, y, s=1, c=None, start=0, dur=10, a=0, b=0, act='come', load=None):
        """An animal that walks here from (a, b) away, or strolls around this spot. It is built facing +x; acts.ts turns it."""
        self.act(act, start, dur, a, b, at=(x, y, self.height(x, y)), skin=kind)
        self.size[self.group] = s       # built at its own size, so that the engine knows where its knees are
        args = {} if c is None else {'c': c}
        if kind == 'elephant':
            args.update(dressed=None, tower=False)
        {'camel': self.camel, 'sheep': self.sheep, 'elephant': self.elephant}[kind](x, y, 0, 1, **args)
        if load is not None:
            with self.on(x, y, 0):
                self.mat = WEAVE
                for q in (1, -1):
                    self.blob(.42, load, -.05, q * .72, 1.85, 2, .1, sx=1.2, sy=.7)
                self.box(1.1, 1.3, .1, mix(load, GOLD, .3), -.05, 0, 2.42, .9); self.blob(.34, mix(load, WHITE, .3), -.05, 0, 2.62, 1, .1, sx=1.3, sz=.7)
                self.mat = None
        self.group = 'land'

    def disc(self, x, y, z, r, c, n=14):
        """A flat round sheet in whatever piece is being built."""
        for i in range(n):
            a, b = TAU * i / n, TAU * (i + 1) / n
            self.face([(x, y, z), (x + math.cos(a) * r, y + math.sin(a) * r, z), (x + math.cos(b) * r, y + math.sin(b) * r, z)], c)

    # ------------------------------------------------------------- faces
    def stuff(self, c):
        """Guess what something is made of from its colour, unless told."""
        if self.mat is not None and self.mat != WOODX:
            return self.mat
        if self.group.startswith('cloth') or _near(c, CLOTH, TEAL, INDIGO):
            return WEAVE
        if self.sway:
            return LEAFY
        if self.mat == WOODX or _near(c, WOOD, WOOD2) or (.13 < c[0] - c[2] < .4 and c[0] < .62 and c[1] < c[0] * .8 and c[1] > c[0] * .55):
            d = self.m.to_3x3() @ (self.grain or Vector((1, 0, 0)))
            k = max(range(3), key=lambda i: abs(d[i]))
            return (WOODX, WOODZ, WOODY)[k]     # Blender's y is the engine's z
        if _near(c, GOLD, IRON) or (c[0] > .7 and .12 < c[0] - c[1] < .3 and c[0] - c[2] > .42):
            return METAL
        if _near(c, ROCK, ROCK2, LIME, LIME2, RED, RED2):
            return STONE
        if _near(c, MUD, MUD2, WHITE):
            return PLASTER
        return PLAIN

    frugal = False      # set where there is so much that each piece must be simple

    def face(self, pts, color, jitter=.045):
        verts, faces = self.parts.setdefault(self.group, ([], []))
        made = self.stuff(color)
        k = 1 + self.rand.uniform(-jitter, jitter)
        color = tuple(max(0, min(1, c * k)) for c in color)
        base = len(verts)
        verts.extend(self.m @ Vector(p) for p in pts)
        for i in range(1, len(pts) - 1):
            faces.append((base, base + i, base + i + 1, color, self.sway, made, self.soft))

    def box(self, w, d, h, color, x=0, y=0, z=0, taper=1.0, top=None):
        a, b = w / 2, d / 2
        was, self.grain = self.grain, Vector((1, 0, 0) if w >= max(d, h) else (0, 1, 0) if d >= h else (0, 0, 1))
        lo = [(x - a, y - b, z), (x + a, y - b, z), (x + a, y + b, z), (x - a, y + b, z)]
        hi = [(x - a * taper, y - b * taper, z + h), (x + a * taper, y - b * taper, z + h),
              (x + a * taper, y + b * taper, z + h), (x - a * taper, y + b * taper, z + h)]
        for i in range(4):
            j = (i + 1) % 4
            self.face([lo[i], lo[j], hi[j], hi[i]], color)
        self.face(hi, top or color)
        self.face(lo[::-1], color)
        self.grain = was

    def tube(self, n, r0, r1, h, color, x=0, y=0, z=0, cap=True, top=None, turn=0):
        """Cylinder, cone or frustum."""
        if not self.frugal and max(r0, r1) * self.m.to_scale().x > .12 and 5 <= n < 12 and abs(turn) < 1e-6:
            n = 12 if max(r0, r1) * self.m.to_scale().x < 1.5 else 18
        was, self.grain = self.grain, Vector((0, 0, 1))
        ring = [(math.cos(TAU * i / n + turn), math.sin(TAU * i / n + turn)) for i in range(n)]
        for i in range(n):
            (a, b), (c, d) = ring[i], ring[(i + 1) % n]
            lo = [(x + a * r0, y + b * r0, z), (x + c * r0, y + d * r0, z)]
            if r1 < 1e-4:
                self.face(lo + [(x, y, z + h)], color)
            elif r0 < 1e-4:
                self.face([(x, y, z), (x + c * r1, y + d * r1, z + h), (x + a * r1, y + b * r1, z + h)], color)
            else:
                self.face(lo + [(x + c * r1, y + d * r1, z + h), (x + a * r1, y + b * r1, z + h)], color)
        if cap and r1 > 1e-4:
            self.face([(x + a * r1, y + b * r1, z + h) for a, b in ring], top or color)
        self.grain = was

    def path(self, pts, r, color, n=5, r1=None):
        """A round bar along points: rope, branch, trunk, staff."""
        pts = [Vector(p) for p in pts]
        if not self.frugal and n > 3 and r * self.m.to_scale().x > .07:
            n = max(n, 8)
        was, self.grain = self.grain, (pts[-1] - pts[0])
        rings = []
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            u = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))).normalized()
            v = d.cross(u)
            q = r + ((r1 if r1 is not None else r) - r) * i / (len(pts) - 1)
            rings.append([p + (u * math.cos(TAU * k / n) + v * math.sin(TAU * k / n)) * q for k in range(n)])
        for a, b in zip(rings, rings[1:]):
            for k in range(n):
                self.face([a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]], color)
        self.face(rings[-1], color)
        self.face(rings[0][::-1], color)
        self.grain = was

    def blob(self, r, color, x=0, y=0, z=0, sub=1, rough=.2, sx=1, sy=1, sz=1, shade=None, cut=None):
        """A lump: boulder, crown of leaves, cloud, body."""
        size = r * self.m.to_scale().x * max(sx, sy, sz)
        sub = sub + 1 if size > .3 and sub < 3 and not self.frugal else sub
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=max(1, sub), radius=1)
        was, self.soft = self.soft, True
        o = self.rand.uniform(0, 99)
        pos = {}
        for v in bm.verts:
            k = r * (1 + rough * noise.noise(v.co * 1.7 + Vector((o, o, o))) * 2)
            p = v.co * k
            p = Vector((x + p.x * sx, y + p.y * sy, z + p.z * sz))
            if cut is not None:
                p.z = max(p.z, cut)
            pos[v.index] = p
        for f in bm.faces:
            up = f.normal.z
            c = mix(shade, color, .5 + up * .7) if shade else color
            self.face([pos[v.index] for v in f.verts], c)
        self.soft = was
        bm.free()

    # -------------------------------------------------------------- land
    def ground(self, height, color, reach=92, dense=26, seg=132, rings=54):
        """The whole floor of a scene: fine near the middle, coarse at the horizon."""
        plain = height
        # Far hills are worn by weather: gullies and shoulders on anything that stands high.
        height = lambda x, y: (lambda r, z: z if r < 24 or z < 1 else z + (n2(x, y, .14, 5) * 2.6 + n2(x, y, .31, 8) * 1.1) * smooth(24, 40, r) * smooth(1, 6, z))(math.hypot(x, y), plain(x, y))
        self.height = height
        was = self.mat, self.soft
        self.mat, self.soft = GROUND, True
        radii = [0] + [reach * (i / rings) ** 1.75 for i in range(1, rings + 1)]
        pts = []
        for ri, r in enumerate(radii):
            row = []
            for i in range(seg):
                a = TAU * (i + (ri % 2) * .5) / seg
                j = 1 + (n2(i * 7.3, ri * 3.1) * .02 if 0 < ri < rings else 0)
                x, y = math.cos(a) * r * j, math.sin(a) * r * j
                row.append((x, y, height(x, y)))
            pts.append(row)

        def put(a, b, c):
            u, v = Vector(b) - Vector(a), Vector(c) - Vector(a)
            nrm = u.cross(v)
            if nrm.length < 1e-9:
                return
            if nrm.z < 0:
                b, c = c, b
            m = [(a[k] + b[k] + c[k]) / 3 for k in range(3)]
            r = math.hypot(m[0], m[1])
            # Near the middle the triangles are thin; keep their colours close or they read as rays.
            self.face([a, b, c], color(m[0], m[1], m[2], abs(nrm.normalized().z)), .03 * smooth(4, 16, r))

        for ri in range(rings):
            A, B = pts[ri], pts[ri + 1]
            for i in range(seg):
                j = (i + 1) % seg
                if ri % 2:
                    put(A[i], B[i], B[j]) if ri else None
                    put(A[i], B[j], A[j])
                else:
                    put(B[i], B[j], A[j] if ri else A[0])
                    if ri:
                        put(A[i], B[i], A[j])
        self.mat, self.soft = was

    def water(self, level, color=SEA, deep=SEA2, reach=92, keep=None, seg=96, rings=36, foam=True):
        """A sheet of water. keep(x, y) leaves holes; the engine makes it move."""
        was, self.group = self.group, 'water'
        self.at.setdefault('water', (0, 0, 0))
        soft, self.soft = self.soft, True
        radii = [reach * (i / rings) ** 1.6 for i in range(rings + 1)]
        for ri in range(rings):
            for i in range(seg):
                a0, a1 = TAU * i / seg, TAU * (i + 1) / seg
                q = [(math.cos(a0) * radii[ri], math.sin(a0) * radii[ri]), (math.cos(a0) * radii[ri + 1], math.sin(a0) * radii[ri + 1]),
                     (math.cos(a1) * radii[ri + 1], math.sin(a1) * radii[ri + 1]), (math.cos(a1) * radii[ri], math.sin(a1) * radii[ri])]
                for t in ((0, 1, 2), (0, 2, 3)):
                    p = [q[k] for k in t]
                    cx, cy = sum(v[0] for v in p) / 3, sum(v[1] for v in p) / 3
                    if keep and not keep(cx, cy):
                        continue
                    depth = level - self.height(cx, cy)
                    if all(self.height(*v) > level + .15 for v in p):
                        continue
                    c = mix(color, deep, depth / 3)
                    if foam and depth < .35:
                        c = mix(c, WHITE, .45)
                    self.face([(v[0], v[1], level) for v in p], c, 0)
        self.group, self.soft = was, soft

    def pool(self, x, y, z, r, color=SEA, n=14):
        was, self.group = self.group, 'water'
        self.at.setdefault('water', (0, 0, 0))
        for i in range(n):
            a, b = TAU * i / n, TAU * (i + 1) / n
            self.face([(x, y, z), (x + math.cos(a) * r, y + math.sin(a) * r, z), (x + math.cos(b) * r, y + math.sin(b) * r, z)], color)
        self.group = was

    def scatter(self, count, make, r0=4, r1=30, ok=None, front=True):
        """Place things at random, keeping the view in front of the camera open."""
        done = tries = 0
        while done < count and tries < count * 30:
            tries += 1
            a, r = self.rand.uniform(0, TAU), math.sqrt(self.rand.uniform(r0 * r0, r1 * r1))
            x, y = math.cos(a) * r, math.sin(a) * r
            if front and y < -3 and abs(x) < 9:
                continue
            if ok and not ok(x, y):
                continue
            make(x, y)
            done += 1

    # ------------------------------------------------------------ plants
    def rock(self, x, y, r=1, c=ROCK, c2=ROCK2, squash=.7):
        with self.on(x, y, self.rand.uniform(0, TAU), dz=r * .15):
            self.blob(r, c, rough=.34, sz=squash, sx=self.rand.uniform(.8, 1.3), shade=c2)

    def palm(self, x, y, s=1, h=None):
        h = h or self.rand.uniform(4.2, 6)
        lean = self.rand.uniform(-.9, .9)
        with self.on(x, y, self.rand.uniform(0, TAU), s):
            pts = [(lean * (i / 5) ** 2, 0, h * i / 5) for i in range(6)]
            self.path(pts, .24, WOOD, 6, .15)
            self.sway = 1
            for k in range(9):
                a, up = TAU * k / 9 + self.rand.uniform(-.2, .2), self.rand.uniform(.2, .75)
                spine = [(lean + math.cos(a) * d, math.sin(a) * d, h + up * d * 1.3 - .34 * d * d) for d in (0, .8, 1.6, 2.4)]
                px, py = -math.sin(a), math.cos(a)
                for (p, q, w0, w1) in ((0, 1, .1, .42), (1, 2, .42, .34), (2, 3, .34, .02)):
                    P, Q = spine[p], spine[q]
                    for side in (1, -1):
                        self.face([P, Q, (Q[0] + px * w1 * side, Q[1] + py * w1 * side, Q[2] - w1 * .55),
                                   (P[0] + px * w0 * side, P[1] + py * w0 * side, P[2] - w0 * .55)][::side], mix(LEAF, LEAF2, self.rand.random()))
            self.sway = 0
            for k in range(4):
                self.blob(.16, rgb(0x9a5a2c), lean + math.cos(k * 1.6) * .28, math.sin(k * 1.6) * .28, h - .25, 0, 0)

    def tree(self, x, y, s=1, leaf=LEAF, leaf2=LEAF2, h=2.0, crown=1.5, fruit=None):
        with self.on(x, y, self.rand.uniform(0, TAU), s):
            bend = self.rand.uniform(-.3, .3)
            self.path([(0, 0, -.2), (bend, .1, h * .6), (bend * .4, 0, h + .3)], .26, WOOD, 6, .14)
            self.sway = .5
            for k in range(4):
                a = TAU * k / 4 + self.rand.uniform(-.4, .4)
                d = 0 if k == 0 else crown * .62
                big, at = crown * (.9 if k == 0 else .62), Vector((math.cos(a) * d, math.sin(a) * d, h + crown * (.75 if k == 0 else .35)))
                near = math.hypot(x, y) < 30
                self.blob(big * (.86 if near else 1), mix(leaf, leaf2, .35), *at, 1, .2, sz=.82, shade=leaf2)
                for _ in range(int(95 * (1 if k == 0 else .55)) if near else 0):     # leaves stand out from the crown, each its own way
                    u = Vector((self.rand.gauss(0, 1), self.rand.gauss(0, 1), self.rand.gauss(.25, .9))).normalized()
                    p = at + Vector((u.x, u.y, u.z * .82)) * big * self.rand.uniform(.84, 1.12)
                    n = (u + Vector((self.rand.uniform(-.6, .6), self.rand.uniform(-.6, .6), self.rand.uniform(-.1, .7)))).normalized()
                    s1 = n.cross(Vector((self.rand.uniform(-1, 1), self.rand.uniform(-1, 1), .3))).normalized(); s2 = n.cross(s1)
                    w, l = self.rand.uniform(.08, .13) * 1.3, self.rand.uniform(.17, .28) * 1.3
                    self.face([p - s2 * l, p + s1 * w, p + s2 * l, p - s1 * w], mix(leaf2, leaf, .35 + .65 * max(0, u.z) + self.rand.uniform(-.2, .25)))
            self.sway = 0
            if fruit:
                for k in range(9):
                    a = self.rand.uniform(0, TAU)
                    self.blob(.12, fruit, math.cos(a) * crown * 1.05, math.sin(a) * crown * 1.05, h + self.rand.uniform(.2, 1.1) * crown, 0, 0)

    def olive(self, x, y, s=1):
        self.tree(x, y, s, OLIVE, rgb(0x57683f), 1.5, 1.35)

    def cypress(self, x, y, s=1):
        with self.on(x, y, 0, s):
            self.tube(5, .14, .12, .7, WOOD)
            self.sway = .4
            self.tube(7, .62, .5, 1.6, LEAF2, z=.5)
            self.tube(7, .5, 0, 2.6, LEAF2, z=2.1)
            self.sway = 0

    def bush(self, x, y, s=1, c=GRASS2, c2=LEAF2):
        with self.on(x, y, 0, s):
            self.blob(.5, c, z=.2, rough=.3, sz=.7, shade=c2)

    def tuft(self, x, y, s=1, c=GRASS):
        with self.on(x, y, self.rand.uniform(0, TAU), s):
            self.sway = .6
            for k in range(4):
                a = TAU * k / 4
                self.face([(math.cos(a) * .05, math.sin(a) * .05, 0), (math.cos(a + .9) * .09, math.sin(a + .9) * .09, 0),
                           (math.cos(a) * .3, math.sin(a) * .3, self.rand.uniform(.4, .7))], c)
            self.sway = 0

    def reed(self, x, y, s=1):
        with self.on(x, y, self.rand.uniform(0, TAU), s):
            self.sway = 1
            for k in range(5):
                a, r = TAU * k / 5, self.rand.uniform(.1, .35)
                h = self.rand.uniform(1.5, 2.7)
                px, py = math.cos(a) * r, math.sin(a) * r
                self.path([(px, py, -.2), (px * 1.5, py * 1.5, h)], .03, GRASS2, 3)
                self.tube(6, .03, .26, .32, OLIVE, px * 1.5, py * 1.5, h)
            self.sway = 0

    def flower(self, x, y, c):
        with self.on(x, y):
            self.path([(0, 0, 0), (.03, 0, .3)], .015, GRASS2, 3)
            self.tube(5, .02, .13, .1, c, z=.28)

    # ---------------------------------------------------------- building
    def house(self, x, y, rot=0, w=3, d=2.6, h=2.1, c=MUD, lit=True, roof=True, s=1):
        with self.on(x, y, rot, s, dz=-.15):
            self.box(w, d, h, c, taper=.95)
            t = w * .95
            for sx, sy, ww, dd in ((0, -d * .475, t, .16), (0, d * .475, t, .16), (-t / 2, 0, .16, d * .95), (t / 2, 0, .16, d * .95)):
                self.box(ww, dd, .28, mix(c, LIME, .3), sx, sy, h)
            self.box(.72, .1, 1.3, DARK, -w * .16, -d * .5, .1)
            self.box(.86, .16, .12, WOOD2, -w * .16, -d * .5, 1.4)
            for k in range(int(w / .55)):
                self.box(.1, .34, .1, WOOD2, -w / 2 + .35 + k * .55, -d / 2 + .02, h - .32)
            self.glowbox(.4, .06, .42, w * .26, -d * .49, 1.05) if lit else self.box(.4, .08, .42, DARK, w * .26, -d * .49, 1.05)

    def glowbox(self, w, d, h, x, y, z, c=WARM):
        if self.group.startswith('float-'):       # a lamp on a ship goes where the ship goes
            was, self.mat = self.mat, LIT
            self.box(w, d, h, c, x, y, z); self.mat = was
            return
        was, self.group = self.group, 'glow'
        self.at.setdefault('glow', (0, 0, 0))
        self.box(w, d, h, c, x, y, z)
        self.group = was

    def glowblob(self, r, x, y, z, c=WARM, sub=1, sz=1):
        if self.group.startswith('float-'):
            was, self.mat = self.mat, LIT
            self.blob(r, c, x, y, z, sub, 0, sz=sz); self.mat = was
            return
        was, self.group = self.group, 'glow'
        self.at.setdefault('glow', (0, 0, 0))
        self.blob(r, c, x, y, z, sub, 0, sz=sz)
        self.group = was

    def wall(self, x0, y0, x1, y1, h=2.4, c=LIME2, thick=.6, merlon=True):
        L = math.hypot(x1 - x0, y1 - y0)
        with self.push((x0 + x1) / 2, (y0 + y1) / 2, min(self.height(x0, y0), self.height(x1, y1)) - .3, math.atan2(y1 - y0, x1 - x0)):
            self.box(L, thick, h, c)
            if merlon:
                n = max(2, int(L / 1.1))
                for k in range(n):
                    self.box(.55, thick, .42, c, -L / 2 + (k + .5) * L / n, 0, h)

    def arch(self, w, h, d, c, x=0, y=0, z=0, thick=.35, n=8, point=1.25):
        """An open pointed arch, standing on its two feet."""
        r = w / 2
        leg = h - r * point
        inner = [(-r, 0)] + [(-r * math.cos(math.pi * i / n), leg + r * point * math.sin(math.pi * i / n) ** .8) for i in range(n + 1)] + [(r, 0)]
        k = (r + thick) / r
        outer = [(px * k, 0 if pz == 0 else leg + (pz - leg) * k + (thick * .2)) for px, pz in inner]
        for f, flip in ((-d / 2, -1), (d / 2, 1)):
            for i in range(len(inner) - 1):
                q = [inner[i], outer[i], outer[i + 1], inner[i + 1]]
                self.face([(x + a, y + f, z + b) for a, b in q][::flip], c)
        for line, flip in ((inner, -1), (outer, 1)):
            for i in range(len(line) - 1):
                (a, b), (e, g) = line[i], line[i + 1]
                self.face([(x + a, y - d / 2, z + b), (x + e, y - d / 2, z + g), (x + e, y + d / 2, z + g), (x + a, y + d / 2, z + b)][::flip], c)

    def dome(self, r, c, x=0, y=0, z=0, n=14, m=5, tall=1.0):
        for j in range(m):
            a, b = math.pi / 2 * j / m, math.pi / 2 * (j + 1) / m
            for i in range(n):
                p, q = TAU * i / n, TAU * (i + 1) / n
                f = lambda t, e: (x + r * math.cos(t) * math.cos(e), y + r * math.cos(t) * math.sin(e), z + r * tall * math.sin(t))
                self.face([f(a, p), f(a, q), f(b, q)] + ([f(b, p)] if j < m - 1 else []), c)

    def column(self, x, y, z=0, h=5, r=.42, c=LIME, cap=TEAL):
        self.box(r * 3, r * 3, .3, c, x, y, z)
        self.tube(9, r, r * .84, h - .9, c, x, y, z + .3)
        self.tube(9, r * .84, r * 1.5, .5, cap, x, y, z + h - .6)
        self.box(r * 2.6, r * 2.6, .25, c, x, y, z + h - .12)

    def steps(self, w, n, c, x=0, y=0, z=0, rise=.25, run=.45):
        for k in range(n):
            self.box(w, (n - k) * run, rise, c, x, y + k * run / 2, z + k * rise)

    def tent(self, x, y, rot=0, s=1, c=rgb(0x4b3a35), stripe=CLOTH):
        with self.on(x, y, rot, s):
            top, eave, back = 2.3, 1.45, 1.1
            xs = [-3, -1, 1, 3]
            zs = [1.75, top, top, 1.75]
            for i in range(3):
                for (ya, yb, za, zb) in ((-1.7, 0, eave, 1), (0, 1.7, 1, back)):
                    A = [(xs[i], ya, eave if ya < -1 else zs[i]), (xs[i + 1], ya, eave if ya < -1 else zs[i + 1]),
                         (xs[i + 1], yb, zs[i + 1] if yb < 1 else back), (xs[i], yb, zs[i] if yb < 1 else back)]
                    self.face(A, c)
                    self.face([(p[0], p[1], p[2] - .05) for p in A][::-1], mix(c, DARK, .4))
                self.face([(xs[i], 1.72, back), (xs[i + 1], 1.72, back), (xs[i + 1], 2.1, 0), (xs[i], 2.1, 0)][::-1], stripe if i == 1 else c)
            for px in xs:
                self.path([(px, -1.7, -.1), (px, -1.7, eave + .1)], .05, WOOD, 4)
                self.path([(px, -1.7, eave), (px * 1.15, -3.2, 0)], .018, LIME2, 3)
            self.box(4.6, 2.2, .06, stripe, 0, .1, 0)
            self.box(4.0, 1.7, .08, mix(stripe, GOLD, .4), 0, .1, 0)

    # ----------------------------------------------------------- objects
    def fire(self, x, y, s=1, logs=True):
        with self.on(x, y, 0, s):
            if logs:
                for k in range(5):
                    a = TAU * k / 5
                    self.path([(math.cos(a) * .75, math.sin(a) * .75, .05), (math.cos(a) * -.1, math.sin(a) * -.1, .42)], .09, WOOD2, 5)
                for k in range(8):
                    a = TAU * k / 8
                    self.blob(.2, ROCK, math.cos(a), math.sin(a), .05, 0, .3)
            was, self.group = self.group, 'flame'
            self.at.setdefault('flame', (0, 0, 0))
            for k, (r, h, c) in enumerate(((.42, 1.5, FLAME2), (.3, 1.15, FLAME), (.16, .7, WARM))):
                self.tube(6, r, 0, h, c, z=.12, turn=k)
            for k in range(4):
                a = TAU * k / 4 + .4
                self.tube(5, .2, 0, .85, FLAME2, math.cos(a) * .3, math.sin(a) * .3, .1)
            self.group = was

    def lantern(self, x, y, z, s=1, c=GOLD, chain=0):
        with self.push(x, y, z, 0, s):
            if chain:
                self.path([(0, 0, .5), (0, 0, .5 + chain)], .015, IRON, 3)
            self.tube(6, .2, .26, .08, c, z=-.34)
            self.glowbox(.24, .24, .44, 0, 0, -.25)
            for k in range(6):
                a = TAU * k / 6
                self.path([(math.cos(a) * .23, math.sin(a) * .23, -.26), (math.cos(a) * .23, math.sin(a) * .23, .22)], .02, c, 3)
            self.tube(6, .3, .04, .3, c, z=.2)

    def jar(self, x, y, s=1, c=rgb(0xb5623c), z=None):
        with (self.on(x, y, 0, s) if z is None else self.push(x, y, z, 0, s)):
            for r0, r1, h, zz in ((.18, .36, .28, 0), (.36, .3, .3, .28), (.3, .13, .2, .58), (.13, .18, .12, .78)):
                self.tube(9, r0, r1, h, c, z=zz, cap=False)
            self.tube(9, .15, .15, .01, DARK, z=.86)

    def basket(self, w=1.2, d=.75, h=.42, c=rgb(0xb98d4f), lid=False):
        n = 10
        for lo, hi, z0, z1 in ((.72, .9, 0, h * .5), (.9, 1, h * .5, h)):
            for i in range(n):
                a, b = TAU * i / n, TAU * (i + 1) / n
                p = lambda t, k, z: (math.cos(t) * w / 2 * k, math.sin(t) * d / 2 * k, z)
                self.face([p(a, lo, z0), p(b, lo, z0), p(b, hi, z1), p(a, hi, z1)], c if i % 2 else mix(c, WOOD, .35))
                self.face([p(a, hi * .93, z1), p(b, hi * .93, z1), p(b, lo * .9, z0 + .05), p(a, lo * .9, z0 + .05)], mix(c, DARK, .35))
        self.face([(math.cos(TAU * i / n) * w * .36, math.sin(TAU * i / n) * d * .36, .06) for i in range(n)], mix(c, WHITE, .55))

    def well(self, x, y, s=1, frame=True, c=ROCK, alive=False):
        with self.on(x, y, 0, s):
            for ring in range(3):
                for k in range(12):
                    a = TAU * (k + ring % 2 * .5) / 12
                    with self.push(math.cos(a) * 1.1, math.sin(a) * 1.1, ring * .3 - .05, a):
                        self.box(.34, .54, .29, c, taper=.94)
            self.tube(12, .95, .95, .02, DARK, z=.5)
            self.pool_here(.9, .55)
            if frame:
                for q in (-1.25, 1.25):
                    self.path([(q, 0, -.1), (q * .92, 0, 2.5)], .09, WOOD, 5)
                self.path([(-1.35, 0, 2.4), (1.35, 0, 2.4)], .09, WOOD, 5)
                was = self.group
                if alive:
                    self.act('dip', 3, 14, 1.9, at=(0, 0, 2.4))
                self.path([(.1, 0, 2.4), (.12, 0, 1.25)], .025, LIME2, 3)
                self.tube(8, .15, .22, .32, WOOD, .12, 0, .95, top=DARK)
                self.group = was

    def pool_here(self, r, z, c=SEA2):
        p = self.m @ Vector((0, 0, z))
        m, self.m = self.m, Matrix()
        self.pool(p.x, p.y, p.z, r * m.to_scale().x, c)
        self.m = m

    def scales(self, x, y, s=1, z=None, tip=0.0, alive=False):
        with (self.on(x, y, 0, s) if z is None else self.push(x, y, z, 0, s)):
            self.tube(8, .5, .4, .14, GOLD)
            self.path([(0, 0, .1), (0, 0, 2.4)], .06, GOLD, 6)
            self.blob(.1, GOLD, z=2.45, rough=0)
            a, b = (-1.1, 0, 2.3 - tip), (1.1, 0, 2.3 + tip)
            was = self.group
            if alive:
                self.act('tilt', 9, 2, 0, 0, at=(0, 0, 2.3))
            self.path([a, b], .05, GOLD, 5)
            for p in (a, b):
                for k in range(3):
                    t = TAU * k / 3
                    self.path([p, (p[0] + math.cos(t) * .42, math.sin(t) * .42, p[2] - 1.15)], .012, GOLD, 3)
                self.tube(10, .28, .48, .12, GOLD, p[0], 0, p[2] - 1.25, top=mix(GOLD, WOOD, .5))
            self.group = was

    def sheep(self, x, y, rot=0, s=1, c=WHITE):
        face = rgb(0x4a3a32)
        with self.on(x, y, rot, s):
            was, self.mat = self.mat, FUR
            self.blob(.3, c, 0, 0, .62, 2, .22, sx=1.75, sy=1.05, sz=.98)
            self.blob(.17, c, .5, 0, .78, 1, .2)
            self.blob(.13, face, .68, 0, .8, 1, .03, sx=1.5, sz=.95)
            for q in (1, -1):
                self.path([(.62, q * .1, .86), (.58, q * .24, .82)], .035, face, 5, .015)
            for px in (-.3, .3):
                for py in (-.16, .16):
                    self.path([(px, py, .5), (px, py, .2), (px, py, 0)], .05, face, 6, .04)
            self.mat = was

    def camel(self, x, y, rot=0, s=1, c=rgb(0xc39a68), kneel=False):
        from models import along, loft, oval
        dark = mix(c, WOOD2, .45)
        with self.on(x, y, rot, s, dz=-.95 if kneel else 0):
            was, self.mat = self.mat, FUR
            body = along([(-1.22, 1.72, .1, .1, .12), (-1.08, 1.72, .36, .36, .38), (-.6, 1.72, .5, .5, .5), (0, 1.72, .52, .56, .5), (.6, 1.7, .48, .48, .5), (1.05, 1.66, .3, .32, .34), (1.2, 1.64, .12, .14, .16)], 3)
            loft(self, [oval(px, 0, z, w, u, d, 18) for px, z, w, u, d in body], c)
            loft(self, [[(-.05 + math.cos(TAU * k / 14) * q * 1.25, math.sin(TAU * k / 14) * q * .62, z) for k in range(14)] for z, q in ((1.95, .5), (2.2, .44), (2.42, .3), (2.58, .14), (2.62, .04))], dark)
            neck = along([(1.0, 1.72, .27), (1.42, 1.62, .2), (1.74, 1.86, .15), (1.9, 2.3, .125), (1.98, 2.62, .13)], 4)
            self.soft = True
            self.path([(px, 0, z) for px, z, _ in neck], .2, c, 12, .13)
            head = along([(1.84, 2.72, .12, .12, .12), (2.0, 2.76, .18, .17, .16), (2.3, 2.7, .14, .12, .13), (2.52, 2.62, .12, .1, .11), (2.62, 2.6, .05, .05, .06)], 3)
            loft(self, [oval(px, 0, z, w, u, d, 12) for px, z, w, u, d in head], c)
            for q in (1, -1):
                self.path([(1.88, q * .12, 2.84), (1.82, q * .2, 2.98)], .045, dark, 5, .01); self.blob(.03, DARK, 2.14, q * .165, 2.77, 0, 0)
            for px in (-.72, .72):
                for py in (-.27, .27):
                    self.path(along([(px, py, 1.7), (px * 1.03, py, 1.2), (px, py, .82), (px, py, .4), (px, py, .05)], 2), .17, c, 9, .075)
                    self.blob(.12, c, px, py, .8, 1, 0); self.blob(.13, dark, px + .03, py, .05, 1, 0, sz=.5, sx=1.2)
            self.path([(-1.16, 0, 1.85), (-1.3, 0, 1.5), (-1.28, 0, 1.15)], .035, c, 5); self.blob(.06, dark, -1.28, 0, 1.1, 0, 0, sz=1.6)
            self.soft = False
            self.mat = was

    def bird(self, x, y, z, rot=0, s=1, c=WHITE, up=.35):
        with self.push(x, y, z, rot, s):
            self.path([(-.35, 0, 0), (.3, 0, .02)], .07, c, 4, .03)
            for k in (1, -1):
                self.face([(-.14, 0, .02), (.16, 0, .02), (.02, k * .5, up * .7), (-.1, k * .82, up * .55)][::k], c)
                self.face([(-.14, 0, .02), (.16, 0, .02), (.02, k * .5, up * .7), (-.1, k * .82, up * .55)][::-k], c)

    def book(self, x, y, z, rot=0, s=1, c=CLOTH, stand=True):
        with self.push(x, y, z, rot, s):
            if stand:
                for k in (1, -1):
                    self.face([(-.45, .32 * k, 0), (.45, .32 * k, 0), (.45, -.32 * k, .62), (-.45, -.32 * k, .62)], WOOD)
                    self.face([(-.45, .32 * k, 0), (.45, .32 * k, 0), (.45, -.32 * k, .62), (-.45, -.32 * k, .62)][::-1], WOOD)
            for k in (1, -1):
                self.face([(0, 0, .42), (k * .52, 0, .6), (k * .52, .62, .8), (0, .62, .62)][::k], WHITE)
                self.face([(0, 0, .4), (k * .55, 0, .57), (k * .55, .65, .78), (0, .65, .6)][::-k], c)

    def kaaba(self, x=0, y=0, s=1, dressed=True, h=4.2):
        with self.on(x, y, .5, s):
            self.box(4.9, 4.5, .25, LIME)
            if dressed:
                self.box(3.7, 3.3, h, rgb(0x1c1a1b), z=.25)
                self.box(3.76, 3.36, .34, GOLD, z=h * .72)
                self.box(.95, .08, 1.7, GOLD, .7, -1.68, 1.0)
            else:
                for k in range(int(h / .5)):
                    for i in range(6):
                        self.box(.6, 3.3, .47, mix(ROCK, LIME2, self.rand.random()), -1.55 + i * .62, 0, .25 + k * .5)
                self.box(.95, .1, 1.7, DARK, .7, -1.68, .5)

    def cloud(self, x, y, z, s=1, c=WHITE, c2=rgb(0xc9d3dc)):
        with self.push(x, y, z, 0, s):
            for k in range(5):
                self.blob(self.rand.uniform(1.2, 2.2), c, (k - 2) * 1.7, self.rand.uniform(-.8, .8), self.rand.uniform(-.2, .5), 1, .1, sz=.6, shade=c2)

    # ------------------------------------------------------------ export
    def shade(self, reach=2.6, rays=14, strength=.72):
        """Bake soft contact shadow into the corners with rays from Blender's BVH."""
        dirs = []
        for i in range(rays):
            z = 1 - (i + .5) / rays
            r, a = math.sqrt(1 - z * z), i * 2.399963
            dirs.append(Vector((math.cos(a) * r, math.sin(a) * r, z)))
        out = {}
        alone = lambda n: n.startswith(('herd-', 'snake-', 'actor-'))     # models the scene sets down itself; they are built on the same spot
        names = [n for n in self.parts if n not in ('water', 'glow', 'flame') and not any(k in n for k in ('#water', '#glow', '#flame'))]
        verts, polys = [], []
        for n in names:
            if n[0] == '@' or alone(n):
                continue        # it will move, so it leaves no shadow baked in the ground
            base = len(verts)
            verts += self.parts[n][0]
            polys += [(a + base, b + base, c + base) for a, b, c, *_ in self.parts[n][1]]
        world = BVHTree.FromPolygons(verts, polys)
        for n in names:
            vs, fs = self.parts[n]
            tree = BVHTree.FromPolygons(vs, [f[:3] for f in fs]) if alone(n) else world
            cache, res = {}, []
            for a, b, c, *_ in fs:
                nrm = (vs[b] - vs[a]).cross(vs[c] - vs[a])
                nrm = nrm.normalized() if nrm.length else Vector((0, 0, 1))
                mid = (vs[a] + vs[b] + vs[c]) / 3
                corners = []
                for i in (a, b, c):
                    p = vs[i]
                    far = p.x * p.x + p.y * p.y > 1200
                    if far:
                        corners.append(1.0)
                        continue
                    key = (round(p.x * 12), round(p.y * 12), round(p.z * 12), round(nrm.x * 2), round(nrm.y * 2), round(nrm.z * 2))
                    if key not in cache:
                        o = p.lerp(mid, .12) + nrm * .03
                        q = nrm.to_track_quat('Z', 'Y')
                        hit = 0
                        for d in dirs:
                            h = tree.ray_cast(o, q @ d, reach)
                            if h[0] is not None:
                                hit += 1 - h[3] / reach
                        cache[key] = 1 - strength * hit / rays * 1.6
                    corners.append(max(.3, cache[key]))
                res.append(corners)
            out[n] = res
        return out

    def smoothen(self, vs, fs, ao):
        """Normals that are round where the shape is round and sharp at its edges, with colours and shade to match."""
        meet, flat = {}, []
        for f, (a, b, c, *_) in enumerate(fs):
            n = (vs[b] - vs[a]).cross(vs[c] - vs[a])
            big = n.length
            u = n / big if big > 1e-12 else Vector((0, 0, 1))
            flat.append((u.x, u.y, u.z, big))
            for k, i in enumerate((a, b, c)):
                p = vs[i]
                meet.setdefault((round(p.x, 3), round(p.y, 3), round(p.z, 3)), []).append((f, k))
        total = len(fs) * 3
        normals, colors, shades = [None] * total, [None] * total, [1.0] * total
        for corners in meet.values():
            # A point where dozens of thin pieces touch is not worth comparing in full.
            many = corners if len(corners) < 40 else corners[:40]
            for f, k in corners:
                x, y, z, _ = flat[f]
                color, made, soft = fs[f][3], fs[f][5], fs[f][6]
                crease = -.4 if made == GROUND or made == LEAFY and soft else CREASE
                nx = ny = nz = r = g = b = s = 0.0
                n = m = 0
                for h, q in many:
                    X, Y, Z, w = flat[h]
                    d = x * X + y * Y + z * Z
                    if d < crease:
                        continue
                    nx += X * w; ny += Y * w; nz += Z * w
                    if ao:
                        s += ao[h][q]; m += 1
                    if soft and fs[h][6] and fs[h][5] == made:
                        c = fs[h][3]
                        if made == GROUND or abs(c[0] - color[0]) + abs(c[1] - color[1]) + abs(c[2] - color[2]) < .5:
                            r += c[0]; g += c[1]; b += c[2]; n += 1
                L = math.sqrt(nx * nx + ny * ny + nz * nz)
                at = f * 3 + k
                normals[at] = (nx / L, ny / L, nz / L) if L > 1e-12 else (x, y, z)
                colors[at] = (r / n, g / n, b / n) if n else color
                shades[at] = (s / m if m else ao[f][k]) if ao else 1.0
        return normals, colors, shades

    def export(self, path):
        ao = self.shade()
        blob, views, access, meshes, nodes, tris = b'', [], [], [], [], 0

        def add(data, target):
            nonlocal blob
            blob += b'\0' * (-len(blob) % 4)
            views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), 'target': target})
            blob += data
            return len(views) - 1

        for name, (vs, fs) in self.parts.items():
            origin = Vector(self.at.get(name, (0, 0, 0)))
            seen, pos, nor, col, idx = {}, [], [], [], []
            normals, colors, shades = self.smoothen(vs, fs, ao.get(name))
            for f, (a, b, c, _, sway, made, _) in enumerate(fs):
                for k, i in enumerate((a, b, c)):
                    p = vs[i] - origin
                    q = tuple(max(-32767, min(32767, round(v / REACH * 32767))) for v in (p.x, p.z, -p.y))
                    at = f * 3 + k
                    shade, color, nn = shades[at], colors[at], normals[at]
                    w = tuple(round(v * 126) for v in (nn[0], nn[2], -nn[1]))
                    # Shadows lean blue-violet, as they do outdoors.
                    t = (shade, shade ** .93, shade ** .82)
                    cc = tuple(int(round(max(0, min(1, color[j] * t[j])) * 255)) & 0xfc for j in range(3)) + (int(sway * 255),)
                    key = (q, w, cc, made)
                    if key not in seen:
                        seen[key] = len(pos)
                        pos.append((*q, made))
                        nor.append(w)
                        col.append(cc)
                    idx.append(seen[key])
            big = len(pos) > 65535
            lo = [min(p[k] for p in pos) for k in range(3)]
            hi = [max(p[k] for p in pos) for k in range(3)]
            v1 = add(b''.join(struct.pack('<4h', *p) for p in pos), 34962)
            views[v1]['byteStride'] = 8
            v2 = add(b''.join(struct.pack('<4B', *c) for c in col), 34962)
            views[v2]['byteStride'] = 4
            v4 = add(b''.join(struct.pack('<4b', *w, 0) for w in nor), 34962)
            views[v4]['byteStride'] = 4
            v3 = add(struct.pack(f'<{len(idx)}{"I" if big else "H"}', *idx), 34963)
            n = len(access)
            access += [
                {'bufferView': v1, 'componentType': 5122, 'normalized': True, 'count': len(pos), 'type': 'VEC3',
                 'min': [max(-1, v / 32767) for v in lo], 'max': [min(1, v / 32767) for v in hi]},
                {'bufferView': v2, 'componentType': 5121, 'normalized': True, 'count': len(col), 'type': 'VEC4'},
                {'bufferView': v4, 'componentType': 5120, 'normalized': True, 'count': len(nor), 'type': 'VEC3'},
                {'bufferView': v3, 'componentType': 5125 if big else 5123, 'count': len(idx), 'type': 'SCALAR'}]
            meshes.append({'name': name, 'primitives': [{'attributes': {'POSITION': n, 'COLOR_0': n + 1, 'NORMAL': n + 2}, 'indices': n + 3}]})
            nodes.append({'name': name, **({'extras': {'s': self.size[name]}} if name in self.size else {}), 'mesh': len(meshes) - 1, 'scale': [REACH] * 3,
                          'translation': [round(origin.x, 3), round(origin.z, 3), round(-origin.y, 3)]})
            tris += len(idx) // 3
        blob += b'\0' * (-len(blob) % 4)
        doc = {'asset': {'version': '2.0', 'generator': 'NAMETS prophet world kit (Blender)'},
               'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
               'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes,
               'accessors': access, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
        text = json.dumps(doc, separators=(',', ':')).encode()
        text += b' ' * (-len(text) % 4)
        with open(path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546c67, 2, 28 + len(text) + len(blob)))
            f.write(struct.pack('<II', len(text), 0x4e4f534a) + text)
            f.write(struct.pack('<II', len(blob), 0x004e4942) + blob)
        return tris, 28 + len(text) + len(blob)

    def show(self, bpy):
        """Put the scene in Blender's own view, to look at or edit by hand."""
        for o in list(bpy.data.objects):
            if o.name.startswith('pw_'):
                bpy.data.objects.remove(o)
        mat = bpy.data.materials.get('pw') or bpy.data.materials.new('pw')
        mat.use_nodes = True
        nt = mat.node_tree
        shader = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        attr = next((n for n in nt.nodes if n.type == 'VERTEX_COLOR'), None) or nt.nodes.new('ShaderNodeVertexColor')
        attr.layer_name = 'Col'
        nt.links.new(attr.outputs[0], shader.inputs['Base Color'])
        ao = self.shade()
        for name, (vs, fs) in self.parts.items():
            me = bpy.data.meshes.new('pw_' + name)
            me.from_pydata(vs, [], [f[:3] for f in fs])
            layer = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
            for i, f in enumerate(fs):
                for k in range(3):
                    v = ao[name][i][k] if name in ao else 1
                    layer.data[i * 3 + k].color_srgb = (*[c * v for c in f[3]], 1)
            me.materials.append(mat)
            bpy.context.scene.collection.objects.link(bpy.data.objects.new('pw_' + name, me))
