"""his hair: thin strips with strands painted on them, laid in layers over a close cap, and the band"""
import numpy as np, kit
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter1d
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

# How it grows. It parts on his right, from the band back to a whorl on the crown, and every hair leaves that line; so
# the ones rooted by the parting lie over the ones rooted lower down. Metres; x is to his left, z to the front
FRONT, WHORL = np.array([-.050, 1.918, .160]), np.array([-.036, 1.944, -.005])
STEP, STEPS = .005, 44
TOP = np.array([.22, 1, .20]) / np.linalg.norm([.22, 1, .20])              # his hair is one mass, highest here
over = lambda a: .41 + .195 * np.cos(a)                                    # how high the band runs round his head

def grow(sk, root, length, lift, fall, front=0., lean=0.):
    """hairs from their roots (directions from the middle of his head): each goes away from the parting along his head, at
    the height `lift` over it, and once past the widest part it hangs"""
    d = root / np.linalg.norm(root, axis=1)[:, None]; ang = lambda d: (np.arctan2(d[:, 0], d[:, 2]), np.arcsin(np.clip(d[:, 1], -1, 1)))
    p = sk.c + d * sk.radius(*ang(d))[:, None]; line = WHORL - FRONT; out = [p]; Y, Z = np.eye(3)[1], np.eye(3)[2]
    away = np.array([-line[2], 0, line[0]]) / np.linalg.norm(line); away = away * np.sign((p - FRONT) @ away)[:, None]; go = None
    for i in range(1, STEPS):
        s = i * STEP; k = np.clip((p - FRONT) @ line / (line @ line), 0, 1); v = p - (FRONT + k[:, None] * line)
        d = p - sk.c; r = np.linalg.norm(d, axis=1); d = d / r[:, None]; R = sk.radius(*ang(d)); off = r - R
        v -= 2 * np.minimum(0, (v * away).sum(1))[:, None] * away          # over the parting it still goes to its own side
        v += away * (.02 * (k < 1))[:, None]
        v -= d * (v * d).sum(1)[:, None]; v /= np.linalg.norm(v, axis=1)[:, None] + 1e-9
        v += Z * (front * np.exp(-s / .06))[:, None]                       # the front goes a little over his brow first
        v -= away * (lean * np.ones(len(p)) * np.exp(-(s / .030)**2))[:, None]               # and those of the big side lean over the parting
        low = 1 - ss(1.79, 1.865, p[:, 1]); v = v * (1 - .9 * low)[:, None] - Y * (.10 + .55 * ss(.07, .15, s) + low * (.75 + fall))[:, None] - Z * (.10 * low)[:, None]
        # out of the skin steeply, then level at its height
        want = lift * (.20 + .80 * np.exp(-(np.arccos(np.clip(d @ TOP, -1, 1)) / 1.05)**2)) * (.10 + .42 * ss(-.006, .022, s) + .58 * ss(.0, .085, s)); v += d * (np.clip((want - off) / .010, -.55, 1.8) * (1 - .82 * low))[:, None]
        v /= np.linalg.norm(v, axis=1)[:, None]; go = v if go is None else go * .62 + v * .38; go /= np.linalg.norm(go, axis=1)[:, None]; p = p + go * STEP
        d = p - sk.c; r = np.linalg.norm(d, axis=1); d /= r[:, None]; m = np.where(d[:, 1] > -.6, sk.radius(*ang(d)) + .007 * ss(0, .02, s) + .017 * ss(.03, .10, s), 0); p = sk.c + d * np.maximum(r, m)[:, None]; out.append(p)
    P = np.array(out).transpose(1, 0, 2); S = np.arange(STEPS) * STEP       # each cut at its own length, in even parts
    return [CubicSpline(S, q)(np.linspace(0, min(l, S[-1]), 33)) for q, l in zip(P, length)]

# strips in layers: how many, how far apart their roots, which columns, how wide, how much they gather, how high
LOCKS = 30
LAYERS = [(130, .080, (3,), .031, .35, .66), (180, .066, (0, 1, 2), .027, .90, .96), (90, .088, (0, 2, 5), .019, .94, 1.04), (22, .16, (6, 7), .012, .85, 1.03)]

# The picture on the strips: eight columns, from thick hair to a few loose strands. Red is how light a strand is, green
# where there is hair at all, blue how deep in the hair it lies. Below ROWS comes what is not a strip
COLS, ROWS = 8, .93
CAP = 4                     # the upper part of this column has no gaps: it is for what lies under the strips
KINDS = [(150, .95, 1.), (140, .95, .92), (150, .95, 1.), (150, .95, .62), (140, .95, .50), (70, .90, 1.), (30, .80, 1.), (9, .60, 1.)]

def strands(size=1024, seed=2):
    import cv2
    rnd = np.random.default_rng(seed); K = 2; W, H = size * K, size * K; cw = W // COLS; img = np.zeros((H, W, 3), 'f4')
    for c, (many, wide, light) in enumerate(KINDS):
        tile = np.zeros((H, cw, 3), 'f4'); L = H * ROWS; v = np.linspace(0, 1, 60)
        knots = np.array([.5]) if many > 20 else rnd.uniform(.3, .7, 2)               # where the strands draw together towards the tip
        for n in range(many):
            x0 = .5 + (rnd.beta(1.25, 1.25) - .5) * wide; k = knots[np.argmin(abs(knots - x0) + rnd.uniform(0, .10, len(knots)))]
            end = .995 - .16 * rnd.random()**3; pull = rnd.uniform(.86, 1.)
            x = x0 + (k + rnd.normal(0, .018) - x0) * pull * ss(.25, 1.05, v) + rnd.uniform(.004, .014) * np.sin(v * rnd.uniform(5, 11) + rnd.uniform(0, 6)) * ss(.05, .3, v)
            shade = light * rnd.beta(2.2, 2.0) * .85 + .12; deep = n / many; a0 = .05 * rnd.random(); p = np.stack([x * cw, (a0 + v * (end - a0)) * L], 1); fat = rnd.uniform(2.2, 4.6) * K / 2
            for a in range(len(p) - 1):
                t = a / (len(p) - 1); w = fat * (1 - .55 * ss(.6, 1, t)); q = [tuple(int(z * 16) for z in p[a + o]) for o in (0, 1)]
                cv2.line(tile, *q, (shade * .25, 1, deep), max(1, int(round(w + 1.6))), cv2.LINE_AA, 4); cv2.line(tile, *q, (shade * (.8 + .2 * np.sin(t * 9 + n)), 1, deep), max(1, int(round(w * .62))), cv2.LINE_AA, 4)
        if c == CAP: tile[:int(L * .4), :, 1] = 1
        img[:, c * cw:(c + 1) * cw] = tile
    img[int(H * ROWS):] = (.08, 1, 0); out = cv2.resize(img, (size, size), interpolation=cv2.INTER_AREA)
    # between the strands the colour goes on, so no dark fringe creeps in when the picture is made smaller
    g = out[..., 1:2]; far = cv2.GaussianBlur(out, (0, 0), 5); out[..., [0, 2]] = np.where(g > .02, out[..., [0, 2]] / np.maximum(g, .02), far[..., [0, 2]] / np.maximum(far[..., 1:2], .02)); return np.clip(out, 0, 1) * 255

def hair(mask, names, seed=5):
    rnd = np.random.default_rng(seed); sk = Skull(mask); V, N, UV, I, W = [], [], [], [], []; r = lambda a, b, n=None: rnd.uniform(a, b, n)
    def add(p, n, uv, w): V.append(p); N.append(n / (np.linalg.norm(n) + 1e-9)); UV.append(uv); W.append(w)
    solid = lambda x, y: ((CAP + .06 + .88 * abs(x % 2 - 1)) / COLS, ROWS * (.02 + .34 * y))
    # what lies on his skin under all of it: dark, and out of sight behind the band all round
    R, C = 12, 40
    for i in range(R):
        for c in range(C):
            a = c / C * 2 * np.pi; low = over(a) - .03; e = low + (np.pi / 2 - .01 - low) * i / (R - 1)
            p, d = sk.at(a, e, .003 + .006 * np.sin(i / (R - 1) * np.pi / 2)); add(p, d, solid(c / C * 14, 1 - i / (R - 1)), 0)
    for i in range(R - 1):
        for c in range(C): a, b, d, e = i * C + c, i * C + (c + 1) % C, (i + 1) * C + (c + 1) % C, (i + 1) * C + c; I.extend([(a, b, d), (a, d, e)])
    def roots(n, near, row=.14):
        """`n` places on his scalp, evenly apart, none nearer than `near`"""
        got = []
        for k in np.arange(.04, 1, near * 1.05 / 1.25):                      # first a row on either side of the parting
            for o in (-1, 1):
                q = FRONT + (WHORL - FRONT) * k + np.array([o * .0045, 0, 0]) - sk.c; q /= np.linalg.norm(q)
                if near < .15 and rnd.random() < .85: got.append(q)
        if near < .15:                                                     # and a ring of them round the whorl
            for a in np.arange(2.0, 4.4, .45): q = WHORL + np.array([np.sin(a), -.1, np.cos(a)]) * .006 - sk.c; got.append(q / np.linalg.norm(q))
        for _ in range(60000):
            d = rnd.normal(size=3); d /= np.linalg.norm(d); a, e = np.arctan2(d[0], d[2]), np.arcsin(d[1])
            if e > over(a) + row and all(np.linalg.norm(d - q) > near for q in got): got.append(d)
            if len(got) == n: break
        return np.array(got)
    def cut(d):
        """how long, how high over his head, and how far to the front the hair rooted at each place goes"""
        p = sk.c + d * .165; line = WHORL - FRONT; k = np.clip((p - FRONT) @ line / (line @ line), 0, 1); far = np.linalg.norm((p - FRONT - k[:, None] * line), axis=1); top = np.exp(-(far / .07)**2)
        side = (p - FRONT) @ np.array([-line[2], 0, line[0]]) / np.linalg.norm(line); left = ss(-.006, .006, side); fr = ss(.03, .15, p[:, 2]); back = ss(.0, -.06, p[:, 2])
        length = (.158 + .075 * left * ss(-.04, .10, p[:, 2]) - .012 * back) * (1 - .34 * ss(.02, .14, far)); lift = .031 + .018 * left
        return length, lift, fr * (.02 + .30 * left), (.30 + 1.0 * left) * np.exp(-(far / .02)**2), left
    def strip(path, wide, kind, sway, turn=0., start=0., n=17):
        """a strip along a path, bowed across, lit as the round of his head"""
        t = np.linspace(start, 1, n); q = CubicSpline(np.linspace(0, 1, len(path)), path); P = q(t); T = q(t, 1); T /= np.linalg.norm(T, axis=1)[:, None]; b = len(V); c0, c1 = kind / COLS + .004, (kind + 1) / COLS - .004; flip = 1 if rnd.random() < .5 else -1
        # which way it lies across is plain where it runs along his head; from there it is carried on to where it stands up
        O = P - np.array([0, 1.80, .05]); O[:, 1] *= .7; O /= np.linalg.norm(O, axis=1)[:, None]; X = np.cross(T, O); size_ = np.linalg.norm(X, axis=1); at = n // 2 + int(np.argmax(size_[n // 2:])); S_ = np.zeros((n, 3)); S_[at] = X[at] / size_[at]
        for order in (range(at - 1, -1, -1), range(at + 1, n)):
            last = S_[at]
            for i in order:
                c = last - T[i] * (last @ T[i]); c /= np.linalg.norm(c); y = X[i] * np.sign(X[i] @ c); c = c * .75 + y * .25 * ss(.35, .8, size_[i]); last = S_[i] = c / np.linalg.norm(c)
        for i in range(n):
            x = i / (n - 1); o = O[i]; s_ = S_[i]; h = np.cross(s_, T[i]); a = turn * ss(.05, .7, x)
            if np.cross(S_[at], T[at]) @ O[at] < 0: h = -h
            s2 = s_ * np.cos(a) + h * np.sin(a); h2 = h * np.cos(a) - s_ * np.sin(a)
            w = wide * (.50 + .50 * ss(0, .22, x)) * (1 - .72 * ss(.50, 1, x))
            for k in (-1, 0, 1): add(P[i] + s2 * k * w / 2 - h2 * abs(k) * w * .20, o * .72 + h2 * .28 + s2 * k * .5, (c0 + (c1 - c0) * (k * flip + 1) / 2, ROWS * (.01 + .98 * (start + (1 - start) * x))), sway * ss(.15, 1, t[i]))
        for i in range(n - 1):
            for j in (0, 1): a = b + i * 3 + j; I.extend([(a, a + 3, a + 4), (a, a + 4, a + 1)])
    # the locks: each has a middle hair, a wave of its own and a tip that turns up or in
    mid = roots(LOCKS, .20); l, up, fr, lean, half = cut(mid); l = l * r(.88, 1.10, len(l)); heart = grow(sk, mid, l, up * r(.97, 1.03, len(l)), r(0, .3, len(l)), fr, lean); t = np.linspace(0, 1, 33)
    def wave(path, ph, amp, flick, long, more=1.):
        T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; o = path - np.array([0, 1.80, .05]); o[:, 1] *= .7; o /= np.linalg.norm(o, axis=1)[:, None]; s_ = np.cross(o, T); s_ /= np.linalg.norm(s_, axis=1)[:, None] + 1e-9; h = np.cross(T, s_)
        g = ss(.12, .5, t); w = 2 * np.pi * t * long / .115 + ph; z = ss(.64, 1.04, t)**2 * ss(.35, .85, -T[-6:, 1].mean())
        q = path + (g * amp * more)[:, None] * (s_ * np.sin(w)[:, None] + h * .6 * np.cos(w)[:, None]) + (z * flick)[:, None] * (h * .9 + np.array([0, .4, 0])); q = np.array([sk.clear(p, .009) if i > 3 else p for i, p in enumerate(q)]); return gaussian_filter1d(q, 1.6, axis=0, mode='nearest')
    look = [(r(0, 6.3), r(.005, .0090), r(.010, .024) * (1 if rnd.random() < .8 else -.3)) for _ in mid]
    # the strips, lowest first: thick ones that close it, then the ones that make the locks, then loose hair
    for many, near, kinds, wide, hold, high in LAYERS:
        d = roots(many, near); l, up, fr, lean, left = cut(d)
        own = np.argmin(((d[:, None] - mid[None])**2).sum(2) + abs(left[:, None] - half[None]), axis=1)  # a lock on its own side of the parting
        base = grow(sk, d, l * r(.90, 1.05, len(d)), up * high * r(.95, 1.03, len(d)), r(0, .3, len(d)), fr, lean)
        for i, q in enumerate(base):
            k = own[i]; ph, amp, flick = look[k]; m = heart[k]; pull = hold * ss(.30, .95, t)[:, None] * (np.linalg.norm(q[8] - m[8]) < .07)
            q = q * (1 - pull) + m * pull; q[0] -= (q[0] - sk.c) * .02; q = wave(q, ph + r(-.2, .2), amp, flick * r(.8, 1.15), l[i], 1 if hold > .4 else 1.3); strip(q, wide * r(.8, 1.2), int(rnd.choice(kinds)), .85, r(-.22, .22), n=11 if hold < .4 else 17)
    # and a few that fall over his brow
    d = np.array([[-.012, .127, .140], [.008, .128, .140], [.030, .124, .136], [-.060, .115, .128]]); d /= np.linalg.norm(d, axis=1)[:, None]
    for q, w, k, ph in zip(grow(sk, d, np.array([.125, .118, .135, .085]), np.array([.034, .030, .034, .022]), np.full(4, .3), np.array([1.1, 1.3, .8, .7])), (.016, .015, .013, .011), (6, 5, 6, 6), (.5, 2.2, 4, 1)): strip(wave(q, ph, .006, .012, .11), w, k, .9)
    # how open each point lies: the deeper under the outermost hair, the darker. It goes with the normal, as its length
    P = np.array(V); D = P - sk.c; rad = np.linalg.norm(D, axis=1); D /= rad[:, None]
    from scipy.spatial import cKDTree
    near = cKDTree(D).query_ball_point(D, .11); top = np.array([np.percentile(rad[j], 92) for j in near]); open_ = .40 + .60 * np.exp(-np.maximum(0, top - rad - .006) / .020)
    open_[:R * C] = .45
    N = [n * o for n, o in zip(N, open_)]
    # the band, blue between two gold cords
    b0 = len(V); C = 80; prof = [(-.0125, .0040, .955), (-.0115, .0058, .955), (-.0095, .0052, .97), (0, .0062, .985), (.0095, .0052, .97), (.0115, .0056, .955), (.0125, .001, .955)]
    for dy, o, u in prof:
        for c in range(C):
            a = c / C * 2 * np.pi; p, d = sk.at(a, .41 + .195 * np.cos(a), o); p = p + np.array([0, dy, 0]); add(sk.clear(p, o), d + np.array([0, dy * 40, 0]), (0, u), 0)
    for i in range(len(prof) - 1):
        for c in range(C):
            a, b, d, e = b0 + i * C + c, b0 + i * C + (c + 1) % C, b0 + (i + 1) * C + (c + 1) % C, b0 + (i + 1) * C + c; I.extend([(a, b, d), (a, d, e)])
    V, N, UV, I, W = np.array(V), np.array(N), np.array(UV), np.array(I), np.clip(np.array(W), 0, 1)
    si = np.zeros((len(V), 4), 'u1'); sw = np.zeros((len(V), 4), 'u1'); si[:, 0] = names.index('head'); si[:, 1] = names.index('hair')
    sw[:, 1] = np.round(W * 255); sw[:, 0] = 255 - sw[:, 1]
    return dict(pos=V, nor=N, uv=UV, si=si, sw=sw, idx=I)
