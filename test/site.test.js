import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import * as everything from '../src/index.js';
import { library, site } from '../scripts/build.js';
import { en, es } from '../web/text.js';
import { plan } from '../src/element.js';

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('dist/papel-picado.js is up to date with the code', async () => {
  assert.equal(read('dist/papel-picado.js'), await library(), 'run: npm run build');
});

test('the library can be imported where there is no browser, such as when a framework renders on the server', async () => {
  const library = await import('../dist/papel-picado.js');
  assert.equal(library.namedSheet('flor').loose().pieces.length, 0);
});

test('both languages say the same things', () => {
  const shape = (value) => (Array.isArray(value) ? value.map(shape) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)])) : typeof value);
  assert.deepEqual(shape(es), shape(en));
});

test('the pages only ask for files that exist, and load nothing from other sites', async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'papel-'));
  await site(pathToFileURL(`${out}/`));
  for (const page of ['index.html', 'es/index.html']) {
    const html = fs.readFileSync(path.join(out, page), 'utf8');
    for (const [, link] of html.matchAll(/<(?:link|script|img)\b[^>]*?\b(?:href|src)="([^"]+)"/g)) {
      if (/rel="(canonical|alternate)"/.test(html.slice(html.lastIndexOf('<', html.indexOf(`"${link}"`)), html.indexOf(`"${link}"`)))) continue;
      assert.ok(!/^https?:/.test(link), `${page} loads ${link}`);
      assert.ok(fs.existsSync(path.join(out, path.dirname(page), link)), `${page} asks for ${link}`);
    }
    assert.doesNotMatch(html, /undefined|\{size\}/);
  }
  assert.doesNotMatch(fs.readFileSync(path.join(out, 'style.css'), 'utf8'), /url\(["']?https?:/);
});

test('text becomes letters, and what has no letter becomes a picture', () => {
  const { lines, names } = plan({ text: 'año 27|♥漢', designs: 'sol gato ~!!' });
  assert.deepEqual(lines, [['=A', '=Ñ', '=O', null, '=2', '=7'], ['=♥', null]]);
  assert.deepEqual(names, ['sol']);
  assert.equal(plan({ colors: 'rgb(1, 2, 3), gold' }).dyes.length, 2);
});

test('the type declarations name everything the library exports', () => {
  const written = fs.readFileSync(new URL('../src/types.d.ts', import.meta.url), 'utf8');
  for (const name of Object.keys(everything)) assert.match(written, new RegExp(`export (function|const|class) ${name}\\b`), `${name} has no type`);
});
