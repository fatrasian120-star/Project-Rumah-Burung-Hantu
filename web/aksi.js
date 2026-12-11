'use strict';
// ============================================================================
// aksi.js — alat di tangan (cangkul, ember, semprotan, karung, keranjang), IK lengan,
// dan pose kerja tambahan (gali, semprot, tuang, angkat, pikul, perut, melongok, geleng, bahu).
// Semua pose adalah fungsi waktu murni -> bisa dirender acak (frame mana pun).
// Koordinat tool/target: ruang lokal badan (tp): +y atas, +z depan, x<0 = sisi KANAN anatomis.
// ============================================================================
const L1 = .27, L2 = .265;                         // panjang lengan atas / lengan bawah->pusat tangan
const sm = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

// posisi tangan (ruang tp) untuk sudut bahu [ax, rz] dan siku ae. Urutan transform Node: RX·RZ
function handAt(S, ax, rz, ae) {
  const vy = -L1 - L2 * Math.cos(ae), vz = -L2 * Math.sin(ae);
  const x1 = -Math.sin(rz) * vy, y1 = Math.cos(rz) * vy, ca = Math.cos(ax), sa = Math.sin(ax);
  return [S[0] + x1, S[1] + ca * y1 - sa * vz, S[2] + sa * y1 + ca * vz];
}
function armIK(S, T, seed) {
  const d = [T[0] - S[0], T[1] - S[1], T[2] - S[2]], len = Math.hypot(...d);
  const dd = Math.min(Math.max(len, .06), L1 + L2 - .004);
  const k = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + L2 * L2 - dd * dd) / (2 * L1 * L2))));
  let ae = -(Math.PI - k);
  let rz = Math.asin(Math.max(-.99, Math.min(.99, d[0] / (len || 1)))), ax = Math.atan2(-d[2], -d[1]);
  const f = v => { const h = handAt(S, v[0], v[1], v[2]); const ey = S[1] - Math.cos(v[1]) * L1 * Math.cos(v[0]), out = (Math.sin(v[1]) * L1) * Math.sign(S[0]);
    return (h[0] - T[0]) ** 2 + (h[1] - T[1]) ** 2 + (h[2] - T[2]) ** 2 + .0006 * (v[2] > 0 ? 1 : 0) + 2 * Math.max(0, ey - (S[1] - .2)) ** 2 + .15 * Math.max(0, out - .17) ** 2; };
  const seeds = [[ax, rz, ae], [-.2, 0, -1.0], [-.6, -.08 * Math.sign(S[0]), -1.2], [0, 0, -.5], [-.9, 0, -1.3], [.1, .05, -.2]];
  let best = null, fb = 1e9;
  for (const sd of seeds) { let b0 = sd.slice(), f0 = f(b0), step = .25;
    for (let it = 0; it < 60 && f0 > 1e-7; it++) { let imp = false;
      for (let i = 0; i < 3; i++) for (const sg of [-1, 1]) { const c = b0.slice(); c[i] += sg * step; const fc = f(c); if (fc < f0) { b0 = c; f0 = fc; imp = true; } }
      if (!imp) step *= .5; }
    if (f0 < fb) { fb = f0; best = b0; } }
  return best;
}

// ---------------------------------------------------------------- alat
function buildTool(gx, name) {
  const m = (k, fn) => gx.cached(k, fn), mk = (mesh, o = {}) => Object.assign(new Node(mesh), o), root = new Node(), OL = .005;
  if (name === 'cangkul') {
    root.add(mk(m('cg_h', () => cylinder(.028, .03, 1.18, 8)), { tint: [.55, .36, .2], outline: OL }));
    root.add(mk(m('cg_c', () => cylinder(.036, .032, .12, 10)), { tint: [.42, .44, .5], outline: OL })).p = [0, -.03, 0];
    const bl = root.add(mk(m('cg_b', () => box(.34, .02, .28)), { tint: [.66, .7, .78], outline: OL })); bl.p = [0, -.05, -.13]; bl.r = [-.465, 0, 0];
    const ed = root.add(mk(m('cg_e', () => box(.342, .024, .035)), { tint: [.9, .92, .98] })); ed.p = [0, -.155, -.265]; ed.r = [-.465, 0, 0];
    root.grips = [[0, .95, 0], [0, .62, 0]]; root.tipLocal = [0, -.1, -.2];
  } else if (name === 'ember') {
    root.add(mk(m('em_b', () => lathe([[0, 0, 0, -1], [.1, 0, .9, -.4], [.145, .22, 1, .1], [.15, .235, .7, .7]], 22)), { tint: [.28, .52, .78], outline: OL }));
    root.add(mk(m('em_w', () => disc(.138, 20)), { tint: [.3, .62, .75], emis: .25 })).p = [0, .19, 0];
    const rim = root.add(mk(m('em_r', () => arcTube(.148, .008, 0, 2 * PI, 24, 5)), { tint: [.7, .74, .8] })); rim.p = [0, .234, 0]; rim.r = [PI / 2, 0, 0];
    root.fish = [];
    for (let i = 0; i < 3; i++) { const f = makeFish(gx, 4100 + i); const fn = f.root; fn.s = [.55, .55, .55]; root.add(fn); root.fish.push(f); }
    root.grips = [[-.152, .2, 0], [.152, .2, 0]]; root.mouth = [0, .23, .15];
  } else if (name === 'semprotan') {
    root.add(mk(m('sp_w', () => cylinder(.013, .015, .72, 8)), { tint: [.75, .62, .25], outline: OL }));
    root.add(mk(m('sp_g', () => box(.05, .12, .05)), { tint: [.16, .16, .2], outline: OL })).p = [0, .12, 0];
    root.add(mk(m('sp_n', () => cylinder(.003, .03, .06, 10)), { tint: [.9, .75, .3] })).p = [0, .72, 0];
    const tr = root.add(mk(m('sp_t', () => box(.012, .09, .012)), { tint: [.1, .1, .1] })); tr.p = [0, .09, .035];
    root.grips = [[0, .12, 0], [0, .42, 0]]; root.mouth = [0, .78, 0];
  } else if (name === 'karung') {
    const body = root.add(mk(m('kr_b', () => sphere(1, 16, 12)), { tint: [.72, .54, .30], outline: .008 })); body.s = [.19, .30, .14]; body.p = [0, .30, 0];
    root.add(mk(m('kr_tie', () => cylinder(.0, .055, .1, 8)), { tint: [.62, .45, .24], outline: OL })).p = [0, .59, 0];
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const x = cv.getContext('2d'); x.translate(0, 160); x.scale(1, -1);
    x.fillStyle = '#f4f0e0'; x.fillRect(0, 0, 256, 160); x.fillStyle = '#c0392b'; x.fillRect(0, 0, 256, 30); x.fillRect(0, 130, 256, 30);
    x.fillStyle = '#1b3a1b'; x.font = 'bold 62px Poppins, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('PUPUK', 128, 82);
    const lb = root.add(mk(m('kr_l', () => box(.2, .125, .012)), { tint: [1, 1, 1], tex: gx.texture(cv, false) })); lb.p = [0, .30, .135]; lb.texScale = [1, 1];
    root.grips = [[0, .35, 0]];
  } else if (name === 'keranjang') {
    root.add(mk(m('kj_b', () => lathe([[0, 0, 0, -1], [.1, 0, .9, -.4], [.17, .2, 1, .1], [.18, .21, .7, .7]], 18)), { tint: [.62, .46, .24], outline: OL }));
    const hd = root.add(mk(m('kj_h', () => arcTube(.17, .01, 0, PI, 18, 5)), { tint: [.5, .36, .18] })); hd.p = [0, .2, 0];
    for (let i = 0; i < 3; i++) { const v = root.add(mk(m('kj_v', () => sphere(.045, 8, 6)), { tint: [.3 + i * .15, .6, .2] })); v.p = [(i - 1) * .06, .23, 0]; }
    root.grips = [[0, .36, 0]];
  }
  else if (name === 'papan') {
    root.add(mk(m('pp_b', () => box(.2, 1.3, .028)), { tint: [.80, .60, .38], outline: OL })).p = [0, .3, 0];
    for (const y of [-.2, .8]) root.add(mk(m('pp_n', () => box(.2, .03, .032)), { tint: [.55, .38, .22] })).p = [0, y, 0];
    root.grips = [[0, .25, 0], [0, .6, 0]]; root.tipLocal = [0, -.3, 0];
  }
  root.visible = false; return root;
}

// ---------------------------------------------------------------- pose tambahan
const EXTRA = {};
const TOOLRY = (p, phi, psi = 0, g = [0, 1]) => ({ p, phi, psi, g });

EXTRA.gali = (P, t, mt) => {
  const T = 1.15, u = (mt / T) % 1; let phi, py, pz, lean;
  if (u < .40) { const k = sm(u / .40); phi = lerp(-.5, -2.15, k); py = lerp(-.12, .30, k); pz = lerp(.32, .22, k); lean = lerp(.14, .0, k); }
  else if (u < .50) { const k = ((u - .40) / .10) ** 2; phi = lerp(-2.15, -.5, k); py = lerp(.30, -.255, k); pz = lerp(.22, .30, k); lean = lerp(0, .34, k); }
  else { const k = sm((u - .50) / .38); phi = lerp(-.5, -.5, k); py = lerp(-.255, -.12, k); pz = lerp(.30, .32, k); lean = lerp(.34, .14, k); }
  P.lean = lean; P.hx = .18; P.smile = .1; P.mo = 0; P.lL = .32; P.lR = -.26; P.browL = -.1; P.browR = -.1;
  P.tool = { name: 'cangkul', p: [0, py, pz], phi, psi: 0, g: [0, 1] };
};
EXTRA.bahu = (P, t) => {     // cangkul di bahu kanan, jalan santai / berdiri
  P.tool = { name: 'cangkul', p: [-.24, .20, .20], phi: 2.1, psi: .1, g: [0, null] };
  P.aLx = .06; P.smile = .55; P.eye = 1.05; P.browL = .45; P.browR = .15; P.hx = .08;
};
EXTRA.semprot = (P, t, mt) => {
  const sw = Math.sin(mt * 1.7) * .45;
  P.lean = .10; P.hy = -.3 + sw * .25; P.lL = .25; P.lR = -.2; P.smile = .35; P.hx = .1;
  P.tool = { name: 'semprotan', p: [-.12, .02, .36], phi: 1.25, psi: -.35 + sw, g: [0, 1] }; P.spray = 1;
};
EXTRA.tuang = (P, t, mt) => {
  const k = sm(mt / .5); P.lean = .12; P.hx = .15; P.smile = .6; P.mo = 0;
  P.tool = { name: 'ember', p: [0, .10, .40], phi: lerp(.1, 1.15, k), psi: 0, g: [0, 1] }; P.pour = k;
};
EXTRA.jongkok = (P, t, mt) => {   // jongkok di tepi sawah sambil menuang ember
  EXTRA.tuang(P, t, mt); P.jump = -.47; P.lL = P.lR = -1.75; P.kL = P.kR = 1.55; P.lean = .40; P.hx = .12; P.step = 0; P.smile = .55;
  P.tool.p = [0, .12, .36]; P.tool.phi = lerp(.1, .8, sm(mt / .6)); P.pour = sm(mt / .6);
};
EXTRA.jongkok_diam = (P, t, mt) => {   // jongkok menghadap sawah, memegang ember; menunduk, menoleh, ember bergoyang pelan
  P.jump = -.47; P.lL = P.lR = -1.75; P.kL = P.kR = 1.55; P.step = 0;
  P.lean = .30 + Math.sin(t * .9) * .025; P.hx = -.12 + Math.sin(t * .8) * .04; P.hy = Math.sin(t * .6) * .45 + Math.sin(t * 1.9) * .06; P.hz = Math.sin(t * .7) * .05;
  P.browA = -.35; P.smile = -.25; P.browL = -.1; P.browR = .1;
  P.tool = { name: 'ember', p: [0, .12 + Math.sin(t * 1.5) * .008, .36], phi: .10 + Math.sin(t * 1.7) * .05, psi: 0, g: [0, 1] };
};
EXTRA.angkat = (P, t, mt) => {
  const k = sm(mt / .45); P.lean = -.12; P.hx = -.12; P.happy = 1; P.mo = .5; P.smile = 1; P.jump = Math.abs(Math.sin(t * 6)) * .04;
  P.tool = { name: 'ember', p: [0, lerp(.15, .66, k), .34], phi: .15 + Math.sin(t * 8) * .06, psi: 0, g: [0, 1] }; P.lift = k;
};
EXTRA.pikul = (P, t) => {
  P.tool = { name: 'karung', p: [-.26, .50, -.13], phi: -.15, psi: 0, g: [null, null], roll: .5, hand: 'R', handT: [-.30, .66, .06] };
  P.lean = .08; P.smile = .35;
};
EXTRA.keranjang = (P, t) => { P.tool = { name: 'keranjang', p: [-.30, -.14, .06], phi: 0, psi: 0, g: [0, null] }; };
EXTRA.perut = (P, t) => {   // tertawa terpingkal: ledakan tawa berdenyut, badan menekuk-lalu-terdorong ke belakang, satu tangan pegang perut, satu tepuk paha
  const c = Math.pow(Math.max(0, Math.sin(t * 6.5)), 2), d = Math.sin(t * 26), sl = Math.sin(t * 3.25) > 0 ? 1 : 0, slap = Math.abs(Math.sin(t * 13));
  P.happy = 1; P.smile = 1; P.mw = 1.1; P.mo = .55 + .35 * c + .08 * d;
  P.lean = .30 - .26 * c; P.hx = -.18 - .3 * c; P.hz = Math.sin(t * 13) * .06; P.hy = Math.sin(t * 3.2) * .12;
  P.jump = c * .05 + Math.abs(Math.sin(t * 13)) * .014; P.shake = d * .014 * (.5 + c);
  P.browL = .5 * c; P.browR = .5 * c;
  P.hand = { R: [-.12, .10 + .02 * d, .24], L: sl ? [.26, -.12 + .06 * slap, .09] : [.13, .10 + .02 * d, .24] };
  P.aLx = -.2; P.aRx = -.2;
};
EXTRA.duduk = (P, t) => {   // duduk di pematang, kaki lurus ke depan, menunduk memperhatikan ikan
  P.jump = -.70; P.lL = -1.46; P.lR = -1.46; P.lean = .12 + Math.sin(t * .8) * .02; P.hx = .14 + Math.sin(t * 1.3) * .04; P.hy = Math.sin(t * 1.1) * .3; P.looky = -.7; P.lookx = Math.sin(t * 1.1) * .4;
  P.smile = .65; P.browL = .2; P.browR = .35; P.hand = { R: [-.2, .10, .44 + Math.max(0, Math.sin(t * 2.2)) * .04], L: [.2, .0, .34] };
};
EXTRA.melongok = (P, t, mt) => {   // mengintip dari pematang: badan condong, tangan menaungi mata
  const k = sm(mt / .35); P.lean = .22 * k; P.hx = .12 * k; P.hy = Math.sin(t * 2.4) * .5; P.eye = 1.15; P.smile = .1; P.browL = .5; P.browR = .5;
  P.hand = { R: [-.10, lerp(.55, .98, k), lerp(.16, .27, k)], L: [.20, .02, .02] };
};
EXTRA.geleng = (P, t) => { P.hy = Math.sin(t * 6.2) * 1.5; P.hx = .12; P.smile = -.45; P.browA = -.45; P.eye = .8; P.mo = 0; P.lean = .04; };
EXTRA.tolak = (P, t) => {  // tolak pinggang (sombong ringan)
  P.hand = { R: [-.27, .08, .09], L: [.27, .08, .09] }; P.hx = -.1; P.smirk = .5; P.smile = .25; P.eye = .72;
};
EXTRA.salam = (P, t) => {   // malu-malu sambil menyodorkan tangan
  P.smile = .7; P.hx = .12; P.hz = .1; P.eye = 1.05; P.browL = .5; P.browR = .2; P.hand = { R: [-.12, .0, .30], L: [.20, .04, .04] };
};

// ---------------------------------------------------------------- pose cerita "rumah burung hantu"
EXTRA.tarik = (P, t, mt) => {   // mengerek tali lewat katrol, tangan bergantian: tarik turun (0..0.55 siklus) lalu raih ke atas
  const T = 1.1, u = (mt / T) % 1, hi = .93, lo = .10;
  const yy = ph => { const q = ((ph % 1) + 1) % 1; return q < .55 ? lerp(hi, lo, sm(q / .55)) : lerp(lo, hi, sm((q - .55) / .45)); };
  const pull = u < .55 ? Math.sin(sm(u / .55) * PI) : 0, dip = u < .55 ? sm(u / .55) : 1 - sm((u - .55) / .45);
  P.hand = { R: [-.09, yy(u), .26], L: [.09, yy(u + .5), .26] };
  P.jump = -.075 * dip; P.lL = P.lR = -.30 * dip; P.kL = P.kR = .26 * dip; P.step = 0;   // lutut menekuk, bobot ikut turun
  P.lean = -.10 - .12 * dip; P.hx = -.28; P.looky = .55; P.hy = Math.sin(mt * .9) * .06; P.smile = -.05 + .25 * (1 - dip); P.browL = .2; P.browR = .2; P.mo = 0; P.shake = pull * .004; P.eye = 1;
};
EXTRA.periksa = (P, t, mt) => {   // jongkok memeriksa tanaman yang rebah: menunduk, satu tangan menunjuk/menyentuh batang
  const k = sm(mt / .5);
  P.jump = -.47 * k; P.lL = P.lR = -1.75 * k; P.kL = P.kR = 1.55 * k; P.step = 0; P.lean = .34 * k; P.hx = .22 * k; P.hy = Math.sin(t * .8) * .2; P.looky = -.8;
  P.browA = -.5; P.smile = -.35; P.eye = .9; P.browL = -.1; P.browR = .2; P.mo = 0;
  P.hand = { R: [-.10, lerp(.4, -.02, k) + Math.sin(t * 1.6) * .02, .46], L: [.18, .02, .24] };
};
EXTRA.menanti = (P, t, mt) => {   // duduk di pematang menunggu, tangan di lutut, sabar (kepala diatur lewat lihat_atas)
  EXTRA.duduk(P, t, mt); P.looky = 0; P.lookx = 0; P.hx = .0; P.smile = .25; P.browL = .1; P.browR = .1; P.hand = { R: [-.2, .02, .38], L: [.2, .02, .38] };
};

EXTRA.bahu_papan = (P, t) => {   // memanggul papan kayu di bahu kanan, melangkah ringan
  P.tool = { name: 'papan', p: [-.24, .20, .16], phi: 2.0, psi: .12, g: [0, null] };
  P.aLx = .06; P.smile = .5; P.eye = 1.05; P.browL = .3; P.browR = .15; P.hx = .06;
};
EXTRA.ukur = (P, t, mt) => {      // bertanya sambil memperagakan ukuran dengan dua telapak tangan
  const k = sm(mt / .3), w = .13 + Math.sin(t * 2.4) * .015;
  P.hand = { R: [-w, .26 * k + .1 * (1 - k), .33], L: [w, .26 * k + .1 * (1 - k), .33] };
  P.mo = .35 + .4 * Math.abs(Math.sin(t * 9)); P.smile = .35; P.browL = .5; P.browR = .5; P.hx = .05; P.hy = Math.sin(t * 1.7) * .1; P.lean = .06;
};
