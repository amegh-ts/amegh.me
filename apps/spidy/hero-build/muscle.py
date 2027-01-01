"""his muscles: what they are like at rest, and which of them tighten when an arm goes up or folds"""
import numpy as np
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
hill = lambda *d: np.exp(-sum(x * x for x in d))
turn = lambda a, b: (a - b + 180) % 360 - 180

def along(P, rest):
    """where on an arm: 0 to 1 down the upper arm, 1 to 2 down the forearm, and the angle round it, 0 in front, 90 outside"""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; S, E, H = (np.array(rest[n]) for n in ('upL', 'foreL', 'handL')); up = y > E[1]
    t = np.where(up, (S[1] - y) / (S[1] - E[1]), 1 + (E[1] - y) / (E[1] - H[1])); mid = np.where(up, S[2] + (E[2] - S[2]) * t, E[2] + (H[2] - E[2]) * (t - 1)); return t, np.degrees(np.arctan2(x - S[0], z - mid))

# on an arm: (how far down, which way round, how long, how wide, how far out in metres)
SWELL = [(.15, 90, .15, 62, .006), (.58, 4, .18, 40, .006), (.40, 140, .17, 34, .006), (.42, -150, .19, 36, .005), (1.17, 48, .19, 46, .007), (1.22, -60, .20, 50, .006), (1.24, 150, .18, 40, .003), (1., 180, .04, 32, .004)]
# the valleys between them
VALLEY = [(.42, 88, .035, 44, .8), (.36, 45, .10, 12, .6), (.66, 68, .22, 11, 1.), (.62, -78, .24, 11, 1.), (.62, 176, .16, 9, .7), (1.30, 105, .24, 10, .8), (1.02, 20, .035, 40, .6), (1.24, -8, .22, 9, .7), (1.30, -125, .24, 10, .6)]

def rest(P, front, arm, bones):
    """(how far each point stands out, how deep it lies in a valley between two muscles, 0 to 1). `front`: how much it faces
    forward, -1 to 1; `arm`: how much it belongs to an arm"""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; t, a = along(P, bones); on = ss(.45, .8, arm); out = np.zeros(len(P)); deep = np.zeros(len(P))
    for at, way, long, wide, h in SWELL: out += 1.3 * h * hill((t - at) / long, turn(a, way) / wide) * on
    for at, way, long, wide, h in VALLEY: deep = np.maximum(deep, h * hill((t - at) / long, turn(a, way) / wide) * on)
    f, b, off = ss(.1, .5, front), ss(.1, .5, -front), 1 - on; F, B = np.zeros(len(P)), np.zeros(len(P)); g, k = np.zeros(len(P)), np.zeros(len(P))
    line = lambda d, w: np.exp(-(d / w)**2); band = lambda v, lo, hi, s: ss(lo - s, lo + s, v) * (1 - ss(hi - s, hi + s, v))
    # chest: two plates with an edge underneath that runs up to the armpit
    g += .006 * hill((x - .085) / .060, (y - 1.415) / .050); edge = 1.352 + 1.6 * np.clip(x - .055, 0, 1)**1.5 + 1.2 * np.clip(.03 - x, 0, 1)
    F = np.maximum(F, .9 * line(y - edge, .013) * band(x, .018, .150, .012)); F = np.maximum(F, .8 * line(x, .010) * band(y, 1.34, 1.475, .02))
    F = np.maximum(F, .55 * line(y - (1.512 + .10 * x), .010) * band(x, .035, .150, .02))                                 # collarbones
    # belly: three pairs of blocks, a line down the middle, an edge at the sides
    for c in (1.312, 1.258, 1.203, 1.145): g += .0035 * hill((x - .034) / .024, (y - c) / .021)
    for c in (1.285, 1.230, 1.174): F = np.maximum(F, .65 * line(y - c, .008) * band(x, .004, .058, .008))
    F = np.maximum(F, .8 * line(x, .008) * band(y, 1.09, 1.335, .02)); F = np.maximum(F, .75 * line(x - (.066 + .10 * (y - 1.2)), .010) * band(y, 1.10, 1.335, .02))
    # ribs under the arm: the saw teeth where they meet the side
    for i in range(4): F = np.maximum(F, .6 * line(y - (1.325 - .040 * i) - .55 * (x - .115), .009) * band(x, .088, .150, .012))
    # back: the groove of the spine, shoulder blades, the broad muscles running up to the arms
    k += .005 * hill((x - .045) / .026, (y - 1.24) / .14) + .005 * hill((x - .11) / .045, (y - 1.42) / .06); B = np.maximum(B, line(x, .013) * band(y, 1.10, 1.50, .03))
    B = np.maximum(B, .7 * line(x - (.066 + .35 * np.clip(1.46 - y, 0, .2)), .012) * band(y, 1.33, 1.50, .02)); B = np.maximum(B, .7 * line(y - (1.335 + .5 * (x - .09)), .013) * band(x, .07, .165, .02))
    B = np.maximum(B, .6 * line(x - (.050 + .30 * np.clip(y - 1.16, 0, .3)), .012) * band(y, 1.12, 1.30, .03))
    # the slope from his neck to the shoulder
    top = .011 * hill((x - .085) / .050, (y - 1.545) / .034, (z + .015) / .06) * off
    return out + top + .002 * on + (g * f + k * b) * off, np.maximum(deep, np.maximum(F * f, B * b) * off)

# what tightens in each pose, told the same way as SWELL
MUSCLE = {
    'side': [(.16, 85, .13, 60, .011), (.42, 90, .10, 50, -.004), (.48, 180, .20, 50, .006), (.50, 0, .18, 45, .004)],
    'front': [(.15, 35, .13, 60, .011), (.42, 80, .10, 50, -.004), (.48, 180, .20, 50, .007), (.50, 0, .18, 45, .004)],
    'up': [(.13, 110, .12, 65, .014), (.40, 100, .10, 50, -.005), (.52, 180, .20, 55, .009), (.52, 0, .18, 45, .005)],
    'bend': [(.56, 0, .16, 48, .017), (.52, 180, .20, 50, .004), (1.00, 180, .055, 45, .010), (.92, 75, .06, 30, .003), (.92, -75, .06, 30, .003), (1.22, 60, .15, 55, .008), (1.24, -70, .15, 50, .006)]}
# and those of his trunk: (place, how large, how far out)
TRUNK = {'side': [((.115, 1.555, -.03), .055, .007)], 'front': [((.10, 1.46, .11), .05, .005)], 'up': [((.115, 1.56, -.03), .060, .014), ((.17, 1.46, -.09), .05, .006)], 'bend': []}
def tight(k, P, N, info, W):
    """how far his skin stands out when an arm is in pose `k`"""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; names = info['names']; t, a = along(P, info['rest']); out = np.zeros(len(P))
    arm = W[:, [i for i, n in enumerate(names) if n[:-1] in ('delt', 'upS', 'up', 'fore', 'tw')]].sum(1)
    for at, way, long, wide, h in MUSCLE[k]: r = (a - way + 180) % 360 - 180; out += h * np.exp(-((t - at) / long) ** 2 - (r / wide) ** 2) * ss(.3, .8, arm)
    for c, r, h in TRUNK[k]: out += h * np.exp(-((np.c_[x, y, z] - c) ** 2).sum(1) / r ** 2)
    return N * out[:, None]
