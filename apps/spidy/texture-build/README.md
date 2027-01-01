# Wall, street and roof textures

`pack.py` makes the pictures in `src/assets/walls` from scanned surfaces of [Poly Haven](https://polyhaven.com),
all under the [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) licence (no credit required).

Sets, 2K JPG (`Diffuse`, `nor_gl`, `arm`, `Displacement`), from `https://polyhaven.com/a/<name>`:
`brick_wall_001`, `brick_wall_003`, `sandstone_blocks_05`, `concrete_wall_003`, `white_plaster_02`, `asphalt_02`,
`concrete_pavers_02`, `bitumen`.

Put each set's four files in a folder of its name, then `python3 pack.py <that folder>`
(needs numpy, scipy, Pillow and `cwebp`). The sources are not kept in the repo.

What it does: takes the broad light and dark out of the colour so a repeated tile does not show, and writes three strips
of eight layers: colour, normal x and y with roughness, and occlusion with height. `-small` is for phones and the low
level.
