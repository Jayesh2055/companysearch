// Antigravity's capsule particles, repel field and flow colours.
// The other shape and field modes aren't needed for this background.
export const vertex = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aSeed;

uniform vec2 uSize;
uniform vec2 uCursor;
uniform float uPixel;
uniform float uParticle;
uniform float uAmbient;
uniform float uTime;
uniform vec3 uRipples[4];

out vec2 vLocal;
out vec2 vBounds;
out float vHalo;
out float vU;
out float vAlpha;

float flow(vec2 p, float t) {
  vec2 q = p * 6.7;
  q += 0.48 * sin(q.yx * 0.8 + vec2(1.1, -0.75) * t);
  float field = sin(q.x + t) + cos(q.y - 1.23 * t);
  field += 0.65 * sin(dot(q, vec2(0.7, 0.96)) - 1.47 * t);
  field += 0.36 * cos(dot(q, vec2(-1.3, 0.52)) + t * 1.8);
  return smoothstep(-1.40, 2.74, field);
}

void main() {
  float scale = clamp(uSize.x, 0.76 * uSize.y, uSize.y);
  vec2 span = vec2(max(uSize.x, 1.54 * scale), uSize.y);
  vec2 home = (aSeed.xy - 0.5) * span * 1.12;
  vec2 p = home / scale;
  home *= 1.02 + 0.5 * dot(p, p) / (1.0 + dot(p, p));
  vec2 uv = home / scale;
  float z = aSeed.z * 2.0 - 1.0;
  float phase = aSeed.w * 6.28318530718;
  float t = uTime * 1.5;
  vec2 drift = sin(uv.yx * 6.2 + vec2(t, -0.88 * t) + sin(uv * 4.4 - t * 0.76));
  drift += 0.5 * cos(uv * 10.1 + uv.yx * 5.0 + 1.5 * t);
  home += scale * (0.021 * drift + 0.004 * vec2(sin(t + phase), cos(phase - t)));

  vec2 focus = (uCursor - 0.5 * uSize) * (1.0 - z * 0.015);
  vec2 delta = home - focus;
  float radius = length(delta);
  vec2 dir = radius > 0.001 ? delta / radius : vec2(1.0, 0.0);
  float angle = atan(dir.y, dir.x);
  float reach = max(1.0, 18.0 * scale / 31.5);
  float beat = 0.15 * sin(t * 0.92 + 0.5) + 0.105 * cos(t * 1.83);
  float bend = 0.10 * sin(angle * 3.0 + t * 1.35) + 0.075 * sin(angle * 2.0 - t);
  bend += 0.044 * sin(angle * 5.0 - 1.76 * t + 0.7);
  float wave = max(0.24, 1.0 + beat + bend);
  float influence = 1.0 - smoothstep(0.56, 1.14, radius / (reach * wave));
  float dist = radius * (1.0 + 0.29 * influence);
  float ring = 16.0 * scale / 31.5 * wave;
  float offset = (dist - ring) / max(ring, scale * 0.12);
  float band = exp(-offset * offset * (offset < 0.0 ? 5.1 : 83.0));
  float base = mix(0.18 + 1.4 * aSeed.z, 1.52, influence);
  float grow = mix(min(1.0, uAmbient * base), 0.92, band);
  vec2 world = 0.5 * uSize + focus + dir * dist;

  // Each press sends a wave from its own position, even if the pointer moves.
  vec2 displacement = vec2(0.0);
  float lift = 0.0;
  for (int i = 0; i < uRipples.length(); i++) {
    float age = uTime - uRipples[i].z;
    if (age >= 1.2) continue;
    vec2 radial = (world - uRipples[i].xy * uSize) / scale;
    float d = length(radial);
    float front = age * (1.55 - 0.5 * age);
    float crest = 1.0 - smoothstep(0.0, 0.12 + 0.06 * age, abs(d - front));
    float strength = crest * smoothstep(0.0, 0.06, age) * (1.0 - smoothstep(0.18, 1.2, age));
    displacement += radial / max(0.07, d) * strength;
    lift += strength;
  }
  if (lift > 0.0) {
    vec2 push = displacement / (1.0 + 0.4 * lift);
    world += push * (scale * 0.078);
    dir = normalize(dir + push * dot(dir, push) * 3.0);
    grow += (1.16 - grow) * min(lift, 1.0) * 0.85;
  }

  float pulse = 1.0 + 0.3 * (0.32 * sin(uTime * 3.0 + phase) + 0.5 * (aSeed.w - 0.5));
  float size = uParticle * grow * pulse * (1.0 + z * 0.08) * smoothstep(0.0, 1.05, uTime);
  vec2 bounds = vec2(0.5 + 0.23 * min(lift, 1.0), 0.23) * size;
  // Leave room for a halo proportional to each capsule, including during ripples.
  vHalo = max(1.5, 4.0 * bounds.y * uPixel);
  vec2 local = aCorner * (bounds + vHalo / uPixel);
  world += dir * local.x + vec2(-dir.y, dir.x) * local.y;
  gl_Position = vec4(world.x / uSize.x * 2.0 - 1.0, 1.0 - world.y / uSize.y * 2.0, 0.0, 1.0);
  vLocal = local * uPixel;
  vBounds = bounds * uPixel;
  vU = flow(uv, uTime * 1.9);
  vAlpha = min(1.0, size * uPixel * 1.1);
}`;

export const fragment = `#version 300 es
precision highp float;
uniform float uOpacity;
uniform vec3 uColors[3];
in vec2 vLocal;
in vec2 vBounds;
in float vHalo;
in float vU;
in float vAlpha;
out vec4 fragColor;

void main() {
  float r = vBounds.y;
  float d = length(vec2(max(abs(vLocal.x) - max(vBounds.x - r, 0.0), 0.0), vLocal.y)) - r;
  float core = clamp(0.5 - d, 0.0, 1.0);
  float glow = clamp(1.0 - d / vHalo, 0.0, 1.0);
  float alpha = mix(0.3 * glow * glow, 1.0, core) * vAlpha * uOpacity;
  if (alpha < 0.002) discard;
  vec3 color = vU < 0.5 ? mix(uColors[0], uColors[1], vU * 2.0)
                        : mix(uColors[1], uColors[2], vU * 2.0 - 1.0);
  fragColor = vec4(color * alpha, alpha);
}`;
