/* the portal as one picture per pixel. Units: the middle of the screen is 0, and a length of 1 is about half a screen.
   u_t runs smoothly (the fall), u_step counts twelve drawings a second (the hand-drawn shapes) */
export const PIECES = 20;

export const VERTEX = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`;

export const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 u_res;
uniform float u_unit, u_css, u_far, u_t, u_step, u_grow, u_edge, u_open, u_fall;
uniform vec2 u_core, u_mouth;
uniform vec2 u_from; /* where the crossing's rings are */
uniform vec4 u_radii; /* and how big each of the four is */
uniform sampler2D u_jag; /* their corners: a row each, with the two chances that set a corner */
uniform vec3 u_glitch; /* kind (0 none, 1 bands slide, 2 inks swap, 3 web doubled), seed, strength */
uniform vec4 u_whip;
uniform vec2 u_whipAt; /* head and tail along the line */
uniform vec4 u_p[${PIECES}]; /* place, size, turn */
uniform vec4 u_q[${PIECES}]; /* kind, ink, blur, alpha */

const vec3 INK = vec3(0.051, 0.043, 0.102);
const vec3 HOT = vec3(1.0, 0.180, 0.533);
const vec3 CYAN = vec3(0.133, 0.780, 1.0);
const vec3 SUN = vec3(1.0, 0.824, 0.247);
const vec3 VIOLET = vec3(0.478, 0.173, 0.941);
const vec3 RED = vec3(0.769, 0.078, 0.165);
const vec3 PAPER = vec3(1.0, 0.961, 0.882);
const float TAU = 6.2831853;
const float SPOKES = 13.0;

float hash(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
float hash2(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
/* 1 inside, for a signed distance below 0; one pixel soft */
float fill(float d) { return clamp(0.5 - d * u_unit, 0.0, 1.0); }

/* the angle with the spokes pulled unevenly apart */
float uneven(float a) { return a + 0.11 * sin(3.0 * a + 1.0) + 0.07 * sin(5.0 * a + 4.0); }

struct Web { float r; float d; float sector; float across; float ring; float along; float spoke; float thread; };

/* where a point lies in the tunnel: its ring, its sector, and how far it is from the nearest threads */
Web web(vec2 p, float twist) {
  Web w;
  float r0 = length(p - u_core);
  /* the far end of the tunnel is off centre, its mouth is not */
  vec2 q = p - mix(u_core, u_mouth, smoothstep(0.0, 1.5, r0));
  w.r = length(q) + 0.0001;
  float depth = 0.62 / (w.r + 0.07);
  float a = atan(q.y, q.x) + twist + depth * 0.16 + 0.05 * sin(depth * 1.7 + u_t * 0.6);
  float jit = hash(floor(u_step) * 0.37 + floor(uneven(a) / TAU * SPOKES)) - 0.5;
  float s = uneven(a) / TAU * SPOKES;
  w.sector = mod(floor(s), SPOKES);
  w.across = fract(s);
  /* threads hang between the spokes */
  float sag = sin(3.14159 * w.across);
  float d = depth + u_fall - sag * (0.13 + 0.03 * jit);
  d += 0.16 * sin(d * 2.3) + 0.07 * sin(d * 5.3 + 2.0);
  w.d = d / 0.52;
  w.ring = floor(w.d);
  w.along = fract(w.d);
  float grow = (w.r + 0.07) * (w.r + 0.07) / 0.62 * 0.52;
  w.thread = min(w.along, 1.0 - w.along) * grow;
  w.spoke = min(w.across, 1.0 - w.across) * TAU / SPOKES * w.r;
  return w;
}

float strands(Web w, float fat) {
  float wide = (0.0022 + 0.0085 * w.r * w.r) * fat;
  float near = smoothstep(0.09, 0.26, w.r);
  float heavy = 0.55 + 0.9 * hash(w.ring * 3.1);
  return max(fill(w.thread - wide * heavy), fill(w.spoke - wide * 0.8)) * near;
}

/* a field of print dots; 'amount' 0 to 1 sets their size */
float dots(vec2 at, float gap, float amount) {
  vec2 g = mat2(0.966, 0.259, -0.259, 0.966) * at / gap;
  float d = length(fract(g) - 0.5);
  return clamp((sqrt(clamp(amount, 0.0, 1.0)) * 0.66 - d) * gap * u_css + 0.5, 0.0, 1.0) * step(0.02, amount);
}

vec3 ringInk(float k, float swap) {
  float h = floor(mod(k, 7.0));
  vec3 c = INK;
  if (h == 1.0) c = mix(VIOLET, RED, swap) * 0.62;
  else if (h == 3.0) c = mix(RED, VIOLET, swap) * 0.8;
  else if (h == 4.0) c = INK * 1.7;
  else if (h == 5.0) c = VIOLET * 0.38;
  else if (h == 6.0) c = mix(HOT, VIOLET, 0.55 + 0.45 * swap) * 0.7;
  return c;
}

vec3 tunnel(vec2 p, vec2 frag) {
  float swap = step(1.5, u_glitch.x) * (1.0 - step(2.5, u_glitch.x));
  Web w = web(p, u_t * 0.09);
  float r = w.r;
  /* plates out of register, further out the further from the middle */
  vec2 off = normalize(p + 0.0001) * (0.8 + 4.5 * dot(p, p) / (u_far * u_far)) * u_css / u_unit;
  vec3 col = ringInk(w.ring, swap);
  float cell = hash2(vec2(mod(w.ring, 41.0), w.sector));
  if (cell > 0.8) col = mix(VIOLET * 0.75, RED, step(0.9, cell));
  if (cell > 0.95) col = mix(CYAN, HOT, swap) * 0.8;
  if (cell < 0.22) col = INK;
  /* one side of each facet is in shadow, with a hard edge */
  if (w.across + w.along * 0.6 > 1.05) col = mix(col, INK, 0.45);
  float facing = 0.5 + 0.5 * dot(normalize(p - u_core + 0.0001), vec2(cos(u_t * 0.4), sin(u_t * 0.4)));
  float light = smoothstep(1.5, 0.15, r) * 0.55 + facing * 0.3 + (w.along - 0.6) * 0.8;
  vec3 tone = w.across < 0.5 ? HOT : mix(CYAN, VIOLET, step(0.55, hash(w.ring)));
  if (swap > 0.5) tone = tone.bgr;
  float gap = (5.0 + 5.0 * smoothstep(0.1, 1.4, r)) * u_css;
  col = mix(col, tone, dots(frag, gap / u_css, light - 0.25) * (cell < 0.22 ? 0.45 : 0.9));
  /* every ring throws a hard shadow on the one behind it, which is what stacks them in depth */
  float under = step(w.along, 0.3 + 0.08 * sin(3.14159 * w.across));
  col = mix(col, INK, under * 0.72 * smoothstep(0.16, 0.4, r));
  col = mix(col, INK, step(w.along, 0.52) * (1.0 - under) * 0.3 * smoothstep(0.16, 0.4, r));
  /* and the mouth falls away into black at the corners */
  col = mix(col, INK, smoothstep(0.75, 1.0, r / u_far) * 0.45);
  /* the deep end, in flat steps */
  float deep = r + 0.025 * sin(atan(p.y - u_core.y, p.x - u_core.x) * 7.0 + u_step * 2.1);
  col = mix(col, VIOLET, smoothstep(0.34, 0.1, deep) * 0.8);
  col = mix(col, HOT, dots(frag, 5.0, smoothstep(0.34, 0.12, deep)));
  /* the strands: a black cut under them, then the two colour plates and the paper one */
  col = mix(col, INK, strands(w, 2.6));
  float c = strands(web(p + off, u_t * 0.09), 1.0);
  float m = strands(web(p - off, u_t * 0.09), 1.0);
  float k = strands(w, 0.8);
  float key = hash(w.ring * 7.7);
  col = mix(col, CYAN, c);
  col = mix(col, HOT, m);
  col = mix(col, mix(PAPER, VIOLET, step(0.34, key)), k * step(0.12, key));
  col = mix(col, PAPER, c * m * step(0.6, key));
  if (u_glitch.x > 2.5) col = mix(col, SUN, strands(web(p * 1.07 + off * 3.0, u_t * 0.09 + 0.19), 0.8) * 0.9);
  /* streaks of the fall */
  float an = atan(p.y - u_core.y, p.x - u_core.x) / TAU * 90.0;
  float lane = hash(floor(an) + floor(u_step / 2.0) * 13.0);
  float run = fract(hash(floor(an)) * 7.0 + 0.5 / (r + 0.1) + u_t * 1.3);
  if (lane > 0.93) col = mix(col, lane > 0.975 ? PAPER : CYAN, step(0.72, run) * step(abs(fract(an) - 0.5), (run - 0.72) * 1.3) * smoothstep(0.2, 0.55, r));
  return col;
}

float star(vec2 v, float size, float points, float seed, float rough) {
  float a = atan(v.y, v.x) / TAU * points + seed * 0.13;
  float i = floor(a);
  float tip = mix(hash(i + seed), hash(mod(i + 1.0, points) + seed), fract(a));
  float zig = abs(fract(a) - 0.5) * 2.0;
  return length(v) - size * (1.0 + rough * (zig - 0.5) + rough * (tip - 0.5));
}

/* the bright, restless far end */
vec3 heart(vec3 col, vec2 p, vec2 frag) {
  vec2 v = p - u_core;
  float l = length(v);
  float s = floor(u_step);
  col = mix(col, PAPER, dots(frag, 6.0, (0.42 - l) * 2.0) * 0.85);
  float beat = 1.0 + 0.16 * (hash(s * 0.71) - 0.5) + 0.08 * sin(u_t * 5.0);
  v /= beat * 1.3 * (0.35 + 0.65 * u_grow);
  /* long spikes of light reaching out of it */
  col = mix(col, PAPER, fill(star(v, 0.12, 17.0, s * 5.3, 1.35)) * step(0.075, length(v)) * 0.9);
  col = mix(col, INK, fill(star(v, 0.128, 11.0, s * 1.7, 0.75)));
  col = mix(col, HOT, fill(star(v + vec2(0.006, -0.004), 0.11, 11.0, s * 1.7, 0.8)));
  col = mix(col, CYAN, fill(star(v - vec2(0.008, 0.005), 0.088, 9.0, s * 2.9, 0.7)));
  col = mix(col, SUN, fill(star(v, 0.072, 9.0, s * 2.3, 0.65)));
  col = mix(col, PAPER, fill(star(v, 0.046, 7.0, s * 3.1, 0.6)));
  return col;
}

vec3 pick(float i) {
  if (i < 0.5) return HOT;
  if (i < 1.5) return CYAN;
  if (i < 2.5) return VIOLET;
  if (i < 3.5) return SUN;
  return RED;
}

float comb(vec2 v) {
  v = abs(v.yx);
  return max(v.x * 0.866 + v.y * 0.5, v.y);
}

/* signed distance of a glass splinter or a comb cell, in its own size */
float body(vec2 v, float kind, float seed) {
  if (kind > 0.5) return min(comb(v - vec2(-0.36, -0.2)), min(comb(v - vec2(0.36, -0.2)), comb(v - vec2(0.0, 0.42)))) - 0.33;
  /* long splinters, no two cut alike */
  float d = dot(v, vec2(0.0, 1.0)) - 0.14 - 0.24 * hash(seed);
  d = max(d, dot(v, vec2(0.94, -0.34)) - 0.45 - 0.4 * hash(seed + 3.0));
  d = max(d, dot(v, vec2(-0.6, -0.8)) - 0.18 - 0.2 * hash(seed + 2.0));
  d = max(d, dot(v, vec2(-0.99, 0.12)) - 0.6 - 0.3 * hash(seed + 4.0));
  d = max(d, dot(v, vec2(0.5, 0.866)) - 0.28 - 0.3 * hash(seed + 6.0));
  return d;
}

/* everything tumbling past, far to near. Returns how much of the pixel is covered */
float pieces(inout vec3 col, vec2 p, vec2 frag) {
  float cover = 0.0;
  for (int i = 0; i < ${PIECES}; i++) {
    vec4 P = u_p[i];
    vec4 Q = u_q[i];
    vec2 v = p - P.xy;
    float size = P.z;
    if (Q.a <= 0.0 || dot(v, v) > size * size * 2.0) continue;
    float cs = cos(P.w), sn = sin(P.w);
    v = mat2(cs, -sn, sn, cs) * v / size;
    float seed = float(i) * 7.0;
    float d = body(v, Q.x, seed) * size;
    float soft = Q.z * size * 0.09 + 1.0 / u_unit;
    float in_ = smoothstep(soft, -soft, d);
    float edge = 0.006 + size * 0.025;
    float out_ = smoothstep(soft, -soft, d - edge);
    if (out_ <= 0.0) continue;
    vec3 ink = pick(Q.y);
    float half_ = step(0.0, v.x * 0.6 + v.y + 0.25 * (hash(seed + 5.0) - 0.5));
    /* glass: what is behind shows through, tinted */
    vec3 face = mix(col * 0.45 + ink * 0.55, ink, half_ * 0.75);
    face = mix(face, PAPER, dots(frag, 6.0, half_ * (v.y - 0.02)) * 0.8);
    if (Q.x > 0.5) {
      /* the walls of the cells */
      float wall = min(abs(comb(v - vec2(-0.36, -0.2)) - 0.33), min(abs(comb(v - vec2(0.36, -0.2)) - 0.33), abs(comb(v - vec2(0.0, 0.42)) - 0.33)));
      face = mix(face, PAPER, smoothstep(soft, -soft, (wall - 0.035) * size) * 0.85);
    }
    vec3 rim = mix(INK, v.y - v.x > 0.0 ? PAPER : ink, smoothstep(soft, -soft, -d - edge * 0.55));
    vec3 lit = mix(rim, face, smoothstep(soft, -soft, d + edge * 0.45));
    /* near ones are out of focus and dim */
    lit = mix(lit, INK, Q.z * 0.3);
    float a = Q.a * (1.0 - Q.z * 0.2);
    /* the colour plates peeking out either side */
    float o = (2.0 + 3.0 * length(p)) * u_css / u_unit;
    vec2 ov = mat2(cs, -sn, sn, cs) * vec2(o, 0.0) / size;
    float fc = smoothstep(soft, -soft, body(v + ov, Q.x, seed) * size - edge);
    float fm = smoothstep(soft, -soft, body(v - ov, Q.x, seed) * size - edge);
    col = mix(col, CYAN, fc * (1.0 - out_) * a);
    col = mix(col, HOT, fm * (1.0 - out_) * a);
    col = mix(col, lit, out_ * a);
    cover = max(cover, max(out_, max(fc, fm)) * a);
  }
  return cover;
}

/* a web line shot across the view */
float whip(inout vec3 col, vec2 p) {
  if (u_whipAt.x <= u_whipAt.y) return 0.0;
  vec2 a = u_whip.xy, b = u_whip.zw, ab = b - a, n = normalize(vec2(-ab.y, ab.x));
  float h = dot(p - a, ab) / dot(ab, ab);
  if (h < u_whipAt.y || h > u_whipAt.x) return 0.0;
  float bow = sin(h * 3.14159) * 0.1 + sin(h * 19.0 + u_step * 2.0) * 0.014;
  float d = abs(dot(p - a, n) - bow);
  float wide = 0.004 + 0.012 * h;
  float under = fill(d - wide * 2.4), top = fill(d - wide);
  col = mix(col, INK, under);
  col = mix(col, PAPER, top);
  col = mix(col, PAPER, fill(abs(dot(p - a, n) - bow * 1.6 - wide * 3.5) - wide * 0.25));
  return under;
}

/* a corner of one of the rings amegh.me leaves on the screen, y downwards. The same corners as its loop() */
vec2 corner(float j, float n, float q) {
  float m = mod(j, 22.0);
  vec4 t = texture2D(u_jag, vec2((m + 0.5) / 22.0, (n + 0.5) / 4.0));
  float a = n + (j + (t.r - 0.5) * 0.7) / 22.0 * TAU;
  return vec2(cos(a), sin(a)) * q * (1.0 + (1.0 - 2.0 * mod(m, 2.0)) * 0.09 * (0.35 + t.g));
}

float line(vec2 v, vec2 a, vec2 b) {
  vec2 e = b - a;
  return length(v - a - e * clamp(dot(v - a, e) / max(dot(e, e), 0.000001), 0.0, 1.0));
}

vec3 rings(vec3 col, vec2 p, float strength) {
  vec2 v = (p - u_from) * vec2(1.0, -1.0);
  float at = atan(v.y, v.x);
  for (int i = 0; i < 4; i++) {
    float n = float(i), q = u_radii[i];
    float wide = 1.5 * u_css / u_unit + q * 0.0175;
    if (abs(length(v) - q) > q * 0.14 + wide * 2.0) continue;
    float j = floor(fract((at - n) / TAU) * 22.0);
    vec2 b = corner(j, n, q);
    /* corners stray from their places: the one the point is on may be either side's next */
    vec2 c = corner(j + 1.0, n, q);
    float d = min(min(line(v, corner(j - 1.0, n, q), b), line(v, b, c)), line(v, c, corner(j + 2.0, n, q)));
    col = mix(col, pick(n == 2.0 ? 3.0 : n == 3.0 ? 2.0 : n), fill(d - wide) * strength);
  }
  return col;
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 p = (frag - 0.5 * u_res) / u_unit;
  if (u_glitch.x > 0.5 && u_glitch.x < 1.5) {
    float band = floor((p.y + 2.0) * 9.0 + hash(u_glitch.y) * 9.0);
    float h = hash(band + u_glitch.y * 31.0);
    if (h > 0.68) p.x += (h - 0.84) * 0.9 * u_glitch.z;
    frag = p * u_unit + 0.5 * u_res;
  }

  /* the way out: the picture breaks along a web from the far end, and the pieces fly off */
  float solid = 1.0;
  vec2 src = p;
  float rim = 0.0, crack = 0.0, col_ = 0.0;
  if (u_open > 0.0) {
    vec2 v = p - u_core;
    float r = length(v);
    float a = atan(v.y, v.x);
    float s = uneven(a + 0.4) / TAU * SPOKES;
    float reach = u_far + length(u_core);
    float front = reach * 1.25 * smoothstep(0.0, 0.3, u_open);
    solid = 0.0;
    float r0 = 0.0;
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      float r1 = reach * pow((fi + 1.0) / 7.0, 1.55) * 1.08;
      float h = hash2(vec2(fi + 3.0, mod(floor(s), SPOKES)));
      float breaks = 0.12 + fi * 0.045 + h * 0.12;
      float go = clamp((u_open - breaks) / (1.0 - breaks), 0.0, 1.0);
      float fly = go * go * reach * (1.15 + h);
      float shrink = 1.0 - 0.75 * sqrt(go);
      float sag = 0.07 * sin(3.14159 * fract(s)) * r1;
      float mid = 0.5 * (r0 + r1), half_ = 0.5 * (r1 - r0) * shrink;
      float at = r - fly + sag * step(0.5, fi);
      float side = (0.5 * shrink - abs(fract(s) - 0.5)) * TAU / SPOKES * max(r, 0.02);
      float inside = min(half_ - abs(at - mid), side);
      if (inside > 0.0) {
        solid = 1.0;
        src = u_core + v / max(r, 0.001) * (r - fly);
        rim = go > 0.0 ? fill(inside - 0.012) : 0.0;
      }
      if (go <= 0.0) {
        float line = min(abs(r + sag - r1), abs(fract(s + 0.5) - 0.5) * TAU / SPOKES * r);
        if (r + sag >= r0 && r + sag < r1 && r < front) col_ = fill(line - 0.014 - 0.008 * r);
        if (r + sag >= r0 && r + sag < r1 && r < front) crack = max(crack, fill(line - 0.006 - 0.004 * r));
      }
      r0 = r1;
    }
    /* nothing is left at the far end once it has broken through */
    if (r < reach * 0.5 * smoothstep(0.1, 0.6, u_open)) solid = 0.0;
  }

  vec3 col = INK;
  if (solid > 0.0) {
    /* the tunnel is born inside the innermost ring and grows over the others */
    float edge = u_grow < 1.0 ? star(src - u_mouth, u_edge, 13.0, floor(u_step), 0.16) : -1.0;
    if (edge < 0.0) col = heart(tunnel(src, frag), src, frag);
    if (u_grow < 1.0) {
      float going = 1.0 - smoothstep(0.6, 1.0, u_grow);
      col = mix(col, PAPER, fill(abs(edge) - 0.005) * going);
      col = rings(col, src, going);
    }
    col = mix(col, col_ > 0.0 && crack <= 0.0 ? (p.x > p.y ? CYAN : HOT) : col, col_);
    col = mix(col, PAPER, max(rim, crack));
  }
  float loose = pieces(col, p, frag);
  loose = max(loose, whip(col, p));
  float alpha = max(solid, loose);
  gl_FragColor = vec4(col * alpha, alpha);
}
`;
