import { getGL, makeProgram, type Program } from "./gl";

/**
 * The pond, and what it is made of.
 *
 * Three photographs of one painting sit inside each other, so a long zoom stays
 * sharp. The painting can then be cut into 4,109 flecks, each carrying its own
 * piece of the picture: blown apart, gathered into Prelude's 8 layers of 512,
 * or put back where they came from.
 */
const CHANNELS = 8 * 512;
const PROMPT_NOTES = 12;
const FLECKS = CHANNELS + PROMPT_NOTES + 1;

/** The front petal, the stroke the zoom ends on. Fractions from the top left. */
export const PETAL = { x: 0.7496, y: 0.561 };
export const PICTURE_ASPECT = 16 / 9;

/** Where each photograph sits in the full painting: left, top, width, height. */
const PLATES = [
  { src: "/art/pond.webp", small: "/art/pond-small.webp", at: [0, 0, 1, 1] },
  { src: "/art/pond-near.webp", at: [3278 / 5440, 1267 / 3060, 1600 / 5440, 900 / 3060] },
  { src: "/art/pond-macro.webp", at: [3840 / 5440, 1560 / 3060, 480 / 5440, 320 / 3060] },
];

const LOOK = `
uniform sampler2D uPond, uNear, uMacro;
uniform vec4 uNearAt, uMacroAt;
uniform vec2 uHave, uFocus, uSpan;
uniform float uSwell;

/** Screen position (0 to 1, y down) to a place in the painting. */
vec2 look(vec2 s) {
  vec2 d = s - 0.5;
  float bulge = exp(-dot(d, d) * 7.0) * uSwell;
  return uFocus + d * uSpan * (1.0 - 0.42 * bulge);
}`;

const SAMPLE = `
float inside(vec2 q) {
  vec2 e = smoothstep(0.0, 0.12, q) * smoothstep(0.0, 0.12, 1.0 - q);
  return e.x * e.y;
}
vec3 painting(vec2 uv, float bias) {
  vec3 c = texture(uPond, uv, bias).rgb;
  vec2 n = (uv - uNearAt.xy) / uNearAt.zw;
  vec2 m = (uv - uMacroAt.xy) / uMacroAt.zw;
  c = mix(c, texture(uNear, n, bias).rgb, inside(n) * uHave.x);
  return mix(c, texture(uMacro, m, bias).rgb, inside(m) * uHave.y);
}`;

const FLAT_VERTEX = `#version 300 es
out vec2 vAt;
void main() {
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
  vAt = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FLAT_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vAt;
out vec4 o;
${LOOK}
${SAMPLE}
uniform vec2 uLight;
const vec3 GREY = vec3(0.3, 0.59, 0.11);
void main() {
  vec2 uv = look(vAt);
  vec3 c = painting(uv, 0.0);
  // The light rakes across the ridges as the pointer moves.
  vec2 e = vec2(dFdx(uv.x), dFdy(uv.y)) * 1.5;
  float x = dot(painting(uv + vec2(e.x, 0.0), 0.0) - c, GREY);
  float y = dot(painting(uv + vec2(0.0, -e.y), 0.0) - c, GREY);
  c += dot(vec2(x, y), uLight) * 0.9;
  vec2 d = vAt - 0.5;
  c *= 1.0 + 0.16 * uSwell * exp(-dot(d, d) * 9.0);
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

const FLECK_VERTEX = `#version 300 es
precision highp float;
${LOOK}
uniform vec2 uRes, uAt, uGrid;
uniform float uClear, uBurst, uBuild, uTime, uUnit, uYaw, uNearPass;
out vec2 vShape, vUv;
out vec4 vTint;
out float vLoose, vSeed, vGlow;

float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
vec3 ramp(float t) {
  vec3 c = mix(vec3(0.20, 0.45, 0.50), vec3(0.38, 0.52, 0.80), smoothstep(0.0, 0.35, t));
  c = mix(c, vec3(0.68, 0.60, 0.86), smoothstep(0.3, 0.65, t));
  return mix(c, vec3(0.96, 0.58, 0.68), smoothstep(0.62, 1.0, t));
}
mat2 spin(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

void main() {
  int id = gl_InstanceID;
  float n = float(id);
  bool extra = id >= ${CHANNELS};
  float r1 = hash(n + 1.0), r2 = hash(n + 5000.0), r3 = hash(n + 9000.0), r4 = hash(n + 3000.0);
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;

  // Where it sits in the painting.
  vec2 cell = uRes / uGrid;
  float slot = float((id * 1777) % ${FLECKS});
  vec2 g = vec2(mod(slot, uGrid.x), floor(slot / uGrid.x));
  bool spare = g.y >= uGrid.y;
  vec2 start = (g + 0.5 + (vec2(r1, r2) - 0.5) * 0.7) * cell;

  // The blast: a shock runs out from the middle, near flecks pass the viewer.
  vec2 rel = start - uRes * 0.5;
  float far = length(rel) / length(uRes * 0.5);
  float t = clamp(uBurst * 1.6 - far * 0.42 - r4 * 0.18, 0.0, 1.0);
  float e = 1.0 - pow(1.0 - t, 3.0);
  float z = e * mix(-1.5, 0.93, pow(r3, 0.62));
  float persp = 1.0 / (1.0 - z);
  float angle = r1 * 6.2831;
  vec2 kick = (normalize(rel + 1e-3) * 0.32 * r2 + vec2(cos(angle), sin(angle)) * 0.2 * r4) * uRes.y;
  vec2 hover = vec2(sin(uTime * 0.5 + n), cos(uTime * 0.43 + n * 1.7)) * uRes.y * 0.012;
  vec2 px = uRes * 0.5 + (rel * (1.0 + 0.7 * e) + (kick + hover) * e) * persp;

  // Leave room for words in the middle.
  vec2 gap = (px - uRes * 0.5) / (uRes * 0.5);
  float away = length(gap) + 1e-4;
  px = uRes * 0.5 + gap / away * (away + uClear * exp(-away * away * 1.3)) * uRes * 0.5;

  // Its place in Prelude: a ribbon per layer, a block per attention head.
  float beat = fract(uTime / 3.8) * 11.5 - 1.5;
  float turnNo = floor(uTime / 3.8);
  vec3 home, color;
  float size, late, lit;
  if (!extra) {
    int layer = id / 512, k = id % 512, head = k / 64, c = k % 64;
    float x = float(head) * 9.0 + float(c % 8) - 35.0;
    home = vec3(x, (float(layer) - 3.5) * 5.5 + sin(x * 0.09 + uTime * 0.35 + float(layer) * 0.5) * 0.9,
                float(c / 8) - 3.5);
    float pulse = exp(-pow((float(layer) - beat) * 1.1, 2.0));
    lit = pulse * step(0.55, hash(n + turnNo * 37.0));
    color = ramp(float(layer) / 7.0);
    size = 0.92 + 0.5 * lit;
    late = float(layer) / 7.0;
  } else if (id < ${FLECKS - 1}) {
    float i = float(id - ${CHANNELS});
    home = vec3((i - 5.5) * 5.6, -26.0 + 1.2 * sin(i * 1.9), 0.0);
    lit = exp(-pow(beat + 1.2, 2.0));
    color = vec3(0.90, 0.92, 1.0);
    size = 1.7 + 0.5 * lit;
    late = 0.0;
  } else {
    lit = smoothstep(7.2, 8.4, beat);
    home = vec3(0.0, 25.5, 0.0);
    color = vec3(1.0, 0.62, 0.70);
    size = 1.8 + 1.4 * lit;
    late = 1.0;
  }
  float cy = cos(uYaw), sy = sin(uYaw);
  vec3 v = vec3(cy * home.x - sy * home.z, home.y, sy * home.x + cy * home.z);
  const float tip = 0.36;
  v = vec3(v.x, cos(tip) * v.y - sin(tip) * v.z, sin(tip) * v.y + cos(tip) * v.z);
  float stackPersp = 1.0 / (1.0 + v.z * 0.007);
  vec2 stack = uAt * uRes + vec2(v.x, -v.y) * uUnit * stackPersp;

  float wait = late * 0.42 + r2 * 0.16;
  float settle = smoothstep(wait, wait + 0.42, uBuild);
  vec2 way = stack - px;
  px = mix(px, stack, settle) + vec2(-way.y, way.x) * settle * (1.0 - settle) * (r1 - 0.2) * 0.6;

  // Tumbling in the air, a flat dab when it lands.
  float roll = (r2 - 0.5) * 9.0 * e + uTime * (r1 - 0.5) * 0.7 * smoothstep(0.0, 0.5, e);
  float flip = cos(e * (1.0 + 5.0 * r4) + uTime * (r4 - 0.5) * 0.8 * smoothstep(0.0, 0.5, e));
  float flat_ = max(settle, 1.0 - smoothstep(0.0, 0.1, e));
  roll = mix(roll, (r1 - 0.5) * 0.9, settle);
  flip = mix(mix(0.3, 1.0, abs(flip)), 1.0, flat_);
  vec2 half0 = cell * vec2(1.0 + 0.5 * e * r1, 1.0 - 0.3 * e * r1) * mix(1.55, mix(0.7, 1.25, r4), smoothstep(0.0, 0.75, e));
  half0 *= min(persp, uRes.y * 0.13 / max(cell.x, cell.y));
  vec2 half1 = vec2(0.80, 0.58) * size * uUnit * stackPersp;
  vec2 size2 = mix(half0, half1, settle);
  vec2 shaped = spin(roll) * (corner * size2 * vec2(1.0, flip));

  // The piece of painting it carries.
  vUv = look((start + corner * cell * 1.55) / uRes);
  vShape = corner;
  vSeed = r1 * 60.0;
  vLoose = smoothstep(0.0, 0.18, e);
  vGlow = mix((1.0 - flip) * -0.25 + 0.12 * e * (r2 - 0.3), 0.30 * lit, settle);
  float shown = 1.0;
  if (spare) shown = settle;
  if (extra) shown = max(shown * (1.0 - smoothstep(0.0, 0.2, uBuild)), smoothstep(0.5, 1.0, settle));
  vTint = vec4(color, settle * 0.86);

  bool near = z * (1.0 - settle) > 0.3;
  if (near != (uNearPass > 0.5) || shown <= 0.0) { gl_Position = vec4(3.0, 3.0, 0.0, 1.0); return; }
  vec2 clip = (px + shaped) / uRes * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`;

const FLECK_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vShape, vUv;
in vec4 vTint;
in float vLoose, vSeed, vGlow;
out vec4 o;
${LOOK}
${SAMPLE}
void main() {
  float a = atan(vShape.y, vShape.x);
  float ragged = 0.74 + 0.13 * sin(a * 2.0 + vSeed) + 0.10 * sin(a * 3.0 - vSeed * 2.3) + 0.035 * sin(vShape.y * 14.0 + vSeed * 5.1);
  float edge = mix(2.0, ragged, vLoose);
  float d = length(vShape);
  float w = fwidth(d) * 1.2;
  float alpha = 1.0 - smoothstep(edge - w, edge + w, d);
  if (alpha < 0.01) discard;
  vec3 c = painting(vUv, -0.4);
  float light = dot(c, vec3(0.3, 0.59, 0.11));
  // A thick lip of paint along one side.
  float ridge = smoothstep(edge - 0.45, edge, d) * dot(normalize(vShape + 1e-4), vec2(-0.5, -0.85));
  float hairs = sin(vShape.y * 17.0 + vSeed + sin(vShape.x * 2.0) * 0.8) * 0.045;
  c = mix(c, vTint.rgb * (0.86 + (light - 0.5) * 0.28 + hairs), vTint.a);
  c += (ridge * 0.16 + vGlow) * vLoose;
  o = vec4(clamp(c, 0.0, 1.0) * alpha, alpha);
}`;

export type Scene = {
  /** 1 shows the whole painting, cropped to cover the canvas. */
  zoom: number;
  focus: [number, number];
  swell?: number;
  /** 0 is the intact painting, 1 is fully blown apart. */
  burst?: number;
  /** 0 is in the air, 1 is Prelude. */
  build?: number;
  /** Pushes loose flecks out of the middle, to keep words readable. */
  clear?: number;
  time: number;
  light?: [number, number];
  background: [number, number, number, number];
  /** Centre of the stack, and the size of one channel in CSS pixels. */
  at?: [number, number];
  unit?: number;
  yaw?: number;
};

/** The part of the painting a canvas of this shape can see, as fractions. */
export function spanFor(aspect: number, zoom: number): [number, number] {
  return aspect > PICTURE_ASPECT
    ? [1 / zoom, PICTURE_ASPECT / aspect / zoom]
    : [aspect / PICTURE_ASPECT / zoom, 1 / zoom];
}

export function makePainting(canvas: HTMLCanvasElement, options: { closeUps: boolean; onLoad: () => void }) {
  const gl = getGL(canvas, true);
  if (!gl) return null;
  gl.bindVertexArray(gl.createVertexArray());
  let flat: Program, flecks: Program;
  try {
    flat = makeProgram(gl, FLAT_VERTEX, FLAT_FRAGMENT);
    flecks = makeProgram(gl, FLECK_VERTEX, FLECK_FRAGMENT);
  } catch (error) {
    // The still picture underneath stands in.
    console.error(error);
    return null;
  }
  const have = [false, false, false];
  let disposed = false;

  const load = (i: number) => {
    const plate = PLATES[i];
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      if (disposed) return;
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      have[i] = true;
      options.onLoad();
      if (i === 0 && options.closeUps) {
        load(1);
        load(2);
      }
    };
    const small = plate.small && canvas.clientWidth < 700;
    image.src = small ? plate.small! : plate.src;
  };
  for (let i = 0; i < 3; i++) {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  load(0);

  return {
    /** Returns false until the painting has loaded. */
    draw(scene: Scene) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = Math.round(canvas.clientWidth * dpr);
      const H = Math.round(canvas.clientHeight * dpr);
      if (!have[0] || !W || !H) return false;
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
      const aspect = W / H;
      const span = spanFor(aspect, scene.zoom);
      const focus = scene.focus.map((f, i) =>
        Math.min(1 - span[i] / 2, Math.max(span[i] / 2, f))
      );
      const burst = scene.burst ?? 0;
      const share = (p: Program) => {
        p.use();
        gl.uniform1i(p.u("uPond"), 0);
        gl.uniform1i(p.u("uNear"), 1);
        gl.uniform1i(p.u("uMacro"), 2);
        gl.uniform4fv(p.u("uNearAt"), PLATES[1].at);
        gl.uniform4fv(p.u("uMacroAt"), PLATES[2].at);
        gl.uniform2f(p.u("uHave"), Number(have[1]), Number(have[2]));
        gl.uniform2f(p.u("uFocus"), focus[0], focus[1]);
        gl.uniform2f(p.u("uSpan"), span[0], span[1]);
        gl.uniform1f(p.u("uSwell"), scene.swell ?? 0);
      };
      gl.viewport(0, 0, W, H);
      const [r, g, b, a] = scene.background;
      gl.clearColor(r * a, g * a, b * a, a);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (burst <= 0) {
        gl.disable(gl.BLEND);
        share(flat);
        gl.uniform2f(flat.u("uLight"), ...(scene.light ?? [0, 0]));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return true;
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      share(flecks);
      const cols = Math.max(1, Math.round(Math.sqrt(FLECKS * aspect)));
      gl.uniform2f(flecks.u("uRes"), W, H);
      gl.uniform2f(flecks.u("uGrid"), cols, Math.floor(FLECKS / cols));
      gl.uniform2f(flecks.u("uAt"), ...(scene.at ?? [0.5, 0.5]));
      gl.uniform1f(flecks.u("uBurst"), burst);
      gl.uniform1f(flecks.u("uBuild"), scene.build ?? 0);
      gl.uniform1f(flecks.u("uClear"), scene.clear ?? 0);
      gl.uniform1f(flecks.u("uTime"), scene.time);
      gl.uniform1f(flecks.u("uUnit"), (scene.unit ?? 1) * dpr);
      gl.uniform1f(flecks.u("uYaw"), scene.yaw ?? 0);
      for (const pass of [0, 1]) {
        gl.uniform1f(flecks.u("uNearPass"), pass);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, FLECKS);
      }
      return true;
    },
    dispose() {
      disposed = true;
    },
  };
}
