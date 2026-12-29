/* small pictures drawn by us, gathered on a few big sheets: parts that differ only in their picture can then be
   drawn together. For things seen from far off, so each picture is kept small */
import * as THREE from 'three';

/** left round each, so that its neighbour never bleeds in */
const GAP = 4;
/** a white corner on every sheet, for parts without a picture */
const WHITE = 8;

/** `most`: longest side of a picture on a sheet */
export function makeSheets(side: number, most: number) {
  const sheets: {canvas: HTMLCanvasElement; texture: THREE.CanvasTexture}[] = [],
    placed = new Map<string, {sheet: THREE.Texture; u: number; v: number; w: number; h: number}>();
  /** drawn on since they were last sent to the card. A sheet is always sent whole, so it goes once for a whole copy and
      not after each picture: nothing looks at the new ones before the copy is finished */
  const dirty = new Set<THREE.CanvasTexture>();
  let x = 0,
    y = 0,
    row = 0;

  function open() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = side;
    const texture = new THREE.CanvasTexture(canvas),
      g = canvas.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, WHITE, WHITE);
    sheets.push({canvas, texture});
    x = WHITE + GAP;
    y = 0;
    row = WHITE + GAP;
    return sheets[sheets.length - 1];
  }

  /** draws the part `u0..u1`, `v0..v1` of the picture `map` repeats or stretches over */
  function add(map: THREE.Texture, u0: number, u1: number, v0: number, v1: number) {
    const image = map.image as HTMLCanvasElement,
      wide = image.width * (u1 - u0),
      high = image.height * (v1 - v0),
      shrink = Math.min(1, most / Math.max(wide, high)),
      w = Math.max(1, Math.round(wide * shrink)),
      h = Math.max(1, Math.round(high * shrink));
    if (!sheets.length) open();
    if (x + w + GAP > side) {
      x = 0;
      y += row;
      row = 0;
    }
    if (y + h + GAP > side) open();
    const {canvas, texture} = sheets[sheets.length - 1],
      g = canvas.getContext('2d')!,
      sx = w / (u1 - u0),
      sy = h / (v1 - v0),
      left = x + GAP / 2,
      top = y + GAP / 2;
    g.save();
    g.beginPath();
    g.rect(left, top, w, h);
    g.clip();
    /* one picture, `i` across and `j` up, taken from `from` of it */
    const tile = (i: number, j: number, width = 1, height = 1, from = [0, 0, image.width, image.height]) =>
      g.drawImage(
        image,
        from[0],
        from[1],
        from[2],
        from[3],
        left + (i - u0) * sx,
        top + (v1 - j - height) * sy,
        width * sx,
        height * sy,
      );
    const across = map.wrapS === THREE.RepeatWrapping,
      up = map.wrapT === THREE.RepeatWrapping;
    for (let i = across ? Math.floor(u0) : 0; i < (across ? u1 : 1); i++)
      for (let j = up ? Math.floor(v0) : 0; j < (up ? v1 : 1); j++) tile(i, j);
    /* a picture that does not repeat stretches its edges outwards */
    if (!across && u0 < 0) tile(u0, 0, -u0, 1, [0, 0, 1, image.height]);
    if (!across && u1 > 1) tile(1, 0, u1 - 1, 1, [image.width - 1, 0, 1, image.height]);
    if (!up && v0 < 0) tile(0, v0, 1, -v0, [0, image.height - 1, image.width, 1]);
    if (!up && v1 > 1) tile(0, 1, 1, v1 - 1, [0, 0, image.width, 1]);
    g.restore();
    dirty.add(texture);
    x += w + GAP;
    row = Math.max(row, h + GAP);
    return {sheet: texture as THREE.Texture, u: left / side, v: 1 - (top + h) / side, w: w / side, h: h / side};
  }

  return {
    /** where a part without a picture looks */
    white() {
      const {texture} = sheets[0] ?? open();
      return {sheet: texture as THREE.Texture, move: (uv: THREE.BufferAttribute) => whiten(uv, side)};
    },
    /** where `map` lies on a sheet, and how to point a copy of `uv` at it. Null if it cannot go on one */
    place(map: THREE.Texture, uv: THREE.BufferAttribute | undefined) {
      const image = map.image as unknown;
      if (!uv || map.rotation || !map.flipY) return null;
      if (!(image instanceof HTMLCanvasElement || image instanceof HTMLImageElement)) return null;
      const {repeat, offset} = map,
        at = (i: number) => [uv.getX(i) * repeat.x + offset.x, uv.getY(i) * repeat.y + offset.y];
      let u0 = 0,
        u1 = 1,
        v0 = 0,
        v1 = 1;
      for (let i = 0; i < uv.count; i++) {
        const [u, v] = at(i);
        u0 = Math.min(u0, Math.floor(u * 50 + 0.5) / 50);
        u1 = Math.max(u1, Math.ceil(u * 50 - 0.5) / 50);
        v0 = Math.min(v0, Math.floor(v * 50 + 0.5) / 50);
        v1 = Math.max(v1, Math.ceil(v * 50 - 0.5) / 50);
      }
      const key = `${map.uuid} ${u0} ${u1} ${v0} ${v1}`;
      let slot = placed.get(key);
      if (!slot) placed.set(key, (slot = add(map, u0, u1, v0, v1)));
      const {sheet, u, v, w, h} = slot;
      return {
        sheet,
        move(own: THREE.BufferAttribute) {
          for (let i = 0; i < own.count; i++) {
            const [a, b] = at(i);
            own.setXY(i, u + ((a - u0) / (u1 - u0)) * w, v + ((b - v0) / (v1 - v0)) * h);
          }
        },
      };
    },
    /** sends what has changed, a sheet at a time. `send` puts it on the card at once */
    *send(send: (texture: THREE.Texture) => void) {
      for (const texture of dirty) {
        dirty.delete(texture);
        texture.needsUpdate = true;
        send(texture);
        yield;
      }
    },
    dispose: () => sheets.forEach(s => s.texture.dispose()),
  };
}

/** every point at the middle of the white corner */
function whiten(uv: THREE.BufferAttribute, side: number) {
  for (let i = 0; i < uv.count; i++) uv.setXY(i, WHITE / 2 / side, 1 - WHITE / 2 / side);
}
