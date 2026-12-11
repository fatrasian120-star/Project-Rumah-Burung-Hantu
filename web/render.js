// Driver Playwright untuk renderer 3D.
//   node web/render.js frame <storyboard.json> <scene(1..)> <detik> <out.png>
//   node web/render.js sheet <storyboard.json> <out.png>              (satu frame per scene -> PNG individual out.png dengan akhiran -NN)
//   node web/render.js video <storyboard.json> <out_silent.mp4> [awal] [akhir]
//   node web/render.js rentang <storyboard.json> <out_silent.mp4> <frame-awal> <frame-akhir>   (potongan frame global, untuk render paralel; akhir eksklusif)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const [, , mode, sbPath, ...rest] = process.argv;
const FPS = +process.env.FPS || 30, DSF = +process.env.DSF || 1;
(async () => {
  const sb = JSON.parse(fs.readFileSync(sbPath, 'utf8'));
  sb.scenes.forEach(s => { if (!s.durasi) s.durasi = Math.max(s.narasi.split(/\s+/).length / 2.7 + .4, 2); });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-vsync'] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: DSF });
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) console.error('[page]', m.text().slice(0, 600)); });
  page.on('pageerror', e => { console.error('[pageerror]', String(e).slice(0, 900)); });
  await page.goto('file://' + path.resolve(__dirname, 'index.html'));
  await page.evaluate(() => Promise.all([document.fonts.load('700 50px Poppins'), document.fonts.load('300 30px Poppins'), document.fonts.load('50px Anton'), document.fonts.load('50px Hand')]));
  const t0 = Date.now(); const info = await page.evaluate(sb => window.boot(sb), sb); console.error('boot', JSON.stringify(info), (Date.now() - t0) + 'ms');
  if (sb.env) await page.evaluate(e => { window.ENVA = e; }, sb.env);
  if (process.env.DBG) await page.evaluate(d => { window.DBG = JSON.parse(d); }, process.env.DBG);
  const shot = async (si, t, opts) => {
    const tr = (sb.scenes[si].transisi || {}), md = tr.mdur ?? .35;
    if (tr.masuk === 'lebur' && si > 0 && t < md) {   // lebur: tangkap frame scene sebelumnya (dilanjutkan sedikit) lalu pudarkan di atas scene baru
      await page.evaluate(([a, b]) => { window.PREV_IMG = null; window.drawFrame(a, b); }, [si - 1, sb.scenes[si - 1].durasi - .02 + t]);
      const b64 = (await page.screenshot({ type: 'jpeg', quality: 90 })).toString('base64'); await page.evaluate(d => { window.PREV_IMG = 'data:image/jpeg;base64,' + d; }, b64);
    } else await page.evaluate(() => { window.PREV_IMG = null; });
    await page.evaluate(([a, b]) => window.drawFrame(a, b), [si, t]); return page.screenshot(opts); };
  if (mode === 'frame') {
    const [si, t, out] = rest; const t1 = Date.now(); fs.writeFileSync(out, await shot(+si - 1, +t, { type: 'png' })); console.error('frame ms', Date.now() - t1);
  } else if (mode === 'sheet') {
    const [outPrefix] = rest;
    for (let i = 0; i < sb.scenes.length; i++) { const d = sb.scenes[i].durasi; fs.writeFileSync(`${outPrefix}-${String(i + 1).padStart(2, '0')}.png`, await shot(i, Math.min(d * .62, d - .05), { type: 'jpeg', quality: 90 }).then(b => b)); }
  } else if (mode === 'bingkai') {   // node web/render.js bingkai <sb.json> <outdir> [jumlah-per-scene=5] [scene-awal] [scene-akhir]
    const [dir, nn, a0, a1] = rest, N = +(nn || 5); fs.mkdirSync(dir, { recursive: true });
    for (let i = +(a0 || 1) - 1; i < +(a1 || sb.scenes.length); i++) { const d = sb.scenes[i].durasi;
      for (let k = 0; k < N; k++) { const f = N === 1 ? .5 : .03 + .94 * k / (N - 1), t = Math.min(d - .03, d * f);
        fs.writeFileSync(`${dir}/s${String(i + 1).padStart(2, '0')}_${k}.jpg`, await shot(i, t, { type: 'jpeg', quality: 86 })); }
      console.error('scene', i + 1, 'ok'); }
  } else if (mode === 'rentang') {
    const [out, f0, f1] = rest, A = +f0, B = +f1; let base = 0;
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(FPS), out], { stdio: ['pipe', 'inherit', 'inherit'] });
    let n = 0; const tStart = Date.now();
    for (let si = 0; si < sb.scenes.length; si++) {
      const frames = Math.round(sb.scenes[si].durasi * FPS);
      for (let f = 0; f < frames; f++) { const g = base + f; if (g < A || g >= B) continue;
        const buf = await shot(si, f / FPS, { type: 'jpeg', quality: 95 }); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); n++;
        if (n % 20 === 0) console.error(`frame ${n}/${B - A} (${((Date.now() - tStart) / 1000).toFixed(0)}s)`); }
      base += frames; if (base >= B) break;
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.error(`selesai ${n} frame -> ${out}`);
  } else if (mode === 'video') {
    const [out, a0, a1] = rest; const from = +(a0 || 0), to = a1 ? +a1 : sb.scenes.length;
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    let n = 0; const tStart = Date.now();
    for (let si = from; si < to; si++) {
      const frames = Math.round(sb.scenes[si].durasi * FPS);
      for (let f = 0; f < frames; f++) { const buf = await shot(si, f / FPS, { type: 'jpeg', quality: 93 }); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); n++; }
      console.error(`scene ${si + 1}/${sb.scenes.length} ok  (${n} frame, ${((Date.now() - tStart) / 1000).toFixed(0)}s)`);
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
  }
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
