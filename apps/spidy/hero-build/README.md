# How the hero is made

Everything he wears is made here by code: no picture or model is taken from the film. `base.bin` is the body and masked head he starts from, made by `person.py` out of the MakeHuman base mesh and its shapes (CC0). How his skin follows his bones comes from the first body, "Superhero Male" by Quaternius (CC0).

```sh
pip install numpy scipy pillow opencv-python-headless
python3 art.py                          # writes the embroidery as SVG
PLAYWRIGHT=<folder of playwright> node draw.mjs art.json art     # draws it as PNG
python3 build.py ../src/assets          # hero.bin, the colours and the reliefs, with the phone copies
```

| File                           | What it makes                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------- |
| `art.py`                       | the suit and its colours                                                                    |
| `paint.py`                     | lays the suit on the body in 3D, so no seam shows                                           |
| `mh.py`, `fit.py`, `person.py` | `base.bin`: the body, put on his bones, and the masked head                                 |
| `muscle.py`                    | his muscles at rest, the shading between them, and what tightens when an arm moves          |
| `arms.py`                      | `arms.npz`: how his skin moves over shoulder, armpit and elbow, on top of his bones         |
| `body.py`                      | armlets and anklets                                                                         |
| `dhoti.py`                     | dhoti, pleats, sash and its tails, and how far each point may swing                         |
| `head.py`                      | the hair, locks made of strips with the strands painted on them (`hair.webp`), and the band |
| `kit.py`                       | reads and writes `hero.bin`                                                                 |

`python3 build.py ../src/assets midnight shape` makes only `hero.bin`. In a relief picture red is height and green is gold thread.

`python3 build.py ../src/assets hair shape` makes `hero.bin` and `hair.webp`. In `hair.webp` red is how light a strand is, green where there is hair, blue how deep it lies. His hair is drawn lock by lock: `LEFT`, `RIGHT`, `BACK` and `LOOSE` in `head.py` hold the points each lock runs through, and `lock()` lays strips of strands round it that run out in one curled tip. `FULL` and `THIN` take volume off the big side without shortening it. `sit()` in `body.py` sets his head closer to his shoulders than the body he was modelled on; the pictures are still drawn where his face lay before.

Only to change his build or his face (`mixof` and `HEAD` in `person.py`):

```sh
pip download --no-deps anny==0.6.2 && unzip anny-*.whl 'anny/data/mpfb2/*' -d anny   # the MakeHuman files, CC0
git show f3f167d:./base.bin > first.bin                                               # the first body
MAKEHUMAN=anny/anny/data/mpfb2 python3 person.py first.bin                            # base.bin
MAKEHUMAN=anny/anny/data/mpfb2 python3 arms.py                                        # arms.npz
```

Bones alone bend an arm like a rubber tube. So `arms.py` lays his body out afresh, from how it was modelled, in four poses (arm to the side, to the front, up, elbow bent) and keeps the difference; `src/engine/hero/flesh.ts` mixes these by where each arm points. The poses are in `joints.json`. After a change to the arms of the skeleton write it again with `JOINTS=write npx vitest run src/engine/hero/flesh.test.ts`, then run `arms.py` and `build.py`.

Then measure `shapes.ts` again. The outline of his eyes is in `art.py` and in `src/engine/hero/lens.ts`: change both.

Afterwards:

1. Put the new sums in `src/engine/lib/heroFiles.test.ts`.
2. Run the tests: `shapes.test.ts` holds the collision shapes against the mesh, `drape.test.ts` puts the cloth through every pose and a flight.
3. Take the pictures that show him again: `src/engine/core/stills/`, `src/assets/art/hero-cut.webp`, `src/assets/art/panel*.webp` and `public/share.jpg`.
