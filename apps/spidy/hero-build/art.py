"""the suit's artwork as drawings in millimetres. Each drawing is made twice: once in its colours, once as data
(red: how raised, green: how much gold, blue: left for paint.py to fill with a woven pattern)"""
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

def torso(back=False):
    o = ['<rect class="red" x="-320" y="-1700" width="640" height="800"/>']
    o += web(0, -1392, 28, [26, 54, 84, 116, 150, 186, 224, 266, 312, 362], sag=.13, w=1.7, squash=.92)
    # flanks
    for f in (lambda p: p, flip):
        edge = bez(smooth([(176, -1475), (142, -1425), (112, -1350), (90, -1270), (76, -1190), (74, -1120), (80, -1000)]))
        area = edge + [(330, -1000), (330, -1475)]
        o += [poly(f(area), 'weave'), line(f(edge), 'gold', 7), line(f(edge), 'dark', 2.2)]
        inner = [(x + 9, y) for x, y in edge]
        o += dots([(x, y) for x, y, _ in along(f(inner), 9)], 1.7, 'gold')
    # legs of the spider
    if not back:
        legs = [([(5, -1408), (30, -1452), (58, -1478), (84, -1530), (92, -1600)], [7, 12, 9, 8, 3]),
                ([(6, -1400), (46, -1418), (92, -1424), (134, -1462), (158, -1530)], [6, 11, 9, 7, 2.5]),
                ([(6, -1386), (44, -1374), (74, -1340), (70, -1262), (50, -1170)], [6, 11, 10, 8, 2]),
                ([(4, -1374), (30, -1348), (43, -1300), (34, -1210), (12, -1105)], [6, 10, 9, 7, 2])]
        for p, w in legs:
            for f in (lambda q: q, flip): o += limb(f(p), w, 'blue', 'gold', 1.9)
        o += [poly(bez([(0, -1372), (30, -1352), (24, -1300), (0, -1238), (-24, -1300), (-30, -1352), (0, -1372)]), 'gold'),
              poly(bez([(0, -1367), (25, -1349), (20, -1301), (0, -1248), (-20, -1301), (-25, -1349), (0, -1367)]), 'blue')]
        o += [petal(0, -1290, -math.pi / 2, 0, 58, 10, 'gold'), petal(0, -1294, -math.pi / 2, 4, 48, 6, 'red')]
        o += ['<ellipse class="gold" cx="0" cy="-1388" rx="17" ry="21"/>', '<ellipse class="blue" cx="0" cy="-1388" rx="14.4" ry="18.4"/>',
              '<ellipse class="gold" cx="0" cy="-1413" rx="10.5" ry="10.5"/>', '<ellipse class="blue" cx="0" cy="-1413" rx="8.4" ry="8.4"/>']
        o += [petal(0, -1388, math.pi * (i / 3 + .5), 1, 12, 3.2, 'gold') for i in range(6)]
        # temple collar, strung low on the chest
        for r, c, w in ((88, 'gold', 7), (99, 'blue', 12), (110, 'gold', 5)):
            o.append(line([(math.sin(a) * r * 1.04, -1590 + math.cos(a) * r) for a in [math.pi * (i / 40 - .5) * 1.06 for i in range(41)]], c, w))
        for i in range(-8, 9):
            a = i * .172; x, y = math.sin(a) * 1.04, math.cos(a)
            o += dots([(x * 99, -1590 + y * 99)], 2.6, 'gold')
            o += [petal(x * 110, -1590 + y * 110, math.pi / 2 - a, 0, 17, 5.2, 'gold'), petal(x * 110, -1590 + y * 110, math.pi / 2 - a, 4, 13.5, 3, 'red')]
    else:
        legs = [([(8, -1400), (40, -1440), (72, -1470), (90, -1560)], [7, 12, 9, 2.5]),
                ([(8, -1392), (56, -1408), (112, -1420), (150, -1500)], [6, 11, 9, 2.5]),
                ([(8, -1378), (54, -1366), (78, -1310), (64, -1200)], [6, 11, 9, 2]),
                ([(6, -1368), (32, -1330), (44, -1250), (22, -1110)], [6, 10, 8, 2])]
        for p, w in legs:
            for f in (lambda q: q, flip): o += limb(f(p), w, 'blue', 'gold', 1.9)
        o += mandala(0, -1386, 47)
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

def arm():
    """across: once round the arm, 0 is the outside; down: millimetres from the shoulder. Elbow at 330, wrist at 640"""
    o = ['<rect class="red" x="-150" y="-60" width="300" height="920"/>']
    o += limbweb(-150, 150, -60, 430, 10, 29, 11, 1.6)
    for f in (lambda p: p, flip):
        e = bez(smooth([(112, -60), (104, 40), (94, 140), (92, 240), (84, 340), (80, 430)]))
        o += [poly(f(e + [(160, 430), (160, -60)]), 'weave'), line(f(e), 'gold', 5.5), line(f(e), 'dark', 1.8)]
    # gauntlet: its upper edge is scalloped and rises to a point on the outside
    top = [(-150 + 300 * i / 180, 436 - 15 * abs(math.sin(math.pi * i / 180 * 6))**.7 - 34 * math.exp(-((i - 90) / 13)**2)) for i in range(181)]
    o += [poly(top + [(150, 632), (-150, 632)], 'blue'), line(top, 'gold', 7), line([(x, y + 8) for x, y in top], 'gold', 1.8)]
    o += dots([(x, y + 14) for x, y, _ in along(top, 8)], 1.6, 'gold')
    for i in range(6):
        x = -125 + 50 * i; m = 1 if i % 2 else -1
        o += paisley(x - 5 * m, 516, 1.05, 0, 'gold', 'red', m) + paisley(x + 5 * m, 560, 1.05, math.pi, 'gold', 'red', m)
        o += [petal(x + 25, 498, k * math.pi / 3, 1, 12, 3, 'red') for k in range(6)] + dots([(x + 25, 498)], 2.6, 'gold')
        o += [petal(x + 25, 574, k * math.pi / 3, 1, 12, 3, 'red') for k in range(6)] + dots([(x + 25, 574)], 2.6, 'gold')
        o += dots([(x + 25, y) for y in (470, 480, 518, 527, 536, 545, 554)], 1.9, 'gold')
    o += [f'<rect class="{c}" x="-150" y="{y}" width="300" height="{h}"/>' for c, y, h in (('gold', 598, 4), ('red', 602, 15), ('gold', 617, 4))]
    o += [petal(-150 + 10 * i, 616, -math.pi / 2, 0, 13, 2.8, 'gold') for i in range(31)]
    o += ['<rect class="red" x="-150" y="630" width="300" height="240"/>', line([(-150, 630), (150, 630)], 'gold', 5)]
    o += limbweb(-150, 150, 640, 700, 12, 16, 6, 1.3)
    return svg(o, -150, -60, 300, 920)

def leg():
    """across: once round, 0 is the front; down: millimetres from the knee joint"""
    o = ['<rect class="red" x="-170" y="-140" width="340" height="660"/>']
    o += limbweb(-170, 170, -140, 480, 12, 28, 10, 1.6)
    for f in (lambda p: p, flip):
        e = bez(smooth([(62, -140), (66, 0), (78, 110), (70, 230), (52, 330), (46, 400)]))
        o += [poly(f(e + [(180, 400), (180, -140)]), 'weave'), line(f(e), 'gold', 6), line(f(e), 'dark', 2)]
    o += petals_down(0, 120)
    band = [(-170 + 340 * i / 80, 392 - 16 * abs(math.sin(math.pi * i / 80 * 5))) for i in range(81)]
    o += [poly(band + [(170, 520), (-170, 520)], 'blue'), line(band, 'gold', 6)]
    o += dots([(x, y + 9) for x, y, _ in along(band, 9)], 1.7, 'gold')
    return svg(o, -170, -140, 340, 660)

def petals_down(x, y):
    """a row of lotus buds down the shin"""
    o = []
    for i, s in enumerate((1.2, 1.05, .9, .76)):
        c = y + sum((62, 55, 48, 40)[:i])
        o += [petal(x, c, math.pi / 2, -4 * s, 46 * s, 15 * s, 'gold'), petal(x, c, math.pi / 2, 0, 41 * s, 11.4 * s, 'blue'), petal(x, c, math.pi / 2, 6 * s, 30 * s, 5 * s, 'gold')]
        for m in (-1, 1): o += [petal(x, c + 4 * s, math.pi / 2 - m * .95, 2 * s, 30 * s, 6 * s, 'gold'), petal(x, c + 4 * s, math.pi / 2 - m * .95, 5 * s, 26 * s, 3.4 * s, 'blue')]
    return o

def foot():
    """from above: across x, down is toward the toes"""
    o = ['<rect class="red" x="-70" y="-80" width="140" height="300"/>']
    o += limbweb(-70, 70, -80, 220, 8, 18, 6, 1.3)
    v = [(-70, 30), (0, 104), (70, 30)]
    o += [poly([(-70, -80), (70, -80)] + [(70, 22), (0, 84), (-70, 22)], 'blue'), line([(-70, 22), (0, 84), (70, 22)], 'gold', 6)]
    o += petal_row()
    return svg(o, -70, -80, 140, 300)

def petal_row(): return [petal(0, 14, math.pi / 2, 0, 50, 14, 'gold'), petal(0, 14, math.pi / 2, 5, 44, 10, 'red'), petal(0, 14, math.pi / 2, 12, 32, 4, 'gold')]

def hand(): return svg(mandala(0, 0, 23), -30, -30, 60, 60)
def shoulder(): return svg(mandala(0, 0, 62) , -70, -70, 140, 140)

def zari(pts, wide, inner='red'):
    """a woven border along a line: gold, a coloured ground with temple spires, gold"""
    o = [line(pts, 'gold', wide), line(pts, inner, wide - 7), line(pts, 'gold', 1.6)]
    n = [(x, y, a) for x, y, a in along(pts, wide * .42)]
    for x, y, a in n:
        for m in (-1, 1): o.append(petal(x, y, a + m * math.pi / 2, 0, wide * .40, wide * .115, 'gold'))
    return o

def dhoti():
    """one leg opened out: across from the middle of the front (0) round the outside to the back (553) and under (760)"""
    o = ['<rect class="cloth" x="-10" y="-10" width="780" height="850"/>']
    for r in range(17):
        for c in range(17):
            x, y = 24 + c * 46 + 23 * (r % 2), 40 + r * 40
            o += [petal(x, y, math.pi / 2 * k + math.pi / 4, .6, 5.2, 1.7, 'gold') for k in range(4)]
    lap = bez(smooth([(-20, 60), (52, 190), (150, 330), (290, 432), (430, 466), (545, 440), (622, 352), (664, 215)]))
    o += [poly(lap + [(780, 215), (780, 850), (-20, 850)], 'under')] + zari(lap, 30)
    o += zari([(-10, 672), (780, 672)], 46) + [f'<rect class="blue" x="-10" y="695" width="790" height="160"/>', line([(-10, 700), (780, 700)], 'gold', 3), line([(-10, 748), (780, 748)], 'gold', 4), line([(-10, 762), (780, 762)], 'gold', 4)]
    return svg(o, 0, 0, 760, 830)

def pleats():
    """the fan of pleats, 25 folds across"""
    o = ['<rect class="cloth" x="0" y="0" width="250" height="500"/>']
    for r in range(10): o += [petal(5 + 20 * c + 10 * (r % 2), 40 + r * 34, math.pi / 2 * k + .78, .6, 5, 1.7, 'gold') for c in range(13) for k in range(4)]
    o += zari([(0, 384), (250, 384)], 26, 'blue') + zari([(0, 456), (250, 456)], 84)
    return svg(o, 0, 0, 250, 500)

def belt():
    o = ['<rect class="red" x="0" y="0" width="400" height="140"/>']
    o += [line([(0, y), (400, y)], 'gold', w) for y, w in ((8, 5), (52, 4), (60, 1.6), (100, 4), (108, 1.6))]
    o += [petal(10 + 20 * i, 80, math.pi / 2 * k, .5, 8, 2.4, 'gold') for i in range(20) for k in range(4)]
    return svg(o, 0, 0, 400, 140)

def tail():
    o = ['<rect class="red" x="0" y="0" width="70" height="340"/>', line([(3, 0), (3, 340)], 'gold', 4), line([(67, 0), (67, 340)], 'gold', 4)]
    o += zari([(0, 262), (70, 262)], 44, 'blue') + [f'<rect class="gold" x="0" y="{y}" width="70" height="{h}"/>' for y, h in ((292, 5), (302, 3))]
    o += [line([(3 + 4 * i, 310), (3 + 4 * i, 340)], 'gold', 2.6) for i in range(17)]
    return svg(o, 0, 0, 70, 340)

def mask():
    """the front of the head, in millimetres from the middle of the face: x is measured round the head"""
    o = ['<rect class="red" x="-240" y="-1930" width="480" height="300"/>']
    o += web(0, -1712, 24, [9, 20, 33, 48, 65, 84, 106, 132, 162, 200, 250], sag=.14, w=1.15, turn=math.pi / 24)
    # the tilak: a flame between the eyes, and a crest that opens over the brow
    for f in (lambda p: p, flip):
        o += limb(f([(3, -1690), (6.5, -1716), (11, -1750), (27, -1778), (58, -1792)]), [1.5, 4.2, 5.4, 4.4, 1], 'blue', 'gold', 1.0)
        # cheek: a blade that follows the jaw, as on a Theyyam face
        o += limb(f([(13, -1655), (42, -1661), (76, -1676), (106, -1706), (118, -1752)]), [1, 8, 13, 10, 1], 'blue', 'gold', 1.3)
        o += limb(f([(26, -1672), (52, -1677), (80, -1690), (97, -1708)]), [.8, 3.4, 4, .8], 'gold', 'dark', .5)
        o += limb(f([(128, -1690), (142, -1722), (140, -1760), (126, -1792)]), [1, 7, 7, 1], 'blue', 'gold', 1.0)
    o += [petal(0, -1716, -math.pi / 2, 0, 52, 6.2, 'gold'), petal(0, -1720, -math.pi / 2, 3, 41, 3.8, 'cream')] + dots([(0, -1708)], 3.1, 'gold') + dots([(0, -1708)], 1.9, 'cream')
    return svg(o, -236, -1922, 472, 282)

def svg(o, x, y, w, h): return dict(body='\n'.join(o), box=(x, y, w, h))

PALETTES = dict(
    film=dict(red='#b80f27', web='#4f0716', blue='#17338f', weave='#152d7c', gold='#e2a32c', dark='#0c1230', cream='#f6ead0', cloth='#17338f', under='#132a78'),
    midnight=dict(red='#b80f26', web='#3c0610', blue='#131f55', weave='#111a48', gold='#e5a830', dark='#070a1c', cream='#f6ead0', cloth='#121c4c', under='#0e163c'),
    marigold=dict(red='#cf1a24', web='#5c0a10', blue='#1b2f86', weave='#7c0c22', gold='#f0a81e', dark='#2a0410', cream='#fff0cc', cloth='#e79a1c', under='#cf8213'),
)
#            raised  gold  weave
DATA = dict(red=(110, 0, 0), web=(45, 0, 0), blue=(140, 0, 0), weave=(120, 0, 255), gold=(235, 255, 0), dark=(60, 0, 0), cream=(170, 0, 0), cloth=(128, 0, 0), under=(118, 0, 0))

def css(p):
    c = p if isinstance(p, dict) and 'red' in p and isinstance(p['red'], str) else {k: 'rgb(%d,%d,%d)' % v for k, v in p.items()}
    return ''.join(f'.{k}{{fill:{v}}}.{k}.s{{fill:none;stroke:{v};stroke-linecap:round;stroke-linejoin:round}}' for k, v in c.items())

def page(s, p):
    x, y, w, h = s['box']
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {w} {h}" width="100%" height="100%"><style>{css(p)}</style>{s["body"]}</svg>'

SHEETS = dict(front=(torso(), 4), back=(torso(True), 4), arm=(arm(), 5), leg=(leg(), 4), foot=(foot(), 6), hand=(hand(), 12), shoulder=(shoulder(), 8), mask=(mask(), 6), dhoti=(dhoti(), 3), pleats=(pleats(), 3), belt=(belt(), 3), tail=(tail(), 5))

if __name__ == '__main__':
    import json, sys
    jobs = []
    for n, (s, k) in SHEETS.items():
        for v, p in {**PALETTES, 'data': DATA}.items():
            jobs.append(dict(name=f'{n}-{v}', svg=page(s, p), w=int(s['box'][2] * k), h=int(s['box'][3] * k)))
    json.dump(jobs, open('art.json', 'w'))
