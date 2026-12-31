import { DESIGNS, namedSheet } from '../src/designs.js';
import { CHISELS, H, W } from '../src/geometry.js';
import { outlines } from '../src/trace.js';
import { REPO, SITE, en, es } from './text.js';

const outline = (points) => `M${points.map(([x, y]) => `${(x * 20).toFixed(1)} ${(y * 20).toFixed(1)}`).join('L')}Z`;
const KNIFE = 'M-9 8L6-7C8-9 10-7 8-5L-4 8Z';
const icon = (name) => `<svg viewBox="-14 -14 28 28" aria-hidden="true"><path d="${name === 'knife' ? KNIFE : outline(CHISELS[name])}"/></svg>`;

const COLORS = ['#e4007c', '#008f89', '#b8420a', '#6b2fa0', '#c31531', '#1c6fd1', '#22813a', '#1d1530'];

/** The eight ready-made sheets, drawn once and used on both pages. */
const pictures = () => Object.keys(DESIGNS).map((name, i) => {
  const d = outlines(namedSheet(name)).map((loop) => `M${loop.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`).join('');
  return `<li><button type="button" value="${name}"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path fill="${COLORS[i]}" fill-rule="evenodd" d="${d}"/></svg>${name}</button></li>`;
}).join('\n');

const choices = (name, legend, labels, chosen, extra = () => '') => `<fieldset class="${name}"><legend>${legend}</legend><div>${
  Object.entries(labels).map(([value, label]) => `<label><input type="radio" name="${name}" value="${value}"${value === chosen ? ' checked' : ''}><span>${extra(value)}${label}</span></label>`).join('')
}</div></fieldset>`;

export const tag = (attributes) => `<papel-picado${attributes}></papel-picado>`;

export function page(lang, { size }) {
  const t = lang === 'es' ? es : en;
  const w = t.workshop;
  const base = lang === 'es' ? '../' : '';
  const here = lang === 'es' ? `${SITE}es/` : SITE;
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t.title}</title>
<meta name="description" content="${t.description}">
<link rel="canonical" href="${here}">
<link rel="alternate" hreflang="en" href="${SITE}">
<link rel="alternate" hreflang="es" href="${SITE}es/">
<link rel="alternate" hreflang="x-default" href="${SITE}">
<meta property="og:type" content="website">
<meta property="og:title" content="${t.heading}">
<meta property="og:description" content="${t.lead}">
<meta property="og:url" content="${here}">
<meta property="og:image" content="${SITE}social-preview.png">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="640">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#8ecbd6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#173f4d" media="(prefers-color-scheme: dark)">
<link rel="icon" href="${base}icon.svg" type="image/svg+xml">
<link rel="preload" href="${base}fonts/sansita-800.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}style.css">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'SoftwareSourceCode', name: 'papel-picado', description: t.description, url: here, codeRepository: REPO, programmingLanguage: 'JavaScript', license: 'https://opensource.org/license/mit', inLanguage: lang, author: { '@type': 'Person', name: 'Jaime Saad', url: 'https://github.com/saadjaime23-droid' } })}</script>
</head>
<body>
<header class="wall" id="wall">
  <papel-picado id="banner" text="PAPEL|PICADO"></papel-picado>
  <div class="sign">
    <h1>${t.heading}</h1>
    <p>${t.lead}</p>
    <form id="write">
      <label for="word">${t.write}</label>
      <input id="word" type="text" maxlength="60" value="${t.sample}" autocomplete="off" spellcheck="false" enterkeyhint="done">
      ${choices('paint', t.paint, t.walls, 'sky', (value) => `<i class="${value}"></i>`)}
    </form>
  </div>
  <div class="dado">
    <pre tabindex="0"><code id="short">${tag(' text="PAPEL|PICADO"').replace(/</g, '&lt;')}</code></pre>
    <button type="button" id="copy-short">${t.copyCode}</button>
    <nav><a href="${REPO}">GitHub</a><a href="${lang === 'es' ? '../' : 'es/'}" hreflang="${lang === 'es' ? 'en' : 'es'}" lang="${lang === 'es' ? 'en' : 'es'}">${t.other}</a></nav>
  </div>
  <noscript><p>${t.noscript}</p></noscript>
</header>
<main>
<section class="workshop" id="workshop">
  <papel-picado id="string" designs="flor" wind="0.4"></papel-picado>
  <div class="words"><h2>${w.heading}</h2><p>${w.lead}</p></div>
  <div class="bench">
    <div class="table">
      <p id="say" role="status">${w.say.start}</p>
      <canvas id="table" tabindex="0" role="application" aria-label="${w.table}"></canvas>
    </div>
    <form class="tools" id="tools">
      ${choices('chisel', w.chisel, w.chisels, 'petal', icon)}
      <div class="sliders">
        <label>${w.size}<input type="range" id="size" min="3" max="33" value="14"></label>
        <label>${w.turn}<input type="range" id="turn" min="0" max="31" value="0"></label>
      </div>
      ${choices('blow', w.blow, w.blows, 'one')}
      ${choices('fold', w.fold, w.folds, 'half')}
      ${choices('edge', w.edge, w.edges, 'scallops')}
      <div class="row">
        <button type="button" id="undo">${w.undo}</button>
        <button type="button" id="clear">${w.clear}</button>
        <button type="button" id="surprise">${w.surprise}</button>
        <button type="button" id="sound" aria-pressed="false">${w.sound}</button>
      </div>
      <button type="submit" class="main" id="hang">${w.hang}</button>
      <div class="row keep" id="keep" hidden>
        <button type="button" id="link">${w.link}</button>
        <button type="button" id="svg">${w.svg}</button>
        <button type="button" id="png">${w.png}</button>
      </div>
    </form>
  </div>
</section>
<section class="use" id="use">
  <div class="words"><h2>${t.use.heading}</h2><p>${t.use.lead.replace('{size}', size)}</p></div>
  <div class="snippet">
    <pre tabindex="0"><code id="full"></code></pre>
    <button type="button" id="copy-full">${t.copyCode}</button>
  </div>
  <h3>${t.use.options}</h3>
  <table><thead><tr><th scope="col">${t.use.attribute}</th><th scope="col">${t.use.what}</th></tr></thead>
  <tbody>${t.use.rows.map(([a, b]) => `<tr><td><code>${a}</code></td><td>${b}</td></tr>`).join('')}</tbody></table>
  <p class="good">${t.use.good}</p>
  <ul class="pictures" aria-label="${t.use.pictures}">
${pictures()}
  </ul>
</section>
<section class="craft">
  <div class="words"><h2>${t.craft.heading}</h2>${t.craft.text.map((p) => `<p>${p}</p>`).join('')}
  <p><a href="${t.craft.moreLink}">${t.craft.more}</a></p></div>
</section>
</main>
<footer><p>${t.foot} <a href="${REPO}">${t.code}</a></p><p>${t.made}</p></footer>
<p id="toast" role="status"></p>
<script type="application/json" id="text">${JSON.stringify({ say: w.say, hang: w.hang, back: w.back, copied: t.copied, copyFailed: t.copyFailed }).replace(/</g, '\\u003c')}</script>
<script type="module" src="${base}app.js"></script>
</body>
</html>
`;
}

export const sitemap = (date) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${['', 'es/'].map((path) => `<url><loc>${SITE}${path}</loc><lastmod>${date}</lastmod><xhtml:link rel="alternate" hreflang="en" href="${SITE}"/><xhtml:link rel="alternate" hreflang="es" href="${SITE}es/"/></url>`).join('\n')}
</urlset>
`;
