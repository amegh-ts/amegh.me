"""the MakeHuman body laid onto his own skeleton, standing as his bones rest: arms straight down, palms forward"""
import sys, json, numpy as np
import mh, kit
UA, FA = .31, .292
N = lambda v: v / np.linalg.norm(v)
def frame(ax, sec):
    y = N(ax); x = N(sec - y * (sec @ y)); return np.c_[x, y, np.cross(x, y)]
def quat(R):
    from scipy.spatial.transform import Rotation as Ro
    return Ro.from_matrix(R).as_quat()          # x y z w
def qmul(a, b):
    ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw*bx+ax*bw+ay*bz-az*by, aw*by-ax*bz+ay*bw+az*bx, aw*bz+ax*by-ay*bx+az*bw, aw*bw-ax*bx-ay*by-az*bz], -1)
def qrot(q, v):
    t = 2 * np.cross(q[..., :3], v); return v + q[..., 3:] * t + np.cross(q[..., :3], t)

def between(a, b):
    a, b = N(a), N(b); c = np.cross(a, b); return N(np.r_[c, 1 + a @ b])

def posed(pose, names, w, H, A, P, Qs, Cs):
    """takes his arms from hanging down to where `pose` has them: {bone: [x, y, z, qx, qy, qz, qw]}. Done in one go from how
    the body was modelled, arms half out, so that its shoulders keep their muscle"""
    down = np.array([0, -1., 0])
    def put(j, m, q, at, to): Cs[m, j] = qrot(q, Cs[m, j] - at) + to; Qs[m, j] = qmul(q, Qs[m, j])
    def about(q, angle):                                # q, turned about his arm's own length by an angle that grows along it
        h = angle / 2; return qmul(np.broadcast_to(q, (len(h), 4)), np.stack([0 * h, np.sin(h), 0 * h, np.cos(h)], 1))
    turn = lambda q: np.arctan2(np.sin(2 * np.arctan2(q[1], q[3])), np.cos(2 * np.arctan2(q[1], q[3])))
    inv = lambda q: q * [-1, -1, -1, 1]
    y = (Cs * w[..., None]).sum(1)[:, 1]; w = w.copy(); ribs = [names.index(k) for k in ('spine_01', 'spine_02', 'spine_03')]
    for e, s in (('l', 1), ('r', -1)):
        # his ribs stay where they are: less of the arm and the collarbone the lower down his side
        u, c = names.index('upperarm_' + e), names.index('clavicle_' + e); low = 1 - np.clip((y - 1.28) / .20, 0, 1); on = w[:, u] < .55
        for j, k in ((u, .85), (c, .95)): gone = w[:, j] * low * k * on; w[:, j] -= gone; w[np.arange(len(w)), np.array(ribs)[w[:, ribs].argmax(1)]] += gone
        g = {k: (np.array(pose[k + e.upper()][:3]), np.array(pose[k + e.upper()][3:])) for k in ('up', 'fore', 'hand')}; side = np.array([s, 0, 0.])
        j = names.index('clavicle_' + e); m = w[:, j] > 0; S, C = A['upperarm_' + e], H['clavicle_' + e]; put(j, m, np.broadcast_to(between(S - C, g['up'][0] - C), (m.sum(), 4)), C, C)
        q = g['up'][1]; to = qrot(q, down); swing = qmul(between(side, to), between(down, side)); a = turn(qmul(inv(swing), q))
        j = names.index('upperarm_' + e); m = w[:, j] > 0; u = np.clip((S[1] - Cs[m, j, 1]) / UA, 0, 1); put(j, m, about(swing, a * u), S, g['up'][0])
        q = g['fore'][1]; a = turn(qmul(inv(q), g['hand'][1])); j = names.index('lowerarm_' + e); m = w[:, j] > 0; L = A['lowerarm_' + e]; u = np.clip((L[1] - Cs[m, j, 1]) / FA, 0, 1); put(j, m, about(q, a * u), L, g['fore'][0])
        for j, n in enumerate(names):
            if n.endswith('_' + e) and n.startswith(('hand', 'index', 'middle', 'ring', 'pinky', 'thumb')): m = w[:, j] > 0; put(j, m, np.broadcast_to(g['hand'][1], (m.sum(), 4)), A['hand_' + e], g['hand'][0])
    return w

def fit(V, F, mix, headk=1.07, handk=1.0, pose=None):
    P = mh.person(V, mix); b = np.unique(np.concatenate(F)); y0 = P[b, 1].min(); k = 1.95 / (P[b, 1].max() - y0)
    P = (P - [0, y0, 0]) * k - [0, .046, 0]
    J = {n: P[i].mean(0) for n, i in mh.joints().items()}
    rig = json.load(open(mh.D + 'rigs/standard/rig.game_engine.json')); rig = rig.get('bones', rig)
    W = json.load(open(mh.D + 'rigs/standard/weights.game_engine.json'))['weights']; names = [n for n in rig if n != 'Root']
    def at(e):
        if e.get('cube_name'): return J[e['cube_name']]
        i = e.get('vertex_index', e.get('vertex_indices')); return P[np.atleast_1d(i)].mean(0)
    H = {n: at(rig[n]['head']) for n in names}; T = {n: at(rig[n]['tail']) for n in names}
    w = np.zeros((len(P), len(names)))
    for j, n in enumerate(names):
        for i, x in W[n]: w[i, j] = x
    w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
    X = np.zeros_like(P); rest = {}
    # per bone: where its joint goes, how it turns, a twist that grows along it, and how much longer it gets
    A, R, K, Tw = {}, {}, {}, {}
    I3 = np.eye(3)
    for n in names: A[n], R[n], K[n], Tw[n] = H[n].copy(), I3, 1., 0.
    for e, s in (('l', 1), ('r', -1)):
        E = e.upper(); X_ = np.array([-s, 0., 0.]) ; D = np.array([0, -1., 0])
        S, El, Wr = H['upperarm_' + e], H['lowerarm_' + e], H['hand_' + e]
        hinge = N(np.cross(El - S, Wr - El)); 
        S2 = np.array([s * .215, 1.515, 0]); E2 = S2 + D * UA; W2 = E2 + D * FA
        # bent elbow: its hinge lies across him, so that it folds forward
        tgt = lambda sec: frame(D, sec)
        hx = np.array([-1., 0, 0])
        Ru = tgt(hx) @ frame(El - S, hinge).T; Rf = tgt(hx) @ frame(Wr - El, hinge).T
        kn = H['pinky_01_' + e] - H['index_01_' + e]
        mid = H['middle_01_' + e] - Wr
        Rh = tgt(X_) @ frame(mid, kn).T
        # the swing alone, without the twist, is what the shoulder end does
        def swing(a, b):
            v = np.cross(a, b); c = a @ b; M = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return I3 + M + M @ M / (1 + c)
        def ang(Rel):  # twist about -y
            return np.arctan2(Rel[0, 2] - Rel[2, 0], Rel[0, 0] + Rel[2, 2])
        Us = swing(N(El - S), D); th = ang(Ru @ Us.T)
        tf = ang(Rh @ Rf.T) if True else 0
        A['upperarm_' + e], R['upperarm_' + e], K['upperarm_' + e], Tw['upperarm_' + e] = S2, Us, UA / np.linalg.norm(El - S), th
        A['lowerarm_' + e], R['lowerarm_' + e], K['lowerarm_' + e], Tw['lowerarm_' + e] = E2, Rf, FA / np.linalg.norm(Wr - El), tf
        A['hand_' + e], R['hand_' + e] = W2, Rh
        print(e, 'twists', np.degrees([th, tf]).round())
        A['clavicle_' + e] = H['clavicle_' + e]
        for f, o in (('index', 0), ('middle', 1), ('ring', 2), ('pinky', 3)):
            p = W2 + Rh @ (H[f'{f}_01_{e}'] - Wr) * handk
            for i in range(3):
                n = f'{f}_0{i+1}_{e}'; d = T[n] - H[n]
                h = N(np.cross(T[f'{f}_01_{e}'] - H[f'{f}_01_{e}'], T[f'{f}_03_{e}'] - H[f'{f}_03_{e}']))
                to = N(np.array([s * (1.35 - o) * .015, -1, .02]))
                R[n] = frame(to, hx) @ frame(d, h * np.sign((Rh @ h) @ hx)).T; A[n] = p; rest[f'f{o}{i}{E}'] = p; p = p + to * np.linalg.norm(d) * handk
        for i in range(3):
            n = f'thumb_0{i+1}_{e}'; A[n] = W2 + Rh @ (H[n] - Wr) * handk; R[n] = Rh; rest[f't{i+1}{E}'] = A[n]
        # legs
        Hp, Kn, An = H['thigh_' + e], H['calf_' + e], H['foot_' + e]
        a2, k2, n2 = np.array([s * .105, 1.01, 0]), np.array([s * .105, .52, 0]), np.array([s * .105, .04, 0])
        fw = np.array([0, 0, 1.]); toe = T['foot_' + e] - An; toe[1] = 0
        # the knees of the source look a little outward: turn them to the front
        out = N(np.array([Kn[0] - Hp[0], 0, .9]) )
        A['thigh_' + e], R['thigh_' + e], K['thigh_' + e] = a2, swing(N(Kn - Hp), D), .49 / np.linalg.norm(Kn - Hp)
        A['calf_' + e], R['calf_' + e], K['calf_' + e] = k2, swing(N(An - Kn), D), .48 / np.linalg.norm(An - Kn)
        yaw = np.arctan2(toe[0], toe[2]) - s * .06; c, z = np.cos(-yaw), np.sin(-yaw)
        A['foot_' + e] = n2; R['foot_' + e] = np.array([[c, 0, z], [0, 1, 0], [-z, 0, c]]); A['ball_' + e] = n2 + R['foot_' + e] @ (H['ball_' + e] - An); R['ball_' + e] = R['foot_' + e]
        rest[f'hand{E}'], rest[f'fore{E}'], rest[f'tw{E}'] = W2, E2, E2 + D * FA * .5
    # quaternions, blended the short way round; every bone moves the point on its own first
    q = np.zeros((len(P), 4)); q0 = None; base = np.zeros((len(P), 4)); base[:, 3] = 1; Y = np.zeros((len(P), 3)); src = np.zeros((len(P), 3)); dst = np.zeros((len(P), 3))
    pre = P.copy()
    order = np.argsort(-w, 1)
    Qs = np.zeros((len(P), len(names), 4)); Cs = np.zeros((len(P), len(names), 3))
    for j, n in enumerate(names):
        m = w[:, j] > 0
        if not m.any(): continue
        ax = N(T[n] - H[n]) if 'hand' not in n else np.array([0, 1., 0]); L = np.linalg.norm(T[n] - H[n])
        if n[:-2] in ('upperarm', 'lowerarm', 'thigh', 'calf'):
            c = {'upperarm': 'lowerarm', 'lowerarm': 'hand', 'thigh': 'calf', 'calf': 'foot'}[n[:-2]] + n[-2:]; ax = N(H[c] - H[n]); L = np.linalg.norm(H[c] - H[n])
        d = P[m] - H[n]; t = d @ ax
        d = d + np.outer(np.clip(t, 0, L) * (K[n] - 1), ax)
        hk = handk if any(x in n for x in ('hand', 'index', 'middle', 'ring', 'pinky', 'thumb')) else 1
        d = d * hk
        qn = np.broadcast_to(quat(R[n]), (m.sum(), 4))
        if Tw[n]:
            u = np.clip(t / L, 0, 1); u = u * u * (3 - 2 * u) if 'upper' in n else u; h = Tw[n] * u / 2
            qn = qmul(np.stack([0 * h, np.sin(h), 0 * h, np.cos(h)], 1), qn)
        Qs[m, j] = qn; Cs[m, j] = qrot(qn, d) + A[n]
    # clavicle follows the shoulder it carries
    for e in 'lr':
        j = names.index('clavicle_' + e); m = w[:, j] > 0; S = H['upperarm_' + e]; u = np.clip(np.abs(P[m, 0]) / abs(S[0]), 0, 1)[:, None]
        Cs[m, j] += u * (A['upperarm_' + e] - S)
    if pose: w = posed(pose, names, w, H, A, P, Qs, Cs)
    ref = Qs[np.arange(len(P)), order[:, 0]]
    # blending places alone pinches; correct with the blended turn about the blended centre
    sg = np.sign((Qs * ref[:, None]).sum(2)); sg[sg == 0] = 1; q = (Qs * (w * sg)[..., None]).sum(1); q /= np.linalg.norm(q, axis=1)[:, None] + 1e-12
    X = (Cs * w[..., None]).sum(1)
    # dual quaternion translation: t_i = place - turn * p
    td = np.zeros((len(P), 4))
    for j in range(len(names)):
        m = w[:, j] > 0
        if not m.any(): continue
        t = Cs[m, j] - qrot(Qs[m, j], P[m]); td[m] += (w[m, j] * sg[m, j])[:, None] * .5 * qmul(np.c_[t, 0 * t[:, 0]], Qs[m, j])
    qn = (Qs * (w * sg)[..., None]).sum(1); l = np.linalg.norm(qn, axis=1)[:, None] + 1e-12; qn /= l; td /= l
    conj = qn * [-1, -1, -1, 1]; t = 2 * qmul(td, conj)[:, :3]; X = qrot(qn, P) + t
    # a slightly larger head, grown from the nape
    c = np.array([0, 1.60, 0]); hw = np.clip((X[:, 1] - 1.60) / .09, 0, 1); hw = hw * hw * (3 - 2 * hw); hw[np.abs(X[:, 0]) > .15] = 0
    X = X + (X - c) * (hw * (headk - 1))[:, None]
    return X, w, names, rest, P
