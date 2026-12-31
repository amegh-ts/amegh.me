/* the finished picture: the scene is drawn in linear light, then tone mapped and graded in one pass, with a soft glow,
   speed lines and the three transitions (the web, the pull, the portal). No halftone and no misprint dots */
import * as THREE from 'three/webgpu';
import {
  abs,
  atan,
  clamp,
  dot,
  exp,
  float,
  floor,
  Fn,
  fract,
  length,
  log,
  max,
  min,
  mix,
  mod,
  pow,
  renderOutput,
  rtt,
  screenCoordinate,
  screenUV,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import type {Node} from 'three/webgpu';
import {bloom} from 'three/examples/jsm/tsl/display/BloomNode.js';
import {fxaa} from 'three/examples/jsm/tsl/display/FXAANode.js';
import {ao} from 'three/examples/jsm/tsl/display/GTAONode.js';
import {crisp} from '@/engine/core/crisp';
import {smoothShade} from '@/engine/core/occlusion';
import {U} from '@/engine/sky/uniforms';
import {compiled} from '@/engine/core/warm';
import {makeShafts} from '@/engine/core/shafts';
import {CINE, DEEP, PLAIN} from '@/engine/core/grade';
import {softFar} from '@/engine/core/lens';
import {live, look} from '@/engine/core/shared';
import {sample} from '@/engine/look/sample';

export type Post = ReturnType<typeof makePost>;
export type Finish = 'full' | 'lite';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

export function makePost(renderer_: unknown, mobile: boolean) {
  const renderer = renderer_ as THREE.WebGPURenderer;
  /* High and Cine draw without multisampling, so that the depth can be read for the corner shade, and smooth edges in
     the finished picture. Low has only the multisampling: smoothing the finished picture costs it sharpness */
  const options = {
      type: THREE.HalfFloatType,
      samples: DEEP ? 0 : mobile ? 2 : PLAIN ? 4 : 0,
      ...(DEEP && {depthTexture: new THREE.DepthTexture(4, 4)}),
    },
    now = new THREE.RenderTarget(4, 4, options),
    old = new THREE.RenderTarget(4, 4, {depthBuffer: false});
  live.target = now;
  const empty = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  empty.needsUpdate = true;

  const uniforms = {
    uRes: uniform(new THREE.Vector2(1, 1)),
    uR: uniform(1),
    uSpeed: uniform(0),
    uTime: uniform(0),
    uWipe: uniform(0),
    uPull: uniform(0),
    uPortal: uniform(0),
    uSide: uniform(1),
    uSplit: uniform(0),
    uTilt: uniform(0),
    uFocus: uniform(new THREE.Vector2(0.5, 0.5)),
    uGradeLow: uniform(new THREE.Color(1, 1, 1)),
    uGradeHigh: uniform(new THREE.Color(1, 1, 1)),
    uGrade: uniform(new THREE.Vector3(1, 1, 0)),
    /** how far off he is: what is well beyond him is out of focus at the top level */ uAway: uniform(20),
    /** how much of that there is */ uSoft: uniform(1),
    /** how much of the glow is kept: little when a low sun is in the picture */ uBloom: uniform(1),
  };
  const u = uniforms;
  const tOld = texture(old.texture);

  const INK = vec3(0.05, 0.03, 0.06),
    PAPER = vec3(1, 0.97, 0.93);
  /* the small shapes are real functions in the program: written out at each use, they made it twice the size */
  const h = Fn(([p]: [V2]) => fract(sin(dot(p, vec2(12.9898, 78.233))).mul(43758.5453))).setLayout({
    name: 'grain',
    type: 'float',
    inputs: [{name: 'p', type: 'vec2'}],
  }) as unknown as (p: V2) => F;
  const seg = Fn(([p, a, b]: [V2, V2, V2]) => {
    const q = p.sub(a),
      e = b.sub(a);
    return length(q.sub(e.mul(clamp(dot(q, e).div(dot(e, e)), 0, 1))));
  }).setLayout({
    name: 'segment',
    type: 'float',
    inputs: [
      {name: 'p', type: 'vec2'},
      {name: 'a', type: 'vec2'},
      {name: 'b', type: 'vec2'},
    ],
  }) as unknown as (p: V2, a: V2, b: V2) => F;
  const oval = (p: V2, r: V2): F => length(p.div(r)).sub(1).mul(min(r.x, r.y));
  /** 1 inside the shape, with a soft edge `e` wide */
  const fill = (d: F, e: F): F => smoothstep(e.negate(), e, d).oneMinus();

  /* his spider, head up. `run`: how much the legs work */
  const spiderShape = (c: V3, q: V2, e: F, run: F): V3 => {
    const sx = q.x.lessThan(0).select(float(-1), float(1)),
      beat = u.uTime.mul(run.mul(9).add(13)),
      m = vec2(abs(q.x), q.y);
    let leg: F = float(9);
    for (let i = 0; i < 4; i++) {
      const w = sin(beat.add(i * 2.1).add(sx.mul(1.6))).mul(run.mul(0.07).add(0.05)),
        y = 0.2 - i * 0.1,
        A = vec2(0.12, y * 0.8),
        B = vec2(0.46 + 0.05 * Math.sin(i * 2), y * 2.3 + 0.1).add(vec2(0, w)),
        C = vec2(0.66 - 0.1 * Math.abs(i - 1.5), y * 3.9 - 0.1).add(vec2(0, w.mul(2)));
      leg = min(leg, min(seg(m, A, B).sub(0.034), seg(m, B, C).sub(0.024)));
    }
    const body = min(oval(q.sub(vec2(0, -0.16)), vec2(0.21, 0.29)), oval(q.sub(vec2(0, 0.17)), vec2(0.155, 0.15))),
      all = min(body, leg);
    let out: V3 = mix(c, INK, fill(all.sub(0.045), e));
    out = mix(out, PAPER, fill(leg, e));
    out = mix(out, vec3(0.86, 0.1, 0.17), fill(body, e));
    out = mix(out, vec3(1), fill(oval(m.sub(vec2(0.068, 0.2)), vec2(0.052, 0.04)), e));
    return mix(out, INK, fill(abs(oval(q.sub(vec2(0, -0.16)), vec2(0.1, 0.15))).sub(0.018), e));
  };

  const spider = Fn(([c, q, e, run]: [V3, V2, F, F]) => spiderShape(c, q, e, run)).setLayout({
    name: 'spider',
    type: 'vec3',
    inputs: [
      {name: 'c', type: 'vec3'},
      {name: 'q', type: 'vec2'},
      {name: 'e', type: 'float'},
      {name: 'run', type: 'float'},
    ],
  }) as unknown as (c: V3, q: V2, e: F, run: F) => V3;

  /* `up` runs up the screen, as the old pass counted */
  const upUV = vec2(screenUV.x, screenUV.y.oneMinus());
  const big = max(u.uRes.x, u.uRes.y);

  /* first view of the page: a closed web that tears open from the middle while the spider climbs out on his thread */
  const web = (c: V3): V3 => {
    const px = float(1).div(big),
      p = upUV.sub(0.5).mul(u.uRes).div(big),
      r = length(p).add(1e-4),
      gone = u.uWipe.oneMinus(),
      a0 = atan(p.y, p.x).add(0.13).div(6.28318).mul(13),
      a = a0.add(sin(a0.mul(2.9)).mul(0.13)),
      f = fract(a),
      rr = r.mul(
        f
          .mul(f.oneMinus())
          .mul(4 * 0.17)
          .add(1),
      ),
      v = log(rr.div(0.035)).mul(2.7),
      g = fract(v),
      cell = h(vec2(mod(floor(a), 13), floor(v))),
      shut = clamp(
        r
          .mul(2)
          .add(1.15)
          .sub(gone.mul(2.9))
          .sub(cell.mul(0.35).mul(step(0.001, gone))),
        0,
        1,
      ),
      spoke = r.mul(sin(min(f, f.oneMinus()).mul(0.4833))),
      ring = min(g, g.oneMinus()).div(2.7).mul(rr),
      d = min(spoke, ring),
      room = min(r.mul(0.2417), rr.mul(0.186)),
      dark = mix(vec3(0.56, 0.04, 0.11), vec3(0.055, 0.03, 0.06), smoothstep(0, 0.42, r.add(cell.mul(0.07)))),
      grow = smoothstep(0.12, 1, shut);
    let out: V3 = mix(c, dark, fill(d.sub(room.mul(grow).mul(1.12)), px).mul(step(0.001, grow)));
    const line = min(float(1), r.mul(3))
      .mul(1.5)
      .add(1.3)
      .mul(px)
      .mul(max(float(1), big.div(1500)));
    out = mix(out, PAPER, fill(d.sub(line), px).mul(smoothstep(0, 0.1, shut)));
    const q = p.sub(vec2(0, gone.mul(gone).mul(1.5)));
    out = mix(out, PAPER, fill(q.y.greaterThan(0).select(abs(q.x), float(1)).sub(line.mul(1.3)), px));
    const size = min(float(0.155), min(u.uRes.x, u.uRes.y).mul(0.3).div(big));
    return spider(out, q.div(size), px.div(size), float(0));
  };

  /* long jumps: he webs the old picture and runs off with it like a sheet; the new place lies underneath */
  const hem = (n: F, e: F, s: F): F => {
    const w = sin(n.sub(0.2).div(0.3).mul(3.14159)),
      o = n.sub(0.5).mul(2);
    return e.add(smoothstep(0, 0.12, s).mul(w.mul(w).mul(0.022).add(o.mul(o).mul(0.085)))).add(
      sin(n.mul(23).add(u.uTime.mul(9)))
        .mul(0.006)
        .mul(s),
    );
  };
  const oldAt = (at: V2): V3 => tOld.sample(vec2(at.x, at.y.oneMinus())).rgb;
  const pull = (c: V3): V3 => {
    const px = float(1).div(u.uRes.x),
      tall = u.uRes.y.div(u.uRes.x),
      right = u.uSide.greaterThan(0),
      x = right.select(upUV.x, upUV.x.oneMinus()),
      size = mix(float(0.115), float(0.25), clamp(tall.sub(0.6).div(1.2), 0, 1)),
      t = u.uPull,
      came = smoothstep(0, 0.2, t),
      go = clamp(t.sub(0.34).div(0.66), 0, 1),
      s = smoothstep(0.2, 0.27, t)
        .mul(0.045)
        .sub(smoothstep(0.27, 0.34, t).mul(0.012))
        .add(pow(go, 1.75).mul(0.967)),
      e = float(1.03)
        .sub(s.mul(1.42))
        .add(sin(t.mul(62)).mul(0.007).mul(go)),
      E = hem(upUV.y, e, s),
      at = vec2(mix(size.mul(1.2).add(1), float(1).sub(size.mul(1.55)), came).sub(float(1.03).sub(e)), tall.mul(0.5));
    /* the sheet bunches up: narrower, with folds that deepen toward the pulled edge */
    const k = clamp(x.div(max(E, 0.001)), 0, 1),
      fold = sin(
        k
          .mul(34)
          .add(sin(upUV.y.mul(7)).mul(1.6))
          .sub(s.mul(9)),
      )
        .mul(smoothstep(0.05, 0.5, s))
        .mul(k),
      X = clamp(k.add(fold.mul(0.012)), 0, 1),
      sheet = oldAt(vec2(right.select(X, X.oneMinus()), upUV.y)).mul(fold.mul(0.24).add(1).sub(s.mul(0.12).mul(k))),
      rim = E.sub(x),
      w = tall.mul(0.004).add(0.0055),
      pulled = step(0.001, s);
    let edged: V3 = mix(sheet, vec3(1, 0.96, 0.88), step(rim, w.mul(1.7)).mul(pulled));
    edged = mix(edged, INK, max(step(rim, w.mul(0.45)), step(abs(rim.sub(w.mul(1.7))), w.mul(0.22))).mul(pulled));
    const under = c.mul(
      float(1).sub(
        exp(x.sub(E).mul(-15))
          .mul(0.55)
          .mul(smoothstep(0, 0.08, s)),
      ),
    );
    let out: V3 = x.lessThan(E).select(edged, under);
    const P = vec2(x, upUV.y.mul(tall)),
      shot = smoothstep(0.12, 0.2, t),
      line = px
        .mul(2.1)
        .mul(max(float(1), u.uRes.x.div(1500)))
        .mul(mix(float(1), float(1.15), clamp(tall.sub(0.6), 0, 1)));
    for (let i = 0; i < 3; i++) {
      const n = float(0.2 + 0.3 * i),
        to = vec2(hem(n, e, s).sub(0.004), n.mul(tall)),
        from = at.add(vec2(size.mul(0.3), 0)),
        d = seg(P, from, mix(from, to, shot)),
        on = step(0.001, shot);
      out = mix(out, INK, fill(d.sub(line.mul(2.1)), px).mul(on));
      out = mix(out, PAPER, fill(d.sub(line), px).mul(on));
      out = mix(out, PAPER, fill(length(P.sub(to)).sub(line.mul(3.4)), px).mul(step(0.99, shot)));
    }
    /* head toward the way he runs, leaning into it */
    const q0 = P.sub(at)
        .sub(vec2(0, size.mul(0.05).mul(sin(t.mul(62)))))
        .div(size),
      q = vec2(right.select(q0.y, q0.y.negate()), q0.x.negate());
    return spider(out, q, px.div(size), float(1));
  };

  /* every other long jump: a hole to the next place opens in the picture, its edge torn by glitches */
  const portal = (c: V3): V3 => {
    const t = u.uPull,
      tick = floor(u.uTime.mul(12)),
      band = floor(upUV.y.mul(34)),
      n = h(vec2(band, tick)),
      p = upUV.sub(0.5).mul(u.uRes).div(big),
      a = atan(p.y, p.x).add(u.uTime.mul(0.5)),
      r = length(p)
        .mul(
          sin(a.mul(6))
            .mul(0.09)
            .add(sin(a.mul(11).sub(u.uTime.mul(4))).mul(0.05))
            .add(1),
        )
        .add(
          n
            .sub(0.5)
            .mul(0.035)
            .mul(step(0.45, h(vec2(band, tick.add(7))))),
        ),
      open = smoothstep(0, 0.22, t)
        .mul(0.15)
        .add(sin(u.uTime.mul(20)).mul(0.01).mul(t.oneMinus()))
        .add(pow(clamp(t.sub(0.3).div(0.7), 0, 1), 2.1).mul(1.05)),
      e = r.sub(open),
      near = exp(e.mul(-9)),
      at = upUV.add(vec2(n.sub(0.5).mul(0.16).mul(near), 0)),
      s = near.mul(0.012).add(0.002),
      torn = vec3(oldAt(at.add(vec2(s, 0))).r, oldAt(at).g, oldAt(at.sub(vec2(s, 0))).b),
      ring = floor(e.mul(70)),
      red = vec3(1, 0.2, 0.32),
      cyan = vec3(0.12, 0.85, 0.95),
      col = floor(upUV.x.mul(22));
    let out: V3 = ring
      .lessThan(1)
      .select(
        vec3(1, 0.97, 0.9),
        ring.lessThan(2).select(red, ring.lessThan(3).select(cyan, ring.lessThan(4).select(INK, torn))),
      );
    out = mix(
      out,
      h(vec2(col, band.add(tick)))
        .lessThan(0.5)
        .select(red, cyan),
      step(0.965, h(vec2(col, band.sub(tick)))).mul(near),
    );
    return e.greaterThan(0).select(out, c);
  };

  /* the passes drawn at the scene's size, which is under the canvas's: resized with it */
  type Sized = {width: number | null; height: number | null; setSize(w: number, h: number): void};
  const sized: {pass: Sized; share: number}[] = [];
  const atScene = (node: unknown, share = 1, type: THREE.TextureDataType = THREE.UnsignedByteType) => {
    const pass = rtt(node as Node<'vec4'>, Math.ceil(now.width * share), Math.ceil(now.height * share), {type});
    sized.push({pass: pass as unknown as Sized, share});
    return pass;
  };
  /* one pixel of the scene, as a share of its picture */
  const texel = uniform(new THREE.Vector2(1, 1));
  const sizeScene = (width: number, height: number) => {
    now.setSize(width, height);
    texel.value.set(1 / now.width, 1 / now.height);
    for (const {pass, share} of sized) {
      pass.width = Math.ceil(width * share);
      pass.height = Math.ceil(height * share);
      pass.setSize(pass.width, pass.height);
    }
  };
  /* bloom and occlusion size themselves by the canvas: they are held to the scene */
  const held = <T extends object>(node: T) => {
    const own = node as unknown as {setSize(w: number, h: number): void},
      set = own.setSize.bind(own);
    own.setSize = () => set(now.width, now.height);
    return node;
  };

  const make = (full: boolean, shaded = false) => {
    const scene = texture(now.texture),
      film = shaded && CINE;
    /* the levels part here most of all: by night little else tells them from each other on a small screen */
    const print = film
      ? {glow: 0.85, reach: 0.75, from: 0.95, depth: 0.55, edge: 0.75}
      : shaded
        ? {glow: 0.65, reach: 0.5, from: 0.98, depth: 0.42, edge: 0.55}
        : {glow: 0.06, reach: 0.4, from: 1.05, depth: 0.22, edge: 0.2};
    let shade: F | null = null;
    if (shaded) {
      const occlusion = held(ao(texture(now.depthTexture!), null as unknown as Node<'vec3'>, live.camera!));
      occlusion.resolutionScale = 0.5;
      occlusion.radius.value = 1.3;
      occlusion.thickness.value = 1.2;
      occlusion.samples.value = 6;
      const soft = smoothShade(live.camera!, texture(now.depthTexture!), texel),
        half = atScene(soft.blur(occlusion.getTextureNode()), 0.5, THREE.HalfFloatType),
        smooth = soft.read(half);
      shade = mix(float(1), smooth.mul(smooth), 0.9);
    }
    const lens = film ? softFar(live.camera!, scene, texture(now.depthTexture!), texel, u.uAway, u.uSoft) : null,
      distance = lens && atScene(lens.blur, 0.5, THREE.HalfFloatType);
    /* taken now: the graph is built later, when `shafts` may be another */
    const beams = shaded ? shafts : null;
    const output = Fn(() => {
      /* the fringing on a landing, at half what the site asks for */
      const o = vec2(u.uSplit, u.uSplit.mul(-0.45)).mul(u.uR).div(u.uRes).mul(0.5);
      let hdr: V3 = scene.sample(screenUV).rgb;
      if (full)
        hdr = vec3(
          scene.sample(screenUV.add(vec2(o.x, o.y.negate()))).r,
          hdr.g,
          scene.sample(screenUV.sub(vec2(o.x, o.y.negate()))).b,
        );
      if (lens) hdr = lens.lay(hdr, distance as unknown as THREE.TextureNode);
      if (shade) hdr = hdr.mul(shade);
      if (beams) hdr = beams.apply(hdr);
      if (full) hdr = hdr.add(held(bloom(scene, print.glow, print.reach, print.from)).rgb.mul(u.uBloom));
      /* tone map, then give back the contrast and colour that the soft curve takes */
      const shown = renderOutput(vec4(hdr, 1), THREE.AgXToneMapping, THREE.SRGBColorSpace).rgb,
        curved = mix(shown, shown.mul(shown).mul(vec3(3).sub(shown.mul(2))), print.depth);
      let c: V3 = mix(vec3(dot(curved, vec3(0.2126, 0.7152, 0.0722))), curved, 1.16);
      /* a film's print: cool in the shade, warm in the light */
      if (film) {
        const light = smoothstep(0.1, 0.75, dot(c, vec3(0.3, 0.56, 0.14)));
        c = c.mul(mix(vec3(0.9, 1, 1.1), vec3(1.07, 1, 0.92), light));
      }
      const edge = upUV.sub(0.5);
      c = c.mul(float(1).sub(dot(edge, edge).mul(print.edge)));
      /* the season's tone over the whole picture; strong reds keep their strength */
      c = max(c.sub(0.42).mul(u.uGrade.y).add(0.42).add(c.oneMinus().mul(u.uGrade.z)), vec3(0));
      const g = dot(c, vec3(0.3, 0.56, 0.14)),
        red = smoothstep(0.12, 0.34, c.r.sub(max(c.g, c.b)));
      c = max(mix(vec3(g), c, mix(u.uGrade.x, max(u.uGrade.x, 1), red)), vec3(0));
      c = c.mul(mix(mix(u.uGradeLow, u.uGradeHigh, smoothstep(0.12, 0.72, g)), vec3(1), red.mul(0.6)));
      /* speed lines from where he is */
      const d = upUV.sub(u.uFocus).mul(vec2(u.uRes.x.div(u.uRes.y), 1)),
        turn = atan(d.y, d.x).mul(46),
        id = floor(turn),
        n = h(vec2(id, floor(u.uTime.mul(14)))),
        line = step(0.8, n).mul(smoothstep(0.1, 0.5, abs(fract(turn).sub(0.5))).oneMinus()),
        m = line.mul(smoothstep(n.mul(0.2).add(0.34), 0.85, length(d))).mul(u.uSpeed);
      c = mix(
        c,
        h(vec2(id, 3))
          .lessThan(0.5)
          .select(vec3(1, 0.95, 0.85), vec3(0.05, 0.04, 0.1)),
        m.mul(0.6),
      );
      if (full) {
        c = u.uPull.greaterThan(0).select(u.uPortal.greaterThan(0.5).select(portal(c), pull(c)), c);
        c = u.uWipe.greaterThan(0).select(web(c), c);
      }
      return vec4(c, 1);
    });
    const pipeline = new THREE.RenderPipeline(renderer);
    pipeline.outputColorTransform = false;
    /* graded and edge smoothed at the scene's size, then brought to the screen's own pixels along its edges and
       sharpened. The grain goes on after, so that it is as fine as the screen and is not sharpened */
    const graded = atScene(output()),
      smooth = PLAIN ? graded : atScene(fxaa(graded)),
      /* no film grain: only enough to keep the sky from banding, under one step of the screen's colour, and still */
      grain = h(screenCoordinate.xy).sub(0.5).div(255);
    pipeline.outputNode = vec4(crisp(smooth, texel).add(grain), 1);
    return pipeline;
  };
  const full = make(true),
    lite = make(false);
  /* the one with occlusion is made only for a desktop that stays at the full level, and warmed by drawing it under the
     plain one for a little while: its programs are made aside, and nothing shows until it takes over */
  let deep: THREE.RenderPipeline | null = null,
    warming = 0,
    prepared = false,
    shafts: ReturnType<typeof makeShafts> | null = null,
    /** the same two with the lighting sample's long beams, made only once it has its still shadow map */
    long: {shafts: ReturnType<typeof makeShafts>; deep: THREE.RenderPipeline} | null = null;

  const facing = new THREE.Vector3();
  /* the values the rest of the site writes each frame */
  const sync = () => {
    live.before.forEach(f => f());
    /* the season's tone and the hour's tints are let in a little: the light itself is already the hour's */
    u.uGradeLow.value.setScalar(1).lerp(U.uGradeLow.value, 0.05);
    u.uGradeHigh.value.setScalar(1).lerp(U.uGradeHigh.value, 0.15);
    u.uAway.value = Math.max(6, live.camera!.position.distanceTo(live.focus));
    const ahead = live.camera!.getWorldDirection(facing),
      into = THREE.MathUtils.smoothstep(ahead.dot(look.sunDir), 0.55, 0.9) * look.golden;
    u.uBloom.value = 1 - 0.8 * into;
    const g = U.uGrade.value;
    u.uGrade.value.set(1 + (g.x - 1) * 0.15, 1 + (g.y - 1) * 0.15, g.z * 0.15);
  };

  let fresh = true,
    /** something of this drawing was left out: its program is still being made */
    skipped = false,
    /** the finishing pass that last drew a whole picture: it stands in while another is made */
    last: THREE.RenderPipeline | null = null,
    /** what the page last asked for, to draw it again */
    asked: Finish = 'full',
    /** the light of a photograph, over what the frame sets */
    lamp = 1;
  /* once the city is up, nothing waits for a program again: one still being made is made aside, and what needs it is
     left out of the picture until it is ready (the shadow pass and new things on the way would otherwise stall a
     flight) */
  type Backend = {
    isWebGPUBackend?: boolean;
    createRenderPipeline(object: {pipeline: object}, waits: Promise<unknown>[] | null): void;
    draw(object: {pipeline: object}, info: unknown): void;
    get(of: object): {pipeline?: unknown};
  };
  let drawn = 0,
    /* a photograph must be whole: while one is taken, a program not yet made is made at once */
    photo = false,
    patched = false,
    /** what the drawing ahead has asked for, to be waited for */
    collecting: Promise<unknown>[] | null = null;
  /* two faults of the same kind, both ending in `setIndexBuffer ... not of type 'GPUBuffer'`.
     The engine uploads each buffer once per `info.render.calls`, which is rewritten below to mean drawing calls, as
     the site's own readouts expect: an upload was then passed over whenever a number came round again. The count of
     render passes, which only goes up, is used instead.
     And a buffer shared by two shapes (the culled copies, three's one sprite) is thrown away when either is disposed
     of, while an unchanging thing is not looked at again: every thing is looked at again after anything is thrown */
  type Geometries = {
    attributeCall: WeakMap<object, number>;
    attributes: {disposeVersion: number; has(a: object): boolean; update(a: object, type: unknown): void};
    updateAttribute(attribute: object, type: unknown): void;
    updateForRender(object: object): void;
  };
  let mended = false;
  const mend = () => {
    if (mended || !renderer.hasInitialized()) return;
    mended = true;
    const inner = renderer as unknown as {_geometries: Geometries; info: {calls: number}},
      geometries = inner._geometries,
      backend = renderer.backend as unknown as Backend & {
        getBufferAttribute(a: object): object;
      },
      paint = backend.draw,
      seen = new WeakMap<object, number>();
    geometries.updateAttribute = (attribute, type) => {
      const buffer = backend.getBufferAttribute(attribute);
      if (geometries.attributeCall.get(buffer) === inner.info.calls && geometries.attributes.has(buffer)) return;
      geometries.attributes.update(buffer, type);
      geometries.attributeCall.set(buffer, inner.info.calls);
    };
    backend.draw = (object, info) => {
      const thrown = geometries.attributes.disposeVersion;
      if (seen.get(object) !== thrown) {
        geometries.updateForRender(object);
        seen.set(object, thrown);
      }
      paint.call(backend, object, info);
    };
  };
  const neverWait = () => {
    const backend = renderer.backend as unknown as Backend,
      {createRenderPipeline: make, draw: paint} = backend;
    if (patched || !backend.isWebGPUBackend) return;
    patched = true;
    backend.createRenderPipeline = (object, given) =>
      make.call(backend, object, photo ? given : (given ?? collecting ?? []));
    backend.draw = (object, info) => {
      if (backend.get(object.pipeline).pipeline) paint.call(backend, object, info);
      else skipped = true;
    };
  };
  /* the finishing pass, the shadows and what the walk over the scene leaves out are asked for by drawing once before
     the city is shown, and waited for. Asked for at the first picture instead, they were made on the frame, and the
     page stood still for over a second */
  live.prepare = async () => {
    const {scene, camera} = live;
    if (!renderer.hasInitialized() || !scene || !camera || !live.target) return;
    mend();
    neverWait();
    const backend = renderer.backend as unknown as Backend,
      {createRenderPipeline: make, draw: paint} = backend;
    /* WebGL can make them aside too, and does so for this one drawing */
    if (!patched) {
      backend.createRenderPipeline = (object, given) => make.call(backend, object, given ?? waits);
      backend.draw = (object, info) => {
        if (backend.get(object.pipeline).pipeline) paint.call(backend, object, info);
      };
    }
    const waits: Promise<unknown>[] = [];
    collecting = waits;
    try {
      sync();
      renderer.setRenderTarget(now);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      /* both finishing passes, the one of this level last, so that a change of level finds the other made */
      const passes = live.tier === 'low' ? [full, lite] : [lite, full];
      /* on a light start only the one that is shown: the other is made if the level ever asks for it */
      for (const pipeline of live.light ? passes.slice(1) : passes) pipeline.render();
      /* and the deepest, for a desktop that starts at the full level: nothing of it comes in after the city is shown */
      if (DEEP && live.tier === 'full') {
        const {beams, pass} = deepen(scene, camera);
        beams?.render(renderer, now.width, now.height, true);
        renderer.setRenderTarget(null);
        pass.render();
        prepared = true;
      }
    } finally {
      collecting = null;
      if (!patched) Object.assign(backend, {createRenderPipeline: make, draw: paint});
    }
    await Promise.race([Promise.all(waits), new Promise(done => setTimeout(done, 20000))]);
  };
  /* the pass with occlusion and shafts, and the one with long beams once there are still maps: made the first time
     asked for */
  const deepen = (scene: THREE.Scene, camera: THREE.PerspectiveCamera) => {
    const sun = () =>
      scene.children.find(o => o.castShadow && (o as THREE.DirectionalLight).isDirectionalLight) as
        THREE.DirectionalLight | undefined;
    if (!deep) {
      /* the sun's shadow map is there once shadows have been drawn: the shafts are read from it */
      const from = sun();
      if (from?.shadow.map) shafts = makeShafts(from, now.depthTexture!, camera);
      deep = make(true, true);
    }
    const far = sample.weight > 0.01 && sample.far?.();
    if (far && !long) {
      const kept = shafts,
        made = makeShafts(sun()!, now.depthTexture!, camera, far);
      shafts = made;
      long = {shafts: made, deep: make(true, true)};
      shafts = kept;
    }
    return far && long ? {beams: long.shafts, pass: long.deep} : {beams: shafts, pass: deep};
  };
  const draw = (
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    into: THREE.RenderTarget | null = null,
    kind: Finish = 'full',
  ) => {
    if (!renderer.hasInitialized()) return false;
    /* the still level keeps the last picture on the canvas: one is drawn after each change of size, and no more */
    if (into === null && live.tier === 'still' && !fresh) return false;
    fresh = false;
    mend();
    if (into === null) drawn++;
    if (into === null && !photo) asked = kind;
    sync();
    if (live.stilled) u.uWipe.value = 0;
    renderer.info.reset();
    renderer.setRenderTarget(now);
    const lamps = lamp === 1 ? [] : (scene.children.filter(o => (o as THREE.Light).isLight) as THREE.Light[]),
      was = lamps.map(l => l.intensity);
    for (const l of lamps) l.intensity *= lamp;
    renderer.render(scene, camera);
    lamps.forEach((l, i) => (l.intensity = was[i]!));
    renderer.setRenderTarget(into);
    /* a picture cannot be read while it is being written */
    tOld.value = into === old ? empty : old.texture;
    /* the low level takes the plain pass, but the wipe and the pull live in the whole one */
    const moving = u.uWipe.value > 0 || u.uPull.value > 0;
    let shown = kind === 'lite' || (live.tier === 'low' && !moving) ? lite : full;
    if (DEEP && into === null && shown === full && live.tier === 'full' && (drawn > 100 || prepared)) {
      const {beams, pass} = deepen(scene, camera);
      warming ||= performance.now();
      /* made ahead with the rest, it is used from the first picture */
      const ready = prepared || performance.now() - warming > 3000;
      beams?.render(renderer, now.width, now.height, !ready);
      renderer.setRenderTarget(into);
      if (ready) shown = pass;
      else pass.render();
    }
    skipped = false;
    shown.render();
    /* not all of it is made yet: the pass before is shown over it until it is */
    if (!skipped) last = shown;
    else if (last && last !== shown) last.render();
    renderer.setRenderTarget(null);
    const count = renderer.info.render;
    count.calls = count.drawCalls;
    return true;
  };
  /* the edge smoothing draws its input once a frame: without a new frame, a second drawing in the same one would be
     the first again */
  const newFrame = () => (renderer as unknown as {_nodes: {nodeFrame: {update(): void}}})._nodes.nodeFrame.update();
  return {
    uniforms,
    draw,
    async warm() {
      await compiled(renderer as unknown as Parameters<typeof compiled>[0], new THREE.Group(), live.camera!);
    },
    keepOnly(_kind: Finish) {},
    /** the next drawing is made, whatever the level leaves out */
    redraw() {
      fresh = true;
    },
    /** draws the page's own picture again, after a photograph has left the canvas cleared */
    again() {
      if (!renderer.hasInitialized() || !live.scene || !live.camera) return;
      fresh = true;
      newFrame();
      draw(live.scene, live.camera, null, asked);
    },
    /** one finished picture of its own size, handed back as pixels, transitions left out. It is drawn on the canvas
        and copied off it at once, then the screen is drawn again: the browser only ever shows the last drawing */
    read(scene: THREE.Scene, camera: THREE.PerspectiveCamera, width: number, height: number, light = 1) {
      const sheet = document.createElement('canvas'),
        paper = sheet.getContext('2d', {willReadFrequently: true})!;
      sheet.width = width;
      sheet.height = height;
      if (!renderer.hasInitialized()) return paper.getImageData(0, 0, width, height);
      const size = renderer.getSize(new THREE.Vector2()),
        ratio = renderer.getPixelRatio(),
        res = u.uRes.value.clone(),
        kept = [u.uR.value, u.uWipe.value, u.uPull.value, u.uSplit.value];
      renderer.setDrawingBufferSize(width, height, 1);
      sizeScene(width, height);
      u.uRes.value.set(width, height);
      u.uR.value = height / 900;
      u.uWipe.value = u.uPull.value = u.uSplit.value = 0;
      fresh = true;
      newFrame();
      photo = true;
      lamp = light;
      draw(scene, camera, null, 'lite');
      lamp = 1;
      photo = false;
      paper.drawImage(renderer.domElement, 0, 0);
      renderer.setDrawingBufferSize(size.x, size.y, ratio);
      sizeScene(old.width, old.height);
      u.uRes.value.copy(res);
      fresh = true;
      [u.uR.value, u.uWipe.value, u.uPull.value, u.uSplit.value] = kept as [number, number, number, number];
      return paper.getImageData(0, 0, width, height);
    },
    keep(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
      u.uPull.value = u.uWipe.value = 0;
      draw(scene, camera, old);
      /* the passes draw once a frame: without a new one, the next drawing would show this picture again */
      newFrame();
    },
    resize(width: number, height: number, ratio: number) {
      fresh = true;
      sizeScene(Math.round(width * ratio), Math.round(height * ratio));
      old.setSize(now.width, now.height);
      u.uRes.value.set(width * ratio, height * ratio);
      u.uR.value = ratio;
    },
    dispose() {
      live.prepare = null;
      now.dispose();
      old.dispose();
      empty.dispose();
      full.dispose();
      deep?.dispose();
      shafts?.dispose();
      long?.shafts.dispose();
      long?.deep.dispose();
      lite.dispose();
      live.target = null;
    },
  };
}
