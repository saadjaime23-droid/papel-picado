import { COLORS, DESIGNS, decode, encode, ownSheet, picture, toSVG } from '../src/index.js';
import { hasLetter } from '../src/letters.js';
import { SIZE, Table, surprise } from './table.js';
import { SITE } from './text.js';

const $ = (id) => document.getElementById(id);
const text = JSON.parse($('text').textContent);
const [banner, string, word] = [$('banner'), $('string'), $('word')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---- What the page is showing. It all fits after the # of the address, so a link carries it. ------------------

const state = { words: word.value, sheet: null, picture: null, wall: 'sky' };

/** Breaks what you write into strings: a word that does not fit next to the other goes on the next one. */
export function strings(words, most) {
  const lines = [];
  for (const piece of words.split('|')) {
    let line = '';
    for (const part of piece.trim().split(/\s+/).filter(Boolean)) {
      if (line && [...line].length + 1 + [...part].length > most) { lines.push(line); line = part; } else line = line ? `${line} ${part}` : part;
    }
    if (line) lines.push(line);
  }
  return lines.slice(0, 5).join('|');
}

const clean = (words) => [...words.normalize('NFC')].filter((c) => /[\s|]/.test(c) || hasLetter(c)).join('').slice(0, 60);
const escape = (value) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

function attributes() {
  const written = strings(clean(state.words), innerWidth < 700 ? 8 : 10);
  return { ...(written ? { text: written.toUpperCase() } : {}), ...(state.sheet ? { designs: `~${state.sheet}` } : state.picture ? { designs: state.picture } : {}) };
}

function show() {
  const now = attributes();
  for (const name of ['text', 'designs']) now[name] ? banner.setAttribute(name, now[name]) : banner.removeAttribute(name);
  banner.toggleAttribute('data-empty', !now.text);
  // On a low screen the sheets are smaller, so that the words of the page fit as well.
  banner.setAttribute('size', Math.round(Math.max(48, Math.min(132, innerWidth / 8.5, innerHeight * 0.115))));
  $('wall').dataset.paint = state.wall;
  const tag = `<papel-picado${Object.entries(now).map(([k, v]) => ` ${k}="${escape(v)}"`).join('')}></papel-picado>`;
  $('short').textContent = tag;
  $('full').textContent = `<script type="module" src="${SITE}papel-picado.js"></script>\n\n${tag}`;
}

function address() {
  const hash = new URLSearchParams();
  if (state.words.trim() !== word.defaultValue) hash.set('w', state.words.trim());
  if (state.wall !== 'sky') hash.set('p', state.wall);
  if (state.sheet) hash.set('s', state.sheet);
  else if (state.picture) hash.set('d', state.picture);
  return hash.size ? `#${hash}` : ' ';
}

const remember = () => { try { history.replaceState(null, '', address() === ' ' ? location.pathname + location.search : address()); } catch { /* A page saved on a disk has no address to change. */ } };

let wait;
word.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(() => { state.words = word.value; show(); remember(); }, 260); });
$('write').addEventListener('submit', (event) => { event.preventDefault(); word.blur(); });
$('write').addEventListener('change', (event) => { if (event.target.name === 'paint') { state.wall = event.target.value; show(); remember(); } });
let last = innerWidth;
addEventListener('resize', () => { if (last !== innerWidth) { last = innerWidth; show(); } });

let hide;
async function copy(value) {
  let message = text.copied;
  try { await navigator.clipboard.writeText(value); } catch { message = text.copyFailed; }
  $('toast').textContent = message;
  clearTimeout(hide);
  hide = setTimeout(() => { $('toast').textContent = ''; }, 2600);
}
$('copy-short').addEventListener('click', () => copy($('full').textContent));
$('copy-full').addEventListener('click', () => copy($('full').textContent));

document.querySelector('.pictures').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  Object.assign(state, { picture: button.value, sheet: null });
  show();
  remember();
  banner.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
});

// ---- The workshop ----------------------------------------------------------------------------------------------

const tools = $('tools');
const say = (what) => { if (what && text.say[what]) $('say').textContent = text.say[what]; };

let ear;
function knock() {
  if ($('sound').getAttribute('aria-pressed') !== 'true') return;
  ear ??= new AudioContext();
  const now = ear.currentTime;
  const [tone, volume] = [ear.createOscillator(), ear.createGain()];
  tone.type = 'triangle';
  tone.frequency.setValueAtTime(210, now);
  tone.frequency.exponentialRampToValueAtTime(70, now + 0.07);
  volume.gain.setValueAtTime(0.5, now);
  volume.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
  tone.connect(volume).connect(ear.destination);
  tone.start(now);
  tone.stop(now + 0.14);
}

const table = new Table($('table'), {
  colors: COLORS,
  onSay: (what) => { if (what !== 'full' && what !== 'knife') knock(); say(what); },
  onChange: (by) => {
    if (by?.size) $('size').value = Number($('size').value) + by.size;
    if (by?.turn) $('turn').value = (Number($('turn').value) + by.turn + 32) % 32;
    if (by) read();
  },
});

function read() {
  const chosen = new FormData(tools);
  Object.assign(table.tool, { kind: chosen.get('chisel'), size: Math.max(SIZE.min, Number($('size').value)), turn: Number($('turn').value), flower: chosen.get('blow') === 'flower' && chosen.get('chisel') !== 'knife' });
}

function match() {
  for (const name of ['fold', 'edge']) for (const input of tools.elements[name]) input.checked = input.value === table[name];
}

function cutting(on) {
  tools.classList.toggle('open', !on);
  $('hang').textContent = on ? text.hang : text.back;
  $('keep').hidden = on;
}

tools.addEventListener('input', read);
tools.addEventListener('change', (event) => {
  const { name, value } = event.target;
  if (name === 'chisel' && value === 'knife') say('knife');
  if (name === 'blow') say(value === 'flower' ? 'flower' : 'start');
  if (name !== 'fold' && name !== 'edge') return;
  if (table.opening) { table.refold(); cutting(true); }
  table[name] = value;
  table.recut();
});
$('undo').addEventListener('click', () => { if (table.opening) { table.refold(); cutting(true); } if (!table.undo()) say('nothing'); });
$('clear').addEventListener('click', () => { table.set({ fold: table.fold, edge: table.edge, cuts: [] }); cutting(true); say('start'); });
$('surprise').addEventListener('click', () => { table.set(surprise()); match(); cutting(true); knock(); say('fold'); });
$('sound').addEventListener('click', (event) => {
  const on = event.currentTarget.getAttribute('aria-pressed') !== 'true';
  event.currentTarget.setAttribute('aria-pressed', on);
  if (on) knock();
});

tools.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (table.opening) { table.refold(); cutting(true); return; }
  cutting(false);
  await table.unfold();
  state.sheet = table.code;
  string.setAttribute('designs', `~${state.sheet}`);
  show();
  remember();
  say('hung');
  const top = string.getBoundingClientRect().top;
  if (top < 0) string.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
  setTimeout(() => { const box = string.getBoundingClientRect(); string.blow(box.left + box.width / 2, box.top + 70, 700, -200); }, 350);
});

const save = (blob, name) => {
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
};
$('link').addEventListener('click', () => { remember(); copy(location.href); });
$('svg').addEventListener('click', () => save(new Blob([toSVG(ownSheet(table.sheet), { color: COLORS[0] })], { type: 'image/svg+xml' }), 'papel-picado.svg'));
$('png').addEventListener('click', () => picture(ownSheet(table.sheet), COLORS[0]).toBlob((blob) => save(blob, 'papel-picado.png')));

// ---- Start -----------------------------------------------------------------------------------------------------

function open() {
  const hash = new URLSearchParams(location.hash.slice(1));
  const sheet = decode(hash.get('s') ?? '');
  state.words = clean(hash.get('w') ?? word.defaultValue);
  word.value = state.words;
  const paint = [...$('write').elements.paint].find((input) => input.value === hash.get('p')) ?? $('write').elements.paint[0];
  paint.checked = true;
  state.wall = paint.value;
  state.sheet = sheet ? encode(sheet) : null;
  state.picture = hash.get('d') in DESIGNS ? hash.get('d') : null;
  if (sheet) { table.set(sheet); match(); string.setAttribute('designs', `~${state.sheet}`); }
  show();
}
addEventListener('hashchange', open);
read();
open();
