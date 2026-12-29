/**
 * 4,096 atoms: Prelude's 8 layers x 512 channels, one dot each.
 *
 * They start as a grid covering the screen, coloured by the stroke behind
 * them, drift apart, then settle into the stack. Ids past 4,096 are the notes
 * going in below and the predicted note coming out on top.
 */
export const CHANNELS = 8 * 512;
export const PROMPT_NOTES = 12;
export const ATOMS = CHANNELS + PROMPT_NOTES + 1;

export const ATOM_VERTEX = `#version 300 es
precision highp float;
uniform sampler2D uPaint;
uniform vec2 uRes, uAt;
uniform float uBreak, uBuild, uTime, uSize, uYaw, uDpr;
out vec4 vColor;

float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
vec3 ramp(float t) {
  vec3 c = mix(vec3(0.08, 0.27, 0.36), vec3(0.25, 0.44, 0.72), smoothstep(0.0, 0.35, t));
  c = mix(c, vec3(0.56, 0.53, 0.84), smoothstep(0.3, 0.65, t));
  return mix(c, vec3(0.90, 0.47, 0.62), smoothstep(0.62, 1.0, t));
}
vec3 view(vec3 p) {
  float c = cos(uYaw), s = sin(uYaw);
  p.xz = vec2(c * p.x - s * p.z, s * p.x + c * p.z);
  const float a = 0.42;
  return vec3(p.x, cos(a) * p.y - sin(a) * p.z, sin(a) * p.y + cos(a) * p.z);
}

void main() {
  int id = gl_VertexID;
  float n = float(id);
  bool extra = id >= ${CHANNELS};
  float r1 = hash(n + 1.0), r2 = hash(n + 5000.0), r3 = hash(n + 9000.0);

  // A signal climbs the stack every few seconds.
  float beat = fract(uTime / 3.6) * 11.5 - 1.5;
  float turnNo = floor(uTime / 3.6);

  vec3 home;
  vec3 color;
  float size, late;
  if (!extra) {
    int layer = id / 512, k = id % 512, head = k / 64, cell = k % 64;
    home = vec3(float(head % 4) * 9.4 + float(cell % 8) - 17.6,
                (float(layer) - 3.5) * 5.0,
                float(head / 4) * 9.4 + float(cell / 8) - 8.2);
    float lit = exp(-pow((float(layer) - beat) * 1.15, 2.0));
    float fires = step(0.62, hash(n + turnNo * 37.0));
    color = mix(ramp(float(layer) / 7.0), vec3(1.0), 0.28 * (1.0 - lit * fires));
    size = 0.62 + 0.62 * lit * fires;
    late = float(layer) / 7.0;
  } else if (id < ${ATOMS - 1}) {
    float i = float(id - ${CHANNELS});
    home = vec3((i - 5.5) * 3.0, -25.5 + 1.1 * sin(i * 1.9), 0.0);
    color = vec3(0.086, 0.125, 0.29);
    size = 1.7 + 0.6 * exp(-pow(beat + 1.2, 2.0));
    late = 0.0;
  } else {
    float out_ = smoothstep(7.2, 8.4, beat);
    home = vec3(0.0, 25.0 + 2.0 * out_, 0.0);
    color = vec3(0.90, 0.36, 0.50);
    size = 1.6 + 2.0 * out_;
    late = 1.0;
  }

  // Start: a grid that covers the screen.
  float cell = sqrt(uRes.x * uRes.y / (float(${ATOMS}) * 0.8660254));
  float cols = ceil(uRes.x / cell) + 1.0;
  float slot = float((id * 1777) % ${ATOMS});
  vec2 g = vec2(mod(slot, cols), floor(slot / cols));
  vec2 start = vec2(g.x + 0.5 * mod(g.y, 2.0), g.y * 0.8660254 + 0.4) * cell;
  vec3 paint = texture(uPaint, clamp(start / uRes, 0.0, 1.0)).rgb;

  // Middle: loose in space, near ones large.
  float a = r1 * 6.2831 + uTime * (0.08 + 0.12 * r2);
  float depth = 0.35 + 1.5 * r3 * r3;
  vec2 loose = uRes * 0.5 + (start - uRes * 0.5) * (0.75 + 0.55 * depth)
             + vec2(cos(a), sin(a * 1.3)) * cell * (1.5 + 4.0 * r2);

  // End: the stack, in perspective.
  vec3 v = view(home);
  float persp = 1.0 / (1.0 + v.z * 0.0075);
  vec2 stack = uAt * uRes + v.xy * uSize * persp;

  float open = smoothstep(0.0, 1.0, uBreak);
  float wait = late * 0.45 + r2 * 0.12;
  float settle = smoothstep(wait, wait + 0.43, uBuild);
  vec2 px = mix(mix(start, loose, open), stack, settle);
  px += vec2(sin(settle * 3.1416) * (r1 - 0.5), 0.0) * uRes.y * 0.25;

  float d0 = mix(cell * 1.6, cell * 0.2 + 5.0 * uDpr * depth, smoothstep(0.0, 0.7, uBreak));
  float d1 = size * uSize * persp;
  gl_PointSize = max(1.0, mix(d0, d1, settle)) + 1.5;
  gl_Position = vec4(px / uRes * 2.0 - 1.0, 0.0, 1.0);
  float shown = smoothstep(0.0, 0.12, uBreak);
  if (extra) shown *= smoothstep(0.6, 1.0, settle);
  vColor = vec4(mix(mix(paint, ramp(r1), open * 0.7), color, settle), shown);
}`;

export const ATOM_FRAGMENT = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 o;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = length(p);
  float a = smoothstep(1.0, 1.0 - fwidth(d) * 1.5, d) * vColor.a;
  vec3 c = vColor.rgb + 0.06 * (0.3 - p.y);
  o = vec4(clamp(c, 0.0, 1.0) * a, a);
}`;
