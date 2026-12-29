/**
 * The zoom is drawn in two passes.
 *
 * SCENE raymarches a grand piano once per dot (not per pixel) into a tiny
 * texture: red channel = how much ink, green channel = is it the red note.
 * DOTS turns that texture into round dots on a staggered grid.
 *
 * The camera is always aimed at one notehead on the sheet music, and page
 * coordinates are measured from that note, so precision holds from metres
 * down to a millimetre.
 */
export const SCENE = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes, uFocus, uHalf, uPointer;
uniform float uCell, uDist, uTurn, uSway, uTime;

const float TILT = 0.3;
const vec3 PAGE = vec3(0.0, 1.17, -0.2);
const vec2 NOTE = vec2(0.07, 0.00225);

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  return noise(p) * 0.5 + noise(p * 2.1 + 7.0) * 0.3 + noise(p * 4.3 + 3.0) * 0.2;
}

const vec2 RIM[12] = vec2[12](
  vec2(-0.74, 0.0), vec2(0.74, 0.0), vec2(0.74, -0.55), vec2(0.70, -0.76),
  vec2(0.56, -0.95), vec2(0.38, -1.08), vec2(0.25, -1.26), vec2(0.13, -1.50),
  vec2(-0.05, -1.68), vec2(-0.35, -1.75), vec2(-0.62, -1.68), vec2(-0.74, -1.48));

float rim(vec2 p) {
  float d = dot(p - RIM[0], p - RIM[0]), s = 1.0;
  for (int i = 0, j = 11; i < 12; j = i, i++) {
    vec2 e = RIM[j] - RIM[i], w = p - RIM[i];
    vec2 b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
    d = min(d, dot(b, b));
    bvec3 c = bvec3(p.y >= RIM[i].y, p.y < RIM[j].y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s = -s;
  }
  return s * sqrt(d);
}
float box(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}
float stick(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)) - r;
}
float slab(float d2, float y, float h) {
  vec2 w = vec2(d2, abs(y) - h);
  return min(max(w.x, w.y), 0.0) + length(max(w, 0.0));
}

// x = distance, y = material (1 lacquer, 2 keys)
vec2 map(vec3 p) {
  float d = slab(rim(p.xz), p.y - 0.86, 0.13) - 0.012;

  vec3 q = p - vec3(-0.74, 1.03, 0.0);
  q.xy = rot(0.62) * q.xy;
  float lid = slab(rim(vec2(q.x - 0.74, q.z)), q.y, 0.006) - 0.008;
  d = min(d, max(lid, p.z + 0.3));
  d = min(d, stick(p, vec3(0.62, 1.0, -0.6), vec3(0.31, 1.76, -0.6), 0.012));

  vec3 s = vec3(abs(p.x), p.yz);
  d = min(d, box(p - vec3(0, 0.67, 0.08), vec3(0.74, 0.035, 0.11)) - 0.01);
  d = min(d, box(s - vec3(0.69, 0.78, 0.07), vec3(0.045, 0.09, 0.1)) - 0.012);
  d = min(d, stick(s, vec3(0.6, 0.72, -0.12), vec3(0.6, 0.03, -0.12), 0.038));
  d = min(d, stick(p, vec3(-0.25, 0.72, -1.35), vec3(-0.25, 0.03, -1.35), 0.038));
  d = min(d, box(p - vec3(0, 0.4, -0.2), vec3(0.07, 0.32, 0.015)));

  vec3 m = p - PAGE;
  m.yz = rot(-TILT) * m.yz;
  d = min(d, box(m + vec3(0, 0.005, 0.016), vec3(0.36, 0.145, 0.006)) - 0.006);

  vec3 b = vec3(abs(p.x), p.y, abs(p.z - 0.66));
  d = min(d, box(b - vec3(0, 0.47, 0), vec3(0.34, 0.03, 0.14)) - 0.02);
  d = min(d, stick(b, vec3(0.31, 0.45, 0.12), vec3(0.31, 0.02, 0.12), 0.018));

  float keys = box(p - vec3(0, 0.735, 0.085), vec3(0.635, 0.02, 0.085));
  return keys < d ? vec2(keys, 2.0) : vec2(d, 1.0);
}

vec3 normal(vec3 p, float e) {
  vec2 k = vec2(1, -1);
  return normalize(k.xyy * map(p + k.xyy * e).x + k.yyx * map(p + k.yyx * e).x +
                   k.yxy * map(p + k.yxy * e).x + k.xxx * map(p + k.xxx * e).x);
}

float line(float d, float w, float fw) {
  return smoothstep(w + fw * 0.6, w - fw * 0.6, d) * min(1.0, 2.2 * w / fw);
}
float head(vec2 p, float fw) {
  p *= rot(0.38);
  float edge = (fbm(p * 1500.0 + 4.0) - 0.5) * 0.0007;
  float d = (length(p / vec2(0.0031, 0.0022)) - 1.0) * 0.0025 + edge;
  return smoothstep(fw * 0.6 + 0.00012, -fw * 0.6 - 0.00012, d);
}

// rel = page position measured from the red note. Returns ink, isRed.
vec2 sheet(vec2 rel, float fw) {
  vec2 uv = NOTE + rel;
  if (abs(uv.x) > 0.19) return vec2(0.0);
  const float GAP = 0.0045, SYS = 0.072, STEP = 0.02;
  float k = floor(uv.y / SYS + 0.5);
  if (abs(k) > 1.0) return vec2(0.0);
  float y = uv.y - k * SYS;
  float ink = line(abs(y - GAP * clamp(floor(y / GAP + 0.5), -2.0, 2.0)), 0.00022, fw) * 0.75;
  if (abs(y) < 2.0 * GAP) {
    float bx = abs(mod(uv.x + 0.02, 0.08) - 0.04);
    ink = max(ink, line(abs(bx - 0.04), 0.0003, fw) * 0.8);
  }
  float red = 0.0;
  // Bars before the red note are written. Everything after it is still blank.
  for (float n = -1.0; n <= 1.0; n++) {
    float i = floor(uv.x / STEP) + n;
    bool target = i == 3.0 && k == 0.0;
    if (k < 0.0 || (k == 0.0 && i > 3.0) || abs((i + 0.5) * STEP) > 0.18) continue;
    vec2 c = target ? NOTE
      : vec2((i + 0.5) * STEP, GAP * 0.5 * floor(hash(vec2(i, k + 5.0)) * 8.0 - 4.0));
    vec2 q = target ? rel : vec2(uv.x, y) - c;
    float side = c.y > 0.004 ? -1.0 : 1.0;
    float stem = q.y * side > 0.0 && q.y * side < 0.0155
      ? line(abs(q.x - side * 0.0027), 0.00026, fw) : 0.0;
    float h = max(head(q, fw), stem);
    if (h > ink * 0.6 && h > 0.05) { ink = max(ink, h); red = target ? 1.0 : 0.0; }
  }
  if (red > 0.5) {
    float wash = fbm(rel * 900.0 + vec2(uTime * 0.12, 0.0)) + rel.x * 160.0;
    ink *= mix(0.5, 1.0, smoothstep(0.1, 0.62, wash + smoothstep(0.004, 0.0015, uDist)));
  }
  return vec2(ink, red);
}

void main() {
  vec2 id = floor(gl_FragCoord.xy) - uHalf;
  float off = mod(abs(id.y), 2.0) * 0.5;
  vec2 px = vec2(id.x + off, id.y * 0.8660254) * uCell;
  vec2 st = px * 2.0 / uRes.y;

  vec3 N = vec3(0.0, sin(TILT), cos(TILT));
  float yaw = 0.62 + uSway;
  vec3 start = normalize(vec3(sin(yaw), 0.42, cos(yaw)));
  vec3 dir = normalize(mix(start, N, uTurn));
  vec3 right = normalize(cross(vec3(0, 1, 0), dir));
  vec3 up = cross(dir, right);
  vec3 target = PAGE + vec3(NOTE.x, NOTE.y * cos(TILT), -NOTE.y * sin(TILT));
  vec3 rel = dir * uDist;
  vec3 rd = normalize(right * st.x + up * st.y - dir * 2.3);
  vec3 ro = target + rel;

  float t = 0.0, mat = 0.0;
  if (uDist > 0.05) {
    t = max(0.0, uDist - 2.6);
    for (int i = 0; i < 90; i++) {
      vec2 h = map(ro + rd * t);
      if (h.x < 0.0006 * t) { mat = h.y; break; }
      t += h.x * 0.92;
      if (t > uDist + 5.0) break;
    }
  }

  float ink = 0.0, red = 0.0;
  float tp = -dot(rel, N) / dot(rd, N);
  vec3 hp = rel + rd * tp;
  vec2 page = vec2(hp.x, dot(hp, vec3(0.0, cos(TILT), -sin(TILT))));
  bool onPage = tp > 0.0 && all(lessThan(abs(page + NOTE), vec2(0.215, 0.122)));

  if (onPage && (mat == 0.0 || tp < t + 0.03)) {
    float fw = tp * uCell * 2.0 / (uRes.y * 2.3);
    vec2 s = sheet(page, fw);
    ink = s.x; red = s.y;
  } else if (mat > 0.0) {
    vec3 p = ro + rd * t, n = normal(p, 0.0015);
    vec3 L = normalize(vec3(0.5, 0.9, 0.55));
    float dif = max(dot(n, L), 0.0);
    float spec = pow(max(dot(reflect(rd, n), L), 0.0), 18.0);
    float fres = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    float lum = 0.03 + dif * 0.24 + spec * 0.75 + fres * 0.3;
    if (n.y > 0.8 && p.y > 0.96 && p.y < 1.02 && rim(p.xz) < -0.045) {
      lum = 0.62 + 0.25 * sin(p.x * 95.0 + p.z * 22.0);
    }
    if (mat == 2.0) {
      lum = 0.97;
      if (n.y > 0.5) {
        float w = p.x / 0.02442;
        float oct = mod(floor(w + 0.5), 7.0);
        float near = abs(fract(w + 0.5) - 0.5);
        bool sharp = oct != 0.0 && oct != 3.0;
        if (sharp && near < 0.3 && p.z < 0.105) lum = 0.0;
        else if (near < 0.06) lum = 0.55;
      } else lum = 0.7;
    }
    ink = 1.0 - clamp(lum, 0.0, 1.0);
  } else if (rd.y < 0.0) {
    vec3 f = ro - rd * (ro.y / rd.y);
    float shade = smoothstep(0.55, -0.35, rim(f.xz - vec2(0.05, 0.05)));
    ink = shade * 0.2;
  }

  // Dots lean toward the pointer. Keeps the far view feeling alive.
  float near = exp(-dot(px - uPointer, px - uPointer) / (uRes.y * uRes.y * 0.012));
  ink = clamp(ink + near * 0.16 * step(0.02, ink), 0.0, 1.0);

  // From across the room the note is smaller than a dot, so hold one dot red.
  if (id == vec2(0.0)) { ink = max(ink, 0.95); red = 1.0; }
  o = vec4(ink, red, 0.0, 1.0);
}`;

export const DOTS = `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D uScene;
uniform vec2 uFocus, uHalf;
uniform float uCell;
uniform vec3 uRed;

void main() {
  vec2 p = (gl_FragCoord.xy - uFocus) / uCell;
  float row = floor(p.y / 0.8660254 + 0.5);
  vec3 col = vec3(1.0);
  for (float j = -1.0; j <= 1.0; j++) {
    float r = row + j;
    float off = mod(abs(r), 2.0) * 0.5;
    float c = floor(p.x - off + 0.5);
    for (float i = -1.0; i <= 1.0; i++) {
      vec2 id = vec2(c + i, r);
      vec4 s = texelFetch(uScene, ivec2(id + uHalf), 0);
      if (s.r < 0.03) continue;
      float rad = 0.5 * sqrt(s.r);
      float d = length(p - vec2(id.x + off, r * 0.8660254)) - rad;
      float a = clamp(0.5 - d * uCell, 0.0, 1.0);
      col = mix(col, s.g > 0.5 ? uRed : vec3(0.0), a);
    }
  }
  o = vec4(col, 1.0);
}`;
