"""the suit's artwork as drawings in millimetres. Each drawing is made twice: once in its colours, once as data
(red: how raised, green: how much gold)"""
import math

def bez(p, n=24):
    out = []
    for k in range(0, len(p) - 3, 3):
        a, b, c, d = p[k:k + 4]
        for i in range(n + (k + 6 > len(p))):
            t = i / n; s = 1 - t
            out.append(tuple(s**3 * a[j] + 3 * s * s * t * b[j] + 3 * s * t * t * c[j] + t**3 * d[j] for j in (0, 1)))
    return out

def smooth(p):
    """Catmull-Rom through the points, as cubic pieces"""
    out = [p[0]]
    for i in range(len(p) - 1):
        a, b, c, d = p[max(0, i - 1)], p[i], p[i + 1], p[min(len(p) - 1, i + 2)]
        out += [(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6), (c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6), c]
    return out

def poly(pts, cls):
    return f'<polygon class="{cls}" points="' + ' '.join(f'{x:.2f},{y:.2f}' for x, y in pts) + '"/>'

def line(pts, cls, w):
    return f'<polyline class="{cls} s" stroke-width="{w}" points="' + ' '.join(f'{x:.2f},{y:.2f}' for x, y in pts) + '"/>'

def taper(pts, widths, grow=0):
    """a curve as thick as `widths` say, spread evenly over it"""
    pts = bez(smooth(pts)); n = len(pts); L, R = [], []
    for i, (x, y) in enumerate(pts):
        a, b = pts[max(0, i - 1)], pts[min(n - 1, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dy) or 1
        t = i / (n - 1) * (len(widths) - 1); k = min(int(t), len(widths) - 2); f = t - k
        w = (widths[k] * (1 - f) + widths[k + 1] * f) / 2 + grow
        L.append((x - dy / l * w, y + dx / l * w)); R.append((x + dy / l * w, y - dx / l * w))
    return L + R[::-1]

flip = lambda p: [(-x, y) for x, y in p]

def limb(pts, w, fill, edge, by=1.6):
    return [poly(taper(pts, w, by), edge), poly(taper(pts, w), fill)]

def web(cx, cy, spokes, rings, sag=.16, w=1.5, turn=0, squash=1.0, cls='web'):
    out = []
    A = [turn + 2 * math.pi * i / spokes for i in range(spokes + 1)]
    far = rings[-1]
    at = lambda a, r: (cx + math.cos(a) * r * squash, cy + math.sin(a) * r)
    for a in A[:-1]: out.append(line([at(a, rings[0] * .4), at(a, far)], cls, w))
    for r in rings:
        for a, b in zip(A, A[1:]):
            m = (a + b) / 2
            p = [at(a + (b - a) * t, r * (1 - sag * math.sin(math.pi * t))) for t in [i / 8 for i in range(9)]]
            out.append(line(p, cls, w * .85))
    return out

def petal(cx, cy, a, r0, r1, wide, cls):
    m = (r0 + r1 * 1.1) / 2; c, s = math.cos(a), math.sin(a)
    P = lambda r, o: (cx + c * r - s * o, cy + s * r + c * o)
    return poly(bez([P(r0, 0), P(m * .85, wide), P(m * 1.15, wide), P(r1, 0), P(m * 1.15, -wide), P(m * .85, -wide), P(r0, 0)], 10), cls)

def mandala(cx, cy, r, a='blue', b='gold', c='red', turn=0):
    o = [f'<circle class="{b}" cx="{cx}" cy="{cy}" r="{r}"/>', f'<circle class="{a}" cx="{cx}" cy="{cy}" r="{r*.945}"/>']
    for i in range(16):
        t = turn + math.pi * i / 8
        o += [petal(cx, cy, t, r * .55, r * .93, r * .15, b), petal(cx, cy, t, r * .6, r * .88, r * .105, c)]
    o += [f'<circle class="{b}" cx="{cx}" cy="{cy}" r="{r*.585}"/>', f'<circle class="{a}" cx="{cx}" cy="{cy}" r="{r*.55}"/>']
    for i in range(8):
        t = turn + math.pi * i / 4 + .39
        o += [petal(cx, cy, t, r * .1, r * .52, r * .15, b), petal(cx, cy, t, r * .16, r * .46, r * .1, c)]
    o += [f'<circle class="{b}" cx="{cx}" cy="{cy}" r="{r*.17}"/>', f'<circle class="{a}" cx="{cx}" cy="{cy}" r="{r*.1}"/>']
    return o

def dots(pts, r, cls): return [f'<circle class="{cls}" cx="{x:.2f}" cy="{y:.2f}" r="{r}"/>' for x, y in pts]

def along(pts, step):
    out, left = [], 0
    for a, b in zip(pts, pts[1:]):
        l = math.dist(a, b); t = left
        while t < l:
            out.append((a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l, math.atan2(b[1] - a[1], b[0] - a[0]))); t += step
        left = t - l
    return out

def rim(pts, w, out=3.2):
    """a white limb of the spider with a dark line round it, so that it stands on red and on blue"""
    return [poly(taper(pts, w, out), 'line'), poly(taper(pts, w), 'white')]

def vines(x0, x1, y0, y1, step=46):
    """tone on tone, as henna under the dye: curls that only show close up"""
    o = []
    for r in range(int((y1 - y0) / step) + 1):
        for c in range(int((x1 - x0) / step) + 1):
            x, y = x0 + c * step + step / 2 * (r % 2), y0 + r * step; m = 1 if (r + c) % 2 else -1
            curl = [(x + m * (3 + k * 1.05) * math.cos(k * .5), y + (3 + k * 1.05) * math.sin(k * .5)) for k in range(15)]
            o.append(line(curl, 'tone', 2.2)); o += [petal(x - m * 12, y - 12, a, 0, 13, 3.2, 'tone') for a in (-.6, .5, 1.6)]
    return o

def torso(back=False):
    o = ['<rect class="red" x="-320" y="-1700" width="640" height="800"/>'] + vines(-300, 300, -1620, -1000)
    # the blue panel: a collar, broad over the breast, narrow at the waist
    f = flip
    edge = bez(smooth([(118, -1660), (106, -1585), (92, -1530), (76, -1460), (66, -1380), (60, -1290), (60, -1200), (66, -1100), (70, -1000)] if not back else
                      [(100, -1660), (90, -1590), (66, -1540), (50, -1460), (42, -1360), (40, -1250), (44, -1120), (48, -1000)]))
    o += [poly(edge + f(edge)[::-1], 'sky')]
    for g in (lambda p: p, f): o += [line(g(edge), 'line', 4.5), line(g([(x - 7, y) for x, y in edge]), 'pale', 1.6)]
    y0 = -1406 if not back else -1420
    legs = [([(8, y0 - 22), (26, y0 - 62), (52, y0 - 84), (72, y0 - 122), (74, y0 - 172)], [12, 19, 18, 15, 1.5]),
            ([(12, y0 - 10), (56, y0 - 40), (100, y0 - 44), (136, y0 - 82), (150, y0 - 146)], [12, 20, 19, 15, 1.5]),
            ([(12, y0 + 6), (54, y0 + 6), (98, y0 + 40), (112, y0 + 112), (94, y0 + 210)], [12, 20, 19, 14, 1.5]),
            ([(9, y0 + 20), (36, y0 + 46), (56, y0 + 108), (50, y0 + 196), (28, y0 + 296)], [12, 20, 19, 14, 1.5])]
    if back: legs = [([(x * .92, y0 + (y - y0) * .9) for x, y in p], w) for p, w in legs]
    for p, w in legs:
        for g in (lambda q: q, f): o += rim(g(p), w) + [poly(taper(g(p[1:]), [1, 5, 4.4, 2, .6]), 'sky')]     # each limb with a blue vein
    # its body: a long drop with a woven heart
    drop = bez([(0, y0 - 6), (26, y0 + 16), (24, y0 + 74), (0, y0 + 124), (-24, y0 + 74), (-26, y0 + 16), (0, y0 - 6)])
    grow = lambda p, k, cy: [(x * k, cy + (y - cy) * k) for x, y in p]
    o += [poly(grow(drop, 1.16, y0 + 50), 'line'), poly(drop, 'white'), poly(grow(drop, .66, y0 + 48), 'sky'), poly(grow(drop, .40, y0 + 46), 'white'), poly(grow(drop, .2, y0 + 44), 'line')]
    o += ['<ellipse class="line" cx="0" cy="%d" rx="20" ry="22"/>' % (y0 - 20), '<ellipse class="white" cx="0" cy="%d" rx="16.5" ry="18.5"/>' % (y0 - 20), petal(0, y0 - 20, -math.pi / 2, -9, 9, 6, 'line')]
    # scrolls on either side of its body, as on a temple door
    for m in (-1, 1): o += rim([(m * 20, y0 + 118), (m * 27, y0 + 142), (m * 14, y0 + 158), (m * 5, y0 + 146), (m * 12, y0 + 138)], [2, 7, 7, 5, 1.5], 2.4)
    o += [petal(0, y0 + 122, math.pi / 2, 0, 66, 9, 'line'), petal(0, y0 + 126, math.pi / 2, 0, 56, 6.4, 'white')]
    for m in (-1, 1): o += [petal(m * 7, y0 - 34, -math.pi / 2 + m * .35, 0, 24, 3.4, 'white')]
    return svg(o, -300, -1650, 600, 650)

def limbweb(x0, x1, y0, y1, n, step, sag=9, w=1.5, cls='web'):
    """a web wrapped round a limb: lines down it, and loops hung between them"""
    o, d = [], (x1 - x0) / n
    for i in range(n + 1): o.append(line([(x0 + d * i, y0), (x0 + d * i, y1)], cls, w))
    y = y0
    while y < y1:
        for i in range(n):
            o.append(line([(x0 + d * (i + t / 8), y + sag * math.sin(math.pi * t / 8)) for t in range(9)], cls, w * .9))
        y += step
    return o

def paisley(x, y, s, a, c1, c2, mirror=1):
    P = lambda u, v: (x + (math.cos(a) * u * mirror - math.sin(a) * v) * s, y + (math.sin(a) * u * mirror + math.cos(a) * v) * s)
    big = bez([P(0, 0), P(-14, -4), P(-15, -26), P(4, -28), P(14, -29), P(18, -40), P(10, -46), P(28, -40), P(24, -2), P(0, 0)][:7] + [P(30, -42), P(22, 0), P(0, 0)], 12)
    small = bez([P(2, -6), P(-6, -8), P(-7, -20), P(4, -21), P(10, -22), P(12, -8), P(2, -6)], 10)
    return [poly(big, c1), poly(small, c2)]

def lace(x, y, r):
    """a web of cut stones, for the outside of the upper arm"""
    o = []; n = 8; R = [.16, .42, .70, 1.0]
    for k in range(len(R) - 1):
        for i in range(n):
            a, b = 2 * math.pi * (i + .06) / n, 2 * math.pi * (i + .94) / n; r0, r1 = R[k] * r + 1.8, R[k + 1] * r - 1.8; m = (a + b) / 2
            dip = .90 if k == 2 else .94
            P = lambda q, t: (x + math.cos(t) * q * .86, y + math.sin(t) * q)
            o.append(poly([P(r0, a), P(r0 * .95, m), P(r0, b), P(r1, b), P(r1 * dip, m), P(r1, a)], 'sky'))
    return o + [f'<circle class="sky" cx="{x}" cy="{y}" r="{r*.12}"/>']

def arm():
    """across: once round the arm, 0 is the outside; down: millimetres from the shoulder. Elbow at 310, wrist at 602"""
    o = ['<rect class="red" x="-150" y="-60" width="300" height="920"/>'] + vines(-150, 150, -60, 190)
    # below the elbow the red sinks into wine, with leaves drawn over it
    for i in range(24): o.append(f'<rect class="wine" x="-150" y="{330 + i * 9}" width="300" height="{700}" opacity="{.11}"/>')
    o.append('<rect class="wine" x="-150" y="556" width="300" height="320"/>')
    for i in range(6):
        x = -125 + 50 * i
        for y, l, w in ((250, 84, 15), (352, 104, 17), (462, 92, 15)):
            X = x + (25 if y == 352 else 0)
            for q, c in ((1, 'edge'), (.76, 'fill'), (.5, 'edge'), (.30, 'fill')): o.append(petal(X, y + l * (1 - q) * .5, math.pi / 2, 0, l * q, w * q, 'web' if c == 'edge' else 'red' if y < 400 else 'wine'))
            o += dots([(X, y - 5)], 2.4, 'web')
    o += [f'<rect class="{c}" x="-150" y="{y}" width="300" height="{h}"/>' for c, y, h in (('wine', 176, 44), ('web', 182, 4), ('web', 210, 4))]
    o += dots([(-145 + 10 * i, 198) for i in range(30)], 2.4, 'web')
    for i in range(8):
        x = -131 + 37.5 * i; o += [line([(x, 600), (x, 860)], 'rose', 2.0)]
    for y in (618, 640, 664): o.append(line([(-150 + 300 * t / 96, y + 9 * abs(math.sin(math.pi * t / 12))) for t in range(97)], 'rose', 1.9))
    return svg(o, -150, -60, 300, 920)

def leg():
    """across: once round, 0 is the front; down: millimetres from the knee joint"""
    o = ['<rect class="royal" x="-170" y="-140" width="340" height="660"/>']
    for f in (lambda p: p, flip):
        e = bez(smooth([(26, -140), (30, 40), (40, 160), (30, 280), (10, 372)]))
        o += [line(f(e), 'sky', 5), line(f([(x + 10, y) for x, y in e]), 'line', 1.8)]
    for y in (404, 418, 432): o.append(line([(-170 + 340 * i / 80, y + 7 * math.sin(math.pi * i / 80 * 4)) for i in range(81)], 'rose', 2.6))
    return svg(o, -170, -140, 340, 660)

def foot():
    """from above: across x, down is toward the toes. The stocking has no toe and no heel"""
    o = ['<rect class="red" x="-70" y="-110" width="140" height="330"/>']
    top = [(-70, 104), (-34, 122), (0, 130), (34, 124), (70, 108)]
    o += [poly([(-70, -34), (0, -48), (70, -34)] + bez(smooth(top))[::-1], 'royal')]
    o += [line(bez(smooth(top)), 'line', 5), line([(-70, -34), (0, -48), (70, -34)], 'line', 4)]
    for r in (0, 13, 26): o.append(line(bez(smooth([(-70, 26 + r), (-28, 58 + r), (0, 74 + r), (28, 58 + r), (70, 26 + r)])), 'rose', 2.8))
    o += [line([(0, 74), (0, 126)], 'rose', 2.8)]
    return svg(o, -70, -110, 140, 330)

def hand():
    """the back of a hand: a ring of leaves"""
    o = [petal(0, 0, 2 * math.pi * i / 8, 6, 22, 5.2, 'rose') for i in range(8)] + [petal(0, 0, 2 * math.pi * i / 8, 9, 19, 2.8, 'wine') for i in range(8)]
    return svg(o + dots([(0, 0)], 4, 'rose'), -30, -30, 60, 60)
def shoulder(): return svg(lace(0, 0, 62), -70, -70, 140, 140)

def zari(pts, wide, inner='red'):
    """a woven border along a line: gold, a coloured ground with temple spires, gold"""
    o = [line(pts, 'gold', wide), line(pts, inner, wide - 7), line(pts, 'gold', 1.6)]
    n = [(x, y, a) for x, y, a in along(pts, wide * .42)]
    for x, y, a in n:
        for m in (-1, 1): o.append(petal(x, y, a + m * math.pi / 2, 0, wide * .40, wide * .115, 'gold'))
    return o

def trim(pts, wide):
    """a plain gold hem between a red line and a pale one"""
    return [line(pts, 'red', wide + 7), line(pts, 'gold', wide), line(pts, 'pale', 1.8)]

def dhoti():
    """one leg opened out: across from the middle of the front (0) round the outside to the back (553) and under (760)"""
    o = ['<rect class="cloth" x="-10" y="-10" width="780" height="850"/>']
    for r in range(24):
        for c in range(26): o += dots([(14 + c * 31 + 15 * (r % 2), 30 + r * 29)], 1.7, 'fleck')
    lap = bez(smooth([(-20, 60), (52, 190), (150, 330), (290, 432), (430, 466), (545, 440), (622, 352), (664, 215)]))
    o += [poly(lap + [(780, 215), (780, 850), (-20, 850)], 'under')] + trim(lap, 17)
    for r in range(22):
        for c in range(26):
            x, y = 14 + c * 31 + 15 * (r % 2), 200 + r * 29
            if any(abs(a - x) < 14 and y > b + 22 for a, b in lap): o += dots([(x, y)], 1.7, 'fleck')
    o += trim([(-10, 690), (780, 690)], 22)
    return svg(o, 0, 0, 760, 830)

def pleats():
    """the end of the sash that hangs in front, 25 folds across"""
    o = ['<rect class="sash" x="0" y="0" width="250" height="500"/>']
    for r in range(9): o += [petal(5 + 20 * c + 10 * (r % 2), 40 + r * 40, math.pi / 2 * k + .78, .6, 5, 1.7, 'pale') for c in range(13) for k in range(4)]
    o += [line([(0, 414), (250, 414)], 'cloth', 8), line([(0, 428), (250, 428)], 'gold', 5), line([(0, 462), (250, 462)], 'gold', 34), line([(0, 462), (250, 462)], 'red', 4), line([(0, 492), (250, 492)], 'cloth', 18)]
    return svg(o, 0, 0, 250, 500)

def belt():
    o = ['<rect class="sash" x="0" y="0" width="400" height="140"/>', line([(0, 4), (400, 4)], 'gold', 7), line([(0, 136), (400, 136)], 'gold', 7)]
    return svg(o, 0, 0, 400, 140)

def tail():
    o = ['<rect class="sash" x="0" y="0" width="70" height="340"/>', line([(2, 0), (2, 340)], 'gold', 4), line([(68, 0), (68, 340)], 'gold', 4)]
    o += [line([(0, 272), (70, 272)], 'cloth', 7), line([(0, 296), (70, 296)], 'gold', 26), line([(0, 296), (70, 296)], 'red', 3), line([(0, 328), (70, 328)], 'cloth', 26)]
    return svg(o, 0, 0, 70, 340)

# the lens on his left, seen from the front, in millimetres: the same outline as src/engine/hero/lens.ts
LENS = [(19.5, 1774), (33, 1834), (88, 1845), (69, 1786)]

def mask():
    """the front of the head, in millimetres from the middle of the face: x is measured round the head. paint.py adds
    what frames the eyes, which has to follow them as seen from the front"""
    o = ['<rect class="red" x="-330" y="-1960" width="660" height="340"/>']
    # from the cheekbones down it is wine red, with a web spun from the nose
    low = [(0, -1786), (14, -1778), (34, -1764), (70, -1766), (104, -1782), (150, -1780), (330, -1770)]
    c = bez(smooth(low)); o += [poly(flip(c)[::-1] + c + [(330, -1600), (-330, -1600)], 'wine')]
    o += [f'<clipPath id="low"><path d="M{" L".join(f"{x:.1f},{y:.1f}" for x, y in flip(c)[::-1] + c + [(330, -1600), (-330, -1600)])}Z"/></clipPath><g clip-path="url(#low)">']
    o += web(0, -1786, 22, [16, 32, 50, 70, 92, 118, 148, 182, 222, 268, 320], sag=.15, w=1.9, turn=math.pi / 2, cls='rose') + ['</g>']
    # a hook of white on each cheek
    for f in (lambda p: p, flip): o += [poly(taper(f([(56, -1700), (84, -1707), (106, -1729), (113, -1762)]), [1, 9, 10, 1.5]), 'white')]
    d = lambda a, b: poly([(0, -1857 - b), (a, -1857), (0, -1857 + b), (-a, -1857)], 'white')
    o += [d(6.4, 9.6), poly([(0, -1861.5), (2.6, -1857), (0, -1852.5), (-2.6, -1857)], 'red')]
    return svg(o, -320, -1950, 640, 320)

def svg(o, x, y, w, h): return dict(body='\n'.join(o), box=(x, y, w, h))

PALETTES = dict(
    midnight=dict(red='#c20f22', tone='#b30e21', web='#8a0c1c', wine='#4f0f3c', plum='#7d2386', rose='#c4264a', sky='#2873b4', pale='#a9d3e6', white='#f3f0ea', line='#14102a', royal='#1c4a94',
                  sash='#3a7fa8', cloth='#111c4a', under='#0d163b', fleck='#3b4f94', gold='#e8a628'),
)
#            raised  gold  nothing
DATA = dict(red=(110, 0, 0), tone=(136, 0, 0), web=(80, 0, 0), wine=(108, 0, 0), plum=(128, 0, 0), rose=(158, 0, 0), sky=(118, 0, 0), pale=(140, 0, 0), white=(190, 0, 0), line=(84, 0, 0), royal=(112, 0, 0),
            sash=(120, 0, 0), cloth=(128, 0, 0), under=(118, 0, 0), fleck=(140, 0, 0), gold=(200, 255, 0))

def css(p):
    c = p if isinstance(p, dict) and 'red' in p and isinstance(p['red'], str) else {k: 'rgb(%d,%d,%d)' % v for k, v in p.items()}
    return ''.join(f'.{k}{{fill:{v}}}.{k}.s{{fill:none;stroke:{v};stroke-linecap:round;stroke-linejoin:round}}' for k, v in c.items())

def page(s, p):
    x, y, w, h = s['box']
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {w} {h}" width="100%" height="100%"><style>{css(p)}</style>{s["body"]}</svg>'

SHEETS = dict(front=(torso(), 4), back=(torso(True), 4), arm=(arm(), 5), leg=(leg(), 4), foot=(foot(), 6), hand=(hand(), 12), shoulder=(shoulder(), 8), mask=(mask(), 5), dhoti=(dhoti(), 3), pleats=(pleats(), 3), belt=(belt(), 3), tail=(tail(), 5))

if __name__ == '__main__':
    import json, sys
    jobs = []
    for n, (s, k) in SHEETS.items():
        for v, p in {**PALETTES, 'data': DATA}.items():
            jobs.append(dict(name=f'{n}-{v}', svg=page(s, p), w=int(s['box'][2] * k), h=int(s['box'][3] * k)))
    json.dump(jobs, open('art.json', 'w'))
