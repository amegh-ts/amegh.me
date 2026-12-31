/* the walls and streets of the whole route. The same boxes and the same seeded choices as before; the look is worked
   out per pixel: brick, stone or glass, windows with rooms behind them, lit after dark. Near the camera built pieces
   stand in front of the boxes (see `detail.ts`) */
import * as THREE from 'three/webgpu';
import {
  abs,
  attribute,
  cameraViewMatrix,
  dFdx,
  dFdy,
  float,
  floor,
  fract,
  fwidth,
  max,
  mix,
  mod,
  normalWorld,
  normalWorldGeometry,
  normalize,
  positionWorld,
  smoothstep,
  step,
  texture,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import type {StopPlace} from '@/engine/core/types';
import {BLOCK, Z0} from '@/engine/city/layout';
import {wetten} from '@/realistic/rain';
import {PLAIN} from '@/engine/core/grade';
import {live, NOISE} from '@/engine/core/shared';
import {makeDetail} from './detail';
import {LAYER, sample, TILE} from './maps';
import {air, FLOOR, grime, h, masonry, pane, rgb, windowOf, type F, type V3} from './walls';

export function wallMat(places: StopPlace[]) {
  const s = air();
  const m = new THREE.MeshStandardNodeMaterial();
  /* the box is one unit; its place and size come from each copy's matrix, its seed and style from aInfo */
  const info = attribute<'vec3'>('aInfo', 'vec3'),
    seed = info.x,
    type = info.y,
    ground = info.z;
  const n = normalWorldGeometry,
    at = positionWorld,
    roof = step(0.5, n.y),
    sx = step(0.5, abs(n.x)),
    along = mix(at.x, at.z, sx),
    right = vec3(sx.oneMinus(), 0, sx);

  const curtain = step(1.5, type).mul(step(type, 2.5)),
    bay = mix(float(2.6), float(1.7), curtain).add(floor(seed.mul(7)).mul(0.1)),
    cell = vec2(along.div(bay), at.y.add(2).div(FLOOR)),
    id = floor(cell),
    f = fract(cell),
    w = fwidth(cell).max(vec2(0.001)),
    box = (x0: F, x1: F, y0: F, y1: F) =>
      smoothstep(x0.sub(w.x), x0.add(w.x), f.x)
        .mul(smoothstep(x1.sub(w.x), x1.add(w.x), f.x).oneMinus())
        .mul(smoothstep(y0.sub(w.y), y0.add(w.y), f.y))
        .mul(smoothstep(y1.sub(w.y), y1.add(w.y), f.y).oneMinus()),
    pane0 = windowOf(seed, type).at,
    x0 = pane0.x,
    x1 = pane0.y,
    y0 = pane0.z,
    y1 = pane0.w,
    /* some buildings draw a line at every floor */
    floors = step(0.55, h(vec2(floor(seed.mul(131)), 2))).mul(step(f.y, 0.05)),
    glass = box(x0, x1, y0, y1).mul(roof.oneMinus()),
    frame = box(x0.sub(0.04), x1.add(0.04), y0.sub(0.05), y1.add(0.04)).mul(roof.oneMinus()).sub(glass).max(0),
    far = smoothstep(0.3, 0.8, max(w.x, w.y));

  const uvw = vec2(along, at.y),
    stone = masonry(uvw, seed, type, at.x.mul(n.z).sub(at.z.mul(n.x)), {is: roof, at: at.xz}),
    room = pane(id, f.sub(vec2(x0, y0)).div(vec2(x1.sub(x0), y1.sub(y0))), seed, type, right, n, float(0));
  const low = ground
    .mul(smoothstep(-2, 10, at.y).oneMinus())
    .mul(0.13)
    .oneMinus();
  const inPane = f.sub(vec2(x0, y0)).div(vec2(x1.sub(x0), y1.sub(y0))),
    foot = ground
      .mul(smoothstep(-2, 2.5, at.y).oneMinus())
      .mul(0.3)
      .oneMinus();
  let wall: V3 = stone.colour
    .mul(low)
    .mul(foot)
    .mul(mix(grime(uvw, inPane, f.y), float(1), far));
  wall = mix(wall, stone.trim, max(max(frame, step(f.y, 0.035).mul(curtain)), floors));
  wall = mix(wall, rgb(0x3f5232), s.moss.mul(smoothstep(0.6, 0.85, texture(NOISE, uvw.mul(0.05)).r)).mul(0.5));

  if (PLAIN) {
    const tone = h(vec2(floor(seed.mul(97)), 5)),
      base = mix(mix(rgb(0x8a5a45), rgb(0xb79a76), step(0.4, tone)), rgb(0x8d8f94), step(0.72, tone)),
      wallP = mix(base.mul(low).mul(foot), rgb(0x3c4652), curtain),
      share = glass.mul(far.oneMinus()).add(mix(float(0.3), float(0.75), curtain).mul(far).mul(roof.oneMinus())),
      lit = step(0.62, h(id.add(seed)));
    m.colorNode = mix(mix(mix(wallP, wallP.mul(1.25), frame), rgb(0x232b36), share), rgb(0x6d6963), roof);
    m.roughness = 0.8;
    m.emissiveNode = rgb(0xffb870)
      .mul(lit)
      .mul(mix(glass, float(0.12), far))
      .mul(0.55)
      .mul(s.night)
      .mul(roof.oneMinus());
    return m as never;
  }
  /* a flat roof: felt in sheets, with small stains only: broad ones read as holes from above */
  const flat = at.xz,
    stain = texture(NOISE, flat.mul(0.31)),
    sheet = fract(flat.div(vec2(3.4, 2.2))),
    seam = max(step(sheet.x, 0.012), step(sheet.y, 0.018)),
    top = rgb(0x55524e)
      .mul(
        h(floor(flat.div(vec2(3.4, 2.2))))
          .mul(0.12)
          .add(0.94),
      )
      .mul(stone.scan.ratio)
      .mul(stain.a.sub(0.5).mul(0.22).add(1))
      .mul(smoothstep(0.66, 0.8, stain.r).mul(-0.14).add(1))
      .mul(seam.mul(-0.3).add(1));

  /* from far off the windows of a building melt into one tone */
  const share = glass.mul(far.oneMinus()).add(mix(float(0.3), float(0.75), curtain).mul(far).mul(roof.oneMinus()));
  m.colorNode = mix(mix(wall, room.colour, share), top, roof).mul(float(1).sub(s.wet.mul(0.3).mul(share.oneMinus())));
  m.roughnessNode = mix(
    mix(
      mix(stone.rough, float(0.45), s.wet),
      mix(float(0.9), float(0.3), s.wet.mul(smoothstep(0.4, 0.7, stain.a))),
      roof,
    ),
    room.rough.add(far.mul(0.25)),
    share,
  );
  m.metalnessNode = share.mul(room.metal);
  const bump = vec2(
      smoothstep(x0, x0.add(0.06), f.x)
        .oneMinus()
        .sub(smoothstep(x1.sub(0.06), x1, f.x)),
      smoothstep(y1.sub(0.06), y1, f.y).sub(smoothstep(y0, y0.add(0.06), f.y).oneMinus()),
    ).mul(frame.add(glass.mul(0.6))),
    side = normalize(vec3(n.z, 0, n.x.negate()).add(vec3(0, 0, roof.mul(0.001)))),
    /* the scan's own relief: joints and stones on a wall, grit on a roof */
    relief = side
      .mul(stone.lean.x)
      .add(vec3(0, stone.lean.y, 0))
      .mul(share.oneMinus().mul(frame.oneMinus()).mul(roof.oneMinus()))
      .add(vec3(stone.scan.lean.x, 0, stone.scan.lean.y.negate()).mul(roof));
  m.normalNode = normalize(
    cameraViewMatrix.mul(
      vec4(
        normalize(
          n
            .add(side.mul(bump.x.mul(0.5).mul(far.oneMinus())))
            .add(vec3(0, bump.y.mul(0.5).mul(far.oneMinus()), 0))
            .add(relief),
        ),
        0,
      ),
    ).xyz,
  );
  /* one warm average far off, so towers do not sparkle */
  m.emissiveNode = mix(
    room.emissive.mul(glass),
    rgb(0xffb870)
      .mul(h(id.add(seed)).mul(0.05))
      .mul(s.night),
    far,
  )
    .mul(roof.oneMinus())
    .add(wall.mul(s.pool(n)).mul(roof.oneMinus()).mul(0.9));
  const wetted = wetten(m, {porosity: 0.55});
  live.ready.add(() => makeDetail(wetted, places));
  return wetted as THREE.MeshStandardNodeMaterial;
}

export function groundMat(_mobile: boolean) {
  const s = air();
  const m = new THREE.MeshStandardNodeMaterial();
  const at = positionWorld,
    x = at.x,
    z = at.z,
    ax = abs(x),
    w = fwidth(at.xz).max(vec2(0.001)),
    band = (v: F, half: number, soft: F) => smoothstep(float(half).sub(soft), float(half).add(soft), abs(v)).oneMinus(),
    cz = mod(float(Z0).sub(z), BLOCK).sub(76),
    avenue = band(x, 7.4, w.x),
    cross = band(cz, 4.6, w.y).mul(step(7.4, ax)),
    asphalt = max(avenue, cross),
    kerb = band(ax.sub(7.55), 0.18, w.x).mul(cross.oneMinus()),
    gutter = band(ax.sub(7.15), 0.22, w.x).mul(cross.oneMinus()),
    line = max(band(ax.sub(0.14), 0.06, w.x), band(ax.sub(3.6), 0.06, w.x).mul(step(0.55, fract(z.div(7))))).mul(
      avenue,
    ),
    zebra = band(abs(cz).sub(6.4), 1.1, w.y)
      .mul(step(0.5, fract(x.div(1.2))))
      .mul(avenue);
  if (PLAIN) {
    m.colorNode = mix(mix(mix(rgb(0x89857e), rgb(0x434345), asphalt), rgb(0x9d9a93), kerb), rgb(0xbfbaa9), max(line, zebra).mul(0.8));
    m.emissiveNode = (m.colorNode as V3).mul(s.pool(normalWorld)).mul(1.9);
    m.roughness = 0.9;
    return m as unknown as THREE.MeshStandardMaterial;
  }
  const fine = texture(NOISE, at.xz.mul(0.53)),
    mid = texture(NOISE, at.xz.mul(0.071)),
    broad = texture(NOISE, at.xz.mul(0.013)),
    /* asphalt, concrete kerbs or pavers under this pixel: one look for all three */
    onKerb = step(0.5, kerb),
    onRoad = step(0.5, asphalt),
    layer = mix(mix(float(LAYER.pavers), float(LAYER.concrete), onKerb), float(LAYER.asphalt), onRoad),
    tile = mix(
      mix(float(TILE[LAYER.pavers]!), float(TILE[LAYER.concrete]!), onKerb),
      float(TILE[LAYER.asphalt]!),
      onRoad,
    ),
    scan = sample(layer, at.xz.div(tile), [dFdx(at.xz).div(tile), dFdy(at.xz).div(tile)]),
    paving = rgb(0x89857e).mul(scan.ratio).mul(scan.ao).mul(mid.a.sub(0.5).mul(0.35).add(1)),
    /* where wheels run it is polished and darker; patches and cracks elsewhere */
    wheel = band(abs(ax.sub(1.9)).sub(0.75), 0.35, float(0.3)).add(band(abs(ax.sub(5.4)).sub(0.75), 0.35, float(0.3))),
    patch = step(0.66, texture(NOISE, floor(at.xz.div(vec2(2.4, 5))).mul(0.137)).r),
    crack = smoothstep(0.012, 0.03, abs(texture(NOISE, at.xz.mul(0.09)).b.sub(0.5)))
      .oneMinus()
      .mul(step(0.5, broad.a)),
    tar = rgb(0x434345)
      .mul(mix(vec3(1), scan.ratio, 1.15))
      .mul(mid.r.sub(0.5).mul(0.35).add(1))
      .mul(wheel.mul(-0.2).add(1))
      .mul(patch.mul(-0.22).add(1))
      .mul(crack.mul(-0.25).add(1)),
    /* drain gratings in the gutter and a manhole now and then */
    grate = band(mod(z, 19).sub(9.5), 0.45, w.y)
      .mul(gutter)
      .mul(step(0.5, fract(z.mul(7)))),
    hole = vec2(x.sub(1.9), mod(z, 31).sub(15.5)),
    cover = smoothstep(0.42, 0.46, hole.length()).oneMinus().mul(avenue),
    /* paint is rubbed thin where wheels cross it, and flakes */
    paintWear = smoothstep(0.3, 0.62, fine.r.add(mid.g.sub(0.5)))
      .mul(wheel.mul(-0.35).add(1))
      .mul(fine.g.mul(0.5).add(0.7));
  let c: V3 = mix(paving, tar, asphalt);
  /* kerb stones a metre long, with their joints */
  c = mix(
    c,
    rgb(0x9d9a93)
      .mul(scan.ratio)
      .mul(mid.a.mul(0.3).add(0.85))
      .mul(step(0.05, fract(z)).mul(0.3).add(0.7))
      .mul(
        h(vec2(floor(z), x.sign()))
          .mul(0.2)
          .add(0.9),
      ),
    kerb,
  );
  c = mix(c, c.mul(0.6), gutter.mul(0.7));
  /* paint lies thin over the grain of the road: its cracks show through */
  c = mix(c, rgb(0xbfbaa9).mul(mix(vec3(1), scan.ratio, 0.35)), max(line, zebra).mul(paintWear).mul(0.9));
  c = mix(
    c,
    rgb(0x444345).mul(
      step(0.5, fract(hole.x.mul(6)))
        .mul(0.3)
        .add(0.8),
    ),
    cover,
  );
  c = c.mul(grate.mul(-0.75).add(1));
  m.colorNode = c;
  m.roughnessNode = scan.rough.add(0.04).sub(wheel.mul(asphalt).mul(0.18)).clamp(0.5, 0.97).sub(cover.mul(0.4));
  const lean = scan.lean.mul(cover.oneMinus());
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(normalize(vec3(lean.x, 1, lean.y.negate())), 0)).xyz);
  m.metalnessNode = cover.mul(0.6);
  const broken = fine.a.mul(0.8).add(0.3);
  m.emissiveNode = c.mul(s.pool(normalWorld)).mul(1.9).add(s.streaks().mul(s.wet).mul(broken).mul(0.9));
  return wetten(m, {porosity: 0.75, pools: true, height: scan.height}) as unknown as THREE.MeshStandardMaterial;
}
