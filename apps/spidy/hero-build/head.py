"""big loose waves that spill over a band"""
import numpy as np, kit
from scipy.interpolate import griddata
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
    PART = -.30                                  # the parting: most of it falls to his left
    # under all of it a cap, so no scalp shows between the locks
    b0 = len(V); R, C = 10, 32; wrap = lambda a: np.arctan2(np.sin(a), np.cos(a))
    for r in range(R):
        for c in range(C):
            a = c / C * 2 * np.pi; low = .60 - 1.02 * ss(.95, 2.1, abs(wrap(a)))
            e = low + (np.pi / 2 - .01 - low) * r / (R - 1); p, _ = sk.at(a, e, .005 + .022 * np.sin(r / (R - 1) * np.pi / 2)); V.append(p); UV.append((.05, .1)); W.append(0)
    for r in range(R - 1):
        for c in range(C):
            a, b, d, e = b0 + r * C + c, b0 + r * C + (c + 1) % C, b0 + (r + 1) * C + (c + 1) % C, b0 + (r + 1) * C + c; I.extend([(a, b, d), (a, d, e)])
    def comb(d0, d1, rise, wide, thick, light, ph, wave=.010, flip=.012, n=14, sway=.5, base=.006, turns=1.1, fall=.5):
        """a lock from one place on the head to another, lying on the air under it: it rises, waves and turns up at its tip"""
        u = lambda a, e: np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)])
        A, B = u(*d0), u(*d1); w = np.arccos(np.clip(A @ B, -1, 1)); side = np.cross(A, B); side /= np.linalg.norm(side) + 1e-9
        path = []
        for i in range(n):
            t = i / (n - 1); d = (np.sin((1 - t) * w) * A + np.sin(t * w) * B) / np.sin(w); q = ph + t * turns * 2 * np.pi
            h = base + rise * ss(-.08, .36, t) * (1 - fall * ss(.45, 1, t)) + wave * .6 * np.cos(q) * ss(.1, .4, t) + flip * ss(.70, 1, t)**1.4
            d = d / np.linalg.norm(d); m = float(sk.radius(np.arctan2(d[0], d[2]), np.arcsin(np.clip(d[1], -1, 1))))
            # below the ears the head falls away: the hair hangs on from where it was
            path.append(sk.c + d * (max(m, .098) + max(.004, h)) + side * wave * np.sin(q) * ss(.05, .5, t))
        lock(V, UV, I, W, np.array(path), wide, thick, light, 8, sk, sway)
    r = lambda a, b: rnd.uniform(a, b)
    # the nape and behind the ears
    for i in range(19):
        a = np.pi + (i - 9) / 9 * 1.80; b = abs(i - 9) / 9
        comb((a, .55), (a + r(-.06, .06), -.62 + .42 * b**2 + r(-.06, .06)), .022, .0255, .0140, r(.05, .35), a * 2 + r(-.4, .4), wave=.010, flip=.016 + .012 * b, sway=.35)
    # the back of the crown, in three layers
    for i in range(17):
        a = np.pi + (i - 8) / 8 * 1.95; b = abs(i - 8) / 8
        comb((PART + (a - PART) * .92, 1.12), (a + r(-.09, .09), -.22 + .22 * b + r(-.08, .08)), .040, .0285, .0165, r(.15, .6), a * 2.4 + r(-.5, .5), wave=.014, flip=.022, sway=.6)
    for i in range(13):
        a = np.pi + (i - 6) / 6 * 1.85
        comb((PART + (a - PART) * .6, 1.40), (a + r(-.1, .1), .28 + r(-.08, .08)), .056, .0290, .0170, r(.3, .8), a * 2 + r(-.6, .6), wave=.015, flip=.022, sway=.75)
    # to his left: swept up off the brow, over, and down past the cheek, in two layers
    for a0, e0, a1, e1, rise, w in ((.00, 1.30, 1.80, -.02, .058, .0240), (.02, 1.20, 1.56, -.14, .060, .0235), (.03, 1.10, 1.36, -.24, .058, .0225), (.05, 1.00, 1.18, -.30, .054, .0215), (.10, .90, 1.02, -.10, .046, .0195), (.30, .86, 1.50, -.34, .040, .0215), (.40, .84, 1.72, -.24, .036, .0215)):
        comb((PART + a0, e0), (a1 + r(-.04, .04), e1 + r(-.05, .05)), rise, w, .0150, r(.3, .7), 1.0 + a0 * 9 + r(-.7, .7), wave=.022, flip=.030, n=20, sway=.9, turns=1.45, fall=.30)
    for a0, e0, a1, e1, rise, w in ((.01, 1.36, 1.95, .16, .060, .0235), (.02, 1.25, 1.66, -.04, .062, .0235), (.03, 1.14, 1.42, -.12, .062, .0225), (.04, 1.04, 1.20, -.14, .060, .0215), (.07, .96, 1.00, .00, .056, .0190), (.12, .90, .80, .26, .054, .0160)):
        comb((PART + a0, e0), (a1 + r(-.05, .05), e1 + r(-.06, .06)), rise, w, .0140, r(.6, 1.), 2.4 + a0 * 9 + r(-.7, .7), wave=.024, flip=.036, n=20, sway=1., turns=1.35, fall=.36)
    # to his right: a shorter bunch that flicks out over the ear
    for a0, e0, a1, e1, rise, w in ((.02, 1.28, 1.84, .10, .050, .0225), (.02, 1.14, 1.56, .02, .052, .0220), (.03, 1.02, 1.32, .02, .046, .0205), (.08, .92, 1.12, .16, .038, .0180), (.02, 1.36, 2.05, .18, .056, .0220), (.03, 1.20, 1.66, .14, .058, .0205), (.04, 1.06, 1.36, .16, .054, .0190)):
        comb((PART - a0, e0), (-a1 + r(-.05, .05), e1 + r(-.05, .05)), rise, w, .0145, r(.4, 1.), 3.6 + a0 * 9 + r(-.7, .7), wave=.020, flip=.042, n=17, sway=.95, turns=1.3, fall=.36)
    # strands that stand off the mass and break its outline
    for i in range(12):
        a = i / 12 * 2 * np.pi + .2
        if abs(wrap(a)) < .55: continue
        comb((a, r(.7, 1.2)), (a + r(-.35, .35), r(-.30, .30)), .060, .0130, .0070, r(.3, .7), r(0, 6), wave=.018, flip=.030, sway=.9)
    # and curls that come loose over the band
    for a0, a1, e1, w, ph in ((.10, .30, .34, .0100, 0.), (.02, -.02, .40, .0080, 1.4), (.22, .62, .22, .0130, 2.6), (-.06, -.62, .34, .0100, 2.)):
        comb((PART + a0, .92), (a1, e1), .046, w, .0065, .6, ph, wave=.016, flip=.012, sway=1.)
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
