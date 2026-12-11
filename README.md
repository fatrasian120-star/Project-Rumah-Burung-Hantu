# cerita-engine

Pipeline berlangganan GitHub untuk membuat Shorts animasi cerita ("kisah nyata dengan twist"),
dari **ide → naskah → storyboard → suara → render MP4 → QA → paket upload**.

## Langkah 1–2 (sudah jadi): ide & naskah
```bash
make validasi                       # cek semua naskah (7 beat, jumlah kata, hook, angka, kutipan)
python -m engine.cli ide "tema"     # 5 kartu ide (butuh ANTHROPIC_API_KEY), atau isi ide.md manual
```
Alur membuat cerita baru:
1. `stories/003-slug/ide.md` — pakai format di `stories/002-rubuha/ide.md`.
2. `stories/003-slug/fakta.md` — tiap klaim punya sumber. Belum terverifikasi → tandai.
3. `stories/003-slug/naskah.md` — 7 beat (`prompts/naskah.md` bisa ditempel ke Claude).
4. `make validasi` sampai hijau. Push → GitHub Actions `ci` memeriksa otomatis.

Contoh lengkap: `stories/002-rubuha/` (163 kata, ±84 detik).

Lihat `docs/ROADMAP.md` untuk langkah 3–7.

## Langkah 3 (sudah jadi): storyboard
```bash
python -m engine.cli storyboard stories/002-rubuha      # buat storyboard.json dari naskah.md
python -m engine.cli cek-storyboard stories/002-rubuha/storyboard.json
```
- Kalimat dipecah jadi scene 1–2 kalimat; kutipan pengejek otomatis jadi bubble + kamera `dekat`.
- `**kata**` di naskah → huruf kapital (caption kuning). Angka berunit (mis. "22 juta") → teks besar di payoff.
- Kustomisasi tokoh/set/suara: buat `stories/NNN/tokoh.json` (lihat `DEFAULT` di `engine/storyboard.py`).
- `storyboard.json` boleh disunting manual; `cek-storyboard` memastikan skemanya tetap valid untuk renderer.

## Langkah 4 (sudah jadi): suara
```bash
python -m engine.cli suara stories/002-rubuha
```
Sumber suara, yang pertama ditemukan dipakai:
1. `suara/01.wav, 02.wav ...` — satu rekaman per scene (paling mudah disunting; teks & target detik ada di `suara/naskah-rekam.txt`)
2. `suara/voice.wav` — satu rekaman penuh (durasi scene dibagi sebanding jumlah kata)
3. TTS otomatis: `edge-tts` (online, `pip install edge-tts`), lalu `espeak-ng` (offline)
4. Tanpa suara — durasi dari jumlah kata

Hasil: `suara/narasi.wav` (tiap scene di-pad ke durasinya), `suara/manifest.json`, dan `durasi` + `voice`
ditulis ke `storyboard.json`. Rekaman suara sendiri paling aman terhadap kebijakan konten berulang YouTube.

## Langkah 5 (sudah jadi): render
```bash
python -m engine.cli sheet  stories/002-rubuha          # contact sheet satu frame per scene -> out/002-rubuha-sheet.png
python -m engine.cli frame  stories/002-rubuha 4 1.2    # satu frame penuh: scene 4, detik 1.2 -> out/002-rubuha-s4.png
python -m engine.cli render stories/002-rubuha          # MP4 1080x1920 30 fps -> out/002-rubuha.mp4
```
Butuh Pillow, numpy, ffmpeg. Video ±1 menit selesai ±70 detik di 2 core. Biasakan jalankan `sheet`/`frame` dulu sebelum `render`.
Set tersedia: kota, desa, **sawah**, istana, laut, gurun, ruangan, malam. Props baru: **ikan**, **padi**
(selain guci, peti, papan, bola, lonceng, meja, pohon, batu, koin, kapal, teks).
Dekor per beat diatur di `stories/NNN/tokoh.json` (kunci `set` dan `dekor`).


## Render 3D (utama)
```
NODE_PATH=/opt/node22/lib/node_modules python -m engine.cli render3d stories/002-rubuha
```
WebGL kustom di Chromium headless (`web/`), 720x1280 MSAA di-scale ke 1080x1920, tanpa GPU: ±0,45 dtk/frame (video 1 menit ±13 menit). Butuh node, playwright, chromium, ffmpeg. Audio dicampur oleh `engine/render.py:mix_audio`.
Debug: `node web/render.js frame <storyboard.json> <scene> <detik> out.png`.

## Langkah 6 (sudah jadi): QA
```
python -m engine.cli qa stories/002-rubuha [out/002-rubuha.mp4]   # -> stories/.../qa.md, kode keluar 1 bila GAGAL
```
Memeriksa naskah, `fakta.md` (klaim bertanda PERLU = GAGAL), storyboard, dan video (resolusi, fps, audio, volume, frame hitam/beku).

## Langkah 7 (sudah jadi): paket upload
```
python -m engine.cli paket stories/002-rubuha [video.mp4] [--paksa]
```
Menghasilkan `out/upload-002-rubuha/`: video, thumbnail, 3 judul, deskripsi (+ catatan dramatisasi & sumber), hashtag, checklist. Ditolak jika QA GAGAL.


## Upgrade v2 (cerita 002-rubuha)
- **Adegan eksplisit** (`stories/NNN/adegan.json`): tiap scene = potongan narasi + koreografi lengkap. `storyboard` menolak bila gabungan narasi
  tidak sama dengan `naskah.md`, jadi visual tidak bisa menyimpang dari cerita.
- **Penjaga sinkron** (`python -m engine.cli sinkron stories/NNN`, otomatis di `storyboard`/`cek-storyboard`): apa yang disebut narasi harus tampil
  di scene itu (burung hantu, tikus, rumah/tiang, mengerek, tertawa, duduk, geleng, memanggul, senja/pagi/malam, hektare, angka).
- **Aset baru**: `hantu` (burung hantu, kunci-frame terbang/meluncur/sambar/mendarat/hinggap + kepala menoleh + cakar membawa mangsa), `tikus`
  (lari/makan/kaget), `rubuha` (tiang, rumah, katrol & tali mengerek), padi rebah; pose `tarik`, `periksa`, `menanti`, `bahu_papan`, `ukur`; aktor `lihat_atas`.
- **Cahaya per scene**: `cahaya` = senja|pagi|siang|malam atau campuran waktu `{dari, ke, k0, k1}`.
- **Transisi per scene**: `transisi` = `{masuk, keluar}` dengan jenis hitam|putih|sapu|iris|zoom (+ `mdur`, `kdur`).
- Burung hias latar bisa dimatikan (`"ambien": {"burung": false}`) agar tidak ada gerakan yang tidak nyambung.
- Batas durasi naik: naskah sampai 240 kata, storyboard 7-30 scene, QA durasi 30-100 dtk.
- Pratinjau semua frame: `node web/render.js bingkai <storyboard.json> <folder> [jumlah-per-scene] [scene-awal] [scene-akhir]`.

## Upgrade v3
- **Efek suara otomatis** (`engine/sfx.py`, `python -m engine.cli sfx stories/NNN`): langkah kaki dari aktor yang berjalan, derit tali & katrol tiap siklus
  tarikan, ketukan kayu saat rumah tiba, gerogot/cicit/lari tikus mengikuti kunci-frame, patahan batang padi, ketukan cakar burung hantu di papan,
  tawa, kilau/pop untuk kartu & transisi, ambience per cahaya (angin, jangkrik malam). Burung hantu sengaja senyap (fakta naskah); jeritannya
  hanya dipakai lewat `"sfx": [{"j":"jerit","t":0.7}]`. Aktifkan lewat `"sfx": true` di adegan.json (musik chiptune bisa dimatikan: `"musik": false`).
- **Tali mengerek**: tali mengikuti telapak tangan sungguhan (`CHARS[id].handWorld(i)`), lewat katrol di lengan tiang; kotak naik tiap tarikan, lutut menekuk,
  setelah selesai tali dilepas menggantung (`tali.lepas`).
- **Hidup**: napas & bobot badan halus pada semua aktor, `hentak` (guncangan kamera saat benda mendarat), reaksi kepala (`lihat_atas` + `looky`).

## Upgrade v4 — selaraskan narasi luar (ElevenLabs dll.)
- `python -m engine.cli selaras stories/NNN suara/narasi-asli.mp3`: deteksi potongan bicara, cocokkan dengan `bagian` (klausa) tiap scene di adegan.json,
  susun jalur `suara/narasi.wav` (jeda per scene lewat `"jeda"`), tulis `suara/waktu.json` (durasi scene, waktu ucap tiap bagian & perkiraan tiap kata).
- Caption mengikuti ucapan nyata (`bicara`), bukan dibagi rata; gerak dan efek diikat ke kata (mis. tawa saat kata "tertawa", sambaran saat "kabur").
- `"voice": "suara/narasi.wav"` di adegan.json membuat `render3d` memakai lip-sync dari narasi tersebut.
