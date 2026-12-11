'use strict';
// ============================================================================
// lib.js — matematika, geometri prosedural, helper WebGL2 (tanpa three.js)
// ============================================================================
const PI = Math.PI;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const back = t => { t = clamp(t); return 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2); };
const hex = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) / 255); };
const mixc = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
};

// matriks 4x4 kolom-mayor
const M = {
  id() { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s;
    }
    return o;
  },
  persp(fovy, asp, n, f) {
    const t = 1 / Math.tan(fovy / 2), o = new Float32Array(16);
    o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o;
  },
  ortho(l, r, b, t, n, f) {
    const o = new Float32Array(16);
    o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n);
    o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1; return o;
  },
  lookAt(e, c, u) {
    const z = V.norm(V.sub(e, c)), x = V.norm(V.cross(u, z)), y = V.cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]);
  },
  T(x, y, z) { const o = M.id(); o[12] = x; o[13] = y; o[14] = z; return o; },
  S(x, y, z) { const o = M.id(); o[0] = x; o[5] = y; o[10] = z; return o; },
  RX(a) { const o = M.id(), c = Math.cos(a), s = Math.sin(a); o[5] = c; o[6] = s; o[9] = -s; o[10] = c; return o; },
  RY(a) { const o = M.id(), c = Math.cos(a), s = Math.sin(a); o[0] = c; o[2] = -s; o[8] = s; o[10] = c; return o; },
  RZ(a) { const o = M.id(), c = Math.cos(a), s = Math.sin(a); o[0] = c; o[1] = s; o[4] = -s; o[5] = c; return o; },
  trs(p, r, s) {
    let m = M.T(p[0], p[1], p[2]);
    if (r[1]) m = M.mul(m, M.RY(r[1]));
    if (r[0]) m = M.mul(m, M.RX(r[0]));
    if (r[2]) m = M.mul(m, M.RZ(r[2]));
    if (s[0] !== 1 || s[1] !== 1 || s[2] !== 1) m = M.mul(m, M.S(s[0], s[1], s[2]));
    return m;
  },
  nm(m) { // inverse-transpose 3x3 (kolom-mayor)
    const a = m[0], d = m[1], g = m[2], b = m[4], e = m[5], h = m[6], c = m[8], f = m[9], i = m[10];
    const C = [[e * i - f * h, -(d * i - f * g), d * h - e * g], [-(b * i - c * h), a * i - c * g, -(a * h - b * g)], [b * f - c * e, -(a * f - c * d), a * e - b * d]];
    const det = a * C[0][0] + b * C[0][1] + c * C[0][2] || 1;
    const o = new Float32Array(9);
    for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) o[q * 3 + r] = C[r][q] / det;
    return o;
  },
  pt(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; },
  nrm(n3, n) { const x = n3[0] * n[0] + n3[3] * n[1] + n3[6] * n[2], y = n3[1] * n[0] + n3[4] * n[1] + n3[7] * n[2], z = n3[2] * n[0] + n3[5] * n[1] + n3[8] * n[2]; const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; },
  inv(m) { // inversi umum 4x4
    const o = new Float32Array(16), a = m;
    const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
    const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; det = 1 / det;
    o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * det; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * det; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * det; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * det;
    o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * det; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * det; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * det; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * det;
    o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * det; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * det; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * det; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * det;
    o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * det; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * det; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * det; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * det;
    return o;
  },
};

// ---------------------------------------------------------------- geometri
const STRIDE = 11; // px py pz nx ny nz cr cg cb u v
class Geo {
  constructor() { this.v = []; this.i = []; }
  get n() { return this.v.length / STRIDE; }
  vert(p, n, c, u = 0, w = 0) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], u, w); return this.v.length / STRIDE - 1; }
  tri(a, b, c, auto = true) {
    if (auto) { // orientasikan sesuai normal verteks
      const v = this.v, A = a * STRIDE, B = b * STRIDE, C = c * STRIDE;
      const e1 = [v[B] - v[A], v[B + 1] - v[A + 1], v[B + 2] - v[A + 2]], e2 = [v[C] - v[A], v[C + 1] - v[A + 1], v[C + 2] - v[A + 2]];
      const fn = V.cross(e1, e2);
      const nn = [v[A + 3] + v[B + 3] + v[C + 3], v[A + 4] + v[B + 4] + v[C + 4], v[A + 5] + v[B + 5] + v[C + 5]];
      if (V.dot(fn, nn) < 0) { this.i.push(a, c, b); return; }
    }
    this.i.push(a, b, c);
  }
  add(g, m, tint) {
    const base = this.n, nm = m ? M.nm(m) : null;
    for (let k = 0; k < g.v.length; k += STRIDE) {
      let p = [g.v[k], g.v[k + 1], g.v[k + 2]], n = [g.v[k + 3], g.v[k + 4], g.v[k + 5]];
      if (m) { p = M.pt(m, p); n = M.nrm(nm, n); }
      const c = tint ? [g.v[k + 6] * tint[0], g.v[k + 7] * tint[1], g.v[k + 8] * tint[2]] : [g.v[k + 6], g.v[k + 7], g.v[k + 8]];
      this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], g.v[k + 9], g.v[k + 10]);
    }
    for (const x of g.i) this.i.push(base + x);
    return this;
  }
  bounds() {
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let k = 0; k < this.v.length; k += STRIDE) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], this.v[k + a]); mx[a] = Math.max(mx[a], this.v[k + a]); }
    const c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
    return { c, r: Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2 };
  }
}

// lathe: profile = [[r, y, nr, ny, (warna)] ...] dari bawah ke atas
function lathe(profile, seg = 20, col = [1, 1, 1]) {
  const g = new Geo(), rings = profile.length;
  for (let k = 0; k < rings; k++) {
    const [r, y, nr, ny, c] = profile[k];
    for (let j = 0; j <= seg; j++) {
      const th = 2 * PI * j / seg, cs = Math.cos(th), sn = Math.sin(th);
      g.vert([r * cs, y, r * sn], [nr * cs, ny, nr * sn], c || col, j / seg, k / (rings - 1));
    }
  }
  for (let k = 0; k < rings - 1; k++) for (let j = 0; j < seg; j++) {
    const a = k * (seg + 1) + j, b = a + 1, c = a + seg + 1, d = c + 1;
    g.tri(a, c, d); g.tri(a, d, b);
  }
  return g;
}
function sphere(R = 1, seg = 18, rings = 12, col = [1, 1, 1]) {
  const p = [];
  for (let i = 0; i <= rings; i++) { const f = -PI / 2 + PI * i / rings; p.push([Math.cos(f) * R, Math.sin(f) * R, Math.cos(f), Math.sin(f)]); }
  return lathe(p, seg, col);
}
function capsule(r, len, seg = 14, col = [1, 1, 1]) { // sumbu Y, pusat di tengah, panjang total = len + 2r
  const p = [], h = len / 2, rr = 6;
  for (let i = 0; i <= rr; i++) { const f = -PI / 2 + (PI / 2) * i / rr; p.push([Math.cos(f) * r, -h + Math.sin(f) * r, Math.cos(f), Math.sin(f)]); }
  for (let i = 0; i <= rr; i++) { const f = (PI / 2) * i / rr; p.push([Math.cos(f) * r, h + Math.sin(f) * r, Math.cos(f), Math.sin(f)]); }
  return lathe(p, seg, col);
}
function cylinder(rt, rb, h, seg = 14, col = [1, 1, 1], caps = true) { // y: 0..h
  const sl = (rb - rt) / h, nl = Math.hypot(1, sl), g = lathe([[rb, 0, 1 / nl, sl / nl], [rt, h, 1 / nl, sl / nl]], seg, col);
  if (caps) {
    if (rt > 0) g.add(lathe([[0, h, 0, 1], [rt, h, 0, 1]], seg, col));
    if (rb > 0) g.add(lathe([[0, 0, 0, -1], [rb, 0, 0, -1]], seg, col));
  }
  return g;
}
function box(w, h, d, col = [1, 1, 1]) { // pusat di origin
  const g = new Geo(), x = w / 2, y = h / 2, z = d / 2;
  const F = [[[0, 0, 1], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]], [[0, 0, -1], [x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]],
    [[1, 0, 0], [x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]], [[-1, 0, 0], [-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]],
    [[0, 1, 0], [-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]], [[0, -1, 0], [-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]]];
  for (const f of F) {
    const a = g.vert(f[1], f[0], col, 0, 0), b = g.vert(f[2], f[0], col, 1, 0), c = g.vert(f[3], f[0], col, 1, 1), d2 = g.vert(f[4], f[0], col, 0, 1);
    g.tri(a, b, c); g.tri(a, c, d2);
  }
  return g;
}
function arcTube(R, r, a0, a1, segA = 18, segR = 6, col = [1, 1, 1]) { // busur di bidang XY
  const g = new Geo();
  for (let i = 0; i <= segA; i++) {
    const a = lerp(a0, a1, i / segA), nd = [Math.cos(a), Math.sin(a), 0];
    for (let j = 0; j <= segR; j++) {
      const b = 2 * PI * j / segR, n = [nd[0] * Math.cos(b), nd[1] * Math.cos(b), Math.sin(b)];
      g.vert([R * nd[0] + r * n[0], R * nd[1] + r * n[1], r * n[2]], n, col, i / segA, j / segR);
    }
  }
  for (let i = 0; i < segA; i++) for (let j = 0; j < segR; j++) {
    const a = i * (segR + 1) + j, b = a + 1, c = a + segR + 1, d = c + 1; g.tri(a, c, d); g.tri(a, d, b);
  }
  return g;
}
function disc(r, seg = 28, col = [1, 1, 1]) { return lathe([[0, 0, 0, 1], [r, 0, 0, 1]], seg, col); }
function ring(r0, r1, seg = 36, col = [1, 1, 1]) { return lathe([[r0, 0, 0, 1], [r1, 0, 0, 1]], seg, col); }

// ---------------------------------------------------------------- scene node
class Node {
  constructor(mesh = null) {
    this.mesh = mesh; this.p = [0, 0, 0]; this.r = [0, 0, 0]; this.s = [1, 1, 1]; this.kids = [];
    this.visible = true; this.tint = [1, 1, 1]; this.emis = 0; this.outline = 0; this.tex = null; this.texScale = [1, 1];
    this.alpha = 1; this.world = null; this.noShadow = false; this.wind = 0;
  }
  add(n) { this.kids.push(n); return n; }
  update(parent) {
    const l = M.trs(this.p, this.r, this.s);
    this.world = parent ? M.mul(parent, l) : l;
    for (const k of this.kids) k.update(this.world);
  }
  collect(out) { if (!this.visible) return; if (this.mesh) out.push(this); for (const k of this.kids) k.collect(out); }
}

// ---------------------------------------------------------------- GL helper
class GLX {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 tidak tersedia');
    gl.getExtension('EXT_color_buffer_float');
    this.locs = new Map(); this.cacheG = new Map();
  }
  prog(vs, fs) {
    const gl = this.gl, mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) + '\n' + s.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n')); return o; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  U(p, name, v) {
    const gl = this.gl; let m = this.locs.get(p); if (!m) { m = {}; this.locs.set(p, m); }
    if (!(name in m)) m[name] = gl.getUniformLocation(p, name);
    const l = m[name]; if (l === null) return;
    if (typeof v === 'number') gl.uniform1f(l, v);
    else if (v && v.i !== undefined) gl.uniform1i(l, v.i);
    else if (v instanceof Float32Array) { if (v.length === 16) gl.uniformMatrix4fv(l, false, v); else if (v.length === 9) gl.uniformMatrix3fv(l, false, v); }
    else if (v.length === 2) gl.uniform2fv(l, v); else if (v.length === 3) gl.uniform3fv(l, v); else if (v.length === 4) gl.uniform4fv(l, v);
  }
  mesh(geo) {
    const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.v), gl.STATIC_DRAW);
    const F = 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE * F, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, STRIDE * F, 3 * F);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, STRIDE * F, 6 * F);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, STRIDE * F, 9 * F);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geo.i), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: geo.i.length, b: geo.bounds() };
  }
  cached(key, fn) { if (!this.cacheG.has(key)) this.cacheG.set(key, this.mesh(fn())); return this.cacheG.get(key); }
  texture(canvas, repeat = true) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    return t;
  }
}

// frustum culling dari matriks VP
function frustum(vp) {
  const r = (i) => [vp[i], vp[i + 4], vp[i + 8], vp[i + 12]], r0 = r(0), r1 = r(1), r2 = r(2), r3 = r(3), pl = [];
  const f = (a, b, s) => pl.push([a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2], a[3] + s * b[3]]);
  f(r3, r0, 1); f(r3, r0, -1); f(r3, r1, 1); f(r3, r1, -1); f(r3, r2, 1); f(r3, r2, -1);
  return pl.map(p => { const l = Math.hypot(p[0], p[1], p[2]); return [p[0] / l, p[1] / l, p[2] / l, p[3] / l]; });
}
function inFrustum(pl, c, r) { for (const p of pl) if (p[0] * c[0] + p[1] * c[1] + p[2] * c[2] + p[3] < -r) return false; return true; }
