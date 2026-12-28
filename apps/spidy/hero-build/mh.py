"""a person out of the MakeHuman base mesh and its shapes (CC0)"""
import gzip, json, os, numpy as np
D = os.path.join(os.environ.get('MAKEHUMAN', 'makehuman'), '')  # the folder with 3dobjs, targets, rigs
def obj():
    V, T, F, FT, g = [], [], [], [], None
    for l in open(D + '3dobjs/base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): T.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): g = l.split()[1]
        elif l.startswith('f ') and g == 'body':
            c = [x.split('/') for x in l.split()[1:]]; F.append([int(x[0]) - 1 for x in c]); FT.append([int(x[1]) - 1 for x in c])
    return np.array(V), np.array(T), F, FT
def target(name):
    t = gzip.open(D + 'targets/' + name + '.target.gz', 'rt').read().splitlines()
    r = [l.split() for l in t if l and l[0] != '#']
    return np.array([int(x[0]) for x in r], int), np.array([[float(y) for y in x[1:4]] for x in r]).reshape(-1, 3)
def person(V, mix):
    V = V.copy()
    for n, k in mix.items():
        for m in ([n] if not n.startswith('*') else ['/'.join([n[1:].split('/')[0], e + n.split('/')[1]]) for e in ('l-', 'r-')]):
            i, d = target(m); V[i] += k * d
    return V
def tri(F): return np.array([(f[0], f[i], f[i + 1]) for f in F for i in range(1, len(f) - 1)])
def joints():
    g = json.load(open(D + 'mesh_metadata/basemesh_vertex_groups.json')); out = {}
    for k, v in g.items():
        if k.startswith('joint'): out[k] = np.concatenate([np.arange(a, b + 1) for a, b in v])
    return out
