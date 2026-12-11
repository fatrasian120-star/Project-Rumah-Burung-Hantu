# Render di GitHub (paralel, 1080×1920, 30 fps)

## A. Memasukkan zip ke repo (dua cara)
**Cara 1 — paling mudah (tanpa workflow unzip):** ekstrak zip di komputer, lalu upload semua isinya ke repo (GitHub web: *Add file → Upload files*, atau `git add . && git push`).

**Cara 2 — unzip di GitHub:**
1. Buat repo baru. Di web: *Add file → Create new file*, nama berkas `.github/workflows/unzip.yml`, isi dengan isi berkas `unzip.yml`. Commit.
2. *Add file → Upload files*: upload `cerita-engine-v6.zip` ke root repo.
3. (Disarankan) Buat Personal Access Token (Settings → Developer settings → Tokens (classic), centang `repo` dan `workflow`), simpan di repo: *Settings → Secrets and variables → Actions → New secret* bernama `PAT_TOKEN`. Tanpa ini, folder `.github/workflows` dari zip tidak bisa dipasang otomatis (batasan GitHub).
4. Tab *Actions → unzip → Run workflow* (nama zip sudah terisi). Semua berkas akan ter-commit.
5. Tanpa `PAT_TOKEN`: tambahkan `render-paralel.yml` lewat web seperti langkah 1 (isi dari berkas `render-paralel.yml`).

## B. Render
Tab *Actions → render-paralel → Run workflow* (kolom cerita dikosongkan).
- **Hanya cerita terbaru yang dirender** (folder `stories/NNN-*` bernomor tertinggi, sekarang `002-rubuha`). Cerita lama tidak ikut dirender; kalau Anda mengisi folder cerita lama, workflow berhenti dengan pesan jelas.
- Cerita lama `001-minapadi` sudah dihapus dari repo. Tes otomatis (`ci.yml`) juga memakai cerita terbaru, jadi saat Anda menambah `003-...` dan seterusnya, render dan tes otomatis berpindah ke sana tanpa mengubah apa pun.
- Hasil: *Artifacts → video-final-1080p* (berisi `video-final-1080p.mp4`, 1080×1920, narasi + efek suara).
- Waktu perkiraan: tiap job ±10–25 menit (software-GL), total ±25–40 menit karena paralel.
- Akun gratis menjalankan maks 20 job bersamaan; repo privat memakai menit Actions Anda (±20 job × 15 mnt ≈ 5 jam menit), repo publik gratis.

## C. Cerita lain / ganti suara
- Ganti narasi: taruh audio baru di `stories/NNN/suara/`, jalankan lokal `python -m engine.cli selaras stories/NNN suara/narasi-asli.mp3`, commit `suara/narasi.wav` dan `suara/waktu.json`, lalu perbarui adegan (lihat README.md bagian Upgrade).
- Jalankan lokal 1 frame: `npm i playwright && npx playwright install chromium && node web/render.js frame stories/002-rubuha/storyboard.json 5 2.0 out/t.png`.
