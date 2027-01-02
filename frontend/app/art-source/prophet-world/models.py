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
# What moves by itself is told apart by the fourth channel of its colour; engine.ts reads it.
LEG, EAR, RIDER, TRUNK = .25, .5, .75, 1.0
TRUNK_AT, TRUNK_TOP, TRUNK_LONG = 2.66, 2.5, 2.3


def elephant(S, c=rgb(0x7d736b), dressed=CLOTH, tower=True, rest=False):
    """An African war elephant facing +x, a little over three metres at the shoulder. Its trunk hangs straight here; the engine bends it."""
    dk, pink, dust = mix(c, DARK, .32), mix(c, rgb(0xc59a88), .45), mix(c, rgb(0xb08d63), .4)
    was, S.mat, n = S.mat, HIDE, 34
    # High at the shoulder, hollow in the back, high again at the hips, with a deep belly.
    body = along([(-1.9, 2.1, .14, .2, .3), (-1.8, 2.2, .5, .56, .7), (-1.45, 2.28, .84, .9, .92), (-.95, 2.3, .98, .94, .98), (-.3, 2.28, 1.06, .8, 1.06), (.35, 2.32, 1.04, .84, 1.04), (.95, 2.42, .94, .98, .96), (1.35, 2.54, .74, .86, .8), (1.75, 2.62, .56, .62, .56)], 4)

    def flank(i, k):
        s, x = math.sin(TAU * k / n), body[min(i, len(body) - 1)][0]
        return mix(mix(c, dk, .5 * smooth(.1, -.95, s)), dust, .55 * smooth(.3, .95, s) + .25 * max(0, n2(x * 3, k * .7, 1, 2)))
    loft(S, [oval(x, 0, z, w * (1 + .02 * math.sin(x * 9)), u, d, n) for x, z, w, u, d in body], flank)
    head = along([(1.35, 2.86, .5, .56, .5), (1.68, 2.98, .64, .66, .6), (2.02, 2.96, .66, .58, .66), (2.34, 2.78, .54, .46, .62), (2.6, 2.56, .38, .34, .46), (2.78, 2.42, .2, .2, .26)], 4)
    loft(S, [oval(x, 0, z, w, u, d, 28) for x, z, w, u, d in head], lambda i, k: mix(c, dust, .4 * smooth(.2, .9, math.sin(TAU * k / 28))))
    low = along([(1.8, 2.4, .36, .2, .26), (2.2, 2.2, .3, .2, .2), (2.5, 2.1, .16, .16, .12), (2.66, 2.1, .05, .06, .05)], 3)     # the lower jaw
    loft(S, [oval(x, 0, z, w, u, d, 16) for x, z, w, u, d in low], mix(c, pink, .35))
    for q in (1, -1):
        S.mat = HIDE
        S.blob(.2, c, 1.98, q * .5, 3.16, 2, .03, sx=1.2, sz=.6)          # the ridge over the eye
        S.blob(.12, dk, 2.3, q * .5, 2.86, 2, 0, sy=.5)
        S.mat = 16; S.blob(.055, rgb(0x2a1608), 2.34, q * .545, 2.87, 1, 0); S.mat = HIDE
        S.blob(.2, mix(c, pink, .3), 2.5, q * .3, 2.3, 2, .02, sx=1.1)    # where the tusk comes out
        # Ears shaped like the land they come from, folded over along the top.
        S.sway = EAR
        rim = along([(1.72, .58, 3.36), (1.5, .98, 3.62), (1.2, 1.42, 3.5), (1.02, 1.66, 3.1), (1.06, 1.6, 2.66), (1.22, 1.34, 2.3), (1.4, 1.02, 1.98), (1.56, .8, 2.02), (1.66, .6, 2.4)], 4)
        hinge = lambda t: (1.74 - .04 * t, .56, 3.3 - .86 * t)
        S.soft = True
        for i in range(len(rim) - 1):
            for j in range(6):
                def p(e, r):
                    o, h = rim[e], hinge(e / (len(rim) - 1))
                    wave = .07 * math.sin(r * 5 + e * .55) * r
                    return (h[0] + (o[0] - h[0]) * r + wave, q * (h[1] + (o[1] - h[1]) * r), h[2] + (o[2] - h[2]) * r)
                f = [p(i, j / 6), p(i + 1, j / 6), p(i + 1, (j + 1) / 6), p(i, (j + 1) / 6)]
                S.face(f[::q], mix(c, pink, .15 + .5 * j / 6), .02); S.face([(v[0] - .035, v[1], v[2]) for v in f][::-q], mix(c, dk, .2), .02)
        S.soft, S.sway = False, 0
        S.mat = 16
        S.path(along([(2.5, q * .3, 2.28), (2.84, q * .4, 1.92), (3.28, q * .42, 1.74), (3.72, q * .34, 1.86), (3.98, q * .24, 2.12)], 5), .1, rgb(0xeadfc2), 12, .022)
        if dressed:
            S.mat = METAL
            for x, z in ((2.98, 1.85), (3.5, 1.77)):
                S.push(x, q * .41, z, 0, 1, 0, math.pi / 2); S.tube(12, .11, .11, .09, GOLD, 0, 0, -.045); S.__exit__()
        S.mat, S.sway, S.soft = HIDE, LEG, True
        for px, lean, thick in ((1.02, .02, 1.0), (-1.16, -.1, 1.06)):
            leg = along([(px, 2.35, .36), (px, 2.05, .5), (px + lean * .6, 1.6, .41), (px + lean, 1.15, .31), (px + lean * .5, .8, .29), (px, .4, .27), (px, .12, .33), (px, .02, .35), (px, 0, .33)], 4)
            rings = [[(x + math.cos(TAU * k / 20) * r * thick * 1.08, q * .55 + math.sin(TAU * k / 20) * r * thick * .94, z) for k in range(20)] for x, z, r in leg]
            loft(S, [r[::-1] for r in rings], lambda i, k: mix(mix(c, dk, .22), dust, .5 * smooth(30, 20, 32 - i) if i > 20 else 0))
            for k in range(5):
                a = -.9 + k * .45
                S.blob(.07, rgb(0xcbb99c), px + math.cos(a) * .33, q * .55 + math.sin(a) * .31, .07, 1, 0, sz=.9)
        S.sway = 0
    S.sway = TRUNK
    rings, count = [], 54
    for i in range(count + 1):
        t = i / count
        r = (.3 * (1 - t) ** 1.25 + .078 + .03 * max(0, t - .93) * 14) * (1 + .035 * math.sin(i * 2.6))      # ringed with folds all the way down
        rings.append([(TRUNK_AT + math.sin(TAU * k / 18) * r * .95, math.cos(TAU * k / 18) * r, TRUNK_TOP - TRUNK_LONG * t) for k in range(18)])
    loft(S, rings, lambda i, k: mix(mix(c, dk, .35 * (i % 3 == 0)), pink, smooth(44, 54, i) * .8))
    S.sway = 0
    S.path(along([(-1.86, 0, 2.62), (-2.06, 0, 2.3), (-2.12, 0, 1.7), (-2.08, 0, 1.25)], 4), .075, c, 8, .03)
    S.mat = FUR
    for k in range(7):
        S.path([(-2.08, 0, 1.3), (-2.08 + math.cos(k) * .07, math.sin(k) * .07, .92)], .02, DARK, 4, .005)
    if dressed:
        over = lambda x: next((a[1] + a[3] + (b[1] + b[3] - a[1] - a[3]) * (x - a[0]) / (b[0] - a[0]) for a, b in zip(body, body[1:]) if a[0] <= x <= b[0]), 3.1)
        # A great cloth with a gold border, tassels along its hem, and plates of bronze on the brow.
        S.mat, S.soft = WEAVE, True
        for i in range(14):
            for k in range(20):
                f = lambda a, b: (lambda x, t: (x, math.cos(t) * (1.13 + .025 * math.sin(a * 1.7 + b)), (over(x) + .035) if False else 2.3 + math.sin(t) * (over(x) - 2.27) if math.sin(t) > 0 else 2.3 + math.sin(t) * 1.1))(-1.3 + a * .16, math.pi * (-.17 + 1.34 * b / 20))
                edge = k in (0, 19) or i in (0, 13)
                S.face([f(i, k), f(i, k + 1), f(i + 1, k + 1), f(i + 1, k)], GOLD if edge else mix(dressed, rgb(0x1b1014), .35) if (i + k) % 5 == 0 else dressed, .03)
        S.soft, S.mat = False, METAL
        for i in range(15):
            for q in (1, -1):
                S.blob(.05, GOLD, -1.28 + i * .16, q * 1.0, 1.66, 1, 0, sz=1.7)
        over_ = [oval(x, 0, z, w * 1.05, u * 1.05, d, 28) for x, z, w, u, d in head]     # a plate of bronze that fits the brow
        for i in range(8, len(over_) - 3):
            for k in range(3, 11):
                S.face([over_[i][k], over_[i + 1][k], over_[i + 1][k + 1], over_[i][k + 1]][::-1], GOLD if k in (3, 10) or i in (8, len(over_) - 4) else mix(rgb(0xb07a34), GOLD, .5 * ((i + k) % 2)), .02)
        S.blob(.13, rgb(0x9c1f22), 2.36, 0, 3.22, 2, 0, sx=.7)
        for q in (1, -1):
            S.path(along([(2.2, q * .46, 3.38), (1.7, q * .66, 3.2), (1.5, q * .6, 2.6)], 5), .035, GOLD, 6)
    S.mat = was
    if tower:
        S.sway = RIDER
        S.push(-.25, 0, 3.12); wicker = rgb(0x9a7038)
        S.box(1.9, 1.5, .14, WOOD2); S.grain = None
        for z in range(6):
            for q in (1, -1):
                S.box(1.86, .06, .1, mix(wicker, WOOD2, (z % 2) * .5), 0, q * .72, .16 + z * .13); S.box(.06, 1.42, .1, mix(wicker, WOOD2, ((z + 1) % 2) * .5), q * .9, 0, .16 + z * .13)
        for x in (-.9, 0, .9):
            for q in (1, -1):
                S.path([(x, q * .72, 0), (x, q * .72, 1.02)], .05, WOOD2, 8)
        S.mat = METAL
        for q in (1, -1):
            for x in (-.45, .45):
                S.push(x, q * .78, .5, 0 if q < 0 else math.pi, 1, math.pi / 2); S.tube(16, .3, .27, .05, mix(dressed or CLOTH, DARK, .15)); S.tube(10, .09, .03, .09, GOLD, 0, 0, .05); S.__exit__()     # shields hung outside
        S.mat = None
        for x, y, turn, arm in ((.48, -.34, -.1, 'spear'), (.42, .36, .25, 'bow'), (-.44, .02, 2.9, 'spear')):
            S.push(x, y, .46, turn); soldier(S, dressed or CLOTH, arm, legs=False); S.__exit__()
        S.path([(-.9, -.6, .2), (-.9, -.6, 3.5)], .035, WOOD2, 8); S.mat = METAL; S.tube(8, .05, 0, .26, GOLD, -.9, -.6, 3.5); S.mat = WEAVE
        for f in (1, -1):
            for k in range(6):
                p = lambda a, b: (-.9 - a * .3, -.6 + .11 * math.sin(a * 1.3) * a * .4, 3.4 - b * (1.2 - a * .1) - .03 * a)
                S.face([p(k, 0), p(k + 1, 0), p(k + 1, 1), p(k, 1)][::f], dressed or CLOTH, .03)
        S.mat = was
        S.__exit__()
        S.push(1.12, 0, 3.14); soldier(S, rgb(0xb98a4a), 'goad', legs=False, astride=True); S.__exit__()     # the driver sits on its neck
        S.sway = 0


def soldier(S, cloak=CLOTH, arm='spear', legs=True, astride=False):
    """A man of Abraha's army, facing +x: helmet, mail over the face, coat of scales. He has no features."""
    R, was, way = S.rand.uniform, S.mat, S.sway
    mail, hide = rgb(0x5b6064), rgb(0x6e4a30)
    up = .0 if legs else -.62
    S.push(0, 0, up)
    if legs:
        S.sway = LEG
        for q in (1, -1):
            S.mat = WEAVE; S.path([(0, q * .11, .95), (.02, q * .11, .5), (0, q * .11, .1)], .1, mix(rgb(0xb59c74), cloak, .2), 8, .06)
            S.mat = HIDE; S.box(.27, .11, .09, hide, .05, q * .11, 0); S.sway = LEG
        S.sway = way
    if astride:
        S.mat = WEAVE
        for q in (1, -1):
            S.path([(-.05, q * .1, .72), (.22, q * .42, .6), (.2, q * .56, .1)], .1, mix(rgb(0xb59c74), cloak, .2), 8, .06)
    S.mat = WEAVE
    skirt = [oval_z(0, 0, z, rx, ry, 14) for z, rx, ry in ((.56 if legs else .62, .24, .25), (.8, .19, .21), (1.0, .17, .2))]
    loft(S, skirt, lambda i, k: mix(rgb(0xc8b184), cloak, .35 if k % 3 else .6))
    S.mat = METAL     # a coat of small plates, row over row
    for j in range(5):
        z, w = .96 + j * .105, (.19, .2, .21, .215, .19)[j]
        loft(S, [oval_z(0, 0, z, w * .82, w, 14), oval_z(0, 0, z + .12, w * .76, w * .95, 14)], lambda i, k: mix(rgb(0x8a6a3a), mail, .3 + .4 * ((k + j) % 2)), True, False)
    S.mat = WEAVE
    S.path([(0, 0, 1.46), (0, 0, 1.6)], .075, mail, 8)
    S.mat = METAL
    S.blob(.13, mail, .005, 0, 1.67, 2, 0, sz=1.15); S.tube(14, .15, .02, .26, rgb(0xa8895a), 0, 0, 1.7); S.tube(14, .16, .155, .05, GOLD, 0, 0, 1.69); S.tube(8, .018, .004, .1, GOLD, 0, 0, 1.95)
    S.mat = WEAVE
    for k in range(7):       # the cloak
        for j in range(4):
            f = lambda a, b: (-.13 - .05 * b - .03 * math.sin(a * 2.1 + b), (a / 7 - .5) * (.42 + .09 * b), 1.5 - b * (.26 if legs else .17))
            S.face([f(k, j), f(k + 1, j), f(k + 1, j + 1), f(k, j + 1)], cloak, .03); S.face([f(k, j), f(k, j + 1), f(k + 1, j + 1), f(k + 1, j)], mix(cloak, DARK, .3), .03)
    hand = {'spear': (.3, -.3, 1.3), 'bow': (.42, -.16, 1.42), 'goad': (.42, -.18, 1.28), 'shield': (.3, -.3, 1.15)}[arm]
    S.path(along([(0, -.2, 1.42), (.06, -.31, 1.16), hand], 3), .058, rgb(0xb59c74), 8, .04)
    left = (.34, .22, 1.18) if arm != 'bow' else (.5, .1, 1.42)
    S.path(along([(0, .2, 1.42), (.08, .32, 1.16), left], 3), .058, rgb(0xb59c74), 8, .04)
    S.mat = HIDE; S.blob(.05, hide, *hand, 1, 0); S.blob(.05, hide, *left, 1, 0)
    if arm in ('spear', 'shield'):
        S.mat = None; S.path([(hand[0], hand[1], .1 if legs else .65), (hand[0] + .03, hand[1], 2.5)], .018, WOOD, 6); S.mat = METAL
        S.tube(6, .012, .045, .06, IRON, hand[0] + .03, hand[1], 2.48); S.tube(6, .045, 0, .24, IRON, hand[0] + .03, hand[1], 2.54)
    if arm == 'bow':
        S.mat = None; S.path(along([(.46, -.1, .95), (.6, -.1, 1.2), (.56, -.1, 1.42), (.6, -.1, 1.66), (.46, -.1, 1.92)], 4), .016, WOOD2, 6)
    if arm == 'goad':
        S.mat = None; S.path([(.34, -.18, 1.0), (.62, -.18, 1.75)], .014, WOOD, 6)
    if arm in ('shield', 'spear') and legs:
        S.mat = METAL; S.push(.4, .22, 1.16, -math.pi / 2 + .25, 1, math.pi / 2); S.tube(18, .33, .3, .04, mix(cloak, DARK, .1), 0, 0, -.06); S.tube(18, .345, .345, .02, GOLD, 0, 0, -.07); S.tube(10, .1, .03, .09, GOLD, 0, 0, -.02); S.__exit__()
    S.__exit__(); S.mat, S.sway = was, way


def oval_z(x, y, z, rx, ry, n=14):
    """A level section."""
    return [(x + math.cos(TAU * k / n) * rx, y + math.sin(TAU * k / n) * ry, z) for k in range(n)]


# ------------------------------------------------------------------- the serpents
SCALE, WET = 15, 16     # look.ts: small lapped scales, and anything wet: eyes, mouths, teeth
IVORY, GUM, THROAT = rgb(0xf3ead2), rgb(0xd98a86), rgb(0x6d2029)

# Where the head runs from the neck to the snout: along, middle height, half-width, above, below. The neck is 1 wide.
SKULL = {
    'cobra': ((-1.15, 0, 1.0, .96, .96), (-.55, .05, 1.05, .93, .6), (.15, .1, 1.2, .88, .3), (.9, .12, 1.25, .83, .24), (1.6, .12, 1.14, .78, .2), (2.2, .1, .95, .66, .17), (2.8, .06, .72, .5, .14), (3.2, .02, .48, .34, .12), (3.44, -.02, .2, .16, .08)),
    'viper': ((-1.15, 0, 1.0, .96, .96), (-.6, .05, .98, .86, .6), (-.05, .1, 1.45, .86, .36), (.55, .12, 1.8, .88, .28), (1.15, .13, 1.66, .88, .22), (1.75, .12, 1.28, .82, .18), (2.25, .09, .98, .68, .15), (2.64, .05, .7, .48, .12), (2.84, 0, .3, .22, .08)),
}


def snake(S, name, shape, top, side, pale, mark=None, eye=rgb(0xc98a1e), slit=False, fang=.4, horns=False, mask=False):
    """Head and lower jaw of one kind of snake, for a neck of radius 1, looking toward the viewer. snakes.ts gives them life."""
    was, n = S.mat, 36
    prof = along(list(SKULL[shape]), 5)
    wide = lambda x: next((a[2] + (b[2] - a[2]) * (x - a[0]) / (b[0] - a[0]) for a, b in zip(prof, prof[1:]) if a[0] <= x <= b[0]), prof[-1][2])
    high = lambda x: next((a[1] + a[3] + (b[1] + b[3] - a[1] - a[3]) * (x - a[0]) / (b[0] - a[0]) for a, b in zip(prof, prof[1:]) if a[0] <= x <= b[0]), 0)

    def ring(x, z, w, up, dn, flat):
        """Flat on top with a firm edge over the eyes, as a snake's skull is, and round where it meets the neck."""
        out, p = [], .72 * flat + (1 - flat)
        for k in range(n):
            c, s = math.cos(TAU * k / n), math.sin(TAU * k / n)
            out.append((x, math.copysign(abs(c) ** p, c) * w, z + math.copysign(abs(s) ** p, s) * (up if s > 0 else dn)))
        return out

    def skin(i, k):
        s, x = math.sin(TAU * (k + .5) / n), prof[min(i, len(prof) - 1)][0]
        if s < -.1 and x > .05:
            return mix(GUM, THROAT, smooth(.9, -.1, x))
        c = mix(side, top, smooth(.15, .75, s))
        if -.1 <= s < .2:       # the lip, one pale scale after another
            c = mix(pale, side, .25) if i % 3 else mix(side, DARK, .35)
        if mask and .1 < s < .62 and -1 < x < 2.3:      # a dark stripe through the eye
            c = mix(c, mark, .8)
        if mark and s > .62 and abs(x - .2) < .6 and not mask:
            c = mix(c, mark, .45)
        return c

    S.part(f'snake-{name}'); S.push(rot=-math.pi / 2); S.mat = SCALE
    loft(S, [ring(x, z, w, u, d, smooth(-1.1, .4, x)) for x, z, w, u, d in prof], skin)
    ex = 1.72 if shape == 'cobra' else 1.62
    for q in (1, -1):
        w, h = wide(ex), high(ex)
        S.path(along([(ex - .62, q * w * .98, h - .2), (ex, q * w * .99, h - .08), (ex + .55, q * wide(ex + .55) * .92, high(ex + .55) - .1)], 4), .13, top, 8, .06)     # the brow
        S.mat = WET; S.blob(.25, eye, ex, q * (w * .84), h - .36, 2, 0)
        S.push(ex + .03, q * (w * .84 + .2), h - .35); S.blob(.13, rgb(0x040303), 0, 0, 0, 1, 0, sx=.42 if slit else 1, sy=.55, sz=1.3 if slit else 1); S.__exit__()
        tip = prof[-3]
        S.blob(.05, DARK, tip[0] + .06, q * tip[2] * .74, tip[1] + .2, 1, 0)
        fx, fy = prof[-1][0] - .62, q * wide(prof[-1][0] - .62) * .62
        S.path(along([(fx - .1, fy, .02), (fx, fy, -.12), (fx + .02, fy, -.2)], 3), .15, GUM, 8, .1)
        S.path(along([(fx, fy, -.1), (fx + .05, fy, -.14 - fang * .55), (fx - .14 - fang * .12, fy, -.14 - fang)], 5), .085, IVORY, 8, .008)
        for k in range(5):
            x = .5 + k * .3
            S.path([(x, q * wide(x) * .8, -.06), (x - .07, q * wide(x) * .77, -.24)], .035, IVORY, 5, .006)
        S.mat = SCALE
        if horns:
            S.path(along([(ex - .05, q * w * .74, h - .08), (ex - .1, q * w * .8, h + .36), (ex - .3, q * w * .9, h + .8)], 4), .13, mix(top, pale, .5), 8, .015)
    S.__exit__()
    S.part(f'snake-{name}-jaw'); S.push(rot=-math.pi / 2)
    low = along([(x - .1, -.2 + .03 * max(x, 0), w * .9, .1, d) for (x, z, w, u, _), d in zip(SKULL[shape][1:], (.74, .6, .5, .42, .34, .27, .19, .1))], 4)
    loft(S, [oval(x, 0, z, w, u, d, 28) for x, z, w, u, d in low], lambda i, k: mix(GUM, THROAT, smooth(1.3, .1, low[min(i, len(low) - 1)][0])) if 1 < k < 13 else pale if i % 4 else mix(pale, side, .4))
    S.mat = WET
    S.path(along([(.5, 0, -.1), (1.3, 0, -.04), (2.0, 0, -.06)], 4), .2, mix(GUM, THROAT, .3), 8, .1)     # the sheath of the tongue
    for q in (1, -1):
        for k in range(6):
            x = .55 + k * .3
            S.path([(x, q * wide(x) * .76, -.12), (x - .05, q * wide(x) * .74, .08)], .034, IVORY, 5, .006)
    S.__exit__(); S.mat = was; S.group = 'land'


def serpents(S):
    """The kinds that live in Egypt and its deserts, and the great one. Its colours follow the king cobra, which eats other snakes."""
    snake(S, 'cobra', 'cobra', rgb(0x6f4c2a), rgb(0x8a6236), rgb(0xd0ae70), rgb(0x3c2614), rgb(0x5a3410), fang=.36)
    snake(S, 'black', 'cobra', rgb(0x17171b), rgb(0x1d1d22), rgb(0x3b3a3f), None, rgb(0x2a1408), fang=.42)
    snake(S, 'horned', 'viper', rgb(0xc6a06a), rgb(0xd2b182), rgb(0xf0e2c4), rgb(0x6d4628), rgb(0xd7a44a), True, .85, True, True)
    snake(S, 'saw', 'viper', rgb(0x8a5a3c), rgb(0x9c6c4a), rgb(0xe2cfb0), rgb(0xe8dcc0), rgb(0xc47a2a), True, .8)
    snake(S, 'great', 'cobra', rgb(0x2b3019), rgb(0x3d4420), rgb(0xd9bd6a), rgb(0x10130a), rgb(0xe0a11c), True, .78)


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
