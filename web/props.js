'use strict';
// ============================================================================
// props.js — benda dinamis: ikan (berenang/melompat + riak), padi, guci, peti, papan, koin, dll.
// Semua mengembalikan {node, update(t, tScene)} dan boleh menambah node anak (riak) lewat extra.
// ============================================================================
function makeFish(gx, seed, tintMain, helm) {
  const R = rng(seed), root = new Node(), body = root.add(new Node());
  const m = (k, fn) => gx.cached(k, fn), OL = .004;
  const main = tintMain || [1, .50, .16], belly = [1, .86, .7];
  const b = body.add(Object.assign(new Node(m('fbody', () => sphere(1, 14, 10))), { tint: main, outline: OL })); b.s = [.17, .075, .06];
  const bl = body.add(Object.assign(new Node(m('fbelly', () => sphere(1, 12, 8))), { tint: belly })); bl.p = [.01, -.03, 0]; bl.s = [.14, .05, .05];
  const patch = body.add(Object.assign(new Node(m('fpatch', () => sphere(1, 10, 8))), { tint: [1, .98, .94] })); patch.p = [-.03, .045, .018]; patch.s = [.06, .03, .03];
  const tail = body.add(new Node()); tail.p = [-.15, 0, 0]; {
    const tl = tail.add(Object.assign(new Node(m('ftail', () => lathe([[.0, 0, 1, 0], [.05, -.1, 1, 0], [.0, -.16, 0, -1]], 10))), { tint: mixc(main, [1, .8, .5], .3), outline: OL })); tl.r = [0, 0, PI / 2]; tl.s = [1, .15, 1]; tl.p = [-.0, 0, 0]; }
  const fin = body.add(Object.assign(new Node(m('ffin', () => cylinder(0, .035, .08, 8))), { tint: mixc(main, [1, .7, .4], .3) })); fin.p = [0, .06, 0]; fin.s = [1.3, 1, .25];
  for (const s of [-1, 1]) {
    const e = body.add(Object.assign(new Node(m('feye', () => sphere(1, 8, 6))), { tint: [1, 1, 1] })); e.p = [.1, .022, s * .045]; e.s = [.018, .018, .012];
    const pu = body.add(Object.assign(new Node(m('fpup', () => sphere(1, 6, 5))), { tint: [.05, .04, .06] })); pu.p = [.108, .022, s * .052]; pu.s = [.01, .01, .008];
    const pf = body.add(Object.assign(new Node(m('fpec', () => sphere(1, 8, 6))), { tint: mixc(main, [1, .8, .5], .4) })); pf.p = [.04, -.03, s * .06]; pf.s = [.04, .012, .025]; pf.r = [0, 0, -.4];
  }
  if (helm) { const hm = body.add(Object.assign(new Node(m('fhelm', () => sphere(1, 10, 6))), { tint: [1, .85, .1], outline: OL })); hm.p = [.075, .062, 0]; hm.s = [.055, .036, .055]; hm.r = [0, 0, -.25];
    const br = body.add(Object.assign(new Node(m('fbrim', () => cylinder(.065, .065, .006, 12))), { tint: [1, .75, .05] })); br.p = [.083, .045, 0]; br.r = [0, 0, -.25]; }
  return { root, tail, body };
}

function makeRipple(gx) { const n = new Node(gx.cached('ripple', () => ring(.9, 1.0, 40, [1, 1, 1]))); n.tint = [1, 1, 1]; n.emis = .8; n.noShadow = true; n.alpha = 0; n.visible = false; return n; }

class FishProp {
  constructor(gx, spec, i) {
    this.f = makeFish(gx, 900 + i * 13 + (spec.seed || 0), spec.warna ? hex(spec.warna) : null, spec.helm); this.node = this.f.root; this.spec = spec; this.i = i;
    this.ripples = [makeRipple(gx), makeRipple(gx)]; this.extra = this.ripples;
    this.sc = (spec.skala || 1) * 2.4;
    if (spec.hama) { this.bugs = spec.hama.map((h, k) => { const n = new Node(), R = rng(31 + k), body = new Node(gx.cached('bug', () => sphere(1, 8, 6))); body.tint = h.jenis === 'gulma' ? [.25, .62, .18] : [.55, .12, .08]; body.outline = .004; body.s = h.jenis === 'gulma' ? [.07, .02, .05] : [.035, .028, .045]; n.add(body);
      if (h.jenis !== 'gulma') for (const sx of [-1, 1]) { const w = new Node(gx.cached('bugw', () => disc(1, 8))); w.tint = [.9, .92, 1]; w.s = [.035, 1, .018]; w.p = [sx * .03, .03, 0]; w.r = [0, 0, sx * .5]; n.add(w); }
      return n; }); this.extra = this.extra.concat(this.bugs); this.burst = makeRipple(gx); this.extra.push(this.burst); }
    if (spec.kotoran) { this.pel = []; for (let k = 0; k < 4; k++) { const n = new Node(gx.cached('pel', () => sphere(1, 6, 5))); n.tint = [.45, .3, .15]; n.s = [.06, .06, .06]; n.noShadow = true; const g = new Node(gx.cached('pelg', () => sphere(1, 6, 5))); g.tint = [.5, 1, .35]; g.emis = .9; g.noShadow = true; g.s = [.05, .05, .05]; this.pel.push({ n, g }); this.extra.push(n, g); } }
  }
  route(t) {
    const s = this.spec, r = s.rute, ph = this.i * 1.9 + (s.seed || 0), per = r.per || 8, u = (((t * (r.v || 1) + ph) / per) % 1 + 1) % 1, q = u < .5 ? u * 2 : (1 - u) * 2, sm_ = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
    let h = 0; if (u < .03) h = PI + PI * sm_((u + .03) / .06); else if (u < .47) h = 0; else if (u < .53) h = PI * sm_((u - .47) / .06); else if (u < .97) h = PI; else h = PI + PI * sm_((u - .97) / .06);
    return { u, q, h };
  }
  updateRoute(t, W) {
    const s = this.spec, r = s.rute, { u, q, h } = this.route(t), x0 = W.wx(r.x0), x1 = W.wx(r.x1), z = (r.z ?? -2.4) + Math.sin(t * 1.3 + this.i) * .06;
    const x = x0 + (x1 - x0) * q; let pitch = 0;
    if (this.bugs) { this.burst.visible = false;
      s.hama.forEach((hm, k) => { const b = this.bugs[k], eaten = u >= .5 || q >= hm.x, grow = Math.min(1, Math.max(0, u / .1)), bx = x0 + (x1 - x0) * hm.x;
        b.visible = !eaten; b.p = [bx, W.waterY + (hm.jenis === 'gulma' ? .02 : .2 + Math.sin(t * 5 + k) * .03), z + (hm.dz || 0)]; b.s = [grow, grow, grow]; b.r = [0, t * 2 + k, 0];
        const d = q - hm.x; if (u < .5 && Math.abs(d) < .05) { pitch = .55 * (1 - Math.abs(d) / .05); }
        if (u < .5 && d >= 0 && d < .09) { const kk = d / .09; this.burst.visible = true; this.burst.alpha = (1 - kk) * .8; const sc = .08 + kk * .35; this.burst.p = [bx, W.waterY + .02, z]; this.burst.s = [sc, 1, sc]; } });
    }
    const hd = [Math.cos(h), -Math.sin(h)];
    this.node.p = [x, W.waterY + (s.y || 0), z]; this.node.r = [0, h, 0]; this.node.s = [this.sc, this.sc, this.sc];
    this.f.body.r = [0, 0, pitch]; this.f.tail.r = [0, Math.sin(t * 9 + this.i) * .55, 0]; this.f.body.p[1] = Math.sin(t * 2 + this.i) * .008;
    for (const rr of this.ripples) rr.visible = false;
    { const rr = this.ripples[0], k = (t * .8 + this.i) % 1; rr.visible = true; rr.alpha = (1 - k) * .25; const sc = .08 + k * .3; rr.p = [x - hd[0] * .1, W.waterY + .012, z - hd[1] * .1]; rr.s = [sc, 1, sc]; }
    if (this.pel) this.pel.forEach((pl, k) => { const T = 1.3, tt = t - k * T / 4, age = ((tt % T) + T) % T, em = tt - age, rt = this.route(em), xe = x0 + (x1 - x0) * rt.q - Math.cos(rt.h) * .3 * this.sc * .25, ze = (r.z ?? -2.4) + Math.sin(em * 1.3 + this.i) * .06;
      pl.n.visible = em > 0 && age < 1.0; pl.n.p = [xe, W.waterY + .02 - age * .12, ze]; pl.n.alpha = Math.max(0, 1 - age / 1.0) * .95; pl.n.s = [.065, .055, .065];
      pl.g.visible = em > 0 && age > .5 && age < 1.3; const ga = (age - .5) / .8; pl.g.p = [xe + Math.sin(k * 3) * .05, W.waterY + .05 + ga * .35, ze + .1]; pl.g.alpha = Math.max(0, 1 - ga); pl.g.s = [.055, .055, .055]; });
  }
  update(t, ts, W) {
    if (this.spec.rute) return this.updateRoute(t, W);
    const s = this.spec, cx = W.wx(s.x), cz = s.z !== undefined ? s.z : -1.6 + (s.dy || -100) / 60, ph = this.i * 1.9 + (s.seed || 0), rad = .55 + (this.i % 3) * .18;
    const w = (.55 + (this.i % 2) * .15) * (s.hadap < 0 ? -1 : 1), a = t * w + ph, x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad * .6;
    const heading = Math.atan2(-Math.sin(a) * rad * .6 * w, Math.cos(a) * -1 * rad * w * -1 * -1) ;
    // arah gerak = turunan posisi
    const dx = -Math.sin(a) * rad * w, dz = Math.cos(a) * rad * .6 * w; const yaw = Math.atan2(-dz, dx);
    let y = .0, pitch = 0, jump = 0;
    if (s.lompat) { const T = 3.6, u = ((t + ph) % T) / .85; if (u < 1) { jump = 1; y = Math.sin(u * PI) * .8; pitch = (u - .5) * 2.0; } }
    this.node.p = [x, W.levY * 0 + y + W.waterY, z]; this.node.r = [0, yaw, 0]; this.node.s = [this.sc, this.sc, this.sc];
    this.f.body.r = [0, 0, pitch]; this.f.tail.r = [0, Math.sin(t * 9 + ph) * .55, 0]; this.f.body.p[1] = Math.sin(t * 2 + ph) * .008;
    // riak: lompat & mendarat
    const rp = this.ripples;
    for (const r of rp) r.visible = false;
    if (s.lompat) { const T = 3.6, k = ((t + ph) % T); for (const [idx, t0] of [[0, 0], [1, .85]]) { const kk = (k - t0) / 1.2; if (kk > 0 && kk < 1) { const r = rp[idx]; r.visible = true; r.alpha = (1 - kk) * .75; const sc = .1 + kk * .9; r.p = [x + (idx ? dx * .3 : 0), W.waterY + .012, z]; r.s = [sc, 1, sc]; r.r = [0, 0, 0]; } } }
    else { const r = rp[0]; const k = (t * .7 + ph) % 1; r.visible = true; r.alpha = (1 - k) * .28; const sc = .08 + k * .38; r.p = [x - dx * .05, W.waterY + .012, z - dz * .05]; r.s = [sc, 1, sc]; }
  }
}

class SimpleProp {
  constructor(gx, spec, i) {
    this.spec = spec; this.extra = []; const k = spec.jenis, sc = spec.skala || 1, n = this.node = new Node();
    const m = (key, fn) => gx.cached(key, fn), mk = (mesh, o) => Object.assign(new Node(mesh), o);
    const col = spec.warna ? hex(spec.warna) : null;
    if (k === 'padi' && spec.berisi) {   // rumpun padi "berisi": batang melengkung dengan malai bulir kuning menunduk
      const grp = new Node(), r = rng(21 + i), gm = m('gr_b', () => sphere(1, 6, 5)), sm = m('gr_s', () => cylinder(.012, .018, 1, 5));
      for (let b = 0; b < 11; b++) { const pv = grp.add(new Node()), ph = r() * 2 * PI, h = .62 + r() * .3, lean = .16 + r() * .22; pv.p = [Math.cos(ph) * .06, 0, Math.sin(ph) * .06]; pv.r = [0, ph, 0];
        const st = pv.add(mk(sm, { tint: [.50, .66, .26] })); st.s = [1, h, 1]; st.r = [0, 0, -lean]; const tx = Math.sin(lean) * h, ty = Math.cos(lean) * h;
        for (let q = 0; q < 9; q++) { const u = q / 8, gn = pv.add(mk(gm, { tint: [.96 - u * .06, .80 - u * .1, .30], outline: .003 })); gn.s = [.016, .042, .016]; gn.p = [tx + u * .2, ty - u * u * .22 - .01, (q % 2 - .5) * .02]; gn.r = [0, 0, -(.5 + u * 1.1)]; } }
      grp.nd = true; grp.cull = false; grp.wind = .05; grp.s = [sc * 1.3, sc * 1.3, sc * 1.3]; n.add(grp); this.wind = true;
    } else if (k === 'padi') {
      const g = new Geo(), r = rng(77 + i);
      for (let b = 0; b < 26; b++) { const ph = r() * 2 * PI, h = .55 + r() * .35, lean = .12 + r() * .25, w = .028;
        const ux = -Math.sin(ph) * w, uz = Math.cos(ph) * w, tx = Math.cos(ph) * h * lean, tz = Math.sin(ph) * h * lean, c0 = [.14, .36, .14], c1 = [.62, .82, .3];
        const a0 = g.vert([ux, 0, uz], [0, 1, 0], c0, 0, 0), a1 = g.vert([-ux, 0, -uz], [0, 1, 0], c0, 0, 0), a2 = g.vert([tx, h, tz], [0, 1, 0], c1, 0, 1); g.tri(a0, a1, a2, false);
        if (b % 3 === 0) { const sp = g.vert([tx, h, tz], [0, 1, 0], [.95, .78, .3], 0, 1), sp2 = g.vert([tx * 1.3 + .02, h * .85, tz * 1.3], [0, 1, 0], [.95, .78, .3], 0, 1), sp3 = g.vert([tx * 1.6, h * .9, tz * 1.6 + .02], [0, 1, 0], [.9, .7, .25], 0, 1); g.tri(sp, sp2, sp3, false); } }
      const nd = new Node(m('padiprop' + i, () => g)); nd.cull = false; nd.wind = .06; nd.s = [sc * 1.3, sc * 1.3, sc * 1.3]; n.add(nd); this.wind = true;
    } else if (k === 'guci') {
      const pot = mk(m('guci', () => lathe([[.0, 0, 0, -1], [.22, .02, .9, -.3], [.4, .28, 1, 0], [.36, .55, .8, .6], [.2, .72, .4, .9], [.19, .8, 1, 0], [.25, .86, 1, 0]], 22)), { tint: col || [.78, .45, .25], outline: .008 }); pot.s = [sc, sc, sc]; n.add(pot);
    } else if (k === 'peti') {
      n.add(mk(m('petibox', () => box(.8, .5, .55)), { tint: col || [.6, .4, .24], outline: .008 })).p = [0, .25, 0];
      const lid = n.add(mk(m('petilid', () => box(.84, .14, .6)), { tint: mixc(col || [.6, .4, .24], [1, .85, .6], .2), outline: .008 })); lid.p = [0, .57, 0];
      n.add(mk(m('petilock', () => box(.1, .14, .04)), { tint: [1, .8, .25] })).p = [0, .46, .29]; n.s = [sc, sc, sc];
    } else if (k === 'koin') {
      for (let c = 0; c < (spec.jumlah || 6); c++) { const co = n.add(mk(m('koin', () => cylinder(.2, .2, .035, 20)), { tint: col || [1, .8, .22], outline: .006 })); co.p = [Math.sin(c * 2.1) * .015, .035 * c, 0]; co.r = [0, c * .6, 0]; } n.s = [sc, sc, sc];
    } else if (k === 'bola') { n.add(mk(m('bola', () => sphere(.28, 16, 12)), { tint: col || [.9, .35, .28], outline: .008 })).p = [0, .28, 0]; n.s = [sc, sc, sc]; }
    else if (k === 'batu') { const b = n.add(mk(m('batu', () => sphere(1, 12, 9)), { tint: col || [.55, .52, .6], outline: .008 })); b.p = [0, .22 * sc, 0]; b.s = [.5 * sc, .32 * sc, .4 * sc]; }
    else if (k === 'meja') { n.add(mk(m('mejatop', () => box(1.3, .09, .7)), { tint: col || [.55, .36, .22], outline: .008 })).p = [0, .75, 0]; for (const sx of [-1, 1]) for (const sz of [-1, 1]) n.add(mk(m('mejaleg', () => box(.08, .72, .08)), { tint: [.4, .26, .16] })).p = [sx * .56, .36, sz * .26]; n.s = [sc, sc, sc]; }
    else if (k === 'papan') {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = '#e9d2a0'; x.fillRect(0, 0, 512, 256); x.strokeStyle = '#5a3a1e'; x.lineWidth = 14; x.strokeRect(7, 7, 498, 242);
      x.fillStyle = '#2b1a10'; x.font = 'bold 74px Poppins, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const L = (spec.teks || '').split('\n'); L.forEach((l, ii) => x.fillText(l, 256, 128 + (ii - (L.length - 1) / 2) * 84));
      const tex = gx.texture(cv, false);
      n.add(mk(m('papanpost', () => cylinder(.04, .04, 1.4, 8)), { tint: [.4, .27, .16] }));
      const bd = n.add(mk(m('papanbd', () => box(1.2, .6, .06)), { tint: [1, 1, 1], tex, outline: .008 })); bd.p = [0, 1.5, 0]; bd.texScale = [-1, 1]; n.s = [sc, sc, sc];
    }
  }
  update(t, ts, W) {
    const s = this.spec, x = W.wx(s.x), z = s.z !== undefined ? s.z : .55; let y = W.levY;
    if (s.jenis === 'padi') { y = W.levY; } this.node.p = [x, y, z];
    if (s.anim === 'jatuh') this.node.p[1] += (1 - ease((ts - (s.mulai || .3)) / .6)) * 6;
    if (s.anim === 'muncul') { const k = back((ts - (s.mulai || .2)) / .45); this.node.s = [k, k, k]; }
    if (s.anim === 'goyang') this.node.r = [0, 0, Math.sin(t * 6) * .06];
    if (s.anim === 'melayang') this.node.p[1] += .3 + Math.sin(t * 3) * .1;
    if (s.rebah !== undefined) { const kk = sst2((ts / W.dur - s.rebah) / .07); this.node.r = [0, 0, kk * (s.sudut || 1.3) * (s.arah || 1)]; }
    if (s.rebahPermanen) this.node.r = [0, 0, (s.sudut || 1.3) * (s.arah || 1)];
  }
}
const sst2 = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
function makeProp(gx, spec, i) {
  switch (spec.jenis) {
    case 'hantu': return new HantuProp(gx, spec, i);
    case 'tikus': return new TikusProp(gx, spec, i);
    case 'rubuha': return new RubuhaProp(gx, spec, i);
    case 'ikan': return new FishProp(gx, spec, i);
    case 'parit': return new ParitProp(gx, spec, i);
    case 'tanah': return new TanahFx(gx, spec, i);
    case 'kabut': return new KabutFx(gx, spec, i);
    case 'hujan-ikan': return new HujanIkanFx(gx, spec, i);
    case 'karung': return new KarungProp(gx, spec, i);
    case 'hektar': return new HektarFx(gx, spec, i);
    case 'kios': return new KiosProp(gx, spec, i);
  }
  return new SimpleProp(gx, spec, i);
}
