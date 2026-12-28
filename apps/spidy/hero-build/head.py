"""his hair: two sculpted masses with a valley between them, and the band"""
import numpy as np, kit
from scipy.interpolate import CubicSpline
g = lambda d2, s: np.exp(-d2 / (2 * s * s))
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

class Skull:
    def __init__(s, mask):
        q = mask['pos']; s.c = np.array([0, 1.775, .030]); d = q - s.c; r = np.linalg.norm(d, axis=1)
        a, e = np.arctan2(d[:, 0], d[:, 2]), np.arcsin(d[:, 1] / r)
        A = np.r_[a, a - 2 * np.pi, a + 2 * np.pi]; s.pts = np.c_[A, np.r_[e, e, e]]; s.r = np.r_[r, r, r]
        from scipy.interpolate import NearestNDInterpolator, LinearNDInterpolator
        s.l, s.n = LinearNDInterpolator(s.pts, s.r), NearestNDInterpolator(s.pts, s.r)
    def radius(s, a, e):
        r = s.l(a, e); return np.where(np.isnan(r), s.n(a, e), r)
    def at(s, a, e, out=0):
        d = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)])
        return s.c + d * (float(s.radius(a, e)) + out), d
    def clear(s, p, by):
        """a point pushed out until it lies `by` off the head"""
        d = p - s.c; r = np.linalg.norm(d); d = d / r
        if d[1] < -.62: return p
        m = float(s.radius(np.arctan2(d[0], d[2]), np.arcsin(d[1]))) + by
        return s.c + d * max(r, m)

# The masses. Each is a sheet: a row of lines that all start in the valley, rise, turn over and fall, from the brow to
# the back. x is to his left, z to the front, metres
LEFT = [
    [(-.034, 1.893, .181), (-.022, 1.918, .196), (.014, 1.928, .207), (.054, 1.908, .203), (.083, 1.862, .184), (.094, 1.808, .168), (.092, 1.758, .158)],
    [(-.032, 1.905, .176), (-.020, 1.950, .194), (.022, 1.966, .209), (.070, 1.940, .207), (.103, 1.884, .186), (.114, 1.815, .166), (.106, 1.748, .156)],
    [(-.034, 1.928, .152), (-.018, 1.988, .166), (.035, 2.008, .176), (.094, 1.976, .170), (.134, 1.910, .150), (.140, 1.832, .130), (.126, 1.750, .122)],
    [(-.034, 1.946, .108), (-.012, 2.016, .114), (.045, 2.031, .115), (.110, 1.990, .105), (.152, 1.914, .088), (.152, 1.826, .072), (.134, 1.732, .068)],
    [(-.028, 1.952, .055), (-.005, 2.014, .045), (.048, 2.020, .030), (.108, 1.973, .015), (.143, 1.893, .002), (.140, 1.803, -.002), (.118, 1.712, .004)],
    [(-.015, 1.946, .000), (.006, 1.996, -.025), (.045, 1.994, -.055), (.090, 1.938, -.078), (.112, 1.858, -.085), (.106, 1.772, -.072), (.085, 1.692, -.048)],
]
RIGHT = [
    [(-.044, 1.895, .176), (-.056, 1.916, .189), (-.080, 1.914, .185), (-.103, 1.886, .168), (-.112, 1.850, .150), (-.112, 1.812, .137)],
    [(-.046, 1.908, .166), (-.064, 1.944, .176), (-.099, 1.939, .168), (-.127, 1.896, .147), (-.135, 1.846, .128), (-.129, 1.796, .118)],
    [(-.044, 1.932, .128), (-.068, 1.976, .130), (-.111, 1.964, .120), (-.145, 1.909, .100), (-.151, 1.843, .084), (-.139, 1.776, .080)],
    [(-.040, 1.948, .080), (-.064, 1.994, .070), (-.110, 1.976, .055), (-.144, 1.911, .040), (-.148, 1.835, .028), (-.131, 1.757, .028)],
    [(-.032, 1.950, .035), (-.050, 1.996, .010), (-.092, 1.972, -.014), (-.125, 1.905, -.030), (-.130, 1.822, -.034), (-.112, 1.740, -.024)],
    [(-.018, 1.945, .000), (-.028, 1.988, -.038), (-.058, 1.966, -.070), (-.088, 1.905, -.090), (-.096, 1.822, -.084), (-.080, 1.722, -.056)],
]
BACK = [
    [(.012, 1.946, -.004), (.026, 1.990, -.040), (.056, 1.974, -.076), (.084, 1.912, -.098), (.094, 1.836, -.098), (.080, 1.756, -.076), (.062, 1.688, -.046)],
    [(-.004, 1.946, -.006), (-.002, 1.994, -.050), (.001, 1.974, -.092), (.004, 1.908, -.118), (.004, 1.828, -.113), (.002, 1.748, -.086), (.000, 1.680, -.052)],
    [(-.018, 1.946, -.004), (-.026, 1.988, -.040), (-.050, 1.970, -.076), (-.076, 1.910, -.098), (-.086, 1.834, -.096), (-.072, 1.752, -.074), (-.056, 1.692, -.046)],
]

class Sheet:
    """a mass as a surface: u runs over its lines from front to back, t along them from root to tip"""
    def __init__(s, lines, back=.0, wave=.0, ph=0.):
        T = np.linspace(0, 1, 33); rows = []
        for i, l in enumerate(lines):
            l = np.array(l); U = i / (len(lines) - 1); k = np.r_[0, np.cumsum(np.linalg.norm(np.diff(l, axis=0), axis=1))]; q = CubicSpline(k / k[-1], l)(T)
            # swept back as it falls, and in waves: out, in, and out again at the end
            q[:, 2] -= back * (1 - U)**1.2 * ss(.3, 1, T); out = q - np.array([0, 1.80, .06]); out[:, 1] *= .4; out /= np.linalg.norm(out, axis=1)[:, None]
            a = 2 * np.pi * (1.55 * T + ph + .22 * np.sin(U * 5)); q += out * (wave * ss(.18, .5, T) * np.cos(a))[:, None]; q[:, 2] += wave * .9 * ss(.2, .6, T) * np.sin(a); rows.append(q)
        s.rows, s.T, s.U = np.array(rows), T, np.linspace(0, 1, len(lines))
        s.over_u = CubicSpline(s.U, s.rows, axis=0)
    def at(s, u, t):
        """past an end it goes straight on"""
        q = s.over_u(np.clip(u, 0, 1)) + s.over_u(np.clip(u, 0, 1), 1) * (u - np.clip(u, 0, 1)); c = np.clip(t, 0, 1); f = CubicSpline(s.T, q); return f(c) + f(c, 1) * (t - c)
    def frame(s, u, t):
        p = s.at(u, t); along = s.at(u, t + .01) - s.at(u, t - .01); over = s.at(u + .01, t) - s.at(u - .01, t); n = np.cross(along, over)
        n /= np.linalg.norm(n) + 1e-12; n *= np.sign(n @ (p - np.array([0, 1.82, .06])) or 1); return p, along / (np.linalg.norm(along) + 1e-12), n

# a lock cut across: how far over (in lock widths) and how high (in thicknesses); between two points the face is flat, and
# the last number is how light it is painted. A steep front, a flat top, a step down to a second terrace
CUT = [(-.50, -.6), (-.50, .55), (-.34, 1.0), (.02, .90), (.07, .52), (.50, .30), (.66, -.6)]
LIGHT = [.0, .60, .95, .10, .72, .0, .0]

def hair(mask, names, style='swept', seed=4):
    """`swept`: back off his face; `film`: longer, and over one eye"""
    rnd = np.random.default_rng(seed); sk = Skull(mask); V, UV, I, W = [], [], [], []
    # under all of it a cap, so no scalp shows between the locks
    b0 = len(V); R, C = 10, 32; wrap = lambda a: np.arctan2(np.sin(a), np.cos(a))
    for r in range(R):
        for c in range(C):
            a = c / C * 2 * np.pi; low = .60 - 1.02 * ss(.95, 2.1, abs(wrap(a)))
            e = low + (np.pi / 2 - .01 - low) * r / (R - 1); p, _ = sk.at(a, e, .005 + .022 * np.sin(r / (R - 1) * np.pi / 2)); V.append(p); UV.append((.05, .1)); W.append(0)
    for r in range(R - 1):
        for c in range(C):
            a, b, d, e = b0 + r * C + c, b0 + r * C + (c + 1) % C, b0 + (r + 1) * C + (c + 1) % C, b0 + (r + 1) * C + c; I.extend([(a, b, d), (a, d, e)])
    r = lambda a, b: rnd.uniform(a, b)
    def strips(rings, ts, sway):
        """rings of points along a lock; every face has corners of its own, so its edges stay sharp"""
        n, S = len(rings), len(CUT)
        for k in range(S):
            b = len(V)
            for i in range(n):
                for j in (k, (k + 1) % S): V.append(rings[i][j]); UV.append((LIGHT[k], min(.93, .93 * ts[i]))); W.append(sway * ss(.2, 1, ts[i]))
            for i in range(n - 1): a = b + 2 * i; I.extend([(a, a + 2, a + 3), (a, a + 3, a + 1)])
    def lock(m, u, wide, end, thick, lean, hook, curl, sway, wave, start=0., n=24, lift=0., taper=.56, free=.80):
        """one lock of a mass. `lean`: which edge its point runs out of; `hook`, `curl`: how far the tip turns out and up"""
        rings, ts = [], np.linspace(start, end, n); up = np.array([0, 1, 0]); turn = None
        for i, t in enumerate(ts):
            x = i / (n - 1); z = max(0, (x - taper) / (1 - taper)); k = max(.015, (1 - z**1.9) * (ss(-.05, .35, x) if start else 1))
            q = u + wave * wide * np.sin(t * 7.5 + u * 3.) * ss(.1, .4, t); h = thick * (.55 + .45 * ss(0, .25, x)) * (.12 + .88 * k)
            _, along, nn = m.frame(q, t); mid = m.at(q + wide * lean, t)
            if x < free:
                off = nn * lift * ss(0, .35, x); off = off * 0 + sk.clear(mid + off, .006) - mid - off; rise = lift * ss(0, .35, x) - (.004 if start else 0) * (1 - ss(0, .35, x)); rings.append([m.at(q + wide * (lean + (a - lean) * k), t) + nn * (b * h + rise) + off for a, b in CUT]); continue
            # the point leaves the mass in one clean arc: from here on it has a direction of its own
            over = m.at(q + wide * .5, t) - m.at(q - wide * .5, t)
            if turn is None: turn, side, way, last, was = nn, over, along, mid + nn * lift, t
            step = np.linalg.norm(m.at(q, t) - m.at(q, was)); was = t; way = way + (turn * hook + up * curl) * (30 / n / (1 - free)) * ss(free - .05, 1, x); way /= np.linalg.norm(way)
            last = sk.clear(last + way * step, .006); face = np.cross(way, side); face /= np.linalg.norm(face); face *= np.sign(face @ turn) or 1
            rings.append([last + side * (a - lean) * k + face * b * h for a, b in CUT])
        strips(rings, ts / max(end, 1), sway)
    def mass(lines, wides, thick, sway, ends, back, wave, ph, under=.012):
        m = Sheet(lines, back, wave, ph); many = len(wides); wides = np.array(wides) / sum(wides); edge = np.r_[0, np.cumsum(wides)]
        # what lies under the locks, dark, so nothing shows between them
        b = len(V); A, B = many * 2 + 1, 12
        for i in range(A):
            for j in range(B):
                u, t = i / (A - 1), j / (B - 1) * .86; p, _, nn = m.frame(u, t); V.append(sk.clear(p - nn * under * ss(0, .3, t), .004)); UV.append((0, .4)); W.append(sway * ss(.2, 1, t))
        for i in range(A - 1):
            for j in range(B - 1): a = b + i * B + j; I.extend([(a, a + 1, a + B + 1), (a, a + B + 1, a + B)])
        for i, w in enumerate(wides):
            lock(m, edge[i] + w / 2, w * 1.06, ends[i], thick * (.7 + .3 * w * many) * r(.92, 1.1), r(-.5, .5), r(.016, .040), r(.014, .040), sway, .10)
        return m
    film = style == 'film'
    # in the film the front of it falls straight down over his left eye
    left = [[(x - film * max(0, 1 - i / 2.5) * .030 * ss(2, 4, k), y, z + film * max(0, 1 - i / 2.5) * .010 * ss(2, 4, k)) for k, (x, y, z) in enumerate(l)] for i, l in enumerate(LEFT)]
    l = mass(left, (.8, 1.3, .7, 1.4, 1., 1.3, .8, 1.1), .0165, .8, (1.02, 1.10, .98, 1.08, .96, 1.06, .92, 1.0) if film else (.88, 1.0, .84, .98, .88, 1.0, .86, .95), .0 if film else .050, .0200 if film else .0175, .02)
    top = [[tuple(np.array(p) + np.array([p[0] * .10, .010 * min(1, k), -.012 * min(1, k)])) for k, p in enumerate(l)] for l in BACK]
    b = mass(BACK, (1.1, .8, 1.3, .8, 1.1), .0140, .4, (.97, .88, 1.0, .90, .97), .0, .0095, .06)
    mass(top, (.9, 1.2, .8, 1.1), .0150, .5, (.60, .70, .56, .66), .0, .0110, .02)
    q = mass(RIGHT, (.8, 1.3, .8, 1.3, 1., 1.1), .0155, .8, (.90, 1.02, .88, 1.0, .90, .97), .036, .0170, .04)
    # a few that leave the mass and hook outwards
    for m, u, t0, t1, w, hook, curl in ((l, .50, .52, .84, .105, .062, .044), (l, .72, .62, .97, .100, .058, .050), (l, .30, .60, .96, .090, .054, .046), (l, .90, .50, .86, .090, .050, .036),
                                        (q, .42, .56, .94, .125, .062, .050), (q, .68, .50, .86, .115, .056, .040), (q, .20, .62, 1.0, .100, .054, .048), (b, .3, .60, .95, .13, .046, .034), (b, .75, .52, .88, .13, .044, .030)):
        lock(m, u, w, t1, .0100, r(-.3, .3), hook, curl, 1., .12, start=t0, n=16, lift=.006, taper=.30, free=.52)
    # and thin ones that fall loose over the band
    for path, w in (([(.030, 1.938, .200), (.052, 1.925, .212), (.060, 1.895, .212), (.052, 1.866, .206), (.058, 1.845, .203)], .0045), ([(.050, 1.932, .202), (.074, 1.905, .208), (.080, 1.872, .200), (.070, 1.842, .196), (.073, 1.820, .192)], .0055),
                    ([(-.060, 1.920, .186), (-.074, 1.898, .194), (-.078, 1.872, .188), (-.071, 1.850, .188)], .0040)):
        t = np.linspace(0, 1, 14); q = CubicSpline(np.linspace(0, 1, len(path)), np.array(path))(t); d = np.gradient(q, axis=0); rings = []
        for p, a, x in zip(q, d, t):
            a = a / np.linalg.norm(a); o = np.cross(a, [0, 0, 1.]); o /= np.linalg.norm(o); up = np.cross(o, a); k = w * max(.03, 1 - x**2.2); p = sk.clear(p, .010); rings.append([p + o * u_ * k + up * b * k * .7 for u_, b in CUT])
        strips(rings, .2 + t * .6, 1.)
    # the band, blue between two gold cords
    b0 = len(V); C = 48; prof = [(-.0125, .001, .955), (-.0115, .0052, .955), (-.0095, .0052, .97), (0, .0062, .985), (.0095, .0052, .97), (.0115, .0052, .955), (.0125, .001, .955)]
    for dy, o, u in prof:
        for c in range(C):
            a = c / C * 2 * np.pi; p, d = sk.at(a, .41 + .195 * np.cos(a), o); p = p + np.array([0, dy, 0]); q = sk.clear(p, o); V.append(q); UV.append((0, u)); W.append(0)
    for r in range(len(prof) - 1):
        for c in range(C):
            a, b, d, e = b0 + r * C + c, b0 + r * C + (c + 1) % C, b0 + (r + 1) * C + (c + 1) % C, b0 + (r + 1) * C + c; I.extend([(a, b, d), (a, d, e)])
    V, UV, I, W = np.array(V), np.array(UV), np.array(I), np.clip(np.array(W), 0, 1)
    si = np.zeros((len(V), 4), 'u1'); sw = np.zeros((len(V), 4), 'u1'); si[:, 0] = names.index('head'); si[:, 1] = names.index('hair')
    sw[:, 1] = np.round(W * 255); sw[:, 0] = 255 - sw[:, 1]
    return dict(pos=V, nor=kit.normals(V, I), uv=UV, si=si, sw=sw, idx=I)
