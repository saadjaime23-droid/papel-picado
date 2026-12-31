import assert from 'node:assert/strict';
import test from 'node:test';
import { Banner, COLUMNS, ROWS } from '../src/cloth.js';

const make = (width = 100) => new Banner(
  [{ a: [0, 10], b: [1000, 10], sag: 50 }],
  Array.from({ length: 6 }, (_, i) => ({ line: 0, u: (i + 1) / 7, width, height: width * 1.28 })),
);
const point = (banner, f, r, c) => { const p = (f * (COLUMNS + 1) * (ROWS + 1) + r * (COLUMNS + 1) + c) * 3; return [...banner.position.slice(p, p + 3)]; };
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('after a minute and a half of strong wind the paper is still paper: it does not stretch, tear or fly away', () => {
  for (const width of [30, 100, 300]) {
    const banner = make(width);
    for (let i = 0; i < 60 * 90; i++) {
      banner.step(1 / 60, 1);
      if (i % 997 === 0) banner.puff(Math.random() * 1000, 100, 900, -500);
    }
    for (let f = 0; f < 6; f++) {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c <= COLUMNS; c++) {
          const length = distance(point(banner, f, r, c), point(banner, f, r + 1, c));
          assert.ok(length < ((width * 1.28) / ROWS) * 1.35, `width ${width}: a thread measures ${length}`);
        }
      }
    }
    assert.ok(banner.position.every(Number.isFinite));
  }
});

test('without wind it ends up hanging straight down', () => {
  const banner = make();
  for (let i = 0; i < 60 * 20; i++) banner.step(1 / 60, 0);
  const [top, bottom] = [point(banner, 2, 0, 4), point(banner, 2, ROWS, 4)];
  assert.ok(Math.abs(bottom[2] - top[2]) < 12, `it leans ${bottom[2] - top[2]}`);
  assert.ok(bottom[1] - top[1] > 120);
});

test('the top of every sheet stays on the string', () => {
  const banner = make();
  for (let i = 0; i < 300; i++) banner.step(1 / 60, 1);
  const line = banner.lines[0];
  const [flag] = banner.flags;
  const middle = banner.at(line, flag.u);
  assert.ok(distance(point(banner, 0, 0, COLUMNS / 2), middle) < 3);
});

test('a puff of air moves what is near it', () => {
  const [calm, blown] = [make(), make()];
  blown.time = calm.time;
  for (let i = 0; i < 240; i++) { calm.step(1 / 60, 0); blown.step(1 / 60, 0); }
  blown.puff(...point(blown, 3, 5, 4).slice(0, 2), 800, 0);
  for (let i = 0; i < 12; i++) { calm.step(1 / 60, 0); blown.step(1 / 60, 0); }
  assert.ok(distance(point(calm, 3, ROWS, 4), point(blown, 3, ROWS, 4)) > 8);
});
