"""the dhoti: two loose legs gathered at the calf, a fan of pleats down the front, a sash with a knot and two tails.
All of it but the sash hangs free: `far` says how many millimetres a point may leave the place his skin gives it"""
import numpy as np
M, IN = 32, 12           # columns from the middle of the front round to the back, and under him from back to front
PEL, LEG = 9, 24         # rings
WAIST, FORK, CUFF = 1.112, .865, .335
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def curve(y, keys):
    k = sorted(keys); return np.interp(y, [a for a, _ in k], [b for _, b in k])
from scipy.interpolate import PchipInterpolator
def pc(keys):
    k = sorted(keys); return PchipInterpolator([a for a, _ in k], [b for _, b in k])
SIDE = pc([(1.18, .153), (1.112, .163), (1.06, .176), (1.0, .186), (.93, .194), (.865, .198)])
FRONT = pc([(1.18, .138), (1.112, .146), (1.06, .152), (1.0, .154), (.93, .150), (.865, .142)])
BACK = pc([(1.18, .068), (1.112, .080), (1.06, .098), (1.0, .120), (.93, .130), (.865, .128)])
WIDE = pc([(.865, .102), (.78, .101), (.66, .093), (.54, .081), (.45, .085), (.395, .088), (.36, .078), (.335, .0665)])
DEEP = pc([(.865, .126), (.78, .113), (.66, .101), (.54, .088), (.45, .090), (.395, .093), (.36, .084), (.335, .0730)])
AXZ = pc([(.865, .006), (.66, .008), (.52, -.002), (.42, -.022), (.335, -.027)])   # the calf lies behind the shin
AXX = pc([(.865, .104), (.66, .110), (.45, .117), (.335, .127)])

class Mesh:
    def __init__(s): s.pos, s.uv, s.idx, s.w, s.far, s.kind = [], [], [], [], [], []
    def add(s, p, uv, w, far, kind):
        s.pos.append(p); s.uv.append(uv); s.w.append(w); s.far.append(far); s.kind.append(kind); return len(s.pos) - 1
    def grid(s, G, turn=False):
        for a, b in zip(G, G[1:]):
            for i in range(len(a) - 1):
                q = (a[i], b[i], b[i + 1], a[i + 1])
                if turn: q = q[::-1]
                s.idx += [(q[0], q[1], q[2]), (q[0], q[2], q[3])]

UW, UH = 760., 830.      # what the picture shows of one leg, in millimetres
def fold(c, y):
    """how far the cloth stands out in folds, in metres. c: column, 0 front to M back to M+IN front again"""
    a = c / (M + IN) * 2 * np.pi
    deep = ss(1.03, .88, y) * (1 - .35 * ss(.62, .45, y))
    fan = np.sin(a * 9 + 2.2 * np.sin(a) + (y - .7) * 5 * np.cos(a)) * .0035 + np.sin(a * 4 - 1 + (y - .7) * 9) * .0025
    # a few soft folds that fall from the waist: round ridges, narrow troughs
    d = np.sin(a * 5 + .8 * np.sin(2 * a) + (y - .7) * 2.5 * np.sin(a))
    drop = (.6 - (1 - d)**1.6 * .5) * .017 * ss(1.04, .9, y) * ss(.43, .58, y)
    # gathered into the band, and hanging a little over it
    pinch = ss(.52, .43, y) * ss(.338, .375, y)
    gather = (np.sin(a * 11 + 1.6 * np.sin(a * 3)) * .0085 + .004) * pinch
    return fan * deep * ss(.345, .43, y) + drop + gather

def legweights(p, y, s, under):
    """bones and shares for a point of the trousers, s: which leg"""
    thigh = ss(1.02, .80, y); shin = ss(.60, .44, y)
    mix = 0
    if under > 0: mix = .5 * under * ss(.70, .865, y)
    else: mix = .5 * (1 - ss(0, .085, abs(p[0]))) * ss(.72, .865, y)
    e, o = ('L', 'R') if s > 0 else ('R', 'L')
    w = {}
    sp = .6 * ss(1.05, 1.12, y)
    hips = 1 - thigh
    # half-way bones keep the seat and the fold of the hip round
    half = 4 * thigh * (1 - thigh)
    w['spine'] = hips * sp; w['hips'] = hips * (1 - sp) * (1 - .35 * half) + (.25 * mix * 2 * thigh)
    T = 1 - w['spine'] - w['hips']
    w['butt' + e] = T * .45 * ss(.80, .92, y) * (1 - mix); w['butt' + o] = T * .45 * ss(.80, .92, y) * mix
    T -= w['butt' + e] + w['butt' + o]
    w['shin' + e] = T * shin; T -= w['shin' + e]
    w['th' + e] = T * (1 - mix); w['th' + o] = T * mix
    return w

def build():
    m = Mesh(); ys = np.linspace(WAIST, FORK, PEL + 1)
    # the seat: once round him, left half and its mirror image
    G = {}
    for r, y in enumerate(ys):
        row = {}
        for c in range(-M + 1, M + 1):
            a = abs(c) / M * np.pi; s = 1 if c >= 0 else -1
            n = 2.0 + .35 * ss(1.05, .9, y)      # squarer than an ellipse further down
            cx, cz = np.sin(a), np.cos(a)
            k = (abs(cx)**n + abs(cz)**n)**(-1 / n)
            f = fold(abs(c), y)
            x = 0. if c in (0, M) else s * cx * k * (SIDE(y) + f)
            z = cz * k * ((FRONT(y) if cz > 0 else BACK(y)) + f)
            p = (x, y, z)
            row[c] = m.add(p, (abs(c) / (M + IN), (WAIST - y) * 1000 / UH), legweights(p, y, s, 0), 46 * ss(1.05, .87, y), 0)
        row[-M] = row[M]
        G[r] = row
    m.grid([[G[r][c] for c in range(-M, M + 1)] for r in range(PEL + 1)])
    # under him, from the back seam to the front one: both legs begin on it
    zf, zb = m.pos[G[PEL][0]][2], m.pos[G[PEL][M]][2]
    under = [G[PEL][M]]
    for i in range(1, IN):
        t = i / IN; z = zb + (zf - zb) * t; y = FORK - .085 * np.sin(np.pi * t)**.75
        under.append(m.add((0., y, z), ((M + i) / (M + IN), (WAIST - y) * 1000 / UH), {'hips': .4, 'thL': .3, 'thR': .3}, 95, 0))
    p = m.pos[G[PEL][0]]
    under.append(m.add(p, (1., (WAIST - FORK) * 1000 / UH), m.w[G[PEL][0]], m.far[G[PEL][0]], 0))
    for s in (1, -1):
        rows = [[G[PEL][s * c] for c in range(M + 1)] + under[1:]]
        for r in range(1, LEG + 1):
            t = r / LEG; y = FORK + (CUFF - FORK) * t; row = []
            for c in range(M + IN + 1):
                a0 = -np.pi / 4 + (c / M * 1.5 * np.pi if c <= M else 1.5 * np.pi + (c - M) / IN * .5 * np.pi)
                if c == M + IN:
                    p = m.pos[row[0]]; w = m.w[row[0]]; fr = m.far[row[0]]
                else:
                    f = fold(c, y); cx, cz = np.sin(a0), np.cos(a0)
                    q = np.array([s * (AXX(y) + cx * (WIDE(y) + f)), y, AXZ(y) + cz * (DEEP(y) + f)])
                    o = np.array(m.pos[rows[0][c]])
                    b = 1 - ss(0, .30, t)
                    # leave the ring above softly
                    p = np.array([q[0] * (1 - b) + o[0] * b, y + (o[1] - FORK) * b, q[2] * (1 - b) + o[2] * b])
                    if abs(p[0]) < .004 or p[0] * s < 0: p[0] = s * .004
                    u = max(0, 1 - abs(c - M - IN / 2) / (IN / 2 + 3)); p = tuple(p)
                    w = legweights(p, min(y, p[1]), s, u if c > M - 3 or c < 1 else 0)
                    fr = (46 + 34 * u * ss(.5, .75, y)) * ss(CUFF + .012, .47, y) * (1 - .35 * np.exp(-((y - .53) / .07)**2))
                    if r >= LEG - 1: fr = 0
                row.append(m.add(p, (c / (M + IN), (WAIST - y) * 1000 / UH), w, fr, 0))
            rows.append(row)
        # hem turned in, so no open edge is seen
        row = []
        for v in rows[-1]:
            p = np.array(m.pos[v]); a = np.array([s * AXX(CUFF), 0, AXZ(CUFF)]); d = p - a; d[1] = 0
            q = a + d * .80; q[1] = CUFF + .012
            row.append(m.add(tuple(q), (m.uv[v][0], (WAIST - CUFF) * 1000 / UH + .012), {'shinL' if s > 0 else 'shinR': 1.}, 0, 0))
        rows.append(row); m.grid(rows, s < 0)
    return m

def panel(m):
    """the pleats tucked in at the waist: cloth folded to and fro, opening like a fan"""
    C, R = 25, 17; rows = []
    for r in range(R):
        t = r / (R - 1); y = 1.075 - .50 * t; wide = .052 + .050 * t; row = []
        for c in range(C):
            u = c / (C - 1) * 2 - 1
            zig = [0, 1, 0, -1][c % 4]
            z = .170 + .012 * np.sin(min(1, t * 1.6) * np.pi / 2) - .02 * t + zig * (.0050 + .0085 * t) - u * u * .022
            x = u * wide + [0, .35, 0, -.35][c % 4] * wide / C
            yy = y - .022 * np.cos(u * np.pi / 2) * t
            w = {'hips': 1.} if t < .25 else {'hips': 1 - .3 * ss(.25, .8, t), 'thL': .15 * ss(.25, .8, t), 'thR': .15 * ss(.25, .8, t)}
            row.append(m.add((x, yy, z), ((c + .5) / C, t), w, 0 if r < 2 else 30 + 330 * ss(0, .8, t), 1))
        rows.append(row)
    m.grid(rows)

def sash(m):
    """wound twice round the waist: rigid, it goes with hips and spine"""
    C = 72
    prof = [(-.004, 1.172), (.011, 1.176), (.016, 1.165), (.013, 1.150), (.018, 1.142), (.021, 1.124), (.014, 1.110), (.021, 1.100), (.025, 1.080), (.018, 1.064), (.025, 1.054), (.026, 1.034), (.018, 1.020), (.002, 1.018)]
    rows = []
    for k, (o, y0) in enumerate(prof):
        row = []
        for c in range(C + 1):
            a = c / C * 2 * np.pi; tilt = .014 * np.sin(a) + .006 * np.cos(2 * a)
            y = y0 + tilt; cx, cz = np.sin(a), np.cos(a); yy = np.clip(y, WAIST - .1, 1.18)
            x = cx * (SIDE(yy) + o + .002 * np.sin(5 * a + k)); z = cz * ((FRONT(yy) if cz > 0 else BACK(yy)) + o + .002 * np.sin(7 * a + 2 * k))
            sp = .85 * ss(1.04, 1.16, y)
            row.append(m.add((x, y, z), (c / C * 4, k / (len(prof) - 1)), {'hips': 1 - sp, 'spine': sp}, 0, 2))
        rows.append(row)
    m.grid([r for r in rows])
    # the knot, on his left hip
    kx, ky, kz = .134, 1.082, .128; n = np.array([.62, 0, .78]); side = np.array([.78, 0, -.62]); rows = []
    for i in range(9):
        b = i / 8 * np.pi; row = []
        for j in range(17):
            a = j / 16 * 2 * np.pi
            d = side * np.sin(b) * np.cos(a) * .027 + np.array([0, 1, 0]) * np.sin(b) * np.sin(a) * .024 * (1 + .12 * np.cos(3 * a)) + n * np.cos(b) * .019
            row.append(m.add(tuple(np.array([kx, ky, kz]) + d + n * .012), (j / 16, .2 + i / 8 * .5), {'hips': .85, 'spine': .15}, 0, 2))
        rows.append(row)
    m.grid(rows, True)
    # its two tails
    for k, (lean, l, w0) in enumerate(((.05, .36, .034), (-.035, .29, .031))):
        C, R = 5, 15; rows = []
        for r in range(R):
            t = r / (R - 1); row = []
            c0 = np.array([kx, ky - .012, kz]) + n * (.016 + .030 * t + k * .008) + side * (lean * t) + np.array([0, -l * t, 0])
            for c in range(C):
                u = c / (C - 1) * 2 - 1
                p = c0 + side * u * w0 * (.45 + .65 * ss(0, .5, t)) + n * (.006 * np.cos(u * 4 + t * 3))
                row.append(m.add(tuple(p), (c / (C - 1), t), {'hips': .9, 'spine': .1}, 0 if r < 2 else 40 + 420 * ss(0, .7, t), 3))
            rows.append(row)
        m.grid(rows)

def part(names):
    """everything as one part of hero.bin. The picture has the trousers in its left 3/4; right of them pleats, sash, tails"""
    import kit
    m = build(); panel(m); sash(m)
    pos = np.array(m.pos); uv = np.array(m.uv, float); kind = np.array(m.kind); idx = np.array(m.idx)
    box = {0: (0, 0, .70, 1), 1: (.71, 0, .28, .62), 2: (.71, .64, .28, .14), 3: (.71, .80, .28, .19)}
    out = np.zeros_like(uv)
    for k, (x, y, w, h) in box.items():
        q = uv[kind == k].copy()
        if k == 2: q[:, 0] = np.abs((q[:, 0] + 1) % 2 - 1)
        out[kind == k] = np.array([x, y]) + q * [w, h]
    si, sw = np.zeros((len(pos), 4), 'u1'), np.zeros((len(pos), 4), 'u1')
    for i, w in enumerate(m.w):
        w = sorted(((v, names.index(k)) for k, v in w.items() if v > .004), reverse=True)[:4]
        tot = sum(v for v, _ in w); q = [int(round(v / tot * 255)) for v, _ in w]; q[0] += 255 - sum(q)
        for j, (v, b) in enumerate(w): si[i, j] = b; sw[i, j] = q[j]
    nor = kit.normals(pos, idx)
    far = np.round(np.minimum(np.array(m.far), 510) / 2).astype('u1')
    far[kind == 1] = np.round(far[kind == 1] * .72)
    return dict(pos=pos, nor=nor, uv=out, si=si, sw=sw, idx=idx, more=dict(far=far, kind=kind.astype('u1')))

if __name__ == '__main__':
    import kit
    h, _ = kit.load('base.bin'); p = part(h['names']); print(len(p['pos']), len(p['idx']), p['pos'].min(0), p['pos'].max(0))
    # normals must look outwards on the trousers
    k = p['more']['kind']; q = p['pos']; out = np.where(q[:, 1:2] > .8, q * [1, 0, 1], (q - np.c_[np.sign(q[:, 0]) * .11, q[:, 1], 0 * q[:, 0]]) * [1, 0, 1])
    for i in range(4): print(i, ((out * p['nor']).sum(1)[k == i] > 0).mean())
