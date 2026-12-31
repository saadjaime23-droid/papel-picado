// Tissue paper hanging from a string. Points joined by threads (Verlet integration), pushed by a wind that travels along the street.
// Everything is in CSS pixels: x to the right, y down, z towards you.

export const COLUMNS = 8;
export const ROWS = 10;
const POINTS = (COLUMNS + 1) * (ROWS + 1);

const noise = (() => {
  const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  return (x) => { const i = Math.floor(x); const f = x - i; const u = f * f * (3 - 2 * f); return (hash(i) * (1 - u) + hash(i + 1) * u) * 2 - 1; };
})();

export class Banner {
  /** `lines`: strings from `a` to `b` that hang `sag` pixels. `flags`: `{ line, u, width, height }` with u from 0 to 1. */
  constructor(lines, flags) {
    this.lines = lines.map((line) => ({ ...line, swing: 0, speed: 0 }));
    this.flags = flags;
    this.time = Math.random() * 1000;
    this.position = new Float32Array(flags.length * POINTS * 3);
    this.previous = new Float32Array(this.position.length);
    this.normal = new Float32Array(this.position.length);
    this.gusts = [];
    flags.forEach((flag, f) => this.#hang(flag, f));
    this.previous.set(this.position);
    this.normals();
  }

  /** A point of a string: `u` along it, with its swing. */
  at(line, u) {
    const drop = 4 * line.sag * u * (1 - u);
    const tremble = Math.sin(u * 9 - this.time * 2.1) * 0.35 * Math.min(1, drop / 8);
    return [
      line.a[0] + (line.b[0] - line.a[0]) * u,
      line.a[1] + (line.b[1] - line.a[1]) * u + drop * Math.cos(line.swing) + tremble,
      drop * Math.sin(line.swing),
    ];
  }

  #corners(flag) {
    const line = this.lines[flag.line];
    const length = Math.hypot(line.b[0] - line.a[0], line.b[1] - line.a[1]) || 1;
    const half = flag.width / length / 2;
    return [this.at(line, flag.u - half), this.at(line, flag.u + half)];
  }

  #hang(flag, f) {
    const [a, b] = this.#corners(flag);
    for (let r = 0; r <= ROWS; r++) {
      for (let c = 0; c <= COLUMNS; c++) {
        const p = (f * POINTS + r * (COLUMNS + 1) + c) * 3;
        const t = c / COLUMNS;
        this.position[p] = a[0] + (b[0] - a[0]) * t;
        this.position[p + 1] = a[1] + (b[1] - a[1]) * t + (r / ROWS) * flag.height;
        this.position[p + 2] = a[2] + (b[2] - a[2]) * t + Math.sin(c * 1.3 + r * 0.7 + f * 2.4) * 0.6;
      }
    }
  }

  /** A puff of air at a place, such as the one a pointer leaves behind. */
  puff(x, y, vx, vy, reach = 130) {
    this.gusts.push({ x, y, vx, vy, reach, life: 1 });
    if (this.gusts.length > 6) this.gusts.shift();
  }

  /** Moves everything on by `dt` seconds with a wind of strength 0 to 1. */
  step(dt, wind) {
    this.time += dt;
    const t = this.time;
    const { position: now, previous: before, normal } = this;
    // The street breathes: long lulls and gusts that arrive one after another.
    const breath = 0.55 + 0.45 * noise(t * 0.23) + 0.28 * noise(t * 0.71 + 40);
    const strength = Math.max(0.05, breath) * wind;

    for (const line of this.lines) {
      const push = strength * 5.2 * (0.6 + 0.4 * noise(t * 0.5 + line.a[1])) + line.speed * -1.6 - Math.sin(line.swing) * 9;
      line.speed += push * dt;
      line.swing += line.speed * dt;
    }
    for (const gust of this.gusts) gust.life -= dt * 2.6;
    this.gusts = this.gusts.filter((gust) => gust.life > 0);

    const GRAVITY = 620;
    const drag = Math.exp(-dt * 1.5);
    for (let f = 0; f < this.flags.length; f++) {
      const flag = this.flags[f];
      // A small sheet moves as a big one seen from further away.
      const size = Math.min(1.6, flag.width / 100);
      for (let r = 1; r <= ROWS; r++) {
        for (let c = 0; c <= COLUMNS; c++) {
          const p = (f * POINTS + r * (COLUMNS + 1) + c) * 3;
          const [x, y, z] = [now[p], now[p + 1], now[p + 2]];
          let [vx, vy, vz] = [(x - before[p]) / dt, (y - before[p + 1]) / dt, (z - before[p + 2]) / dt];
          // Wind: mostly from behind the string towards you, in waves that run to the right.
          const phase = (x * 0.9) / flag.width - t * 1.9;
          const wave = noise(phase + 7) + 0.6 * noise(phase * 2.3 + (y * 1.3) / flag.width + 31) + 0.55 * noise(phase * 5.1 - (y * 2.2) / flag.width + 77);
          let wx = strength * size * (190 + 170 * wave);
          let wy = strength * size * 60 * noise(phase * 1.7 + 101);
          let wz = strength * size * (140 + 540 * wave);
          for (const g of this.gusts) {
            const d = ((x - g.x) ** 2 + (y - g.y) ** 2) / (g.reach * g.reach);
            if (d > 4) continue;
            const force = Math.exp(-d * 1.6) * g.life * size;
            wx += g.vx * force; wy += g.vy * force; wz -= (Math.abs(g.vx) + Math.abs(g.vy)) * 0.75 * force;
          }
          const [nx, ny, nz] = [normal[p], normal[p + 1], normal[p + 2]];
          const against = (wx - vx) * nx + (wy - vy) * ny + (wz - vz) * nz;
          const grip = 4.4;
          const ax = nx * against * grip + (wx - vx) * 0.5;
          const ay = GRAVITY * size + ny * against * grip + (wy - vy) * 0.5;
          const az = nz * against * grip + (wz - vz) * 0.35;
          vx *= drag; vy *= drag; vz *= drag;
          before[p] = x; before[p + 1] = y; before[p + 2] = z;
          now[p] = x + vx * dt + ax * dt * dt;
          now[p + 1] = y + vy * dt + ay * dt * dt;
          now[p + 2] = z + vz * dt + az * dt * dt;
        }
      }
      this.#hem(flag, f);
      for (let i = 0; i < 5; i++) this.#threads(flag, f);
    }
    this.normals();
  }

  // The top row is folded over the string and goes wherever it goes.
  #hem(flag, f) {
    const [a, b] = this.#corners(flag);
    for (let c = 0; c <= COLUMNS; c++) {
      const p = (f * POINTS + c) * 3;
      const t = c / COLUMNS;
      for (let k = 0; k < 3; k++) this.previous[p + k] = this.position[p + k] = a[k] + (b[k] - a[k]) * t;
    }
  }

  #threads(flag, f) {
    const now = this.position;
    const across = flag.width / COLUMNS;
    const down = flag.height / ROWS;
    const slant = Math.hypot(across, down);
    const base = f * POINTS;
    const pull = (i, j, length, firm, fixed) => {
      const [p, q] = [i * 3, j * 3];
      const [dx, dy, dz] = [now[q] - now[p], now[q + 1] - now[p + 1], now[q + 2] - now[p + 2]];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const k = ((d - length) / d) * firm;
      const [ka, kb] = fixed ? [0, k] : [k / 2, k / 2];
      now[p] += dx * ka; now[p + 1] += dy * ka; now[p + 2] += dz * ka;
      now[q] -= dx * kb; now[q + 1] -= dy * kb; now[q + 2] -= dz * kb;
    };
    for (let r = 0; r <= ROWS; r++) {
      for (let c = 0; c <= COLUMNS; c++) {
        const i = base + r * (COLUMNS + 1) + c;
        if (c < COLUMNS && r > 0) pull(i, i + 1, across, 1, false);
        if (r < ROWS) {
          pull(i, i + COLUMNS + 1, down, 1, r === 0);
          if (c < COLUMNS) pull(i, i + COLUMNS + 2, slant, 0.6, r === 0);
          if (c > 0) pull(i, i + COLUMNS, slant, 0.6, r === 0);
        }
        // Paper is stiffer than cloth: it does not like to bend sideways.
        if (c < COLUMNS - 1 && r > 0) pull(i, i + 2, across * 2, 0.05, false);
        if (r < ROWS - 1) pull(i, i + (COLUMNS + 1) * 2, down * 2, 0.03, r === 0);
      }
    }
  }

  normals() {
    const { position: now, normal } = this;
    const wide = COLUMNS + 1;
    for (let f = 0; f < this.flags.length; f++) {
      for (let r = 0; r <= ROWS; r++) {
        for (let c = 0; c <= COLUMNS; c++) {
          const at = (row, column) => (f * POINTS + row * wide + column) * 3;
          const [l, m] = [at(r, Math.max(0, c - 1)), at(r, Math.min(COLUMNS, c + 1))];
          const [u, d] = [at(Math.max(0, r - 1), c), at(Math.min(ROWS, r + 1), c)];
          const [ax, ay, az] = [now[m] - now[l], now[m + 1] - now[l + 1], now[m + 2] - now[l + 2]];
          const [bx, by, bz] = [now[d] - now[u], now[d + 1] - now[u + 1], now[d + 2] - now[u + 2]];
          const [x, y, z] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
          const length = Math.sqrt(x * x + y * y + z * z) || 1;
          const p = at(r, c);
          normal[p] = x / length; normal[p + 1] = y / length; normal[p + 2] = z / length;
        }
      }
    }
  }
}
