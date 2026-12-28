"""makes arms.npz: how his skin has to move, on top of what his bones do, when an arm is raised or bent. For each of the
poses in joints.json the body is laid out afresh from how it was modelled, and what the bones alone get wrong is kept"""
import json, sys, numpy as np, scipy.sparse as sp
import mh, fit, kit, muscle, person
ss = person.ss
POSES = ('side', 'front', 'up', 'bend')

def spread(info, q):
    """the shares of shoulder cap and upper arm as suit.base.ts lays them out again, dense"""
    names = info['names']; W = np.zeros((len(q['pos']), len(names))); np.add.at(W, (np.arange(len(W))[:, None], q['si']), q['sw'] / 255.)
    for e in 'LR':
        c, h, f = (names.index(k + e) for k in ('delt', 'upS', 'up')); a, b = np.array(info['rest']['up' + e]), np.array(info['rest']['fore' + e]); d = b - a
        t = (q['pos'] - a) @ d / (d @ d); s = W[:, [c, h, f]].sum(1); near = t < .36; k = np.where(near, ss(-.12, .36, t), np.clip((t - .36) / .52, 0, 1))
        W[:, c] = np.where(near, s * (1 - k), 0); W[:, h] = np.where(near, s * k, s * (1 - k)); W[:, f] = np.where(near, 0, s * k)
    return W

def turned(info, W, P, pose):
    """where the bones alone take each point, and how they turn it"""
    M = np.zeros((len(P), 3, 3)); T = np.zeros((len(P), 3)); from_ = np.ones(len(P))
    for k, v in pose.items():
        w = W[:, info['names'].index(k)]; R = fit.qrot(np.broadcast_to(np.array(v[3:]), (3, 4)), np.eye(3)).T; M += w[:, None, None] * R; T += w[:, None] * (np.array(v[:3]) - R @ np.array(info['rest'][k])); from_ -= w
    M += from_[:, None, None] * np.eye(3); return (M @ P[..., None])[..., 0] + T, M

def make():
    info, parts = kit.load('base.bin'); b = parts['body']; P = b['pos']; W = spread(info, b); joints = json.load(open('joints.json')); m = person.make(); person.body(m, info, b)
    print('off base.bin by', np.abs(person.skin(m, m['X']) - P).max())
    names = info['names']; hand = W[:, [i for i, n in enumerate(names) if n[:-1] == 'hand' or n[0] in 'ft' and n[1:2].isdigit()]].sum(1)
    _, inv = np.unique(np.round(P / 1e-4).astype(int), axis=0, return_inverse=True); inv = inv.ravel(); n = inv.max() + 1; I = inv[b['idx']]; ed = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); ed = np.r_[ed, ed[:, ::-1]]
    A = sp.coo_matrix((np.ones(len(ed)), ed.T), (n, n)).tocsr(); A.data[:] = 1; A = sp.diags(1 / np.asarray(A.sum(1)).ravel()) @ A; one = np.zeros(n, int); one[inv] = np.arange(len(P))
    V, T, F, FT = mh.obj(); out = {}; still = kit.normals(P, b['idx']); ribs = 1 - W[:, [i for i, x in enumerate(names) if x[:-1] in ('delt', 'upS', 'up', 'fore', 'tw', 'hand')]].sum(1)
    for k in POSES:
        want = person.skin(m, fit.fit(V, F, person.mixof(), person.HEAD, 1.03, joints[k])[0]); have, M = turned(info, W, P, joints[k])
        d = want - have; G = M.transpose(0, 2, 1) @ M + .03 * np.eye(3); d = np.linalg.solve(G, (M.transpose(0, 2, 1) @ d[..., None]))[..., 0]
        d *= (1 - ss(.02, .35, hand))[:, None] * (1 - ss(1.56, 1.60, P[:, 1]))[:, None]
        d *= (1 - ss(.35, .85, ribs) * (1 - ss(*((1.33, 1.48) if k == 'up' else (1.36, 1.50)), P[:, 1])))[:, None]; x = d[one]     # his side stretches, it does not swell
       
        pit = np.exp(-((np.abs(P[one]) - (.165, 1.43, 0)) / (.055, .085, .11))**2 @ np.ones(3))[:, None]
        for _ in range(3): x = x * .5 + (A @ x) * .5
        # the fold of the armpit: one hollow, not a step
        Y = turned(info, W, P + x[inv], joints[k])[0][one]; Z = Y.copy()
        for _ in range(40): Z = Z + ((A @ Z) - Z) * pit * .7
        x = x + np.linalg.solve(G[one], (M[one].transpose(0, 2, 1) @ (Z - Y)[..., None]))[..., 0]
        out[k] = x[inv] + muscle.tight(k, P, still, info, W); way = kit.normals(turned(info, W, P + out[k], joints[k])[0], b['idx'], same=P); a = np.linalg.solve(G, (M.transpose(0, 2, 1) @ way[..., None]))[..., 0]; a /= np.linalg.norm(a, axis=1)[:, None]; f = ss(3e-4, 4e-3, np.linalg.norm(out[k], axis=1))[:, None]; out[k + '_n'] = (a - still) * f; print(k, 'moves up to', np.linalg.norm(x, axis=1).max().round(3), (np.linalg.norm(out[k], axis=1) > 4e-4).sum())
    return out

if __name__ == '__main__': np.savez_compressed('arms.npz', **{k: v.astype('f4') for k, v in make().items()})
