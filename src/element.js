import { Banner } from './cloth.js';
import { decode, ownSheet } from './code.js';
import { DESIGNS, letterSheet, namedSheet } from './designs.js';
import { Painter, dye } from './draw.js';
import { hasLetter } from './letters.js';
import { H, W } from './geometry.js';

export const COLORS = ['#e4007c', '#00a19b', '#ff8a00', '#6b2fa0', '#ffc400', '#2f9e44', '#e8262d', '#1c6fd1'];

const Base = globalThis.HTMLElement ?? class {};
const number = (value, otherwise, low, high) => {
  const n = value === null || value === '' ? NaN : Number(value);
  return Number.isFinite(n) ? Math.min(high, Math.max(low, n)) : otherwise;
};

// Cutting a sheet takes a few milliseconds, and the same one is often used many times.
const cut = new Map();
export function sheetFor(key) {
  if (!cut.has(key)) {
    if (cut.size > 80) cut.delete(cut.keys().next().value);
    const own = key.startsWith('~') ? decode(key.slice(1)) : null;
    cut.set(key, own ? ownSheet(own) : key.startsWith('=') ? letterSheet(key.slice(1)) : namedSheet(key in DESIGNS ? key : 'flor'));
  }
  return cut.get(key);
}

const MOST_STRINGS = 6;
const MOST_LETTERS = 60;

/** `text` and `designs` as a list of sheets. A `|` starts another string. A space, or a character without a letter, becomes a picture. */
export function plan({ text = '', designs = '', colors = '' }) {
  const pictures = designs.split(/[\s,]+/).filter((name) => name in DESIGNS || (name[0] === '~' && decode(name.slice(1))));
  const names = pictures.length ? pictures : Object.keys(DESIGNS);
  const dyes = colors.split(/\s*,\s*(?![^(]*\))/).filter(Boolean);
  const lines = text.normalize('NFC').split(/[|\n]/).map((line) => line.trim()).filter(Boolean).slice(0, MOST_STRINGS)
    .map((line) => [...line].slice(0, MOST_LETTERS).map((c) => (hasLetter(c) ? `=${c.toUpperCase()}` : null)));
  return { names, dyes: dyes.length ? dyes : COLORS, lines };
}

/**
 * <papel-picado text="VIVA"></papel-picado>
 * Attributes: text, designs, colors, strings, size, sag, wind, shadow, thread.
 */
export class PapelPicado extends Base {
  static observedAttributes = ['text', 'designs', 'colors', 'strings', 'size', 'sag', 'wind', 'shadow', 'thread'];

  #canvas; #painter; #banner; #frame = 0; #last = 0; #seen = false; #width = 0; #queued = false; #off; #pointer;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>:host{display:block;position:relative;pointer-events:none;height:var(--papel-picado)}:host([hidden]){display:none}canvas{position:absolute;left:0;top:0;max-width:none}</style>';
    this.#canvas = document.createElement('canvas');
    this.#canvas.setAttribute('aria-hidden', 'true');
    root.append(this.#canvas);
  }

  connectedCallback() {
    this.#off = new AbortController();
    const { signal } = this.#off;
    this.#calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.#calm.addEventListener('change', () => this.#wake(), { signal });
    this.#describe();
    const size = new ResizeObserver(() => { if (this.clientWidth !== this.#width) this.#queue(); });
    size.observe(this);
    const sight = new IntersectionObserver(([entry]) => { this.#seen = entry.isIntersecting; this.#wake(); }, { rootMargin: '120px' });
    sight.observe(this);
    signal.addEventListener('abort', () => { size.disconnect(); sight.disconnect(); });
    document.addEventListener('visibilitychange', () => this.#wake(), { signal });
    // The pointer moves the air as it passes. It is only listened to: clicks go to whatever is underneath.
    addEventListener('pointermove', (event) => this.#blow(event), { signal, passive: true });
    let scrolled = scrollY;
    addEventListener('scroll', () => {
      const by = scrollY - scrolled;
      scrolled = scrollY;
      if (this.#seen && this.#banner && Math.abs(by) > 2) this.#banner.puff(this.#width / 2, 60, 0, Math.max(-380, Math.min(380, by * 9)), this.#width);
    }, { signal, passive: true });
    this.#canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); cancelAnimationFrame(this.#frame); this.#frame = 0; }, { signal });
    this.#canvas.addEventListener('webglcontextrestored', () => { this.#painter = null; this.#queue(); }, { signal });
    this.#queue();
  }

  #calm;

  disconnectedCallback() {
    this.#off?.abort();
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.#seen = false;
    this.#painter?.free();
    this.#painter = null;
    this.#banner = null;
    this.#width = 0;
    const fresh = this.#canvas.cloneNode();
    this.#canvas.replaceWith(fresh);
    this.#canvas = fresh;
  }

  attributeChangedCallback(name, before, after) {
    if (before === after || !this.isConnected) return;
    if (name === 'text') this.#describe();
    if (name !== 'wind' && name !== 'shadow') this.#queue();
    else this.#wake();
  }

  /** Sends a puff of air from a point of the page. */
  blow(clientX, clientY, vx = 600, vy = 0) {
    const box = this.getBoundingClientRect();
    this.#banner?.puff(clientX - box.left, clientY - box.top, vx, vy);
  }

  #blow(event) {
    const last = this.#pointer;
    this.#pointer = { x: event.clientX, y: event.clientY, t: event.timeStamp };
    if (!last || !this.#seen || !this.#banner) return;
    const dt = (event.timeStamp - last.t) / 1000;
    if (dt <= 0 || dt > 0.12) return;
    const [vx, vy] = [(event.clientX - last.x) / dt, (event.clientY - last.y) / dt];
    const speed = Math.hypot(vx, vy);
    if (speed < 120) return;
    const box = this.getBoundingClientRect();
    if (event.clientY < box.top - 80 || event.clientY > box.top + this.#canvas.clientHeight + 40) return;
    const limit = Math.min(1, 900 / speed);
    this.blow(event.clientX, event.clientY, vx * limit * 0.8, vy * limit * 0.8);
  }

  // It is a picture: it says what it is once, and only if the page has not said it already.
  #describe() {
    const text = this.getAttribute('text');
    if (!this.hasAttribute('role')) this.setAttribute('role', 'img');
    if (!this.hasAttribute('aria-label') || this.#ownLabel) { this.#ownLabel = true; this.setAttribute('aria-label', text ? `Papel picado: ${text.replace(/[|\n]+/g, ' ')}` : 'Papel picado'); }
  }

  #ownLabel = false;

  #queue() {
    if (this.#queued) return;
    this.#queued = true;
    requestAnimationFrame(() => { this.#queued = false; if (this.isConnected) this.#build(); });
  }

  #build() {
    const width = this.clientWidth;
    this.#width = width;
    if (!width) return;
    const { names, dyes, lines: words } = plan({ text: this.getAttribute('text') ?? '', designs: this.getAttribute('designs') ?? '', colors: this.getAttribute('colors') ?? '' });
    const strings = Math.max(words.length, Math.round(number(this.getAttribute('strings'), 1, 1, MOST_STRINGS)));
    const longest = Math.max(0, ...words.map((line) => line.length));
    const wish = number(this.getAttribute('size'), Math.min(132, Math.max(62, width / 8.5)), 24, 400);
    const GAP = 0.09;
    // A word must fit on its string, so the sheets shrink if they have to.
    const size = longest ? Math.min(wish, (width * 0.93) / (longest * (1 + GAP))) : wish;
    const height = (size * H) / W;
    const sag = number(this.getAttribute('sag'), Math.min(width * 0.055, 74), 0, 600);

    const lines = [];
    const flags = [];
    const sheets = [];
    const layer = (key) => { if (!sheets.includes(key)) sheets.push(key); return sheets.indexOf(key); };
    let used = 0;
    for (let s = 0; s < strings; s++) {
      // Strings cross the street at different heights, one leaning each way.
      const lean = strings === 1 ? 0 : (s % 2 ? 1 : -1) * size * 0.22;
      const top = 5 + (strings === 1 ? 0 : size * 0.22) + s * height * 1.12;
      const line = { a: [-6, top + lean], b: [width + 6, top - lean], sag: sag * (1 + 0.14 * (s % 3)) };
      lines.push(line);
      const step = size * (1 + GAP);
      let count = Math.max(1, Math.floor((width * 0.97) / step));
      const word = words[s] ?? [];
      if (word.length && (count - word.length) % 2) count = Math.max(word.length, count - 1);
      const before = word.length ? (count - word.length) / 2 : 0;
      for (let i = 0; i < count; i++) {
        const key = word[i - before] ?? names[used % names.length];
        if (!word[i - before]) used++;
        flags.push({ line: s, u: (width / 2 + (i - (count - 1) / 2) * step + 6) / (width + 12), width: size, height, sheet: layer(key), color: dyes[(i + s * 3) % dyes.length] });
      }
    }
    this.#banner = new Banner(lines, flags);
    this.#hung = { flags, sheets };
    const deepest = Math.max(...lines.map((line) => Math.max(line.a[1], line.b[1]) + line.sag));
    const tall = Math.round(deepest + height);
    // The height goes through the element's own style sheet, so any rule of the page can change it.
    this.style.setProperty('--papel-picado', `${tall}px`);
    // The paper and its shadow may go a little further than the element.
    const reach = tall + size * 1.7;
    Object.assign(this.#canvas.style, { width: `${width}px`, height: `${reach}px` });
    try {
      this.#painter ??= new Painter(this.#canvas);
      this.#painter.load(sheets.map(sheetFor), flags, lines, this.getAttribute('thread') || '#f4efe6');
      this.#painter.resize(width, reach, Math.min(2, devicePixelRatio || 1));
    } catch (error) {
      this.#painter = null;
      if (!/not available/.test(error.message)) console.error(error);
      this.#plain(width, reach, flags, sheets, lines);
      return;
    }
    this.#wind = number(this.getAttribute('wind'), 0.5, 0, 1);
    // Let it settle before anybody looks.
    for (let i = 0; i < 90; i++) this.#banner.step(1 / 60, this.#wind);
    this.#paint();
    this.#wake();
  }

  #wind = 0.5;
  #hung;

  /** What is hanging: `{ flags, sheets }`. Useful to save it as an image. */
  get hung() { return this.#hung; }

  #paint() {
    const size = this.#banner.flags[0]?.width ?? 100;
    this.#painter?.draw(this.#banner, { sun: [-0.46, -0.56, 0.69], wall: size * 0.42, shadow: number(this.getAttribute('shadow'), 0.34, 0, 1), softness: Math.max(0.7, size / 105) });
  }

  #wake() {
    this.#wind = number(this.getAttribute('wind'), 0.5, 0, 1);
    const run = this.#seen && !document.hidden && this.#painter && this.#banner;
    if (!run) { cancelAnimationFrame(this.#frame); this.#frame = 0; return; }
    if (this.#calm.matches) { cancelAnimationFrame(this.#frame); this.#frame = 0; this.#paint(); return; }
    if (!this.#frame) { this.#last = 0; this.#frame = requestAnimationFrame((now) => this.#tick(now)); }
  }

  #owed = 0;

  #tick(now) {
    this.#frame = requestAnimationFrame((next) => this.#tick(next));
    this.#owed = Math.min(0.05, this.#owed + (this.#last ? (now - this.#last) / 1000 : 1 / 60));
    this.#last = now;
    let moved = false;
    while (this.#owed >= 1 / 60 - 1e-4) { this.#banner.step(1 / 60, this.#wind); this.#owed -= 1 / 60; moved = true; }
    if (moved) this.#paint();
  }

  // Without WebGL the sheets hang still, but they hang.
  #plain(width, height, flags, sheets, lines) {
    const canvas = this.#canvas.cloneNode();
    this.#canvas.replaceWith(canvas);
    this.#canvas = canvas;
    const ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    const context = canvas.getContext('2d');
    context.scale(ratio, ratio);
    const banner = new Banner(lines, flags);
    for (const line of banner.lines) {
      context.beginPath();
      for (let s = 0; s <= 40; s++) context.lineTo(...banner.at(line, s / 40).slice(0, 2));
      context.strokeStyle = this.getAttribute('thread') || '#f4efe6'; context.lineWidth = 2; context.stroke();
    }
    const papers = sheets.map(sheetFor);
    const dark = number(this.getAttribute('shadow'), 0.34, 0, 1);
    for (const flag of flags) {
      const [x, y] = banner.at(banner.lines[flag.line], flag.u);
      Object.assign(context, { shadowColor: `rgb(0 0 0 / ${dark})`, shadowBlur: flag.width * 0.05 * ratio, shadowOffsetX: flag.width * 0.14 * ratio, shadowOffsetY: flag.width * 0.17 * ratio });
      context.drawImage(picture(papers[flag.sheet], flag.color), x - flag.width / 2, y, flag.width, flag.height);
    }
  }
}

/** A cut sheet as a flat picture on a canvas. */
export function picture(paper, color) {
  const canvas = Object.assign(document.createElement('canvas'), { width: paper.width, height: paper.height });
  const context = canvas.getContext('2d');
  const image = context.createImageData(paper.width, paper.height);
  const [r, g, b] = dye(color).map((v) => Math.round(v * 255));
  paper.data.forEach((v, i) => { if (v) image.data.set([r, g, b, 255], i * 4); });
  context.putImageData(image, 0, 0);
  return canvas;
}

export function define(name = 'papel-picado') {
  if (globalThis.customElements && !customElements.get(name)) customElements.define(name, PapelPicado);
}
