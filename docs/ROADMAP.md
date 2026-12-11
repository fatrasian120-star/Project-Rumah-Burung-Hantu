# Roadmap — pipeline 7 langkah

Setiap cerita hidup di `stories/NNN-slug/`. Satu langkah = satu perintah = satu file keluaran,
jadi bisa dijalankan ulang per langkah dan dicek di GitHub Actions.

| # | Langkah | Masukan | Keluaran | Perintah | Status |
|---|---|---|---|---|---|
| 1 | Ide | tema | `ide.md`, `fakta.md` | `python -m engine.cli ide "<tema>"` | ✅ |
| 2 | Naskah 7 beat + validator | ide + fakta | `naskah.md` | `python -m engine.cli validasi ...` | ✅ |
| 3 | Storyboard | naskah.md | `storyboard.json` (7-14 scene) | `python -m engine.cli storyboard stories/NNN-slug` | ✅ |
| 4 | Suara | storyboard | `suara/narasi.wav` + `manifest.json`, durasi scene di storyboard | `python -m engine.cli suara stories/NNN-slug` | ✅ |
| 5 | Render | storyboard + suara | `out/NNN-slug.mp4` 1080x1920 30fps | `python -m engine.cli render3d stories/NNN-slug` (3D, utama) atau `render` (2D cepat; juga `frame`, `sheet`) | ✅ |
| 6 | QA | video.mp4 | naskah, fakta, storyboard, ffprobe, volume, frame hitam/beku | `python -m engine.cli qa stories/NNN-slug` -> `qa.md` | ✅ |
| 7 | Paket upload | semua | video, thumbnail, judul x3, deskripsi, hashtag, sumber, checklist | `python -m engine.cli paket stories/NNN-slug` -> `out/upload-NNN-slug/` | ✅ |

## Anatomi video referensi (hasil bedah, 147 dtk)
Hook jelas di 0-4 dtk → ejekan lewat dialog → tokoh bekerja diam-diam → "kabar" eskalasi
→ twist dijelaskan dengan kartu infografik (ilustrasi "buku catatan") → angka dihitung di layar
→ payoff (pengejek berbalik) → kalimat penutup + pertanyaan komentar (CTA).
Teknis: 360x640 H.264 30 fps, caption 1-3 kata dengan kata kunci kuning, soft-sub terpisah.
Versi kita menargetkan 1080x1920 dan 50-70 dtk dulu; durasi panjang ditambah setelah mesin stabil.

## Aturan keras
- Fakta wajib punya baris di `fakta.md`; klaim tanpa sumber = tidak boleh masuk naskah.
- Jangan menyalin naskah, karakter, atau musik channel lain.
