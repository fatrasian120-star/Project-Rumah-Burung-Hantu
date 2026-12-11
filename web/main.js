'use strict';
// ============================================================================
// main.js — menjalankan scene: aktor, kamera, props, overlay. Dipanggil oleh render.js (Playwright)
// ============================================================================
const FRAME_W = 2.9, wx = x => (x - .5) * FRAME_W;
let ST, WORLD, SB, CHARS = {}, STARTS = [], SCENEPROPS = {}, FXCTX;
const $ = id => document.getElementById(id);

window.boot = (sb) => {
  SB = sb; ST = new Stage($('gl'), 720, 1280); WORLD = buildSawah(ST.gx); ST.renderShadowStatic(WORLD);
  FXCTX = $('fxc').getContext('2d'); let acc = 0; STARTS = sb.scenes.map(s => { const a = acc; acc += s.durasi; return a; });
  for (const id in sb.tokoh) CHARS[id] = new Char(ST.gx, sb.tokoh[id], id);
  return { tris: WORLD.statics.reduce((a, n) => a + n.mesh.count / 3, 0), chunks: WORLD.statics.length, clumps: WORLD.clumps, samples: ST.samples };
};

function scenePropsFor(si) {
  if (SCENEPROPS[si]) return SCENEPROPS[si];
  const s = SB.scenes[si], arr = []; (s.props || []).forEach((p, i) => { if (p.jenis === 'teks') return; arr.push(makeProp(ST.gx, p, si * 10 + i)); });
  return (SCENEPROPS[si] = arr);
}

// ---- cahaya: 'senja' (bawaan dunia), 'pagi', 'siang', 'malam' + campuran waktu {dari, ke, k0, k1}
const LOOKS = {
  pagi:  { zen: [.30, .52, .88], mid: [.66, .80, .96], hor: [1, .86, .66], sunCol: [1, .94, .78], sunDir: V.norm([-.2, .20, -.96]), keyDir: V.norm([.45, .62, .62]), keyCol: [1.12, 1.04, .92], amb: [.62, .68, .86], ground: [.46, .40, .36], rimDir: V.norm([-.2, .20, -.96]), rimCol: [1, .86, .64], fogCol: [.86, .80, .76], fogD: .0150, waterDeep: [.12, .30, .34], rayCol: [1, .88, .66], ink: [.11, .08, .14] },
  siang: { zen: [.22, .50, .92], mid: [.55, .78, .98], hor: [.92, .95, 1], sunCol: [1, .98, .9], sunDir: V.norm([.2, .75, -.6]), keyDir: V.norm([-.3, .85, .45]), keyCol: [1.2, 1.12, 1.0], amb: [.66, .72, .9], ground: [.46, .42, .38], rimDir: V.norm([.2, .75, -.6]), rimCol: [1, .95, .8], fogCol: [.80, .88, .96], fogD: .010, waterDeep: [.10, .32, .40], rayCol: [1, .95, .8], ink: [.11, .08, .14] },
  malam: { zen: [.015, .03, .11], mid: [.04, .08, .21], hor: [.12, .17, .33], sunCol: [.80, .88, 1], sunDir: V.norm([-.30, .34, -.89]), keyDir: V.norm([.32, .62, .70]), keyCol: [.58, .66, 1.0], amb: [.30, .36, .60], ground: [.12, .15, .24], rimDir: V.norm([-.30, .34, -.89]), rimCol: [.50, .62, 1], fogCol: [.05, .08, .17], fogD: .0165, waterDeep: [.01, .05, .11], rayCol: [.48, .6, .95], ink: [.03, .04, .09] },
};
const mixV = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k;
function lookFor(s, t, dur) {
  const c = s.cahaya; if (!c || c === 'senja') return null;
  const get = n => n === 'senja' ? WORLD.look : LOOKS[n]; let A, B, k = 0;
  if (typeof c === 'string') return LOOKS[c];
  A = get(c.dari); B = get(c.ke); k = ease(clamp((t / dur - (c.k0 ?? 0)) / Math.max((c.k1 ?? 1) - (c.k0 ?? 0), .01)));
  const o = {}; for (const key in A) o[key] = key === 'sunDir' || key === 'keyDir' || key === 'rimDir' ? V.norm(mixV(A[key], B[key], k)) : mixV(A[key], B[key], k); return o;
}
// ---- transisi antar-scene: overlay #tr. jenis: hitam | putih | sapu | iris | zoom
function transisi(s, t, dur) {
  const el = $('tr'), gl = $('gl'), tr = s.transisi || {}; let op = 0, bg = '#000', tf = '', clip = '', glT = '';
  const A = tr.masuk, B = tr.keluar, ma = tr.mdur ?? .35, kb = tr.kdur ?? .3;
  const phase = (kind, k, isIn) => {   // k: 0..1 kemajuan; isIn: sedang masuk (layar terbuka) / keluar (layar menutup)
    const e = ease(clamp(k)), cover = isIn ? 1 - e : e;
    if (kind === 'hitam' || kind === 'putih') { bg = kind === 'putih' ? '#fff' : '#000'; op = Math.max(op, cover); }
    else if (kind === 'sapu') { bg = '#12102a'; op = 1; tf = `translateX(${isIn ? e * 1180 : -1180 + e * 1180}px) skewX(-8deg)`; }
    else if (kind === 'iris') { bg = '#000'; op = 1; const r = (isIn ? e : 1 - e) * 1250; clip = `radial-gradient(circle at ${tr.ix ?? 50}% ${tr.iy ?? 55}%, transparent ${r}px, #000 ${r + 2}px)`; if (isIn ? e >= 1 : e <= 0) op = 0; }
    else if (kind === 'zoom') { const z = isIn ? 1.22 - .22 * e : 1 + .22 * e; glT = `scale(${z})`; bg = '#000'; op = Math.max(op, cover * .85); }
  };
  if (A === 'lebur' && t < ma && window.PREV_IMG) { el.style.background = `url(${window.PREV_IMG}) 0 0 / 1080px 1920px no-repeat`; el.style.opacity = 1 - ease(clamp(t / ma)); el.style.transform = ''; gl.style.transform = ''; return; }
  if (A && A !== 'lebur' && t < ma) phase(A, t / ma, true); if (B && t > dur - kb) phase(B, (t - (dur - kb)) / kb, false);
  el.style.opacity = op; el.style.background = clip || bg; el.style.transform = tf; gl.style.transform = glT; gl.style.transformOrigin = '50% 55%';
}

function cameraFor(si, t, s, focusPos) { const c0 = cameraBase(si, t, s, focusPos); if (s.hentak) { const k = t - s.hentak.t * s.durasi; if (k > 0 && k < .6) { const e = Math.exp(-k * 7) * (s.hentak.amp || .06); c0.pos[1] += Math.sin(k * 55) * e; c0.pos[0] += Math.sin(k * 41) * e * .5; c0.target[1] += Math.sin(k * 55) * e * .6; } } return c0; }
function cameraBase(si, t, s, focusPos) {
  const dur = s.durasi, p = ease(t / dur), cam = s.kamera || ['geser-kanan', 'geser-kiri'][si % 2];
  if (typeof cam === 'object' && cam.orbit) {   // kamera mengorbit: {c:[x,y,z] pusat, r, h, a0, a1 (derajat), t0, t1 (target), fov, aper}
    const o = cam.orbit, u = clamp(t / dur), k = u * .85 + ease(u) * .15, a = lerp(o.a0, o.a1, k) * PI / 180;
    return { pos: [o.c[0] + o.r * Math.sin(a), o.h + Math.sin(t * 1.1) * .015, o.c[2] - o.r * Math.cos(a)], target: o.t0.map((v, j) => lerp(v, (o.t1 || o.t0)[j], k)), fov: o.fov ?? 40, aper: o.aper ?? .8 };
  }
  if (typeof cam === 'object') {   // kamera kunci-frame: [{t:0..1, pos:[x,y,z], target:[x,y,z], fov, aper}, ...]
    const ks = cam.kunci, u = t / dur; let i = 0; while (i < ks.length - 2 && u > ks[i + 1].t) i++;
    const A = ks[i], B = ks[Math.min(i + 1, ks.length - 1)], k = B.t === A.t ? 1 : ease((u - A.t) / (B.t - A.t));
    const L = (a, b) => a.map((v, j) => lerp(v, b[j], k));
    const o = { pos: L(A.pos, B.pos), target: L(A.target, B.target), fov: lerp(A.fov ?? 40, B.fov ?? 40, k), aper: lerp(A.aper ?? .8, B.aper ?? .8, k) };
    o.pos[0] += Math.sin(t * .8 + si) * .02; o.pos[1] += Math.sin(t * 1.1 + si * 2) * .012; return o;
  }
  let cx = 0, cy = 1.30, cz = 6.4, tx = 0, ty = 1.22, tz = 0, fov = 40, aper = .8;
  if (cam === 'geser-kanan') { cx = -.55 + 1.1 * p; tx = cx * .6; }
  else if (cam === 'geser-kiri') { cx = .55 - 1.1 * p; tx = cx * .6; }
  else if (cam === 'zoom-in') { cz = 7.0 - 1.7 * p; }
  else if (cam === 'zoom-out') { cz = 5.2 + 1.7 * p; }
  else if (cam === 'dekat') {
    const k = ease(t / .55), f = focusPos || [0, 1.5, 0];
    cx = lerp(0, f[0] + .35, k); cy = lerp(1.30, f[1] + .05, k); cz = lerp(6.4, 2.35, k); tx = lerp(0, f[0], k); ty = lerp(1.22, f[1] - .02, k); fov = lerp(38, 33, k); aper = lerp(.8, 2.4, k);
  }
  if (si > 0 && cam !== 'dekat') cx += (1 - ease(t / .4)) * (si % 2 ? .5 : -.5);
  cx += Math.sin(t * .8 + si) * .035; cy += Math.sin(t * 1.1 + si * 2) * .02;
  if (s.efek === 'guncang' || s.efek === 'puing') { const q = Math.max(0, 1 - t / .9); cx += Math.sin(t * 60) * .07 * q; cy += Math.cos(t * 53) * .05 * q; }
  return { pos: [cx, cy, cz], target: [tx, ty, tz], fov, aper };
}

window.drawFrame = (si, t) => {
  const s = SB.scenes[si], dur = s.durasi, gt = STARTS[si] + t; UI.begin();
  const present = new Set(), info = {}, W = { wx, levY: WORLD.levY, waterY: 0, chars: CHARS, info, dur };
  let focusPos = null;
  for (const a of (s.aktor || [])) {
    const ch = CHARS[a.id]; if (!ch) continue; present.add(a.id);
    const x0 = a.x ?? .5, x1 = a.jalan_ke ?? x0, wk = clamp((t / dur - (a.mulai || 0)) / Math.max(a.lama ?? .85, .05));
    const walking = x1 !== x0, mv = walking ? wk : 0, mj = a.maju ? ease(clamp((t / dur - (a.maju_mulai || 0)) / ((a.maju_akhir || 1) - (a.maju_mulai || 0)))) : 0, ax = lerp(x0, x1, mv) + (a.maju || 0) * mj;   // jalan: kecepatan konstan
    let act = a.aksi || 'diam', mt = t; const sw = (a.ganti ?? .6) * dur;
    // fase langkah mengikuti jarak tempuh (1 siklus = 1.36 m) -> kaki tidak "meluncur" & tidak jalan di tempat
    const dist = Math.abs(ax - x0) * FRAME_W, ph = dist / 1.36 * 2 * PI;
    const amp = walking ? Math.min(1, Math.min(wk, 1 - wk) / .07) : 0;
    if (act === 'jalan') act = 'diam';
    let P;
    if (a.aksi_akhir && t > sw) { act = a.aksi_akhir; mt = t - sw; const k = clamp(mt / .22); P = lerpPose(poseOf(a.aksi && a.aksi !== 'jalan' ? a.aksi : 'diam', gt, t), poseOf(act, gt, mt), ease(k)); }
    else P = poseOf(act, gt, mt);
    if (amp > 0) { const B = P; P = lerpPose(P, poseOf('jalan', gt, mt, ph), Math.min(1, amp)); for (const k of ['tool', 'hand', 'spray', 'pour', 'lift']) if (B[k] !== undefined) P[k] = B[k]; act = 'jalan'; }
    if (a.maju && act === 'gali' && mj > 0 && mj < 1) { const st = Math.abs((a.maju || 0) * mj) * FRAME_W / .62 * 2 * PI; P.lL = .32 + Math.sin(st) * .26; P.lR = -.26 - Math.sin(st) * .26; }
    if (a.geleng) { const g = clamp((t - (a.geleng.mulai ?? 0) * dur) / .25); const G = poseOf('geleng', gt, mt); for (const k of ['hy', 'hx', 'smile', 'browA', 'eye', 'mo']) P[k] = lerp(P[k], G[k], g); }
    if (a.noleh) { const g = ease(clamp((t - (a.noleh.mulai ?? 0) * dur) / .5)); P.hy = lerp(P.hy, (x1 >= x0 ? 1 : -1) * .95, g); P.hx = lerp(P.hx, .05, g); P.smile = lerp(P.smile, .1, g); P.browL = lerp(P.browL, .3, g); P.browR = lerp(P.browR, .3, g); }
    let face = a.hadap ?? (x1 >= x0 ? 1 : -1); if (amp > 0) face = x1 >= x0 ? 1 : -1;
    ch.spec.hadap = face; ch.setTransform(wx(ax), a.z ?? 0, (amp > .5 ? face * 1.15 : (a.yaw !== undefined && act !== 'jalan' ? (a.yaw_akhir !== undefined ? lerp(a.yaw, a.yaw_akhir, ease((t - sw) / .4)) : a.yaw) : face * .5)), a.skala ? .92 * a.skala : .92); ch.root.p[1] = WORLD.levY;
    if (a.lihat_atas) { const g = ease(clamp((t / dur - (a.lihat_atas.mulai || 0)) / .14)); P.hx = lerp(P.hx, a.lihat_atas.hx ?? -.42, g); P.looky = lerp(P.looky || 0, a.lihat_atas.looky ?? .95, g); P.hy = lerp(P.hy, a.lihat_atas.hy || 0, g); if (a.lihat_atas.senyum !== undefined) P.smile = lerp(P.smile, a.lihat_atas.senyum, g); }
    { // lip-sync: mulut mengikuti amplitudo suara narasi (hero = narator; Pak Haji saat mengucap kutipan bubble)
      const env = (window.ENVA && ENVA[Math.min(ENVA.length - 1, Math.max(0, Math.round(gt * 60)))]) || 0;
      const bsp = s.bubble && s.bubble.oleh === a.id && t >= (s.bubble.mulai ?? .15) * dur;
      const narr = a.id === 'hero' && !(s.bubble && s.bubble.oleh !== 'hero'), calm = ['diam', 'bicara', 'tunjuk', 'jalan', 'tolak', 'pikir', 'sombong', 'duduk', 'jongkok_diam'].includes(act);
      if (window.ENVA && calm && (bsp || narr)) { const e = Math.min(1, env * 1.25); P.mo = e > .12 ? .15 + e * .75 : 0; P.mw = .9 + e * .25; P.smile = P.mo ? .1 : Math.max(P.smile, .3); }
      else if (window.ENVA && act === 'bicara') P.mo = 0; }
    if (!P.lookx) { const o = (s.aktor || []).find(q => q !== a && CHARS[q.id]); if (o) { const ox = o.jalan_ke !== undefined ? lerp(o.x ?? .5, o.jalan_ke, clamp((t / dur - (o.mulai || 0)) / Math.max(o.lama ?? .85, .05))) : (o.x ?? .5); P.lookx = Math.sign(ox - ax) * .45; } }
    if (amp === 0 && act !== 'tarik') { const ph0 = a.id.length * 1.7; P.lean = (P.lean || 0) + Math.sin(gt * 1.9 + ph0) * .014; P.hy = (P.hy || 0) + Math.sin(gt * .7 + ph0) * .05; P.hx = (P.hx || 0) + Math.sin(gt * 1.3 + ph0) * .02; }   // napas & bobot badan: tidak kaku
    ch.apply(P, gt); ch.root.update(null); info[a.id] = { act, mt, ax, a, P };
    if (a.id === (s.fokus || (s.bubble || {}).oleh) || !focusPos) focusPos = [wx(ax), WORLD.levY + 1.5, 0];
  }
  const props = scenePropsFor(si); const dyn = [];
  for (const id in CHARS) { CHARS[id].root.visible = present.has(id); dyn.push(CHARS[id].root); }
  for (const p of props) { p.update(gt, t, W); dyn.push(p.node); for (const e of (p.extra || [])) dyn.push(e); }
  const cam = cameraFor(si, t, s, focusPos), dist = V.len(V.sub(cam.pos, cam.target));
  if (s.sawah === 'kering') { if (!window.MUD) { const mn = new Node(ST.gx.cached('mud', () => box(240, .04, 90))); mn.tint = [.36, .25, .17]; mn.noShadow = true; mn.p = [0, .0, -46.3]; window.MUD = mn; } dyn.push(window.MUD); }
  let lk = lookFor(s, t, dur); if (s.kabut !== undefined) lk = Object.assign({}, lk || WORLD.look, { fogD: (lk || WORLD.look).fogD * s.kabut }); const ov = {}; if (s.sawah === 'kering') ov.water = []; if (lk) ov.look = Object.assign({}, WORLD.look, lk); window.NIGHT = s.cahaya === 'malam' || (s.cahaya && s.cahaya.ke === 'malam' && t / dur > .5);
  ST.renderFrame({ world: Object.keys(ov).length ? Object.assign({}, WORLD, ov) : WORLD, dyn, cam, time: gt, focus: dist, aper: cam.aper, maxR: 7, bloom: .30, rays: .38, skyCoc: .22, flash: s.efek === 'kilat' ? (t >= (s.kilatT || 0) * dur ? Math.max(0, 1 - (t - (s.kilatT || 0) * dur) / .25) * .8 : 0) : 0 });
  // ------- overlay
  const scr = (id, dy = 0) => { const h = CHARS[id].headWorld(); h[1] += dy; return ST.project(h); };
  for (const a of (s.aktor || [])) {
    const inf = info[a.id]; if (!inf) continue; const [sx, sy] = scr(a.id, .18);
    if (a.label) UI.label(a.id, a.label, sx, sy - 30, a.warnaLabel);
    const k = clamp(inf.mt / .25);
    if (inf.act === 'tertawa') UI.emote('ha' + a.id, (Math.floor(gt * 4) % 2) ? 'HA HA!' : 'HA HA', sx + (info[a.id].a.hadap < 0 ? -190 : 190), sy + 10, 1, Math.sin(gt * 9) * 7, 'ha');
    if (inf.act === 'kaget') UI.emote('ex' + a.id, '!', sx, sy - 70, k, Math.sin(gt * 30) * 5, 'ex');
    if (inf.act === 'pikir') UI.thought(a.id, sx, sy, gt);
  }
  if (s.bubble && info[s.bubble.oleh]) { const [sx, sy] = scr(s.bubble.oleh, .08); UI.bubble(s.bubble.teks.replace(/^["“]|["”]$/g, ''), sx, sy, (t - dur * (s.bubble.mulai ?? .15)) / .35); }
  (s.props || []).forEach((p, i) => { if (p.jenis === 'teks') UI.card({ jenis: 'starburst', teks: p.teks, sub: p.sub, mulai: p.mulai ?? .2, x: .5, y: .3 }, t, dur, 100 + i); });
  (s.kartu || []).forEach((c, i) => UI.card(c, t, dur, i));
  window.NO_BIRDS = SB.ambien && SB.ambien.burung === false; transisi(s, t, dur);
  UI.caption(s.narasi, t, dur, s.bicara); UI.hide(); UI.fx(FXCTX, gt, si);
  return true;
};
