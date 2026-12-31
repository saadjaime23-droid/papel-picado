import { CHISELS, H, W, circle, flip, mirror, path, place, rect, stroke } from './geometry.js';
import { Paper } from './paper.js';
import { glyph } from './letters.js';

const TAU = Math.PI * 2;
const both = (polygons) => [...polygons, ...polygons.map((p) => mirror(p))];
const chisel = (name, x, y, size, angle = 0, stretch = 1) => place(CHISELS[name], x, y, size, angle, stretch);

/** Blows of one chisel around a point, all pointing outwards. */
function ring(name, x, y, radius, count, size, { stretch = 1, turn = 0, out = 1 } = {}) {
  return Array.from({ length: count }, (_, i) => {
    const a = ((i + turn) / count) * TAU - Math.PI / 2;
    return chisel(name, x + Math.cos(a) * radius, y + Math.sin(a) * radius, size, a + Math.PI / 2 + (out > 0 ? 0 : Math.PI), stretch);
  });
}

const outline = (polygon, width) => stroke([...polygon, polygon[0], polygon[1]], width);

// ---- The net behind the figure -------------------------------------------------------------------------------

const FRAME = { x0: 6, x1: 94, y0: 13, y1: 101 };

function grid(columns, rows, shape, shift = false) {
  const { x0, x1, y0, y1 } = FRAME;
  const [dx, dy] = [(x1 - x0) / columns, (y1 - y0) / rows];
  const holes = [];
  for (let r = 0; r < rows; r++) {
    const odd = shift && r % 2;
    for (let c = 0; c < columns - (odd ? 1 : 0); c++) {
      holes.push(...shape(x0 + dx * (c + 0.5 + (odd ? 0.5 : 0)), y0 + dy * (r + 0.5), dx, dy));
    }
  }
  return holes;
}

/** Nets drawn as thin lines of paper: the whole window is cut out except for them. */
function lines(strokes, width = 1.9) {
  const { x0, x1, y0, y1 } = FRAME;
  return { window: [rect(x0, y0, x1 - x0, y1 - y0)], keep: strokes.flatMap((points) => stroke(points, width)) };
}

const wave = (f, from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => f(from + i * step));

export const FIELDS = {
  // Four petals round a point.
  petals: () => ({
    window: grid(8, 8, (x, y, dx) => [0, 1, 2, 3].map((k) => {
      const a = (k / 4) * TAU + TAU / 8;
      return chisel('petal', x + Math.cos(a) * dx * 0.36, y + Math.sin(a) * dx * 0.36, dx * 0.66, a + Math.PI / 2, 1.05);
    })),
    keep: [],
  }),
  net: () => FIELDS.diamonds(1.45, 7),
  diamonds: (thread = 1.7, across = 9) => {
    const { x0, x1, y0, y1 } = FRAME;
    const size = (x1 - x0) / across;
    const strokes = [];
    for (let i = -across; i <= across * 2; i++) {
      strokes.push([[x0 + i * size, y0], [x0 + i * size + (y1 - y0), y1]], [[x0 + i * size, y0], [x0 + i * size - (y1 - y0), y1]]);
    }
    return lines(strokes, thread);
  },
  scales: () => {
    const { x0, x1, y0 } = FRAME;
    const w = (x1 - x0) / 8;
    const strokes = [];
    for (let r = -1; r < 13; r++) {
      for (let c = -1; c < 9; c++) {
        const x = x0 + (c + (r % 2 ? 1 : 0.5)) * w;
        const y = y0 + (r * w) / 1.55;
        strokes.push(wave((t) => [x - Math.cos(t) * w * 0.5, y + Math.sin(t) * w * 0.72], 0, Math.PI, Math.PI / 12));
      }
    }
    return lines(strokes, 1.7);
  },
  honeycomb: () => {
    const { x0, x1, y0 } = FRAME;
    const w = (x1 - x0) / 9;
    const r = w / Math.sqrt(3);
    const strokes = [];
    for (let row = -1; row < 13; row++) {
      for (let c = -1; c < 10; c++) {
        const x = x0 + (c + (row % 2 ? 1 : 0.5)) * w;
        const y = y0 + row * r * 1.5 + r * 0.35;
        strokes.push([[x - w / 2, y - r / 2], [x, y - r], [x + w / 2, y - r / 2], [x + w / 2, y + r / 2]]);
      }
    }
    return lines(strokes, 1.8);
  },
  reeds: () => {
    const { x0, x1, y0, y1 } = FRAME;
    const n = 11;
    const w = (x1 - x0) / n;
    const strokes = [];
    for (let i = 0; i <= n; i++) {
      const x = x0 + i * w;
      const side = i % 2 ? 1 : -1;
      strokes.push(wave((y) => [x + side * Math.cos(((y - y0) / (y1 - y0)) * Math.PI * 8) * w * 0.44, y], y0, y1, 1));
    }
    return lines(strokes, 1.8);
  },
  none: () => ({ window: [], keep: [] }),
};

// ---- The lower edge ------------------------------------------------------------------------------------------

function below(profile) {
  // Everything under the profile line is cut away.
  return [[...profile, [W + 2, H + 2], [-2, H + 2]]];
}

export const EDGES = {
  scallops: () => {
    const n = 5;
    const w = W / n;
    const profile = [[-2, H - 9]];
    for (let i = 0; i < n; i++) {
      for (let s = 0; s <= 14; s++) {
        const a = Math.PI - (s / 14) * Math.PI;
        profile.push([(i + 0.5) * w + Math.cos(a) * w * 0.5, H - 9.5 + Math.sin(a) * 9]);
      }
    }
    profile.push([W + 2, H - 9]);
    const holes = [];
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * w;
      holes.push(chisel('drop', x, H - 9.5, 11, 0, 0.8), chisel('petal', x - 5.6, H - 11, 6.6, 0.42, 0.7), chisel('petal', x + 5.6, H - 11, 6.6, -0.42, 0.7));
    }
    for (let i = 0; i <= n * 2; i++) holes.push(chisel('dot', Math.min(W - 4, Math.max(4, (i * w) / 2)), H - 20.4, 2.6));
    return { away: below(profile), holes };
  },
  points: () => {
    const n = 7;
    const w = W / n;
    const profile = [[-2, H - 13]];
    for (let i = 0; i < n; i++) profile.push([i * w, H - 13], [(i + 0.5) * w, H - 0.5]);
    profile.push([W, H - 13], [W + 2, H - 13]);
    const holes = [];
    for (let i = 0; i < n; i++) holes.push(chisel('diamond', (i + 0.5) * w, H - 11.5, 11, 0, 0.92));
    for (let i = 0; i < n - 1; i++) holes.push(chisel('wedge', (i + 1) * w, H - 19.6, 6.2, 0, 0.9));
    return { away: below(profile), holes };
  },
  fringe: () => {
    const n = 20;
    const w = W / n;
    const holes = [];
    for (let i = 1; i < n; i++) holes.push(rect(i * w - 0.75, H - 14, 1.5, 16));
    for (let i = 0; i < 10; i++) holes.push(chisel('moon', (i + 0.5) * 10, H - 19.6, 7.4, 0, 1));
    return { away: [], holes };
  },
  waves: () => {
    const profile = [[-2, H - 6]];
    for (let x = 0; x <= W; x += 1.25) profile.push([x, H - 6 + Math.cos((x / W) * TAU * 4) * -5]);
    profile.push([W + 2, H - 6]);
    const holes = [];
    for (let i = 0; i < 4; i++) {
      const x = (i + 0.5) * 25;
      holes.push(chisel('moon', x, H - 7.2, 14, 0, 1), chisel('dot', x, H - 13, 3.6), chisel('petal', x - 6.6, H - 14.4, 6.6, -0.75, 0.75), chisel('petal', x + 6.6, H - 14.4, 6.6, 0.75, 0.75));
    }
    for (let i = 1; i < 4; i++) holes.push(chisel('drop', i * 25, H - 16, 8.4, Math.PI, 0.7));
    return { away: below(profile), holes };
  },
};

// ---- Figures. `paper` stays, `holes` are cut into it. Most are drawn as a right half and mirrored. -----------

const FIGURES = {
  flor: () => {
    const [x, y] = [50, 57];
    return {
      paper: [circle(x, y, 33), ...ring('dot', x, y, 32, 16, 14)],
      holes: [
        chisel('dot', x, y, 5),
        ...ring('drop', x, y, 7.6, 8, 8, { stretch: 0.62, out: -1 }),
        ...ring('petal', x, y, 16.4, 16, 8.6, { stretch: 0.72, turn: 0.5 }),
        ...ring('drop', x, y, 26.4, 16, 12, { stretch: 0.92, out: -1 }),
        ...ring('moon', x, y, 34.9, 16, 9, { stretch: 0.95, out: -1 }),
      ],
    };
  },
  calavera: () => {
    const half = path('M50 16C70 16 85 29 85 49C85 59 82 65 76 69C73 71 71 73 70.5 77L69 90C68.6 94 66 96 62 96.6L50 97.6Z');
    const tooth = (i) => path(`M${51 + i * 5.4} 82.4C${51.6 + i * 5.4} 80.8 ${54.6 + i * 5.4} 80.8 ${55.2 + i * 5.4} 82.4L${55 + i * 5.2} 90.4C${54.6 + i * 5.2} 92 ${51.8 + i * 5.2} 92 ${51.4 + i * 5.2} 90.4Z`)[0];
    return {
      paper: both(half),
      holes: [
        ...both([
          ...ring('drop', 66.5, 52.5, 7.4, 8, 7.8, { stretch: 0.86, out: -1 }),
          chisel('dot', 66.5, 52.5, 4),
          tooth(0), tooth(1), tooth(2),
          chisel('drop', 53.2, 68.6, 9.6, -0.32, 0.72),
          chisel('petal', 74, 72.4, 8, 0.7, 0.5),
          path('M58 37.6C62 33.4 71 33 76.4 38.6C71 36.8 63 36.8 58 37.6Z')[0],
          chisel('petal', 60.6, 29.4, 8.6, 0.95, 0.62),
          chisel('petal', 69.6, 27.6, 7, 1.1, 0.6),
          chisel('dot', 77.4, 33.4, 2.8), chisel('dot', 80.6, 40, 2.4), chisel('dot', 81.4, 47, 2),
          chisel('dot', 58.4, 74.6, 2), chisel('dot', 64.4, 75.6, 2.2),
        ]),
        ...ring('petal', 50, 28.6, 5.2, 6, 6.2, { stretch: 0.86 }),
        chisel('diamond', 50, 42.6, 8.6, 0, 0.8),
        chisel('dot', 50, 50.4, 2.4),
      ],
    };
  },
  palomas: () => ({
    paper: both([
      ...path('M53.4 47.4L58.6 43.6C59.6 36.4 69.4 34.6 72 42C73.4 46 76 47.4 78.6 45.4C80.4 36 78 25 71.6 16.6C82 19 91.6 30 91.4 46C91.3 56 87.6 64 81.6 69.4C83 76 87.6 82.4 92.6 86L83.4 86.6L83 94L76.8 88.6L71.4 93C70 86.6 69.6 81 70.4 76.4C61 75 55.8 66.4 58.2 55.4L58.8 51Z'),
    ]).concat([chisel('heart', 50, 70, 17)]),
    holes: [
      ...both([
        chisel('dot', 64.6, 42.4, 2.6),
        path('M79.6 24.4C84.4 29 87.4 35.6 87.6 43C84.8 37.6 81.8 31 79.6 24.4Z')[0],
        path('M81.6 38C84 42 85.8 46.4 86 52C83.2 48.6 81.6 43.6 81.6 38Z')[0],
        path('M79.4 49.6C81.6 52 83 55.4 82.8 59.6C80 57.4 78.6 53.6 79.4 49.6Z')[0],
        chisel('petal', 74.8, 53.6, 9, -0.35, 0.62), chisel('petal', 69.4, 51.6, 7, -0.1, 0.62),
        chisel('moon', 64.6, 59.6, 7, 0.5, 1), chisel('moon', 69.4, 64, 7, 0.55, 1), chisel('moon', 75.2, 67.4, 6.6, 0.6, 1),
        chisel('petal', 75, 80.6, 9, -0.05, 0.42), chisel('petal', 79.4, 80.2, 9.4, -0.3, 0.42), chisel('petal', 84.2, 80.6, 9, -0.68, 0.42),
      ]),
      chisel('heart', 50, 70, 8.4),
    ],
  }),
  corazon: () => {
    const heart = path('M50 98C38 90 15 73 15 52C15 39 24 31.6 33.4 31.6C41 31.6 47 35.6 50 41.6C53 35.6 59 31.6 66.6 31.6C76 31.6 85 39 85 52C85 73 62 90 50 98Z')[0];
    const flame = both(path('M50 14C55 19 53 23.4 56.6 26C58.4 23.6 58.4 20.6 57.6 18C63.4 22 65.4 28.4 62.6 35L50 44Z'));
    return {
      paper: [heart, ...flame],
      holes: [
        ...both([
          path('M53 46.6C55.4 40.4 60.4 37.4 66.4 37.4C73.6 37.4 79.2 43 79.2 51.6C79.2 56.6 77.4 61.4 74.4 65.8C75.8 61 76.2 56.8 75.6 52.8C74.8 45.6 70.8 41.4 65.6 41.4C60.6 41.4 56.6 43 53 46.6Z')[0],
          path('M71.6 69.8C66.6 76.4 60 82.6 53 88C58 81.4 64.4 75.6 71.6 69.8Z')[0],
          chisel('petal', 66, 49, 10.6, 0.5, 0.66), chisel('petal', 69.4, 59, 9.4, 0.25, 0.6),
          chisel('petal', 63.6, 69.4, 9, 0.62, 0.6), chisel('dot', 58.6, 48, 3), chisel('dot', 60.4, 60, 2.8), chisel('dot', 56.6, 77.6, 2.6),
          chisel('petal', 56.6, 32.2, 7.4, 0.36, 0.52),
        ]),
        chisel('petal', 50, 25.4, 12, 0, 0.62), chisel('diamond', 50, 81.6, 7, 0, 0.8),
        ...ring('drop', 50, 62, 6.4, 8, 6.8, { stretch: 0.78, out: -1 }), chisel('dot', 50, 62, 3.6),
      ],
    };
  },
  estrella: () => {
    const [x, y] = [50, 56];
    const n = 7;
    const tips = Array.from({ length: n }, (_, i) => (i / n) * TAU - Math.PI / 2);
    const star = [];
    for (const a of tips) {
      star.push([x + Math.cos(a) * 40, y + Math.sin(a) * 40], [x + Math.cos(a + Math.PI / n) * 19.6, y + Math.sin(a + Math.PI / n) * 19.6]);
    }
    return {
      paper: [star, circle(x, y, 22)],
      holes: [
        ...tips.flatMap((a) => {
          const at = (r, side) => [x + Math.cos(a) * r - Math.sin(a) * side, y + Math.sin(a) * r + Math.cos(a) * side];
          return [
            [at(34.6, -0.7), at(23.4, -5.6), at(23.4, -0.7)], [at(34.6, 0.7), at(23.4, 0.7), at(23.4, 5.6)],
          ];
        }),
        ...ring('moon', x, y, 18.6, 14, 6.6, { stretch: 1, out: -1 }),
        ...ring('petal', x, y, 10.8, 14, 8.4, { stretch: 0.7, turn: 0.5 }),
        ...ring('dot', x, y, 4.4, 7, 2, {}),
      ],
    };
  },
  sol: () => {
    const [x, y] = [50, 57];
    const rays = Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * TAU - Math.PI / 2;
      const long = i % 2 === 0;
      const ray = long ? path('M-5 0L0-17L5 0Z')[0] : path('M-4.4 0C-7-6 2-8-2-14C6-10 2-5 4.4 0Z')[0];
      const side = i > 8 ? ray.map(([px, py]) => [-px, py]) : ray;
      return place(side, x + Math.cos(a) * 23.4, y + Math.sin(a) * 23.4, 1, a + Math.PI / 2);
    });
    return {
      paper: [circle(x, y, 25.4), ...rays],
      holes: [
        ...ring('dot', x, y, 21.8, 32, 2.1),
        ...both([
          path('M54.4 51.6C57 48 62.6 47.8 65.6 51.4C62.6 54.4 57.4 54.6 54.4 51.6Z')[0],
          path('M53.4 46C57 42.4 63 42 67 45.4C62.6 44.6 57.4 45 53.4 46Z')[0],
          chisel('dot', 62.6, 61.6, 4.2),
          chisel('drop', 51.7, 60.4, 4, -0.4, 0.5),
        ]),
        path('M42.6 65.6C46 68.2 54 68.2 57.4 65.6C56 71.6 44 71.6 42.6 65.6Z')[0],
        ...ring('petal', x, y, 30.4, 8, 9.4, { stretch: 0.5 }),
        chisel('petal', 50, 40.4, 5.4, 0, 0.8),
      ],
    };
  },
  nopal: () => {
    const pad = (x, y, w, h, a = 0) => place(circle(0, 0, 0.5, 40), x, y, h, a, w / h);
    const spines = (x, y, w, h, a) => [[0, -0.28], [-0.24, -0.08], [0.24, -0.08], [0, 0.1], [-0.2, 0.28], [0.2, 0.28]].map(([px, py]) => {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      return chisel('drop', x + px * w * c - py * h * s, y + px * w * s + py * h * c, h * 0.15, a, 0.75);
    });
    const fruit = (x, y, a) => [chisel('drop', x, y, 9, a + Math.PI, 1.05)];
    const right = [[69.6, 61, 15.4, 25, 0.9], [81.6, 41.6, 12.6, 20.4, 0.16], [65.4, 39.6, 11.4, 18.6, -0.12]];
    return {
      paper: [
        pad(50, 79, 25, 35), pad(50, 47.6, 17, 29), ...both(right.map((p) => pad(...p))),
        ...both([...fruit(86.4, 28.2, 0.42), ...fruit(79.6, 27.6, -0.14), ...fruit(63.6, 27, -0.12)]), ...fruit(46.4, 30, -0.3), ...fruit(53.6, 30, 0.3),
        path('M20 102C30 91 40 93 50 93C60 93 70 91 80 102Z')[0],
      ],
      holes: [
        ...spines(50, 79, 25, 35, 0), ...spines(50, 47.6, 17, 29, 0), ...both(right.flatMap((p) => spines(...p))),
        ],
      margin: 0.9,
    };
  },
  maguey: () => {
    const leaf = (a, length, w) => place(path(`M0 0C${w} -${length * 0.25} ${w * 0.9} -${length * 0.6} 0 -${length}C-${w * 0.9} -${length * 0.6} -${w} -${length * 0.25} 0 0Z`)[0], 50, 92, 1, a);
    const vein = (a, length) => place(CHISELS.petal, 50 + Math.sin(a) * length * 0.62, 92 - Math.cos(a) * length * 0.62, length * 0.44, a, 0.17);
    const leaves = [[0, 74, 6.6], [0.31, 71, 6.2], [0.63, 63, 6], [0.96, 53, 5.8], [1.3, 44, 5.4]];
    return {
      paper: [
        ...leaves.flatMap(([a, l, w]) => (a ? both([leaf(a, l, w)]) : [leaf(a, l, w)])),
        path('M30 96C36 84 64 84 70 96Z')[0],
      ],
      holes: [
        ...leaves.flatMap(([a, l]) => (a ? both([vein(a, l)]) : [vein(a, l)])),
        ...[-2, -1, 0, 1, 2].map((i) => chisel('drop', 50 + i * 6.4, 91.4 + Math.abs(i) * 0.7, 6, 0, 0.7)),
      ],
      margin: 0.9,
    };
  },
};

/** Every ready-made design: the net, the figure and the lower edge. */
export const DESIGNS = {
  flor: { field: 'diamonds', edge: 'scallops' },
  calavera: { field: 'petals', edge: 'points' },
  palomas: { field: 'diamonds', edge: 'waves' },
  corazon: { field: 'scales', edge: 'scallops' },
  estrella: { field: 'reeds', edge: 'fringe' },
  sol: { field: 'diamonds', edge: 'waves' },
  nopal: { field: 'scales', edge: 'points' },
  maguey: { field: 'honeycomb', edge: 'fringe' },
};

/** Cuts a sheet: first the net, then the figure on top of it, then its details, and last the lower edge. */
export function cutSheet({ field = 'none', figure = null, edge = 'scallops' }) {
  const paper = new Paper();
  const net = FIELDS[field]();
  paper.cut(net.window).keep(net.keep);
  if (figure) {
    paper.keep(figure.paper);
    for (const p of figure.paper) paper.keep(outline(p, figure.margin ?? 2.2));
    paper.tidy(6);
    paper.cut(figure.holes);
  }
  const { away, holes } = EDGES[edge]();
  paper.cut(away).cut(holes);
  return paper.hold();
}

export const figure = (name) => FIGURES[name]();

export function letterSheet(character, { field = 'net', edge = 'scallops' } = {}) {
  return cutSheet({ field, edge, figure: glyph(character) });
}

export function namedSheet(name) {
  const design = DESIGNS[name];
  if (!design) throw new Error(`There is no design called "${name}". There are: ${Object.keys(DESIGNS).join(', ')}.`);
  return cutSheet({ ...design, figure: figure(name) });
}
