import assert from 'node:assert/strict';
import test from 'node:test';
import { FOLDS, decode, encode, holes, ownSheet, settle } from '../src/code.js';
import { CHISELS } from '../src/geometry.js';
import { EDGES } from '../src/designs.js';

const random = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
const anySheet = () => ({
  fold: FOLDS[Math.floor(random() * 3)],
  edge: Object.keys(EDGES)[Math.floor(random() * 4)],
  cuts: Array.from({ length: Math.floor(random() * 60) }, () => {
    if (random() < 0.15) return settle({ kind: 'knife', points: Array.from({ length: 3 + Math.floor(random() * 57) }, () => [random() * 100, random() * 128]) });
    return settle({ kind: Object.keys(CHISELS)[Math.floor(random() * 8)], x: random() * 100, y: random() * 128, size: 2 + random() * 31, angle: random() * 9 - 3 });
  }),
});

test('a sheet comes back from its text exactly as it was', () => {
  for (let i = 0; i < 300; i++) {
    const sheet = anySheet();
    assert.deepEqual(decode(encode(sheet)), sheet);
  }
});

test('a sheet with forty blows fits in a short link', () => {
  const cuts = Array.from({ length: 40 }, (_, i) => settle({ kind: 'petal', x: 50 + i, y: 20 + i, size: 12, angle: i }));
  assert.ok(encode({ fold: 'half', edge: 'points', cuts }).length < 210);
});

test('a broken or strange link never breaks the page', () => {
  for (const text of ['', 'A', '####', '<script>', 'x'.repeat(30000), null, undefined, 12, '____', '~VBAO', 'AAAAAAAA']) assert.equal(decode(text), null, String(text).slice(0, 20));
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  for (let i = 0; i < 3000; i++) {
    const text = Array.from({ length: 2 + Math.floor(random() * 80) }, () => letters[Math.floor(random() * 64)]).join('');
    const sheet = decode(text);
    if (sheet && i % 20 === 0) assert.equal(ownSheet(sheet).loose().pieces.length, 0);
  }
});

test('one blow on folded paper goes through every layer', () => {
  const cut = settle({ kind: 'dot', x: 70, y: 30, size: 8, angle: 0 });
  assert.deepEqual(['open', 'half', 'quarter'].map((fold) => holes(cut, fold).length), [1, 2, 4]);
});

test('a design that cuts itself loose keeps only what still hangs', () => {
  const cuts = [settle({ kind: 'knife', points: [[0, 50], [100, 50], [100, 56], [0, 56]] })];
  const paper = ownSheet({ fold: 'open', edge: 'scallops', cuts });
  assert.ok(paper.left < 0.42 && paper.left > 0.35);
});
