'use strict';
// ============================================================================
// efek.js — efek dunia deterministik (fungsi waktu): parit, tanah beterbangan, kabut semprot,
// hujan ikan dari ember, karung pupuk, koin. Semua dihitung dari waktu scene -> aman dirender acak.
// ============================================================================
const _sm = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const _node = (gx, key, fn, o = {}) => Object.assign(new Node(gx.cached(key, fn)), o);
function charWorld(W, id, pt) { const c = W.chars[id]; if (!c) return null; return M.pt(c.root.world, pt); }

// ---- parit yang digali (tumbuh seiring waktu, atau langsung jadi bila selesai:true)
class ParitProp {
  constructor(gx, spec) {
    this.spec = spec; this.node = new Node(); this.extra = [];
    const mk = (k, fn, o) => { const n = _node(gx, k, fn, o); this.extra.push(n); return n; };
    this.soil = mk('pr_s', () => box(1, 1, 1), { tint: [.17, .10, .07] });
    this.water = mk('pr_w', () => box(1, 1, 1), { tint: [.2, .5, .6], emis: .18 });
    this.mound = [0, 1].map(i => mk('pr_m', () => sphere(1, 10, 7), { tint: [.46 - i * .04, .31, .19], outline: .004 }));
    this.mound2 = [0, 1].map(i => mk('pr_m', () => sphere(1, 10, 7), { tint: [.5, .35, .22], outline: .004 }));
    this.node.visible = false;
  }
  update(t, ts, W) {
    const s = this.spec, a = W.wx(s.x0), b = W.wx(s.x1), z = s.z ?? 0, y = W.levY, wd = s.lebar || .34;
    const p = s.selesai ? 1 : _sm((ts / W.dur - (s.mulai || 0)) / ((s.akhir || 1) - (s.mulai || 0)));
    const L = Math.max(.001, (b - a) * p), vis = L > .02;
    for (const n of this.extra) n.visible = vis; if (!vis) return;
    this.soil.p = [a + L / 2, y + .016, z]; this.soil.s = [L + .04, .018, wd + .06];
    this.water.p = [a + L / 2, y + .028, z]; this.water.s = [Math.max(.01, L - .08), .012, wd * .46];
    [-1, 1].forEach((sd, i) => { const mm = this.mound[i], m2 = this.mound2[i];
      mm.p = [a + L * .3, y + .02, z + sd * (wd / 2 + .06)]; mm.s = [Math.max(.03, L * .3), .10, .11]; m2.p = [a + L * .72, y + .02, z + sd * (wd / 2 + .05)]; m2.s = [Math.max(.03, L * .24), .08, .10]; });
  }
}

// ---- tanah beterbangan tiap ayunan cangkul
class TanahFx {
  constructor(gx, spec) { this.spec = spec; this.node = new Node(); this.node.visible = false; this.extra = []; this.cl = [];
    const R = rng(55); for (let i = 0; i < 6 * 10; i++) { const n = _node(gx, 'clod', () => sphere(1, 6, 5), { tint: [.3 + R() * .15, .2 + R() * .1, .12], outline: .003, noShadow: true }); this.extra.push(n); this.cl.push({ n, v: [(R() - .3) * 1.6, 1.6 + R() * 1.8, (R() - .5) * 1.6], s: .035 + R() * .045 }); } }
  update(t, ts, W) {
    const s = this.spec, c = W.chars[s.dari]; if (!c) return; const T = s.T || 1.15, st = s.strike || .50; ts = ts - (s.t0f || 0) * W.dur;
    const root = c.root, f = [Math.sin(root.r[1]), Math.cos(root.r[1])], sc = root.s[0], P0 = [root.p[0] + f[0] * .62 * sc, W.levY + .03, root.p[2] + f[1] * .62 * sc];
    const kmax = Math.floor(ts / T) + 1; this.cl.forEach((c2, i) => { c2.n.visible = false; });
    for (let j = 0; j < 6; j++) { const k = kmax - j, tk = (k + st) * T, age = ts - tk; if (k < 0 || age < 0 || age > .75) continue;
      for (let q = 0; q < 10; q++) { const c2 = this.cl[j * 10 + q]; c2.n.visible = true; const v = c2.v;
        c2.n.p = [P0[0] + v[0] * age, P0[1] + v[1] * age - 4.9 * age * age, P0[2] + v[2] * age]; if (c2.n.p[1] < W.levY) c2.n.visible = false; const sz = c2.s * (1 - age / .9); c2.n.s = [sz, sz, sz]; } }
  }
}

// ---- kabut semprotan
class KabutFx {
  constructor(gx, spec) { this.spec = spec; this.node = new Node(); this.node.visible = false; this.extra = []; this.ps = [];
    const R = rng(88); for (let i = 0; i < 34; i++) { const n = _node(gx, 'mist', () => sphere(1, 8, 6), { tint: [.86, .95, 1], emis: .7, noShadow: true, alpha: .5 }); this.extra.push(n); this.ps.push({ n, r: [R() - .5, R() - .5, R() - .5], d: R() }); } }
  update(t, ts, W) {
    const c = W.chars[this.spec.dari], info = W.info[this.spec.dari]; for (const p of this.ps) p.n.visible = false;
    if (!c || !info || !c.tools.semprotan || !c.tools.semprotan.visible) return;
    const w = c.tools.semprotan.world; if (!w) return; const o = M.pt(w, c.tools.semprotan.mouth), a = M.pt(w, [0, 1, 0]), z0 = M.pt(w, [0, 0, 0]);
    let d = V.norm(V.sub(a, z0)); const LT = .9, N = this.ps.length, vis = _sm(ts / .25);
    this.ps.forEach((p, i) => { const age = (((ts * 1) + i * LT / N) % LT), u = age / LT; p.n.visible = true;
      p.n.p = [o[0] + d[0] * 2.4 * age + p.r[0] * u * .6, o[1] + d[1] * 2.4 * age - 3.6 * age * age + p.r[1] * u * .3, o[2] + d[2] * 2.4 * age + p.r[2] * u * .6];
      const sc = (.02 + u * .06) * vis; p.n.s = [sc, sc, sc]; p.n.alpha = .55 * (1 - u) * vis; });
  }
}

// ---- hujan ikan: ikan ditumpahkan dari ember ke sawah (mode 'tuang'), atau melompat dari ember (mode 'pop')
class HujanIkanFx {
  constructor(gx, spec) { this.spec = spec; this.node = new Node(); this.node.visible = false; this.extra = []; this.fs = []; const n = spec.n || 12;
    const R = rng(66); for (let i = 0; i < n; i++) { const f = makeFish(gx, 5200 + i, [1, .42 + R() * .25, .12 + R() * .1]); const rp = makeRipple(gx); this.extra.push(f.root, rp); this.fs.push({ f, rp, tx: R(), tz: R(), sp: R() }); } }
  update(t, ts, W) {
    const s = this.spec, c = W.chars[s.dari]; for (const q of this.fs) { q.f.root.visible = false; q.rp.visible = false; }
    if (!c || !c.tools.ember || !c.tools.ember.visible || !c.tools.ember.world) return;
    const w = c.tools.ember.world, o = M.pt(w, c.tools.ember.mouth), n = this.fs.length, gap = s.gap || .14, cyc = n * gap, t0 = (s.mulai || 0) * W.dur;
    this.fs.forEach((q, i) => { const e = t0 + i * gap, tt = ts - e; if (tt < 0) return; const age = tt % cyc; const r = q.f.root;
      if (s.mode === 'pop') { const D = .7, u = age / D, ph = (i * 1.7) % cyc; if (age >= D) return; const h = 4 * u * (1 - u) * (.45 + q.sp * .35); r.visible = true; r.p = [o[0] + (q.tx - .5) * .35 * u, o[1] + h, o[2] + (q.tz - .5) * .2 * u]; r.r = [0, i * 2, (u - .5) * 3]; r.s = [1.1, 1.1, 1.1]; q.f.tail.r = [0, Math.sin(ts * 25 + i) * .7, 0]; return; }
      const D = .95, tgt = [o[0] + (q.tx * 1.5 - .1), W.waterY, (s.zMin ?? -1.7) - q.tz * 1.5];
      if (age < D) { const u = age / D, h = 1.0 + q.sp * .5; r.visible = true; r.p = [lerp(o[0], tgt[0], u), lerp(o[1], tgt[1], u * u) + 4 * h * u * (1 - u), lerp(o[2], tgt[2], u)]; r.r = [0, Math.atan2(-(tgt[2] - o[2]), tgt[0] - o[0]), (u - .5) * 3.2]; r.s = [1.4, 1.4, 1.4]; q.f.tail.r = [0, Math.sin(ts * 28 + i) * .7, 0]; }
      else if (age < D + .8) { const k = (age - D) / .8; q.rp.visible = true; q.rp.alpha = (1 - k) * .8; const sc = .1 + k * .6; q.rp.p = [tgt[0], W.waterY + .012, tgt[2]]; q.rp.s = [sc, 1, sc]; }
    });
  }
}

// ---- karung pupuk (diam di tanah), koin melayang dll. memakai tool builder
class KarungProp {
  constructor(gx, spec, i) { this.spec = spec; this.extra = []; const n = this.node = new Node(); const t = buildTool(gx, 'karung'); t.visible = true; n.add(t); }
  update(t, ts, W) { const s = this.spec; this.node.p = [W.wx(s.x), W.levY, s.z ?? .35]; const k = s.anim === 'muncul' ? Math.min(1, Math.max(0, (ts - (s.mulai || 0) * W.dur) / .35)) : 1; const sc = (s.skala || 1) * (1 + Math.sin(k * Math.PI) * .25) * k; this.node.s = [sc, sc, sc]; this.node.r = [0, s.rot ?? .3, s.miring || 0]; }
}

// ---- batas 1 hektare: tali kuning + patok yang menggaris persegi di sawah (digambar bertahap)
class HektarFx {
  constructor(gx, spec) {
    this.spec = spec; this.node = new Node(); this.node.visible = false; this.extra = []; const mk = (k, fn, o) => { const n = _node(gx, k, fn, o); this.extra.push(n); return n; };
    this.edges = [0, 1, 2, 3].map(() => mk('hk_e', () => box(1, 1, 1), { tint: [1, .86, .18], emis: .85, noShadow: true }));
    this.posts = [0, 1, 2, 3].map(() => { const p = mk('hk_p', () => cylinder(.35, .35, 5, 8), { tint: [.92, .2, .16], emis: .35, outline: .02 }); const f = mk('hk_f', () => box(2.2, 1.3, .12), { tint: [1, .9, .25], emis: .7, noShadow: true }); return { p, f }; });
  }
  update(t, ts, W) {
    const s = this.spec, u = _sm(ts / W.dur / (s.akhir || .85)), x0 = s.x0, x1 = s.x1, z0 = s.z0, z1 = s.z1, w = x1 - x0, d = z0 - z1, per = 2 * (w + d), drawn = u * per, y = .14, th = s.tebal || .7;
    const segs = [[x0, z0, 1, 0, w], [x1, z0, 0, -1, d], [x1, z1, -1, 0, w], [x0, z1, 0, 1, d]]; let off = 0;
    segs.forEach((sg, i) => { const L = Math.min(Math.max(drawn - off, 0), sg[4]); off += sg[4]; const e = this.edges[i]; e.visible = L > .05;
      const cx = sg[0] + sg[2] * L / 2, cz = sg[1] + sg[3] * L / 2; e.p = [cx, y, cz]; e.s = [Math.abs(sg[2]) * L + th * (sg[2] ? 0 : 1), .12, Math.abs(sg[3]) * L + th * (sg[3] ? 0 : 1)]; });
    const C = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], arr = [0, w, w + d, 2 * w + d];
    this.posts.forEach((q, i) => { const on = drawn >= arr[i] - .01; q.p.visible = q.f.visible = on; const k = on ? Math.min(1, (drawn - arr[i]) / 6 + .2) : 0; q.p.p = [C[i][0], 2.5 * k, C[i][1]]; q.p.s = [1, k, 1]; q.f.p = [C[i][0] + 1.2, 4.1 * k, C[i][1]]; q.f.s = [1, k, 1]; });
  }
}

// ---- kios pupuk: meja, atap terpal, papan nama "TOKO TANI / PUPUK", tumpukan karung
class KiosProp {
  constructor(gx, spec) {
    this.spec = spec; this.node = new Node(); this.extra = []; const n = this.node, mk = (k, fn, o = {}) => { const q = _node(gx, k, fn, o); n.add(q); return q; };
    mk('ks_t', () => box(1.7, .07, .75), { tint: [.62, .44, .28], outline: .004 }).p = [0, .86, 0];
    mk('ks_f', () => box(1.64, .62, .04), { tint: [.55, .38, .24] }).p = [0, .52, .36];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mk('ks_l', () => cylinder(.04, .04, .86, 6), { tint: [.4, .28, .18] }).p = [sx * .78, 0, sz * .33];
    for (const sx of [-1, 1]) mk('ks_p', () => cylinder(.04, .04, 2.1, 6), { tint: [.4, .28, .18] }).p = [sx * .85, 0, -.42];
    for (const sx of [-1, 1]) mk('ks_p2', () => cylinder(.04, .04, 1.8, 6), { tint: [.4, .28, .18] }).p = [sx * .85, 0, .45];
    const roof = mk('ks_r', () => box(2.1, .05, 1.2), { tint: [.2, .5, .38], outline: .004 }); roof.p = [0, 2.0, 0]; roof.r = [-.2, 0, 0];
    for (let i = 0; i < 5; i++) { const st = mk('ks_s', () => box(.2, .052, 1.2), { tint: [.95, .93, .85] }); st.p = [-.84 + i * .42, 2.001, 0]; st.r = [-.2, 0, 0]; }
    const cv = document.createElement('canvas'); cv.width = 384; cv.height = 128; const x = cv.getContext('2d'); x.translate(0, 128); x.scale(1, -1);
    x.fillStyle = '#2f6b3a'; x.fillRect(0, 0, 384, 128); x.fillStyle = '#ffe36a'; x.fillRect(0, 0, 384, 10); x.fillRect(0, 118, 384, 10);
    x.fillStyle = '#fff6d6'; x.font = 'bold 54px Poppins, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TOKO TANI', 192, 44); x.font = 'bold 40px Poppins, sans-serif'; x.fillStyle = '#ffe36a'; x.fillText('PUPUK', 192, 90);
    const sg = mk('ks_sg', () => box(1.5, .5, .04), { tint: [1, 1, 1], tex: gx.texture(cv, false), emis: .12 }); sg.p = [0, 2.28, .62]; sg.texScale = [1, 1];
    this.sacks = [[-.45, .90, -.05, .2], [.1, .90, .05, -.3], [-.2, 1.2, 0, .1]].map(([a, b, c, r]) => { const k = buildTool(gx, 'karung'); k.visible = true; k.p = [a, b, c]; k.r = [0, r, 0]; k.s = [.9, .9, .9]; n.add(k); return k; });
    [[1.25, .05, .5], [1.5, .05, .25], [1.38, .05, -.1], [1.32, .6, .2]].forEach(([a, b, c], i) => { const k = buildTool(gx, 'karung'); k.visible = true; k.p = [a, b - .02, c]; k.r = [0, i, 0]; k.s = [1, 1, 1]; n.add(k); });
  }
  update(t, ts, W) { const s = this.spec; this.node.p = [W.wx(s.x), W.levY, s.z ?? -.4]; this.node.r = [0, s.rot || 0, 0]; }
}
