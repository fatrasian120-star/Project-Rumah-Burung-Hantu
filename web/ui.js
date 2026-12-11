'use strict';
// ============================================================================
// ui.js — overlay DOM deterministik: caption, bubble, label nama, kartu infografik, partikel
// ============================================================================
const UI = (() => {
  const $ = id => document.getElementById(id);
  const el = (tag, cls, html, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; (parent || $('ui')).appendChild(e); return e; };
  const setT = (e, x, y, sc = 1, rot = 0, op = 1) => { e.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${rot}deg) scale(${sc})`; e.style.opacity = op; };
  const pool = {};
  const get = (key, mk) => pool[key] || (pool[key] = mk());
  let used = new Set();
  const hide = () => { for (const k in pool) { const e = pool[k]; if (!used.has(k)) e.style.display = 'none'; else e.style.display = ''; } };
  const begin = () => { used = new Set(); };
  const use = k => { used.add(k); };

  // ---------------------------------------------------------------- ikon SVG
  const ICON = {
    ikan: c => `<svg viewBox="0 0 120 80"><path d="M10 40 C30 8 78 6 96 38 L116 16 L112 40 L116 64 L96 42 C78 74 30 72 10 40Z" fill="${c || '#ff8a2a'}" stroke="#2a1830" stroke-width="5" stroke-linejoin="round"/><circle cx="34" cy="34" r="6" fill="#fff" stroke="#2a1830" stroke-width="3"/><circle cx="35" cy="34" r="2.6" fill="#2a1830"/><path d="M52 24 C56 40 56 46 52 56" fill="none" stroke="#2a1830" stroke-width="3.5" stroke-linecap="round"/></svg>`,
    padi: () => `<svg viewBox="0 0 100 100"><g stroke="#2a1830" stroke-width="4" stroke-linecap="round" fill="none"><path d="M50 96 C48 70 40 50 24 30"/><path d="M50 96 C52 66 62 44 80 24"/><path d="M50 96 C50 60 50 40 50 14"/></g><g fill="#f2c335" stroke="#2a1830" stroke-width="3"><ellipse cx="24" cy="28" rx="7" ry="13" transform="rotate(-25 24 28)"/><ellipse cx="80" cy="22" rx="7" ry="13" transform="rotate(25 80 22)"/><ellipse cx="50" cy="12" rx="7" ry="13"/></g></svg>`,
    air: () => `<svg viewBox="0 0 80 100"><path d="M40 6 C40 6 10 44 10 64 A30 30 0 0 0 70 64 C70 44 40 6 40 6Z" fill="#5ab6ea" stroke="#2a1830" stroke-width="5"/><path d="M24 62 A16 16 0 0 0 36 80" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>`,
    hama: () => `<svg viewBox="0 0 100 100"><ellipse cx="50" cy="56" rx="26" ry="30" fill="#6b4a2a" stroke="#2a1830" stroke-width="5"/><circle cx="50" cy="24" r="14" fill="#6b4a2a" stroke="#2a1830" stroke-width="5"/><g stroke="#2a1830" stroke-width="5" stroke-linecap="round"><path d="M24 44 L6 36"/><path d="M24 60 L4 62"/><path d="M26 76 L10 88"/><path d="M76 44 L94 36"/><path d="M76 60 L96 62"/><path d="M74 76 L90 88"/><path d="M42 12 L34 2"/><path d="M58 12 L66 2"/></g><circle cx="44" cy="22" r="3" fill="#fff"/><circle cx="56" cy="22" r="3" fill="#fff"/></svg>`,
    pupuk: () => `<svg viewBox="0 0 100 100"><path d="M22 26 L78 26 L86 90 L14 90Z" fill="#e8d3a2" stroke="#2a1830" stroke-width="5" stroke-linejoin="round"/><path d="M30 26 C36 10 64 10 70 26" fill="#c8a868" stroke="#2a1830" stroke-width="5"/><text x="50" y="68" font-family="Poppins" font-weight="800" font-size="22" text-anchor="middle" fill="#2f7a3a">NPK</text></svg>`,
    koin: () => `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#ffd23a" stroke="#2a1830" stroke-width="5"/><circle cx="50" cy="50" r="28" fill="none" stroke="#c9961a" stroke-width="4"/><text x="50" y="62" font-family="Poppins" font-weight="800" font-size="34" text-anchor="middle" fill="#9a6a10">Rp</text></svg>`,
    cangkul: () => `<svg viewBox="0 0 100 100"><path d="M18 90 L74 20" stroke="#6b4a2a" stroke-width="9" stroke-linecap="round"/><path d="M62 10 L92 26 L82 42 L58 28Z" fill="#9aa3b5" stroke="#2a1830" stroke-width="5" stroke-linejoin="round"/></svg>`,
    cek: () => `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#4cc36a" stroke="#2a1830" stroke-width="5"/><path d="M26 52 L44 70 L76 32" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    silang: () => `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#e5483f" stroke="#2a1830" stroke-width="5"/><path d="M30 30 L70 70 M70 30 L30 70" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/></svg>`,
    hantu: () => `<svg viewBox="0 0 100 100"><ellipse cx="50" cy="60" rx="26" ry="32" fill="#f3e6c8" stroke="#2a1830" stroke-width="5"/><path d="M26 56 C14 60 12 78 22 86 C30 80 30 66 28 58Z" fill="#c99a5a" stroke="#2a1830" stroke-width="4"/><path d="M74 56 C86 60 88 78 78 86 C70 80 70 66 72 58Z" fill="#c99a5a" stroke="#2a1830" stroke-width="4"/><circle cx="38" cy="38" r="15" fill="#fff" stroke="#2a1830" stroke-width="5"/><circle cx="62" cy="38" r="15" fill="#fff" stroke="#2a1830" stroke-width="5"/><circle cx="38" cy="39" r="8" fill="#2a1830"/><circle cx="62" cy="39" r="8" fill="#2a1830"/><path d="M45 50 L50 60 L55 50Z" fill="#f2a93a" stroke="#2a1830" stroke-width="3" stroke-linejoin="round"/></svg>`,
    tikus: () => `<svg viewBox="0 0 100 100"><ellipse cx="46" cy="60" rx="30" ry="20" fill="#8a7468" stroke="#2a1830" stroke-width="5"/><circle cx="76" cy="52" r="14" fill="#8a7468" stroke="#2a1830" stroke-width="5"/><circle cx="68" cy="36" r="9" fill="#f0a8a4" stroke="#2a1830" stroke-width="4"/><circle cx="80" cy="50" r="2.6" fill="#2a1830"/><circle cx="90" cy="55" r="3.4" fill="#f0a8a4" stroke="#2a1830" stroke-width="2"/><path d="M16 62 C4 60 4 76 14 80 C24 84 26 88 18 92" fill="none" stroke="#f0a8a4" stroke-width="5" stroke-linecap="round"/></svg>`,
    rumah: () => `<svg viewBox="0 0 100 100"><rect x="44" y="52" width="12" height="44" fill="#8a6a46" stroke="#2a1830" stroke-width="4"/><rect x="20" y="30" width="60" height="30" fill="#c9985c" stroke="#2a1830" stroke-width="5"/><path d="M14 32 L50 8 L86 32Z" fill="#8a5a34" stroke="#2a1830" stroke-width="5" stroke-linejoin="round"/><rect x="42" y="38" width="16" height="18" fill="#2a1830"/></svg>`,
    bisu: () => `<svg viewBox="0 0 100 100"><path d="M10 38 L28 38 L50 18 L50 82 L28 62 L10 62Z" fill="#9aa3b5" stroke="#2a1830" stroke-width="5" stroke-linejoin="round"/><path d="M64 36 L90 64 M90 36 L64 64" stroke="#e5483f" stroke-width="9" stroke-linecap="round"/></svg>`,
    malam: () => `<svg viewBox="0 0 100 100"><path d="M64 10 A40 40 0 1 0 90 62 A32 32 0 0 1 64 10Z" fill="#ffe27a" stroke="#2a1830" stroke-width="5" stroke-linejoin="round"/></svg>`,
    tanya: () => `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#ffd23a" stroke="#2a1830" stroke-width="5"/><text x="50" y="72" font-family="Poppins" font-weight="800" font-size="64" text-anchor="middle" fill="#2a1830">?</text></svg>`,
  };
  const icon = (n, c) => (ICON[n] || ICON.tanya)(c);

  // ---------------------------------------------------------------- caption
  function chunks(text) {
    const w = text.split(/\s+/).filter(Boolean), out = []; let i = 0;
    while (i < w.length) { const a = w[i]; if (a.length <= 8 && i + 1 < w.length && w[i + 1].length <= 8 && !/[.,!?:]$/.test(a)) { out.push(a + ' ' + w[i + 1]); i += 2; } else { out.push(a); i++; } }
    return out;
  }
  function caption(text, t, dur, parts) {
    let ch, span;   // parts = [{teks, m, a}] : waktu ucap nyata (pecahan scene) dari narasi yang diselaraskan; tanpa itu, rata di seluruh scene
    if (parts && parts.length) { let pi = -1; for (let i = 0; i < parts.length; i++) if (t >= parts[i].m * dur - .02) pi = i; if (pi < 0) return; if (pi === parts.length - 1 && t > parts[pi].a * dur + .3) return; const P = parts[pi]; ch = chunks(P.teks); span = Math.max((P.a - P.m) * dur - .05, .25); t = t - P.m * dur; }
    else { ch = chunks(text); span = Math.max(dur - .15, .3); }
    if (!ch.length) return; const wt = ch.map(c => c.length + 3), tot = wt.reduce((a, b) => a + b, 0);
    let acc = 0, pick = ch.length - 1, st = 0;
    for (let i = 0; i < ch.length; i++) { const s = acc / tot * span, e = (acc + wt[i]) / tot * span; acc += wt[i]; if (t >= s && t < e) { pick = i; st = s; break; } if (i === ch.length - 1) st = s; }
    const c = ch[pick], hot = /\d/.test(c) || c.split(' ').some(w => { const q = w.replace(/[.,!?"'“”]/g, ''); return q.length > 1 && q === q.toUpperCase() && /[A-Z]/.test(q); });
    const e = get('cap', () => el('div', 'cap')); use('cap');
    e.textContent = c; e.classList.toggle('hot', hot); const k = back((t - st) / .12);
    e.style.transform = `translate(-50%,-50%) scale(${.55 + .45 * clamp(k, 0, 1.15)})`; e.style.left = '510px'; e.style.top = '1535px';
    let fs = 96; if (c.length > 14) fs = 82; if (c.length > 20) fs = 70; e.style.fontSize = fs + 'px';
  }

  // ---------------------------------------------------------------- bubble & label
  function bubble(text, sx, sy, k) {
    if (k <= 0) return; const e = get('bubble', () => el('div', 'bubble', '<span></span><i></i>')); use('bubble');
    e.firstChild.textContent = text; const sc = clamp(back(k), .01, 1.1);
    const bx = clamp(sx, 340, 740), by = Math.max(sy - 150, 430);
    e.style.left = bx + 'px'; e.style.top = by + 'px'; e.style.transform = `translate(-50%,-100%) scale(${sc})`; e.style.transformOrigin = '50% 100%';
    const tail = e.querySelector('i'); tail.style.left = `calc(50% + ${clamp(sx - bx, -200, 200)}px)`;
  }
  function label(id, text, sx, sy, warna) {
    const e = get('lbl' + id, () => el('div', 'tag', '')); use('lbl' + id); e.textContent = text; e.className = 'tag ' + (warna || '');
    setT(e, sx, sy - 40, 1, 0, 1);
  }
  function emote(key, text, sx, sy, k, rot, cls) { const e = get('em' + key, () => el('div', 'emote')); use('em' + key); e.textContent = text; e.className = 'emote ' + (cls || ''); setT(e, sx, sy, clamp(back(k), 0, 1.15), rot, clamp(k * 3, 0, 1)); }
  function thought(key, sx, sy, t) { for (let i = 0; i < 3; i++) { const e = get('th' + key + i, () => el('div', 'dot')); use('th' + key + i); const on = (t * 1.6) % 3 > i; setT(e, sx + 52 + i * 34, sy - 20 - i * 28, on ? 1 + i * .6 : 0, 0, on ? 1 : 0); } }

  // ---------------------------------------------------------------- kartu
  function starburst(spec, k, key) {
    const e = get(key, () => { const n = 20; let pts = ''; const r = (i) => (i % 2 ? .84 : 1) * (1 + ((i * 7) % 5 - 2) * .012);
      for (let i = 0; i < n * 2; i++) { const a = PI * i / n, rr = r(i); pts += `${(50 + Math.cos(a) * 48 * rr).toFixed(1)},${(50 + Math.sin(a) * 48 * rr).toFixed(1)} `; }
      return el('div', 'burst', `<svg viewBox="0 0 100 100"><polygon points="${pts}" fill="#ffd62e" stroke="#2a1830" stroke-width="2.4" stroke-linejoin="round"/></svg><b></b><small></small>`); }); use(key);
    e.querySelector('b').textContent = spec.teks; e.querySelector('small').textContent = spec.sub || ''; e.querySelector('small').style.display = spec.sub ? '' : 'none';
    const b = e.querySelector('b'); b.style.fontSize = (spec.teks.length > 9 ? 108 : 138) + 'px';
    const w = Math.sin(k * 7) * (1 - k) * 4; setT(e, (spec.x ?? .5) * 1080, (spec.y ?? .28) * 1920, clamp(back(k), 0, 1.12), (spec.rot ?? -6) + w, clamp(k * 4, 0, 1));
  }
  function chip(spec, k, key) {
    const e = get(key, () => el('div', 'chip')); use(key); e.textContent = spec.teks; e.className = 'chip ' + (spec.warna || 'putih');
    setT(e, (spec.x ?? .2) * 1080, (spec.y ?? .1) * 1920, clamp(back(k), 0, 1.1), spec.rot ?? 0, clamp(k * 4, 0, 1));
  }
  function stat(spec, k, key, t) {
    const e = get(key, () => el('div', 'stat', '<div class="sn"></div><div class="sl"></div><div class="ss"></div>')); use(key);
    const target = spec.angka, c = Math.round(target * ease(clamp((k - .05) / .7))), fmt = n => (spec.awalan || '') + n.toLocaleString('id-ID') + (spec.akhiran || '');
    e.querySelector('.sn').textContent = fmt(c); e.querySelector('.sl').textContent = spec.sub || ''; e.querySelector('.ss').textContent = spec.sumber || '';
    setT(e, (spec.x ?? .5) * 1080, (spec.y ?? .3) * 1920, clamp(back(k), 0, 1.06), spec.rot ?? -2, clamp(k * 4, 0, 1));
  }
  function vs(spec, k, key) {
    const e = get(key, () => el('div', 'vs')); use(key);
    const side = (s, i) => `<div class="vcard ${i ? 'r' : 'l'}"><div class="vic">${icon(s.ikon || 'tanya')}</div><h3>${s.judul || ''}</h3><p>${s.sub || ''}</p><div class="vmk">${icon(s.tanda || (i ? 'cek' : 'silang'))}</div></div>`;
    e.innerHTML = side(spec.kiri, 0) + `<div class="vvs">VS</div>` + side(spec.kanan, 1);
    const c = e.querySelectorAll('.vcard'); c[0].style.transform = `translateX(${(1 - ease(k * 1.4)) * -700}px)`; c[1].style.transform = `translateX(${(1 - ease(clamp((k - .15) * 1.4))) * 700}px)`;
    e.querySelector('.vvs').style.transform = `scale(${clamp(back((k - .35) * 2.5), 0, 1.2)})`; setT(e, 540, (spec.y ?? .34) * 1920, 1, 0, clamp(k * 4, 0, 1));
  }
  function notebook(spec, k, key, t, ts) {
    const e = get(key, () => el('div', 'note')); use(key);
    const steps = spec.langkah || [], n = steps.length; let h = `<div class="rings">${'<span></span>'.repeat(9)}</div><h2>${spec.judul || ''}</h2><svg class="ul" viewBox="0 0 400 20"><path d="M4 12 C60 2 120 18 200 8 S340 16 396 6" fill="none" stroke="#2a46a8" stroke-width="5" stroke-linecap="round"/></svg><div class="steps">`;
    steps.forEach((s, i) => { const a = clamp((k * (n + 1.2) - i - .3) / .8), arrow = i < n - 1 ? `<div class="arr" style="opacity:${clamp((k * (n + 1.2) - i - .8) / .5)}"><svg viewBox="0 0 40 60"><path d="M20 2 L20 48 M6 36 L20 52 L34 36" fill="none" stroke="#2a46a8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg></div>` : '';
      h += `<div class="st" style="opacity:${a};transform:translateY(${(1 - ease(a)) * 30}px) scale(${.85 + .15 * ease(a)})"><div class="si">${icon(s.ikon)}</div><div class="stx">${s.teks}</div></div>${arrow}`; });
    h += `</div>` + (spec.kaki ? `<div class="foot" style="opacity:${clamp((k - .75) / .2)}">${spec.kaki}</div>` : '');
    if (e._h !== h) { e.innerHTML = h; e._h = h; }
    const p = back(clamp(k * 3)); e.style.transform = `translate(-50%,-50%) rotate(${-1.2 + (1 - ease(clamp(k * 3))) * 5}deg) scale(${clamp(p, 0, 1.03)})`; e.style.opacity = clamp(k * 5, 0, 1);
    e.style.left = '540px'; e.style.top = (spec.y ?? .46) * 1920 + 'px';
  }
  function card(spec, ts, dur, idx) {
    const a = (spec.mulai ?? .1) * dur, b = (spec.akhir ?? 1) * dur, key = 'card_' + spec.jenis + idx; if (ts < a || ts > b) return;
    let k = clamp((ts - a) / .5); if (b - ts < .25) k = clamp((b - ts) / .25) * 1; const fin = k;
    switch (spec.jenis) { case 'starburst': starburst(spec, fin, key); break; case 'chip': chip(spec, fin, key); break; case 'stat': stat(spec, fin, key, ts); break;
      case 'vs': vs(spec, fin, key); break; case 'catatan': notebook(spec, clamp((ts - a) / Math.max(spec.durasiAnim || 3.2, .5)), key, ts, ts); break; }
  }

  // ---------------------------------------------------------------- partikel & burung
  function fx(ctx, gt, si) {
    ctx.clearRect(0, 0, 1080, 1920);
    for (let i = 0; i < 70; i++) { const r1 = (Math.sin(i * 12.9898) * 43758.5453) % 1, r2 = (Math.sin(i * 78.233) * 12345.678) % 1, r3 = (Math.sin(i * 39.346) * 9876.54) % 1;
      const ar = Math.abs(r1), br = Math.abs(r2), cr = Math.abs(r3);
      const x = ((ar * 1080 + gt * (6 + cr * 12) + Math.sin(gt * .4 + i) * 30) % 1180) - 50, y = ((br * 1700 - gt * (4 + cr * 9)) % 1800 + 1800) % 1800 + 60, rad = 1.2 + cr * 3.2, a = (.18 + .5 * cr) * (.6 + .4 * Math.sin(gt * 1.3 + i * 2));
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad * 3.2); g.addColorStop(0, `rgba(255,226,160,${a})`); g.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad * 3.2, 0, 7); ctx.fill(); }
    // kawanan burung melintas (siluet V)
    const cyc = (gt * .035) % 1; if (!window.NO_BIRDS && cyc < .55) { const bx = -100 + cyc / .55 * 1300, by = 330 + Math.sin(gt * .6) * 40;
      ctx.strokeStyle = 'rgba(35,24,48,.85)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let b = 0; b < 7; b++) { const ox = bx - b * 46 - (b % 2) * 18, oy = by + (b % 3) * 26 + Math.abs(b - 3) * 12, fl = Math.sin(gt * 9 + b * 1.7) * 10; ctx.beginPath(); ctx.moveTo(ox - 16, oy - fl); ctx.quadraticCurveTo(ox - 6, oy - 10 - fl * .4, ox, oy); ctx.quadraticCurveTo(ox + 6, oy - 10 - fl * .4, ox + 16, oy - fl); ctx.stroke(); } }
  }
  return { begin, hide, caption, bubble, label, emote, thought, card, fx, icon };
})();
