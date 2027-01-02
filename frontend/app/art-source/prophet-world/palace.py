"""The palace of Sulayman, standing in still water.

"It is a palace paved smooth with glass" (27:44); "high halls, and basins like
reservoirs" (34:13). Everything beyond those words is imagined: tiers of arches
one above another, towers with water winding round them, and stairs of water.
"""
import math

from kit import *  # noqa: F403
from kit import METAL, PLASTER, STONE, WEAVE, Vector
from models import along, loft

PEARL, SHADE, LAPIS, JADE = rgb(0xf3e9da), rgb(0xcdb9a2), rgb(0x1f4f92), rgb(0x1d8b86)
CLEAR, FALL = rgb(0x8fd6da), rgb(0xbfe9ec)


def band(S, x, y, r0, z0, r1, z1, c, a0=0.0, a1=TAU, n=72, flip=False):
    """A strip around a centre, from one radius and height to another."""
    for i in range(n):
        a, b = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n
        q = [(x + math.sin(a) * r0, y - math.cos(a) * r0, z0), (x + math.sin(b) * r0, y - math.cos(b) * r0, z0), (x + math.sin(b) * r1, y - math.cos(b) * r1, z1), (x + math.sin(a) * r1, y - math.cos(a) * r1, z1)]
        S.face(q[::-1] if flip else q, c, .02)


def bay(S, w, h, glow=True, rich=True):
    """One arch of an arcade, facing -y: two slim pillars, a pointed arch with an inner fringe, and light behind a lattice."""
    n, half, spring = 7, w * .36, h * .56
    S.mat = STONE
    outer = [(half, 0)] + [(half * math.cos(t) ** .9 if t < math.pi / 2 else 0, spring + math.sin(t) ** .82 * h * .3) for t in (math.pi / 2 * k / n for k in range(n + 1))]
    for q in (1, -1):       # the wall around the opening, and the depth of the arch
        for (x0, z0), (x1, z1) in zip(outer, outer[1:]):
            S.face([(q * x0, 0, z0), (q * w / 2, 0, z0), (q * w / 2, 0, z1), (q * x1, 0, z1)][::q], PEARL, .02)
            S.face([(q * x0, 0, z0), (q * x1, 0, z1), (q * x1, .55, z1), (q * x0, .55, z0)][::q], SHADE, .02)
        S.face([(0, 0, outer[-1][1]), (q * w / 2, 0, outer[-1][1]), (q * w / 2, 0, h), (0, 0, h)][::q], PEARL, .02)
        S.path([(q * w * .43, -.16, 0), (q * w * .43, -.16, spring + .1)], w * .045, PEARL, 8)
        S.mat = METAL
        S.tube(8, w * .065, w * .085, .22, GOLD, q * w * .43, -.16, spring)
        S.mat = STONE
    if rich:
        S.mat = METAL
        line = [(q * x * 1.06, -.03, z * 1.01 + .03) for q, row in ((1, outer[1:]), (-1, outer[1:-1][::-1])) for x, z in row]
        S.path(line, .05, GOLD, 3)
    S.mat = None
    if glow:
        S.glowbox(half * 1.96, .03, h * .84, 0, .56, 0, rgb(0xffb45e))
        for k in range(1, 4):
            S.box(.05, .05, h * .84, rgb(0x6b4a2a), -half + k * half / 2, .5, 0)
        for k in range(1, 5):
            S.box(half * 2, .05, .05, rgb(0x6b4a2a), 0, .5, h * .17 * k)
    else:
        S.box(half * 1.96, .03, h * .84, rgb(0x4b3a3a), 0, .56, 0)


def sheet(S, pts, w, n=6):
    """Falling water, w wide, along (out, height) points; out is toward the viewer."""
    for (o0, z0), (o1, z1) in zip(pts, pts[1:]):
        for k in range(n):
            a, b = (k / n - .5) * w, ((k + 1) / n - .5) * w
            S.face([(a, -o1, z1), (b, -o1, z1), (b, -o0, z0), (a, -o0, z0)], FALL, 0)


def onion(S, r, z, c, c2, ribs=24, tall=1.35, glow=False):
    """A swelling dome, its ribs of gold, with a finial."""
    prof = along([(r * .9, z), (r * 1.06, z + r * .35), (r * 1.0, z + r * .78), (r * .7, z + r * 1.16), (r * .3, z + r * tall), (r * .07, z + r * (tall + .28)), (.02, z + r * (tall + .5))], 3 if r > 3 else 2)
    S.mat, S.soft = PLASTER, True
    n = ribs * 2 if r > 1.5 else ribs
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        for k in range(n):
            a, b = TAU * k / n, TAU * (k + 1) / n
            f = lambda t, q: q * (1 + .03 * abs(math.sin(t * ribs / 2)))
            S.face([(math.cos(a) * f(a, r0), math.sin(a) * f(a, r0), z0), (math.cos(b) * f(b, r0), math.sin(b) * f(b, r0), z0), (math.cos(b) * f(b, r1), math.sin(b) * f(b, r1), z1), (math.cos(a) * f(a, r1), math.sin(a) * f(a, r1), z1)], c if (k // (n // ribs)) % 2 else c2, .02)
    S.mat, S.soft = METAL, False
    for k in range(ribs // 2):
        a = TAU * k / (ribs // 2)
        S.path([(math.cos(a) * q * 1.035, math.sin(a) * q * 1.035, h) for q, h in prof[:-3]], r * .014 + .02, GOLD, 5 if r > 3 else 3)
    top = z + r * (tall + .4)
    S.tube(10, r * .1, r * .02, r * .2, GOLD, z=top - r * .1); S.blob(r * .09, GOLD, 0, 0, top + r * .16, 1, 0); S.tube(6, r * .03, 0, r * .5, GOLD, z=top + r * .2)
    S.mat = None


def spire(S, x, y, r, h, turn=1.0, c=LAPIS, lit=True):
    """A tower fluted like a shell, twisting as it climbs, with a ribbon of water running down it."""
    S.push(x, y, -1); S.mat, S.soft = STONE, True
    rows, n, flutes = 26, 36, 9
    ring = lambda j: [(lambda a, q: (math.cos(a) * q, math.sin(a) * q, h * j / rows))(TAU * k / n + turn * TAU * .55 * j / rows, r * (1.16 - .42 * (j / rows) ** .7 + .22 * smooth(.9, 1, j / rows)) * (1 + .09 * math.cos(TAU * k / n * flutes))) for k in range(n)]
    loft(S, [ring(j) for j in range(rows + 1)], lambda i, k: mix(PEARL, SHADE, .5 + .5 * math.cos(TAU * (k + .5) / n * flutes + 3.14)), True, True)
    S.soft = False; S.mat = METAL
    for z, q in ((.34, 1.0), (.66, .9), (.985, .99)):
        S.tube(28, r * q * 1.05, r * q * 1.12, .32, GOLD, z=h * z)
    S.mat = None
    if lit:
        for j in range(3, int(h / 2.6)):
            a = -math.pi / 2 + math.sin(j * 1.3) * .5
            q = r * (1.18 - .42 * (j * 2.6 / h) ** .7)
            S.push(math.cos(a) * q, math.sin(a) * q, j * 2.6, a + math.pi / 2); S.glowbox(.34, .08, 1.0, 0, 0, 0, rgb(0xffb45e)); S.__exit__()
    onion(S, r * .98, h + .2, c, mix(c, WHITE, .18), 16, 1.6)
    was, S.group = S.group, 'cascade'; S.at['cascade'] = (0, 0, 0)
    steps = 90
    for j in range(steps):
        t0, t1 = j / steps, (j + 1) / steps
        def at(t, up):
            a, q = -math.pi / 2 - 1.2 + turn * TAU * 1.35 * t, r * (1.16 - .42 * t ** .7) * 1.1 + .1
            return math.cos(a) * q, math.sin(a) * q, h * t * .97 + up
        S.face([at(t0, 0), at(t1, 0), at(t1, .8), at(t0, .8)][::1 if turn > 0 else -1], FALL, 0)
    S.group = was; S.__exit__()


def water_stairs(S, x, y, z, w, steps, rise, run, sides=2.4):
    """A stair whose middle is water, with a stair of stone on each hand for those who climb it."""
    S.push(x, y, z); S.mat = STONE
    for k in range(steps):
        top = (k + 1) * rise
        for q in (1, -1):
            S.box(sides, run + .04, top if k < 3 else rise * 3, mix(PEARL, SHADE, .08 * (k % 2)), q * (w / 2 + sides / 2 + .3), (k + .5) * run, 0 if k < 3 else top - rise * 3)
        S.box(w, run + .04, rise * 1.2, mix(LAPIS, JADE, .5), 0, (k + .5) * run, top - rise * 1.25)
    L, H = steps * run, steps * rise
    for q in (1, -1):
        for xx in (w / 2 + .15, w / 2 + sides + .45):
            for k in range(0, steps, 2):
                S.box(.36, run * 2, rise * 2.6, PEARL, q * xx, (k + 1) * run, k * rise)
                S.mat = METAL; S.blob(.16, GOLD, q * xx, (k + 1) * run, k * rise + rise * 2.6 + .12, 1, 0); S.mat = STONE
    was, S.group = S.group, 'cascade'; S.at['cascade'] = (0, 0, 0)
    n = 12
    for k in range(steps):
        z1, z0, y0 = (k + 1) * rise + .05, k * rise + .05, k * run
        bow = lambda i: .05 * math.sin(i * 1.7 + k)
        for i in range(n):
            a, b = (i / n - .5) * w, ((i + 1) / n - .5) * w
            S.face([(a, y0 + run - .05, z1), (a, y0 - .1 + bow(i), z1), (b, y0 - .1 + bow(i + 1), z1), (b, y0 + run - .05, z1)], CLEAR, 0)
            S.face([(a, y0 - .16 + bow(i), z0), (b, y0 - .16 + bow(i + 1), z0), (b, y0 - .1 + bow(i + 1), z1), (a, y0 - .1 + bow(i), z1)], FALL, 0)
    S.group = was; S.mat = None; S.__exit__()
    return y + L, z + H


def palace_on_water(S):
    S.frugal = True
    R = S.rand.uniform
    S.ground(lambda x, y: -3.2 + 2.2 * smooth(60, 90, math.hypot(x, y)) * n2(x, y, .05, 3), lambda x, y, z, up: rgb(0x1a5964), reach=92, rings=20, seg=48)
    S.water(0, rgb(0x2f8f97), rgb(0x0f4c5e), foam=False, seg=96, rings=40)
    cx, cy = 0, 46
    front = (-1.95, 1.95)       # only the side that is ever seen is carved in full

    # ------------------------------------------------ five tiers, each an arcade with a garden and a channel on its roof
    z, tiers = .0, ((30, 7.2, 46), (24.5, 6.6, 38), (19, 6.2, 30), (14, 5.8, 22), (9.8, 5.2, 16))
    S.mat = STONE
    band(S, cx, cy, 33.5, -.6, 33.5, .55, PEARL, *front); band(S, cx, cy, 33.5, .55, 29.5, .55, SHADE, *front)
    lips = []
    for t, (r, h, bays) in enumerate(tiers):
        a0, a1 = front
        for k in range(bays):
            a = a0 + (a1 - a0) * (k + .5) / bays
            if t == 0 and abs(math.sin(a) * r) < 7:       # the stairs of water pass through here
                continue
            S.push(cx + math.sin(a) * r, cy - math.cos(a) * r, z + (.55 if t == 0 else 0), a); bay(S, (a1 - a0) * r / bays * 1.01, h, abs(a) < 1.5, t < 4); S.__exit__()
        z += h + (.55 if t == 0 else 0)
        S.mat = STONE
        gate = math.asin(6.55 / r) if t == 0 else 0
        for b0, b1 in (((a0, -gate), (gate, a1)) if t == 0 else ((a0, a1),)):
            S.mat = STONE; band(S, cx, cy, r, z - .05, r + .7, z + .15, SHADE, b0, b1); band(S, cx, cy, r + .7, z + .15, r + .7, z + .6, PEARL, b0, b1)
            S.mat = METAL; band(S, cx, cy, r + .74, z + .26, r + .74, z + .42, GOLD, b0, b1); S.mat = STONE
            band(S, cx, cy, r + .7, z + .6, r + .3, z + .6, PEARL, b0, b1)
        inner = tiers[t + 1][0] if t < 4 else 7.5
        band(S, cx, cy, r + .3 if t else 27.4, z + .6 if t else z + .1, inner - .2, z + .2, SHADE, a0, a1)
        if t == 0:
            for b0, b1 in ((a0, -gate), (gate, a1)):
                band(S, cx, cy, r + .3, z + .6, 27.4, z + .1, SHADE, b0, b1)
        S.mat = None
        for k in range(bays):     # a rail of little columns, and green behind it
            a = a0 + (a1 - a0) * (k + .5) / bays
            if abs(a) > 1.45 or t == 0 and abs(math.sin(a) * r) < 7.2:
                continue
            px, py = cx + math.sin(a) * (r + .5), cy - math.cos(a) * (r + .5)
            S.mat = STONE; S.tube(6, .12, .09, .8, PEARL, px, py, z + .55); S.blob(.16, GOLD, px, py, z + 1.45, 0, 0); S.mat = None
            if t < 4 and k % 2:
                g = (r + inner) / 2
                S.sway = .4; S.blob(.9, mix(LEAF, LEAF2, R(0, 1)), cx + math.sin(a) * g, cy - math.cos(a) * g, z + .7, 1, .25, sz=1.1, shade=LEAF2); S.sway = 0
                if k % 4 == 1:
                    S.push(cx + math.sin(a) * g, cy - math.cos(a) * g, z + .2); S.sway = .4; S.tube(7, .55, 0, 4.2, mix(LEAF2, LEAF, .3), z=.3); S.sway = 0; S.__exit__()
        lips.append((r + .75, z + .5, h))
    # Water leaves every terrace, and falls to the one below it.
    S.at['cascade'] = (0, 0, 0)
    for t, (r, top, h) in enumerate(lips):
        below = lips[t - 1][1] - .2 if t else .0
        for a in ((-.98, -.62, -.36, .36, .62, .98) if t == 0 else (-.98, -.62, -.33, 0, .33, .62, .98) if t < 3 else (-.75, -.36, 0, .36, .75)):
            wide = (4.8 - t * .5) if a == 0 else 2.1 - t * .2
            S.push(cx + math.sin(a) * (r - .3), cy - math.cos(a) * (r - .3), 0, a); S.group = 'cascade'
            sheet(S, [(-.5, top + .16), (.1, top + .16), (.42, top - .05), (.72, top - .7), (1.0, top - 1.9), (1.22, (top + below) / 2), (1.36, below + .02)], wide, 10 if a == 0 else 6)
            S.group = 'land'; S.mat = METAL; S.box(wide + .2, .5, .16, GOLD, 0, -.1, top - .06); S.mat = None; S.__exit__()

    # ------------------------------------------------ the great dome on its crown of light
    S.push(cx, cy, z)
    S.mat = STONE; S.tube(40, 8.4, 8.0, 1.0, PEARL); S.mat = None
    for k in range(28):
        a = TAU * k / 28
        if math.cos(a) < -.35:
            continue
        S.push(math.sin(a) * 7.4, -math.cos(a) * 7.4, 1.0, a); bay(S, 1.7, 4.4, True, False); S.__exit__()
    S.mat = METAL; S.tube(40, 7.7, 8.3, .7, GOLD, z=5.4); S.mat = None
    onion(S, 8.2, 6.0, JADE, mix(JADE, rgb(0x9be3d8), .45), 32, 1.28); S.__exit__()
    for a, r, zz, q in ((-.55, 13, 26.5, 2.2), (.55, 13, 26.5, 2.2), (-.8, 18, 20.6, 2.5), (.8, 18, 20.6, 2.5), (-1.05, 23.4, 14.2, 2.7), (1.05, 23.4, 14.2, 2.7)):
        S.push(cx + math.sin(a) * r, cy - math.cos(a) * r, zz)
        for k in range(8):
            b = TAU * k / 8; S.mat = STONE; S.tube(8, .2, .17, 3.4, PEARL, math.cos(b) * q * .82, math.sin(b) * q * .82); S.mat = None
        S.mat = METAL; S.tube(24, q * .98, q * 1.06, .4, GOLD, z=3.3); S.mat = None
        S.glowblob(.55, 0, 0, 1.8, rgb(0xffc676)); onion(S, q * .98, 3.6, LAPIS, mix(LAPIS, WHITE, .2), 16, 1.4); S.__exit__()

    # ------------------------------------------------ towers that twist as they climb, and a ring like a rising moon
    for x, y, r, h, turn, c in ((-36, 38, 3.2, 44, 1, LAPIS), (36, 38, 3.2, 44, -1, LAPIS), (-25, 62, 3.4, 60, 1, JADE), (25, 62, 3.4, 60, -1, JADE), (-20.5, 15.5, 1.9, 24, 1, JADE), (20.5, 15.5, 1.9, 24, -1, JADE)):
        spire(S, x, y, r, h, turn, c)
    for x, y, r, h in ((-58, 52, 3, 34), (58, 52, 3, 34), (-48, 74, 3.4, 46), (48, 74, 3.4, 46), (-70, 30, 2.6, 26), (70, 30, 2.6, 26)):       # others stand far out in the haze
        S.push(x, y, -1); S.mat = STONE; S.tube(14, r, r * .7, h, PEARL); S.mat = None; onion(S, r * .85, h, LAPIS, mix(LAPIS, WHITE, .2), 8, 1.5); [S.glowbox(.5, .1, 1.3, 0, -r * .98, 3 + k * 4) for k in range(int(h / 5))]; S.__exit__()
    for q in (1, -1):       # bridges between the towers and the third tier
        line = along([(q * 33.4, 38, 17), (q * 27, 36.5, 20.4), (q * 20.5, 36, 20.6)], 9)
        S.mat = STONE
        for a, b in zip(line, line[1:]):
            S.face([(a[0], a[1] - .9, a[2]), (b[0], b[1] - .9, b[2]), (b[0], b[1] + .9, b[2]), (a[0], a[1] + .9, a[2])][::-q], PEARL)
            S.face([(a[0], a[1] - .9, a[2] - .7), (b[0], b[1] - .9, b[2] - .7), (b[0], b[1] - .9, b[2] + .5), (a[0], a[1] - .9, a[2] + .5)][::-q], PEARL)
        S.mat = None
    S.mat = METAL
    for r, thick in ((33, .62), (30.6, .26)):
        S.path([(math.cos(TAU * k / 72) * r, 70, 31 + math.sin(TAU * k / 72) * r) for k in range(73)], thick, GOLD, 8)
    for k in range(36):
        a = TAU * k / 36
        S.path([(math.cos(a) * 30.6, 70, 31 + math.sin(a) * 30.6), (math.cos(a + .06) * 33, 70, 31 + math.sin(a + .06) * 33)], .12, GOLD, 4)
    S.mat = None
    for k in range(24):
        a = TAU * k / 24; S.glowblob(.42, math.cos(a) * 29.6, 69.8, 31 + math.sin(a) * 29.6, rgb(0xffd08a))

    # ------------------------------------------------ the stairs of water, one flight over another
    y1, z1 = water_stairs(S, 0, 9.4, 0, 6.4, 15, .5, .62)
    S.mat = STONE       # the walls it is cut between, each ending in a little dome over a lamp
    for q in (1, -1):
        S.box(.7, 4.6, 8.0, PEARL, q * 6.75, 17.6, 0); S.box(1.5, 1.5, 9.2, PEARL, q * 7.1, 14.7, 0); S.mat = METAL; S.box(1.7, 1.7, .22, GOLD, q * 7.1, 14.7, 9.2); S.mat = STONE
        for dx, dy in ((-.5, -.5), (.5, -.5), (-.5, .5), (.5, .5)):
            S.tube(8, .12, .1, 1.5, PEARL, q * 7.1 + dx, 14.7 + dy, 9.4)
        S.glowblob(.34, q * 7.1, 14.7, 10.1, rgb(0xffc676)); S.push(q * 7.1, 14.7, 10.9); onion(S, .95, 0, LAPIS, mix(LAPIS, WHITE, .2), 12, 1.35); S.__exit__(); S.mat = STONE
        S.push(q * 7.1, 13.93, .6); bay(S, 1.4, 5.5); S.__exit__(); S.mat = STONE
    S.mat = None

    # ------------------------------------------------ the court: panes of glass in gold over the water, between two rows of arches
    S.mat = METAL
    for i in range(-3, 4):
        S.box(.07, 21, .05, GOLD, i * 2.3, -1.4, .02)
    for j in range(10):
        S.box(13.8, .07, .05, GOLD, 0, -11.9 + j * 2.33, .02)
    S.mat = None
    for q in (1, -1):
        S.mat = STONE; S.box(2.6, 24, .5, PEARL, q * 9.2, -1.4, -.16); S.mat = METAL; S.box(.1, 24, .12, GOLD, q * 7.88, -1.4, .3); S.mat = None
        for k in range(8):
            y = -12 + k * 3.05
            for dx in (-.55, .55):
                S.mat = STONE; S.tube(12, .3, .24, .3, GOLD, q * 9.2 + dx, y, .34); S.path([(q * 9.2 + dx, y, .5), (q * 9.2 + dx, y, 6.1)], .19, PEARL, 12, .16); S.mat = METAL; S.tube(12, .2, .42, .5, GOLD, q * 9.2 + dx, y, 6.0)
            S.mat = STONE; S.box(1.9, .9, .3, PEARL, q * 9.2, y, 6.5); S.mat = None
            if k < 7:
                S.push(q * 9.2, y + 1.525, 6.8, math.pi / 2)
                pts = [(1.1 * math.cos(t) if t < math.pi / 2 - 1e-3 else 0, math.sin(t) ** .8 * 1.5) for t in (math.pi / 2 * m / 7 for m in range(8))]
                S.mat = STONE
                for s in (1, -1):
                    for d in (1, -1):
                        for (a, b), (c, e) in zip(pts, pts[1:]):
                            S.face([(s * a, d * .42, b), (s * 1.53, d * .42, b), (s * 1.53, d * .42, e), (s * c, d * .42, e)][::-s * d], PEARL, .02)
                            if d > 0:
                                S.face([(s * a, -.42, b), (s * a, .42, b), (s * c, .42, e), (s * c, -.42, e)][::s], SHADE, .02)
                        S.face([(0, d * .42, 1.5), (s * 1.53, d * .42, 1.5), (s * 1.53, d * .42, 2.3), (0, d * .42, 2.3)][::-s * d], PEARL, .02)
                S.mat = METAL; S.box(3.05, .95, .14, GOLD, 0, 0, 2.3); S.mat = None; S.__exit__()
                S.path([(q * 9.2, y + 1.525, 8.2), (q * 9.2, y + 1.525, 5.4)], .02, GOLD, 4); S.lantern(q * 9.2, y + 1.525, 4.7, 1.5, GOLD)
                S.push(q * 9.2, y + 1.525, 9.24); onion(S, .78, 0, LAPIS if k % 2 else JADE, WHITE, 8, 1.3); S.__exit__()
    # Basins where the fountains stand, and lamps and lilies afloat.
    for x, y in ((-4.6, -5.5), (4.6, -5.5), (-4.6, 2.4), (4.6, 2.4)):
        S.mat = METAL; S.tube(20, .18, .3, .5, GOLD, x, y, -.1); S.tube(20, .3, .72, .22, GOLD, x, y, .4); S.mat = None
    for k in range(26):
        x, y = R(-6.6, 6.6), R(-11, 7)
        if abs(abs(x) - 4.6) < 1.1 and min(abs(y + 5.5), abs(y - 2.4)) < 1.1 or abs(x) < 1.6:
            continue
        if k % 3:
            S.push(x, y, .07, R(0, 6), R(.6, 1)); S.mat = None; S.sway = .01
            S.disc(0, 0, 0, .42, rgb(0x3f8b4c), 12)
            for m in range(9):
                a = TAU * m / 9; S.face([(math.cos(a - .3) * .06, math.sin(a - .3) * .06, .04), (math.cos(a) * .3, math.sin(a) * .3, .2), (math.cos(a + .3) * .06, math.sin(a + .3) * .06, .04)], rgb(0xf7cfe0)); S.face([(math.cos(a - .3) * .06, math.sin(a - .3) * .06, .04), (math.cos(a + .3) * .06, math.sin(a + .3) * .06, .04), (math.cos(a) * .3, math.sin(a) * .3, .2)], rgb(0xf0b6d0))
            S.sway = 0; S.__exit__()
        else:
            S.mat = METAL; S.tube(10, .2, .26, .1, GOLD, x, y, .02); S.mat = None; S.glowblob(.1, x, y, .22, rgb(0xffc873), 1, 1.5)
