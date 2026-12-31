// Uses the website as a person would, in the browser given as an argument, and looks at the picture that comes out.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import playwright from 'playwright';

const name = process.argv[2] ?? 'chromium';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
const server = http.createServer((request, response) => {
  let file = path.join('site', path.normalize(new URL(request.url, 'http://x').pathname));
  if (file.endsWith(path.sep) || file === 'site') file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { response.writeHead(404).end(); return; }
  response.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'text/plain' }).end(fs.readFileSync(file));
}).listen(0);
const address = `http://127.0.0.1:${server.address().port}/`;
fs.mkdirSync('pictures', { recursive: true });

const options = {
  chromium: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  firefox: { firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false } },
}[name];
const browser = await playwright[name].launch({ ...options, ...(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : {}) });

for (const [device, viewport] of [['desktop', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(address);
  await page.waitForTimeout(1500);
  const webgl = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2')));
  console.log(`${name} ${browser.version()} ${device}: WebGL 2 ${webgl ? 'yes' : 'no'}`);

  // The banner has many colours, and the wall behind it has one. Counting colours tells if something was drawn.
  const colours = async (selector) => {
    const picture = await page.locator(selector).screenshot({ type: 'png' });
    return page.evaluate(async (data) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      const { data: pixels } = context.getImageData(0, 0, image.width, image.height);
      const hues = new Map();
      for (let i = 0; i < pixels.length; i += 4) {
        const [r, g, b] = pixels.slice(i, i + 3);
        const [high, low] = [Math.max(r, g, b), Math.min(r, g, b)];
        if (high - low < 90) continue;
        const h = high === r ? ((g - b) / (high - low) + 6) % 6 : high === g ? (b - r) / (high - low) + 2 : (r - g) / (high - low) + 4;
        const k = Math.round(h * 2);
        hues.set(k, (hues.get(k) ?? 0) + 1);
      }
      return [...hues.values()].filter((n) => n > pixels.length / 4 / 400).length;
    }, picture.toString('base64'));
  };
  await page.screenshot({ path: `pictures/${name}-${device}-top.png` });
  const found = await colours('#banner');
  assert.ok(found >= 4, `only ${found} colours on the banner`);

  await page.fill('#word', 'Viva México');
  await page.waitForTimeout(700);
  assert.equal(await page.getAttribute('#banner', 'text'), device === 'phone' ? 'VIVA|MÉXICO' : 'VIVA|MÉXICO');
  assert.equal(await page.getAttribute('#banner', 'aria-label'), 'Papel picado: VIVA MÉXICO');

  await page.locator('#table').scrollIntoViewIfNeeded();
  const table = await page.locator('#table').boundingBox();
  for (const [x, y] of [[0.5, 0.35], [0.56, 0.6]]) await page.mouse.click(table.x + table.width * x, table.y + table.height * y);
  await page.click('#hang');
  await page.waitForFunction(() => document.querySelector('#string').getAttribute('designs').startsWith('~'), null, { timeout: 15000 });
  await page.waitForTimeout(900);
  const { cuts, hash } = await page.evaluate(async () => {
    const { decode } = await import('./papel-picado.js');
    return { cuts: decode(document.querySelector('#string').getAttribute('designs').slice(1)).cuts.length, hash: location.hash };
  });
  assert.equal(cuts, 2);
  await page.screenshot({ path: `pictures/${name}-${device}-hung.png` });

  // Somebody opens the link.
  const other = await browser.newPage({ viewport });
  other.on('pageerror', (error) => errors.push(String(error)));
  await other.goto(address + hash);
  await other.waitForTimeout(900);
  assert.match(await other.getAttribute('#banner', 'designs'), /^~/);
  assert.equal(await other.inputValue('#word'), 'Viva México');
  assert.ok(await other.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page is wider than the screen');
  await other.close();
  assert.deepEqual(errors, []);
  await page.close();
}
await browser.close();
server.close();
console.log('All good.');
