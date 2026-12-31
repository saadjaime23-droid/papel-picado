// Draws the banners with WebGL 2: one call for the shadows, one for the strings and one for all the sheets.
import { COLUMNS, ROWS } from './cloth.js';

const POINTS = (COLUMNS + 1) * (ROWS + 1);
const STRING_STEPS = 40;

const VERTEX = `#version 300 es
in vec3 place; in vec3 normal; in vec2 spot; in float sheet; in vec3 color;
uniform vec2 view; uniform vec3 sun; uniform float wall;
out vec3 n; out vec2 uv; flat out float layer; out vec3 dye;
void main() {
  vec3 p = place;
  // The shadow lands on a wall that is behind the string.
  if (wall > 0.) p.xy -= sun.xy / sun.z * (p.z + wall);
  else { float near = 900. / (900. - p.z); p.xy = (p.xy - view * vec2(.5, .3)) * near + view * vec2(.5, .3); }
  gl_Position = vec4(p.x / view.x * 2. - 1., 1. - p.y / view.y * 2., 0., 1.);
  n = normal; uv = spot; layer = sheet; dye = color;
}`;

const PAPER = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec3 n; in vec2 uv; flat in float layer; in vec3 dye;
uniform sampler2DArray sheets; uniform vec3 sun; uniform float wall; uniform float depth;
out vec4 result;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
void main() {
  float there = layer < 0. ? 1. : texture(sheets, vec3(uv, layer)).r;
  if (wall > 0.) { float a = there * depth; result = vec4(dye * dye * .22 * a, a); return; }
  if (layer < 0.) { float edge = 1. - abs(uv.y * 2. - 1.); result = vec4(dye * (.55 + .5 * edge), 1.) * smoothstep(0., .5, edge); return; }
  // Tissue paper keeps every crease: the ones from folding it and the ones from handling it.
  vec2 q = uv * vec2(6., 7.7) + layer * 17.;
  float e = .05;
  float c0 = noise(q) + .5 * noise(q * 2.7);
  vec3 m = normalize(n) + vec3(c0 - noise(q + vec2(e, 0)) - .5 * noise((q + vec2(e, 0)) * 2.7), c0 - noise(q + vec2(0, e)) - .5 * noise((q + vec2(0, e)) * 2.7), 0.) * 2.4;
  vec2 fold = vec2(uv.x - .5, uv.y - .47);
  m.x += .3 * exp(-abs(fold.x) * 60.) * sign(fold.x);
  m.y += .26 * exp(-abs(fold.y) * 70.) * sign(fold.y);
  m = normalize(m);
  float light = dot(m, normalize(sun));
  // Lit from the front it reflects; lit from behind it glows, because the light goes through it.
  float shine = light < 0. ? -light : light * .92;
  vec3 through = pow(dye, vec3(.82)) * 1.04;
  vec3 tone = mix(dye * (.5 + .62 * shine), through * (.56 + .56 * shine), light < 0. ? 0. : .55);
  float hem = smoothstep(.055, .052, uv.y);
  tone *= 1. - .16 * hem - .12 * smoothstep(.012, 0., abs(uv.y - .058));
  tone += pow(max(shine, 0.), 24.) * .07;
  float a = there * .965;
  result = vec4(clamp(tone, 0., 1.) * a, a);
}`;

const FLAT = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const BLUR = `#version 300 es
precision highp float; uniform sampler2D picture; uniform vec2 step; uniform float strength; out vec4 result;
void main() {
  vec2 uv = gl_FragCoord.xy / vec2(textureSize(picture, 0)) * (strength > 0. ? strength : 1.);
  if (strength < 0.) { result = texture(picture, gl_FragCoord.xy * step); return; }
  vec4 sum = texture(picture, uv) * .227;
  float w[4] = float[](.1946, .1216, .0541, .0162);
  for (int i = 0; i < 4; i++) { vec2 o = step * float(i + 1); sum += (texture(picture, uv + o) + texture(picture, uv - o)) * w[i]; }
  result = sum;
}`;

function program(gl, vertex, fragment, places = []) {
  const made = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  places.forEach((name, i) => gl.bindAttribLocation(made, i, name));
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) {
    const log = [...gl.getAttachedShaders(made)].map((s) => gl.getShaderInfoLog(s)).join('\n') || gl.getProgramInfoLog(made);
    if (!gl.isContextLost()) throw new Error(`papel-picado could not prepare the drawing: ${log}`);
  }
  const uniform = {};
  const count = gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS) ?? 0;
  for (let i = 0; i < count; i++) { const { name } = gl.getActiveUniform(made, i); uniform[name] = gl.getUniformLocation(made, name); }
  return { made, uniform };
}

/** `[r, g, b]` from 0 to 1 for any CSS colour. */
export const dye = (() => {
  let context;
  const known = new Map();
  return (color) => {
    if (!known.has(color)) {
      context ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
      context.fillStyle = '#e4007c';
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      known.set(color, [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255));
    }
    return known.get(color);
  };
})();

export class Painter {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, depth: false, stencil: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('WebGL 2 is not available');
    this.canvas = canvas;
    this.gl = gl;
    this.sheet = program(gl, VERTEX, PAPER, ['place', 'normal', 'spot', 'sheet', 'color']);
    this.blur = program(gl, FLAT, BLUR);
    this.empty = gl.createVertexArray();
    this.targets = [];
  }

  /** Loads the cut sheets, one per layer, and the parts of the mesh that do not move. */
  load(papers, flags, lines, thread) {
    const { gl } = this;
    this.count = flags.length;
    this.lines = lines.length;
    gl.deleteTexture(this.sheets);
    this.sheets = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.sheets);
    if (papers.length) {
      const { width, height } = papers[0];
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(Math.max(width, height))) + 1, gl.R8, width, height, papers.length);
      papers.forEach((paper, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, width, height, 1, gl.RED, gl.UNSIGNED_BYTE, paper.data.map((v) => v * 255)));
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
      if (sharp) gl.texParameterf(gl.TEXTURE_2D_ARRAY, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }

    const stringPoints = lines.length * (STRING_STEPS + 1) * 2;
    const still = new Float32Array((flags.length * POINTS + stringPoints) * 6);
    const index = [];
    let v = 0;
    const put = (...values) => { still.set(values, v * 6); v++; };
    flags.forEach((flag, f) => {
      for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLUMNS; c++) put(c / COLUMNS, r / ROWS, flag.sheet, ...dye(flag.color));
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLUMNS; c++) {
          const a = f * POINTS + r * (COLUMNS + 1) + c;
          const b = a + COLUMNS + 1;
          index.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    });
    this.sheetIndices = index.length;
    lines.forEach(() => {
      const base = v;
      for (let s = 0; s <= STRING_STEPS; s++) { put(s / STRING_STEPS, 0, -1, ...dye(thread)); put(s / STRING_STEPS, 1, -1, ...dye(thread)); }
      for (let s = 0; s < STRING_STEPS; s++) { const a = base + s * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    });
    this.stringIndices = index.length - this.sheetIndices;
    this.moving = new Float32Array(v * 6);

    if (this.mesh) { gl.deleteVertexArray(this.mesh); this.buffers.forEach((b) => gl.deleteBuffer(b)); }
    this.mesh = gl.createVertexArray();
    gl.bindVertexArray(this.mesh);
    this.buffers = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[0]);
    gl.bufferData(gl.ARRAY_BUFFER, this.moving.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[1]);
    gl.bufferData(gl.ARRAY_BUFFER, still, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 24, 8);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers[2]);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(index), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }

  resize(width, height, ratio) {
    Object.assign(this, { width, height, ratio });
    this.canvas.width = Math.max(1, Math.round(width * ratio));
    this.canvas.height = Math.max(1, Math.round(height * ratio));
    const { gl } = this;
    for (const { picture, frame } of this.targets) { gl.deleteTexture(picture); gl.deleteFramebuffer(frame); }
    // The shadow is soft, so half the pixels are enough.
    const [w, h] = [Math.max(1, Math.round(width)), Math.max(1, Math.round(height))];
    this.targets = [0, 1].map(() => {
      const picture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, picture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
      const frame = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0);
      return { picture, frame, w, h };
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** `sun` points from the paper to the light. `wall` is how far behind the string the shadow falls, in pixels. */
  draw(banner, { sun, wall, shadow, softness = 1 }) {
    const { gl, moving } = this;
    if (gl.isContextLost()) return;
    const sheetValues = banner.position.length / 3;
    for (let i = 0; i < sheetValues; i++) {
      for (let k = 0; k < 3; k++) { moving[i * 6 + k] = banner.position[i * 3 + k]; moving[i * 6 + 3 + k] = banner.normal[i * 3 + k]; }
    }
    let v = sheetValues;
    for (const line of banner.lines) {
      for (let s = 0; s <= STRING_STEPS; s++) {
        const [x, y, z] = banner.at(line, s / STRING_STEPS);
        moving.set([x, y - 1.2, z, 0, 0, 1], v++ * 6);
        moving.set([x, y + 1.2, z, 0, 0, 1], v++ * 6);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[0]);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, moving);

    const paint = (behind) => {
      gl.useProgram(this.sheet.made);
      gl.bindVertexArray(this.mesh);
      const { uniform } = this.sheet;
      gl.uniform2f(uniform.view, this.width, this.height);
      gl.uniform3fv(uniform.sun, sun);
      gl.uniform1f(uniform.wall, behind ? wall : 0);
      gl.uniform1f(uniform.depth, shadow);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.sheets);
      gl.uniform1i(uniform.sheets, 0);
      gl.drawElements(gl.TRIANGLES, this.stringIndices, gl.UNSIGNED_INT, this.sheetIndices * 4);
      gl.drawElements(gl.TRIANGLES, this.sheetIndices, gl.UNSIGNED_INT, 0);
    };

    gl.enable(gl.BLEND);
    if (shadow > 0) {
      const [one, two] = this.targets;
      gl.viewport(0, 0, one.w, one.h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, one.frame);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      // Two shadows on top of each other are not darker than one.
      gl.blendEquation(gl.MAX);
      paint(true);
      gl.blendEquation(gl.FUNC_ADD);
      gl.disable(gl.BLEND);
      gl.useProgram(this.blur.made);
      gl.bindVertexArray(this.empty);
      gl.uniform1i(this.blur.uniform.picture, 0);
      gl.uniform1f(this.blur.uniform.strength, 0);
      for (const [from, to, dx, dy] of [[one, two, 1, 0], [two, one, 0, 1]]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
        gl.bindTexture(gl.TEXTURE_2D, from.picture);
        gl.uniform2f(this.blur.uniform.step, (dx * softness) / from.w, (dy * softness) / from.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.enable(gl.BLEND);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (shadow > 0) {
      gl.useProgram(this.blur.made);
      gl.bindVertexArray(this.empty);
      gl.bindTexture(gl.TEXTURE_2D, this.targets[0].picture);
      gl.uniform2f(this.blur.uniform.step, 1 / this.canvas.width, 1 / this.canvas.height);
      gl.uniform1f(this.blur.uniform.strength, -1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    paint(false);
    gl.bindVertexArray(null);
  }

  free() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
