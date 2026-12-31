// Shapes are plain polygons: arrays of [x, y] in paper units. A sheet is 100 wide and 128 tall.
export const W = 100;
export const H = 128;

const TAU = Math.PI * 2;

/** Flattens an SVG path (M L H V C Q Z, absolute or relative) into polygons. */
export function path(d, steps = 14) {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const polygons = [];
  let points = null;
  let [x, y, i, command] = [0, 0, 0, ''];
  const next = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) command = tokens[i++];
    const relative = command === command.toLowerCase();
    const [ox, oy] = relative ? [x, y] : [0, 0];
    switch (command.toUpperCase()) {
      case 'M':
        [x, y] = [ox + next(), oy + next()];
        points = [[x, y]];
        polygons.push(points);
        command = relative ? 'l' : 'L';
        break;
      case 'L': [x, y] = [ox + next(), oy + next()]; points.push([x, y]); break;
      case 'H': x = ox + next(); points.push([x, y]); break;
      case 'V': y = oy + next(); points.push([x, y]); break;
      case 'C': case 'Q': {
        const cubic = command.toUpperCase() === 'C';
        const c = Array.from({ length: cubic ? 3 : 2 }, () => [ox + next(), oy + next()]);
        const [p0, p1] = [[x, y], c[0]];
        const p3 = c.at(-1);
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const u = 1 - t;
          points.push(cubic
            ? [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * c[1][k] + t * t * t * p3[k])
            : [0, 1].map((k) => u * u * p0[k] + 2 * u * t * p1[k] + t * t * p3[k]));
        }
        [x, y] = p3;
        break;
      }
      case 'Z': [x, y] = points[0]; break;
      default: throw new Error(`Unknown path command "${command}"`);
    }
  }
  return polygons;
}

/** Moves, scales and turns a polygon. The angle is in radians. */
export function place(polygon, x, y, scale = 1, angle = 0, stretch = 1) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return polygon.map(([px, py]) => {
    const [a, b] = [px * scale * stretch, py * scale];
    return [x + a * c - b * s, y + a * s + b * c];
  });
}

export const mirror = (polygon, axis = W / 2) => polygon.map(([x, y]) => [2 * axis - x, y]).reverse();
export const flip = (polygon, axis = H / 2) => polygon.map(([x, y]) => [x, 2 * axis - y]).reverse();

export function circle(x, y, r, n = 0) {
  const sides = n || Math.max(12, Math.min(48, Math.ceil(r * 5)));
  return Array.from({ length: sides }, (_, i) => [x + r * Math.cos((i / sides) * TAU), y + r * Math.sin((i / sides) * TAU)]);
}

export const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

/** The strip of paper along a line, as wide as `width`. Joints are round. */
export function stroke(points, width) {
  const r = width / 2;
  const parts = [];
  for (let i = 1; i < points.length; i++) {
    const [[ax, ay], [bx, by]] = [points[i - 1], points[i]];
    const length = Math.hypot(bx - ax, by - ay) || 1;
    const [nx, ny] = [(-(by - ay) / length) * r, ((bx - ax) / length) * r];
    parts.push([[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]]);
    if (i > 1) parts.push(circle(ax, ay, r, 20));
  }
  return parts;
}

// The chisels, one unit wide and centred on 0,0. Each is a single blow of the hammer.
export const CHISELS = {
  dot: circle(0, 0, 0.5, 32),
  petal: path('M0-.5C.34-.2.3.24 0 .5C-.3.24-.34-.2 0-.5Z')[0],
  drop: path('M0-.5C.12-.2.32-.02.32.18C.32.38.18.5 0 .5C-.18.5-.32.38-.32.18C-.32-.02-.12-.2 0-.5Z')[0],
  moon: path('M-.5-.1C-.3.34.3.34.5-.1C.26.1-.26.1-.5-.1Z')[0],
  diamond: [[0, -0.5], [0.3, 0], [0, 0.5], [-0.3, 0]],
  wedge: [[0, -0.46], [0.42, 0.34], [-0.42, 0.34]],
  bar: path('M-.09-.5L.09-.5L.09.5L-.09.5Z')[0],
  heart: path('M0 .46C-.62.04-.5-.42-.24-.42C-.1-.42 0-.32 0-.2C0-.32.1-.42.24-.42C.5-.42.62.04 0 .46Z')[0],
};
