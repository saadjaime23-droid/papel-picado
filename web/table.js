// The table where you cut: a stack of folded tissue paper on a slab of lead, seen from above.
import { CHISELS, H, W, place } from '../src/geometry.js';
import { FOLD_LINE, MOST_CUTS, SIZE, blank, encode, holes, settle } from '../src/code.js';
import { dye } from '../src/draw.js';

const VIEW = {
  open: { x0: 0, y0: 0, x1: W, y1: H },
  half: { x0: W / 2, y0: 0, x1: W, y1: H },
  quarter: { x0: W / 2, y0: 0, x1: W, y1: FOLD_LINE },
};
const TAU = Math.PI * 2;
const STEP = TAU / 32;
// How wide each chisel is for its size: it decides how many fit round a flower.
const WIDE = { dot: 1, petal: 0.48, drop: 0.66, moon: 1, diamond: 0.6, wedge: 0.86, bar: 0.2, heart: 1, knife: 1 };

export class Table {
  constructor(canvas, { colors, onChange, onSay }) {
    Object.assign(this, { canvas, colors, onChange, onSay });
    this.context = canvas.getContext('2d');
    this.fold = 'half';
    this.edge = 'scallops';
    this.cuts = [];
    this.tool = { kind: 'petal', size: 14, turn: 0, flower: false };
    this.pointer = null;
    this.knife = null;
    this.falling = [];
    this.pile = [];
    this.heap = new Float32Array(60);
    this.opening = 0;
    this.shake = 0;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.#listen();
    new ResizeObserver(() => this.#fit()).observe(canvas);
    this.recut();
  }

  get sheet() { return { fold: this.fold, edge: this.edge, cuts: this.cuts }; }
  get code() { return encode(this.sheet); }

  /** Starts again from the list of cuts. */
  recut() {
    this.paper = blank(this.edge);
    this.paper.drop();
    for (const cut of this.cuts) this.paper.cut(holes(cut, this.fold));
    this.paper.drop();
    this.#dress();
    this.#wake();
  }

  set(sheet) {
    Object.assign(this, { fold: sheet.fold, edge: sheet.edge, cuts: sheet.cuts });
    this.opening = 0;
    this.recut();
    this.onChange();
  }

  undo() {
    if (!this.cuts.length) return false;
    this.cuts.length -= Math.min(this.cuts.length, this.cuts.at(-1).last ?? 1);
    this.recut();
    this.onChange();
    return true;
  }

  // The holes a blow would make on the part of the sheet that you see. A flower opens as far as you pull from its centre.
  #aim(px, py, pull = 0) {
    const { kind, size, turn, flower } = this.tool;
    const angle = turn * STEP;
    const snap = this.fold !== 'open' && Math.abs(px - W / 2) < (flower ? 3 : 1.4);
    const [x, y] = [snap ? W / 2 : px, py];
    if (!flower) return [settle({ kind, x, y, size, angle })];
    const away = pull > 2.5 ? Math.max(pull, size * 0.62) : size * 0.86;
    const count = Math.max(6, Math.min(32, Math.round(((away - size * 0.2) * TAU) / (size * WIDE[kind] + 2.2) / 2) * 2));
    return Array.from({ length: count }, (_, i) => {
      const a = angle + (i / count) * TAU;
      return settle({ kind, x: x + Math.sin(a) * away, y: y - Math.cos(a) * away, size, angle: a });
    }).filter((cut) => cut.x > (this.fold === 'open' ? 1 : W / 2 - 1) && cut.x < W - 1 && cut.y > 1 && cut.y < H - 1);
  }

  strike(x, y, pull) { this.#cut(this.#aim(x, y, pull)); }

  #cut(blow) {
    if (this.opening) return;
    if (this.cuts.length + blow.length > MOST_CUTS) { this.onSay('full'); return; }
    // A knife line can go round in a figure of eight: it is one cut all the same.
    const view = VIEW[this.fold];
    const before = this.paper.clone();
    for (const cut of blow) this.paper.cut(holes(cut, this.fold));
    this.cuts.push(...blow);
    this.cuts.at(-1).last = blow.length;
    for (const cut of blow) {
      const shape = cut.kind === 'knife' ? cut.points : place(CHISELS[cut.kind], cut.x, cut.y, cut.size, cut.angle);
      const [mx, my] = shape.reduce(([a, b], [px, py]) => [a + px / shape.length, b + py / shape.length], [0, 0]);
      const spot = Math.floor(my * before.scale) * before.width + Math.floor(mx * before.scale);
      if (before.data[spot]) this.#throw(shape.map(([px, py]) => [px - mx, py - my]), mx, my);
    }
    const loose = this.paper.drop().filter((piece) => piece.area > 6 * this.paper.scale ** 2);
    for (const piece of loose) {
      const x = piece.x + piece.w / this.paper.scale / 2;
      const y = piece.y + piece.h / this.paper.scale / 2;
      if (x >= view.x0 && y <= view.y1) this.#throw(null, x, y, piece);
    }
    this.shake = 1;
    this.#dress();
    this.onSay(loose.length ? 'loose' : this.cuts.length < 3 ? 'fold' : null);
    this.onChange();
    this.#wake();
  }

  #throw(shape, x, y, piece) {
    if (this.calm.matches) return;
    const color = this.colors[Math.floor(Math.random() * this.colors.length)];
    const [sx, sy] = this.#toScreen(x, y);
    let image = null;
    if (piece) {
      image = Object.assign(document.createElement('canvas'), { width: piece.w, height: piece.h });
      const context = image.getContext('2d');
      const pixels = context.createImageData(piece.w, piece.h);
      const [r, g, b] = dye(this.colors[0]).map((v) => v * 255);
      piece.data.forEach((v, i) => { if (v) pixels.data.set([r, g, b, 255], i * 4); });
      context.putImageData(pixels, 0, 0);
    }
    this.falling.push({
      shape, image, color, x: sx, y: sy, size: this.zoom, angle: 0,
      vx: (Math.random() - 0.5) * 260, vy: -180 - Math.random() * 160, spin: (Math.random() - 0.5) * 9, tilt: Math.random() * TAU,
    });
  }

  /** Opens the sheet with its folds, one after the other. Resolves when it is flat. */
  unfold() {
    if (this.fold === 'open' || this.calm.matches) { this.opening = 1; this.#wake(); return Promise.resolve(); }
    return new Promise((done) => { this.opening = 0.0001; this.opened = done; this.#wake(); });
  }

  refold() { this.opening = 0; this.#wake(); }

  // ---- Drawing -----------------------------------------------------------------------------------------------

  #fit() {
    const ratio = Math.min(2, devicePixelRatio || 1);
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    Object.assign(this, { width: w, height: h, ratio });
    this.canvas.width = Math.round(w * ratio);
    this.canvas.height = Math.round(h * ratio);
    this.pile = [];
    this.heap.fill(0);
    this.#wake();
  }

  // The part of the sheet that is on the table, between the folded one and the open one.
  #view() {
    const from = VIEW[this.fold];
    const t = this.#eased();
    const mix = (a, b) => a + (b - a) * t;
    return { x0: mix(from.x0, 0), y0: 0, x1: W, y1: mix(from.y1, H) };
  }

  #eased() { const t = Math.min(1, this.opening); return t * t * (3 - 2 * t); }

  #place() {
    const view = this.#view();
    const room = Math.max(18, Math.min(this.width, this.height) * 0.07);
    this.zoom = Math.min((this.width - room * 2) / (view.x1 - view.x0), (this.height - room * 2) / (view.y1 - view.y0));
    this.left = (this.width - (view.x1 - view.x0) * this.zoom) / 2 - view.x0 * this.zoom;
    this.top = (this.height - (view.y1 - view.y0) * this.zoom) / 2 - view.y0 * this.zoom;
  }

  #toScreen(x, y) { return [this.left + x * this.zoom, this.top + y * this.zoom]; }
  #toPaper(x, y) { return [(x - this.left) / this.zoom, (y - this.top) / this.zoom]; }

  // One picture of the sheet per colour of the stack that shows.
  #dress() {
    const { width, height, data } = this.paper;
    this.layers = [0, 3, 1].map((i, k) => {
      const canvas = this.layers?.[k] ?? Object.assign(document.createElement('canvas'), { width, height });
      const context = canvas.getContext('2d');
      const pixels = context.createImageData(width, height);
      const shade = k ? 0.72 : 1;
      const [r, g, b] = dye(this.colors[i % this.colors.length]).map((v) => Math.round(v * 255 * shade));
      const view = new Uint32Array(pixels.data.buffer);
      const ink = (255 << 24) | (b << 16) | (g << 8) | r;
      for (let p = 0; p < data.length; p++) view[p] = data[p] ? ink : 0;
      context.putImageData(pixels, 0, 0);
      return canvas;
    });
  }

  #wake() { this.frame ??= requestAnimationFrame((now) => this.#tick(now)); }

  #tick(now) {
    this.frame = null;
    const dt = Math.min(0.04, this.last ? (now - this.last) / 1000 : 1 / 60);
    let busy = false;
    if (this.opening > 0 && this.opening < 1) {
      this.opening = Math.min(1, this.opening + dt / (this.fold === 'quarter' ? 1.5 : 1));
      if (this.opening === 1) { this.opened?.(); this.opened = null; }
      busy = true;
    }
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 9); busy = true; }
    for (const bit of this.falling) {
      bit.vy += 1500 * dt;
      bit.vx *= 0.985;
      bit.x += bit.vx * dt + Math.sin(now / 90 + bit.tilt) * 0.8;
      bit.y += bit.vy * dt;
      bit.angle += bit.spin * dt;
      const cell = Math.max(0, Math.min(59, Math.floor((bit.x / this.width) * 60)));
      const floor = this.height - 12 - this.heap[cell];
      if (bit.y > floor) {
        bit.done = true;
        if (bit.x > 0 && bit.x < this.width) {
          bit.y = floor;
          this.pile.push(bit);
          if (this.pile.length > 240) this.pile.shift();
          for (let c = cell - 2; c <= cell + 2; c++) if (c >= 0 && c < 60) this.heap[c] = Math.min(16, this.heap[c] + 0.5);
        }
      }
      busy = true;
    }
    this.falling = this.falling.filter((bit) => !bit.done);
    this.last = busy ? now : 0;
    this.#draw();
    if (busy) this.#wake();
  }

  #draw() {
    if (!this.width) return;
    const { context: c, paper, ratio } = this;
    this.#place();
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, this.width, this.height);
    if (this.shake) c.translate(0, Math.sin(this.shake * 20) * this.shake * 1.6);
    const t = this.#eased();
    const s = paper.scale;
    // Draws a part of the sheet, given in paper units.
    const part = (layer, x0, y0, x1, y1, dx = 0, dy = 0) => {
      const [ax, ay] = this.#toScreen(x0, y0);
      c.drawImage(layer, x0 * s, y0 * s, (x1 - x0) * s, (y1 - y0) * s, ax + dx, ay + dy, (x1 - x0) * this.zoom, (y1 - y0) * this.zoom);
    };
    const flat = this.opening >= 1;
    const v = flat ? VIEW.open : VIEW[this.fold];
    c.save();
    c.shadowColor = 'rgba(10,8,20,.5)';
    c.shadowBlur = 14 * ratio;
    c.shadowOffsetY = 5 * ratio;
    part(this.layers[1], v.x0, v.y0, v.x1, v.y1, 1, 4);
    c.restore();
    part(this.layers[2], v.x0, v.y0, v.x1, v.y1, 0.5, 2.4);
    part(this.layers[0], v.x0, v.y0, v.x1, v.y1);
    this.#creases(VIEW[this.fold], t);

    if (this.opening > 0 && !flat && this.fold !== 'open') {
      const quarter = this.fold === 'quarter';
      const down = quarter ? Math.min(1, t * 2) : 1;
      const across = quarter ? Math.max(0, t * 2 - 1) : t;
      if (quarter) this.#flap(down, 'down', [W / 2, FOLD_LINE, W, H]);
      if (across > 0) this.#flap(across, 'across', [0, 0, W / 2, quarter ? H : v.y1]);
    }

    for (const bit of this.pile) this.#bit(bit);
    for (const bit of this.falling) this.#bit(bit);
    if (!this.opening) this.#ghost();
  }

  // A flap starts lying on the sheet and turns over the fold until it is flat on the other side.
  #flap(t, way, [x0, y0, x1, y1]) {
    const { context: c, paper } = this;
    const turn = -Math.cos(t * Math.PI);
    const [ax, ay] = this.#toScreen(x0, y0);
    const [w, h] = [(x1 - x0) * this.zoom, (y1 - y0) * this.zoom];
    c.save();
    if (way === 'across') { c.translate(ax + w, 0); c.scale(turn, 1); c.translate(-ax - w, 0); } else { c.translate(0, ay); c.scale(1, turn); c.translate(0, -ay); }
    c.filter = `brightness(${0.72 + 0.28 * Math.abs(turn)})`;
    c.drawImage(this.layers[0], x0 * paper.scale, y0 * paper.scale, (x1 - x0) * paper.scale, (y1 - y0) * paper.scale, ax, ay, w, h);
    c.restore();
  }

  #creases(v, t) {
    const { context: c } = this;
    if (this.fold === 'open') return;
    const [x, y] = this.#toScreen(v.x0, v.y0);
    const h = (v.y1 - v.y0) * this.zoom;
    const w = (v.x1 - v.x0) * this.zoom;
    c.save();
    c.globalCompositeOperation = 'source-atop';
    c.globalAlpha = 1 - t * 0.75;
    let shade = c.createLinearGradient(x, 0, x + 11, 0);
    shade.addColorStop(0, 'rgba(0,0,0,.42)'); shade.addColorStop(0.35, 'rgba(255,255,255,.22)'); shade.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = shade;
    c.fillRect(x, y, 11, h);
    if (this.fold === 'quarter') {
      shade = c.createLinearGradient(0, y + h, 0, y + h - 11);
      shade.addColorStop(0, 'rgba(0,0,0,.42)'); shade.addColorStop(0.35, 'rgba(255,255,255,.22)'); shade.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = shade;
      c.fillRect(x, y + h - 11, w, 11);
    }
    c.restore();
  }

  #bit(bit) {
    const { context: c } = this;
    c.save();
    c.translate(bit.x, bit.y);
    c.rotate(bit.angle);
    c.scale(1, bit.done ? 0.55 : 0.45 + 0.55 * Math.abs(Math.cos(bit.angle * 1.7 + bit.tilt)));
    if (bit.image) c.drawImage(bit.image, (-bit.image.width / 2 / this.paper.scale) * bit.size, (-bit.image.height / 2 / this.paper.scale) * bit.size, (bit.image.width / this.paper.scale) * bit.size, (bit.image.height / this.paper.scale) * bit.size);
    else {
      c.beginPath();
      for (const [x, y] of bit.shape) c.lineTo(x * bit.size, y * bit.size);
      c.closePath();
      c.fillStyle = bit.color;
      c.fill();
    }
    c.restore();
  }

  #ghost() {
    const { context: c } = this;
    const lines = [];
    if (this.knife) lines.push(this.knife);
    else if (this.pointer && this.tool.kind !== 'knife') {
      for (const cut of this.#aim(...(this.centre ?? this.pointer), this.#pull())) lines.push(place(CHISELS[cut.kind], cut.x, cut.y, cut.size, cut.angle));
    }
    if (!lines.length) return;
    c.save();
    c.beginPath();
    for (const line of lines) { line.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](...this.#toScreen(x, y))); if (!this.knife) c.closePath(); }
    c.lineJoin = 'round';
    if (!this.knife) { c.fillStyle = 'rgba(255,255,255,.28)'; c.fill(); }
    c.strokeStyle = 'rgba(20,14,30,.75)'; c.lineWidth = 3.5; c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke();
    c.restore();
  }

  #pull() { return this.centre && this.pointer ? Math.hypot(this.pointer[0] - this.centre[0], this.pointer[1] - this.centre[1]) : 0; }

  // ---- Hands -------------------------------------------------------------------------------------------------

  #listen() {
    const { canvas } = this;
    const spot = (event) => {
      const box = canvas.getBoundingClientRect();
      return this.#toPaper(event.clientX - box.left, event.clientY - box.top);
    };
    const on = ([x, y]) => { const v = VIEW[this.fold]; return x > v.x0 - 5 && x < v.x1 + 5 && y > v.y0 - 5 && y < v.y1 + 5; };
    canvas.addEventListener('pointerdown', (event) => {
      if (event.button || this.opening) return;
      canvas.setPointerCapture(event.pointerId);
      this.held = true;
      this.pointer = spot(event);
      if (this.tool.kind === 'knife') this.knife = [this.pointer];
      else if (this.tool.flower) this.centre = this.pointer;
      this.#wake();
    });
    canvas.addEventListener('pointermove', (event) => {
      this.pointer = spot(event);
      if (this.knife) {
        const [x, y] = this.knife.at(-1);
        if (Math.hypot(this.pointer[0] - x, this.pointer[1] - y) > 0.8) this.knife.push(this.pointer);
      }
      this.#wake();
    });
    const release = (event) => {
      if (!this.held) return;
      this.held = false;
      const where = spot(event);
      if (this.knife) {
        const line = this.knife;
        this.knife = null;
        const points = few(line);
        if (points.length >= 3 && area(points) > 3) this.#cut([settle({ kind: 'knife', points: points.map(([x, y]) => [Math.min(W, Math.max(0, x)), Math.min(H, Math.max(0, y))]) })]);
        else this.onSay('knife');
      } else if (on(this.centre ?? where)) this.strike(...(this.centre ?? where), this.#pull());
      this.centre = null;
      if (event.pointerType !== 'mouse') this.pointer = null;
      this.#wake();
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', () => { this.held = false; this.knife = null; this.centre = null; this.pointer = null; this.#wake(); });
    canvas.addEventListener('pointerleave', () => { if (!this.held) { this.pointer = null; this.#wake(); } });
    canvas.addEventListener('blur', () => { this.pointer = null; this.#wake(); });
    canvas.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const v = VIEW[this.fold];
      const by = event.shiftKey ? 6 : 1.6;
      const move = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }[event.key];
      if (move) {
        const [x, y] = this.pointer ?? [(v.x0 + v.x1) / 2, (v.y0 + v.y1) / 2];
        this.pointer = [Math.min(v.x1, Math.max(v.x0, x + move[0])), Math.min(v.y1, Math.max(v.y0, y + move[1]))];
      } else if (event.key === 'Enter' || event.key === ' ') {
        if (!this.pointer) this.pointer = [(v.x0 + v.x1) / 2, (v.y0 + v.y1) / 2];
        else if (this.tool.kind !== 'knife') this.strike(...this.pointer);
        else this.onSay('knife');
      } else if ('+=-'.includes(event.key)) this.onChange({ size: event.key === '-' ? -1 : 1 });
      else if (',.'.includes(event.key)) this.onChange({ turn: event.key === ',' ? -1 : 1 });
      else return;
      event.preventDefault();
      this.#wake();
    });
  }
}

const area = (points) => Math.abs(points.reduce((sum, [x, y], i) => { const [px, py] = points.at(i - 1); return sum + (px * y - x * py) / 2; }, 0));

/** At most 60 points that keep the shape of a line drawn by hand. */
export function few(line, most = 60) {
  let tolerance = 0.25;
  let points = line;
  const thin = (part) => {
    if (part.length < 3) return part;
    const [[ax, ay], [bx, by]] = [part[0], part.at(-1)];
    const length = Math.hypot(bx - ax, by - ay);
    let [far, at] = [0, 0];
    part.forEach(([x, y], i) => {
      const d = length ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length : Math.hypot(x - ax, y - ay);
      if (d > far) [far, at] = [d, i];
    });
    return far > tolerance ? [...thin(part.slice(0, at + 1)).slice(0, -1), ...thin(part.slice(at))] : [part[0], part.at(-1)];
  };
  do { points = thin(line); tolerance *= 1.5; } while (points.length > most);
  return points;
}

/** A sheet that nobody has thought of yet: rings round a centre, corners and a row along the bottom. */
export function surprise(random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const between = (a, b) => a + random() * (b - a);
  const cuts = [];
  const put = (kind, x, y, size, angle = 0) => { if (x > W / 2 - 1.5 && x < W - 3 && y > 11 && y < 104) cuts.push(settle({ kind, x: Math.max(W / 2, x), y, size, angle })); };
  const [cx, cy] = [W / 2, between(52, 58)];
  put('dot', cx, cy, between(4, 8));
  let radius = between(8, 11);
  const kinds = ['petal', 'drop', 'moon', 'diamond', 'heart', 'petal', 'drop', 'dot', 'wedge'];
  let before = '';
  while (radius < 43) {
    const kind = pick(kinds.filter((k) => k !== before));
    before = kind;
    const count = Math.max(6, Math.round(((radius * TAU) / between(7, 11)) / 2) * 2);
    const room = (radius * TAU) / count;
    const long = { petal: 1.62, drop: 1.4, moon: 0.92, diamond: 1.5, heart: 0.92, dot: 0.62, wedge: 1 }[kind];
    const size = Math.min(between(12, 17), room * long * 0.92);
    const shift = random() < 0.5 ? 0.5 : 0;
    const out = kind === 'moon' || kind === 'heart' || random() < 0.4 ? Math.PI : 0;
    const deep = kind === 'moon' ? size * 0.4 : size;
    const at = radius + deep / 2;
    if (at + deep / 2 > 45) break;
    for (let i = 0; i < count; i++) {
      const a = ((i + shift) / count) * TAU;
      if (Math.sin(a) > -0.05) put(kind, cx + Math.sin(a) * at, cy - Math.cos(a) * at, size, a + out);
    }
    radius += deep + between(2.4, 3.8);
  }
  const corner = pick(['heart', 'petal', 'drop', 'moon']);
  for (const [x, y, a] of [[90, 20, 0.78], [90, 95, 2.36]]) {
    put(corner, x, y, 10, a + (corner === 'heart' ? Math.PI : 0));
    put('dot', x - 9, y, 3); put('dot', x, y + (y < 50 ? 9 : -9), 3);
  }
  return { fold: 'half', edge: pick(['scallops', 'points', 'fringe', 'waves']), cuts };
}
export { SIZE };
