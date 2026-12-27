"""his head: a face under the mask, and loose wavy hair that spills over a band"""
import numpy as np, kit
from scipy.interpolate import griddata
g = lambda d2, s: np.exp(-d2 / (2 * s * s))
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def sculpt(p):
    """a smooth egg becomes a masked face: nose, sockets, brow, cheekbones, mouth, chin"""
    q = p['pos'].copy(); x, y, z = q.T; f = ss(0, .05, z); ax = np.abs(x)
    d = .0125 * np.exp(-(ax / .0105)**2) * ss(1.752, 1.708, y) * ss(1.676, 1.699, y)               # nose
    d += .0035 * np.exp(-(ax / .02)**2) * g((y - 1.70)**2, .008)
    d -= .0075 * g((ax - .041)**2 + 1.5 * (y - 1.722)**2, .019)                                    # sockets
    d += .0050 * g((ax - .040)**2 * .35 + 5 * (y - 1.757 - .10 * (ax - .04))**2, .019)              # brow
    d += .0050 * g((ax - .058)**2 + 1.6 * (y - 1.694)**2, .016)                                     # cheekbones
    d -= .0040 * g((ax - .040)**2 + (y - 1.668)**2, .015)                                           # below them
    d += .0036 * g(ax**2 * .45 + 6 * (y - 1.681)**2, .012) - .0030 * g(ax**2 * .4 + 14 * (y - 1.675)**2, .010)   # mouth
    d += .0050 * g(ax**2 + 1.4 * (y - 1.654)**2, .014)                                              # chin
    n = p['nor']; q += n * (d * f)[:, None]
    # a jaw rather than the end of an egg
    q[:, 0] += np.sign(x) * .0055 * g((ax - .05)**2 + (y - 1.672)**2, .018) * ss(-.02, .05, z)
    p = dict(p); p['pos'] = q; p['nor'] = kit.normals(q, p['idx'])
    # the eyes are drawn by where a point lies seen from the front
    face = p['face'].copy(); m = face[:, 2] > .5; face[m, 0] = q[m, 0]; face[m, 1] = q[m, 1]; p['face'] = face
    return p

class Skull:
    def __init__(s, mask):
        q = mask['pos']; s.c = np.array([0, 1.795, .022]); d = q - s.c; r = np.linalg.norm(d, axis=1)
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

def lock(V, UV, I, W, path, wide, thick, light, S, skull, sway):
    """one lock along a path: a flat leaf of a section, pointed at its end"""
    n = len(path); T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; b0 = len(V)
    for i in range(n):
        t = i / (n - 1); out = path[i] - skull.c; out /= np.linalg.norm(out)
        side = np.cross(T[i], out); side /= np.linalg.norm(side) + 1e-9; up = np.cross(side, T[i])
        w = wide * (.62 + .38 * ss(0, .3, t)) * (1 - ss(.45, 1.02, t)**1.4 * .97); h = thick * (.8 + .2 * ss(0, .3, t)) * (1 - ss(.55, 1.02, t) * .95)
        for k in range(S):
            a = k / S * 2 * np.pi; c, s_ = np.cos(a), np.sin(a)
            # a crease along the middle of the outer face splits it into two strands
            r = 1 - .20 * max(0, s_)**6
            V.append(path[i] + side * c * w + up * s_ * h * r); UV.append((np.clip(light + .35 * s_ - .1, 0, 1), min(.93, t * .93)))
            W.append(sway * ss(.15, 1, t))
    for i in range(n - 1):
        for k in range(S):
            a, b, c, d = b0 + i * S + k, b0 + i * S + (k + 1) % S, b0 + (i + 1) * S + (k + 1) % S, b0 + (i + 1) * S + k
            I.extend([(a, c, b), (a, d, c)])

def hair(mask, names, seed=11):
    rnd = np.random.default_rng(seed); sk = Skull(mask); V, UV, I, W = [], [], [], []
    PART = .16                                   # the parting lies a little to his left
    # under all of it a cap, so no scalp shows between the locks
    b0 = len(V); R, C = 9, 28
    for r in range(R):
        for c in range(C):
            a = c / C * 2 * np.pi; low = .44 - 1.0 * ss(.9, 2.2, abs(np.arctan2(np.sin(a), np.cos(a))))
            e = low + (np.pi / 2 - .01 - low) * r / (R - 1); p, _ = sk.at(a, e, .006 + .012 * np.sin(r / (R - 1) * np.pi / 2)); V.append(p); UV.append((.05, .1)); W.append(0)
    for r in range(R - 1):
        for c in range(C):
            a, b, d, e = b0 + r * C + c, b0 + r * C + (c + 1) % C, b0 + (r + 1) * C + (c + 1) % C, b0 + (r + 1) * C + c; I.extend([(a, b, d), (a, d, e)])
    def comb(d0, d1, rise, wide, thick, light, ph, wave=.010, flip=.012, n=13, sway=.5, base=.004, turns=1.25):
        """a lock from one place on the head to another, lying on the air under it: it rises, waves and turns up at its tip"""
        rise, wide, wave = rise * 1.22, wide * .84, wave * 1.25
        u = lambda a, e: np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)])
        A, B = u(*d0), u(*d1); w = np.arccos(np.clip(A @ B, -1, 1)); side = np.cross(A, B); side /= np.linalg.norm(side) + 1e-9
        path = []
        for i in range(n):
            t = i / (n - 1); d = (np.sin((1 - t) * w) * A + np.sin(t * w) * B) / np.sin(w)
            s_ = np.sin(ph + t * turns * 2 * np.pi)
            h = base + rise * ss(-.05, .32, t) * (1 - .55 * ss(.45, 1, t)) + wave * .55 * np.cos(ph + t * turns * 2 * np.pi) * ss(.1, .4, t) + flip * ss(.72, 1, t)**1.5
            d = d / np.linalg.norm(d); m = float(sk.radius(np.arctan2(d[0], d[2]), np.arcsin(np.clip(d[1], -1, 1))))
            path.append(sk.c + d * (m + max(.003, h)) + side * wave * s_ * ss(.05, .5, t))
        lock(V, UV, I, W, np.array(path), wide, thick, light, 8, sk, sway)
    r = lambda a, b: rnd.uniform(a, b)
    # the nape and the sides, closest to the head
    for k, i in enumerate(range(21)):
        a = np.pi + (i - 10) / 10 * 1.95; b = abs(i - 10) / 10
        comb((a, .55), (a + r(-.06, .06), -.74 + .84 * b**2 + r(-.05, .05)), .013, .0185, .0095, r(.05, .35), a * 2 + r(-.4, .4), wave=.007, flip=.010 + .006 * b, sway=.35)
    # over them the crown, falling back and to the sides
    for i in range(20):
        a = np.pi + (i - 9.5) / 9.5 * 2.05; b = abs(i - 9.5) / 9.5
        comb((PART + (a - PART) * .92, 1.18), (a + r(-.08, .08), -.12 + .30 * b + r(-.07, .07)), .026, .0205, .0115, r(.15, .6), a * 2.4 + r(-.5, .5), wave=.010, flip=.016, sway=.6)
    for i in range(14):
        a = np.pi + (i - 6.5) / 6.5 * 1.85
        comb((PART + (a - PART) * .6, 1.42), (a + r(-.1, .1), .42 + r(-.08, .08)), .036, .0200, .0120, r(.3, .8), a * 2 + r(-.6, .6), wave=.011, flip=.018, sway=.75)
    # the front: up off the brow, over, and down to both sides in loose waves
    for s, full in ((1, .92), (-1, 1.0)):
        for a0, e0, a1, e1, rise, w in ((.10, .98, 1.42, .16, .040, .0205), (.16, .84, 1.22, .10, .044, .0200), (.12, .72, 1.02, .16, .040, .0180), (.30, .66, 1.30, -.02, .030, .0170),
                                        (.10, 1.12, 1.62, .26, .046, .0205), (.14, 1.26, 1.85, .34, .048, .0200)):
            comb((PART + s * a0, e0), (PART * .5 + s * a1 + r(-.06, .06), e1 + r(-.04, .04)), rise * full, w, .0115, r(.45, .95), a0 * 9 + (0 if s > 0 else 2) + r(-.4, .4), wave=.013, flip=.020, n=15, sway=.9)
    # strands that stand off the mass and break its outline
    for i in range(11):
        a = i / 11 * 2 * np.pi + .2
        if abs(np.arctan2(np.sin(a), np.cos(a))) < .5: continue
        comb((a, r(.7, 1.3)), (a + r(-.35, .35), r(-.05, .45)), .040, .0125, .0060, r(.3, .7), r(0, 6), wave=.013, flip=.020, sway=.9)
    # and a few curls that come loose over the band
    for a0, a1, e1, w, ph in ((-.05, -.36, .20, .0085, 0.), (-.12, -.62, .10, .0100, 1.), (.10, .42, .24, .0080, 2.6), (.02, -.10, .30, .0065, 2.)):
        comb((PART + a0, .82), (a1, e1), .034, w, .0055, .6, ph, wave=.013, flip=.012, sway=1.)
    # the band, blue between two gold cords
    b0 = len(V); C = 48; prof = [(-.0125, .001, .955), (-.0115, .0052, .955), (-.0095, .0052, .97), (0, .0062, .985), (.0095, .0052, .97), (.0115, .0052, .955), (.0125, .001, .955)]
    for dy, o, u in prof:
        for c in range(C):
            a = c / C * 2 * np.pi; p, d = sk.at(a, .30 + .055 * np.cos(a) , o); p = p + np.array([0, dy, 0]); q = sk.clear(p, o); V.append(q); UV.append((0, u)); W.append(0)
    for r in range(len(prof) - 1):
        for c in range(C):
            a, b, d, e = b0 + r * C + c, b0 + r * C + (c + 1) % C, b0 + (r + 1) * C + (c + 1) % C, b0 + (r + 1) * C + c; I.extend([(a, b, d), (a, d, e)])
    V, UV, I, W = np.array(V), np.array(UV), np.array(I), np.clip(np.array(W), 0, 1)
    si = np.zeros((len(V), 4), 'u1'); sw = np.zeros((len(V), 4), 'u1'); si[:, 0] = names.index('head'); si[:, 1] = names.index('hair')
    sw[:, 1] = np.round(W * 255); sw[:, 0] = 255 - sw[:, 1]
    return dict(pos=V, nor=kit.normals(V, I), uv=UV, si=si, sw=sw, idx=I)
