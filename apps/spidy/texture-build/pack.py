"""Packs the scanned surfaces of the city into the pictures the site loads. See README.md.

usage: python3 pack.py <folder holding one folder per set>
needs numpy, scipy, Pillow, and cwebp on the path
"""
import json
import pathlib
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

# the order is the layer number the shaders use (src/engine/city/maps.ts)
SETS = [
    'brick_wall_001',
    'brick_wall_003',
    'sandstone_blocks_05',
    'concrete_wall_003',
    'white_plaster_02',
    'asphalt_02',
    'concrete_pavers_02',
    'bitumen',
]
# how much of the broad light and dark is taken out, so that a tile does not show when repeated
FLATTEN = [0.8, 0.8, 0.7, 0.92, 0.97, 0.85, 0.7, 0.8]
# how much of its own contrast each keeps: the plaster scan is far grimier than a street of houses
CONTRAST = [0.85, 1, 1, 0.6, 0.22, 1, 1, 1]
# name: (colour, normal, aux) sizes and webp qualities
OUT = {
    'full': ((1024, 74), (1024, 72), (256, 72)),
    'small': ((512, 66), (512, 62), (128, 60)),
}


def linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def shown(c):
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 0) ** (1 / 2.4) - 0.055)


def load(folder, name, size):
    return np.asarray(Image.open(folder / f'{name}.jpg').convert('RGB').resize((size, size), Image.LANCZOS)) / 255.0


def prepare(source, index):
    """colour, normal x y and roughness, occlusion and height of one set, at 1024"""
    folder = source / SETS[index]
    colour = linear(load(folder, 'Diffuse', 1024))
    lum = colour @ [0.21, 0.72, 0.07]
    broad = gaussian_filter(lum, 1024 / 10, mode='wrap')
    colour = np.clip(colour * ((lum.mean() / np.maximum(broad, 1e-4)) ** FLATTEN[index])[..., None], 0, 1)
    mean = colour.reshape(-1, 3).mean(0)
    colour = mean + (colour - mean) * CONTRAST[index]
    normal = load(folder, 'nor_gl', 1024)
    arm = load(folder, 'arm', 1024)
    height = load(folder, 'Displacement', 1024)[..., 0]
    # most of a surface is "up" at 0.8, only real joints and cracks go far below: what rain water goes by
    height = np.clip(0.8 + (height - height.mean()) / max(height.std(), 1e-3) * 0.18, 0, 1)
    nr = np.dstack([normal[..., 0], normal[..., 1], arm[..., 1]])
    aux = np.dstack([arm[..., 0], height, np.zeros_like(height)])
    return shown(colour), nr, aux


def resize(a, size):
    picture = Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255 + 0.5))
    return np.asarray(picture.resize((size, size), Image.LANCZOS))


def main():
    source = pathlib.Path(sys.argv[1])
    out = pathlib.Path(__file__).resolve().parent.parent / 'src/assets/walls'
    out.mkdir(parents=True, exist_ok=True)
    made = [prepare(source, i) for i in range(len(SETS))]
    meta = {
        'layers': SETS,
        'mean': [[round(float(v), 4) for v in linear(m[0]).reshape(-1, 3).mean(0)] for m in made],
        'rough': [round(float(m[1][..., 2].mean()), 4) for m in made],
    }
    for name, settings in OUT.items():
        for kind, (size, quality) in zip(('colour', 'normal', 'aux'), settings):
            # one picture, the layers one under another
            strip = np.concatenate([resize(m[('colour', 'normal', 'aux').index(kind)], size) for m in made])
            with tempfile.TemporaryDirectory() as tmp:
                png = pathlib.Path(tmp) / 'strip.png'
                Image.fromarray(strip).save(png)
                target = out / f'{kind}{"" if name == "full" else "-small"}.webp'
                subprocess.run(
                    ['cwebp', '-quiet', '-m', '6', '-sharp_yuv', '-q', str(quality), str(png), '-o', str(target)],
                    check=True,
                )
                print(target.name, size, target.stat().st_size)
    (out / 'maps.json').write_text(json.dumps(meta, indent=2) + '\n')


if __name__ == '__main__':
    main()
