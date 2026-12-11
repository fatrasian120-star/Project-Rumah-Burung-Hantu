'use strict';
// ============================================================================
// hewan.js — aset cerita "Rumah Burung Hantu":
//   hantu  : burung hantu putih (Tyto alba), diatur lewat kunci-frame {t, p:[x,y,z], mode, yaw}
//   tikus  : tikus sawah, kunci-frame {t, p:[x,z], mode: lari|makan|diam|kaget}
//   rubuha : tiang + rumah burung hantu (pintu, papan landasan, katrol & tali untuk mengerek)
// Semua fungsi waktu-murni (bisa dirender di frame mana pun). Koordinat x = pecahan layar (seperti aktor),
// y = tinggi dunia (meter), z = kedalaman (meter, negatif = ke arah sawah).
// ============================================================================
const sst = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const L3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

function kunciAt(ks, u) {
  let i = 0; while (i < ks.length - 2 && u > ks[i + 1].t) i++;
  const A = ks[i], B = ks[Math.min(i + 1, ks.length - 1)];
  return { A, B, i, k: B.t === A.t ? 1 : Math.min(1, Math.max(0, (u - A.t) / (B.t - A.t))) };
}
function catmull(p0, p1, p2, p3, k) {
  const o = [0, 0, 0];
  for (let j = 0; j < 3; j++) { const a = p0[j], b = p1[j], c = p2[j], d = p3[j];
    o[j] = .5 * ((2 * b) + (-a + c) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (-a + 3 * b - 3 * c + d) * k * k * k); }
  return o;
}
// posisi pada jalur kunci-frame; mode segmen menentukan kurva waktunya
function jalurPos(ks, u, W, toWorld) {
  const { A, B, i, k } = kunciAt(ks, u), m = A.mode || 'terbang';
  const kk = m === 'sambar' ? k * k : m === 'mendarat' ? 1 - (1 - k) * (1 - k) : m === 'hinggap' || m === 'makan' || m === 'diam' ? sst(k) : m === 'lari' ? k : k;
  const P = j => toWorld(ks[Math.max(0, Math.min(ks.length - 1, j))]);
  const p1 = P(i), p2 = P(i + 1);
  if (m === 'terbang' || m === 'meluncur') return catmull(P(i - 1), p1, p2, P(i + 2), kk);
  return L3(p1, p2, kk);
}

// ---------------------------------------------------------------- tikus
function makeTikus(gx, warna, terang) {
  const m = (k, fn) => gx.cached(k, fn), mk = (mesh, o) => Object.assign(new Node(mesh), o), OL = .006;
  const em = terang || 0, col = warna || [.47, .40, .35], pink = [.93, .66, .64], root = new Node(), body = root.add(new Node());
  const b = body.add(mk(m('tk_b', () => sphere(1, 14, 10)), { tint: col, emis: em, outline: OL })); b.s = [.20, .105, .10];
  const bl = body.add(mk(m('tk_bl', () => sphere(1, 12, 8)), { tint: [.78, .68, .6] })); bl.s = [.16, .06, .08]; bl.p = [.01, -.05, 0];
  const head = body.add(new Node()); head.p = [.19, .025, 0];
  const hd = head.add(mk(m('tk_h', () => sphere(1, 12, 9)), { tint: col, emis: em, outline: OL })); hd.s = [.095, .075, .07];
  const sn = head.add(mk(m('tk_sn', () => sphere(1, 10, 8)), { tint: [.78, .62, .56], emis: em })); sn.s = [.055, .04, .04]; sn.p = [.085, -.012, 0];
  const ns = head.add(mk(m('tk_ns', () => sphere(1, 6, 5)), { tint: pink })); ns.s = [.017, .015, .017]; ns.p = [.138, -.004, 0];
  for (const s of [-1, 1]) {
    const e = head.add(mk(m('tk_e', () => sphere(1, 8, 6)), { tint: [.03, .02, .03] })); e.s = [.016, .018, .014]; e.p = [.06, .03, s * .046];
    const eh = head.add(mk(m('tk_eh', () => sphere(1, 5, 4)), { tint: [1, 1, 1], emis: .7 })); eh.s = [.005, .005, .005]; eh.p = [.07, .038, s * .05];
    const ear = head.add(mk(m('tk_ear', () => sphere(1, 10, 8)), { tint: pink, emis: em, outline: OL })); ear.s = [.036, .048, .012]; ear.p = [-.015, .08, s * .05]; ear.r = [s * .4, 0, 0];
    const wk = head.add(mk(m('tk_wk', () => cylinder(.002, .002, .11, 4)), { tint: [.95, .95, .95] })); wk.r = [0, 0, -PI / 2 + s * .2]; wk.p = [.12, -.01, s * .02]; wk.s = [1, 1, 1];
  }
  const tail = body.add(new Node()); tail.p = [-.19, -.005, 0]; const tsg = [];
  let par = tail; for (let k = 0; k < 3; k++) { const sg = par.add(new Node()); sg.p = [k ? -.13 : 0, 0, 0];
    const cy = sg.add(mk(m('tk_t', () => cylinder(.008, .011, .14, 6)), { tint: pink })); cy.r = [0, 0, PI / 2]; cy.p = [0, 0, 0]; tsg.push(sg); par = sg; }
  const legs = [];
  for (const [x, z] of [[.11, -.07], [.11, .07], [-.10, -.075], [-.10, .075]]) {
    const lg = body.add(new Node()); lg.p = [x, -.07, z];
    const ft = lg.add(mk(m('tk_f', () => sphere(1, 7, 5)), { tint: pink })); ft.s = [.045, .02, .03]; ft.p = [.02, -.03, 0]; legs.push(lg); }
  return { root, body, head, tail: tsg, legs };
}

class TikusProp {
  constructor(gx, spec, i) { this.t = makeTikus(gx, spec.warna ? hex(spec.warna) : null, spec.terang || 0); this.node = this.t.root; this.spec = spec; this.extra = []; this.sc = (spec.skala || 1) * 1.7; }
  pos(u, W) { const s = this.spec; return jalurPos(s.kunci, u, W, k => [W.wx(k.p[0]), (s.y ?? W.levY) + (k.dy || 0), k.p[1]]); }
  update(t, ts, W) {
    const s = this.spec, u = ts / W.dur, T = this.t, ks = s.kunci, { A, B, k } = kunciAt(ks, u), mode = A.mode || 'diam';
    const p = this.pos(u, W), p2 = this.pos(Math.min(1, u + .01), W), p0 = this.pos(Math.max(0, u - .01), W);
    const vx = p2[0] - p0[0], vz = p2[2] - p0[2], sp = Math.hypot(vx, vz) / (.02 * W.dur);
    let yaw = A.yaw !== undefined ? A.yaw : (this._yaw ?? 0); if (sp > .05) yaw = Math.atan2(-vz, vx); this._yaw = yaw;
    if (A.yaw !== undefined && B.yaw !== undefined) yaw = lerp(A.yaw, B.yaw, sst(k));
    const hil = s.hilang !== undefined && u >= s.hilang, muncul = s.muncul === undefined || u >= s.muncul;
    this.node.visible = !hil && muncul;
    const run = mode === 'lari' && sp > .05, ph = ts * 16, eat = mode === 'makan';
    let y = p[1], pitch = 0, headDown = 0, shake = 0;
    if (run) { y += Math.abs(Math.sin(ph)) * .03; pitch = Math.sin(ph) * .06; }
    if (eat) { headDown = .55 + Math.sin(ts * 15) * .22; pitch = -.18; shake = Math.sin(ts * 15) * .01; }
    if (mode === 'diam') { headDown = Math.sin(ts * 1.6) * .12; }
    if (mode === 'kaget') { const kk = clamp((ts - A.t * W.dur) / .25); y += Math.sin(kk * PI) * .22; pitch = .5 * (1 - kk); }
    this.node.p = [p[0] + shake, y, p[2]]; this.node.r = [0, yaw, 0]; this.node.s = [this.sc, this.sc, this.sc];
    T.body.r = [0, 0, pitch]; T.head.r = [0, 0, -headDown];
    T.legs.forEach((lg, j) => { const q = run ? Math.sin(ph + (j % 2) * PI + (j > 1 ? PI * .5 : 0)) : 0; lg.r = [0, 0, q * .8]; lg.p[1] = -.07 + (run ? Math.max(0, q) * .025 : 0); });
    T.tail.forEach((sg, j) => { sg.r = [0, Math.sin(ts * (run ? 12 : 3) - j * 1.1) * (run ? .35 : .2), Math.sin(ts * 2 - j) * .08]; });
  }
}

// ---------------------------------------------------------------- burung hantu
function makeHantu(gx) {
  const m = (k, fn) => gx.cached(k, fn), mk = (mesh, o) => Object.assign(new Node(mesh), o), OL = .006;
  const cream = [1, .97, .88], tan = [.86, .66, .40], dark = [.30, .21, .14], root = new Node(), body = root.add(new Node());
  const tr = body.add(mk(m('ow_b', () => sphere(1, 16, 12)), { tint: cream, emis: .32, outline: OL })); tr.s = [.17, .25, .15];
  const bk = body.add(mk(m('ow_bk', () => sphere(1, 14, 10)), { tint: tan, outline: OL })); bk.s = [.15, .235, .135]; bk.p = [-.045, .015, 0];
  for (let i = 0; i < 6; i++) { const sp = body.add(mk(m('ow_sp', () => sphere(1, 6, 5)), { tint: dark })); sp.s = [.012, .012, .012]; sp.p = [.158, -.07 + (i % 3) * .07, (i < 3 ? -1 : 1) * .05]; }
  const head = body.add(new Node()); head.p = [.02, .265, 0];
  const sk = head.add(mk(m('ow_h', () => sphere(1, 16, 12)), { tint: cream, emis: .32, outline: OL })); sk.s = [.16, .15, .17];
  const eyes = [];
  for (const s of [-1, 1]) {
    const rim = head.add(mk(m('ow_rim', () => sphere(1, 12, 9)), { tint: [.66, .47, .27] })); rim.s = [.05, .13, .10]; rim.p = [.112, -.005, s * .074];
    const fd = head.add(mk(m('ow_fd', () => sphere(1, 12, 9)), { tint: [1, .985, .95], emis: .4 })); fd.s = [.05, .118, .088]; fd.p = [.126, -.005, s * .072];
    const e = head.add(new Node()); e.p = [.158, .02, s * .076]; eyes.push(e);
    const ey = e.add(mk(m('ow_e', () => sphere(1, 10, 8)), { tint: [.04, .03, .05] })); ey.s = [.037, .043, .04];
    const hl = e.add(mk(m('ow_hl', () => sphere(1, 6, 5)), { tint: [1, 1, 1], emis: .8 })); hl.s = [.011, .011, .011]; hl.p = [.027, .016, s * .006];
  }
  const bkk = head.add(mk(m('ow_bkk', () => cylinder(0, .03, .075, 8)), { tint: [.93, .84, .64], outline: .004 })); bkk.r = [0, 0, -PI / 2]; bkk.p = [.15, -.045, 0];
  const wings = [];
  for (const s of [-1, 1]) {
    const piv = body.add(new Node()); piv.p = [-.01, .11, s * .12];
    const w1 = piv.add(mk(m('ow_w', () => sphere(1, 14, 8)), { tint: tan, emis: .15, outline: OL })); w1.s = [.17, .022, .40]; w1.p = [-.02, 0, s * .36];
    const w2 = piv.add(mk(m('ow_w2', () => sphere(1, 12, 8)), { tint: cream, emis: .3 })); w2.s = [.15, .02, .30]; w2.p = [-.025, -.016, s * .33];
    const tp = piv.add(mk(m('ow_wt', () => sphere(1, 10, 6)), { tint: dark })); tp.s = [.12, .018, .09]; tp.p = [-.05, 0, s * .72];
    for (let k = 0; k < 3; k++) { const f = piv.add(mk(m('ow_wf', () => sphere(1, 6, 5)), { tint: [.7, .5, .3] })); f.s = [.04, .012, .05]; f.p = [-.08, .01, s * (.5 + k * .1)]; }
    wings.push({ piv, s });
  }
  const tail = body.add(mk(m('ow_tl', () => box(.03, .2, .15)), { tint: [.9, .78, .55], outline: OL })); tail.p = [-.01, -.33, 0];
  const legs = [];
  for (const s of [-1, 1]) { const lg = body.add(new Node()); lg.p = [.03, -.22, s * .06];
    const sh = lg.add(mk(m('ow_lg', () => cylinder(.017, .017, .11, 6)), { tint: [.98, .9, .75] })); sh.p = [0, -.11, 0];
    for (const z of [-.025, 0, .025]) { const tz = lg.add(mk(m('ow_tz', () => box(.075, .014, .014)), { tint: [.2, .15, .12] })); tz.p = [.035, -.115, z]; }
    legs.push(lg); }
  const grab = makeTikus(gx); grab.root.s = [.9, .9, .9]; grab.root.p = [.12, -.36, 0]; grab.root.r = [0, 0, -1.3]; grab.root.visible = false; body.add(grab.root);
  return { root, body, head, wings, tail, legs, eyes, grab };
}

class HantuProp {
  constructor(gx, spec, i) { this.o = makeHantu(gx); this.node = this.o.root; this.spec = spec; this.extra = []; this.sc = (spec.skala || 1) * 1.25; this.i = i; }
  pos(u, W) { return jalurPos(this.spec.kunci, u, W, k => [W.wx(k.p[0]), k.p[1], k.p[2]]); }
  update(t, ts, W) {
    const s = this.spec, o = this.o, u = ts / W.dur, ks = s.kunci, { A, B, k } = kunciAt(ks, u), mode = A.mode || 'terbang';
    const p = this.pos(u, W), pa = this.pos(Math.max(0, u - .012), W), pb = this.pos(Math.min(1, u + .012), W);
    const dx = pb[0] - pa[0], dy = pb[1] - pa[1], dz = pb[2] - pa[2], hs = Math.hypot(dx, dz), sp = hs / (.024 * W.dur);
    this.node.visible = u >= (s.muncul ?? 0) && u <= (s.lenyap ?? 2);
    let yaw = A.yaw ?? this._yaw ?? 0; if (A.yaw !== undefined && B.yaw !== undefined) yaw = lerp(A.yaw, B.yaw, sst(k)); else if (hs > .0008) yaw = Math.atan2(-dz, dx); this._yaw = yaw;
    const fly = mode === 'terbang' || mode === 'meluncur' || mode === 'sambar' || mode === 'mendarat';
    let flight = fly ? 1 : 0; if (mode === 'hinggap' && B.mode && B.mode !== 'hinggap' && k > .7) flight = sst((k - .7) / .3) * .0;   // lepas landas: segmen berikut
    if (mode === 'mendarat') flight = 1 - sst((k - .55) / .45);
    if ((mode === 'hinggap' || mode === 'diam') && (B.mode === 'terbang' || B.mode === 'meluncur' || B.mode === 'sambar')) flight = sst((k - .55) / .45);
    const pitchV = Math.max(-.9, Math.min(.9, Math.atan2(dy, Math.max(hs, .002))));
    // tubuh: tegak saat hinggap, mendatar saat terbang
    const tilt = -1.2 * flight + pitchV * flight * .8 + (mode === 'sambar' ? -.45 * flight : 0);
    o.body.r = [0, 0, tilt]; o.head.r = [0, 0, -tilt * .92];
    // sayap
    let flap = 0, base = .12, fold = 1 - flight;
    if (mode === 'terbang') { flap = Math.sin(ts * PI * 2 * (s.kepak ?? 2.6)) * .85; base = .2; }
    else if (mode === 'meluncur') { flap = Math.sin(ts * 1.5) * .06; base = .18; }
    else if (mode === 'sambar') { flap = .15; base = .55; }
    else if (mode === 'mendarat') { flap = Math.sin(ts * PI * 2 * 4.2) * 1.0 * (1 - sst((k - .6) / .4)); base = .25; }
    else if (B.mode && (B.mode === 'terbang') && k > .55) { flap = Math.sin(ts * PI * 2 * 3.4) * .9 * sst((k - .55) / .2); base = .2; }
    o.wings.forEach(w => { const sc = lerp(1, .17, Math.min(1, fold)); w.piv.s = [1, 1, sc]; w.piv.r = [-w.s * (base + flap) * (1 - fold * .6), fold * -w.s * .05, 0]; });
    // kaki
    const legF = mode === 'sambar' ? 1.15 : mode === 'mendarat' ? .9 * (1 - sst((k - .8) / .2)) : flight ? -.3 : 0;
    o.legs.forEach(l => { l.r = [0, 0, legF]; });
    // kepala: menoleh / mengikuti arah / berputar 135°
    let hy = 0; const hh = s.kepala;
    if (hh) { const kk = kunciAt(hh.map(q => ({ t: q.t })), u); const q0 = hh[kk.i], q1 = hh[Math.min(kk.i + 1, hh.length - 1)]; hy = lerp(q0.y, q1.y, sst(kk.k)); }
    else if (!flight) hy = Math.sin(ts * .8 + this.i) * .35;
    o.head.r[1] = hy;
    // kedip
    const bl = (ts * .45 + this.i * .3) % 1 < .04 ? .15 : 1; o.eyes.forEach(e => { e.s = [1, bl, 1]; });
    // mangsa di cakar
    o.grab.root.visible = s.bawa !== undefined && u >= s.bawa;
    const hov = flight ? Math.sin(ts * 3) * .03 : 0;
    this.node.p = [p[0], p[1] + hov, p[2]]; this.node.r = [0, yaw, 0]; this.node.s = [this.sc, this.sc, this.sc];
  }
}

// ---------------------------------------------------------------- rubuha (rumah burung hantu) + katrol
function rubuhaBox(gx) {
  const m = (k, fn) => gx.cached(k, fn), mk = (mesh, o) => Object.assign(new Node(mesh), o), OL = .006, g = new Node();
  const wood = [.72, .53, .33], dk = [.55, .38, .22];
  g.add(mk(m('rb_b', () => box(.74, .56, .58)), { tint: wood, outline: OL })).p = [0, .0, 0];
  for (const s of [-1, 1]) { const rf = g.add(mk(m('rb_r', () => box(.50, .045, .72)), { tint: dk, outline: OL })); rf.p = [s * .22, .36, 0]; rf.r = [0, 0, -s * .55]; }
  const rd = g.add(mk(m('rb_rd', () => box(.04, .05, .74)), { tint: [.45, .30, .18] })); rd.p = [0, .47, 0];
  g.add(mk(m('rb_df', () => box(.24, .27, .02)), { tint: [.42, .28, .17], outline: .004 })).p = [0, .06, .295];
  g.add(mk(m('rb_d', () => box(.17, .21, .03)), { tint: [.04, .03, .03] })).p = [0, .06, .305];
  g.add(mk(m('rb_p', () => box(.46, .04, .22)), { tint: [.62, .45, .27], outline: OL })).p = [0, -.12, .39];
  for (const s of [-1, 1]) g.add(mk(m('rb_bk', () => box(.03, .05, .17)), { tint: dk })).p = [s * .2, -.09, .33];
  for (const s of [-1, 1]) g.add(mk(m('rb_v', () => box(.1, .02, .015)), { tint: [.18, .13, .1] })).p = [s * .24, .14, .295];
  return g;
}
class RubuhaProp {
  constructor(gx, spec, i) {
    const m = (k, fn) => gx.cached(k, fn), mk = (mesh, o) => Object.assign(new Node(mesh), o), n = this.node = new Node(); this.spec = spec; this.extra = []; this.H = spec.tinggi || 3.3;
    n.add(mk(m('rb_ft', () => cylinder(.2, .25, .16, 10)), { tint: [.62, .62, .64], outline: .006 }));
    n.add(mk(m('rb_pl' + this.H, () => cylinder(.07, .09, this.H, 10)), { tint: [.50, .38, .27], outline: .006 }));
    for (let k = 1; k < 7; k++) { const bd = n.add(mk(m('rb_bd', () => box(.2, .035, .1)), { tint: [.36, .26, .18] })); bd.p = [0, k * this.H / 7, .02]; }
    this.kotak = n.add(rubuhaBox(gx));
    if (spec.tali) {
      const rope = () => n.add(mk(m('rb_rope', () => cylinder(.012, .012, 1, 5)), { tint: [.88, .78, .52] }));
      this.rA = rope(); this.rC = rope(); this.rD = rope(); this.rE = rope();
      this.arm = n.add(mk(m('rb_arm', () => box(1, .05, .06)), { tint: [.4, .28, .18], outline: .005 }));
      this.wh = n.add(mk(m('rb_wh', () => cylinder(.06, .06, .05, 12)), { tint: [.3, .3, .34], outline: .004 })); this.wh.r = [PI / 2, 0, 0];
    }
  }
  seg(nd, a, b, z) { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.max(.001, Math.hypot(dx, dy)); nd.p = [a[0], a[1], z]; nd.s = [1, L, 1]; nd.r = [0, 0, Math.atan2(-dx, dy)]; }
  update(t, ts, W) {
    const s = this.spec, H = this.H, n = this.node, u = ts / W.dur, px = W.wx(s.x), pz = s.z ?? -.4; n.p = [px, W.levY, pz];
    let by = H + .28; const nk = s.naik;   // kotak naik tiap tarikan (fase tarik 0..0.55 siklus), sama persis dengan gerak tangan di pose 'tarik'
    if (nk) { const T = nk.T || 1.1, c = ts / T, ci = Math.floor(c), fr = c - ci, tot = nk.n || 4;
      const prog = ci >= tot ? 1 : (ci + sst(fr / .55)) / tot; by = lerp(nk.y0 ?? .5, H + .28, prog); }
    const moving = nk && by < H + .27;
    this.kotak.p = [0, by + (moving ? Math.sin(ts * 2.3) * .025 : 0), 0]; this.kotak.r = [0, 0, moving ? Math.sin(ts * 2.1) * .03 : 0];
    if (!s.tali) return;
    const ch = typeof CHARS !== 'undefined' ? CHARS[s.tali.dari || 'hero'] : null, hR = ch && ch.handWorld(0), hL = ch && ch.handWorld(1), top = H + .14;
    const lepas = s.tali.lepas !== undefined && u >= s.tali.lepas;
    if (lepas && this._mx !== undefined) {   // tali dilepas: menggantung bebas dari katrol (bergoyang pelan)
      [this.rA, this.rC, this.arm, this.wh].forEach(o => { o.visible = true; }); this.rD.visible = this.rE.visible = false;
      this.arm.s = [Math.hypot(this._mx, this._zz) + .12, 1, 1]; this.arm.p = [this._mx / 2, top, this._zz / 2]; this.arm.r = [0, Math.atan2(-this._zz, this._mx), 0]; this.wh.p = [this._mx, top, this._zz];
      this.rA.p = [0, by + .3, 0]; this.rA.s = [1, Math.max(.02, top - (by + .3)), 1]; this.rA.r = [0, 0, 0];
      this.seg(this.rC, [this._mx, top], [this._mx + Math.sin(ts * 1.7) * .05, top - 1.5], this._zz); return;
    }
    const vis = !!(hR && hL);
    [this.rA, this.rC, this.rD, this.rE, this.arm, this.wh].forEach(o => { o.visible = vis; }); if (!vis) return;
    const lp = h => [h[0] - px, h[1] - W.levY, h[2] - pz]; let a = lp(hR), b = lp(hL); if (a[1] < b[1]) [a, b] = [b, a];   // a = tangan atas
    const mx = (a[0] + b[0]) / 2, zz = (a[2] + b[2]) / 2, ln = Math.hypot(mx, zz) + .12; this._mx = mx; this._zz = zz;
    this.arm.s = [ln, 1, 1]; this.arm.p = [mx / 2, top, zz / 2]; this.arm.r = [0, Math.atan2(-zz, mx), 0]; this.wh.p = [mx, top, zz];
    this.rA.p = [0, by + .3, 0]; this.rA.s = [1, Math.max(.02, top - (by + .3)), 1]; this.rA.r = [0, 0, 0];
    this.seg(this.rC, [mx, top], [a[0] + .0, a[1] + .02], zz);
    this.seg(this.rD, [a[0], a[1] + .02], [b[0], b[1] + .02], zz);
    const sway = Math.sin(ts * 3.1) * .05; this.seg(this.rE, [b[0], b[1] + .02], [b[0] + sway, b[1] - .55], zz);
  }
}
