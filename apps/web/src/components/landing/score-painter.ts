import { getGL, makeProgram, type Program } from "@/lib/gl";
import { clamp } from "@/lib/use-scroll-scene";
import type { Stroke } from "./score-strokes";

const SEGMENTS = 64;

const VERTEX = `#version 300 es
precision highp float;
uniform vec2 uPoints[16];
uniform int uCount;
uniform float uWidth, uShown, uHit, uTime, uSeed;
uniform vec2 uRes;
out vec2 vAt;
vec2 pt(int i) { return uPoints[clamp(i, 0, uCount - 1)]; }
vec2 path(float s) {
  float f = s * float(uCount - 1);
  int i = min(int(f), uCount - 2);
  float t = f - float(i);
  vec2 a = pt(i - 1), b = pt(i), c = pt(i + 1), d = pt(i + 2);
  return 0.5 * (2.0 * b + (c - a) * t + (2.0 * a - 5.0 * b + 4.0 * c - d) * t * t + (3.0 * b - a - 3.0 * c + d) * t * t * t);
}
void main() {
  float u = float(gl_VertexID >> 1) / ${SEGMENTS}.0;
  float v = float(gl_VertexID & 1);
  float s = u * uShown;
  vec2 p = path(s);
  vec2 along = path(min(1.0, s + 0.01)) - path(max(0.0, s - 0.01));
  vec2 n = normalize(vec2(-along.y, along.x) + 1e-5);
  float swell = 1.0 + 0.32 * uHit * (0.6 + 0.4 * sin(u * 9.0 - uTime * 14.0));
  p += n * ((v - 0.5) * uWidth * swell + sin(uTime * 30.0 + u * 14.0) * uHit * 2.4);
  vAt = vec2(u, v);
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uMarks;
uniform vec4 uMark;
uniform vec3 uA, uB;
uniform float uHit, uSeed, uFade;
in vec2 vAt;
out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec4 t = texture(uMarks, uMark.xy + clamp(vAt, 0.004, 0.996) * uMark.zw);
  float a = t.a * uFade;
  if (a < 0.01) discard;
  // Two colours picked up on one brush, never quite mixed.
  float streak = 0.65 * noise(vec2(vAt.x * 2.2 + uSeed, vAt.y * 8.0)) + 0.35 * noise(vec2(vAt.x * 5.0, vAt.y * 26.0 + uSeed));
  vec3 c = mix(uA, uB, smoothstep(0.38, 0.68, streak));
  float l = t.r;
  c *= 0.42 + 0.86 * l;
  c += pow(max(0.0, l - 0.72) * 3.2, 2.0) * 0.55 + 0.16 * uHit;
  o = vec4(clamp(c, 0.0, 1.0) * a, a);
}`;

/** Draws real photographed paint marks along curves. */
export function makePainter(canvas: HTMLCanvasElement, onLoad: () => void) {
  const gl = getGL(canvas, true);
  if (!gl) return null;
  gl.bindVertexArray(gl.createVertexArray());
  let program: Program;
  try {
    program = makeProgram(gl, VERTEX, FRAGMENT);
  } catch (error) {
    console.error(error);
    return null;
  }
  let ready = false;
  let disposed = false;
  const image = new Image();
  image.onload = () => {
    if (disposed) return;
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    ready = true;
    onLoad();
  };
  image.src = "/art/strokes.webp";

  const flat = new Float32Array(32);
  return {
    clear() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(canvas.clientWidth * dpr);
      const h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      program.use();
      gl.uniform2f(program.u("uRes"), canvas.clientWidth, canvas.clientHeight);
    },
    /** `p` is the model's share of the scroll, `hit` how hard it is sounding. */
    stroke(s: Stroke, seed: number, p: number, hit: number, time: number) {
      const t = clamp((p - s.from) / (s.to - s.from));
      if (!ready || t <= 0) return;
      const e = 1 - Math.pow(1 - t, 3);
      let width = s.width;
      let shown = e;
      flat.fill(0);
      if (s.drop) {
        // Thrown at the canvas: arrives large, lands at its size.
        const [a, b] = s.points;
        const cx = (a[0] + b[0]) / 2;
        const cy = (a[1] + b[1]) / 2 - (1 - e) * width * 0.8;
        const k = (1 + 1.4 * (1 - e)) * (1 + 0.2 * hit);
        width *= k;
        shown = 1;
        flat.set([cx + ((a[0] - b[0]) / 2) * k, cy + ((a[1] - b[1]) / 2) * k, cx + ((b[0] - a[0]) / 2) * k, cy + ((b[1] - a[1]) / 2) * k]);
      } else {
        s.points.forEach(([x, y], i) => flat.set([x, y], i * 2));
      }
      gl.uniform2fv(program.u("uPoints[0]"), flat);
      gl.uniform1i(program.u("uCount"), s.points.length);
      gl.uniform1f(program.u("uWidth"), width);
      gl.uniform1f(program.u("uShown"), shown);
      gl.uniform1f(program.u("uHit"), s.drop ? hit * 0.35 : hit);
      gl.uniform1f(program.u("uTime"), time % 1000);
      gl.uniform1f(program.u("uSeed"), seed * 7.3);
      gl.uniform1f(program.u("uFade"), s.drop ? Math.min(1, t * 2.5) : 1);
      gl.uniform4f(program.u("uMark"), ...s.mark);
      gl.uniform3f(program.u("uA"), ...s.colours[0]);
      gl.uniform3f(program.u("uB"), ...s.colours[1]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2);
    },
    dispose() {
      disposed = true;
    },
  };
}
