"""his hair, lock by lock, each made of thin strips with strands painted on them over a close cap, and the band"""
import numpy as np, kit
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter1d
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

class Skull:
    def __init__(s, mask):
        q = mask['pos']; s.c = np.array([0, 1.730, .030]); d = q - s.c; r = np.linalg.norm(d, axis=1)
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

over = lambda a: .41 + .195 * np.cos(a)                                    # how high the band runs round his head


# His hair, lock by lock: the points each one runs through, from his scalp to its tip, then half its width and half its
# height. It parts on his right; a large mass goes over the top and down beside his left eye, a small one covers his right
# ear, and all of them end in a point that turns out. Metres; x is to his left, z to the front
PART = np.array([-.045, 1.878, .150]), np.array([-.036, 1.900, -.005])
LEFT = [
    # the front, over his brow and past the eye
    ([(-.040, 1.873, .150), (-.010, 1.902, .182), (.034, 1.900, .198), (.066, 1.864, .198), (.088, 1.812, .186), (.099, 1.752, .170), (.114, 1.702, .156), (.134, 1.668, .148), (.164, 1.660, .142)], .031, .016),
    ([(-.040, 1.874, .148), (-.012, 1.922, .172), (.036, 1.932, .184), (.086, 1.902, .176), (.122, 1.848, .164), (.138, 1.786, .152), (.150, 1.732, .142), (.178, 1.712, .136), (.200, 1.730, .132)], .033, .018),
    ([(-.042, 1.877, .138), (-.016, 1.935, .160), (.041, 1.947, .166), (.118, 1.911, .154), (.159, 1.851, .138), (.164, 1.789, .128), (.174, 1.737, .122), (.206, 1.729, .116)], .033, .020),
    ([(-.042, 1.883, .112), (-.018, 1.951, .128), (.036, 1.971, .132), (.121, 1.943, .120), (.174, 1.885, .104), (.184, 1.823, .092), (.192, 1.775, .084), (.224, 1.775, .074)], .034, .020),
    ([(-.040, 1.889, .084), (-.016, 1.961, .092), (.038, 1.981, .092), (.124, 1.957, .078), (.178, 1.903, .060), (.190, 1.837, .046), (.188, 1.775, .038), (.212, 1.743, .030)], .035, .020),
    ([(-.038, 1.893, .050), (-.014, 1.961, .050), (.038, 1.979, .044), (.118, 1.953, .028), (.170, 1.897, .010), (.182, 1.829, -.002), (.186, 1.775, -.010), (.218, 1.767, -.020)], .035, .020),
    ([(-.036, 1.897, .020), (-.016, 1.956, .010), (.034, 1.966, -.008), (.104, 1.938, -.028), (.152, 1.878, -.044), (.164, 1.812, -.052), (.160, 1.762, -.056), (.188, 1.748, -.062)], .034, .018),
    # below them, over the ear to the jaw
    ([(.057, 1.885, .110), (.115, 1.865, .112), (.147, 1.811, .110), (.149, 1.751, .106), (.141, 1.697, .100), (.157, 1.653, .096), (.184, 1.647, .090)], .027, .016),
    ([(.063, 1.881, .070), (.127, 1.857, .070), (.159, 1.801, .064), (.161, 1.741, .056), (.149, 1.685, .050), (.164, 1.641, .042), (.190, 1.639, .034)], .029, .016),
    ([(.063, 1.875, .020), (.127, 1.847, .012), (.157, 1.789, .002), (.154, 1.729, -.008), (.144, 1.677, -.014), (.168, 1.645, -.024)], .029, .016),
]
RIGHT = [
    ([(-.050, 1.871, .146), (-.075, 1.897, .158), (-.118, 1.883, .152), (-.142, 1.843, .140), (-.144, 1.797, .130), (-.156, 1.763, .124), (-.184, 1.763, .118)], .025, .016),
    ([(-.048, 1.877, .118), (-.075, 1.915, .126), (-.128, 1.905, .118), (-.158, 1.861, .104), (-.160, 1.813, .094), (-.172, 1.781, .086), (-.202, 1.789, .076)], .029, .018),
    ([(-.046, 1.883, .084), (-.073, 1.925, .084), (-.128, 1.913, .074), (-.160, 1.867, .060), (-.162, 1.811, .048), (-.164, 1.769, .040), (-.192, 1.753, .028)], .030, .018),
    ([(-.044, 1.889, .046), (-.070, 1.927, .040), (-.123, 1.909, .026), (-.152, 1.859, .010), (-.154, 1.803, -.004), (-.160, 1.763, -.014), (-.186, 1.757, -.026)], .030, .018),
    # below them, over the ear
    ([(-.068, 1.865, .120), (-.107, 1.847, .122), (-.128, 1.801, .116), (-.125, 1.753, .108), (-.130, 1.713, .102), (-.158, 1.701, .096)], .023, .015),
    ([(-.070, 1.865, .070), (-.115, 1.841, .068), (-.139, 1.791, .060), (-.135, 1.739, .050), (-.139, 1.699, .044), (-.168, 1.691, .034)], .026, .016),
    ([(-.065, 1.865, .020), (-.110, 1.835, .012), (-.135, 1.781, .000), (-.130, 1.727, -.010), (-.133, 1.687, -.018), (-.156, 1.675, -.028)], .028, .016),
]
# the big side as it is worn: how much is left of its height over his head, and of the thickness of its locks
FULL, THIN = .74, .88
# the back, from the crown: which way it goes (0 is straight back, to his left is more), how far down, how far it stands off
BACK = [(-64, -14, .040, .027), (-34, -18, .044, .028), (-6, -14, .046, .029), (24, -20, .050, .029), (50, -16, .060, .031), (76, -18, .076, .032),
        (-78, -36, .024, .023), (-50, -44, .026, .025), (-20, -40, .028, .025), (10, -46, .028, .025), (40, -42, .028, .025), (70, -38, .024, .023)]
# single thin ones over his brow
LOOSE = [
    ([(-.030, 1.877, .160), (-.004, 1.899, .186), (.022, 1.873, .202), (.036, 1.831, .208), (.046, 1.797, .202), (.062, 1.783, .196)], .006, .003),
    ([(-.026, 1.879, .158), (.014, 1.903, .186), (.046, 1.873, .196), (.060, 1.827, .194), (.066, 1.785, .186), (.084, 1.769, .180)], .007, .003),
    ([(-.056, 1.869, .148), (-.066, 1.871, .170), (-.082, 1.841, .172), (-.086, 1.803, .164), (-.098, 1.785, .158)], .005, .003),
]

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
    def add(p, n, uv, w): V.append(p); N.append(n); UV.append(uv); W.append(w)
    unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
    solid = lambda x, y: ((CAP + .06 + .88 * abs(x % 2 - 1)) / COLS, ROWS * (.02 + .34 * y))
    # what lies on his skin under all of it: dark, and out of sight behind the band all round
    R, C = 12, 40
    for i in range(R):
        for c in range(C):
            a = c / C * 2 * np.pi; low = over(a) - .03; e = low + (np.pi / 2 - .01 - low) * i / (R - 1)
            p, d = sk.at(a, e, .003 + .012 * np.sin(i / (R - 1) * np.pi / 2)); add(p, d * .45, solid(c / C * 14, 1 - i / (R - 1)), 0)
    for i in range(R - 1):
        for c in range(C): a, b, d, e = i * C + c, i * C + (c + 1) % C, (i + 1) * C + (c + 1) % C, (i + 1) * C + c; I.extend([(a, b, d), (a, d, e)])
    n = 25; t = np.linspace(0, 1, n)
    def guide(points, wave):
        """an even curve through the points, with a slow S in it, kept off his head"""
        P = np.array(points, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; q = CubicSpline(s / s[-1], P)(np.linspace(0, 1, 121))
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; q = np.stack([np.interp(t * s[-1], s, q[:, k]) for k in range(3)], 1)
        T = unit(np.gradient(q, axis=0)); O = unit((q - sk.c) * (1, .8, 1)); X = unit(np.cross(T, O)); g = ss(.10, .4, t) * (1 - .4 * ss(.8, 1, t)); w = 2 * np.pi * t * s[-1] / .125 + r(0, 6.3)
        q = q + (g * wave)[:, None] * (X * np.sin(w)[:, None] + O * .5 * np.cos(w)[:, None])
        q = q + (.016 * ss(.74, 1, t) ** 1.5)[:, None] * (O * (1, 0, 1) + (0, .8, 0))       # the tip turns out and up
        q[1:-1] = gaussian_filter1d(q, 1.1, axis=0, mode='nearest')[1:-1]
        return np.array([sk.clear(p, .010) if i > 2 else p for i, p in enumerate(q)]), s[-1]
    def lock(points, wide, high, many=None, wave=.007, kinds=(0, 1, 2), dim=1.):
        """one lock: strips side by side round an oval that swells from the root and runs out in one point"""
        q, long = guide(points, wave); T = unit(np.gradient(q, axis=0)); X = np.zeros((n, 3)); k0 = n // 3
        out = unit((q - sk.c) * (1, .8, 1)); X[k0] = unit(np.cross(T[k0], out[k0]))
        for order in (range(k0 - 1, -1, -1), range(k0 + 1, n)):
            last = X[k0]
            for i in order: last = X[i] = unit(last - T[i] * (last @ T[i]))
        H = np.cross(X, T); H *= np.sign((H[k0] * out[k0]).sum()); swell = (.45 + .55 * ss(0, .28, t)) * (1 - ss(.50, 1.02, t) ** 1.5)
        many = many or int(8 + wide * 320); b0 = len(V)
        for m in range(many):
            face = m < many * .72; x = -1 + 2 * (m + .5) / (many * .72) if face else r(-.9, .9); x = np.clip(x + r(-.08, .08), -.97, .97); y = np.sqrt(1 - x * x) if face else r(-.6, .5)
            off = (X * x * wide + H * y * high) * swell[:, None]; end = r(.97, 1.) if face else r(.86, .97); j = r(0, 6.3); p = q + off + X * (r(.0006, .0016) * np.sin(t * r(6, 12) + j))[:, None]
            # its share of the oval, a little wider than its place, so that the next one closes it
            w = (wide * 2.9 / (many * .72) + .006) * (.12 + .88 * swell / swell.max()) * (1 if many > 4 else .8); nor = unit(X * x * 1.15 + H * max(y, .15)); lie = unit(X * max(y, .3) * wide - H * x * high * (1 if face else 0)); u0, u1 = int(rnd.choice(kinds)) / COLS + .004, 0; u1 = u0 + 1 / COLS - .008
            if rnd.random() < .5: u0, u1 = u1, u0
            far = .70; edge = dim * (1 - .62 * abs(x) ** 1.7) * (1 if face else .55); b = len(V)
            for i in range(n):
                g = min(1., i / (n - 1)); c = np.array([np.interp(g * end, t, p[:, k]) for k in range(3)]); z = min(n - 1, int(round(g * end * (n - 1)))); o = unit(nor[z] * .72 + out[z] * .28)
                for k in (-.5, .5): add(c + lie[z] * k * w[z], unit(o + lie[z] * k * .5) * edge, (u0 + (u1 - u0) * (k + .5), ROWS * (.01 + far * g)), .85 * ss(.15, 1, g))
            for i in range(n - 1): a = b + i * 2; I.extend([(a, a + 2, a + 3), (a, a + 3, a + 1)])
    def calm(p, full):
        """a point of the big side, nearer to his head; from his ears down only sideways, so that the tips hang as low as before"""
        d = p - sk.c; high = d[1] > 0; a = np.arctan2(d[0], d[2]); far = d if high else d * (1, 0, 1); l = np.linalg.norm(far); skin = float(sk.radius(a, np.arcsin(d[1] / l) if high else 0)) + .012
        return p - far / l * max(0, l - skin) * (1 - full)
    for i, (points, wide, high) in enumerate(LEFT + RIGHT):
        w = wide * r(.86, 1.16); many = int(8 + w * 320)
        # the first one, by his eye, lies close already
        if i < len(LEFT): points = [calm(np.array(p), FULL if i else 1) for p in points]; w, high = w * THIN, high * THIN
        lock(points, w, high, many, wave=r(.009, .015)); P = np.array(points); k = np.linspace(0, 1, len(P)) ** .7
        # and one below it, nearer to his head, so that nobody looks through under it
        d = P - sk.c; R_ = np.array([sk.clear(sk.c + v * .01, .014) for v in d]); lock((P + (R_ - P) * (.50 - .15 * k)[:, None])[:-1], wide, high, many=7, dim=.5)
    for turn, down, off, wide in BACK:
        if turn > 40 and off > .05: off *= FULL
        a = np.pi - np.radians(turn); rows = [(PART[1] + np.array([np.sin(a) * .012, 0, np.cos(a) * .012]))]
        for e, k in ((68, .90), (44, 1.05), (20, 1.), (down * .3 + 2, .86), (down * .75, .60)): rows.append(sk.at(a, np.radians(e), off * k)[0])
        rows.append(sk.at(a - np.radians(5), np.radians(down) , off * .75)[0]); rows.append(rows[-1] + np.array([np.sin(a), -.15, np.cos(a)]) * .024); lock(rows, wide, .014)
    for points, wide, high in LOOSE: lock(points, wide, high, many=2, wave=.003, kinds=(5, 6))
    # the band, blue between two gold cords
    b0 = len(V); C = 80; prof = [(-.0150, -.0040, .952), (-.0140, .0078, .956), (-.0115, .0074, .97), (-.004, .0092, .985), (.002, .0078, .975), (.0095, .0086, .97), (.0135, .0076, .956), (.0150, .001, .952)]
    for dy, o, u in prof:
        for c in range(C):
            a = c / C * 2 * np.pi; p, d = sk.at(a, .41 + .195 * np.cos(a), o); p = p + np.array([0, dy, 0]); add(sk.clear(p, o), d + np.array([0, dy * 40, 0]), (abs(2 * c / C - 1), u), 0)
    for i in range(len(prof) - 1):
        for c in range(C):
            a, b, d, e = b0 + i * C + c, b0 + i * C + (c + 1) % C, b0 + (i + 1) * C + (c + 1) % C, b0 + (i + 1) * C + c; I.extend([(a, b, d), (a, d, e)])
    V, N, UV, I, W = np.array(V), np.array(N), np.array(UV), np.array(I), np.clip(np.array(W), 0, 1)
    si = np.zeros((len(V), 4), 'u1'); sw = np.zeros((len(V), 4), 'u1'); si[:, 0] = names.index('head'); si[:, 1] = names.index('hair')
    sw[:, 1] = np.round(W * 255); sw[:, 0] = 255 - sw[:, 1]
    return dict(pos=V, nor=N, uv=UV, si=si, sw=sw, idx=I)
