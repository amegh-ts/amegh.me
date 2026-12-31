/* hero.bin put in an order that packs well, for phones: the same body with nothing left out or rounded, two fifths
   smaller to fetch. Points and triangles that touch stand together, and each number is written as its difference to the
   one before. `pack` runs in the build (`?packed`, in vite.config.ts), `unpack` in the browser. No three.js in this
   file, it travels in the first chunk */

/** what a packed file begins with. hero.bin begins with the length of its head, which is never this large */
const MARK = 0x4b505948;

interface Part {
  n: number;
  m: number;
  p: number;
  nr: number;
  uv: number;
  si: number;
  sw: number;
  i: number;
  f?: number;
  far?: number;
  flesh?: {n: number; at: number; move: number; turn: number};
}
/** numbers in rows: where they begin, bytes in each, how many in a row, how many rows */
type Run = [from: number, bytes: 1 | 2, wide: number, rows: number];

function parts(file: Uint8Array) {
  const size = new DataView(file.buffer, file.byteOffset).getUint32(0, true),
    head = JSON.parse(new TextDecoder().decode(file.subarray(4, 4 + size))) as {parts: Record<string, Part>};
  return {base: 4 + size, all: Object.values(head.parts)};
}
/** everything that is written as differences. The cloth keeps its order (`far`): how it is worked out goes by it */
function runs({base, all}: ReturnType<typeof parts>) {
  const out: Run[] = [],
    faces: {from: number; m: number}[] = [];
  for (const q of all) {
    out.push([q.p, 2, 3, q.n], [q.nr, 1, 4, q.n], [q.uv, 2, 2, q.n], [q.si, 1, 4, q.n], [q.sw, 1, 4, q.n]);
    if (q.far === undefined) faces.push({from: base + q.i, m: q.m});
    else out.push([q.i, 2, 3, q.m / 3]);
    if (q.flesh) out.push([q.flesh.at, 2, 1, q.flesh.n]);
  }
  return {rows: out.map(([from, ...rest]): Run => [base + from, ...rest]), faces};
}

/** the same body with its points and triangles in the order they touch */
function inOrder(file: Uint8Array) {
  /* not `slice`: that of Node's own files shares their memory */
  const out = new Uint8Array(file),
    {base, all} = parts(file);
  for (const q of all) {
    if (q.far !== undefined) continue;
    const view = new DataView(file.buffer, file.byteOffset + base),
      to = new DataView(out.buffer, out.byteOffset + base),
      count = q.m / 3,
      corner = Array.from({length: q.m}, (_, i) => view.getUint16(q.i + i * 2, true)),
      around: number[][] = Array.from({length: q.n}, () => []);
    corner.forEach((v, i) => around[v]!.push((i / 3) | 0));
    const taken = new Uint8Array(count),
      row: number[] = [];
    for (let s = 0; s < count; s++) {
      if (taken[s]) continue;
      taken[s] = 1;
      row.push(s);
      for (let k = row.length - 1; k < row.length; k++)
        for (let c = 0; c < 3; c++)
          for (const t of around[corner[row[k]! * 3 + c]!]!)
            if (!taken[t]) {
              taken[t] = 1;
              row.push(t);
            }
    }
    const place = new Int32Array(q.n).fill(-1);
    let next = 0;
    row.forEach((t, k) => {
      for (let c = 0; c < 3; c++) {
        const v = corner[t * 3 + c]!;
        if (place[v]! < 0) place[v] = next++;
        to.setUint16(q.i + (k * 3 + c) * 2, place[v]!, true);
      }
    });
    place.forEach((at, v) => at < 0 && (place[v] = next++));
    const move = (from: number, bytes: number) =>
      place.forEach((at, v) =>
        out.set(file.subarray(base + from + v * bytes, base + from + (v + 1) * bytes), base + from + at * bytes),
      );
    move(q.p, 6);
    for (const from of [q.nr, q.uv, q.si, q.sw]) move(from, 4);
    if (q.f !== undefined) move(q.f, 12);
    if (q.flesh)
      for (let i = 0; i < q.flesh.n; i++) {
        const at = q.flesh.at + i * 2;
        to.setUint16(at, place[view.getUint16(at, true)]!, true);
      }
  }
  return out;
}

/** [mark][length][hero.bin with differences for numbers]: low bytes first, then the high ones */
export function pack(original: Uint8Array): Uint8Array {
  const file = inOrder(original),
    out = new Uint8Array(8 + file.length),
    body = out.subarray(8),
    {rows, faces} = runs(parts(file));
  new DataView(out.buffer).setUint32(0, MARK, true);
  new DataView(out.buffer).setUint32(4, file.length, true);
  body.set(file);
  const read = (at: number, bytes: number) => file[at]! | (bytes > 1 ? file[at + 1]! << 8 : 0);
  for (const [from, bytes, wide, n] of rows) {
    let at = from;
    for (let w = 0; w < wide; w++) {
      let before = 0;
      for (let i = 0; i < n; i++) {
        const now = read(from + (i * wide + w) * bytes, bytes),
          step = now - before;
        before = now;
        body[at + i] = step;
        if (bytes > 1) body[at + n + i] = step >> 8;
      }
      at += n * bytes;
    }
  }
  /* a corner is told by how far it lies behind the newest point: 0 is a new one */
  for (const {from, m} of faces) {
    let newest = 0;
    for (let i = 0; i < m; i++) {
      const v = read(from + i * 2, 2),
        back = newest - v;
      if (!back) newest++;
      body[from + i] = back;
      body[from + m + i] = back >> 8;
    }
  }
  return out;
}

/** hero.bin again. A file that is not packed is given back as it is */
export function unpack(data: ArrayBuffer): ArrayBuffer {
  if (data.byteLength < 8 || new DataView(data).getUint32(0, true) !== MARK) return data;
  const body = new Uint8Array(data, 8),
    out = body.slice(),
    {rows, faces} = runs(parts(body));
  if (new DataView(data).getUint32(4, true) !== body.length) throw new Error('the hero came in part');
  for (const [from, bytes, wide, n] of rows) {
    let at = from;
    for (let w = 0; w < wide; w++) {
      let now = 0;
      for (let i = 0; i < n; i++) {
        const to = from + (i * wide + w) * bytes;
        now += body[at + i]! | (bytes > 1 ? body[at + n + i]! << 8 : 0);
        out[to] = now;
        if (bytes > 1) out[to + 1] = now >> 8;
      }
      at += n * bytes;
    }
  }
  for (const {from, m} of faces) {
    let newest = 0;
    for (let i = 0; i < m; i++) {
      const back = body[from + i]! | (body[from + m + i]! << 8),
        v = newest - back;
      if (!back) newest++;
      out[from + i * 2] = v;
      out[from + i * 2 + 1] = v >> 8;
    }
  }
  return out.buffer;
}
