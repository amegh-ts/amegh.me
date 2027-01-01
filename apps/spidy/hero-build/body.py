"""the gold on his arms and ankles"""
import numpy as np, kit
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
g = lambda d2, s: np.exp(-d2 / (2 * s * s))

def sit(p):
    """his head, closer to his shoulders and with a shorter jaw than the body he was modelled on"""
    q = p.copy(); k = np.clip((p[:, 1] - 1.575) / .185, 0, 1); q[:, 1] -= .045 * (k * .5 + ss(0, 1, k) * .5); q[:, 0] *= 1 + .05 * ss(1.62, 1.76, p[:, 1]); return q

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

def round_the(body, info, y, side, bones):
    """middle and half widths of a limb at a height"""
    names = np.array(info['names']); q = body['pos']; own = np.isin(names[body['si'][np.arange(len(q)), body['sw'].argmax(1)]], [k + side for k in bones])
    m = own & (np.abs(q[:, 1] - y) < .012); lo, hi = q[m].min(0), q[m].max(0); return (lo + hi) / 2, (hi - lo) / 2

POSES = ('side', 'front', 'up', 'bend')
def flesh(p, moves, turns=None):
    """what a part does over his joints, for kit.save: the points that move, how far in each pose, and how the skin faces"""
    at = np.where(np.max([np.linalg.norm(m, axis=1) for m in moves], axis=0) > 4e-4)[0]
    if turns is None: still = kit.normals(p['pos'], p['idx']); turns = [kit.normals(p['pos'] + m, p['idx'], same=p['pos']) - still for m in moves]
    p['flesh'] = at, [m[at] for m in moves], [t[at] for t in turns]

def follow(p, body, moves):
    """the same for something worn on the skin: it goes with the skin next to it"""
    from scipy.spatial import cKDTree
    d, i = cKDTree(body['pos']).query(p['pos'], k=12); w = 1 / (d + .004)**2; w /= w.sum(1, keepdims=True); flesh(p, [(m[i] * w[..., None]).sum(1) for m in moves])

def gold(info, body):
    """two rolled rings with a cord between them above each elbow, and a broad cuff of rings on each ankle"""
    names = info['names']; V, I, UV, B = [], [], [], []
    def mark(weights): B.extend([weights] * (len(V) - len(B)))
    for e in 'LR':
        for y, r in ((1.333, .0085), (1.319, .0055), (1.291, .0055), (1.277, .0085)):
            c, h = round_the(body, info, y, e, ('up', 'upS', 'delt')); ring(V, None, I, UV, (c[0], y, c[2]), h[0] + .001, h[2] + .001, round_(r, 10, r * .55), 44); mark({'upS' + e: .4, 'up' + e: .6})
        c, h = round_the(body, info, .135, e, ('shin', 'foot'))
        ring(V, None, I, UV, (c[0], .137, c[2]), h[0] + .003, h[2] + .003, [(-.006, -.030), (.004, -.031), (.0045, 0), (.004, .031), (-.006, .030)], 44); mark({'shin' + e: 1.})
        for y, r in ((.108, .0060), (.122, .0042), (.137, .0056), (.152, .0042), (.166, .0060)):
            ring(V, None, I, UV, (c[0], y, c[2]), h[0] + .004, h[2] + .004, round_(r, 8, r * .6), 44); mark({'shin' + e: 1.})
    V, I = np.array(V), np.array(I); n = kit.normals(V, I)
    si, sw = np.zeros((len(V), 4), 'u1'), np.zeros((len(V), 4), 'u1')
    for i, w in enumerate(B):
        for j, (k, x) in enumerate(w.items()): si[i, j] = names.index(k); sw[i, j] = round(x * 255)
        sw[i, 0] = 255 - int(sw[i, 1:].astype(int).sum())
    return dict(pos=V, nor=n, uv=np.zeros((len(V), 2)), si=si, sw=sw, idx=I)
