// Letters made of thick strokes with split ends and little diamonds along the middle, like the ones on a shop sign.
// They are drawn here as bare lines on a grid 10 wide and 14 tall, so no font file is needed and they look the same everywhere.
import { CHISELS, circle, path, place, stroke } from './geometry.js';

// `-` before a line leaves both ends plain; `>` splits only its last end and `<` only its first.
const LINES = {
  A: ['M0 14L5 0L10 14', '-M2.2 9.2H7.8'],
  B: ['-M0 0V14', '-M0 0H5.4C10.6 0 10.6 6.8 5.4 6.8H0', '-M5.4 6.8C11.8 6.8 11.8 14 5.4 14H0'],
  C: ['M10 3C8.4-1 0-1.6 0 7C0 15.6 8.4 15 10 11'],
  D: ['-M0 0V14H3.6C12 14 12 0 3.6 0H0V1'],
  E: ['M9.4 0H0V14H9.4', '>M0 7H7'],
  F: ['M9.4 0H0V14', '>M0 7H7'],
  G: ['M9.8 2.8C8-1 0-1.6 0 7C0 15.4 9.8 15.6 9.8 8.2', '-M9.8 8.2H5.8'],
  H: ['M0 0V14', 'M10 0V14', '-M0 7H10'],
  I: ['M5 0V14'],
  J: ['M7.6 0V9.4C7.6 15.6 0 15.4 0 10'],
  K: ['M0 0V14', '>M0 8.2L9.6 0', '>M3.4 5.4L10 14'],
  L: ['M0 0V14H9'],
  M: ['M0 14V0L5 8.4L10 0V14'],
  N: ['M0 14V0L10 14V0'],
  O: ['-M5 0C-1.7 0-1.7 14 5 14C11.7 14 11.7 0 5 0Z'],
  P: ['M0 14V0', '-M0 0H5.6C11.6 0 11.6 8 5.6 8H0'],
  Q: ['-M5 0C-1.7 0-1.7 14 5 14C11.7 14 11.7 0 5 0Z', '>M5.6 9.4L10.4 14.6'],
  R: ['M0 14V0', '-M0 0H5.6C11.2 0 11.2 7.4 5.6 7.4H0', '>M4.8 7.4L10 14'],
  S: ['M9.4 2.4C7.6-1-.2-.8 .3 3.6C.8 7.6 9.4 6.2 9.8 10.4C10.1 15 2 15 .2 11.4'],
  T: ['M0 0H10', '>M5 0V14'],
  U: ['M0 0V8.6C0 15.8 10 15.8 10 8.6V0'],
  V: ['M0 0L5 14L10 0'],
  W: ['M0 0L2.4 14L5 5.4L7.6 14L10 0'],
  X: ['M0 0L10 14', 'M10 0L0 14'],
  Y: ['M0 0L5 7.6L10 0', '>M5 7V14'],
  Z: ['M0.4 0H9.6L0 14H9.8'],
  0: ['-M5 0C-1.4 0-1.4 14 5 14C11.4 14 11.4 0 5 0Z'],
  1: ['M1.6 3.4L5.6 0V14'],
  2: ['M.4 3.6C.8-1.2 9.6-1.2 9.2 4C9 7.6 3 9.6 .4 14H9.8'],
  3: ['<M.6 1.6C3-1.2 9.2-.4 8.8 3.4C8.6 6 6.4 6.8 4 6.8', '>M4 6.8C7 6.8 9.8 7.8 9.6 10.6C9.4 15.2 2.4 15 .2 12'],
  4: ['M7.4 14V0L0 9.8H10'],
  5: ['M9 0H1.4L.8 6.4C4 4.6 9.8 5.2 9.7 9.8C9.6 15.2 2.2 15 .2 11.8'],
  6: ['>M0 9C0 4.6 3.4 .2 8.6 .6', '-M0 9.4C0 3.6 9.8 3.6 9.8 9.4C9.8 15.4 0 15.4 0 9.4Z'],
  7: ['M.2 0H9.6L3.6 14'],
  8: ['-M5 0C-.4 0-.4 6.6 5 6.6C10.4 6.6 10.4 0 5 0Z', '-M5 6.6C-1.8 6.6-1.8 14 5 14C11.8 14 11.8 6.6 5 6.6Z'],
  9: ['>M10 5C10 9.4 6.6 13.8 1.4 13.4', '-M10 4.6C10 10.4 .2 10.4 .2 4.6C.2-1.4 10-1.4 10 4.6Z'],
  '!': ['M5 0V8.4'],
  '?': ['M.6 3.2C1.4-1.4 9.8-1 9.2 3.6C8.8 6.4 5 6 5 9.2'],
  '&': ['M10 14L2.6 4.6C.4 1.4 3-.4 4.8 0C7.6 .6 7.4 3.8 4.6 5.6C-1.6 8.6-.4 14 4 14C7.4 14 9.4 11.6 9.8 8.4'],
  '-': ['M1 7.4H9'],
  '+': ['M5 2.6V12', 'M.4 7.3H9.6'],
};

const DOTS = { '!': [[5, 13]], '?': [[5, 13.6]] };
const PLAIN = { Á: 'A', É: 'E', Í: 'I', Ó: 'O', Ú: 'U', Ü: 'U', Ñ: 'N', '¡': '!', '¿': '?', À: 'A', È: 'E', Ì: 'I', Ò: 'O', Ù: 'U', Â: 'A', Ê: 'E', Ô: 'O', Ç: 'C', Ã: 'A', Õ: 'O', Ä: 'A', Ö: 'O' };
const MARKS = {
  Á: 'acute', É: 'acute', Í: 'acute', Ó: 'acute', Ú: 'acute', À: 'grave', È: 'grave', Ì: 'grave', Ò: 'grave', Ù: 'grave',
  Â: 'hat', Ê: 'hat', Ô: 'hat', Ñ: 'tilde', Ã: 'tilde', Õ: 'tilde', Ü: 'dots', Ä: 'dots', Ö: 'dots', Ç: 'tail',
};
const NARROW = { I: 0.5, '!': 0.5, 1: 0.8, J: 0.86, L: 0.9, M: 1.16, W: 1.2 };

const BODY = 14;
const BOX = { x: 50, top: 28, height: 58, width: 37 };

/** The characters that have a letter of their own. */
export const LETTERS = [...Object.keys(LINES), ...Object.keys(PLAIN), '♥'];

export const hasLetter = (character) => LETTERS.includes(character.toUpperCase());

function splitEnd([x, y], [px, py], width) {
  const angle = Math.atan2(y - py, x - px) + Math.PI / 2;
  return place(path('M-.5 .5C-.5 .1-.62-.14-.86-.3C-.5-.46-.18-.36 0-.12C.18-.36.5-.46.86-.3C.62-.14.5.1.5.5Z')[0], x, y, width, angle);
}

/** Points along a line, one every `gap`, with the direction of the line there. */
function along(points, gap) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const total = lengths.at(-1);
  const count = Math.max(1, Math.round(total / gap));
  return Array.from({ length: count }, (_, k) => {
    const at = ((k + 0.5) / count) * total;
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < at) i++;
    const t = (at - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    const [[ax, ay], [bx, by]] = [points[i - 1], points[i]];
    return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, angle: Math.atan2(by - ay, bx - ax) + Math.PI / 2 };
  });
}

/** One letter as a figure: the paper it is made of and the holes that decorate it. */
export function glyph(character) {
  const wanted = character.toUpperCase();
  if (wanted === '♥' || wanted === '❤') {
    return {
      paper: [place(CHISELS.heart, 50, 57, 66)],
      holes: [...Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return place(CHISELS.drop, 50 + Math.sin(a) * 9.4, 53 - Math.cos(a) * 9.4, 10, a + Math.PI, 0.8);
      }), circle(50, 53, 2.6)],
    };
  }
  const base = PLAIN[wanted] ?? wanted;
  const strokes = LINES[base];
  if (!strokes) throw new Error(`There is no letter for "${character}".`);
  const mark = MARKS[wanted];
  const upsideDown = wanted === '¡' || wanted === '¿';
  const stretch = NARROW[base] ?? 1;
  const high = mark && mark !== 'tail' ? 9 : 0;
  const top = BOX.top + high;
  const [sx, sy] = [(BOX.width * stretch) / 10, (BOX.height - high) / 14];
  const spot = ([x, y]) => {
    const [a, b] = [BOX.x + (x - 5) * sx, top + y * sy];
    return upsideDown ? [100 - a, 114 - b] : [a, b];
  };
  const paper = [];
  const holes = [];
  const body = base === '&' || base === '8' ? BODY * 0.86 : BODY;
  for (const line of strokes) {
    const ends = /^[-<>]/.test(line) ? line[0] : '=';
    const points = path(line.replace(/^[-<>]/, ''))[0].map(spot);
    const closed = /Z$/.test(line);
    if (closed) points.push(points[0]);
    paper.push(...stroke(points, body), circle(...points[0], body / 2, 20), circle(...points.at(-1), body / 2, 20));
    if (ends === '=' || ends === '<') paper.push(splitEnd(points[0], points[1], body));
    if (ends === '=' || ends === '>') paper.push(splitEnd(points.at(-1), points.at(-2), body));
    along(points, 7).forEach(({ x, y, angle }, i) => {
      holes.push(i % 2 ? circle(x, y, 1.05, 14) : place(CHISELS.diamond, x, y, 6.2, angle, 0.92));
    });
  }
  for (const dot of DOTS[base] ?? []) {
    const [x, y] = spot(dot);
    paper.push(place(CHISELS.diamond, x, y, 19, 0, 1.6));
    holes.push(place(CHISELS.diamond, x, y, 7, 0, 1.4));
  }
  if (mark === 'acute' || mark === 'grave') paper.push(place(CHISELS.petal, 50 + (mark === 'acute' ? 2 : -2), 20.6, 15, mark === 'acute' ? 0.9 : -0.9, 0.9));
  if (mark === 'tail') paper.push(place(CHISELS.petal, 50, 95.6, 13, 0.7, 1.05));
  if (mark === 'hat') paper.push(...stroke([[41, 24.4], [50, 17.6], [59, 24.4]], 4.6));
  if (mark === 'tilde') paper.push(...stroke(path('M38 23C42 15.6 47 17.6 50 20.4C53 23.2 58 25 62 17.6')[0], 5));
  if (mark === 'dots') paper.push(circle(41, 20.6, 4), circle(59, 20.6, 4));
  return { paper, holes: tidyHoles(holes), margin: 0.5 };
}

// Where two strokes meet their decorations would overlap: only the first one stays.
function tidyHoles(holes) {
  const kept = [];
  const middle = (p) => p.reduce(([a, b], [x, y]) => [a + x / p.length, b + y / p.length], [0, 0]);
  for (const hole of holes) {
    const [x, y] = middle(hole);
    if (kept.every(({ at }) => Math.hypot(at[0] - x, at[1] - y) > 5)) kept.push({ hole, at: [x, y] });
  }
  return kept.map(({ hole }) => hole);
}
