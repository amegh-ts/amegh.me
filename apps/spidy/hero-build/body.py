"""the body under the suit, and the gold on it"""
import numpy as np, kit
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
g = lambda d2, s: np.exp(-d2 / (2 * s * s))

def shape(info, p):
    """the model he comes from is narrow in the shoulders and stringy in the arms: a lean acrobat instead"""
    q = p['pos'].copy(); n = kit.normals(q, p['idx']); x, y, z = q.T; ax, s = np.abs(x), np.sign(x)
    arm = (ax > .15) & (y < 1.47)
    t = 1.515 - y; cx = np.where(arm, ax - .215, 0)
    d = np.zeros(len(q))
    d += .013 * g((ax - .235)**2 + 1.3 * (y - 1.495)**2 + z * z * .5, .045)          # cap of the shoulder
    d += .008 * g((ax - .13)**2 * .4 + (y - 1.40)**2 + (z + .06)**2 * .5, .05) * ~arm   # back, under the arm
    d += .006 * g((ax - .075)**2 + 1.5 * (y - 1.435)**2 + (z - .15)**2, .04) * ~arm      # chest
    d += .009 * g((y - 1.17)**2, .06) * ~arm * (y > 1.05)                             # a waist less pinched
    d += arm * (.0065 * g((t - .16)**2, .07) + .0055 * g((t - .42)**2, .055))           # arm and forearm
    d += .0060 * g((ax - .06)**2 + 1.4 * (y - 1.585)**2 + (z + .02)**2, .035)            # neck into shoulder
    leg = y < .7
    d += leg * .004 * g((y - .36)**2, .07) * (z < 0)                                      # calf
    # ridges of the belly, and the line down its middle
    front = ss(.0, .6, n[:, 2]) * ~arm * (y > 1.08) * (y < 1.38)
    d += front * .0022 * (np.cos((y - 1.10) / .062 * 2 * np.pi) * .5) * ss(.085, .06, ax) - front * .0028 * g(ax**2, .007)
    q += n * d[:, None]
    p = dict(p); p['pos'] = q; p['nor'] = kit.normals(q, p['idx']); return p

def ring(V, N, I, UV, c, ax, bz, prof, seg, tilt=0.):
    """a turned band round something oval"""
    b = len(V); k = len(prof)
    for i in range(seg):
        a = i / seg * 2 * np.pi; ca, sa = np.cos(a), np.sin(a)
        for r, y in prof: V.append((c[0] + ca * (ax + r), c[1] + y + tilt * ca, c[2] + sa * (bz + r))); UV.append((0, 0))
    for i in range(seg):
        for j in range(k):
            A, B, C, D = b + i * k + j, b + i * k + (j + 1) % k, b + (i + 1) % seg * k + (j + 1) % k, b + (i + 1) % seg * k + j
            I.extend([(A, B, C), (A, C, D)])

round_ = lambda r, n=8, o=0., y=0.: [(o + r * np.cos(k / n * 2 * np.pi), y + r * np.sin(k / n * 2 * np.pi)) for k in range(n)]

def gold(info, body):
    """a broad armlet with a crest above each elbow, and three anklets on each foot"""
    q = body['pos']; m = (np.abs(q[:, 1] - .139) < .018) & (q[:, 0] > 0) & (q[:, 0] < .2); lo, hi = q[m].min(0), q[m].max(0)
    AX = ((lo[0] + hi[0]) / 2, (hi[0] - lo[0]) / 2 + .003, (lo[2] + hi[2]) / 2, (hi[2] - lo[2]) / 2 + .003)
    names = info['names']; V, I, UV, B = [], [], [], []
    def mark(weights): B.extend([weights] * (len(V) - len(B)))
    for e, s in (('L', 1), ('R', -1)):
        c = (s * .2125, 1.315, -.002)
        ring(V, None, I, UV, c, .0475, .0525, [(-.004, -.017), (.0035, -.018), (.0052, -.013), (.0030, -.009), (.0046, 0), (.0030, .009), (.0052, .013), (.0035, .018), (-.004, .017)], 40); mark({'upS' + e: .5, 'up' + e: .5})
        for y in (-.024, .024): ring(V, None, I, UV, (c[0], c[1] + y, c[2]), .0470, .0520, round_(.0034, 7, .0022), 40); mark({'upS' + e: .5, 'up' + e: .5})
        # the crest: a leaf standing on the band, outside
        b = len(V); R, C = 7, 7
        for i in range(R):
            t = i / (R - 1); w = .017 * np.sin(np.pi * (.28 + .72 * t))**.8 if i < R - 1 else 0
            for j in range(C):
                u = j / (C - 1) * 2 - 1; V.append((c[0] + s * (.0475 + .0065 + .0035 * (1 - u * u) - .001 * t), c[1] + .012 + .046 * t, c[2] + u * w)); UV.append((0, 0))
        for i in range(R - 1):
            for j in range(C - 1):
                A = b + i * C + j; q = (A, A + 1, A + C + 1, A + C); q = q if s < 0 else q[::-1]; I.extend([(q[0], q[1], q[2]), (q[0], q[2], q[3])])
        mark({'upS' + e: .6, 'up' + e: .4})
        for y, r in ((.128, .0042), (.139, .0062), (.151, .0042)):
            ring(V, None, I, UV, (s * AX[0], y, AX[2]), AX[1], AX[3], round_(r, 8, r * .6), 40, .0); mark({'shin' + e: 1.})
    V, I = np.array(V), np.array(I); n = kit.normals(V, I)
    si, sw = np.zeros((len(V), 4), 'u1'), np.zeros((len(V), 4), 'u1')
    for i, w in enumerate(B):
        for j, (k, x) in enumerate(w.items()): si[i, j] = names.index(k); sw[i, j] = round(x * 255)
        sw[i, 0] = 255 - int(sw[i, 1:].astype(int).sum())
    # rings are drawn from outside only: turn those that came out inside out
    return dict(pos=V, nor=n, uv=np.zeros((len(V), 2)), si=si, sw=sw, idx=I)
