"""reads and writes hero.bin: a JSON head, then every part with its bone weights"""
import json, struct
import numpy as np

def load(path):
    d = open(path, 'rb').read()
    n = struct.unpack('<I', d[:4])[0]
    head = json.loads(d[4:4 + n])
    b = 4 + n
    parts = {}
    for k, p in head['parts'].items():
        g = lambda o, t, w: np.frombuffer(d, t, p['n'] * w, b + p[o]).reshape(-1, w)
        parts[k] = dict(
            pos=g('p', '<i2', 3) / 15000, nor=g('nr', 'i1', 4)[:, :3] / 127, uv=g('uv', '<u2', 2) / 65535,
            si=g('si', 'u1', 4).copy(), sw=g('sw', 'u1', 4).copy(),
            idx=np.frombuffer(d, '<u2', p['m'], b + p['i']).reshape(-1, 3).astype(int),
            **({'face': g('f', '<f4', 3).copy()} if 'f' in p else {}))
    return head, parts

def save(path, head, parts, extra=None):
    out, at, table = [], 0, {}
    def put(a):
        nonlocal at
        while at % 4: out.append(b'\0'); at += 1
        o = at; b = a.tobytes(); out.append(b); at += len(b)
        return o
    for k, p in parts.items():
        n = len(p['pos'])
        assert n < 65536, (k, n)
        nr = np.zeros((n, 4), 'i1'); nr[:, :3] = np.round(p['nor'] * 127)
        t = dict(n=n, m=int(p['idx'].size), p=put(np.round(p['pos'] * 15000).astype('<i2')), nr=put(nr),
                 uv=put(np.round(np.clip(p['uv'], 0, 1) * 65535).astype('<u2')), si=put(p['si'].astype('u1')),
                 sw=put(p['sw'].astype('u1')), i=put(p['idx'].astype('<u2').ravel()))
        if 'face' in p: t['f'] = put(p['face'].astype('<f4'))
        if 'flesh' in p:
            who, move, turn = p['flesh']; far = [max(1e-6, float(np.abs(m).max())) for m in move]
            t['flesh'] = dict(n=len(who), scale=[round(x, 6) for x in far], at=put(who.astype('<u2')), move=put(np.stack([np.round(m / x * 127) for m, x in zip(move, far)]).astype('i1')), turn=put(np.round(np.clip(np.stack(turn) / 2, -1, 1) * 127).astype('i1')))
        for name, a in p.get('more', {}).items(): t[name] = put(a)
        table[k] = t
    h = {**{k: head[k] for k in ('names', 'rest')}, 'parts': table}
    j = json.dumps(h, separators=(',', ':')).encode()
    while (4 + len(j)) % 4: j += b' '
    open(path, 'wb').write(struct.pack('<I', len(j)) + j + b''.join(out))

def normals(pos, idx, weld=1e-5, same=None):
    """`same`: other places to tell by which corners are one"""
    key = np.round((pos if same is None else same) / weld).astype(int)
    _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel()
    f = np.cross(pos[idx[:, 1]] - pos[idx[:, 0]], pos[idx[:, 2]] - pos[idx[:, 0]])
    n = np.zeros((inv.max() + 1, 3))
    for i in range(3): np.add.at(n, inv[idx[:, i]], f)
    n = n[inv]
    return n / np.maximum(1e-12, np.linalg.norm(n, axis=1))[:, None]
