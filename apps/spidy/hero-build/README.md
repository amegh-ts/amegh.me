# How the hero is made

Everything he wears is made here by code: no picture or model is taken from the film. `base.bin` is the body and masked head he starts from, made by `person.py` out of the MakeHuman base mesh and its shapes (CC0). How his skin follows his bones comes from the first body, "Superhero Male" by Quaternius (CC0).

```sh
pip install numpy scipy pillow opencv-python-headless
python3 art.py                          # writes the embroidery as SVG
PLAYWRIGHT=<folder of playwright> node draw.mjs art.json art     # draws it as PNG
python3 build.py ../src/assets          # hero.bin, the colours and the reliefs, with the phone copies
```

| File                           | What it makes                                                                                |
| ------------------------------ | -------------------------------------------------------------------------------------------- |
| `art.py`                       | the suit and its colours                                                                     |
| `paint.py`                     | lays the suit on the body in 3D, so no seam shows                                            |
| `mh.py`, `fit.py`, `person.py` | `base.bin`: the body, put on his bones, and the masked head                                  |
| `body.py`                      | armlets and anklets                                                                          |
| `dhoti.py`                     | dhoti, pleats, sash and its tails, and how far each point may swing                          |
| `head.py`                      | the hair, thin strips in layers with the strands painted on them (`hair.webp`), and the band |
| `kit.py`                       | reads and writes `hero.bin`                                                                  |

`python3 build.py ../src/assets midnight shape` makes only `hero.bin`. In a relief picture red is height and green is gold thread.

`python3 build.py ../src/assets hair shape` makes `hero.bin` and `hair.webp`. In `hair.webp` red is how light a strand is, green where there is hair, blue how deep it lies. `grow()` lets each hair leave his scalp, `cut()` says how long and how high it goes, `LAYERS` how many strips there are.

Only to change his build or his face (`mixof` and `HEAD` in `person.py`):

```sh
pip download --no-deps anny==0.6.2 && unzip anny-*.whl 'anny/data/mpfb2/*' -d anny   # the MakeHuman files, CC0
git show f3f167d:./base.bin > first.bin                                               # the first body
MAKEHUMAN=anny/anny/data/mpfb2 python3 person.py first.bin                            # base.bin
```

Then measure `shapes.ts` again. The outline of his eyes is in `art.py` and in `src/engine/hero/lens.ts`: change both.

Afterwards:

1. Put the new sums in `src/engine/lib/heroFiles.test.ts`.
2. Run the tests: `shapes.test.ts` holds the collision shapes against the mesh, `drape.test.ts` puts the cloth through every pose and a flight.
3. Take the pictures that show him again: `src/engine/core/stills/`, `src/assets/art/hero-cut.webp`, `src/assets/art/panel*.webp` and `public/share.jpg`.
