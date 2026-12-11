'use strict';
// ============================================================================
// char.js — karakter 3D bergaya kartun (cel-shaded) dari primitif, lengkap dengan pose
// ============================================================================
function batikTex(c1, c2, c3) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
  x.fillStyle = c1; x.fillRect(0, 0, 128, 128); x.lineWidth = 1.6;
  for (let gy = 0; gy < 2; gy++) for (let gx = 0; gx < 2; gx++) {
    const cx = gx * 64 + 32, cy = gy * 64 + 32;
    for (let k = 0; k < 4; k++) { x.save(); x.translate(cx, cy); x.rotate(k * Math.PI / 2); x.beginPath(); x.ellipse(0, -15, 9.5, 16, 0, 0, 7); x.fillStyle = c2; x.fill(); x.strokeStyle = c3; x.stroke();
      x.beginPath(); x.ellipse(0, -15, 4, 8, 0, 0, 7); x.fillStyle = c1; x.fill(); x.restore(); }
    x.beginPath(); x.arc(cx, cy, 3.2, 0, 7); x.fillStyle = c3; x.fill();
    x.fillStyle = c3; for (const [ax, ay] of [[0, 0], [64, 0], [0, 64], [64, 64]]) { x.beginPath(); x.arc(gx * 64 + ax * 0 + (gx ? 0 : 0) + (ax ? 64 : 0) % 128, gy * 64 + (ay ? 64 : 0) % 128, 1.6, 0, 7); x.fill(); }
  }
  return cv;
}
function plaidTex(c1, c2) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
  x.fillStyle = c1; x.fillRect(0, 0, 64, 64); x.fillStyle = c2; x.globalAlpha = .55;
  for (const p of [8, 40]) { x.fillRect(p, 0, 12, 64); x.fillRect(0, p, 64, 12); } x.globalAlpha = 1; return cv;
}
const POSE0 = { bob: 0, jump: 0, lean: 0, hx: 0, hy: 0, hz: 0, eye: 1, happy: 0, pup: 1, browL: 0, browR: 0, browA: 0, mo: 0, mw: 1, smile: .45, smirk: 0,
  kL: 0, kR: 0, aLx: .06, aLz: .10, aLe: -.12, aRx: .06, aRz: .10, aRe: -.12, lL: 0, lR: 0, lookx: 0, looky: 0, shake: 0, step: 0 };
function poseOf(act, t, mt, ph) {
  const P = Object.assign({}, POSE0), s = Math.sin, ab = Math.abs;
  P.bob = s(t * 2.1) * .006; P.hy = s(t * .9) * .05;
  switch (act) {
    case 'bicara': P.mo = (.25 + .5 * ab(s(t * 12.5))) * (.55 + .45 * s(t * 3.1)); P.hx = s(t * 5) * .04; P.hy = s(t * 2.2) * .14; P.smile = .25;
      P.aRx = -1.15 + s(t * 3) * .28; P.aRe = -1.05 + s(t * 6) * .2; P.aRz = .42; P.browL = .15 * s(t * 4); P.browR = .25 * s(t * 4 + 1); break;
    case 'jalan': { const g = ph === undefined ? t * 4 : ph; P.lL = s(g) * .46; P.lR = -P.lL; P.aLx = -P.lR * .55; P.aRx = P.lR * .55 * -1; P.bob = ab(s(g)) * .03; } P.smile = .5; P.step = 1; break;
    case 'tertawa': P.hx = -.22; P.hz = s(t * 19) * .045; P.bob = ab(s(t * 13)) * .035; P.happy = 1; P.mo = .6 + .1 * s(t * 13); P.mw = 1.05; P.smile = 1;
      P.aLx = -.95; P.aLe = -1.05; P.aLz = -.05; P.aRx = -.95; P.aRe = -1.05; P.aRz = -.05; P.lean = -.1; P.shake = s(t * 34) * .01; break;
    case 'tunjuk': P.aRx = -1.6; P.aRz = .22; P.aRe = -.05; P.mo = .3 * ab(s(t * 10)); P.browL = .3; P.browR = .45; P.hy = .2; P.smile = .1; break;
    case 'kaget': { const k = clamp(mt / .5); P.jump = Math.max(0, s(k * PI)) * .26; P.eye = 1.45; P.pup = .55; P.mo = .85; P.mw = .65; P.smile = -.25; P.browL = 1; P.browR = 1;
      P.aLx = -2.35; P.aLz = .75; P.aLe = -.2; P.aRx = -2.35; P.aRz = .75; P.aRe = -.2; P.lean = -.14; P.hx = -.1; P.shake = s(t * 40) * .008; break; }
    case 'pikir': P.aRx = -2.05; P.aRe = -1.95; P.aRz = .05; P.aLx = -.95; P.aLe = -1.35; P.aLz = -.25; P.hz = .13; P.lookx = .5; P.looky = .5; P.browR = .55; P.browL = -.1; P.smile = 0; P.hy = .25; break;
    case 'sombong': P.aLx = -.85; P.aLz = -.75; P.aLe = -2.0; P.aRx = -.85; P.aRz = -.75; P.aRe = -2.0; P.hx = -.16; P.eye = .52; P.browL = -.35; P.browR = -.35; P.smile = .2; P.smirk = .6; P.lean = -.07; P.hy = s(t * 1.2) * .06; break;
    case 'senang': P.jump = ab(s(t * 7)) * .17; P.aLx = -2.7; P.aLz = .5; P.aRx = -2.7; P.aRz = .5; P.aLe = -.1; P.aRe = -.1; P.happy = 1; P.mo = .65; P.mw = 1.2; P.smile = 1; P.hx = -.08; break;
    case 'sedih': P.hx = .28; P.browA = -.7; P.smile = -.9; P.eye = .8; P.lean = .06; P.aLx = .02; P.aRx = .02; break;
    default: if (typeof EXTRA !== 'undefined' && EXTRA[act]) EXTRA[act](P, t, mt);
  }
  return P;
}
function lerpPose(a, b, k) { const o = {}; for (const key in a) if (typeof a[key] === 'number') o[key] = lerp(a[key], b[key], k);
  for (const key of ['tool', 'hand', 'spray', 'pour', 'lift']) { const v = k > .5 ? b[key] : a[key]; if (v !== undefined) o[key] = v; } return o; }

class Char {
  constructor(gx, spec, id) {
    this.gx = gx; this.spec = spec; this.id = id; const sp = spec;
    const skin = hex(sp.kulit || '#efbf8f'), shirt = hex(sp.warna || '#3d5a98'), pants = hex(sp.celana || '#2d2f45'), hair = hex(sp.rambut || '#1c1722');
    const W1 = [1, 1, 1], ink = [.1, .08, .12];
    const m = (k, fn) => gx.cached(k, fn);
    const mk = (mesh, o = {}) => { const n = new Node(mesh); Object.assign(n, o); if (o.p) n.p = o.p; return n; };
    const tint = c => ({ tint: c });
    this.root = new Node(); const rig = this.rig = this.root.add(new Node());
    const OL = .0075; // tebal outline
    // --- kaki
    this.legs = [];
    for (const sx of [-1, 1]) {
      const piv = rig.add(new Node()); piv.p = [sx * .085, .80, 0];
      const thigh = piv.add(mk(m('thigh', () => capsule(.058, .27, 12)), { tint: pants, outline: OL })); thigh.p = [0, -.19, 0];
      const kn = piv.add(new Node()); kn.p = [0, -.38, 0]; (this.knees = this.knees || []).push(kn);
      const shc = kn.add(mk(m('shinc', () => capsule(.054, .25, 12)), { tint: pants, outline: OL })); shc.p = [0, -.18, 0];
      if (sp.sarung) { const shin = kn.add(mk(m('shin', () => capsule(.05, .06, 10)), { tint: skin, outline: OL })); shin.p = [0, -.28, 0]; }
      const shoe = kn.add(mk(m('shoe', () => sphere(1, 12, 8)), { tint: [.16, .12, .12], outline: OL })); shoe.p = [0, -.375, .04]; shoe.s = [.07, .042, .125];
      this.legs.push(piv);
    }
    // --- sarung / rok
    if (sp.sarung) {
      const key = 'skirt'; const sk = rig.add(mk(m(key, () => lathe([[.2, -.62, .96, -.2], [.19, -.3, .99, -.1], [.165, 0, 1, 0]], 24)), { tint: [1, 1, 1], outline: OL }));
      sk.p = [0, .80, 0]; sk.s = [1, 1, .92]; sk.texScale = [3, 1.6]; sk.tex = Char.texFor(gx, 'batik:' + (sp.sarung === true ? 'coklat' : sp.sarung)); this.skirt = sk;
      const belt = rig.add(mk(m('belt', () => cylinder(.178, .182, .06, 20)), { tint: [.12, .1, .13] })); belt.p = [0, .78, 0]; belt.s = [1, 1, .92];
    }
    // --- badan
    const tp = this.tp = rig.add(new Node()); tp.p = [0, .80, 0];
    const torso = tp.add(mk(m('torso', () => capsule(.168, .16, 18)), { tint: shirt, outline: OL })); torso.p = [0, .26, 0]; torso.s = [1.02, 1, .80];
    if (sp.kemeja === 'batik') { torso.tex = Char.texFor(gx, 'batik:biru'); torso.texScale = [3, 1.5]; }
    if (sp.kemeja === 'kotak') { torso.tex = Char.texFor(gx, 'kotak:' + sp.warna); torso.texScale = [3, 2]; }
    if (!sp.sarung) { const hip = tp.add(mk(m('hip', () => capsule(.16, .06, 16)), { tint: pants, outline: OL })); hip.p = [0, .01, 0]; hip.s = [1, 1, .84]; }
    if (sp.jaket) { // kerah V putih + kancing
      const v = tp.add(mk(m('vneck', () => box(.11, .30, .02)), { tint: [.95, .95, .96] })); v.p = [0, .36, .132]; v.s = [1, 1, 1];
      for (let i = 0; i < 3; i++) { const b = tp.add(mk(m('btn', () => sphere(.014, 8, 6)), { tint: [.9, .8, .4] })); b.p = [0, .12 - i * .09, .138]; }
      for (const sx of [-1, 1]) { const lap = tp.add(mk(m('lapel', () => box(.04, .26, .02)), { tint: shirt })); lap.p = [sx * .065, .37, .138]; lap.r = [0, 0, sx * -.28]; }
    }
    const neck = tp.add(mk(m('neck', () => cylinder(.052, .058, .12, 12)), { tint: skin })); neck.p = [0, .50, 0];
    // --- lengan
    this.arms = [];
    for (const sx of [-1, 1]) {
      const sh = tp.add(new Node()); sh.p = [sx * .205, .475, 0];
      sh.add(mk(m('shoulder', () => sphere(.058, 12, 8)), { tint: shirt, outline: OL }));
      const up = sh.add(mk(m('uparm', () => capsule(.046, .17, 12)), { tint: shirt, outline: OL })); up.p = [0, -.135, 0];
      const el = sh.add(new Node()); el.p = [0, -.27, 0];
      const fa = el.add(mk(m('forearm', () => capsule(.039, .15, 12)), { tint: sp.lengan === 'panjang' ? shirt : skin, outline: OL })); fa.p = [0, -.12, 0];
      const hd = el.add(mk(m('hand', () => sphere(.053, 12, 9)), { tint: skin, outline: OL })); hd.p = [0, -.265, 0];
      for (let f = 0; f < 4; f++) { const fg = el.add(mk(m('finger', () => capsule(.0115, .034, 8)), { tint: skin, outline: OL * .6 })); fg.p = [(f - 1.5) * .02, -.318 - (f === 1 || f === 2 ? .008 : 0), .016]; }
      const th = el.add(mk(m('thumb', () => sphere(.024, 8, 6)), { tint: skin })); th.p = [sx * -.03, -.26, .035];
      this.arms.push({ sh, el, hd });
    }
    // --- kepala
    const hp = this.hp = tp.add(new Node()); hp.p = [0, .62, 0];
    const head = hp.add(new Node()); head.p = [0, .20, 0]; this.head = head;
    head.add(mk(m('head', () => sphere(.24, 28, 20)), { tint: skin, outline: OL * 1.1, emis: .16 })).s = [1, 1.0, .97];
    for (const sx of [-1, 1]) {
      const ear = head.add(mk(m('ear', () => sphere(.05, 10, 8)), { tint: mixc(skin, [.9, .5, .45], .1), outline: OL })); ear.p = [sx * .238, -.005, -.01]; ear.s = [.5, 1, .8];
      const ch = head.add(mk(m('cheek', () => sphere(1, 10, 8)), { tint: [1, .58, .56], emis: .15 })); ch.p = [sx * .142, -.052, .178]; ch.s = [.042, .026, .016];
    }
    const nose = head.add(mk(m('nose', () => sphere(.03, 10, 8)), { tint: mixc(skin, [.85, .5, .4], .12), outline: OL * .6 })); nose.p = [0, -.025, .228]; nose.s = [1, .85, .9];
    // mata
    this.eyes = [];
    for (const sx of [-1, 1]) {
      const g = head.add(new Node()); g.p = [sx * .088, .035, .2];
      const scl = g.add(mk(m('sclera', () => sphere(1, 16, 12)), { tint: [1, 1, 1], outline: OL * .5 })); scl.s = [.05, .058, .032];
      const pup = g.add(mk(m('pupil', () => sphere(1, 12, 10)), { tint: [.08, .06, .1] })); pup.p = [0, 0, .02]; pup.s = [.032, .038, .018];
      const hl = g.add(mk(m('glint', () => sphere(1, 8, 6)), { tint: [1, 1, 1], emis: 1 })); hl.p = [.011, .014, .036]; hl.s = [.011, .011, .006];
      const arcUp = g.add(mk(m('arcUp', () => arcTube(.05, .0075, .3 * PI, .7 * PI, 14, 5)), { tint: ink })); arcUp.p = [0, -.045, .04];
      const arcDn = g.add(mk(m('arcDn', () => arcTube(.05, .0065, 1.32 * PI, 1.68 * PI, 14, 5)), { tint: ink })); arcDn.p = [0, .035, .04];
      const brow = head.add(mk(m('brow', () => capsule(.0115, .05, 8)), { tint: mixc(hair, [.25, .14, .1], .55), outline: OL * .5 })); brow.p = [sx * .088, .108, .2]; brow.r = [0, 0, PI / 2];
      this.eyes.push({ g, scl, pup, hl, arcUp, arcDn, brow, sx });
    }
    // mulut
    const mouth = head.add(new Node()); mouth.p = [0, -.098, .208]; this.mouth = mouth;
    this.mSmile = mouth.add(mk(m('mSmile', () => arcTube(.05, .0072, 1.17 * PI, 1.83 * PI, 16, 5)), { tint: ink })); this.mSmile.p = [0, .035, .0];
    const mo = this.mOpen = mouth.add(new Node());
    mo.add(mk(m('mCav', () => sphere(1, 16, 10)), { tint: [.30, .04, .07] })).s = [.05, .05, .018];
    const tongue = mo.add(mk(m('tongue', () => sphere(1, 10, 8)), { tint: [.9, .38, .45] })); tongue.p = [0, -.012, .006]; tongue.s = [.03, .016, .012]; this.tongue = tongue;
    const teeth = mo.add(mk(m('teeth', () => box(1, 1, 1)), { tint: [1, 1, .97], emis: .3 })); teeth.p = [0, .019, .012]; teeth.s = [.07, .012, .006]; this.teeth = teeth;
    // kacamata
    if (sp.kacamata) {
      for (const sx of [-1, 1]) {
        const r = head.add(mk(m('frame', () => arcTube(.058, .0085, 0, 2 * PI, 28, 6)), { tint: [.07, .06, .08], outline: OL * .5 })); r.p = [sx * .088, .035, .236];
        const lens = head.add(mk(m('lens', () => disc(.056, 20)), { tint: [.8, .9, 1], alpha: .16, emis: .5, noShadow: true })); lens.p = [sx * .088, .035, .238]; lens.r = [PI / 2, 0, 0];
        const tm = head.add(mk(m('temple', () => box(.009, .009, .24)), { tint: [.07, .06, .08] })); tm.p = [sx * .17, .04, .112]; tm.r = [0, sx * .12, 0];
      }
      const br = head.add(mk(m('bridge', () => box(.04, .009, .009)), { tint: [.07, .06, .08] })); br.p = [0, .045, .24];
    }
    // jenggot & kumis
    if (sp.jenggot) {
      const b = head.add(mk(m('beard', () => sphere(1, 18, 12)), { tint: [.93, .93, .96], outline: OL })); b.p = [0, -.185, .09]; b.s = [.14, .088, .125];
      for (const sx of [-1, 1]) { const mu = head.add(mk(m('mustache', () => capsule(.012, .05, 8)), { tint: [.93, .93, .96] })); mu.p = [sx * .032, -.063, .222]; mu.r = [0, 0, sx * 1.15]; }
    } else if (sp.kumis) {
      for (const sx of [-1, 1]) { const mu = head.add(mk(m('mustacheD', () => capsule(.012, .05, 8)), { tint: hair })); mu.p = [sx * .032, -.063, .222]; mu.r = [0, 0, sx * 1.15]; }
    }
    // rambut
    const hs = sp.gayaRambut || 'pendek';
    if (hs !== 'botak' && sp.topi !== 'kerudung' && sp.topi !== 'peci') {
      const dome = m('hairdome', () => { const p = []; for (let i = 0; i <= 10; i++) { const f = PI / 2 - (PI * .56) * i / 10; p.push([Math.cos(f) * .258, Math.sin(f) * .258, Math.cos(f), Math.sin(f)]); } return lathe(p.reverse(), 24); });
      const h = head.add(mk(dome, { tint: hair, outline: OL })); h.p = [0, .0, -.03]; h.r = [-.78, 0, 0]; h.s = [1, 1, 1.02];
      if (hs === 'jambul') for (let i = 0; i < 6; i++) { const c = head.add(mk(m('spike', () => cylinder(0, .05, .13, 8)), { tint: hair, outline: OL * .7 })); const a = -.7 + i * .28; c.p = [Math.sin(a) * .13, .225, .08 + Math.cos(a) * .02]; c.r = [-.6, 0, -a * .6]; }
      if (hs === 'rapi') { const f = head.add(mk(m('fringe', () => sphere(1, 14, 10)), { tint: hair, outline: OL * .7 })); f.p = [.05, .185, .12]; f.s = [.17, .06, .1]; f.r = [.3, 0, -.25]; }
    }
    if (sp.topi === 'peci') {
      const pc = head.add(mk(m('peci', () => lathe([[.134, 0, 1, 0], [.126, .115, 1, .08], [.12, .125, .2, 1], [0, .125, 0, 1]], 24)), { tint: [.09, .08, .11], outline: OL })); pc.p = [0, .165, .012]; pc.r = [-.13, 0, 0];
      const pb = head.add(mk(m('peciband', () => cylinder(.136, .136, .014, 24)), { tint: [.2, .18, .22] })); pb.p = [0, .172, .012]; pb.r = [-.13, 0, 0];
    } else if (sp.topi === 'caping') {
      const prof = [[.44, -.02, .35, .45, [.78, .6, .32]], [.40, 0, .3, .5, [.9, .74, .42]], [.30, .055, .3, .95, [.82, .66, .36]], [.20, .105, .3, .95, [.92, .76, .44]], [.1, .145, .3, .95, [.84, .68, .38]], [0, .17, 0, 1, [.92, .78, .46]]];
      const cp = head.add(mk(m('caping', () => lathe(prof, 30)), { tint: sp.warna_topi ? hex(sp.warna_topi) : [1, 1, 1], outline: OL })); cp.p = [0, .165, -.01]; cp.r = [.08, 0, 0];
      for (const sx of [-1, 1]) { const st = head.add(mk(m('strap', () => cylinder(.006, .006, .26, 5)), { tint: [.15, .1, .1] })); st.p = [sx * .19, .0, .06]; st.r = [0, 0, sx * .12]; }
    } else if (sp.topi === 'kerudung') {
      const kd = head.add(mk(m('hijab', () => lathe([[.36, -.46, 1, 0], [.33, -.32, 1, .1], [.29, -.14, 1, .2], [.282, .03, 1, .3], [.262, .14, .8, .6], [.2, .22, .5, .85], [.1, .27, .2, 1], [0, .285, 0, 1]], 28)), { tint: sp.warna_topi ? hex(sp.warna_topi) : [.5, .75, .72], outline: OL }));
      kd.p = [0, .0, -.095]; kd.s = [1, 1, 1];
    }
    this.toolPivot = tp.add(new Node()); this.tools = {};
    // posisi awal & kecil2
    this.blinkPhase = (hashStr(id || 'x') % 100) / 20;
  }
  static texFor(gx, key) {
    gx._tex = gx._tex || {}; if (gx._tex[key]) return gx._tex[key];
    let cv; const [k, v] = key.split(':');
    if (k === 'batik') cv = v === 'biru' ? batikTex('#1d2a52', '#c9a24a', '#e8d6a0') : batikTex('#4a2a14', '#c98a3c', '#f0d9a0');
    else cv = plaidTex(v && v[0] === '#' ? v : '#8a2c2c', '#f4eccf');
    return (gx._tex[key] = gx.texture(cv));
  }
  setTransform(x, z, yaw, scale = 1) { this.root.p = [x, 0, z]; this.root.r = [0, yaw, 0]; this.root.s = [scale, scale, scale]; }
  apply(P, t) {
    const rig = this.rig; rig.p = [P.shake, P.jump + P.bob - Math.abs(Math.min(0, P.lean)) * .0, 0];
    this.tp.r = [P.lean, 0, 0];
    this.hp.r = [P.hx * .4, P.hy * .5, P.hz * .5]; this.head.r = [P.hx * .6, P.hy * .5, P.hz * .5];
    const A = this.arms; // [kiri, kanan]
    A[0].sh.r = [P.aLx, 0, -P.aLz]; A[0].el.r = [P.aLe, 0, 0]; A[1].sh.r = [P.aRx, 0, P.aRz]; A[1].el.r = [P.aRe, 0, 0];
    { const sw = Math.sin(t * 1.3 + this.blinkPhase), br = Math.sin(t * 2.4 + this.blinkPhase), k = P.step ? .4 : 1;
      this.tp.r = [P.lean + br * .012 * k, Math.sin(t * .9) * .04 * k, sw * .022 * k]; this.hp.r[2] -= sw * .012;   // napas & goyang badan, kepala menyusul
      A[0].sh.r[0] += Math.sin(t * 1.7) * .035 * k; A[1].sh.r[0] += Math.sin(t * 1.7 + 1.3) * .035 * k; A[0].el.r[0] += br * .03 * k; A[1].el.r[0] += br * .03 * k;
      for (const q of [this.arms[0].sh, this.arms[1].sh]) q.s = [1, 1 + br * .012, 1]; }
    this.applyTool(P, t);
    this.legs[0].r = [P.lL, 0, 0]; this.legs[1].r = [P.lR, 0, 0]; this.knees[0].r = [P.kL || 0, 0, 0]; this.knees[1].r = [P.kR || 0, 0, 0];
    this.legs[0].p[1] = .80 + Math.max(0, -Math.sin(t * 8.5)) * .05 * P.step; this.legs[1].p[1] = .80 + Math.max(0, Math.sin(t * 8.5)) * .05 * P.step;
    if (this.skirt) { this.skirt.r = [(P.lL - P.lR) * .08, 0, 0]; }
    const blink = ((t + this.blinkPhase) % 3.4) < .11 ? .05 : 1;
    for (const e of this.eyes) {
      const op = P.happy ? 0 : P.eye * blink, closed = !P.happy && op < .2;
      for (const n of [e.scl, e.pup, e.hl]) n.visible = !P.happy && !closed;
      e.scl.s = [.05 * (P.eye > 1 ? 1.1 : 1), .058 * Math.max(op, .01), .032]; e.pup.s = [.032 * P.pup, .038 * P.pup * Math.min(op, 1), .018];
      e.pup.p = [P.lookx * .018 * e.sx * -1 + P.lookx * .01, P.looky * .016, .02]; e.hl.p = [.011 + P.lookx * .01, .014 * Math.min(op, 1) + P.looky * .01, .036];
      e.arcUp.visible = !!P.happy; e.arcDn.visible = closed;
      const side = e.sx < 0 ? 1 : -1; // alis: kiri vs kanan
      e.brow.p = [e.sx * .088, .108 + (e.sx < 0 ? P.browL : P.browR) * .04 - (P.eye < .7 ? .012 : 0) * 0, .2];
      const ang = (e.sx < 0 ? -1 : 1) * (Math.max(0, -(e.sx < 0 ? P.browL : P.browR)) * .4 + P.browA * -.45) + (e.sx < 0 ? 1 : -1) * 0;
      e.brow.r = [0, 0, PI / 2 + ang * 1 * (e.sx < 0 ? 1 : 1)];
    }
    // mulut
    const open = P.mo > .08;
    this.mOpen.visible = open; this.mSmile.visible = !open;
    this.mOpen.s = [P.mw, Math.max(.2, P.mo * 1.1), 1]; this.teeth.visible = P.mo > .5 && P.happy; this.tongue.visible = P.mo > .45;
    const sm = P.smile; this.mSmile.s = [P.mw * (.8 + Math.abs(sm) * .35), sm < 0 ? -1 : .4 + Math.abs(sm) * .9, 1];
    this.mSmile.p = [P.smirk * .02, sm < 0 ? -.02 : .035, 0]; this.mSmile.r = [0, 0, P.smirk * .28 * (this.spec.hadap || 1)];
    this.mouth.p = [0, -.098, .208];
  }
  tool(name) {
    if (!this.tools[name]) { const n = buildTool(this.gx, name); this.toolPivot.add(n); this.tools[name] = n;
      if (name === 'semprotan') { const m = (k, fn) => this.gx.cached(k, fn), tk = new Node(); tk.visible = false;
        const b = new Node(m('sp_tank', () => capsule(.12, .26, 14))); b.tint = [.2, .62, .35]; b.outline = .006; tk.add(b);
        const c = new Node(m('sp_cap', () => cylinder(.05, .05, .05, 10))); c.tint = [.9, .8, .3]; c.p = [0, .22, 0]; tk.add(c);
        tk.p = [0, .24, -.22]; this.tp.add(tk); this.tank = tk; } }
    return this.tools[name];
  }
  applyTool(P, t) {
    const T = P.tool; for (const k in this.tools) this.tools[k].visible = false; if (this.tank) this.tank.visible = false;
    const A = this.arms, SH = [[-.205, .475, 0], [.205, .475, 0]]; let tgt = [null, null];
    if (T) {
      const tool = this.tool(T.name), g = tool.grips || [], pv = g[T.g[0]] || [0, 0, 0];
      tool.visible = true; if (T.name === 'semprotan' && this.tank) this.tank.visible = true;
      this.toolPivot.p = T.p.slice(); this.toolPivot.r = [T.phi, T.psi || 0, T.roll || 0]; tool.p = [-pv[0], -pv[1], -pv[2]];
      if (tool.fish) tool.fish.forEach((f, i) => { f.root.p = [(i - 1) * .07, .2 + Math.sin(t * 7 + i * 2) * .03 + (P.lift ? .02 : 0), (i % 2 - .5) * .05]; f.root.r = [0, i * 1.9, Math.PI / 2 * .15]; f.tail.r = [0, Math.sin(t * 14 + i) * .6, 0]; });
      const mtx = M.mul(M.mul(M.T(T.p[0], T.p[1], T.p[2]), M.mul(M.RY(T.psi || 0), M.mul(M.RX(T.phi), M.RZ(T.roll || 0)))), M.T(-pv[0], -pv[1], -pv[2]));
      const gp = i => (T.g[i] === null || T.g[i] === undefined || !g[T.g[i]]) ? null : M.pt(mtx, g[T.g[i]]);
      tgt[0] = T.handT && T.hand === 'R' ? T.handT : gp(0); tgt[1] = T.handT && T.hand === 'L' ? T.handT : gp(1);
    }
    if (P.hand) { if (P.hand.R) tgt[0] = P.hand.R; if (P.hand.L) tgt[1] = P.hand.L; }
    for (let i = 0; i < 2; i++) if (tgt[i]) { const [ax, rz, ae] = armIK(SH[i], tgt[i]); A[i].sh.r = [ax, 0, rz]; A[i].el.r = [ae, 0, 0]; }
    this.toolOn = T ? T.name : null;
  }
  handWorld(i) { const w = this.arms[i].hd.world; return w ? [w[12], w[13], w[14]] : null; }
  headWorld() { const w = this.head.world; return w ? [w[12], w[13] + .33, w[14]] : [0, 2, 0]; }
}
