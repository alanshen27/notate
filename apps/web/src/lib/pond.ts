import { makeProgram } from "@/lib/gl";

/**
 * A pond painted in brushstrokes, after Monet. Every stroke is one instanced
 * quad that looks up its own colour, so the picture can be zoomed until a
 * single stroke fills the screen.
 *
 * World units: the canvas is 1 tall and centred on 0,0.
 */

/** Centre of the one rose stroke that the hero zooms into. */
export const HERO_STROKE = { x: 0.3, y: -0.045 };

const NOISE = `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}`;

const STROKE_VERTEX = `#version 300 es
precision highp float;
uniform ivec2 uGrid;
uniform float uCell, uLayer, uZoom, uAspect, uTime, uTop, uHero;
uniform vec2 uCam, uHeroAt, uShade;
out vec2 vUv;
out vec3 vColor;
out float vSeed;
${NOISE}
const vec3 DEEP = vec3(0.055, 0.17, 0.245);
const vec3 TEAL = vec3(0.10, 0.34, 0.38);
const vec3 BLUE = vec3(0.27, 0.42, 0.70);
const vec3 LILAC = vec3(0.60, 0.58, 0.85);
const vec3 SKY = vec3(0.80, 0.80, 0.94);
const vec3 BLUSH = vec3(0.95, 0.74, 0.78);
const vec3 SAGE = vec3(0.45, 0.62, 0.47);
const vec3 MOSS = vec3(0.17, 0.41, 0.33);
const vec3 ROSE = vec3(0.90, 0.40, 0.53);

float pads(vec2 p) {
  float depth = mix(1.7, 0.8, smoothstep(0.45, -0.5, p.y));
  float n = noise(vec2(p.x * 3.1 * depth + 4.0, p.y * 13.0 * depth + 9.0));
  n = n * 0.72 + noise(vec2(p.x * 7.0 + 1.0, p.y * 30.0)) * 0.28;
  return smoothstep(0.55, 0.66, n);
}

vec3 pond(vec2 p, vec2 seed, out float turn) {
  float t = uTime * 0.05;
  vec2 q = p + 0.05 * vec2(noise(p * 4.0 + t * 3.0), noise(p * 4.0 - t * 3.0 + 8.0));
  // Sky and trees reflected in the water, pulled downwards.
  float light = noise(vec2(q.x * 2.3 + 1.7 + t, q.y * 1.1 + 2.0)) * 0.65
              + noise(vec2(q.x * 6.5 - t, q.y * 2.4 + 5.0)) * 0.35;
  light += (p.x + 0.12) * 0.34 + p.y * 0.22;
  vec3 c = mix(DEEP, TEAL, smoothstep(0.12, 0.36, light));
  c = mix(c, BLUE, smoothstep(0.32, 0.52, light));
  c = mix(c, LILAC, smoothstep(0.48, 0.68, light));
  c = mix(c, SKY, smoothstep(0.66, 0.86, light));
  c = mix(c, BLUSH, 0.75 * smoothstep(0.55, 0.8, noise(q * vec2(3.2, 5.0) + 21.0))
                         * smoothstep(0.45, 0.75, light));
  turn = 1.5708 * smoothstep(0.5, 0.75, noise(p * 2.4 + 40.0)) * 0.55;

  float pad = pads(p);
  vec3 leaf = mix(MOSS, SAGE, smoothstep(0.25, 0.75, noise(p * vec2(9.0, 26.0) + 3.0) + (light - 0.5) * 0.5));
  leaf = mix(leaf, LILAC, 0.35 * step(0.8, hash(seed + 5.0)));
  c = mix(c, leaf, pad * 0.92);
  turn *= 1.0 - pad;
  turn += (noise(p * 5.0 + 11.0) - 0.5) * 0.9;
  return c;
}

void main() {
  int total = uGrid.x * uGrid.y;
  int at = (gl_InstanceID * 7919) % total;
  vec2 id = vec2(at % uGrid.x, at / uGrid.x);
  vec2 seed = id + uLayer * 71.0;
  float a = hash(seed), b = hash(seed + 17.0), c = hash(seed + 31.0);
  vec2 pos = (id + 0.5 - vec2(uGrid) * 0.5 + (vec2(a, b) - 0.5) * 0.9) * uCell;
  vec2 size = uCell * vec2(0.88 + 0.55 * c, 0.42 + 0.24 * a);

  float turn;
  vec3 color = pond(pos, seed, turn);
  color += (b - 0.5) * 0.13;
  color = mix(color, color.brg, 0.16 * step(0.86, c));
  // Evening falls on the side that carries the text.
  float dusk = smoothstep(0.22, -0.4, dot(pos, uShade)) * step(0.01, length(uShade));
  color = mix(color, color * vec3(0.2, 0.33, 0.47) + vec3(0.0, 0.015, 0.05), dusk * 0.92);

  // Blossom sits at the edge of the leaves, in small clusters.
  if (uLayer > 2.5) {
    vec2 plot = floor(pos * vec2(9.0, 15.0));
    vec2 heart = (plot + 0.5 + (vec2(hash(plot + 3.0), hash(plot + 9.0)) - 0.5) * 0.5) / vec2(9.0, 15.0);
    float bloom = step(0.8, hash(plot)) * step(0.3, pads(heart));
    vec2 away = (pos - heart) * vec2(1.0, 1.7);
    if (bloom > 0.5 && dusk < 0.45 && length(away) < 0.026) {
      color = mix(mix(ROSE, BLUSH, a), vec3(1.0, 0.95, 0.94), step(0.55, b) * 0.85);
      turn = atan(away.y, away.x) * 0.6;
      size *= vec2(0.75, 1.15);
    }
  }
  turn += sin(uTime * 0.35 + a * 6.28) * 0.07;

  if (uHero > 0.5) {
    pos = uHeroAt;
    size = vec2(0.034, 0.0125);
    color = vec3(0.90, 0.47, 0.58);
    turn = 0.3;
    seed = vec2(3.0, 8.0);
  }

  // A painted edge: strokes thin out above uTop instead of stopping at a line.
  size *= 1.0 - smoothstep(uTop - 0.09, uTop + 0.03, pos.y + (c - 0.5) * 0.1);

  vec2 v = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2.0 - 1.0;
  vec2 w = v * size;
  float cs = cos(turn), sn = sin(turn);
  w = vec2(cs * w.x - sn * w.y, sn * w.x + cs * w.y) + pos;
  gl_Position = vec4((w - uCam) * 2.0 * uZoom / vec2(uAspect, 1.0), 0.0, 1.0);
  vUv = v;
  vColor = color;
  vSeed = hash(seed + 53.0) * 90.0;
}`;

const STROKE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
in vec3 vColor;
in float vSeed;
uniform float uFade;
out vec4 o;
${NOISE}
float bristle(vec2 p) {
  float fine = clamp(1.5 - fwidth(vUv.y) * 26.0, 0.0, 1.0);
  return noise(vec2(p.x * 1.3 + vSeed, p.y * 7.0 + vSeed)) * 0.6
       + noise(vec2(p.x * 2.1 - vSeed, p.y * 24.0)) * 0.4 * fine
       + noise(vec2(p.x * 3.0, p.y * 80.0 + vSeed)) * 0.16 * fine * fine;
}
void main() {
  float ends = 1.0 - abs(vUv.x) - 0.34 * noise(vec2(vSeed + sign(vUv.x) * 9.0, vUv.y * 3.2 + vSeed));
  float sides = 1.0 - abs(vUv.y) - 0.3 * noise(vec2(vUv.x * 2.5 + vSeed, sign(vUv.y) * 4.0));
  float a = smoothstep(0.0, 0.07 + fwidth(vUv.x), ends) * smoothstep(0.0, 0.12 + fwidth(vUv.y), sides);
  float h = bristle(vUv);
  // Paint runs out towards the end of the stroke.
  a *= mix(1.0, smoothstep(0.2, 0.42, h), smoothstep(0.25, 0.95, vUv.x) * 0.8);
  float ridge = h - bristle(vUv + vec2(0.0, 0.05));
  vec3 c = vColor * (0.93 + 0.16 * h) + ridge * 0.26;
  a *= 0.95 * uFade;
  o = vec4(clamp(c, 0.0, 1.0) * a, a);
}`;

const LAYERS = [0.15, 0.078, 0.042, 0.024];

export type PondView = {
  /** Painted width. */
  aspect: number;
  /** Width over height of the viewport, when it differs. */
  screen?: number;
  zoom?: number;
  cam?: [number, number];
  time: number;
  fade?: number;
  /** Height where the paint ends. Above 0.6 the canvas is covered. */
  top?: number;
  hero?: boolean;
  /** Direction pointing away from the shaded side. */
  shade?: [number, number];
};

export function makePond(gl: WebGL2RenderingContext) {
  const strokes = makeProgram(gl, STROKE_VERTEX, STROKE_FRAGMENT);
  return (view: PondView) => {
    const { aspect, screen = aspect, zoom = 1, cam = [0, 0], time, fade = 1, top = 2, hero = false, shade = [0, 0] } = view;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    strokes.use();
    gl.uniform1f(strokes.u("uZoom"), zoom);
    gl.uniform1f(strokes.u("uAspect"), screen);
    gl.uniform1f(strokes.u("uTime"), time);
    gl.uniform1f(strokes.u("uTop"), top);
    gl.uniform1f(strokes.u("uFade"), fade);
    gl.uniform2f(strokes.u("uCam"), cam[0], cam[1]);
    gl.uniform2f(strokes.u("uHeroAt"), HERO_STROKE.x, HERO_STROKE.y);
    gl.uniform2f(strokes.u("uShade"), shade[0], shade[1]);
    gl.uniform1f(strokes.u("uHero"), 0);
    LAYERS.forEach((cell, layer) => {
      const cols = Math.ceil(aspect / cell) + 3;
      const rows = Math.ceil(1 / cell) + 3;
      gl.uniform2i(strokes.u("uGrid"), cols, rows);
      gl.uniform1f(strokes.u("uCell"), cell);
      gl.uniform1f(strokes.u("uLayer"), layer);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cols * rows);
    });
    if (hero) {
      gl.uniform1f(strokes.u("uHero"), 1);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
    }
  };
}
