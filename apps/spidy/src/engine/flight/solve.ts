/* finds numbers that bring every error to nothing while straying as little as they can from where they started */

/** `loose` is how freely each number may move, `bounds` how far */
export function solve(
  start: number[],
  loose: number[],
  bounds: [number, number][],
  errors: (p: number[]) => number[],
): number[] {
  let p = start,
    r = errors(p),
    damp = 1e-2;
  const size = (e: number[]) => Math.hypot(...e);
  for (let turn = 0; turn < 45 && size(r) > 1e-7; turn++) {
    const columns = p.map((v, j) => {
      const moved = [...p];
      moved[j] = v + 1e-5;
      return errors(moved).map((x, i) => (x - r[i]) / 1e-5);
    });
    /* (J W J' + damp) y = r, then step = -W J' y */
    const rows = r.map((x, i) => [
      ...r.map((_, k) => columns.reduce((sum, c, j) => sum + c[i] * c[k] * loose[j] ** 2, i === k ? damp : 0)),
      x,
    ]);
    const y = gauss(rows),
      next = p.map((v, j) => {
        const step = columns[j].reduce((sum, c, i) => sum + c * y[i], 0) * loose[j] ** 2;
        return Math.max(bounds[j][0], Math.min(bounds[j][1], v - step));
      }),
      after = errors(next);
    if (size(after) < size(r)) {
      p = next;
      r = after;
      damp *= 0.3;
    } else damp = Math.max(damp, 1e-6) * 8;
  }
  return p;
}

function gauss(m: number[][]) {
  const n = m.length;
  for (let c = 0; c < n; c++) {
    let best = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(m[i][c]) > Math.abs(m[best][c])) best = i;
    [m[c], m[best]] = [m[best], m[c]];
    for (let i = 0; i < n; i++) {
      if (i === c || !m[c][c]) continue;
      const k = m[i][c] / m[c][c];
      for (let j = c; j <= n; j++) m[i][j] -= k * m[c][j];
    }
  }
  return m.map((row, i) => (row[i] ? row[n] / row[i] : 0));
}
