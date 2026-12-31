// Turns the pixels of a sheet back into smooth outlines, ready for a cutting machine.
import { H, W } from './geometry.js';

/** Closed outlines round the paper, as lists of points in paper units. */
export function outlines(paper) {
  const { width, height, data, scale } = paper;
  const at = (x, y) => (x >= 0 && y >= 0 && x < width && y < height ? data[y * width + x] : 0);
  // Walk along the edges between paper and hole, keeping the paper on the right.
  const edges = new Map();
  const key = (x, y) => y * (width + 1) + x;
  const add = (ax, ay, bx, by) => { const k = key(ax, ay); if (!edges.has(k)) edges.set(k, []); edges.get(k).push([bx, by]); };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!at(x, y)) continue;
      if (!at(x, y - 1)) add(x, y, x + 1, y);
      if (!at(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!at(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!at(x - 1, y)) add(x, y + 1, x, y);
    }
  }
  const loops = [];
  for (const [start, first] of edges) {
    while (first.length) {
      const loop = [];
      let [x, y] = [start % (width + 1), Math.floor(start / (width + 1))];
      let from = [0, 0];
      do {
        loop.push([x, y]);
        const ways = edges.get(key(x, y));
        // Where two holes touch at a corner, turn towards the hole, so that the paper stays joined.
        const pick = ways.length > 1 ? ways.findIndex(([bx, by]) => from[0] * (by - y) - from[1] * (bx - x) < 0) : 0;
        const [next] = ways.splice(Math.max(0, pick), 1);
        from = [next[0] - x, next[1] - y];
        [x, y] = next;
      } while (key(x, y) !== start);
      loops.push(loop);
    }
  }
  return loops.map((loop) => simplify(smooth(loop), 0.42).map(([x, y]) => [x / scale, y / scale])).filter((loop) => loop.length > 2);
}

// The pixel staircase becomes a line by averaging each corner with its neighbours. Real corners are left alone.
function smooth(loop) {
  const n = loop.length;
  if (n < 12) return loop;
  const get = (i) => loop[(i + n) % n];
  return loop.map(([x, y], i) => {
    const [a, b] = [get(i - 6), get(i + 6)];
    const straight = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (straight < 7.6) return [x, y];
    let [sx, sy, sum] = [0, 0, 0];
    for (let k = -3; k <= 3; k++) { const w = 4 - Math.abs(k); const [px, py] = get(i + k); sx += px * w; sy += py * w; sum += w; }
    return [sx / sum, sy / sum];
  });
}

function simplify(loop, tolerance) {
  const far = loop.reduce((best, [x, y], i) => { const d = Math.hypot(x - loop[0][0], y - loop[0][1]); return d > best[0] ? [d, i] : best; }, [0, 0])[1];
  const part = (points) => {
    const keep = new Uint8Array(points.length);
    keep[0] = keep[points.length - 1] = 1;
    const stack = [[0, points.length - 1]];
    while (stack.length) {
      const [a, b] = stack.pop();
      const [[ax, ay], [bx, by]] = [points[a], points[b]];
      const length = Math.hypot(bx - ax, by - ay) || 1;
      let [most, index] = [0, -1];
      for (let i = a + 1; i < b; i++) {
        const d = Math.abs((bx - ax) * (ay - points[i][1]) - (ax - points[i][0]) * (by - ay)) / length;
        if (d > most) [most, index] = [d, i];
      }
      if (most > tolerance) { keep[index] = 1; stack.push([a, index], [index, b]); }
    }
    return points.filter((_, i) => keep[i]);
  };
  return [...part(loop.slice(0, far + 1)), ...part([...loop.slice(far), loop[0]]).slice(1, -1)];
}

/** The sheet as an SVG file. `width` is the real width in millimetres. */
export function toSVG(paper, { color = '#e4007c', width = 200 } = {}) {
  const round = (v) => Math.round(v * 100) / 100;
  const d = outlines(paper).map((loop) => `M${loop.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}Z`).join('');
  const fill = /^#[\da-f]{3,8}$/i.test(color) ? color : '#e4007c';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${round((width * H) / W)}mm" viewBox="0 0 ${W} ${H}"><path fill="${fill}" fill-rule="evenodd" d="${d}"/></svg>\n`;
}
