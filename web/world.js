'use strict';
// ============================================================================
// world.js — dunia 3D "sawah" (senja): petak air + padi, pematang, kelapa, rumah panggung,
// pegunungan berlapis, orang-orangan sawah, bangau. Semua dibangun prosedural & di-batch per sel.
// ============================================================================
const LEVEE_Y = 0.10;   // tinggi pematang tempat tokoh berdiri
const WATER_Y = 0.0;

class Batch {
  constructor(gx) { this.gx = gx; this.cells = new Map(); }
  geo(kind, x, z) {
    const k = kind + ':' + Math.floor(x / 14) + ':' + Math.floor(z / 14);
    let g = this.cells.get(k); if (!g) { g = new Geo(); g.kind = kind; this.cells.set(k, g); } return g;
  }
  // tambahkan primitif yang sudah ditransformasi, dengan uv = (emisif, sway)
  prim(kind, src, m, tint, emis = 0, sway = 0) {
    const c = M.pt(m, [0, 0, 0]), dst = this.geo(kind, c[0], c[2]), base = dst.n, nm = M.nm(m);
    for (let k = 0; k < src.v.length; k += STRIDE) {
      const p = M.pt(m, [src.v[k], src.v[k + 1], src.v[k + 2]]), n = M.nrm(nm, [src.v[k + 3], src.v[k + 4], src.v[k + 5]]);
      const sw = typeof sway === 'function' ? sway(p) : sway;
      dst.v.push(p[0], p[1], p[2], n[0], n[1], n[2], src.v[k + 6] * tint[0], src.v[k + 7] * tint[1], src.v[k + 8] * tint[2], emis, sw);
    }
    for (const i of src.i) dst.i.push(base + i);
  }
  // silinder/kerucut di antara dua titik
  tube(kind, a, b, r0, r1, col, seg = 8, emis = 0, sway = 0) {
    const d = V.sub(b, a), L = V.len(d); if (L < 1e-5) return; const dn = V.mul(d, 1 / L);
    let u = V.cross(dn, Math.abs(dn[1]) < .95 ? [0, 1, 0] : [1, 0, 0]); u = V.norm(u); const w = V.cross(dn, u);
    const dst = this.geo(kind, a[0], a[2]), base = dst.n, sl = (r0 - r1) / L, nl = Math.hypot(1, sl);
    for (let k = 0; k < 2; k++) for (let j = 0; j <= seg; j++) {
      const th = 2 * PI * j / seg, rad = [u[0] * Math.cos(th) + w[0] * Math.sin(th), u[1] * Math.cos(th) + w[1] * Math.sin(th), u[2] * Math.cos(th) + w[2] * Math.sin(th)];
      const p = k ? V.add(b, V.mul(rad, r1)) : V.add(a, V.mul(rad, r0)), n = V.norm(V.add(V.mul(rad, 1 / nl), V.mul(dn, sl / nl)));
      const swv = typeof sway === 'function' ? sway(p) : sway;
      dst.v.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2], emis, swv);
    }
    for (let j = 0; j < seg; j++) { const i0 = base + j, i1 = i0 + 1, i2 = i0 + seg + 1, i3 = i2 + 1; dst.tri(i0, i2, i3); dst.tri(i0, i3, i1); }
  }
  // segitiga bebas (satu warna per verteks)
  tri(kind, p0, p1, p2, c0, c1, c2, n, s0 = 0, s1 = 0, s2 = 0, emis = 0) {
    const dst = this.geo(kind, p0[0], p0[2]), b = dst.n;
    dst.v.push(p0[0], p0[1], p0[2], n[0], n[1], n[2], c0[0], c0[1], c0[2], emis, s0);
    dst.v.push(p1[0], p1[1], p1[2], n[0], n[1], n[2], c1[0], c1[1], c1[2], emis, s1);
    dst.v.push(p2[0], p2[1], p2[2], n[0], n[1], n[2], c2[0], c2[1], c2[2], emis, s2);
    dst.i.push(b, b + 1, b + 2);
  }
  nodes() {
    const out = [];
    for (const g of this.cells.values()) {
      if (!g.i.length) continue;
      const n = new Node(this.gx.mesh(g)); n.world = M.id();
      if (g.kind === 'foliage') { n.cull = false; n.wind = .10; n.uvEmis = false; }
      else if (g.kind === 'trunk') { n.cull = true; n.wind = 0; n.uvEmis = false; }
      else if (g.kind === 'far') { n.cull = false; n.wind = 0; n.uvEmis = false; n.noShadow = true; n.toon = .2; }
      else { n.cull = true; n.wind = 0; n.uvEmis = true; }
      out.push(n);
    }
    return out;
  }
}

function blade(B, kind, x, z, h, w, phi, c0, c1, lean = .35, y0 = 0) {
  const ux = -Math.sin(phi) * w, uz = Math.cos(phi) * w, dx = Math.cos(phi) * h * lean, dz = Math.sin(phi) * h * lean;
  const n = V.norm([Math.cos(phi) * .5, .85, Math.sin(phi) * .5]);
  B.tri(kind, [x + ux, y0, z + uz], [x - ux, y0, z - uz], [x + dx, y0 + h, z + dz], c0, c0, c1, n, 0, 0, 1);
}

function buildSawah(gx, opt = {}) {
  const B = new Batch(gx), R = rng(20261202), rr = (a, b) => a + (b - a) * R();
  const look = {
    zen: [.10, .09, .32], mid: [.44, .30, .58], hor: [1, .66, .40], sunCol: [1, .86, .58], sunDir: V.norm([.13, .15, -.98]),
    keyDir: V.norm([-.5, .58, .64]), keyCol: [1.15, .98, .80], amb: [.52, .54, .80], ground: [.44, .34, .38],
    rimDir: V.norm([.13, .15, -.98]), rimCol: [1, .72, .42], fogCol: [.82, .58, .60], fogD: .0165, waterDeep: [.08, .22, .26],
    rayCol: [1, .76, .5], ink: [.11, .07, .15],
  };
  // ---------------------------------------------------------------- tanah dasar
  const earth = [.30, .21, .17], plain = [.34, .45, .26];
  B.prim('solid', box(300, .3, 260), M.T(0, -.30, -110), earth);                // lumpur dasar
  B.prim('solid', box(300, .2, 80), M.T(0, .0, -150), plain, 0, 0);             // dataran hijau di kejauhan
  // pematang utama (tempat tokoh berdiri)
  B.prim('solid', box(260, .34, 14), M.T(0, LEVEE_Y - .17, 5.7), [.50, .38, .27]);
  // lapisan permukaan pematang: tanah, rumput & kerikil
  for (let i = 0; i < 1900; i++) {
    const x = rr(-30, 30), z = rr(-1.0, 9), k = R();
    const c = k < .45 ? [rr(.36, .42), rr(.44, .50), rr(.22, .27)] : k < .7 ? [rr(.46, .52), rr(.38, .43), rr(.28, .32)] : [rr(.42, .48), rr(.30, .35), rr(.22, .26)];
    B.prim('solid', disc(rr(.05, .2), 8), M.mul(M.T(x, LEVEE_Y + .004 + k * .003, z), M.S(rr(.7, 1.5), 1, rr(.4, 1))), c);
  }
  // variasi tanah: bercak besar lembut (lumut/lumpur kering/tanah gelap), jejak roda & rumput liar
  for (let i = 0; i < 160; i++) { const k = R(), c = k < .4 ? [.38, .42, .24] : k < .75 ? [.40, .29, .21] : [.58, .45, .33]; B.prim('solid', disc(rr(.5, 1.6), 10), M.mul(M.T(rr(-26, 26), LEVEE_Y + .002 + R() * .002, rr(-.9, 8.5)), M.S(rr(.8, 2.2), 1, rr(.35, .8))), c); }
  for (const zz of [1.5, 1.95]) B.prim('solid', box(60, .006, .09), M.T(0, LEVEE_Y + .008, zz), [.30, .22, .17]);
  for (let i = 0; i < 700; i++) { const x = rr(-26, 26), z = rr(-.9, 8.5); if (Math.abs(z - 1.7) < .5 && R() < .8) continue; const g = rr(.9, 1.15); for (let j = 0; j < 3; j++) blade(B, 'foliage', x + rr(-.04, .04), z + rr(-.04, .04), rr(.07, .2), rr(.012, .02), rr(0, 6.28), [.30 * g, .42 * g, .20 * g], [.52 * g, .58 * g, .28 * g], .4, LEVEE_Y); }
  for (let i = 0; i < 140; i++) B.prim('solid', sphere(1, 7, 5), M.mul(M.T(rr(-14, 14), LEVEE_Y + .01, rr(-.7, 8)), M.S(rr(.04, .12), rr(.03, .07), rr(.04, .12))), mixc([.5, .45, .42], [.7, .66, .6], R()));
  // jalur setapak tanah yang lebih terang di tengah pematang
  B.prim('solid', box(60, .012, 2.2), M.T(0, LEVEE_Y + .006, 0.4), [.58, .47, .35]);
  // pematang silang & memanjang
  const lev = [];
  const levee = (x0, z0, x1, z1, wd, tag) => { const c = [(x0 + x1) / 2, (z0 + z1) / 2], L = [Math.abs(x1 - x0) || wd, Math.abs(z1 - z0) || wd];
    B.prim('solid', box(L[0], .3, L[1]), M.T(c[0], .02, c[1]), [.50, .36, .25]); B.prim('solid', box(L[0] - .02, .03, L[1] - .02), M.T(c[0], .17, c[1]), [.42, .50, .26]);
    lev.push([Math.min(x0, x1) - .15, Math.min(z0, z1) - .15, Math.max(x0, x1) + .15, Math.max(z0, z1) + .15]); };
  for (const x of [-27, -19, -12.5, -5.2, 6.6, 14, 21, 29]) levee(x - .22, -1.3, x + .22, -90, .44);
  for (const z of [-9.5, -19, -31, -46, -64]) levee(-80, z - .22, 80, z + .22, .44);
  // ---------------------------------------------------------------- air
  const water = [];
  { const g = new Geo(); const a = g.vert([-110, 0, -1.3], [0, 1, 0], [1, 1, 1]), b = g.vert([110, 0, -1.3], [0, 1, 0], [1, 1, 1]), c = g.vert([110, 0, -80], [0, 1, 0], [1, 1, 1]), d = g.vert([-110, 0, -80], [0, 1, 0], [1, 1, 1]);
    g.tri(a, b, c, false); g.tri(a, c, d, false); const n = new Node(gx.mesh(g)); n.world = M.id(); water.push(n); }
  // ---------------------------------------------------------------- padi
  const inLev = (x, z) => { for (const l of lev) if (x > l[0] && x < l[2] && z > l[1] && z < l[3]) return true; return false; };
  const fieldAge = (x, z) => { const h = Math.sin(Math.floor(x / 7.4) * 12.9898 + Math.floor(z / 9.5) * 78.233) * 43758.5; const f = h - Math.floor(h); return (z < -19 && f > .55) ? 1 : 0; };
  let clumps = 0;
  for (let z = -1.9; z > -62; z -= (.30 + .017 * Math.abs(z))) {
    const dx = .27 + .013 * Math.abs(z), lim = 6 + Math.abs(z) * .5;
    for (let x = -Math.min(lim * 2.2, 40); x < Math.min(lim * 2.2, 40); x += dx) {
      const px = x + rr(-.08, .08) * dx * 2, pz = z + rr(-.07, .07);
      if (inLev(px, pz)) continue;
      if (Math.abs(px) < 4.6 && pz > -5.2 && R() < .42) continue; clumps++;
      const old = fieldAge(px, pz), hh = old ? rr(.5, .7) : rr(.13, .22) * (1 + Math.abs(z) * .004);
      const c0 = old ? [.5, .5, .17] : [.09, .28, .12], c1 = old ? [.96, .78, .30] : [rr(.42, .56), rr(.74, .86), rr(.22, .3)];
      const nb = Math.abs(z) < 14 ? 5 : 3;
      for (let k = 0; k < nb; k++) blade(B, 'foliage', px + rr(-.05, .05), pz + rr(-.05, .05), hh * rr(.8, 1.15), (old ? .02 : .02) * (1 + Math.abs(z) * .03), rr(0, 2 * PI), c0, c1);
    }
  }
  // rumput di tepi pematang & di pematang depan
  const tuft = (x, z, hmin, hmax, nb = 7) => { const h0 = rr(hmin, hmax); for (let k = 0; k < nb; k++) blade(B, 'foliage', x + rr(-.08, .08), z + rr(-.08, .08), h0 * rr(.6, 1.2), rr(.012, .022), rr(0, 2 * PI), [.14, .30, .12], [rr(.5, .68), rr(.74, .88), rr(.25, .34)], .55); };
  for (let x = -30; x < 30; x += .22) { if (R() < .75) tuft(x + rr(-.1, .1), -1.18 + rr(-.1, .18), .22, .5, 6); }
  for (const lv of lev) { for (let t = 0; t < 70; t++) { if (R() < .5) tuft(rr(lv[0], lv[2]), rr(Math.max(lv[1], -60), Math.min(lv[3], -1.5)), .12, .3, 4); } }
  for (let i = 0; i < 260; i++) { const x = rr(-14, 14), z = rr(-.9, 9); if (Math.abs(x) < 2.2 && z > -.4 && z < 3.5 && R() < .85) continue; tuft(x, z, .12, .42, 5); }
  // bunga liar kecil
  for (let i = 0; i < 90; i++) { const x = rr(-9, 9), z = rr(-.9, 8); B.prim('solid', sphere(.028, 6, 4), M.T(x, LEVEE_Y + rr(.12, .3), z), R() < .5 ? [1, .95, .55] : [.98, .98, .95], .25); }
  // rumput tinggi di bingkai depan (diburamkan oleh DOF)
  for (const sx of [-1, 1]) for (let i = 0; i < 50; i++) tuft(sx * rr(1.5, 2.8), rr(3.4, 4.8), .45, .95, 6);
  // ---------------------------------------------------------------- kelapa
  const palm = (x, z, h, lean, seed, crown = 11) => {
    const r = rng(seed), y0 = z < -1 ? WATER_Y : LEVEE_Y, bend = lean, side = (r() - .5) * .08; let prev = [x, y0 - .1, z];
    const N = 12, pts = [prev];
    for (let i = 1; i <= N; i++) { const s = i / N; pts.push([x + bend * h * s * s, y0 + h * s, z + side * h * s * s]); }
    for (let i = 0; i < N; i++) { const s0 = i / N, s1 = (i + 1) / N; const r0 = .21 - .09 * s0, r1 = .21 - .09 * s1;
      const col = i % 2 ? [.40, .28, .20] : [.49, .36, .26]; B.tube('trunk', pts[i], pts[i + 1], r0, r1, col, 8); }
    const top = pts[N]; const frondSway = p => clamp((p[1] - top[1] + 1.5) / 4, 0, 1);
    for (let f = 0; f < crown; f++) {
      const th = f / crown * 2 * PI + r() * .5, L = rr(3.0, 3.9), droop = rr(.55, 1.0), up = rr(.5, 1.0);
      const dirx = Math.cos(th), dirz = Math.sin(th), sx = -dirz, sz = dirx, NS = 16; let rib = [];
      for (let i = 0; i <= NS; i++) { const s = i / NS; rib.push([top[0] + dirx * L * s * .82, top[1] + .15 + L * (up * s - droop * s * s * .95) * .85, top[2] + dirz * L * s * .82]); }
      for (let i = 1; i <= NS; i++) {
        const s = i / NS, p = rib[i], q = rib[i - 1], ll = (.55 + 1.25 * Math.sin(PI * clamp(s * .9 + .1))) * (1 - .15 * s) * 1.0;
        const al = V.norm(V.sub(p, q));
        for (const sd of [-1, 1]) {
          const out = V.norm(V.add(V.mul([sx * sd, 0, sz * sd], .85), [0, -.52, 0])), tip = V.add(V.add(p, V.mul(out, ll)), V.mul(al, ll * .45));
          const c0 = [.10, .27, .16], c1 = mixc([.34, .56, .26], [.55, .72, .32], s * .8);
          B.tri('foliage', p, V.add(p, V.mul(al, .22)), tip, c0, c0, c1, V.norm([0, .9, 0]), .3 * s, .3 * s, .55 + .6 * s);
        }
      }
    }
    for (let k = 0; k < 3; k++) B.prim('trunk', sphere(.14, 8, 6), M.T(top[0] + rr(-.25, .25), top[1] - .15, top[2] + rr(-.25, .25)), [.42, .45, .2]);
  };
  const palms = [[-5.6, -2.4, 9.5, .05], [6.4, -7.2, 10, -.06], [-9.3, -12.5, 11, .04], [11.2, -14.8, 10.5, -.05], [-16.5, -8.6, 10, .08], [17.5, -22, 11, -.04], [-2.5, -30, 11.5, .05],
    [8.5, -35, 12, -.03], [-22, -26, 11, .05], [26, -18, 10.5, -.07], [1, -52, 12.5, .02], [-12, -48, 12, .05], [20, -56, 12.5, -.03], [-27, -60, 12, .04], [-6, -66, 13, -.02], [12, -70, 13, .03], [31, -40, 12, -.05], [-33, -38, 12, .06]];
  palms.forEach((p, i) => palm(p[0], p[1], p[2], p[3], 100 + i * 37));
  // semak/pohon rimbun pembatas dataran jauh
  for (let i = 0; i < 70; i++) { const x = rr(-120, 120), z = rr(-96, -80); B.prim('foliage', sphere(rr(2.5, 5), 8, 6), M.mul(M.T(x, rr(1.2, 3.4), z), M.S(1.5, 1, 1)), mixc([.18, .32, .2], [.26, .42, .24], R()), 0, 0); }
  // ---------------------------------------------------------------- rumah panggung
  const hut = (x, z, ry, sc, roofCol, lit) => {
    const m0 = M.mul(M.T(x, 0, z), M.mul(M.RY(ry), M.S(sc, sc, sc))), P = (a, b, c) => M.pt(m0, [a, b, c]);
    const place = (g, a, b, c, col, emis = 0, rot = null, scl = null) => { let m = M.T(a, b, c); if (rot) m = M.mul(m, M.mul(M.RY(rot[1] || 0), M.mul(M.RX(rot[0] || 0), M.RZ(rot[2] || 0)))); B.prim('solid', g, M.mul(m0, m), col, emis); };
    const wood = [.60, .41, .27], dark = [.32, .21, .15];
    for (const [px, pz] of [[-1.4, -1.1], [1.4, -1.1], [-1.4, 1.1], [1.4, 1.1], [0, -1.1], [0, 1.1]]) B.tube('solid', P(px, -.1, pz), P(px, 1.25, pz), .085 * sc, .085 * sc, dark, 7);
    place(box(3.3, .14, 2.7), 0, 1.28, 0, [.55, .38, .25]);
    place(box(3.0, 1.5, 2.4), 0, 2.1, 0, wood);
    for (let i = 0; i < 6; i++) place(box(3.02, .035, 2.42), 0, 1.5 + i * .25, 0, [.50, .34, .22]);
    place(box(.8, 1.15, .06), -.6, 1.95, 1.21, dark);
    place(box(.64, .56, .06), .85, 2.25, 1.21, [.25, .17, .12]); place(box(.5, .42, .07), .85, 2.25, 1.23, [1, .78, .42], lit ? 1 : .0);
    place(box(.06, .56, .64), 1.51, 2.25, .1, [.25, .17, .12]); place(box(.07, .42, .5), 1.53, 2.25, .1, [1, .78, .42], lit ? 1 : 0);
    place(box(3.4, .1, 1.0), 0, 1.28, 1.85, [.52, .36, .24]);
    for (const px of [-1.5, 1.5]) B.tube('solid', P(px, 1.3, 2.3), P(px, 2.2, 2.3), .05 * sc, .05 * sc, dark, 6);
    place(box(3.1, .05, .05), 0, 2.15, 2.3, dark);
    for (const sx of [-1, 1]) { B.tube('solid', P(1.0 + sx * .25, 0, 3.3), P(1.0 + sx * .25, 1.3, 2.4), .035 * sc, .035 * sc, dark, 5); }
    for (let i = 0; i < 5; i++) place(box(.5, .035, .06), 1.0, .25 + i * .24, 3.15 - i * .18, dark);
    // atap pelana
    for (const sd of [-1, 1]) { place(box(4.0, .14, 2.05), 0, 3.55, sd * .9, roofCol, 0, [sd * -.62, 0, 0]); }
    place(box(4.05, .16, .22), 0, 4.12, 0, mulc(roofCol, .8));
    B.tri('solid', P(-1.5, 2.85, 1.2), P(1.5, 2.85, 1.2), P(0, 4.08, 1.2), wood, wood, wood, V.norm(M.nrm(M.nm(m0), [0, 0, 1])));
    B.tri('solid', P(-1.5, 2.85, -1.2), P(1.5, 2.85, -1.2), P(0, 4.08, -1.2), wood, wood, wood, V.norm(M.nrm(M.nm(m0), [0, 0, -1])));
  };
  hut(-6.2, -10.2, .35, 1.3, [.70, .30, .20], true); hut(6.6, -8.8, -.3, 1.15, [.38, .27, .17], true); hut(-15.5, -13, .15, 1.3, [.66, .28, .18], true);
  hut(15.5, -14, -.45, 1.2, [.40, .28, .18], true); hut(-25, -20, .5, 1.2, [.36, .26, .17], true); hut(26, -22, -.2, 1.3, [.68, .3, .2], true); hut(-2, -26, .1, 1.2, [.4, .28, .18], true);
  // ---------------------------------------------------------------- perkampungan di belakang pematang (terlihat dari sisi sawah)
  B.prim('solid', box(320, .3, 90), M.T(0, LEVEE_Y - .17, 57.7), [.46, .40, .27]);                       // tanah kampung
  B.prim('solid', box(320, .012, 3.4), M.T(0, LEVEE_Y + .004, 17.5), [.62, .52, .40]);                    // jalan kampung
  for (let i = 0; i < 260; i++) B.prim('solid', disc(rr(.4, 1.6), 9), M.mul(M.T(rr(-60, 60), LEVEE_Y + .002, rr(13, 60)), M.S(rr(.8, 2), 1, rr(.5, 1))), R() < .55 ? [.36, .45, .24] : [.44, .35, .25]);
  const village = [[-9, 24, 3.3, [.70, .30, .20]], [-2.5, 30, 3.0, [.38, .27, .17]], [5.5, 23, 3.4, [.66, .28, .18]], [12.5, 29, 3.0, [.40, .28, .18]], [-16, 31, 3.2, [.36, .26, .17]], [20, 25, 3.2, [.68, .3, .2]],
    [-24, 24, 3.4, [.4, .28, .18]], [0, 40, 3.0, [.7, .3, .2]], [-12, 42, 3.1, [.38, .27, .17]], [11, 43, 3.2, [.64, .28, .18]], [27, 36, 3.0, [.4, .28, .18]]];
  village.forEach(v => hut(v[0], v[1], v[2] + (R() - .5) * .25, 1.3, v[3], true));
  for (let i = 0; i < 16; i++) palm(rr(-34, 34), rr(15, 55), rr(9, 12.5), (R() - .5) * .12, 400 + i * 29);
  for (let i = 0; i < 26; i++) { const x = rr(-34, 34), z = rr(15, 48), h = rr(1.6, 3.2);   // pohon rindang & semak
    B.tube('trunk', [x, LEVEE_Y, z], [x, LEVEE_Y + h, z], .16, .12, [.40, .28, .2], 7);
    for (let k = 0; k < 3; k++) B.prim('foliage', sphere(rr(1.1, 1.8), 9, 7), M.mul(M.T(x + rr(-.8, .8), LEVEE_Y + h + rr(.2, 1), z + rr(-.8, .8)), M.S(1.1, .85, 1.1)), mixc([.16, .34, .18], [.28, .46, .22], R()), 0, 0); }
  for (let i = 0; i < 60; i++) B.prim('foliage', sphere(rr(.5, .9), 8, 6), M.mul(M.T(rr(-34, 34), LEVEE_Y + .35, rr(14, 18.5)), M.S(1.5, .8, 1)), mixc([.2, .38, .2], [.3, .5, .24], R()), 0, 0);   // pagar tanaman
  // petak sawah jauh (hijau & menguning) dan perbukitan
  for (let i = 0; i < 18; i++) { const z = 64 + i * 3.6, c = i % 3 === 0 ? [.62, .6, .3] : [.34, .5, .24]; B.prim('solid', box(320, .06, 3.1), M.T(0, LEVEE_Y + .02, z), c); }
  for (let i = 0; i < 9; i++) B.prim('foliage', sphere(rr(26, 42), 14, 10), M.mul(M.T(-130 + i * 34 + rr(-8, 8), -6, 150 + rr(-6, 6)), M.S(1.6, .7, 1)), mixc([.22, .34, .38], [.3, .42, .42], R()), 0, 0);
  // ---------------------------------------------------------------- tumpukan jerami
  const stack = (x, z, s) => { B.tube('solid', [x, LEVEE_Y, z], [x, LEVEE_Y + 1.1 * s, z], .9 * s, .85 * s, [.82, .62, .30], 12); B.prim('solid', sphere(.9 * s, 14, 8), M.mul(M.T(x, LEVEE_Y + 1.1 * s, z), M.S(1, .75, 1)), [.86, .66, .32]);
    for (let i = 0; i < 4; i++) B.tube('solid', [x, LEVEE_Y + (.25 + i * .28) * s, z], [x, LEVEE_Y + (.3 + i * .28) * s, z], .92 * s, .9 * s, [.62, .44, .22], 12); };
  stack(-4.4, 1.6, 1.0); stack(5.2, -0.1, .75);
  // ---------------------------------------------------------------- orang-orangan sawah
  { const sx = 3.9, sz = -6.4, y0 = -.1;
    B.tube('solid', [sx, y0, sz], [sx, 1.9, sz], .035, .035, [.45, .32, .2], 6);
    B.tube('solid', [sx - .7, 1.45, sz], [sx + .7, 1.45, sz], .03, .03, [.45, .32, .2], 6);
    B.prim('solid', capsule(.17, .38, 10), M.mul(M.T(sx, 1.3, sz), M.S(1, 1, .8)), [.55, .22, .2]);
    for (const k of [-1, 1]) { B.prim('solid', capsule(.05, .55, 8), M.mul(M.T(sx + k * .42, 1.37, sz), M.RZ(k * 1.45)), [.55, .22, .2]); B.prim('solid', sphere(.06, 8, 6), M.T(sx + k * .85, 1.4, sz), [.85, .7, .4]); }
    B.prim('solid', sphere(.16, 12, 9), M.T(sx, 1.72, sz), [.88, .74, .46]);
    for (const k of [-1, 1]) B.prim('solid', sphere(.02, 6, 5), M.T(sx + k * .06, 1.75, sz + .15), [.1, .08, .1]);
    B.prim('solid', lathe([[.36, -.0, .35, .45], [.3, .02, .3, .5], [.2, .08, .3, .95], [0, .14, 0, 1]], 20), M.T(sx, 1.82, sz), [.9, .74, .42]);
    for (let i = 0; i < 6; i++) B.tube('foliage', [sx + rr(-.3, .3), 1.1, sz + .1], [sx + rr(-.5, .5), .75 + rr(0, .2), sz + .12], .008, .004, [.85, .72, .38], 4, 0, 1);
  }
  // ---------------------------------------------------------------- bangau
  const egret = (x, z, ry) => { const m0 = M.mul(M.T(x, WATER_Y + .02, z), M.RY(ry)), at = (a, b, c) => M.pt(m0, [a, b, c]);
    B.tube('solid', at(-.05, 0, 0), at(-.05, .38, 0), .012, .01, [.2, .18, .15], 5); B.tube('solid', at(.05, 0, 0), at(.05, .38, 0), .012, .01, [.2, .18, .15], 5);
    B.prim('solid', sphere(1, 12, 9), M.mul(m0, M.mul(M.T(0, .5, 0), M.mul(M.RX(.35), M.S(.12, .12, .24)))), [.97, .97, .98]);
    B.tube('solid', at(0, .56, .16), at(0, .86, .22), .028, .02, [.97, .97, .98], 7); B.tube('solid', at(0, .86, .22), at(0, .98, .3), .02, .02, [.97, .97, .98], 7);
    B.prim('solid', sphere(.04, 8, 6), M.mul(m0, M.T(0, 1.0, .31)), [.97, .97, .98]); B.tube('solid', at(0, 1.0, .34), at(0, .985, .52), .016, .002, [.95, .75, .2], 5);
    B.prim('solid', sphere(1, 10, 7), M.mul(m0, M.mul(M.T(0, .5, -.2), M.mul(M.RX(.5), M.S(.07, .05, .24)))), [.9, .9, .94]); };
  egret(-2.6, -3.6, .6); egret(-3.4, -4.7, -.4); egret(7.6, -9.0, 1.2); egret(-10, -6, 2.2);
  // ---------------------------------------------------------------- pegunungan
  const ridge = (z, amp, col, ph, step = 4) => { const g = B.geo('far', 0, z), pts = [];
    for (let x = -190; x <= 190; x += step) { const h = amp * (.45 + .30 * Math.sin(x * .021 + ph) + .20 * Math.sin(x * .057 + ph * 2.3) + .10 * Math.sin(x * .14 + ph * 5)); pts.push([x, Math.max(h, 2)]); }
    for (let i = 0; i < pts.length - 1; i++) { const [x0, h0] = pts[i], [x1, h1] = pts[i + 1]; const b = g.n, cT = mixc(col, [1, .75, .6], .22);
      g.v.push(x0, -4, z, 0, .4, 1, col[0], col[1], col[2], 0, 0, x0, h0, z, 0, .4, 1, cT[0], cT[1], cT[2], 0, 0, x1, h1, z, 0, .4, 1, cT[0], cT[1], cT[2], 0, 0, x1, -4, z, 0, .4, 1, col[0], col[1], col[2], 0, 0);
      g.i.push(b, b + 1, b + 2, b, b + 2, b + 3); } };
  ridge(-110, 15, [.22, .22, .40], 1.0); ridge(-145, 24, [.30, .26, .48], 2.4); ridge(-190, 34, [.38, .32, .55], 4.1);
  const statics = B.nodes();
  return { look, statics, water, shadowCenter: [0, 0, 0], shadowR: 10, clumps, levY: LEVEE_Y, name: 'sawah' };
}
