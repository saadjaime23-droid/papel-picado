// A sheet of paper as a grid of pixels: 1 is paper, 0 is a hole.
// Working on pixels keeps every question simple: is this piece still attached? where would it need a bridge?
import { H, W } from './geometry.js';

export const SCALE = 4;

export class Paper {
  constructor(scale = SCALE) {
    this.scale = scale;
    this.width = Math.round(W * scale);
    this.height = Math.round(H * scale);
    this.data = new Uint8Array(this.width * this.height).fill(1);
  }

  clone() {
    const copy = Object.create(Paper.prototype);
    return Object.assign(copy, this, { data: this.data.slice() });
  }

  /** Paints polygons with a value: 0 cuts, 1 puts the paper back. Each polygon is filled on its own, so they add up. */
  fill(polygons, value) {
    for (const polygon of polygons) this.#polygon(polygon, value);
    return this;
  }

  cut(polygons) { return this.fill(polygons, 0); }
  keep(polygons) { return this.fill(polygons, 1); }

  #polygon(points, value) {
    const { width, height, scale, data } = this;
    let [top, bottom] = [Infinity, -Infinity];
    for (const [, y] of points) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
    const from = Math.max(0, Math.ceil(top * scale - 0.5));
    const to = Math.min(height - 1, Math.floor(bottom * scale - 0.5));
    const crossings = [];
    for (let row = from; row <= to; row++) {
      const y = (row + 0.5) / scale;
      crossings.length = 0;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [[ax, ay], [bx, by]] = [points[j], points[i]];
        if ((ay <= y) !== (by <= y)) crossings.push([ax + ((y - ay) / (by - ay)) * (bx - ax), by > ay ? 1 : -1]);
      }
      crossings.sort((a, b) => a[0] - b[0]);
      let winding = 0;
      for (let c = 0; c + 1 < crossings.length; c++) {
        winding += crossings[c][1];
        if (winding === 0) continue;
        const x0 = Math.max(0, Math.ceil(crossings[c][0] * scale - 0.5));
        const x1 = Math.min(width - 1, Math.floor(crossings[c + 1][0] * scale - 0.5));
        if (x1 >= x0) data.fill(value, row * width + x0, row * width + x1 + 1);
      }
    }
  }

  /** Groups pixels of one value that touch each other. Returns a label per pixel and the size and box of each group. */
  groups(value) {
    const { width, height, data } = this;
    const labels = new Int32Array(data.length);
    const found = [null];
    const stack = new Int32Array(data.length);
    for (let start = 0; start < data.length; start++) {
      if (data[start] !== value || labels[start]) continue;
      const id = found.length;
      const group = { id, area: 0, x0: width, y0: height, x1: 0, y1: 0, start };
      let depth = 0;
      stack[depth++] = start;
      labels[start] = id;
      while (depth) {
        const p = stack[--depth];
        const x = p % width;
        const y = (p - x) / width;
        group.area++;
        if (x < group.x0) group.x0 = x;
        if (x > group.x1) group.x1 = x;
        if (y < group.y0) group.y0 = y;
        if (y > group.y1) group.y1 = y;
        if (x > 0 && data[p - 1] === value && !labels[p - 1]) { labels[p - 1] = id; stack[depth++] = p - 1; }
        if (x < width - 1 && data[p + 1] === value && !labels[p + 1]) { labels[p + 1] = id; stack[depth++] = p + 1; }
        if (y > 0 && data[p - width] === value && !labels[p - width]) { labels[p - width] = id; stack[depth++] = p - width; }
        if (y < height - 1 && data[p + width] === value && !labels[p + width]) { labels[p + width] = id; stack[depth++] = p + width; }
      }
      found.push(group);
    }
    return { labels, groups: found };
  }

  /** Pieces of paper that no longer hang from the string, that is, from the top edge. */
  loose() {
    const { labels, groups } = this.groups(1);
    const held = new Set();
    for (let x = 0; x < this.width; x++) held.add(labels[x]);
    return { labels, pieces: groups.filter((g) => g && !held.has(g.id)) };
  }

  /** Lets the loose pieces go. Returns them, each with its own little grid, so that they can be drawn falling. */
  drop() {
    const { labels, pieces } = this.loose();
    return pieces.map((piece) => {
      const w = piece.x1 - piece.x0 + 1;
      const h = piece.y1 - piece.y0 + 1;
      const data = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const p = (y + piece.y0) * this.width + x + piece.x0;
          if (labels[p] === piece.id) { data[y * w + x] = 1; this.data[p] = 0; }
        }
      }
      return { x: piece.x0 / this.scale, y: piece.y0 / this.scale, w, h, data, area: piece.area };
    });
  }

  /**
   * Ties every loose piece back with thin strips of paper, the way a stencil holds the inside of an O.
   * Each strip takes the shortest way across the hole. Specks smaller than `speck` square units are let go.
   */
  hold({ width = 1.8, speck = 3 } = {}) {
    for (let round = 0; round < 60; round++) {
      const { labels, pieces } = this.loose();
      if (!pieces.length) return this;
      const small = new Set(pieces.filter((p) => p.area < speck * this.scale ** 2).map((p) => p.id));
      if (small.size) {
        for (let p = 0; p < labels.length; p++) if (small.has(labels[p])) this.data[p] = 0;
        continue;
      }
      const piece = pieces.sort((a, b) => b.area - a.area)[0];
      for (const [a, b] of this.#shortest(labels, piece.id)) this.#strip(a, b, width);
    }
    return this;
  }

  // Walks out from the piece through the hole until it meets other paper. Takes a second way out on the far side.
  #shortest(labels, id) {
    const { width, height, data } = this;
    const from = new Int32Array(data.length).fill(-1);
    let edge = [];
    for (let p = 0; p < labels.length; p++) if (labels[p] === id) { from[p] = p; edge.push(p); }
    const ways = [];
    while (edge.length && ways.length < 2) {
      const next = [];
      for (const p of edge) {
        const x = p % width;
        const y = (p - x) / width;
        for (const [q, inside] of [[p - 1, x > 0], [p + 1, x < width - 1], [p - width, y > 0], [p + width, y < height - 1]]) {
          if (!inside || from[q] !== -1) continue;
          from[q] = from[p];
          if (data[q] === 1) {
            const [a, b] = [from[p], q];
            const far = ways.every(([, w]) => Math.hypot((w % width) - (b % width), Math.floor(w / width) - Math.floor(b / width)) > 14 * this.scale);
            if (far) ways.push([a, b]);
          } else next.push(q);
        }
      }
      edge = next;
    }
    return ways.slice(0, 2);
  }

  #strip(a, b, thickness) {
    const at = (p) => [((p % this.width) + 0.5) / this.scale, (Math.floor(p / this.width) + 0.5) / this.scale];
    const [[ax, ay], [bx, by]] = [at(a), at(b)];
    const length = Math.hypot(bx - ax, by - ay) || 1;
    const [ux, uy] = [(bx - ax) / length, (by - ay) / length];
    const r = thickness / 2;
    this.keep([[
      [ax - ux - uy * r, ay - uy + ux * r], [bx + ux - uy * r, by + uy + ux * r],
      [bx + ux + uy * r, by + uy - ux * r], [ax - ux + uy * r, ay - uy - ux * r],
    ]]);
  }

  /** Fills in holes that are too small to cut, in square units. */
  tidy(smallest) {
    const { labels, groups } = this.groups(0);
    const tiny = new Set(groups.filter((g) => g && g.area < smallest * this.scale ** 2).map((g) => g.id));
    if (tiny.size) for (let p = 0; p < labels.length; p++) if (tiny.has(labels[p])) this.data[p] = 1;
    return this;
  }

  /** How much of the sheet is still paper, from 0 to 1. */
  get left() {
    let sum = 0;
    for (const v of this.data) sum += v;
    return sum / this.data.length;
  }
}
