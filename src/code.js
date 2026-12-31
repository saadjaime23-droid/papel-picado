// A sheet you cut yourself fits in a short piece of text, so that it can travel in a link or in an attribute.
// Every blow of the hammer takes 28 bits: which chisel, where, how big and at what angle.
import { CHISELS, H, W, flip, mirror, place } from './geometry.js';
import { EDGES } from './designs.js';
import { Paper } from './paper.js';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const KINDS = Object.keys(CHISELS);
const KNIFE = 15;
export const EDGE_NAMES = Object.keys(EDGES);
export const SIZE = { min: 2, max: 33 };
export const MOST_CUTS = 400;

export const FOLDS = ['open', 'half', 'quarter'];

class Bits {
  constructor(text = '') { this.values = [...text].map((c) => LETTERS.indexOf(c)); this.at = 0; this.out = []; }
  read(count) {
    let value = 0;
    for (let i = 0; i < count; i++) {
      const cell = this.values[Math.floor(this.at / 6)] ?? 0;
      value = value * 2 + ((cell >> (5 - (this.at % 6))) & 1);
      this.at++;
    }
    return value;
  }
  get left() { return this.values.length * 6 - this.at; }
  write(value, count) { for (let i = count - 1; i >= 0; i--) this.out.push(Math.floor(value / 2 ** i) % 2); return this; }
  toString() {
    let text = '';
    for (let i = 0; i < this.out.length; i += 6) text += LETTERS[[0, 1, 2, 3, 4, 5].reduce((v, k) => v * 2 + (this.out[i + k] ?? 0), 0)];
    return text;
  }
}

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const whole = (value, steps) => clamp(Math.round(value), 0, steps);

/** Rounds a blow to what the code can hold, so that what you see is exactly what you share. */
export function settle(cut) {
  if (cut.kind === 'knife') return { kind: 'knife', points: cut.points.map(([x, y]) => [whole((x / W) * 255, 255) / 255 * W, whole((y / H) * 255, 255) / 255 * H]) };
  const turn = ((cut.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return {
    kind: cut.kind,
    x: (whole((cut.x / W) * 255, 255) / 255) * W,
    y: (whole((cut.y / H) * 255, 255) / 255) * H,
    size: clamp(Math.round(cut.size), SIZE.min, SIZE.max),
    angle: ((Math.round((turn / (Math.PI * 2)) * 32) % 32) / 32) * Math.PI * 2,
  };
}

/** Turns a sheet into text: `{ fold, edge, cuts }`. */
export function encode({ fold = 'half', edge = 'scallops', cuts = [] }) {
  const bits = new Bits().write(1, 2).write(FOLDS.indexOf(fold), 2).write(EDGE_NAMES.indexOf(edge), 3);
  for (const raw of cuts) {
    const cut = settle(raw);
    if (cut.kind === 'knife') {
      bits.write(KNIFE, 4).write(cut.points.length, 6);
      for (const [x, y] of cut.points) bits.write(Math.round((x / W) * 255), 8).write(Math.round((y / H) * 255), 8);
    } else {
      bits.write(KINDS.indexOf(cut.kind), 4).write(Math.round((cut.x / W) * 255), 8).write(Math.round((cut.y / H) * 255), 8)
        .write(cut.size - SIZE.min, 5).write(Math.round((cut.angle / (Math.PI * 2)) * 32) % 32, 5);
    }
  }
  return bits.toString();
}

/** Reads it back. Text that is not a sheet gives `null`; it never throws, because it may come from a link. */
export function decode(text) {
  if (typeof text !== 'string' || !/^[\w-]{2,20000}$/.test(text)) return null;
  const bits = new Bits(text);
  if (bits.read(2) !== 1) return null;
  const fold = FOLDS[bits.read(2)];
  const edge = EDGE_NAMES[bits.read(3)];
  if (!fold || !edge) return null;
  const cuts = [];
  while (bits.left >= 26 && cuts.length < MOST_CUTS) {
    const kind = bits.read(4);
    if (kind === KNIFE) {
      const count = bits.read(6);
      if (count < 3 || bits.left < count * 16) return null;
      cuts.push({ kind: 'knife', points: Array.from({ length: count }, () => [(bits.read(8) / 255) * W, (bits.read(8) / 255) * H]) });
    } else {
      if (!KINDS[kind]) return null;
      if (bits.left < 26) break;
      cuts.push({
        kind: KINDS[kind], x: (bits.read(8) / 255) * W, y: (bits.read(8) / 255) * H,
        size: bits.read(5) + SIZE.min, angle: (bits.read(5) / 32) * Math.PI * 2,
      });
    }
  }
  return { fold, edge, cuts };
}

/** The holes one blow makes on the open sheet, counting the layers under it when the paper is folded. */
export function holes(cut, fold = 'open') {
  const one = cut.kind === 'knife' ? cut.points : place(CHISELS[cut.kind], cut.x, cut.y, cut.size, cut.angle);
  const across = fold === 'open' ? [one] : [one, mirror(one)];
  return fold === 'quarter' ? [...across, ...across.map((p) => flip(p, FOLD_LINE))] : across;
}

/** Folded in four, the paper turns over this line, so that the string's hem and the lower edge stay whole. */
export const FOLD_LINE = 57;

/** A sheet with its lower edge cut and nothing else. */
export function blank(edge = 'scallops') {
  const { away, holes: border } = EDGES[edge]();
  return new Paper().cut(away).cut(border);
}

/** Cuts a sheet from its description. Pieces that come loose are gone. */
export function ownSheet({ fold, edge, cuts }) {
  const paper = blank(edge);
  for (const cut of cuts) paper.cut(holes(cut, fold));
  paper.drop();
  return paper;
}
