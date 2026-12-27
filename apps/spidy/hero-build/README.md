# How the hero is made

Everything he wears is made here by code: no picture or model is taken from the film. `base.bin` is the body and head he starts from ("Superhero Male" by Quaternius, CC0, repainted).

```sh
pip install numpy scipy pillow opencv-python-headless
python3 art.py                          # writes the embroidery as SVG
PLAYWRIGHT=<folder of playwright> node draw.mjs art.json art     # draws it as PNG
python3 build.py ../src/assets film     # hero.bin, the colours and the reliefs, with the phone copies
```

| File | What it makes |
| --- | --- |
| `art.py` | the embroidery, and three sets of colours: `film` (used), `midnight`, `marigold` |
| `paint.py` | lays the embroidery on the body in 3D, so no seam shows |
| `body.py` | shoulders, arms and waist; armlets and anklets |
| `dhoti.py` | dhoti, pleats, sash and its tails, and how far each point may swing |
| `head.py` | the mask, the hair and the band |
| `kit.py` | reads and writes `hero.bin` |

`python3 build.py ../src/assets film shape` makes only `hero.bin`. In a relief picture red is height and green is gold thread.

Afterwards:

1. Put the new sums in `src/engine/lib/heroFiles.test.ts`.
2. Run the tests: `shapes.test.ts` holds the collision shapes against the mesh, `drape.test.ts` puts the cloth through every pose and a flight.
3. Take the pictures that show him again: `src/engine/core/stills/`, `src/assets/art/hero-cut.webp`, `src/assets/art/panel*.webp` and `public/share.jpg`.
