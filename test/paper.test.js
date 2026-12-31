import assert from 'node:assert/strict';
import test from 'node:test';
import { DESIGNS, EDGES, FIELDS, cutSheet, letterSheet, namedSheet } from '../src/designs.js';
import { circle, rect } from '../src/geometry.js';
import { LETTERS, hasLetter } from '../src/letters.js';
import { Paper } from '../src/paper.js';
import { outlines, toSVG } from '../src/trace.js';

test('a piece with nothing holding it falls, and the rest stays', () => {
  const paper = new Paper();
  // A ring cut all the way round leaves a loose disc in the middle.
  paper.cut([circle(50, 60, 20)]).keep([circle(50, 60, 14)]);
  const pieces = paper.drop();
  assert.equal(pieces.length, 1);
  const real = Math.PI * 14 ** 2;
  assert.ok(Math.abs(pieces[0].area / paper.scale ** 2 - real) < real * 0.02);
  assert.equal(paper.loose().pieces.length, 0);
  assert.equal(paper.data[60 * 4 * paper.width + 50 * 4], 0);
});

test('hold ties a loose piece with strips instead of letting it go', () => {
  const paper = new Paper();
  paper.cut([circle(50, 60, 20)]).keep([circle(50, 60, 14)]);
  const before = paper.left;
  paper.hold();
  assert.equal(paper.loose().pieces.length, 0);
  assert.equal(paper.data[60 * 4 * paper.width + 50 * 4], 1, 'the disc is still there');
  assert.ok(paper.left > before);
});

test('what hangs from the string is what touches the top edge', () => {
  const paper = new Paper();
  paper.cut([rect(0, 40, 100, 4)]);
  const [piece] = paper.drop();
  assert.ok(piece.area > 0);
  assert.equal(paper.data.at(-1), 0);
  assert.equal(paper.data[0], 1);
});

test('every ready-made design is one single piece of paper, with enough of it to hang', () => {
  for (const name of Object.keys(DESIGNS)) {
    const paper = namedSheet(name);
    assert.equal(paper.loose().pieces.length, 0, name);
    assert.ok(paper.left > 0.5 && paper.left < 0.9, `${name}: ${paper.left}`);
  }
});

test('the designs are the same on both sides', () => {
  for (const name of Object.keys(DESIGNS)) {
    const { data, width, height } = namedSheet(name);
    let different = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width / 2; x++) if (data[y * width + x] !== data[y * width + width - 1 - x]) different++;
    assert.ok(different / data.length < 0.012, `${name}: ${different} pixels differ`);
  }
});

test('every net goes with every edge without anything falling', () => {
  for (const field of Object.keys(FIELDS)) for (const edge of Object.keys(EDGES)) assert.equal(cutSheet({ field, edge }).loose().pieces.length, 0, `${field} ${edge}`);
});

test('every letter is one piece and no two are alike', () => {
  const seen = new Map();
  for (const letter of LETTERS) {
    const paper = letterSheet(letter);
    assert.equal(paper.loose().pieces.length, 0, letter);
    const key = Buffer.from(paper.data).toString('base64');
    assert.ok(!seen.has(key), `${letter} is the same as ${seen.get(key)}`);
    seen.set(key, letter);
  }
  assert.ok(hasLetter('ñ') && hasLetter('é') && !hasLetter('漢') && !hasLetter(' '));
});

test('an unknown name says which ones exist', () => {
  assert.throws(() => namedSheet('gato'), /flor, calavera/);
});

test('the outlines for a cutting machine have the same area as the paper', () => {
  for (const paper of [namedSheet('flor'), namedSheet('nopal'), letterSheet('R')]) {
    const loops = outlines(paper);
    const area = Math.abs(loops.reduce((sum, loop) => sum + loop.reduce((s, [x, y], i) => { const [px, py] = loop.at(i - 1); return s + (px * y - x * py) / 2; }, 0), 0));
    assert.ok(Math.abs(area / 12800 - paper.left) < 0.006, `${area / 12800} against ${paper.left}`);
    // One piece of paper has exactly one outer edge: all the other loops are holes and go the other way.
    const turns = loops.map((loop) => Math.sign(loop.reduce((s, [x, y], i) => { const [px, py] = loop.at(i - 1); return s + (px * y - x * py); }, 0)));
    assert.equal(turns.filter((t) => t === turns[0]).length, 1);
  }
});

test('the SVG has its real size and cannot carry anything but a colour', () => {
  const svg = toSVG(namedSheet('sol'), { color: '"><script>', width: 150 });
  assert.match(svg, /width="150mm" height="192mm"/);
  assert.doesNotMatch(svg, /script/);
});
