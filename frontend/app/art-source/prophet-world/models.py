"""The larger models of the prophet world: ships, the great fish, elephants, the House, the serpent.

Each one is drawn from real proportions and built out of smooth sections.
"""
import math

from kit import *  # noqa: F403
from kit import GROUND, HIDE, LEAFY, METAL, PLASTER, STONE, WEAVE, WOODX, Vector


def loft(S, rings, c, cap=True, soft=True, jitter=0.0):
    """Skin stretched over a row of closed sections. c is a colour, or c(section, corner)."""
    was, S.soft = S.soft, soft
    pick = c if callable(c) else (lambda i, k: c)
    n = len(rings[0])
    heart = [sum((Vector(p) for p in r), Vector()) / n for r in rings]
    mids = [(a + b) / 2 for a, b in zip(heart, heart[1:])]
    for i in range(len(rings) - 1):
        for k in range(n):
            j = (k + 1) % n
            q = [Vector(rings[i][k]), Vector(rings[i + 1][k]), Vector(rings[i + 1][j]), Vector(rings[i][j])]
            # Outward, whichever way the sections were drawn.
            S.face(q if (q[2] - q[0]).cross(q[3] - q[1]).dot(sum(q, Vector()) / 4 - mids[i]) > 0 else q[::-1], pick(i, k), jitter)
    if cap:
        for ring, out, i in ((rings[0], heart[0] - heart[1], 0), (rings[-1], heart[-1] - heart[-2], len(rings) - 1)):
            a, b, c_ = (Vector(ring[k]) for k in (0, n // 3, 2 * n // 3))
            S.face(ring if (b - a).cross(c_ - a).dot(out) > 0 else ring[::-1], pick(i, 0), jitter)
    S.soft = was


def oval(x, y, z, ry, up, down, n=24):
    """A section across the x axis: wide ry, tall up above and down below."""
    return [(x, y + math.cos(TAU * k / n) * ry, z + math.sin(TAU * k / n) * (up if math.sin(TAU * k / n) > 0 else down)) for k in range(n)]


def along(pts, n):
    """Points eased through the given ones, n to each stretch."""
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for k in range(n):
            t = k / n
            out.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(p0, p1, p2, p3)))
    return out + [tuple(pts[-1])]


# ------------------------------------------------------------------- ships
class Hull:
    """A planked wooden hull. t runs from stern (-1) to bow (1), u from keel (0) to rail (1)."""

    def __init__(self, L, W, H, sheer=1.2, full=2.6, flat=.45):
        self.L, self.W, self.H, self.sheer, self.full, self.flat = L, W, H, sheer, full, flat

    def at(self, t, u, out=0.0):
        body = (1 - abs(t) ** self.full) ** .8 if abs(t) < 1 else 0
        w = self.W * body * (self.flat * min(1, u * 5) ** .7 + (1 - self.flat) * math.sin(min(u, 1) * math.pi / 2) ** .75)
        lift = abs(t) ** 3 * self.sheer
        # The stem and the stern post lean outward.
        return t * (self.L + lift * .55 * u), w + out, lift + self.H * u - self.H * .05 * (1 - u) * (1 - abs(t))

    def strake(self, S, lo, hi, n=40, run=5, shift=0, c=WOOD, c2=None, lap=.06):
        """One line of planks along both sides, lying over the one below it."""
        tones, c2 = [], c2 or mix(c, SAND2, .4)
        ts = [-1 + 2 * i / n for i in range(n + 1)]
        was, S.mat, S.grain = S.mat, WOODX, Vector((1, 0, 0))
        for i in range(n):
            if (i + shift) % run == 0 or not tones:
                tones.append(mix(c, c2, S.rand.random()))
            a, b = ts[i], ts[i + 1]
            # A hair of dark between one plank and the next.
            if (i + shift) % run == run - 1:
                b -= .0022
            for sd in (1, -1):
                f = lambda t, u, o: (lambda p: (p[0], -p[1] * sd, p[2]))(self.at(t, u, o))
                S.face([f(a, lo, lap), f(b, lo, lap), f(b, hi, 0), f(a, hi, 0)][::sd], tones[-1], .02)
                S.face([f(a, lo, 0), f(b, lo, 0), f(b, lo, lap), f(a, lo, lap)][::sd], WOOD2, 0)
                S.face([f(a, lo, -.07), f(b, lo, -.07), f(b, hi, -.09), f(a, hi, -.09)][::-sd], mix(WOOD2, c, .35), .02)
                if (i + shift) % run in (0, run - 1):
                    t = a + .006 if (i + shift) % run == 0 else b - .006
                    for u in (.3, .7):
                        x, y, z = f(t, lo + (hi - lo) * u, lap * (1 - u) + .012)
                        q = .035
                        S.face([(x - q, y, z - q), (x + q, y, z - q), (x + q, y, z + q), (x - q, y, z + q)][::sd], rgb(0x3b3836), 0)
        S.mat = was

    def keel(self, S, c=WOOD2, thick=.2):
        pts = [self.at(-1 + k / 16, 0) for k in range(33)]
        tip, tail = self.at(1, 1.16), self.at(-1, 1.12)
        row = [(tail[0], 0, tail[2]), (self.at(-1, .5)[0], 0, self.at(-1, .5)[2])] + [(p[0], 0, p[2] - .08) for p in pts] + [(self.at(1, .5)[0], 0, self.at(1, .5)[2]), (tip[0], 0, tip[2])]
        S.path(row, thick, c, 8)

    def rib(self, S, t, c=WOOD2, top=1.0, r=.09):
        pts = [self.at(t, u, -.14) for u in (0, .04, .1, .2, .34, .5, .7, .86, top)]
        for sd in (1, -1):
            S.path([(x, -max(y, .02) * sd, z) for x, y, z in pts], r, c, 6)

    def rail(self, S, u=1.0, c=WOOD2, r=.1):
        for sd in (1, -1):
            S.path([(lambda p: (p[0], -p[1] * sd, p[2]))(self.at(-1 + k / 20, u, .03)) for k in range(41)], r, c, 8)

    def deck(self, S, u=.86, c=SAND2, wide=.34):
        """Boards from bow to stern."""
        n = 32
        for j in range(-int(self.W / wide), int(self.W / wide) + 1):
            tone = mix(c, WOOD, S.rand.uniform(0, .5))
            for i in range(n):
                a, b = -1 + 2 * i / n, -1 + 2 * (i + 1) / n
                wa, wb = self.at(a, u, -.08)[1], self.at(b, u, -.08)[1]
                y0, y1 = j * wide + .015, (j + 1) * wide - .015
                if min(wa, wb) < abs(y0) or min(wa, wb) < abs(y1):
                    continue
                xa, _, za = self.at(a, u); xb, _, zb = self.at(b, u)
                S.face([(xa, y0, za), (xb, y0, zb), (xb, y1, zb), (xa, y1, za)], tone, .02)
                S.face([(xa, y0, za - .05), (xb, y0, zb - .05), (xb, y1, zb - .05), (xa, y1, za - .05)][::-1], WOOD2, .02)


def great_ark(S, build=None):
    """The ship of planks and nails (54:13). With build=start it is put together piece by piece."""
    h = Hull(12.5, 3.5, 4.6, 1.5, 3.0, .62)
    n = 11

    def piece(start, dur, way, b=0):
        if build is not None:
            S.act('build', build + start, dur, way, b)

    piece(0, 4, 0)
    h.keel(S, thick=.26)
    piece(2.5, 11, 24)
    for k in range(19):
        h.rib(S, -.93 + k * .1033, r=.12)
    for k in range(n):
        piece(8 + k * 1.55, 5.2, 0 if k % 2 == 0 else 180)
        h.strake(S, k / n, (k + 1) / n, 40, 6, k * 2, mix(WOOD, rgb(0x6b452c), .5 - k / n * .4), None, .07)
    piece(26, 4, 0)
    h.rail(S, 1.0, r=.16); h.rail(S, .55, r=.1)
    h.deck(S, .84)
    z = h.at(0, .84)[2]
    # Two floors of rooms under a long roof.
    piece(28.5, 7, 90)
    for lvl, (w, d, up, zz) in enumerate(((15.4, 4.9, 2.1, z), (12.4, 4.0, 1.8, z + 2.1))):
        for sd in (1, -1):
            for i in range(int(w / .42)):
                x = -w / 2 + .21 + i * .42
                window = i % 5 == 2
                S.box(.4, .1, up if not window else up * .42, mix(SAND2, WOOD, S.rand.uniform(.1, .6)), x, sd * d / 2, zz)
                if window:
                    S.box(.4, .1, up * .2, mix(SAND2, WOOD, .5), x, sd * d / 2, zz + up * .8)
                    S.glowbox(.38, .03, up * .36, x, sd * (d / 2 - .03), zz + up * .43, rgb(0xffb45c)) if build is None else S.box(.38, .03, up * .36, DARK, x, sd * (d / 2 - .03), zz + up * .43)
            for i in range(5):
                S.box(.16, .18, up, WOOD2, -w / 2 + i * w / 4, sd * d / 2, zz)
        for sx in (1, -1):
            for i in range(int(d / .42)):
                S.box(.1, .4, up, mix(SAND2, WOOD, S.rand.uniform(.1, .6)), sx * w / 2, -d / 2 + .21 + i * .42, zz)
        S.box(w + .3, d + .3, .12, WOOD2, 0, 0, zz + up)
    piece(34, 5.5, 0)
    top = z + 3.95
    for sd in (1, -1):
        for j in range(6):
            a, b = j / 6, (j + 1) / 6
            for i in range(15):
                x0, x1 = -6.9 + i * .92, -6.9 + (i + 1) * .92 - .02
                f = lambda x, t, o: (x, sd * (2.55 * (1 - t)), top + 1.55 * t + o)
                S.face([f(x0, a, .09), f(x1, a, .09), f(x1, b, .02), f(x0, b, .02)][::-sd], mix(rgb(0x8d6742), WOOD2, S.rand.random() * .8), .03)
                S.face([f(x0, a, 0), f(x1, a, 0), f(x1, a, .09), f(x0, a, .09)][::-sd], WOOD2, 0)
            S.face([(-6.8, sd * 2.5 * (1 - a), top + 1.5 * a), (6.8, sd * 2.5 * (1 - a), top + 1.5 * a), (6.8, sd * 2.5 * (1 - b), top + 1.5 * b), (-6.8, sd * 2.5 * (1 - b), top + 1.5 * b)][::sd], WOOD2, 0)
    for sx in (1, -1):
        S.face([(sx * 6.2, -2, top), (sx * 6.2, 2, top), (sx * 6.2, 0, top + 1.3)][::sx], SAND2)
    S.path([(-7, 0, top + 1.58), (7, 0, top + 1.58)], .11, WOOD2, 8)
    if build is not None:
        S.group = 'land'
    else:
        for x in (-8.6, 8.6):
            S.lantern(x, 0, h.at(x / 12.5, 1)[2] + 1.1, 1.3)
            S.path([(x, 0, h.at(x / 12.5, .84)[2]), (x, 0, h.at(x / 12.5, 1)[2] + .8)], .06, WOOD2, 6)
    return h


def small_ark(S):
    """The same ship, as it is seen from far away."""
    h = Hull(6.4, 2.0, 2.5, .9, 3.0, .62)
    h.keel(S, thick=.16)
    for k in range(6):
        h.strake(S, k / 6, (k + 1) / 6, 20, 5, k * 2, lap=.05)
    h.rail(S, 1.0, r=.1); h.deck(S, .84, wide=.5)
    S.box(7.6, 2.5, 1.9, mix(SAND2, WOOD, .3), 0, 0, 2.1)
    for sd in (1, -1):
        S.face([(-4.1, -1.5 * sd, 3.9), (4.1, -1.5 * sd, 3.9), (4.1, 0, 4.9), (-4.1, 0, 4.9)][::sd], WOOD2)
        S.face([(sd * 3.8, -1.25, 3.95), (sd * 3.8, 1.25, 3.95), (sd * 3.8, 0, 4.85)][::sd], SAND2)
    for k in range(6):
        S.glowbox(.5, .06, .5, -3 + k * 1.2, -1.27, 2.95)


def laden_ship(S):
    """A sea-going trader with one square sail."""
    h = Hull(7.2, 2.1, 2.6, 2.1, 2.5, .4)
    h.keel(S, thick=.16)
    for k in range(8):
        h.strake(S, k / 8, (k + 1) / 8, 36, 5, k * 2, mix(WOOD, CLOTH, .16) if k > 5 else WOOD, None, .045)
    for k in range(13):
        h.rib(S, -.9 + k * .15, top=1.08, r=.07)
    h.rail(S, 1.0, r=.1); h.rail(S, .78, rgb(0x8c3a2e), .07); h.deck(S, .7, wide=.28)
    z = h.at(0, .7)[2]
    S.path([(0, 0, .3), (.1, 0, 5), (.25, 0, 10.4)], .2, WOOD, 10, .1)
    S.path([(.1, -4.1, 8.9), (.3, 0, 9.3), (.1, 4.1, 8.9)], .11, WOOD, 8)
    for x, y in ((-6.4, 0), (6.6, 0), (-1.6, 1.9), (-1.6, -1.9), (1.8, 1.85), (1.8, -1.85)):
        S.path([(.24, 0, 10), (x, y, h.at(x / 7.2, 1)[2])], .022, LIME2, 4)
    was, S.mat, S.soft = S.mat, WEAVE, True
    nx, ny = 14, 12
    f = lambda a, b: (.35 + 2.1 * math.sin(a * math.pi) ** .7 * math.sin(b * math.pi * .86 + .2) ** .8, (-3.9 + 7.8 * a) * (1 - .1 * b), 8.85 - 5.4 * b + .35 * math.sin(a * math.pi) * (b > .9))
    group = S.group
    for side in (1, -1):
        for i in range(nx):
            for j in range(ny):
                a0, a1, b0, b1 = i / nx, (i + 1) / nx, j / ny, (j + 1) / ny
                S.face([f(a0, b0), f(a1, b0), f(a1, b1), f(a0, b1)][::side], rgb(0xe3d3ae) if (i // 2) % 2 else rgb(0xb4523c), 0)
    S.mat, S.soft = was, False
    S.group = group
    for x, y in ((-2.6, .5), (-3.3, -.4), (-2.4, -.7), (2.4, .4), (3.2, -.3), (2.5, -.8), (-4.2, .1)):
        S.push(x, y, z, S.rand.uniform(0, 3))
        if S.rand.random() < .5:
            S.box(.8, .6, .55, WOOD); S.box(.84, .64, .08, WOOD2, z=.5); S.box(.06, .66, .6, IRON, .2)
        else:
            S.blob(.42, S.rand.choice([SAND2, LIME2, TEAL]), z=.28, rough=.12, sz=.8)
        S.__exit__()
    S.jar(-1.4, .9, 1, z=z); S.jar(-1.1, .5, .9, z=z); S.jar(1.3, -.9, 1, z=z)
    # Two steering oars at the stern.
    for sd in (1, -1):
        S.path([(-6.2, sd * 1.1, 3.6), (-7.2, sd * 1.5, -.7)], .07, WOOD, 6); S.push(-7.1, sd * 1.48, -1, 0); S.box(.7, .07, 1.4, WOOD2); S.__exit__()
    S.lantern(-6.6, 0, 5.1, 1.2); S.path([(-6.6, 0, 3.6), (-6.6, 0, 4.7)], .05, WOOD2, 6)
    return h


# ------------------------------------------------------------------- the great fish
def great_fish(S):
    """A whale some twenty-two metres long, its head toward +x."""
    back, side, belly = rgb(0x38444a), rgb(0x5b6b72), rgb(0xc4cbc6)
    prof = [  # x, middle height, half-width, above, below
        (8.9, -.35, .18, .16, .2), (8.6, -.3, .75, .45, .55), (7.9, -.22, 1.25, .78, .95), (6.9, -.12, 1.68, 1.05, 1.42), (5.6, 0, 2.02, 1.32, 1.9), (4.1, .05, 2.25, 1.6, 2.2),
        (2.4, .08, 2.36, 1.85, 2.25), (.6, .08, 2.32, 1.95, 2.1), (-1.4, .1, 2.12, 1.86, 1.82), (-3.4, .14, 1.78, 1.62, 1.46), (-5.4, .2, 1.36, 1.28, 1.08), (-7.4, .28, 1.02, 1.08, .9),
        (-9.2, .36, .7, .86, .7), (-10.8, .42, .46, .64, .5), (-12, .46, .34, .38, .32), (-12.8, .48, .2, .16, .14)]
    rows, n = along(prof, 4), 48
    rings = []
    for x, z, w, up, dn in rows:
        ring = []
        for k in range(n):
            a = TAU * k / n
            c, s = math.cos(a), math.sin(a)
            # Folds run along the throat, from the chin to the middle of the body.
            g = 1 + (.03 * math.cos(k * math.pi) * smooth(-2, 1.5, x) * smooth(8.6, 7.2, x) * smooth(-.15, -.5, s))
            # Seen from the front the head is a wide arch over a deep jaw.
            ring.append((x, c * w * g, z + s * (up if s > 0 else dn) * g + (.18 * (1 - abs(c)) if s > 0 and x > 3 else 0)))
        rings.append(ring)

    def col(i, k):
        s = math.sin(TAU * (k + .5) / n)
        x = rows[min(i, len(rows) - 1)][0]
        m = n2(x * .6, k * .35, 1, 3)
        c = mix(side, back, smooth(-.1, .7, s + m * .3))
        c = mix(c, belly, smooth(-.22, -.6, s + m * .35) * smooth(-9, -4, x))
        if x > 1.2 and -.24 < s < -.1:          # the line of the mouth
            c = mix(c, rgb(0x141c21), .75)
        if s < -.35 and k % 2 and -1 < x < 8:
            c = mix(c, rgb(0x566a70), .5)
        return c

    was, S.mat = S.mat, HIDE
    loft(S, rings, col)
    for q in (1, -1):
        S.blob(.19, rgb(0x0b0d0f), 4.35, q * 2.19, -.12, 1, 0); S.blob(.3, back, 4.35, q * 2.1, -.06, 1, .05, sx=1.25)
        # A long flipper, thick at the front edge.
        arm = along([(3.1, q * 1.95, -1.0, .95), (2.5, q * 3.1, -1.5, .92), (1.5, q * 4.5, -1.95, .74), (.2, q * 5.7, -2.25, .46), (-.9, q * 6.5, -2.4, .1)], 4)
        blade = []
        for x, y, z, w in arm:
            blade.append([(x + math.cos(TAU * k / 12) * w, y + math.sin(TAU * k / 12) * .1 * q * 0, z + math.sin(TAU * k / 12) * w * .17) for k in range(12)])
        loft(S, blade if q > 0 else [r[::-1] for r in blade], lambda i, k: mix(side, belly, .55 if 6 < k < 12 else .1))
        # Half of the tail.
        tail = along([(-12.1, 0, .48, 1.0), (-12.8, q * 1.3, .52, 1.15), (-13.8, q * 2.8, .6, .85), (-15.2, q * 4.1, .72, .08)], 4)
        fl = [[(x + math.cos(TAU * k / 12) * w, y, z + math.sin(TAU * k / 12) * (.05 + w * .13)) for k in range(12)] for x, y, z, w in tail]
        loft(S, fl if q > 0 else [r[::-1] for r in fl], lambda i, k: back)
    fin = [[(x + dx * s, .1 * y * s, z) for dx, y in ((1, 0), (.3, 1), (-1, 0), (.3, -1))] for x, z, s in ((-4.6, 1.5, 1.0), (-5, 2.0, .7), (-5.6, 2.45, .3), (-5.95, 2.6, .06))]
    loft(S, fin, back)
    for k in range(46):     # barnacles about the chin and the brow
        x = S.rand.uniform(5.4, 8.5); w = 1.9 * smooth(9.4, 5, x); a = S.rand.choice([S.rand.uniform(-2.3, -.8), S.rand.uniform(.5, 2.6)])
        S.blob(S.rand.uniform(.03, .07), rgb(0xb7b6a4), x, math.cos(a) * w * .98, -.1 + math.sin(a) * w * .78, 0, .2)
    S.mat = was


# ------------------------------------------------------------------- elephants
def elephant(S, c=rgb(0x7d736b), dressed=CLOTH, tower=True, rest=False):
    """Facing +x, a little over three metres at the shoulder. The engine walks its legs."""
    dk, pink = mix(c, DARK, .25), mix(c, rgb(0xc59a88), .4)
    was, S.mat = S.mat, HIDE
    body = along([(-1.72, 2.25, .2, .25, .3), (-1.6, 2.3, .62, .62, .62), (-1.2, 2.36, .86, .86, .84), (-.5, 2.36, .97, .92, .93), (.3, 2.38, .96, .92, .92), (.95, 2.45, .84, .86, .84), (1.35, 2.52, .66, .74, .7), (1.7, 2.6, .5, .55, .5)], 3)
    loft(S, [oval(x, 0, z, w, u, d, 26) for x, z, w, u, d in body], lambda i, k: mix(c, dk, .3 * smooth(.2, -1, math.sin(TAU * k / 26))))
    head = along([(1.35, 2.8, .48, .5, .5), (1.65, 2.86, .58, .62, .56), (2.0, 2.84, .56, .6, .58), (2.3, 2.7, .44, .46, .52), (2.52, 2.5, .3, .3, .36)], 3)
    loft(S, [oval(x, 0, z, w, u, d, 22) for x, z, w, u, d in head], c)
    for q in (1, -1):
        S.blob(.26, c, 1.72, q * .2, 3.32, 1, .03, sz=.8)          # the two domes of the brow
        S.blob(.045, rgb(0x140d08), 2.14, q * .52, 2.82, 1, 0); S.blob(.09, dk, 2.13, q * .48, 2.84, 1, 0)
        # Ears like hanging leaves.
        rim = [(1.62, .5, 3.28), (1.42, .86, 3.42), (1.18, 1.16, 3.2), (1.1, 1.22, 2.8), (1.2, 1.06, 2.36), (1.4, .82, 2.08), (1.62, .56, 2.3)]
        mid = (1.58, .6, 2.8)
        S.soft = True
        edge = along(rim, 3)
        for a, b in zip(edge, edge[1:]):
            for r0, r1 in ((0, .5), (.5, 1)):
                p = lambda e, t: (mid[0] + (e[0] - mid[0]) * t + .07 * math.sin(t * 3.1), q * (mid[1] + (e[1] - mid[1]) * t), mid[2] + (e[2] - mid[2]) * t)
                f = [p(a, r0), p(b, r0), p(b, r1), p(a, r1)] if r0 else [mid[:1] + (q * mid[1], mid[2]), p(b, r1), p(a, r1)]
                S.face(f[::q], mix(c, pink, r1 * .7), 0); S.face([(v[0] - .03, v[1], v[2]) for v in f][::-q], c, 0)
        S.soft = False
        S.path(along([(2.3, q * .26, 2.34), (2.62, q * .32, 2.02), (3.0, q * .33, 1.9), (3.3, q * .28, 2.06)], 4), .075, rgb(0xf1e6cc), 8, .02)
        for px, lean in ((.98, .03), (-.98, -.04)):
            S.soft = True
            leg = along([(px, 2.1, .44), (px + lean, 1.6, .37), (px, .9, .29), (px, .3, .27), (px, .06, .32), (px, 0, .31)], 3)
            rings = [[(x + math.cos(TAU * k / 14) * r, q * .5 + math.sin(TAU * k / 14) * r, z) for k in range(14)] for x, z, r in leg]
            loft(S, [r[::-1] for r in rings], lambda i, k: mix(c, dk, .25))
            for k in range(4):
                a = -.75 + k * .5
                S.blob(.06, rgb(0xcdbfa8), px + math.cos(a) * .31, q * .5 + math.sin(a) * .31, .07, 0, 0)
    trunk = along([(2.44, 2.46, .27), (2.68, 2.0, .22), (2.78, 1.45, .17), (2.78, .95, .135), (2.86, .55, .11), (3.06, .34, .085), (3.24, .42, .07)], 5)
    S.path([(x, 0, z) for x, z, r in trunk][:1] + [(x, 0, z) for x, z, r in trunk[1:]], .001, c, 4)
    rings = []
    for i, (x, z, r) in enumerate(trunk):
        a, b = trunk[max(i - 1, 0)], trunk[min(i + 1, len(trunk) - 1)]
        d = math.atan2(b[1] - a[1], b[0] - a[0]); r = r * (1 + .05 * (i % 2))
        rings.append([(x - math.sin(d) * math.sin(TAU * k / 12) * r, math.cos(TAU * k / 12) * r, z + math.cos(d) * math.sin(TAU * k / 12) * r) for k in range(12)])
    loft(S, rings, c)
    S.path([(-1.68, 0, 2.5), (-1.95, 0, 2.0), (-1.96, 0, 1.3)], .045, c, 5, .025); S.blob(.07, DARK, -1.96, 0, 1.22, 0, .3, sz=1.8)
    if dressed:
        S.mat = WEAVE; S.soft = True
        for i in range(10):
            for k in range(14):
                f = lambda a, b: (-1.18 + a * .215, math.cos(math.pi * (-.12 + 1.24 * b / 14)) * (1.03 + .02 * math.sin(a * 2)), 2.38 + math.sin(math.pi * (-.12 + 1.24 * b / 14)) * .98 - (0 if 1 <= b <= 13 else .3))
                edge = k in (0, 13) or i in (0, 9)
                S.face([f(i, k), f(i, k + 1), f(i + 1, k + 1), f(i + 1, k)], GOLD if edge else dressed if (i + k) % 4 else mix(dressed, GOLD, .25), 0)
        S.soft = False
        S.face([(2.02, -.28, 3.36), (2.5, -.14, 2.74), (2.5, .14, 2.74), (2.02, .28, 3.36)], dressed); S.mat = METAL
        S.blob(.09, GOLD, 2.34, 0, 3.02, 1, 0)
    S.mat = was
    if tower:
        S.push(-.1, 0, 3.28)
        S.box(1.5, 1.15, .1, WOOD); S.grain = None
        for x in (-.7, .7):
            for y in (-.53, .53):
                S.path([(x, y, 0), (x, y, 1.0)], .045, WOOD2, 6)
        for z in (.3, .55):
            for y in (-.53, .53):
                S.box(1.45, .05, .18, mix(WOOD, dressed or WOOD, .4), 0, y, z)
            for x in (-.7, .7):
                S.box(.05, 1.1, .18, mix(WOOD, dressed or WOOD, .4), x, 0, z)
        S.path([(-.6, 0, 0), (-.6, 0, 2.6)], .035, WOOD2, 5); S.blob(.07, GOLD, -.6, 0, 2.66, 1, 0)
        S.mat = WEAVE
        for f in (1, -1):
            S.face([(-.6, 0, 2.55), (-1.9, .1, 2.35), (-.6, 0, 1.75)][::f], dressed or CLOTH)
        S.mat = was
        # Spears stand in the corners: the army is known by its arms, and nobody is drawn.
        for y in (-.35, -.1, .2, .4):
            S.path([(.55, y, .1), (.75, y * 1.3, 2.2)], .018, WOOD, 4); S.tube(4, .05, 0, .24, IRON, .76, y * 1.3, 2.2)
        S.__exit__()


# ------------------------------------------------------------------- the serpent
def serpent(S):
    """Head and lower jaw, in a body of radius 1, looking toward the viewer. acts.ts gives them life."""
    top, edge, pale, gum = rgb(0x24503a), rgb(0x12301f), rgb(0xcdbb84), rgb(0x8f2a2e)
    was = S.mat
    S.part('serpent-head'); S.push(rot=-math.pi / 2); S.mat = HIDE
    up = along([(-.9, .12, .98, .92, .9), (-.2, .2, 1.18, .88, .55), (.6, .24, 1.34, .84, .42), (1.35, .2, 1.18, .72, .34), (2.1, .14, .86, .52, .28), (2.75, .08, .6, .36, .22), (3.1, .05, .34, .2, .15)], 4)
    loft(S, [oval(x, 0, z, w, u, d, 28) for x, z, w, u, d in up], lambda i, k: gum if 15 < k < 27 and i > 5 else mix(top, edge, smooth(.35, .9, math.sin(TAU * k / 28)) * (.5 + .5 * math.sin(i * 1.1))) if math.sin(TAU * k / 28) > .12 else pale)
    for q in (1, -1):
        S.path(along([(.5, q * 1.05, .92), (1.15, q * 1.06, .98), (1.8, q * .78, .76)], 4), .15, edge, 8, .07)     # the brow
        S.mat = METAL; S.blob(.25, rgb(0xe8a51c), 1.16, q * 1.02, .66, 2, 0); S.mat = HIDE
        S.push(1.2, q * 1.24, .66); S.blob(.15, rgb(0x050403), 0, 0, 0, 1, 0, sx=.32, sy=.4, sz=1.25); S.__exit__()
        S.blob(.05, DARK, 2.95, q * .2, .2, 1, 0)
        S.mat = PLASTER; S.path(along([(2.45, q * .42, -.06), (2.5, q * .44, -.5), (2.28, q * .42, -.98)], 4), .1, rgb(0xf6efdb), 8, .012)
        for k in range(6):
            S.path([(.5 + k * .3, q * (.98 - k * .07), -.1), (.44 + k * .3, q * (.95 - k * .07), -.34)], .05, rgb(0xf6efdb), 6, .01)
        S.mat = HIDE
    S.__exit__()
    S.part('serpent-jaw'); S.push(rot=-math.pi / 2)
    low = along([(-.5, -.3, .8, .2, .42), (.3, -.28, 1.12, .2, .42), (1.1, -.24, 1.0, .16, .36), (1.9, -.2, .72, .13, .28), (2.6, -.16, .44, .1, .2), (2.9, -.15, .2, .06, .1)], 4)
    loft(S, [oval(x, 0, z, w, u, d, 24) for x, z, w, u, d in low], lambda i, k: gum if 1 < k < 11 else pale)
    S.mat = PLASTER
    for q in (1, -1):
        for k in range(6):
            S.path([(.7 + k * .34, q * (.86 - k * .1), -.14), (.66 + k * .34, q * (.84 - k * .1), .1)], .045, rgb(0xf6efdb), 6, .01)
    S.__exit__(); S.mat = was; S.group = 'land'


# ------------------------------------------------------------------- the House
def courses(S, w, d, h, rows, per, c=ROCK, c2=LIME2, gap=None, start=0):
    """Walls of cut stone, row upon row, with joints that do not line up."""
    rh = h / rows
    for k in range(start, rows):
        for (L, along_x, off) in ((w, True, -d / 2), (w, True, d / 2), (d, False, -w / 2), (d, False, w / 2)):
            x = -L / 2
            while x < L / 2 - .02:
                s = min(S.rand.uniform(.7, 1.3) * per, L / 2 - x)
                if L / 2 - x - s < per * .4:
                    s = L / 2 - x
                mid = x + s / 2
                if not (gap and gap(along_x, off, mid, k * rh)):
                    t = mix(c, c2, S.rand.random())
                    b = S.rand.uniform(0, .05)
                    S.box(s - .025, .42 + b, rh - .025, t, mid, off, k * rh, .985) if along_x else S.box(.42 + b, s - .025, rh - .025, t, off, mid, k * rh, .985)
                x += s


def the_house(S, x=0, y=0, s=1, dressed=True, h=4.2, stones=False, rot=.5):
    """The Kaaba. Dressed, it wears its black covering with the gold band; bare, it is only stone."""
    with S.on(x, y, rot, s):
        S.box(4.9, 4.5, .22, LIME)
        for a in (0, 1):      # the sloping foot of the walls
            S.box(4.25, 3.85, .34, LIME, z=.22, taper=.9)
        if not dressed:
            courses(S, 3.6, 3.2, h, 12, .62, ROCK, LIME2, lambda ax, off, m, z: ax and off < 0 and abs(m - .7) < .5 and z < 1.9)
            S.box(3.2, 2.8, h - .6, mix(ROCK2, DARK, .4), z=.1)
            S.box(1.0, .2, 1.95, WOOD, .7, -1.52, .1); S.box(1.3, .5, .24, LIME2, .7, -1.62, 2.05)
            return
        black = rgb(0x191719)
        was, S.mat, S.soft = S.mat, WEAVE, False
        n = 22
        for (L, D, turn) in ((3.7, 3.3, 0), (3.3, 3.7, math.pi / 2), (3.7, 3.3, math.pi), (3.3, 3.7, -math.pi / 2)):
            S.push(0, 0, .3, turn)
            for i in range(n):
                f = lambda k, z: (-L / 2 + L * k / n, -D / 2 - .035 * (1 + math.sin(k * 2.4)) * (1 - z / h) * (0 < k < n), z)
                for z0, z1 in ((0, h * .35), (h * .35, h * .7), (h * .7, h)):
                    S.face([f(i, z0), f(i + 1, z0), f(i + 1, z1), f(i, z1)], black, .05)
            S.mat = METAL
            S.box(L + .03, .05, .34, rgb(0xd7a63c), 0, -D / 2 - .02, h * .7); S.box(L + .04, .06, .035, GOLD, 0, -D / 2 - .025, h * .685); S.box(L + .04, .06, .035, GOLD, 0, -D / 2 - .025, h * .79)
            for i in range(11):       # a woven pattern, and no lettering
                S.box(.14, .03, .2, black, -L / 2 + .2 + i * (L - .4) / 10, -D / 2 - .05, h * .7 + .07)
                S.push(-L / 2 + .2 + i * (L - .4) / 10, -D / 2 - .03, h * .6, 0); S.box(.12, .02, .12, rgb(0xb98d33)); S.__exit__()
            S.mat = WEAVE
            S.__exit__()
        S.mat = STONE; S.box(3.72, 3.32, .1, LIME, z=.3 + h); S.box(3.5, 3.1, .02, LIME2, z=.4 + h)
        S.mat = METAL
        S.box(1.02, .1, 1.75, rgb(0xd9a83d), .62, -1.72, 1.15); S.box(.05, .13, 1.7, rgb(0x9a7424), .62, -1.72, 1.17)
        for q in (-.26, .26):
            for z in (1.3, 1.85, 2.4):
                S.box(.32, .13, .4, rgb(0xe9bf5b), .62 + q, -1.72, z)
        S.box(.3, .8, .12, GOLD, 0, 1.95, h + .3); S.box(.3, .1, .3, GOLD, 0, 2.35, h + .1)       # the spout
        S.push(1.84, -1.64, 1.25); S.blob(.26, rgb(0xc9ccd0), rough=0, sub=2, sx=.6, sy=.6); S.blob(.15, rgb(0x120d0d), .1, -.1, 0, 1, .1); S.__exit__()
        S.mat = STONE     # the low round wall beside it
        for i in range(14):
            a, b = math.pi * i / 14, math.pi * (i + 1) / 14
            m = (a + b) / 2
            S.push(math.cos(m) * 2.0, 2.35 + math.sin(m) * 1.7, 0, math.atan2(math.sin(b) * 1.7 - math.sin(a) * 1.7, math.cos(b) * 2 - math.cos(a) * 2)); S.box(.47, .3, .72, LIME); S.box(.49, .36, .07, WHITE, z=.72); S.__exit__()
        S.mat = was


# ------------------------------------------------------------------- buildings
def town_house(S, x, y, rot=0, w=3, d=2.6, h=2.1, c=MUD, lit=True, roof=True, s=1, upper=None):
    """A house of mud brick: thick walls, a planked door, lattice windows, stairs to the roof."""
    if math.hypot(x, y) > 23:       # too far off for its door to be seen
        return plain_house(S, x, y, rot, w, d, h, c, lit, roof, s)
    R = S.rand.uniform
    upper = h > 2.5 if upper is None else upper
    with S.on(x, y, rot, s, dz=-.15):
        base, pale = mix(c, ROCK2, .35), mix(c, LIME, .32)
        S.box(w + .2, d + .2, 1.8, base, z=-1.78); S.box(w + .16, d + .16, .42, base, taper=.97)
        S.box(w, d, h, c, taper=.95)

        def crown(w, d, z, x=0, y=0):
            for sx, sy, ww, dd in ((0, -d / 2 + .08, w, .18), (0, d / 2 - .08, w, .18), (-w / 2 + .09, 0, .18, d), (w / 2 - .09, 0, .18, d)):
                S.box(ww, dd, .34, pale, x + sx, y + sy, z)
            for sx in (-1, 1):
                for sy in (-1, 1):
                    S.box(.28, .28, .6, pale, x + sx * (w / 2 - .12), y + sy * (d / 2 - .12), z, .55)

        def window(px, py, z, ww=.5, hh=.62):
            S.box(ww + .16, .1, hh + .16, pale, px, py, z - .08)
            (S.glowbox if lit else lambda a, b, e, *p: S.box(a, b, e, DARK, *p))(ww, .05, hh, px, py - .05, z)
            for k in range(3):
                S.box(.035, .05, hh, WOOD2, px - ww / 2 + (k + .5) * ww / 3, py - .085, z)
            S.box(ww, .05, .035, WOOD2, px, py - .085, z + hh / 2)

        crown(w * .96, d * .96, h)
        dx = -w * .2
        S.box(1.02, .12, 1.62, pale, dx, -d * .487, .1)
        for k in range(4):
            S.box(.19, .1, 1.42, mix(WOOD, WOOD2, R(0, 1)), dx - .3 + k * .2, -d * .5 - .01, .12)
        S.box(1.1, .22, .14, WOOD2, dx, -d * .5, 1.56); S.box(.05, .06, .16, IRON, dx + .24, -d * .53, .8)
        window(w * .25, -d * .485, 1.0)
        for k in range(int(w / .5)):
            S.path([(-w / 2 + .3 + k * .5, -d / 2 - .22, h - .28), (-w / 2 + .3 + k * .5, -d / 2 + .2, h - .28)], .055, WOOD2, 5)
        if upper:
            uw, ud = w * .6, d * .66
            S.push(w * .17, d * .12, h); S.box(uw, ud, 1.7, mix(c, LIME, .12), taper=.95); crown(uw * .96, ud * .96, 1.7); window(0, -ud * .485, .6, .44, .6); S.__exit__()
        if R(0, 1) < .6:        # stairs up the side
            for k in range(int(h / .24)):
                S.box(.62, .26, .24 * (k + 1), base, w / 2 + .3, -d / 2 + .3 + k * (d - .5) / (h / .24), .1)
        if R(0, 1) < .45:
            S.mat = WEAVE
            cc = S.rand.choice([CLOTH, TEAL, GOLD, INDIGO])
            for k in range(5):
                a, b = dx - .9 + k * .36, dx - .9 + (k + 1) * .36
                for f in (1, -1):
                    S.face([(a, -d / 2, 2.0), (b, -d / 2, 2.0), (b, -d / 2 - 1.1, 1.72), (a, -d / 2 - 1.1, 1.72)][::-f], cc if k % 2 else WHITE)
            S.mat = None
            for q in (-.85, .85):
                S.path([(dx + q, -d / 2 - 1.05, .1), (dx + q, -d / 2 - 1.05, 1.74)], .035, WOOD, 5)
        if R(0, 1) < .5:
            S.jar(-w * .3, d * .2, .8, z=h); S.jar(-w * .18, d * .28, .6, z=h)


def pillar(S, x, y, z=0, h=9, r=.7, c=LIME, cap=SAND2):
    """A tall fluted column on a stepped foot."""
    S.box(r * 3.4, r * 3.4, .35, cap, x, y, z); S.box(r * 2.9, r * 2.9, .3, c, x, y, z + .35)
    n, foot = 32, z + .65
    was, S.soft, S.mat = S.soft, True, STONE
    row = along([(r * 1.35, 0), (r * 1.38, .14), (r * 1.1, .3), (r, .45), (r * .99, h * .3), (r * .92, h * .62), (r * .84, h - 1.9), (r * .95, h - 1.75), (r * .88, h - 1.6), (r * 1.25, h - 1.2), (r * 1.7, h - .9)], 3)
    rings = []
    for q, zz in row:
        flute = .13 if .5 < zz < h - 1.95 else 0
        rings.append([(x + math.cos(-TAU * k / n) * q * (1 - flute * (k % 2)), y + math.sin(-TAU * k / n) * q * (1 - flute * (k % 2)), foot + zz) for k in range(n)])
    loft(S, [r[::-1] for r in rings], lambda i, k: mix(c, cap, .35) if k % 2 and 3 < i < 18 else c)
    S.soft, S.mat = was, None
    S.box(r * 3.6, r * 3.6, .4, cap, x, y, foot + h - .95); S.box(r * 3.1, r * 3.1, .25, c, x, y, foot + h - .55)


plain_house = Scene.house
Scene.house = town_house
Scene.kaaba = the_house
Scene.elephant = lambda S, x, y, rot=0, s=1, **k: (S.on(x, y, rot, s), elephant(S, **k), S.__exit__())
