#!/usr/bin/env node
// Makes dist/papel-picado.js, the one file people use, and the website in site/.
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { page, sitemap } from '../web/page.js';
import { KEY } from './indexnow.js';

const root = new URL('../', import.meta.url);
const file = (path) => new URL(path, root);
const { version } = JSON.parse(fs.readFileSync(file('package.json'), 'utf8'));

export async function library() {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(file('src/index.js'))], bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, legalComments: 'none',
    banner: { js: `/*! papel-picado ${version} | MIT | https://github.com/saadjaime23-droid/papel-picado */` },
  });
  // The shaders are text, so the minifier leaves their spaces and comments in.
  return outputFiles[0].text;
}

export async function site(out = file('site/')) {
  const js = await library();
  const size = `${Math.ceil(gzipSync(js).length / 1024)} KB`;
  const app = await build({ entryPoints: [fileURLToPath(file('web/app.js'))], bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, legalComments: 'none' });
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(new URL('es/', out), { recursive: true });
  const put = (name, content) => fs.writeFileSync(new URL(name, out), content);
  put('index.html', page('en', { size }));
  put('es/index.html', page('es', { size }));
  put('app.js', app.outputFiles[0].text);
  put('papel-picado.js', js);
  put('style.css', fs.readFileSync(file('web/style.css')));
  put('icon.svg', fs.readFileSync(file('web/icon.svg')));
  put('sitemap.xml', sitemap(new Date().toISOString().slice(0, 10)));
  put(`${KEY}.txt`, KEY);
  put('google08c8985f578916e9.html', 'google-site-verification: google08c8985f578916e9.html');
  fs.cpSync(file('web/fonts'), new URL('fonts/', out), { recursive: true });
  if (fs.existsSync(file('docs/social-preview.png'))) fs.cpSync(file('docs/social-preview.png'), new URL('social-preview.png', out));
  return { js, size };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { js, size } = await site();
  fs.mkdirSync(file('dist/'), { recursive: true });
  fs.writeFileSync(file('dist/papel-picado.js'), js);
  console.log(`dist/papel-picado.js: ${size} compressed. The website is in site/.`);
}
