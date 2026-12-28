"""makes base.bin: the body and the masked head he starts from, on his own bones"""
import sys, numpy as np
import mh, fit, kit
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
import scipy.sparse as sp
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def mixof(mus=.80, ideal=1., mw=.5):
    M = 'macrodetails/'; m = {M + 'asian-male-young': .35, M + 'caucasian-male-young': .65}
    for a, x in (('averagemuscle', 1 - mus), ('maxmuscle', mus)):
        for b, y in (('averageweight', 1 - mw), ('minweight', mw)):
            m[M + f'universal-male-young-{a}-{b}'] = x * y; m[M + f'proportions/male-young-{a}-{b}-idealproportions'] = x * y * ideal
    m.update({'torso/torso-vshape-incr': .5, 'torso/torso-muscle-pectoral-incr': .35, 'torso/torso-muscle-dorsi-incr': .3, '*arms/upperarm-muscle-incr': .35, '*arms/lowerarm-muscle-incr': .35,
              'torso/measure-waist-circ-decr': .3, 'neck/neck-scale-horiz-decr': .45, 'neck/neck-scale-depth-decr': .25, 'nose/nose-scale-depth-decr': .5, 'mouth/mouth-scale-depth-decr': .6})
    return m
HEAD = 1.13
def smooth_sphere(r, ok, sa, se):
    f = np.where(ok, r, 0); g = lambda x: gaussian_filter(x, (se, sa), mode=('nearest', 'wrap')); return g(f) / np.maximum(g(ok.astype(float)), 1e-6)
C = np.array([0, 1.775, .030])
def rays(P, I, a, e):
    """how far the skin is from the middle of the head, in every direction. The furthest crossing counts"""
    d = np.stack([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], -1).reshape(-1, 3); best = np.zeros(len(d))
    for t in I:
        A, B, D = P[t] - C; n = np.cross(B - A, D - A); k = n @ n
        if k < 1e-16: continue
        m = (A + B + D) / 3; r = np.linalg.norm(m); mh_ = m / r; far = min(mh_ @ q / np.linalg.norm(q) for q in (A, B, D)); near = np.where(d @ mh_ > far - .0015)[0]
        if not len(near): continue
        dn = d[near] @ n; t0 = (A @ n) / np.where(np.abs(dn) < 1e-12, 1e-12, dn); p = d[near] * t0[:, None]
        u = np.cross(B - A, p - A) @ n / k; v = np.cross(D - B, p - B) @ n / k; w = np.cross(A - D, p - D) @ n / k
        g = (t0 > 0) & (np.minimum(np.minimum(u, v), w) > -.02); best[near[g]] = np.maximum(best[near[g]], t0[g])
    return best.reshape(a.shape)

def make():
    V, T, F, FT = mh.obj(); X, w, names, rest, src = fit.fit(V, F, mixof(), HEAD, 1.03)
    ears = np.zeros(len(V), bool)
    for z in 'lr':
        i, d = mh.target(f'ears/{z}-ear-wing-incr'); l = np.linalg.norm(d, axis=1); ears[i[l > 0]] = True
    I = mh.tri(F); hd = w[:, names.index('head')] + w[:, names.index('neck_01')]
    # ---- the mask
    sel = (hd[I] > .62).all(1) & ~ears[I].any(1); HI = I[sel]
    na, ne = 240, 150; a = np.linspace(-np.pi, np.pi, na, endpoint=False); e = np.linspace(np.radians(-72), np.radians(90), ne)
    A, E = np.meshgrid(a, e); r = rays(X, HI, A, E); ok = (r > .03) & (r < .215)
    # over the ears the cloth runs straight from edge to edge
    from scipy.ndimage import binary_erosion
    ok = binary_erosion(np.hstack([ok, ok, ok]), iterations=2, border_value=1)[:, na:2 * na] & ok
    if (~ok).any():
        z = np.where(ok, r, r[ok].mean())
        for _ in range(4000):
            m_ = (np.roll(z, 1, 1) + np.roll(z, -1, 1) + np.vstack([z[:1], z[:-1]]) + np.vstack([z[1:], z[-1:]])) / 4; z = np.where(ok, r, m_)
        r = z; ok = r > 0
    fine, wide = smooth_sphere(r, ok, 1.6, 1.6), smooth_sphere(r, ok, 5, 4.5)
    # stretched cloth: it bridges what is hollow and keeps what stands out
    cl = np.maximum(fine, wide * .5 + fine * .5); cl = smooth_sphere(cl, cl > 0, 2.0, 1.8)
    return dict(X=X, w=w, names=names, rest=rest, F=F, FT=FT, T=T, r=cl, a=a, e=e, hd=hd)

def refine(P, F, uv, FT, W, fine):
    """one round of Catmull-Clark; where `fine` is false a face stays as it is and only takes its neighbours' new edge points"""
    fine = np.asarray(fine); n = len(P); E, ef = {}, []
    for k, f in enumerate(F):
        for i in range(4):
            e = tuple(sorted((f[i], f[(i + 1) % 4]))); j = E.setdefault(e, len(E))
            if j == len(ef): ef.append([])
            ef[j].append(k)
    FA = np.array(F); fp = P[FA].mean(1); ea = np.array(list(E)); mid = P[ea].mean(1); border = np.array([len(x) == 1 for x in ef])
    ep = np.array([mid[j] if len(x) == 1 else (mid[j] * 2 + fp[x[0]] + fp[x[1]]) / 4 for j, x in enumerate(ef)])
    val = np.bincount(FA.ravel(), minlength=n); Fs = np.zeros((n, 3)); [np.add.at(Fs, FA[:, i], fp) for i in range(4)]
    Rs = np.zeros((n, 3)); ev = np.zeros(n); [np.add.at(Rs, ea[:, i], mid) for i in (0, 1)]; [np.add.at(ev, ea[:, i], 1) for i in (0, 1)]
    q = P.copy(); m = (val > 0) & (val == ev); k_ = val[m][:, None]; q[m] = (Fs[m] / k_ + 2 * Rs[m] / k_ + (k_ - 3) * P[m]) / k_
    # an edge splits when a fine face touches it
    split = np.array([any(fine[k] for k in x) for x in ef]); pos = list(q); w = list(W); pi = {}
    for j in np.where(split)[0]: pi[j] = len(pos); pos.append(ep[j]); w.append(W[ea[j]].mean(0))
    out, ouv = [], []; T = [tuple(t) for t in uv]
    def t(x): T.append(tuple(x)); return len(T) - 1
    for k, f in enumerate(F):
        g = FT[k]; es = [E[tuple(sorted((f[i], f[(i + 1) % 4])))] for i in range(4)]
        if fine[k]:
            c = len(pos); pos.append(fp[k]); w.append(W[f].mean(0)); tc = t(uv[g].mean(0)); te = [t((uv[g[i]] + uv[g[(i + 1) % 4]]) / 2) for i in range(4)]
            for i in range(4):
                a = (f[i], pi[es[i]], c, pi[es[i - 1]]); b = (g[i], te[i], tc, te[i - 1]); out += [(a[0], a[1], a[2]), (a[0], a[2], a[3])]; ouv += [(b[0], b[1], b[2]), (b[0], b[2], b[3])]
        else:
            a, b = [], []
            for i in range(4):
                a.append(f[i]); b.append(g[i])
                if split[es[i]]: a.append(pi[es[i]]); b.append(t((uv[g[i]] + uv[g[(i + 1) % 4]]) / 2))
            r = 1 if len(a) > 4 and split[es[0]] else 0; a, b = a[r:] + a[:r], b[r:] + b[:r]
            for i in range(1, len(a) - 1): out.append((a[0], a[i], a[i + 1])); ouv.append((b[0], b[i], b[i + 1]))
    return np.array(pos), np.array(out), np.array(T), np.array(ouv), np.array(w)

def skin(m, X):
    """the skin over the points `X`, one corner per place and picture place, in the order base.bin has it"""
    P, I, _, IU, _ = refine(X, m['F2'], m['T'], m['FT2'], np.c_[m['w'], X], m['fine']); key = np.unique(np.stack([I.ravel(), IU.ravel()], 1), axis=0); return P[key[:, 0]]

def body(m, info, old):
    """neck to toes, without what the dhoti hides, with the bones and shares the first body had there"""
    X, w, names, F, FT, hd = (m[k] for k in ('X', 'w', 'names', 'F', 'FT', 'hd')); T = m['T']
    g = lambda *k: w[:, [i for i, n in enumerate(names) if n.startswith(k)]].sum(1)
    handw, footw = g('hand', 'index', 'middle', 'ring', 'pinky', 'thumb'), g('foot', 'ball'); arm = handw + g('lowerarm', 'upperarm')
    head = w[:, names.index('head')]
    keep = [k for k, f in enumerate(F) if head[f].max() < .75 and not (X[f, 1].max() < 1.075 and X[f, 1].min() > .60 and arm[f].max() < .3)]
    F2, FT2 = [F[k] for k in keep], [FT[k] for k in keep]
    fine = [handw[f].mean() < .35 and footw[f].mean() < .5 and X[f, 1].mean() > .1 for f in F2]
    m.update(F2=F2, FT2=FT2, fine=fine)
    P, I, UV, IU, W = refine(X, F2, T, FT2, np.c_[w, X], fine); W = W[:, :len(names)]
    # weights: from the first body, whose joints were tuned in every pose; the hand and its fingers from here
    N2 = info['names']; op = old['pos']; ow = np.zeros((len(op), len(N2))); np.add.at(ow, (np.arange(len(op))[:, None], old['si']), old['sw'] / 255.); on = kit.normals(op, old['idx'])
    nn = kit.normals(P, I); q = P.copy(); gg = lambda *k: W[:, [i for i, n in enumerate(names) if n.startswith(k)]].sum(1)
    H = gg('hand', 'index', 'middle', 'ring', 'pinky', 'thumb'); A = H + gg('lowerarm', 'upperarm'); r = m['rest']; onarm = ss(.3, .7, A)
    y = np.interp(q[:, 1], [.6, r['handL'][1], r['foreL'][1], 1.515, 2], [.56, .875, 1.185, 1.515, 2]); q[:, 1] += (y - q[:, 1]) * onarm
    names2 = np.array(N2); isarm = ow[:, [n[:-1] in ('up', 'fore', 'tw', 'hand', 'upS') or n[0] in 'ft' and n[1:2].isdigit() for n in N2]].sum(1)
    tr = cKDTree(np.c_[op, on * .05, isarm * .06]); d, i = tr.query(np.c_[q, nn * .05, onarm * .06], k=10); k = 1 / (d + .004)**2; k /= k.sum(1, keepdims=True); O = (ow[i] * k[..., None]).sum(1)
    mine = np.zeros_like(O)
    for j, n in enumerate(names):
        e = n[-1].upper(); f = {'index': 0, 'middle': 1, 'ring': 2, 'pinky': 3}.get(n.split('_')[0]); t = 'hand' + e if n.startswith('hand') else f't{n[7]}{e}' if n.startswith('thumb') else None if f is None else f'f{f}{int(n.split("_")[1]) - 1}{e}'
        if t: mine[:, N2.index(t)] = W[:, j]
    fo = [j for j, n in enumerate(N2) if n[:-1] in ('hand', 't1', 't2', 't3') or n[0] == 'f' and n[1].isdigit()]
    h = ss(.0, .6, H)[:, None]; O2 = O.copy(); O2[:, fo] = 0; O2 /= np.maximum(O2.sum(1, keepdims=True), 1e-6); near = (H > .02)
    O[near] = (O2 * (1 - H[:, None]) + mine)[near]; far = ~near & (A > .5); O[far] = O2[far]
    O /= O.sum(1, keepdims=True)
    # even them out along the skin
    ed = np.unique(np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1), axis=0); n = len(P); M = sp.coo_matrix((np.ones(len(ed) * 2), (np.r_[ed[:, 0], ed[:, 1]], np.r_[ed[:, 1], ed[:, 0]])), (n, n)).tocsr()
    D = sp.diags(1 / np.maximum(M.sum(1).A1 if hasattr(M.sum(1), 'A1') else np.asarray(M.sum(1)).ravel(), 1)); M = D @ M
    for _ in range(5): O = np.where(H[:, None] > .5, O, O * .4 + (M @ O) * .6)
    # one corner per place and picture place
    key, inv = np.unique(np.stack([I.ravel(), IU.ravel()], 1), axis=0, return_inverse=True); inv = inv.ravel(); idx = inv.reshape(-1, 3)
    nor = kit.normals(P, I); u = UV[key[:, 1]]; u = np.c_[u[:, 0], 1 - u[:, 1]]
    lo, hi = u.min(0), u.max(0); u = .004 + (u - lo) / (hi - lo) * .992; print('uv box', lo, hi)
    return pack(P[key[:, 0]], nor[key[:, 0]], u, O[key[:, 0]], idx)

def pack(P, N_, uv, O, idx, **more):
    o = np.argsort(-O, 1)[:, :4]; v = np.take_along_axis(O, o, 1); v[v < .01] = 0; v /= v.sum(1, keepdims=True); b = np.floor(v * 255).astype(int); b[:, 0] += 255 - b.sum(1)
    return dict(pos=P, nor=N_, uv=uv, si=o.astype('u1'), sw=b.astype('u1'), idx=idx, **more)

def mask(m, info):
    """the mask: a grid drawn over the face, finer in front, that ends round the neck"""
    na, ne = 104, 56; u = np.linspace(-1, 1, na + 1); a = np.pi * (u * .62 + .38 * u**3); r, ga, ge = m['r'], m['a'], m['e']
    from scipy.interpolate import RegularGridInterpolator
    f = RegularGridInterpolator((ge, np.r_[ga, np.pi]), np.c_[r, r[:, :1]], bounds_error=False, fill_value=None)
    es = np.linspace(np.radians(-70), np.radians(20), 400); P = np.zeros((ne, na + 1, 3)); UV = np.zeros((ne, na + 1, 2))
    for j, x in enumerate(a):
        rr = f(np.c_[es, np.full(400, x)]); y = C[1] + rr * np.sin(es); lo = es[np.where(y < 1.626 + .034 * (1 - np.cos(x)) / 2)[0]]; e0 = lo.max() if len(lo) else es[0]
        t = np.linspace(0, 1, ne); e = e0 + (np.pi / 2 - e0) * t; R = f(np.c_[e, np.full(ne, x)]) + .0022
        P[:, j] = C + R[:, None] * np.stack([np.sin(x) * np.cos(e), np.sin(e), np.cos(x) * np.cos(e)], -1); UV[:, j] = np.c_[.01 + .98 * (np.full(ne, u[j]) + 1) / 2, 1 - (.01 + .98 * t)]
    P[-1] = P[-1].mean(0); P[:, -1] = P[:, 0]; G = np.arange(ne * (na + 1)).reshape(ne, na + 1); A, B, D, E = G[:-1, :-1], G[:-1, 1:], G[1:, 1:], G[1:, :-1]
    I = np.concatenate([np.stack([A, B, D], -1).reshape(-1, 3), np.stack([A, D, E], -1).reshape(-1, 3)]); Q = P.reshape(-1, 3)
    N2 = info['names']; O = np.zeros((len(Q), len(N2))); y = Q[:, 1]; hw = ss(1.638, 1.70, y + .25 * np.clip(Q[:, 2] - .03, 0, .1)); O[:, N2.index('head')] = hw; O[:, N2.index('neck')] = 1 - hw
    n = kit.normals(Q, I); face = np.c_[Q[:, 0], Q[:, 1], (n[:, 2] > -.1) & (Q[:, 2] > .05)].astype('f4')
    return pack(Q, n, UV.reshape(-1, 2), O, I, face=face)

if __name__ == '__main__':
    m = make(); info, old = kit.load(sys.argv[1]); info['rest'].update({k: [round(float(x), 4) for x in v] for k, v in m['rest'].items()})
    parts = dict(mask=mask(m, info), body=body(m, info, old['body'])); kit.save('base.bin', info, parts); print({k: (len(p['pos']), len(p['idx'])) for k, p in parts.items()})
