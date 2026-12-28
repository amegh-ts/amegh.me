"""lays the drawings of art.py on the body: every texel looks up where on him it lies, so the seams of the UV map
never show, and writes hero.webp (colour) and hero-data.webp (red: relief, green: gold)"""
import sys
import numpy as np, cv2
from PIL import Image
import kit

def raster(uv, idx, size, *attrs):
    """per texel: the attributes of the triangle over it. Grown past the edges of each chart"""
    out = [np.zeros((size, size, a.shape[1]), 'f4') for a in attrs]; hit = np.zeros((size, size), bool)
    T = uv[idx] * size - .5
    lo = np.floor(T.min(1)).astype(int) - 1; hi = np.ceil(T.max(1)).astype(int) + 1
    for k in range(len(idx)):
        (x0, y0), (x1, y1) = np.clip(lo[k], 0, size - 1), np.clip(hi[k], 0, size - 1)
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        a, b, c = T[k]; d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-9: continue
        u = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / d
        v = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / d
        w = 1 - u - v; m = (u > -.02) & (v > -.02) & (w > -.02)
        if not m.any(): continue
        for o, at in zip(out, attrs):
            A = at[idx[k]]; o[Y[m], X[m]] = u[m][:, None] * A[0] + v[m][:, None] * A[1] + w[m][:, None] * A[2]
        hit[Y[m], X[m]] = True
    return out, hit

def grow(img, hit):
    """fills what lies between the charts with the nearest colour, or small mips would bleed"""
    from scipy.ndimage import distance_transform_edt
    i = distance_transform_edt(~hit, return_distances=False, return_indices=True)
    return img[i[0], i[1]]

class Art:
    def __init__(s, name, variant):
        import art
        s.box = art.SHEETS[name][0]['box']; s.k = art.SHEETS[name][1]
        s.img = cv2.cvtColor(cv2.imread(f'art/{name}-{variant}.png', cv2.IMREAD_UNCHANGED), cv2.COLOR_BGRA2RGBA).astype('f4')
    def __call__(s, x, y, blur=0):
        x = np.asarray((x - s.box[0]) * s.k - .5, 'f4'); y = np.asarray((y - s.box[1]) * s.k - .5, 'f4')
        n = 4096; m = len(x); w = 4096
        pad = (-m) % w; X = np.pad(x, (0, pad)).reshape(-1, w); Y = np.pad(y, (0, pad)).reshape(-1, w)
        # the drawing is finer than the picture: take it at the picture's own size
        im = cv2.GaussianBlur(s.img, (0, 0), blur) if blur else s.img
        return cv2.remap(im, X, Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).reshape(-1, 4)[:m]

def smoothstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

def suit(head, body, size, variant):
    import art
    data = variant == 'data'
    P, N, idx, names = body['pos'], body['nor'], body['idx'], np.array(head['names'])
    R = head['rest']
    dom = names[body['si'][np.arange(len(P)), body['sw'].argmax(1)]]
    grp = lambda *k: sum((body['sw'] / 255. * np.isin(names[body['si']], [x + e for x in k for e in ('', 'L', 'R')])).sum(1) for _ in [0])
    armw = grp('delt', 'upS', 'up', 'fore', 'tw'); handw = grp('hand', *[f'f{i}{j}' for i in range(4) for j in range(3)], 't1', 't2', 't3')
    legw = grp('th', 'shin'); footw = grp('foot')
    fing = grp(*[f'f{i}{j}' for i in range(4) for j in range(3)], 't1', 't2', 't3')
    tips = grp(*[f'f{i}2' for i in range(4)], 't3')
    (pos, nor, w), hit = raster(body['uv'], idx, size, P, N, np.c_[armw, handw, legw, footw, fing, tips])
    p, n, w = pos[hit] * 1000, nor[hit], w[hit]
    s = np.sign(p[:, 0]); s[s == 0] = 1
    A = {k: Art(k, variant) for k in art.SHEETS}
    q = 1000 / 1000  # texels are close to a millimetre
    ch = 4
    x, y, z = p.T
    # trunk, front and back
    blur = lambda k: A[k].k * .33
    f, b = A['front'](x, -y, blur('front')), A['back'](x, -y, blur('back'))
    m = smoothstep(-.06, .06, n[:, 2] + .0 * z)[:, None]
    out = b * (1 - m) + f * m
    # round the neck the collar is all blue
    hue = np.array(art.DATA['sky'] if data else rgb(art.PALETTES[variant]['sky']), 'f4'); k = smoothstep(1572, 1580, y) * (np.abs(x) < 110); out[:, :3] = out[:, :3] * (1 - k[:, None]) + hue * k[:, None]
    # arms: the drawing is wrapped round the arm's own axis
    ax = np.abs(x) - 215
    ang = np.arctan2(z, ax)
    onarm = ((np.abs(x) > 150) & (y < 1490) & (w[:, 0] + w[:, 1] > .5)) | (w[:, 0] + w[:, 1] > .62)
    a = A['arm'](ang / np.pi * 150, 1515 - y, blur('arm'))
    k = onarm[:, None]; out = np.where(k, a, out)
    # a web of blue stones on the outside of the upper arm
    sh = A['shoulder'](ang * 58, 1428 - y, blur('shoulder')); al = sh[:, 3:] / 255 * ((np.abs(ang) < 1.5) & (np.abs(x) > 190) & (np.abs(y - 1428) < 70))[:, None]; out = out * (1 - al) + sh * al
    # leaves on the back of each hand, and red finger tips
    hd = A['hand'](np.abs(x) - 210, -(y - 842), blur('hand')); al = hd[:, 3:] / 255 * ((w[:, 1] > .5) & (n[:, 2] < -.2) & (np.hypot(np.abs(x) - 210, y - 842) < 25))[:, None]
    out = out * (1 - al) + hd * al
    tip = smoothstep(.55, .75, w[:, 5])[:, None]; out[:, :3] = out[:, :3] * (1 - tip) + np.array(art.DATA['red'] if data else rgb(art.PALETTES[variant]['red'])) * tip
    # legs and feet
    lx = np.abs(x) - 105; la = np.arctan2(-lx, z + 8)  # 0 is the front
    onleg = w[:, 2] > .5
    out = np.where(onleg[:, None], A['leg'](la / np.pi * 170, 520 - y, blur('leg')), out)
    ft = (w[:, 3] > .5) | (y < 40) & (np.abs(x) < 200)
    fo = A['foot'](lx - 14, z, blur('foot')); out = np.where(ft[:, None], fo, out)
    c = out[:, :3].copy(); c[:, 2] *= not data
    img = np.zeros((size, size, 3), 'f4'); img[hit] = c
    return grow(img, hit), hit, pos, nor

def ridge(x, sharp=1.6):
    """a rounded fold with a narrow valley, 0 to 1"""
    return 1 - (1 - np.abs(np.sin(np.pi * x)))**sharp

def folds(H, W):
    """how high the cloth of one leg lies, 0 to 1: folds fan out from the waist, hang in bows between the legs and are
    gathered at the calf"""
    v, u = np.mgrid[0:H, 0:W].astype('f4'); u = u / W * 760; v = v / H * 830
    warp = 14 * np.sin(v / 90 + u / 70) + 9 * np.sin(v / 47 - u / 110)
    fan = np.arctan2(u + 30 + warp * .5, v + 60) * 30
    drop = (u + warp) / 34
    s = smoothstep(60, 330, u)
    a = ridge(fan * .55 + .2) * (1 - s) + ridge(drop) * s
    b = ridge((u * .9 + warp * 1.4) / 19 + 2 * np.sin(v / 120)) * .35 + .5
    h = a * (.55 + .45 * np.sin(u / 83 + v / 130)**2) + b * .3
    # bows
    d = np.hypot((u - 656) * 1.0, (v - 150) * .8); c = smoothstep(150, 95, np.abs(u - 656)) * smoothstep(560, 420, v)
    h = h * (1 - c) + (ridge(d / 36 + .1 * np.sin(u / 40)) * .8 + .1) * c
    g = smoothstep(655, 720, v); h = h * (1 - g) + ridge(u / 15.2 + .3 * np.sin(u / 31)) * g
    h = h * smoothstep(0, 60, v) + .5 * (1 - smoothstep(0, 60, v))
    return cv2.GaussianBlur(h, (0, 0), 2.2 * W / 1434)

def drape(size, variant):
    """the picture of dhoti, pleats, sash and tails: see the boxes in dhoti.py"""
    data = variant == 'data'; out = np.zeros((size, size, 3), 'f4')
    def put(name, x, y, w, h):
        X, Y, W, H = (int(round(k * size)) for k in (x, y, w, h))
        im = cv2.cvtColor(cv2.imread(f'art/{name}-{variant}.png'), cv2.COLOR_BGR2RGB)
        im = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA).astype('f4')
        if name == 'dhoti': f = folds(H, W)
        elif name == 'pleats':
            v, u = np.mgrid[0:H, 0:W]; f = .5 + .5 * np.sin(u / W * 25 * np.pi / 2 - .1); f = f * .8 + .15
        elif name == 'belt':
            v, u = np.mgrid[0:H, 0:W]; f = ridge(v / H * 5 + .22 * np.sin(u / W * 6.3) + .05 * np.sin(u / W * 21)); f = cv2.GaussianBlur(f.astype('f4'), (0, 0), 2)
        else:
            v, u = np.mgrid[0:H, 0:W]; f = ridge(u / W * 3 + .2 * np.sin(v / H * 6)); f = cv2.GaussianBlur(f.astype('f4'), (0, 0), 3)
        f = f[..., None]
        if data: im[..., :1] = np.clip(im[..., :1] * .35 + f * 165, 0, 255); im[..., 2] = 0
        else: im = im * (.50 + .62 * f)
        pad = 10; E = np.pad(im, ((pad, pad), (pad, pad), (0, 0)), mode='edge')
        y0, x0 = max(0, Y - pad), max(0, X - pad); y1, x1 = min(size, Y + H + pad), min(size, X + W + pad)
        out[y0:y1, x0:x1] = E[y0 - Y + pad:y1 - Y + pad, x0 - X + pad:x1 - X + pad]
    put('pleats', .71, 0, .28, .62); put('belt', .71, .64, .28, .14); put('tail', .71, .80, .28, .19); put('dhoti', 0, 0, .70, 1)
    return out


def lens(scale=8, pad=60):
    """how far a point seen from the front lies outside the lens, in millimetres"""
    import art
    P = np.array(art.LENS, float); q = []
    # its corners a little rounded
    for i in range(len(P)):
        a, b, c = P[i - 1], P[i], P[(i + 1) % len(P)]
        for t in np.linspace(0, 1, 7): q.append((1 - t)**2 * (b * .82 + a * .18) + 2 * t * (1 - t) * b + t * t * (b * .82 + c * .18))
    x0, y0 = -pad, P[:, 1].min() - pad; W, H = int((P[:, 0].max() + 2 * pad) * scale), int((np.ptp(P[:, 1]) + 2 * pad) * scale)
    im = np.zeros((H, W), 'u1'); cv2.fillPoly(im, [np.round((np.array(q) - [x0, y0]) * scale).astype(int)], 1)
    d = (cv2.distanceTransform(1 - im, cv2.DIST_L2, 5) - cv2.distanceTransform(im, cv2.DIST_L2, 5)) / scale
    from scipy.ndimage import map_coordinates
    return lambda x, y: map_coordinates(d, [(y - y0) * scale, (np.abs(x) - x0) * scale], order=1, cval=99.)

def mask(part, W, H, variant):
    import art
    (pos,), hit = raster2(part, W, H)
    p = pos[hit] * 1000; a = Art('mask', variant); data = variant == 'data'
    out = a(np.arctan2(p[:, 0], p[:, 2] - 40) * 110, -p[:, 1], a.k * .25)[:, :3]
    # round each eye: black, a broad blue, white, and a thin dark line. It is widest over the brow, like a wing
    far = lens(); x, y = p[:, 0], p[:, 1]; d = far(x, y); front = p[:, 2] > 60
    col = lambda k: np.array(art.DATA[k] if data else rgb(art.PALETTES[variant][k]), 'f4')
    wing = 1 + .45 * smoothstep(1805, 1840, y) - .25 * smoothstep(1795, 1780, y)
    for k, r in (('line', 15.6), ('white', 14.2), ('sky', 8.6), ('line', 3.4)):
        t = (1 - smoothstep(-.35, .35, d - (r * wing if r > 4 else r))) * front; out = out * (1 - t[:, None]) + col(k) * t[:, None]
    if data: out[:, 2] = 0
    img = np.zeros((H, W, 3), 'f4'); img[hit] = out
    return grow(img, hit)

def raster2(part, W, H):
    # a picture twice as wide as it is high: laid out square, then every second row is kept
    (pos,), hit = raster(part['uv'], part['idx'], W, part['pos'])
    k = W // H; return (pos[k // 2::k],), hit[k // 2::k]
