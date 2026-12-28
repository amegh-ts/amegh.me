"""makes everything he wears: python3 build.py <folder of the assets> [midnight]"""
import sys, numpy as np, kit, paint, dhoti, head as face
from PIL import Image
OUT, VAR = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'midnight'
what = sys.argv[3] if len(sys.argv) > 3 else 'all'
info, parts = kit.load('base.bin')
import body, muscle
flat = parts['mask']
skin = parts['body']; P = skin['pos']; on = (skin['sw'] / 255. * np.array([n[:-1] in ('delt', 'upS', 'up', 'fore', 'tw') for n in info['names']])[skin['si']]).sum(1)
out, deep = muscle.rest(P, skin['nor'][:, 2], on, info['rest'])
under = (1 - muscle.ss(1.135, 1.165, P[:, 1])) * (np.abs(P[:, 0]) < .172) * (P[:, 1] > .7)      # the sash lies over this
skin['pos'] = P + skin['nor'] * (out - .0025 * deep - .011 * under)[:, None]
skin['lay'], flat['lay'] = skin['pos'], flat['pos']                                        # paint.py draws where they lay before
for p in (skin, flat): p['pos'] = body.sit(p['pos']); p['nor'] = kit.normals(p['pos'], p['idx'])
parts['cloth'] = dhoti.part(info['names'])
parts['gold'] = body.gold(info, parts['body'])
arms = np.load('arms.npz'); moves = [arms[k] for k in body.POSES]; body.flesh(parts['body'], moves, [arms[k + '_n'] for k in body.POSES]); body.follow(parts['gold'], parts['body'], moves)
parts['hair'] = face.hair(flat, info['names'])
kit.save(f'{OUT}/hero.bin', info, parts)
print({k: (len(p['pos']), len(p['idx'])) for k, p in parts.items()})
def put(a, name, q, small=True):
    im = Image.fromarray(np.clip(a, 0, 255).astype('u1')); im.save(f'{OUT}/{name}.webp', quality=q, method=5)
    if small: im.resize((im.width // 2, im.height // 2), Image.LANCZOS).save(f'{OUT}/{name}-1k.webp', quality=q, method=5)
if what != 'shape':
    half = lambda a: np.array(Image.fromarray(np.clip(a, 0, 255).astype('u1')).resize((a.shape[1] // 2, a.shape[0] // 2), Image.LANCZOS))
    relief = paint.suit(info, parts['body'], 2048, 'data')[0]
    put(half(relief), 'hero-relief', 80); put(paint.suit(info, parts['body'], 2048, VAR)[0], 'hero', 86)
    put(half(paint.drape(2048, 'data')), 'wrap-relief', 80); put(paint.drape(2048, VAR), 'wrap', 86)
    put(half(paint.mask(parts['mask'], 2048, 1024, 'data')), 'mask-relief', 80, False); put(paint.mask(parts['mask'], 2048, 1024, VAR), 'mask', 88)
if what != 'shape' or VAR == 'hair': put(face.strands(), 'hair', 82)
