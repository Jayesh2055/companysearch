// Adapted for the static site from the supplied Antigravity component.
// Inspired by the particle field at https://antigravity.google/
import { vertex, fragment } from "./particles.js";

const { createElement: h, useEffect, useRef, useState } = React;
const PIXEL_BUDGET = 2.4e6;
const DEFAULT_COLORS = ["#286AFF", "#FF385C", "#FFC518"];

// Stable, staggered starting positions. The shader handles all motion.
function buildField(count) {
  let seed = 1337;
  function random() {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const seeds = new Float32Array(count * 4);
  const columns = Math.max(1, Math.round(Math.sqrt(count * 1.45)));
  const rows = Math.ceil(count / columns);
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / columns);
    const col = i % columns;
    seeds[i * 4] = (col + 0.5 + ((row % 2) - 0.5) * 0.5 + (random() - 0.5) * 0.49) / columns;
    seeds[i * 4 + 1] = (row + 0.5 + (random() - 0.5) * 0.49) / rows;
    seeds[i * 4 + 2] = random();
    seeds[i * 4 + 3] = random();
  }
  return seeds;
}

function link(gl) {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  console.warn("Antigravity could not start", gl.getProgramInfoLog(program));
  gl.deleteProgram(program);
  return null;
}

function drawField(canvas, { count, colors, opacity, ambient, particleSize, maxDevicePixelRatio }) {
  const gl = canvas.getContext("webgl2", {
    alpha: true, premultipliedAlpha: true, antialias: false, depth: false,
    stencil: false, powerPreference: "low-power"
  });
  if (!gl) return;
  const program = link(gl);
  if (!program) return;
  gl.useProgram(program);
  gl.clearColor(0, 0, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  function buffer(location, components, data) {
    const handle = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, handle);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, components, gl.FLOAT, false, 0, 0);
    return handle;
  }
  const corners = buffer(0, 2, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]));
  const seeds = buffer(1, 4, buildField(count));
  gl.vertexAttribDivisor(1, 1);

  const uniform = name => gl.getUniformLocation(program, name);
  const cursor = uniform("uCursor");
  const clock = uniform("uTime");
  const waves = uniform("uRipples[0]");
  const palette = colors.flatMap(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255));
  gl.uniform3fv(uniform("uColors[0]"), palette);
  gl.uniform1f(uniform("uOpacity"), opacity);
  gl.uniform1f(uniform("uAmbient"), ambient);

  let width, height;
  function resize() {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    const ratio = Math.min(devicePixelRatio || 1, maxDevicePixelRatio, Math.sqrt(PIXEL_BUDGET / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniform("uSize"), width, height);
    gl.uniform1f(uniform("uPixel"), canvas.width / width);
    const length = Math.max(2.6, Math.min(0.76 + width * 0.0042, height * 0.0089, 10));
    gl.uniform1f(uniform("uParticle"), particleSize * length);
  }

  const ripples = new Float32Array(12).fill(-2);
  let nextRipple = 0;
  let time = 0, last = 0, frameId = 0;
  let x = 0.5, y = 0.5, pointerX = 0.5, pointerY = 0.5, moved = -Infinity;
  function move(event) {
    pointerX = event.clientX / width;
    pointerY = event.clientY / height;
    moved = performance.now();
  }
  function down(event) {
    if (event.button !== 0) return;
    move(event);
    ripples.set([pointerX, pointerY, time], nextRipple);
    nextRipple = (nextRipple + 3) % ripples.length;
  }
  function leave() { moved = -Infinity; }
  function up(event) { if (event.pointerType !== "mouse") leave(); }

  function frame(now) {
    frameId = requestAnimationFrame(frame);
    if (now - last < 32) return; // Cap decorative work at about 30 frames per second.
    const dt = Math.min((now - last) / 1000, 1 / 12);
    last = now;
    time += dt;
    const idleX = 0.15 * Math.sin(time * 0.83) + 0.052 * Math.sin(time * 1.57);
    const idleY = 0.14 * Math.sin(time * 1.08 + 0.6) + 0.052 * Math.sin(time * 1.87);
    const influence = 0.85 * Math.exp(-Math.max(0, now - moved - 1100) / 2300);
    const ease = 1 - Math.pow(0.95, dt * 45);
    x += (0.5 + idleX * (1 - 0.65 * influence) + (pointerX - 0.5) * influence - x) * ease;
    y += (0.5 + idleY * (1 - 0.65 * influence) + (pointerY - 0.5) * influence - y) * ease;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(cursor, x * width, y * height);
    gl.uniform1f(clock, time);
    gl.uniform3fv(waves, ripples);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  }
  function visibility() {
    cancelAnimationFrame(frameId);
    if (!document.hidden && !gl.isContextLost()) {
      last = performance.now();
      frameId = requestAnimationFrame(frame);
    }
  }
  function lost(event) {
    event.preventDefault();
    cancelAnimationFrame(frameId);
  }

  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const events = new AbortController();
  const options = { passive: true, signal: events.signal };
  window.addEventListener("pointermove", move, options);
  window.addEventListener("pointerdown", down, options);
  window.addEventListener("pointerup", up, options);
  window.addEventListener("pointercancel", leave, options);
  document.documentElement.addEventListener("pointerleave", leave, options);
  document.addEventListener("visibilitychange", visibility, options);
  canvas.addEventListener("webglcontextlost", lost, { signal: events.signal });
  visibility();
  return () => {
    cancelAnimationFrame(frameId);
    observer.disconnect();
    events.abort();
    if (!gl.isContextLost()) {
      gl.deleteBuffer(corners);
      gl.deleteBuffer(seeds);
      gl.deleteVertexArray(vao);
      gl.useProgram(null);
      gl.deleteProgram(program);
    }
  };
}

export default function Antigravity({
  count = 1000, colors = DEFAULT_COLORS, opacity = 0.5,
  ambient = 0.54, particleSize = 1.3, maxDevicePixelRatio = 2
}) {
  const canvas = useRef(null);
  const [generation, setGeneration] = useState(0);
  const [motion] = useState(() => matchMedia("(prefers-reduced-motion: reduce)"));
  useEffect(() => {
    const refresh = () => setGeneration(n => n + 1);
    const element = canvas.current;
    motion.addEventListener("change", refresh);
    element.addEventListener("webglcontextrestored", refresh);
    return () => {
      motion.removeEventListener("change", refresh);
      element.removeEventListener("webglcontextrestored", refresh);
    };
  }, [motion]);

  useEffect(() => {
    if (motion.matches) return;
    return drawField(canvas.current, { count, colors, opacity, ambient, particleSize, maxDevicePixelRatio });
  }, [motion, generation, count, colors, opacity, ambient, particleSize, maxDevicePixelRatio]);

  return h("div", { className: "antigravity" },
    h("canvas", { ref: canvas, className: "antigravity__canvas", "aria-hidden": true }));
}
